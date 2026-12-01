const origin=process.env.APP_URL||'http://localhost:3000';
const result=await fetch(`${origin}/api/demo`,{method:'POST'});
if(!result.ok)throw Error((await result.json()).error);
console.log('Demo A/B hesapları, iç içe klasörler, gerçek görseller ve paylaşılan klasör hazır.');
