import {createClient} from '@supabase/supabase-js';
import assert from 'node:assert/strict';
const admin=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false}});
const client=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:false}});
const origin=process.env.APP_URL||'http://127.0.0.1:3002',password=crypto.randomUUID()+'Aa7!';
const created=await admin.auth.admin.createUser({email:`quota-check-${Date.now()}@example.com`,password,email_confirm:true});if(created.error)throw created.error;
const user=created.data.user;let token,deleted=false;
async function post(op,data={}){const r=await fetch(origin+'/api/drive',{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify({op,data})});if(!r.ok)throw Error(await r.text());return r;}
try{
 const login=await client.auth.signInWithPassword({email:user.email,password});if(login.error)throw login.error;token=login.data.session.access_token;
 await post('profile_save',{name:'Kota Kontrolü'});await post('folder_save',{name:'Silinecek test klasörü',parent_id:null});
 const folder=(await admin.from('folders').select('id').eq('user_id',user.id).single()).data.id;
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64');
 const form=()=>{const f=new FormData();f.set('file',new Blob([png]),'test.png');f.set('folder_id',folder);return f;};
 const actual=await fetch(origin+'/api/upload',{method:'POST',headers:{Authorization:`Bearer ${token}`},body:form()});assert.equal(actual.status,200,await actual.text());
 let remaining=20971520-png.length,n=0;
 while(remaining>0){const size=Math.min(3145728,remaining);const r=await admin.rpc('drive_command',{p_actor:user.id,p_op:'upload_reserve',p_data:{id:crypto.randomUUID(),name:`reservation-${n++}.png`,size,mime:'image/png',folder_id:folder}});if(r.error)throw r.error;remaining-=size;}
 const over=await fetch(origin+'/api/upload',{method:'POST',headers:{Authorization:`Bearer ${token}`},body:form()});assert.equal(over.status,400);assert.match(await over.text(),/kota/);console.log('PASS 20 MB toplam kota dolunca gerçek yükleme reddediliyor');
 const objects=await admin.storage.from('drive').list(user.id);assert.ok(objects.data?.length);
 await post('account_delete');deleted=true;
 assert.equal((await admin.from('profiles').select('id').eq('id',user.id)).data.length,0);
 assert.equal((await admin.from('folders').select('id').eq('user_id',user.id)).data.length,0);
 assert.equal((await admin.from('files').select('id').eq('user_id',user.id)).data.length,0);
 assert.equal((await admin.storage.from('drive').list(user.id)).data.length,0);
 const gone=await admin.auth.admin.getUserById(user.id);assert.ok(gone.error);console.log('PASS Profil güncelleme ve hesap silme: Auth, veritabanı ve bulut dosyaları temizlendi');
}finally{
 if(!deleted&&token){try{await post('account_delete');}catch{console.log('İzole test hesabı temizliği yeniden denenmeli.');}}
 await client.auth.signOut();
}
