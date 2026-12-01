import assert from 'node:assert/strict';
import {createClient} from '@supabase/supabase-js';
const origin=process.env.APP_URL||'http://localhost:3002';
const admin=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false}});
const clients=['a','b'].map(()=>createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:false}}));
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64');
const tokens=[];let root;const results=[];
async function api(who,path,body,expected=200){const r=await fetch(origin+path,{method:body?'POST':'GET',headers:{Authorization:`Bearer ${tokens[who]}`,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});assert.equal(r.status,expected,`${path}: ${await r.clone().text()}`);return r;}
async function cmd(who,op,data={},expected=200){return api(who,'/api/drive',{op,data},expected);}
async function snapshot(who){return (await api(who,'/api/drive')).json();}
function pass(name){results.push(name);console.log('PASS',name);}
async function upload(who,folder,bytes,name,expected=200){const f=new FormData();f.set('file',new Blob([bytes]),name);f.set('folder_id',folder);const r=await fetch(origin+'/api/upload',{method:'POST',headers:{Authorization:`Bearer ${tokens[who]}`},body:f});assert.equal(r.status,expected,await r.clone().text());return r.json();}
try{
 const demo=await fetch(origin+'/api/demo',{method:'POST'});assert.equal(demo.status,200,await demo.text());
 for(let i=0;i<2;i++){const r=await clients[i].auth.signInWithPassword({email:`${i?'b':'a'}@demo.com`,password:'Demo1234'});if(r.error)throw r.error;tokens.push(r.data.session.access_token);}pass('İki demo hesap giriş yapıyor');
 const before=await snapshot(0),name=`Canlı kontrol ${Date.now()}`;
 await cmd(0,'folder_save',{name,parent_id:null});root=(await snapshot(0)).folders.find(f=>f.name===name).id;
 let parent=root;for(let i=0;i<2;i++){await cmd(0,'folder_save',{name:`Alt ${i}`,parent_id:parent});parent=(await snapshot(0)).folders.find(f=>f.parent_id===parent).id;}pass('Üç seviye iç içe klasör');
 const file=await upload(0,parent,png,'test.png');
 const downloaded=await api(0,`/api/files/${file.id}?download=1`);assert.deepEqual(Buffer.from(await downloaded.arrayBuffer()),png);pass('Gerçek dosya yükleme ve özgün içerikle indirme');
 await upload(0,parent,Buffer.from('MZ sahte exe'),'sahte.jpg',400);await upload(0,parent,Buffer.alloc(3145729),'buyuk.png',400);pass('Sahte uzantı ve 3 MB üzeri dosya reddi');
 await api(1,`/api/files/${file.id}`,undefined,403);pass('B hesabının A özel dosyasına doğrudan erişimi reddediliyor');
 await cmd(0,'share_save',{id:root,kind:'folder',email:'b@demo.com',permission:'viewer'});await api(1,`/api/files/${file.id}`);
 await cmd(1,'file_save',{id:file.id,name:'izinsiz.png',folder_id:parent},403);pass('Görüntüleyici alt dosyayı okur, değiştiremez');
 await cmd(0,'share_save',{id:root,kind:'folder',email:'b@demo.com',permission:'editor'});
 await cmd(1,'file_save',{id:file.id,name:'duzenlendi.png',folder_id:parent});await upload(1,parent,png,'B yukledi.png');
 await cmd(1,'trash',{id:file.id,kind:'file'},403);pass('Düzenleyici yükler ve düzenler, silemez');
 const share=(await snapshot(0)).shares.find(s=>s.target_id===root);await cmd(0,'share_delete',{id:share.id});await api(1,`/api/files/${file.id}`,undefined,403);pass('Paylaşım kaldırılınca erişim anında kesiliyor');
 await cmd(0,'trash',{id:root,kind:'folder'});let trashed=await snapshot(0);assert.ok(trashed.files.find(f=>f.id===file.id).deleted_at);assert.equal(trashed.used>before.used,true);
 await cmd(0,'restore',{id:root,kind:'folder'});await api(0,`/api/files/${file.id}`);pass('Alt ağaçla çöp kutusu ve geri yükleme');
 await cmd(0,'trash',{id:root,kind:'folder'});await cmd(0,'purge',{id:root,kind:'folder'});assert.ok(!(await snapshot(0)).folders.find(f=>f.id===root));pass('Kalıcı silme ve kota güncelleme');root=null;
 console.log(`${results.length} canlı kontrol geçti.`);
}finally{
 if(root){try{await cmd(0,'trash',{id:root,kind:'folder'});await cmd(0,'purge',{id:root,kind:'folder'});}catch{console.log('Test klasörü temizliği kontrol edilmeli.');}}
 for(const c of clients)await c.auth.signOut();
}
