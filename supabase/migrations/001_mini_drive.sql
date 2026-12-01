begin;
create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null default 'Kullanıcı' check (length(display_name) between 1 and 100),
 created_at timestamptz not null default now()
);
create table public.folders (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.profiles(id) on delete cascade,
 name text not null check (length(trim(name)) between 1 and 120 and name !~ '[[:cntrl:]/]' and strpos(name,chr(92))=0),
 parent_id uuid,
 created_at timestamptz not null default now(),
 unique(id, user_id),
 foreign key(parent_id,user_id) references public.folders(id,user_id) on delete restrict,
 check (parent_id is distinct from id)
);
create unique index folders_unique_name on public.folders(user_id, coalesce(parent_id,'00000000-0000-0000-0000-000000000000'::uuid), lower(trim(name)));
create index folders_parent on public.folders(user_id,parent_id);
create table public.files (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.profiles(id) on delete cascade,
 folder_id uuid,
 name text not null check (length(trim(name)) between 1 and 120 and name !~ '[[:cntrl:]/]' and strpos(name,chr(92))=0),
 description text not null default '' check(length(description)<=500),
 storage_path text not null unique check (split_part(storage_path,'/',1) = user_id::text),
 size bigint not null check (size > 0 and size <= 10485760),
 mime_type text not null default 'application/octet-stream',
 created_at timestamptz not null default now(),
 foreign key(folder_id,user_id) references public.folders(id,user_id) on delete restrict
);
create unique index files_unique_name on public.files(user_id,coalesce(folder_id,'00000000-0000-0000-0000-000000000000'::uuid),lower(trim(name)));
create index files_listing on public.files(user_id,folder_id,created_at desc);

create function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
 insert into public.profiles(id,display_name) values(new.id, left(coalesce(nullif(trim(new.raw_user_meta_data->>'display_name'),''),'Kullanıcı'),100));
 return new;
end; $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
insert into public.profiles(id,display_name) select id,'Kullanıcı' from auth.users on conflict do nothing;

create function public.check_folder_cycle() returns trigger language plpgsql set search_path = '' as $$
begin
 -- Serialize folder moves by owner so simultaneous moves cannot create a cycle.
 perform pg_advisory_xact_lock(hashtextextended(new.user_id::text,0));
 if new.parent_id is not null and exists (
 with recursive parents as (
 select id,parent_id from public.folders where id=new.parent_id and user_id=new.user_id
 union
 select f.id,f.parent_id from public.folders f join parents p on f.id=p.parent_id where f.user_id=new.user_id
 ) select 1 from parents where id=new.id
 ) then raise exception 'Klasör kendi alt klasörüne taşınamaz.'; end if;
 return new;
end; $$;
create trigger prevent_folder_cycle before insert or update on public.folders for each row execute function public.check_folder_cycle();

alter table public.profiles enable row level security;
alter table public.folders enable row level security;
alter table public.files enable row level security;
create policy profiles_read on public.profiles for select to authenticated using(id=(select auth.uid()));
create policy profiles_update on public.profiles for update to authenticated using(id=(select auth.uid())) with check(id=(select auth.uid()));
create policy folders_owner on public.folders for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create policy files_owner on public.files for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create function public.drive_stats() returns jsonb language sql stable security invoker set search_path = '' as $$
 select jsonb_build_object('count',count(*),'bytes',coalesce(sum(size),0)) from public.files where user_id=(select auth.uid());
$$;
revoke all on function public.drive_stats() from public;
grant execute on function public.drive_stats() to authenticated;
grant select,update on public.profiles to authenticated;
grant select,insert,update,delete on public.folders,public.files to authenticated;
revoke all on public.profiles,public.folders,public.files from anon;

insert into storage.buckets(id,name,public,file_size_limit) values('drive','drive',false,10485760);
create policy drive_read on storage.objects for select to authenticated using(bucket_id='drive' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy drive_insert on storage.objects for insert to authenticated with check(bucket_id='drive' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy drive_delete on storage.objects for delete to authenticated using(bucket_id='drive' and (storage.foldername(name))[1]=(select auth.uid())::text);
commit;
