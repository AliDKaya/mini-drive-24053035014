import { createClient } from '@supabase/supabase-js';
const {NEXT_PUBLIC_SUPABASE_URL:url,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:key,SEED_EMAIL:email,SEED_PASSWORD:password}=process.env;
if(!url||!key||!email||!password)throw new Error('.env.local içindeki Supabase ve SEED_EMAIL/SEED_PASSWORD alanları gerekli.');
const db=createClient(url,key);
const {data,error}=await db.auth.signInWithPassword({email,password});
if(error)throw error;
const user_id=data.user.id;
const topics=['Web Programlama','Veritabanı','Proje Taslakları','Sunumlar','Ders Notları','Kaynaklar','Görseller','Araştırmalar','Ödevler','Arşiv'];
let created=0;
for(let i=0;i<topics.length;i++){
 const name=topics[i];
 let {data:folder}=await db.from('folders').select('id').eq('user_id',user_id).is('parent_id',null).eq('name',name).maybeSingle();
 if(!folder){const r=await db.from('folders').insert({user_id,name}).select('id').single();if(r.error)throw r.error;folder=r.data;}
 const filename=`${name} - Örnek Not.txt`;
 const exists=await db.from('files').select('id').eq('folder_id',folder.id).eq('name',filename).maybeSingle();if(exists.error)throw exists.error;if(exists.data)continue;
 const content=`${name}\n\nMini Drive örnek dosyası ${i+1}.\nBu dosya indirme, arama, düzenleme ve klasör ilişkisini denemek için oluşturulmuştur.\n`;
 const body=new Blob([content],{type:'text/plain'}), storage_path=`${user_id}/${crypto.randomUUID()}`;
 const up=await db.storage.from('drive').upload(storage_path,body);if(up.error)throw up.error;
 const row=await db.from('files').insert({user_id,folder_id:folder.id,name:filename,description:`${name} için örnek ders notu.`,storage_path,size:body.size,mime_type:'text/plain'});
 if(row.error){await db.storage.from('drive').remove([storage_path]);throw row.error;}created++;
}
console.log(`10 klasör kontrol edildi; ${created} gerçek örnek dosya oluşturuldu. Gerçek kullanıcı profili korundu; sahte kullanıcı hesabı oluşturulmadı.`);
await db.auth.signOut();
