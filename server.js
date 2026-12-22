const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const PORT=process.env.PORT||3000,KODE_DOSEN=process.env.KODE_DOSEN||'';
const SB=(process.env.SUPABASE_URL||'').trim().replace(/\/+$/,''),KEY=(process.env.SUPABASE_KEY||'').trim();
const DIR=path.join(__dirname,'data'),FILES=path.join(DIR,'files');
if(!SB)fs.mkdirSync(FILES,{recursive:true});
// Supabase Storage jika SUPABASE_URL diisi, folder data/ jika tidak
const sb=(u,o={})=>fetch(SB+'/storage/v1/'+u,{...o,headers:{apikey:KEY,...(KEY.startsWith('sb_')?{}:{Authorization:'Bearer '+KEY}),...o.headers}});
async function tulis(nama,isi){
  if(!SB){const p=path.join(DIR,nama);fs.writeFileSync(p+'.tmp',isi);return fs.renameSync(p+'.tmp',p)}
  const r=await sb('object/sahabat/'+nama,{method:'POST',body:isi,headers:{'x-upsert':'true','Content-Type':'application/octet-stream'}});
  if(!r.ok)throw new Error('Gagal menyimpan: '+r.status+' '+await r.text());
}
async function ambil(nama){
  if(!SB){const p=path.join(DIR,nama);return fs.existsSync(p)?fs.readFileSync(p):null}
  const r=await sb('object/sahabat/'+nama+'?t='+Date.now());
  if(r.ok)return Buffer.from(await r.arrayBuffer());
  const t=await r.text();if(/Object not found/i.test(t))return null;
  throw new Error('Gagal membaca: '+r.status+' '+t);
}
let D={akun:{},token:{},users:{},tasks:{},sessions:{},att:{},sub:{}},antre=Promise.resolve();
const simpan=()=>{const isi=JSON.stringify(D),p=antre.then(()=>tulis('db.json',isi));antre=p.catch(e=>console.error(e.message));return p};
const acak=()=>crypto.randomBytes(24).toString('hex');
const hash=(p,s)=>crypto.scryptSync(p,s,32).toString('hex');
const send=(res,code,v,h={})=>{res.writeHead(code,{'Content-Type':'application/json',...h});res.end(JSON.stringify(v))};
const body=(req,max)=>new Promise((ok,no)=>{const b=[];let n=0;req.on('data',c=>{n+=c.length;if(n>max){no(new Error('besar'));req.destroy()}else b.push(c)});req.on('end',()=>ok(Buffer.concat(b)))});

const server=http.createServer(async(req,res)=>{try{
  const url=req.url.split('?')[0],m=req.method;
  if(m==='GET'&&url==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(fs.readFileSync(path.join(__dirname,'public/index.html')))}
  if(m==='POST'&&(url==='/api/daftar'||url==='/api/masuk')){
    const b=JSON.parse(await body(req,1e4)),no=String(b.nomor||'').trim(),pw=String(b.password||'');
    if(!/^[A-Za-z0-9.-]{3,30}$/.test(no)||pw.length<6)return send(res,400,{error:'NIM/NIDN minimal 3 karakter, password minimal 6.'});
    const key='u'+no.replace(/\./g,'_');let a=D.akun[key];
    if(url==='/api/daftar'){
      if(a)return send(res,400,{error:'NIM/NIDN sudah terdaftar.'});
      const role=b.role==='dosen'?'dosen':'mhs',nama=String(b.nama||'').trim().slice(0,80);
      if(!nama)return send(res,400,{error:'Isi nama lengkap.'});
      if(role==='dosen'&&(!KODE_DOSEN||b.kode!==KODE_DOSEN))return send(res,403,{error:'Kode dosen salah.'});
      const salt=acak();a=D.akun[key]={salt,hash:hash(pw,salt)};D.users[key]={nama,nomor:no,role,kelas:[]};
    }else if(!a||hash(pw,a.salt)!==a.hash)return send(res,401,{error:'NIM/NIDN atau password salah.'});
    const t=acak();D.token[t]=key;await simpan();
    return send(res,200,{},{'Set-Cookie':`t=${t}; HttpOnly; SameSite=Strict; Path=/; Max-Age=604800`});
  }
  const t=(req.headers.cookie||'').match(/(?:^|; )t=([a-f0-9]+)/)?.[1],uid=D.token[t];
  if(!uid)return send(res,401,{error:'Belum login.'});
  const dosen=D.users[uid].role==='dosen';
  if(url==='/api/me')return send(res,200,{uid});
  if(url==='/api/keluar'&&m==='POST'){delete D.token[t];await simpan();return send(res,200,{})}
  let x=url.match(/^\/api\/data\/(users|tasks|sessions|att|sub)(?:\/(\w+|u[\w-]+))?$/);
  if(x){const[,c,id]=x;
    if(m==='GET'){let v=D[c];if(!dosen&&(c==='att'||c==='sub'))v=v[uid]?{[uid]:v[uid]}:{};return send(res,200,v)}
    if(m==='PUT'&&id){
      const own=['users','att','sub'].includes(c);
      if(own?id!==uid:!dosen)return send(res,403,{error:'Tidak diizinkan.'});
      let v=JSON.parse(await body(req,1e5));
      if(c==='users')v={...D.users[uid],kelas:Array.isArray(v.kelas)?v.kelas:[]};
      D[c][id]=v;await simpan();return send(res,200,{});
    }
  }
  if(url==='/api/upload'&&m==='POST'){
    const ext=String(req.headers['x-ext']||'').toLowerCase().replace(/[^a-z0-9]/g,'').slice(0,5)||'bin';
    const name=acak()+'.'+ext;await tulis('files/'+name,await body(req,10*1024*1024));
    return send(res,200,{url:'/files/'+name});
  }
  x=url.match(/^\/files\/([a-f0-9]+\.[a-z0-9]+)$/);
  const isi=x&&await ambil('files/'+x[1]);
  if(isi){res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Disposition':'attachment; filename="'+x[1].slice(-12)+'"','X-Content-Type-Options':'nosniff'});return res.end(isi)}
  send(res,404,{error:'Tidak ditemukan.'});
}catch(e){if(!res.headersSent)send(res,400,{error:'Permintaan gagal.'})}});
(async()=>{
  if(SB){const r=await sb('bucket',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:'sahabat',name:'sahabat',public:false})});
    if(!r.ok){const t=await r.text();if(!/exist|duplicate/i.test(t))throw new Error('Supabase menolak: '+r.status+' '+t)}}
  const lama=await ambil('db.json');if(lama)D=JSON.parse(lama);
  server.listen(PORT,()=>console.log('Sahabat Kampus: http://localhost:'+PORT+(SB?' (data di Supabase)':' (data lokal)')));
})().catch(e=>{console.error(e.message);process.exit(1)});
