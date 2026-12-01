begin;
alter table public.profiles add column deleting boolean not null default false;
alter table public.folders add column deleted_at timestamptz, add column trash_root uuid, add column purging boolean not null default false;
alter table public.files add column deleted_at timestamptz, add column trash_root uuid, add column status text not null default 'ready' check(status in ('pending','ready','deleting'));
-- Existing objects are preserved. New uploads are restricted separately to 3 MB.
drop index public.folders_unique_name;
drop index public.files_unique_name;
create unique index folders_unique_name on public.folders(user_id,coalesce(parent_id,'00000000-0000-0000-0000-000000000000'::uuid),lower(trim(name))) where deleted_at is null;
create unique index files_unique_name on public.files(user_id,coalesce(folder_id,'00000000-0000-0000-0000-000000000000'::uuid),lower(trim(name))) where deleted_at is null;
alter table public.files drop constraint files_folder_id_user_id_fkey;
alter table public.files add foreign key(folder_id,user_id) references public.folders(id,user_id) on delete cascade;
alter table public.folders drop constraint folders_parent_id_user_id_fkey;
alter table public.folders add foreign key(parent_id,user_id) references public.folders(id,user_id) on delete cascade;
create table public.shares(
 id uuid primary key default gen_random_uuid(),owner_id uuid not null references public.profiles(id) on delete cascade,
 recipient_id uuid not null references public.profiles(id) on delete cascade,recipient_email text not null,
 kind text not null check(kind in ('file','folder')),target_id uuid not null,
 permission text not null check(permission in ('viewer','editor')),created_at timestamptz not null default now(),
 unique(recipient_id,kind,target_id),check(owner_id<>recipient_id)
);
alter table public.shares enable row level security;
create index shares_recipient on public.shares(recipient_id);
create function public.drive_permission(p_actor uuid,p_kind text,p_id uuid) returns text language plpgsql stable security definer set search_path='' as $$
declare own uuid; parent uuid; deleted timestamptz; st text; result text;
begin
 if p_kind='file' then select user_id,folder_id,deleted_at,status into own,parent,deleted,st from public.files where id=p_id;
 else select user_id,parent_id,deleted_at into own,parent,deleted from public.folders where id=p_id; end if;
 if own is null then return null; end if;
 if own=p_actor then return 'owner'; end if;
 if deleted is not null or (st is not null and st<>'ready') then return null; end if;
 with recursive ancestors as (
  select id,parent_id,deleted_at from public.folders where id=parent
  union select f.id,f.parent_id,f.deleted_at from public.folders f join ancestors a on f.id=a.parent_id
 ), relevant as (
  select s.permission from public.shares s where s.owner_id=own and s.recipient_id=p_actor and
  ((s.kind=p_kind and s.target_id=p_id) or (s.kind='folder' and s.target_id in(select id from ancestors where deleted_at is null)))
 ) select case when count(*) filter(where permission='editor')>0 then 'editor' when count(*)>0 then 'viewer' end into result from relevant;
 return result;
end; $$;
create function public.drive_restore_name(p_owner uuid,p_parent uuid,p_kind text,p_name text,p_id uuid) returns text language plpgsql security definer set search_path='' as $$
declare candidate text:=p_name; n integer:=0; stem text:=p_name; ext text:='';suffix text;
begin
 if p_kind='file' and strpos(reverse(p_name),'.')>0 then ext=right(p_name,strpos(reverse(p_name),'.'));stem=left(p_name,length(p_name)-length(ext));end if;
 loop
  exit when not exists(select 1 from public.files where p_kind='file' and user_id=p_owner and folder_id is not distinct from p_parent and lower(trim(name))=lower(trim(candidate)) and id<>p_id and deleted_at is null)
   and not exists(select 1 from public.folders where p_kind='folder' and user_id=p_owner and parent_id is not distinct from p_parent and lower(trim(name))=lower(trim(candidate)) and id<>p_id and deleted_at is null);
  n=n+1;suffix=' (geri yüklenen '||n||')';candidate=left(stem,120-length(ext)-length(suffix))||suffix||ext;
 end loop;return candidate;
