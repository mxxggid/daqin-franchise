'use strict'
const http=require('node:http'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path')
const {DatabaseSync}=require('node:sqlite')
const {draw,paper}=require('./paper.cjs')
const {initial,change,decide,fields}=require('./flow.cjs')
const {config,deliver,problem,pin}=require('./wecom.cjs')
const Bot=require('./bot.cjs')
let bot=null,botError=''
const send=(c,r,code)=>c instanceof Bot?c.send(r,code):deliver(c,r,code)
function clearBot(){bot?.stop();bot=null;botError=''}
function pair(c){
 if(c!==bot)return
 logStatus('收到有效私聊绑定，正在发起测试')
 pushTest(null,c).catch(e=>{
  if(c!==bot)return
  botError=e.public?e.message:'未收到发送回执，请重新连接'
  c.stop(botError)
 })
}
const port=Number(process.env.DEMO_PORT||18763)
const origin=process.env.DQ_PUBLIC_ORIGIN||'http://127.0.0.1:'+port
const external=new URL(origin),host=external.host
if(process.env.DQ_PUBLIC_ORIGIN&&(external.protocol!=='https:'||external.origin!==origin))throw Error('Invalid HTTPS origin')
const dir=path.resolve(process.env.DQ_DATA_DIR||path.join(__dirname,'data'))
fs.mkdirSync(dir,{recursive:true,mode:0o700})
const db=new DatabaseSync(path.join(dir,'store.sqlite'))
db.exec('CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY,val TEXT);CREATE TABLE IF NOT EXISTS leads(id TEXT PRIMARY KEY,val TEXT);CREATE TABLE IF NOT EXISTS auth(id INTEGER PRIMARY KEY,salt TEXT,hash TEXT)')
const course=require('./content.cjs')(db)
const getAuth=()=>db.prepare('SELECT * FROM auth WHERE id=1').get()
const getRecord=id=>JSON.parse(db.prepare('SELECT val FROM leads WHERE id=?').get(id)?.val||'null')
const update=r=>db.prepare('UPDATE leads SET val=? WHERE id=?').run(JSON.stringify(r),r.id)
const records=()=>db.prepare('SELECT val FROM leads ORDER BY rowid DESC').all().map(x=>JSON.parse(x.val))
const hex=n=>crypto.randomBytes(n).toString('hex')
const digest=v=>crypto.createHash('sha256').update(v).digest('hex')
const check=(ok,msg)=>{if(!ok)problem(msg)}
const hash=(pass,salt)=>crypto.scryptSync(pass,salt,32,{N:32768,r:8,p:3,maxmem:96*1024*1024})
const equal=(a,b)=>crypto.timingSafeEqual(Buffer.from(digest(a)),Buffer.from(digest(b)))
let activation=/^[a-f0-9]{16}$/.test(process.env.DQ_INITIAL_CODE||"")?process.env.DQ_INITIAL_CODE:hex(8),attempts=[],sessions=new Map(),channel=null,confirming=null,enabled=false,lastSend=0
delete process.env.DQ_INITIAL_CODE
const loading=new Set(),cookieName='dq_admin_'+port,appName='dq_member_'+port
function jar(req,name){return (req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(name+'='))?.slice(name.length+1)||''}
function cookie(res,key,value,life){res.setHeader('Set-Cookie',key+'='+value+'; Path='+(key===cookieName?'/admin':'/')+'; HttpOnly; SameSite=Strict; Max-Age='+life+(external.protocol==='https:'?'; Secure':''))}
db.exec('PRAGMA secure_delete=ON; CREATE TABLE IF NOT EXISTS visitors(id TEXT PRIMARY KEY,phone TEXT,expires INTEGER)')
function visitor(req){
 const id=digest(jar(req,appName))
 return db.prepare('SELECT * FROM visitors WHERE id=? AND expires>?').get(id,Date.now())
}
function auth(req,touch=true){
 const k=digest(jar(req,cookieName)),s=sessions.get(k)
 if(!s||s.end<Date.now()||s.idle<Date.now()){sessions.delete(k);return false}
 if(touch)s.idle=Date.now()+1800000
 return true
}
function login(req,res,p){
 attempts=attempts.filter(t=>Date.now()-t<60000)
 check(attempts.length<5,'登录尝试过多，请 1 分钟后再试')
 attempts.push(Date.now())
 const a=getAuth()
 check(typeof p.password==='string'&&p.password.length<=128,'请填写密码')
 if(!a){
  check(typeof p.activation==='string'&&activation&&equal(p.activation.trim().toLowerCase(),activation),'首次设置需要启动时生成的初始化码')
  check(p.password.trim().length>=6,'密码至少 6 位')
  const salt=hex(24)
  db.prepare('INSERT INTO auth VALUES (1,?,?)').run(salt,hash(p.password,salt).toString('hex'));activation=''
 }else{
  check(!p.activation,'密码已设置，请刷新后登录')
  check(crypto.timingSafeEqual(hash(p.password,a.salt),Buffer.from(a.hash,'hex')),'密码不正确')
 }
 attempts=[];sessions.delete(digest(jar(req,cookieName)))
 const v=hex(32)
 sessions.set(digest(v),{end:Date.now()+14400000,idle:Date.now()+1800000})
 cookie(res,cookieName,v,14400)
 return {ok:true}
}
function stage(){
 if(confirming&&confirming.end<Date.now()){confirming=null;if(bot){bot.stop('收件验证码已过期，请重新连接')}}
 if(bot?.ticket&&Date.now()>bot.until)bot.stop('绑定码已过期，请重新连接')
 return {link:bot?{ready:bot.ready,closed:bot.closed,ticket:bot.ticket,status:bot.status}:null,botError,enabled,verified:!!channel,pending:!!confirming,test:confirming?.id||'',busy:loading.has('test')}
}
function logStatus(status){console.log(new Date().toISOString(),status)}
// SQLite changes and in-memory notification state both affect the dashboard.
const revisionSeed=hex(12)
const changes=db.prepare('SELECT total_changes() AS n')
function allData(previous){
 const status=stage()
 const revision=digest(revisionSeed+changes.get().n+JSON.stringify(status))
 if(previous===revision)return {unchanged:true}
 return {revision,rows:records().map(({job,receiver,corp,next,...r})=>r),...status}
}
function transaction(id,type,p,test=false){
 const s=JSON.parse(db.prepare('SELECT val FROM sessions WHERE id=?').get(id)?.val||'null')||initial()
 const m=course.current()
 if(!s.submitted&&(s.version||1)!==m.version){Object.assign(s,initial());delete s.paper}
 if(s.history.length){s.passed=true;s.review=[]}
 if(!s.paper||s.version!==m.version){
  s.paper=draw(m)
  s.version=m.version
  if(type==='state')db.prepare('INSERT OR REPLACE INTO sessions VALUES (?,?)').run(id,JSON.stringify(s))
 }
 s.version=m.version
 if(type==='state')return s
 check(['read','grade','submit'].includes(type),'操作无效')
 if(type==='grade')check(!s.history.length,'已交卷，请刷新页面继续申请')
 const dest=enabled?channel:null
 let notify
 db.exec('BEGIN IMMEDIATE')
 try{
  change(s,type,p,r=>{
   if(test){r.test=true;r.delivery='正在测试'}
   else if(dest){r.delivery='待发送';r.job={tag:dest.tag,next:Date.now(),count:0};notify=r.id}
   else r.delivery='未启用'
   db.prepare('INSERT INTO leads VALUES(?,?)').run(r.id,JSON.stringify(r))
  },test||!!dest,{...m,questions:paper(m,s)})
  db.prepare('INSERT OR REPLACE INTO sessions VALUES (?,?)').run(id,JSON.stringify(s))
  db.exec('COMMIT')
 }catch(e){db.exec('ROLLBACK');if(/^[一-龥]/.test(e.message))problem(e.message);throw e}
 if(notify)setImmediate(()=>sendJob(notify))
 return s
}
async function sendJob(id){
 if(loading.has(id))return
 const r=getRecord(id)
 if(!r?.job||!enabled||r.job.tag!==channel?.tag||r.job.next>Date.now())return
 loading.add(id)
 try{
  let err=''
  try{await send(channel,r)}catch(e){err=e.public?e.message:'请求失败'}
  const current=getRecord(id)
  if(!current.job)return
  if(!err){current.delivery='企微接口已接受';delete current.job}
  else if(++current.job.count>=3){current.delivery=err+'，已停止重试';delete current.job}
  else{current.delivery=err+'，等待重试';current.job.next=Date.now()+15000*current.job.count}
  update(current);logStatus('申请推送 '+current.delivery)
 }finally{loading.delete(id)}
}
function cancelJobs(){
 for(const r of records())if(r.job){delete r.job;r.delivery='发送已中止，请人工核实';update(r)}
}
async function pushTest(p,bound){
 check(!loading.has('test')&&!enabled,'请先暂停自动推送，或等待当前测试结束')
 const c=bound||config(p)
 check(bound||Date.now()-lastSend>=15000,'请等待 15 秒再发起下一次测试')
 const id=hex(32),code=pin()
 const data=Object.fromEntries(fields.map(([key,n,x])=>[key,Array.isArray(x)?x[1]:x]))
 data.consent=true;data.name='企微联调样例'
 const testCourse=course.current(),answers=paper(testCourse,transaction(id,'state',null,true)).map(q=>q.answer)
 if(answers.length===10)answers[9]=(answers[9]+1)%3
 for(let i=0;i<testCourse.docs.flatMap(d=>d.items).length;i++)transaction(id,'read',i,true)
 transaction(id,'grade',answers,true)
 const s=transaction(id,'submit',data,true)
 loading.add('test');lastSend=Date.now();confirming=null;channel=null
 try{
  await send(c,getRecord(s.submitted),code)
  confirming={id:s.submitted,c,code,end:Date.now()+600000,tries:0}
  update({...getRecord(s.submitted),delivery:'接口已接受，待确认收件'})
  logStatus('联调接口已接受，待收件确认')
  return stage()
 }catch(e){
  const err=e.public?e.message:'请求失败'
  update({...getRecord(s.submitted),delivery:err})
  logStatus('联调未确认 '+err);throw e
 }finally{loading.delete('test')}
}
async function admin(route,p,req,res){
 if(route==='purge-code'||route==='purge'){
  const session=sessions.get(digest(jar(req,cookieName)))
  const snapshot=()=>digest(JSON.stringify(db.prepare('SELECT id FROM leads ORDER BY id').all()))
  if(route==='purge-code'){
   const code=String(crypto.randomInt(100000,1000000))
   session.purge={code,end:Date.now()+120000,stamp:snapshot()}
   return {code,count:db.prepare('SELECT count(*) n FROM leads').get().n}
  }
  const c=session.purge
  delete session.purge
  check(c&&c.end>Date.now()&&c.code===p.code,'验证码错误或已过期，请重新操作')
  check(c.stamp===snapshot(),'申请记录已变化，请重新确认')
  check(!loading.size&&!confirming,'请先完成企微收件验证或等待推送结束')
  db.exec('BEGIN IMMEDIATE')
  try{db.exec('DELETE FROM leads; DELETE FROM sessions; DELETE FROM visitors; COMMIT')}
  catch(e){db.exec('ROLLBACK');throw e}
  return allData()
 }
 if(route==='content')return course.edit(p)
 if(route==='logout'){
  sessions.delete(digest(jar(req,cookieName)));cookie(res,cookieName,'',0);return {ok:true}
 }
 if(route==='state')return allData(p.revision)
 if(route==='decide'){
  const r=getRecord(p.id)
  check(r,'未找到申请')
  try{decide(r,p)}catch{problem('请检查审核内容')}
  update(r);return allData()
 }
 if(route==='connect'){
  check(!loading.size&&!enabled&&!confirming&&!channel&&!bot,'请先清除上次的配置')
  bot=new Bot(p,pair);bot.start();logStatus('开始连接智能机器人')
  return allData()
 }
 if(route==='test'){check(!bot,'请先清除机器人配置');await pushTest(p);return allData()}
 if(route==='verify'){
  check(confirming&&Date.now()<=confirming.end,'验证已过期，请重新测试')
  if(!equal(String(p.code||''),confirming.code)){
   if(++confirming.tries>=5){confirming=null;clearBot();problem('错误次数过多，请重新发送')}
   problem('收件验证码不正确')
  }
  channel=confirming.c
  update({...getRecord(confirming.id),delivery:'已验证收件'})
  confirming=null;logStatus('已完成企业微信收件验证');return allData()
 }
 if(route==='toggle'){
  check(channel&&typeof p.enabled==='boolean'&&!loading.size,'请先完成收件验证并等待当前推送结束')
  enabled=p.enabled
  if(!enabled)cancelJobs()
  logStatus(enabled?'已开启自动推送':'已暂停自动推送')
  return allData()
 }
 if(route==='clear'){
  check(!loading.size,'请等待当前发送结束')
  enabled=false;confirming=channel=null;clearBot();cancelJobs();return allData()
 }
 problem('操作无效')
}
const {gzip}=require('node:zlib')
const storefront=fs.readFileSync(path.join(__dirname,'ui','store-b98bf1e9.webp'))
const logo=fs.readFileSync(path.join(__dirname,'ui','logo.webp'))
const pages=Object.fromEntries(['entry','login','manager','join','editor'].map(n=>[n,fs.readFileSync(path.join(__dirname,'ui',n+'.html'),'utf8')]))
const pdf=['加盟流程','加盟政策 (1)','招商制度（加盟宝典） (1)']
const server=http.createServer(async(req,res)=>{
 function respond(text){
  if(text.length<1024)return res.end(text)
  res.setHeader('Vary','Accept-Encoding')
  if(!/\bgzip\b(?!\s*;\s*q=0(?:\.0*)?(?:,|$))/i.test(req.headers['accept-encoding']||''))return res.end(text)
  gzip(text,{level:4},(err,buf)=>{
   if(res.destroyed)return
   if(err)return res.end(text)
   res.setHeader('Content-Encoding','gzip')
   res.end(buf)
  })
 }
 const send=(status,obj)=>{res.statusCode=status;respond(JSON.stringify(obj))}
 const page=(name,setup=false)=>{
  const nonce=hex(16)
  res.setHeader('Content-Type','text/html; charset=utf-8')
  res.setHeader('Content-Security-Policy',"default-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; img-src 'self' data:; connect-src 'self'; style-src 'unsafe-inline'; script-src 'nonce-"+nonce+"'")
  respond(pages[name].replace('<script>','<script nonce="'+nonce+'">').replace('IS_SETUP',String(setup)))
 }
 res.setHeader('Cache-Control','private, no-store')
 res.setHeader('X-Frame-Options','DENY');res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Content-Type','application/json;charset=utf-8')
 if(req.headers.host!==host)return send(403,{})
 const route=req.url
 try{
  if(req.method==='GET'){
   if(route==='/assets/store-b98bf1e9.webp'||route==='/assets/logo-94581d76.webp'){
    res.setHeader('Content-Type','image/webp')
    res.setHeader('Cache-Control','public, max-age=31536000, immutable')
    return res.end(route==='/assets/store-b98bf1e9.webp'?storefront:logo)
   }
   if(route==='/')return page(visitor(req)?'join':'entry')
   if((route.startsWith('/preview/')||route.startsWith('/material/'))&&!visitor(req))return send(401,{})
   if(/^\/preview\/[0-2]-[2359]$/.test(route)){
    const key=route.slice(9)
    const active=course.current().docs.some(d=>d.items.some(l=>l.ref&&d.file+'-'+l.ref===key))
    if(!active)return send(404,{})
    res.setHeader('Content-Type','image/jpeg');return res.end(fs.readFileSync(path.join(__dirname,'private',key+'.jpg')))
   }
   if(route==='/admin/editor')return auth(req)?page('editor'):page('login',!getAuth())
   if(route.startsWith('/admin/file/')){if(!auth(req))return send(401,{});return course.download(route.slice(12),true,res)}
   if(route.startsWith('/material/'))return course.download(route.slice(10),false,res)
   if(route==='/admin'){res.writeHead(303,{Location:'/admin/'});return res.end()}
   if(route==='/admin/'||/^\/admin\/\?id=DQ[A-F0-9]{8}$/.test(route))return auth(req)?page('manager'):page('login',!getAuth())
   if(/^\/admin\/pdf\/[0-2]$/.test(route)){
    if(!auth(req))return send(401,{error:'请登录'})
    const i=Number(route.at(-1))
    res.setHeader('Content-Type','application/pdf')
    res.setHeader('Content-Disposition',"attachment; filename*=UTF-8''"+encodeURIComponent(pdf[i]+'.pdf'))
    return res.end(fs.readFileSync(path.join(__dirname,'private',i+'.pdf')))
   }
   return send(404,{})
  }
  if(req.method==='POST'&&route==='/admin/upload'&&req.headers.origin===origin){
   if(!auth(req))return send(401,{})
   return send(200,await course.upload(req))
  }
  if(req.method!=='POST'||req.headers.origin!==origin||req.headers['content-type']!=='application/json')return send(403,{error:'不支持的来源'})
  if(route==='/admin/content'&&!auth(req))return send(401,{})
  let raw='';req.setEncoding('utf8')
  for await(const a of req){raw+=a;check(raw.length<(route==='/admin/content'?1800000:8192),'请求过长')}
  const p=JSON.parse(raw)
  if(route==='/phone-login'){
   check(typeof p.phone==='string'&&/^1[3-9][0-9]{9}$/.test(p.phone)&&p.consent===true,'请输入正确的手机号并确认授权')
   const sid=hex(32)
   db.prepare('DELETE FROM visitors WHERE expires<=?').run(Date.now())
   db.prepare('INSERT INTO visitors VALUES(?,?,?)').run(digest(sid),p.phone,Date.now()+604800000)
   cookie(res,appName,sid,604800)
   return send(200,{ok:true})
  }
  if(route==='/api'){
   const v=visitor(req)
   if(!v)return send(401,{error:'请先登录'})
   const k=v.id
   if(p.type==='logout'){
    db.prepare('DELETE FROM visitors WHERE id=?').run(k)
    cookie(res,appName,'',0)
    return send(200,{ok:true})
   }
   if(p.type==='submit')check(p.p?.phone===v.phone,'联系电话须与登录手机号一致')
   const m=course.current()
   if(!(p.type==='state')&&p.version!==m.version)return send(409,{error:'课程已更新，请刷新页面重新学习'})
   const s=transaction(k,p.type,p.p)
   const content=(p.type==='state')?{version:m.version,title:m.title,intro:m.intro,time:m.time,docs:m.docs.map(d=>({title:d.title,caption:d.caption,items:d.items.map(({title,heading,body,tip,ref,id})=>({id,title,heading,body,tip,ref})),file:d.share?d.file:''})),questions:paper(m,s).map(q=>[q.text,...q.opts])}:undefined
   const progress={read:s.read,completed:s.history.length>0,submitted:s.submitted}
   return send(200,{s:progress,phone:v.phone,live:enabled,content})
  }
  if(route==='/admin/login')return send(200,login(req,res,p))
  if(route.startsWith('/admin/')){
   if(!auth(req,route!=='/admin/state'||p.touch===true))return send(401,{error:'请重新登录'})
   return send(200,await admin(route.slice(7),p,req,res))
  }
  send(404,{})
 }catch(e){send(400,{error:e.public?e.message:'请检查输入后重试'})}
})
server.listen(port,'127.0.0.1',()=>{
 cancelJobs()
 console.log('加盟端 '+origin+'/   招商工作台 '+origin+'/admin/')
 if(!getAuth()&&!process.env.DQ_PUBLIC_ORIGIN)console.log('首次设置工作台密码所需的一次性初始化码 '+activation)
})
setInterval(()=>{
 if(enabled&&bot?.closed){enabled=false;cancelJobs()}
 if(enabled)for(const r of records())if(r.job)sendJob(r.id)
 for(const [k,s] of sessions)if(s.end<Date.now()||s.idle<Date.now())sessions.delete(k)
 stage()
},4000).unref()

