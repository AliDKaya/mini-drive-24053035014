-- Run only after 001_mini_drive.sql in the new Mini Drive project.
-- Fixtures are rolled back; no credentials, accounts or test files persist.
begin;
insert into auth.users(id, email, raw_user_meta_data) values
 ('11111111-1111-4111-8111-111111111111','qa-one@example.invalid','{}'),
 ('22222222-2222-4222-8222-222222222222','qa-two@example.invalid','{}');
insert into public.folders(id,user_id,name) values
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','11111111-1111-4111-8111-111111111111','QA klasör'),
 ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','22222222-2222-4222-8222-222222222222','Diğer kullanıcı');
insert into public.folders(id,user_id,name,parent_id) values
 ('cccccccc-cccc-4ccc-8ccc-cccccccccccc','11111111-1111-4111-8111-111111111111','QA alt klasör','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
create temporary table qa_results (rule text, result text);
do $$
begin
 begin
  insert into public.folders(user_id,name) values('11111111-1111-4111-8111-111111111111','QA KLASÖR');
  raise exception 'Duplicate rule failed';
 exception when unique_violation then insert into qa_results values('Aynı adlı klasör engeli','PASS'); end;
 begin
  delete from public.folders where id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  raise exception 'Nonempty folder rule failed';
 exception when foreign_key_violation then insert into qa_results values('Dolu klasör silme engeli','PASS'); end;
 begin
  update public.folders set parent_id='cccccccc-cccc-4ccc-8ccc-cccccccccccc' where id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  raise exception 'Cycle rule failed';
 exception when raise_exception then
  if sqlerrm <> 'Klasör kendi alt klasörüne taşınamaz.' then raise; end if;
  insert into qa_results values('Klasör döngüsü engeli','PASS'); end;
 begin
  insert into public.folders(user_id,name,parent_id) values('11111111-1111-4111-8111-111111111111','İzinsiz ilişki','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
  raise exception 'Ownership foreign key failed';
 exception when foreign_key_violation then insert into qa_results values('Başka kullanıcının klasörüne taşıma engeli','PASS'); end;
 begin
  insert into public.files(user_id,name,storage_path,size) values('11111111-1111-4111-8111-111111111111','çok büyük.txt','11111111-1111-4111-8111-111111111111/qa-large',10485761);
  raise exception 'Size rule failed';
 exception when check_violation then insert into qa_results values('10 MB sınırı','PASS'); end;
end; $$;
grant select,insert on qa_results to authenticated;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',true);
do $$
declare n integer;
begin
 select count(*) into n from public.folders where user_id='22222222-2222-4222-8222-222222222222';
 if n<>0 then raise exception 'RLS read failed'; end if;
 insert into qa_results values('Başka kullanıcının kayıtlarını okuyamama','PASS');
 update public.folders set name='İzinsiz güncelleme' where id='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
 get diagnostics n=row_count;
 if n<>0 then raise exception 'RLS update failed'; end if;
 insert into qa_results values('Başka kullanıcının kaydını güncelleyememe','PASS');
 select count(*) into n from public.folders where user_id='11111111-1111-4111-8111-111111111111';
 if n<>2 then raise exception 'Own folders not visible'; end if;
 insert into qa_results values('Kendi kayıtlarını okuyabilme','PASS');
end; $$;
reset role;
select * from qa_results;
rollback;
