import assert from 'node:assert/strict';
import {createClient} from '@supabase/supabase-js';
const origin='https://mini-drive-24053035014.vercel.app';
let deployed=false;
for(let n=0;n<12;n++){
 const r=await fetch(origin+'/api/drive');
 if(r.status===401){deployed=true;break;}
 await new Promise(r=>setTimeout(r,10000));
}
assert.ok(deployed,'Yeni üretim dağıtımı henüz hazır değil.');
const demo=await fetch(origin+'/api/demo',{method:'POST'});assert.equal(demo.status,200,await demo.text());
const tokens=[];
for(const letter of ['a','b']){const c=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:false}});const r=await c.auth.signInWithPassword({email:`${letter}@demo.com`,password:'Demo1234'});if(r.error)throw r.error;tokens.push(r.data.session.access_token);}
async function command(op,data){const r=await fetch(origin+'/api/drive',{method:'POST',headers:{Authorization:`Bearer ${tokens[0]}`,'Content-Type':'application/json'},body:JSON.stringify({op,data})});assert.equal(r.status,200,await r.clone().text());return r.json();}
async function snapshot(){const r=await fetch(origin+'/api/drive',{headers:{Authorization:`Bearer ${tokens[0]}`}});assert.equal(r.status,200,await r.clone().text());return r.json();}
let root;
try{
 const data=await snapshot();assert.equal(data.quota,20971520);console.log('PASS Production: demo girişleri, sunucu bağlantısı ve 20 MB kota');
 const name=`Üretim kontrol ${Date.now()}`;await command('folder_save',{name,parent_id:null});root=(await snapshot()).folders.find(f=>f.name===name).id;
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64');
 const form=new FormData();form.set('folder_id',root);form.set('file',new Blob([png]),'canli.png');
 const uploaded=await fetch(origin+'/api/upload',{method:'POST',headers:{Authorization:`Bearer ${tokens[0]}`},body:form});assert.equal(uploaded.status,200,await uploaded.clone().text());const id=(await uploaded.json()).id;
 const download=await fetch(origin+`/api/files/${id}`,{headers:{Authorization:`Bearer ${tokens[0]}`}});assert.deepEqual(Buffer.from(await download.arrayBuffer()),png);
 const denied=await fetch(origin+`/api/files/${id}`,{headers:{Authorization:`Bearer ${tokens[1]}`}});assert.equal(denied.status,403);
 console.log('PASS Production: gerçek dosya yükleme/indirme ve özel dosya yetkisi');
}finally{if(root){await command('trash',{id:root,kind:'folder'});await command('purge',{id:root,kind:'folder'});}}
console.log('PRODUCTION_OK',origin);