end;$$;
revoke all on function public.drive_restore_name(uuid,uuid,text,text,uuid) from public,authenticated,anon;
create function public.drive_command(p_actor uuid,p_op text,p_data jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare ident uuid; dest uuid; own uuid; recipient uuid; access text; nm text; kd text; batch uuid; ids uuid[]; total bigint; obj record; result jsonb;
begin
 perform pg_advisory_xact_lock(303006);
 if not exists(select 1 from public.profiles where id=p_actor) then raise exception 'Oturum profili bulunamadı.'; end if;
 if exists(select 1 from public.profiles where id=p_actor and deleting) and p_op not in('account_prepare','purge_finish','snapshot') then raise exception 'Hesap silme tamamlanıyor. Hesabı sil işlemini tekrar deneyin.'; end if;
 ident=nullif(p_data->>'id','')::uuid; dest=nullif(p_data->>'parent_id','')::uuid; nm=trim(p_data->>'name');kd=p_data->>'kind';
 if p_op='snapshot' then
  select jsonb_build_object(
   'profile',(select to_jsonb(p) from public.profiles p where id=p_actor),
   'folders',coalesce((select jsonb_agg(to_jsonb(f)||jsonb_build_object('permission',public.drive_permission(p_actor,'folder',f.id)) order by f.name) from public.folders f where (f.user_id=p_actor or (f.deleted_at is null and public.drive_permission(p_actor,'folder',f.id) is not null))),'[]'::jsonb),
   'files',coalesce((select jsonb_agg(to_jsonb(f)-'storage_path'||jsonb_build_object('permission',public.drive_permission(p_actor,'file',f.id)) order by f.created_at desc) from public.files f where (f.user_id=p_actor or (f.deleted_at is null and public.drive_permission(p_actor,'file',f.id) is not null)) and f.status='ready'),'[]'::jsonb),
   'shares',coalesce((select jsonb_agg(to_jsonb(s)) from public.shares s where s.owner_id=p_actor or s.recipient_id=p_actor),'[]'::jsonb),
   'used',coalesce((select sum(size) from public.files where user_id=p_actor),0),'quota',20971520
  ) into result;return result;
 elsif p_op='profile_save' then
  if nm is null or length(nm) not between 1 and 100 then raise exception 'Ad soyad 1–100 karakter olmalıdır.';end if;
  update public.profiles set display_name=nm where id=p_actor;return '{}';
 elsif p_op='folder_save' or p_op='file_save' then
  if nm is null or length(nm) not between 1 and 120 or nm~'[[:cntrl:]/]' or strpos(nm,chr(92))>0 then raise exception 'Geçerli bir ad girin (1–120 karakter).';end if;
  if p_op='folder_save' then
   if ident is null then own=p_actor;else select user_id into own from public.folders where id=ident and deleted_at is null;access=public.drive_permission(p_actor,'folder',ident);if access is null or access='viewer' then raise exception 'Düzenleme izni yok.';end if;end if;
  else
   dest=nullif(p_data->>'folder_id','')::uuid;
   select user_id into own from public.files where id=ident and deleted_at is null and status='ready';access=public.drive_permission(p_actor,'file',ident);if access is null or access='viewer' then raise exception 'Düzenleme izni yok.';end if;
  end if;
  if dest is not null then
   select user_id into recipient from public.folders where id=dest and deleted_at is null;
   if recipient is null or (ident is not null and recipient<>own) or coalesce(public.drive_permission(p_actor,'folder',dest),'viewer')='viewer' then raise exception 'Hedef klasöre düzenleme izni yok.';end if;
   if ident is null then own=recipient;end if;
  elsif own<>p_actor then raise exception 'Paylaşılan öğe yalnızca düzenleme izniniz olan bir klasöre taşınabilir.';end if;
  if p_op='folder_save' then
   if ident is null then insert into public.folders(user_id,name,parent_id) values(own,nm,dest);else update public.folders set name=nm,parent_id=dest where id=ident;end if;
  else
   if length(coalesce(p_data->>'description',''))>500 then raise exception 'Açıklama en fazla 500 karakter olabilir.';end if;
   update public.files set name=nm,description=coalesce(p_data->>'description',''),folder_id=dest where id=ident;
  end if;
 elsif p_op='upload_reserve' then
  dest=nullif(p_data->>'folder_id','')::uuid;own=p_actor;
  if dest is not null then
   select user_id into own from public.folders where id=dest and deleted_at is null;
   if own is null or coalesce(public.drive_permission(p_actor,'folder',dest),'viewer')='viewer' then raise exception 'Bu klasöre yükleme izni yok.';end if;
  end if;
  if (p_data->>'size')::bigint not between 1 and 3145728 or p_data->>'mime' not in('image/jpeg','image/png','image/webp','application/pdf') then raise exception 'Yalnızca JPG, PNG, WEBP, PDF ve en fazla 3 MB kabul edilir.';end if;
  select coalesce(sum(size),0) into total from public.files where user_id=own;
  if total+(p_data->>'size')::bigint>20971520 then raise exception '20 MB depolama kotası aşılıyor. Çöp kutusundaki dosyalar da kotaya dahildir.';end if;
  insert into public.files(id,user_id,folder_id,name,size,mime_type,storage_path,status) values(ident,own,dest,nm,(p_data->>'size')::bigint,p_data->>'mime',own::text||'/'||ident::text,'pending') returning to_jsonb(files.*) into result;return result;
 elsif p_op='file_access' then
  if public.drive_permission(p_actor,'file',ident) is null then raise exception 'Dosyaya erişim izni yok.';end if;
  select to_jsonb(f) into result from public.files f where id=ident and deleted_at is null and status='ready';if result is null then raise exception 'Dosya bulunamadı.';end if;return result;
 elsif p_op='trash' or p_op='restore' or p_op='purge_prepare' then
  if p_data->>'all'='true' and p_op='purge_prepare' then
   update public.files set status='deleting' where user_id=p_actor and deleted_at is not null;
   update public.folders set purging=true where user_id=p_actor and deleted_at is not null;return '{}';
  end if;
  if kd not in('file','folder') then raise exception 'Geçersiz öğe türü.';end if;
  if kd='file' then select * into obj from public.files where id=ident and user_id=p_actor;else select * into obj from public.folders where id=ident and user_id=p_actor;end if;
  if obj.id is null then raise exception 'Bu işlem yalnızca öğenin sahibi tarafından yapılabilir.';end if;
  if p_op='trash' then
   if kd='file' then update public.files set deleted_at=now(),trash_root=ident where id=ident and deleted_at is null;
   else
    with recursive tree as(select id from public.folders where id=ident union select f.id from public.folders f join tree t on f.parent_id=t.id) select array_agg(id) into ids from tree;
    update public.folders set deleted_at=now(),trash_root=ident where id=any(ids) and deleted_at is null;
    update public.files set deleted_at=now(),trash_root=ident where folder_id=any(ids) and deleted_at is null;
   end if;
  elsif p_op='restore' then
   if obj.deleted_at is null then raise exception 'Öğe çöp kutusunda değil.';end if;
   if kd='file' then
    dest=obj.folder_id;if not exists(select 1 from public.folders where id=dest and deleted_at is null) then dest=null;end if;
    update public.files set name=public.drive_restore_name(p_actor,dest,'file',obj.name,ident),folder_id=dest,deleted_at=null,trash_root=null where id=ident;
   else
    dest=obj.parent_id;if not exists(select 1 from public.folders where id=dest and deleted_at is null) then dest=null;end if;
    update public.folders set name=public.drive_restore_name(p_actor,dest,'folder',obj.name,ident),parent_id=dest where id=ident;
    update public.folders set deleted_at=null,trash_root=null where trash_root=ident;
    update public.files set deleted_at=null,trash_root=null where trash_root=ident;
   end if;
  else
   if obj.deleted_at is null then raise exception 'Kalıcı silme için önce çöp kutusuna taşıyın.';end if;
   if kd='file' then update public.files set status='deleting' where id=ident;
   else
    with recursive tree as(select id from public.folders where id=ident union select f.id from public.folders f join tree t on f.parent_id=t.id) select array_agg(id) into ids from tree;
    update public.files set status='deleting' where folder_id=any(ids);update public.folders set purging=true where id=any(ids);
   end if;
  end if;
 elsif p_op='purge_finish' then
  -- Only empty, deleted folder branches can be removed after objects have been deleted.
  loop
   delete from public.folders f where f.user_id=p_actor and f.purging and not exists(select 1 from public.files x where x.folder_id=f.id) and not exists(select 1 from public.folders x where x.parent_id=f.id);
   exit when not found;
  end loop;
 elsif p_op='account_prepare' then
  update public.profiles set deleting=true where id=p_actor;
  update public.files set status='deleting',deleted_at=now() where user_id=p_actor;
  update public.folders set deleted_at=now(),purging=true where user_id=p_actor;
 elsif p_op='share_save' then
  if public.drive_permission(p_actor,kd,ident) is distinct from 'owner' then raise exception 'Yalnızca sahibi paylaşım yönetebilir.';end if;
  if p_data->>'permission' not in('viewer','editor') then raise exception 'Geçersiz paylaşım izni.';end if;
  select id into recipient from auth.users where lower(email)=lower(trim(p_data->>'email'));
  if recipient is null then raise exception 'Bu e-posta ile kayıtlı kullanıcı bulunamadı.';end if;
  if recipient=p_actor then raise exception 'Kendinizle paylaşamazsınız.';end if;
  insert into public.shares(owner_id,recipient_id,recipient_email,kind,target_id,permission) values(p_actor,recipient,lower(trim(p_data->>'email')),kd,ident,p_data->>'permission') on conflict(recipient_id,kind,target_id) do update set permission=excluded.permission;
 elsif p_op='share_delete' then
  delete from public.shares where id=ident and owner_id=p_actor;if not found then raise exception 'Paylaşımı kaldırma izni yok.';end if;
 else raise exception 'Geçersiz işlem.';
 end if;
 return '{}';
exception when unique_violation then raise exception 'Bu konumda aynı ad zaten var. Önce farklı bir ad seçin.';
end; $$;
-- All writes and object reads go through authenticated Next.js endpoints.
revoke all on public.profiles,public.folders,public.files,public.shares from authenticated,anon;
revoke all on function public.drive_permission(uuid,text,uuid),public.drive_command(uuid,text,jsonb) from public,authenticated,anon;
grant execute on function public.drive_command(uuid,text,jsonb) to service_role;
grant all on public.profiles,public.folders,public.files,public.shares to service_role;
create function public.drive_clean_shares() returns trigger language plpgsql security definer set search_path='' as $$
begin delete from public.shares where target_id=old.id and kind=case when tg_table_name='files' then 'file' else 'folder' end;return old;end;$$;
create trigger cleanup_file_shares after delete on public.files for each row execute function public.drive_clean_shares();
create trigger cleanup_folder_shares after delete on public.folders for each row execute function public.drive_clean_shares();
drop policy drive_read on storage.objects;
drop policy drive_insert on storage.objects;
drop policy drive_delete on storage.objects;
update storage.buckets set public=false,file_size_limit=3145728,allowed_mime_types=array['image/jpeg','image/png','image/webp','application/pdf'] where id='drive';
commit;
