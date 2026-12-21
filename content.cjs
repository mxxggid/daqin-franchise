const crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path')
const {seed}=require('./flow.cjs')
const {problem}=require('./wecom.cjs')
const check=(valid,msg)=>{if(!valid)problem(msg)}
module.exports=function(db){
 db.exec('CREATE TABLE IF NOT EXISTS course(id INTEGER PRIMARY KEY,rev INTEGER,version INTEGER,live TEXT,draft TEXT);CREATE TABLE IF NOT EXISTS materials(id TEXT PRIMARY KEY,content BLOB)')
 const serialized=JSON.stringify(seed)
 db.prepare('INSERT OR IGNORE INTO course VALUES(1,1,1,?,?)').run(serialized,serialized)
 const read=()=>db.prepare('SELECT * FROM course WHERE id=1').get()
 const publishedVersion=db.prepare('SELECT version FROM course WHERE id=1')
 let published
 const current=()=>{
  const {version}=publishedVersion.get()
  if(published?.version!==version)published={...JSON.parse(read().live),version}
  return published
 }
 const state=()=>{const {rev,draft,version,live}=read();return {rev,version,dirty:draft!==live,model:JSON.parse(draft)}}
 const fileExists=id=>/^[0-2]$/.test(id)||!!db.prepare('SELECT 1 FROM materials WHERE id=?').get(id)
 function validate(m,publish){
  const ids=new Set(),lessons=new Set()
  function id(v){check(typeof v==='string'&&/^[a-zA-Z0-9-]{1,50}$/.test(v)&&!ids.has(v),'内容编号重复');ids.add(v)}
  const str=(v,n,field,required=true)=>{
   check(typeof v==='string',field+'格式不正确')
   check(v.length<=n,field+'最多 '+n+' 字，当前 '+v.length+' 字')
   check(!publish||!required||v.trim(),'请填写'+field)
  }
  str(m.title,40,'首页标题');str(m.intro,160,'首页介绍');str(m.time,30,'学习时长',false)
  if(m.paperSize===undefined)m.paperSize=m.questions.length
  delete m.pass
  check(Number.isInteger(m.paperSize)&&m.paperSize>=1&&m.paperSize<=100,'每卷题数须为 1 至 100 的整数')
  check(Array.isArray(m.docs)&&m.docs.length<=50&&(!publish||m.docs.length),'请保留 1 至 50 份课件')
  for(const [di,d] of m.docs.entries()){
   id(d.id);str(d.title,40,'课件标题');str(d.caption,80,'课件简介',false)
   check(!d.file||(typeof d.file==='string'&&/^(?:[0-2]|[a-f0-9]{32}\.(?:pdf|pptx))$/.test(d.file)&&fileExists(d.file)),'附件不存在')
   check(typeof d.share==='boolean'&&(!d.share||(d.file&&d.file.length>1)),'原始内部文件不允许直接公开，请另传审核过的附件')
   check(Array.isArray(d.items)&&(!publish||d.items.length),'每份课件至少需要一个小节')
   for(const [li,l] of d.items.entries()){
    const at='第 '+(di+1)+' 章第 '+(li+1)+' 小节的'
    id(l.id);lessons.add(l.id);str(l.title,60,at+'小节名称');str(l.heading,300,at+'学习重点',false);str(l.body,4000,at+'正文');str(l.tip,1000,at+'小节提示',false)
    check(!l.ref||seed.docs.some(doc=>doc.id===d.id&&doc.file===d.file&&doc.items.some(o=>o.id===l.id&&o.ref===l.ref)),'原页引用与课件不一致')
   }
  }
  check(Array.isArray(m.questions)&&m.questions.length<=100&&(!publish||m.questions.length),'请保留 1 至 100 道试题')
  for(const [i,q] of m.questions.entries()){
   check(q.required===undefined||typeof q.required==='boolean','必选题标记无效')
   id(q.id);str(q.text,300,'第 '+(i+1)+' 题题干')
   check(Array.isArray(q.opts)&&q.opts.length===3&&[0,1,2].includes(q.answer),'请设置正确答案')
   q.opts.forEach(v=>str(v,200,'第 '+(i+1)+' 题选项'))
   check(!publish||new Set(q.opts.map(x=>x.trim())).size===3,'第 '+(i+1)+' 题存在相同选项')
   check(!publish||lessons.has(q.link),'第 '+(i+1)+' 题需要重新关联复习小节')
   check(typeof q.approved==='boolean'&&(!publish||q.approved),'请先审核第 '+(i+1)+' 题')
  }
  if(publish){
   check(m.paperSize<=m.questions.length,'每卷题数超过题库总数，请调整每卷题数')
   check(m.questions.filter(q=>q.required).length<=m.paperSize,'必选题数量超过每卷题数，请先调整')
   check(new Set(m.questions.map(q=>q.text.trim())).size===m.questions.length,'题库中有重复题干，请检查')
  }
 }
 function edit(p){
  const row=read()
  if(p.action==='load')return state()
  check(row.rev===p.rev,'其他窗口已修改，请刷新后再编辑')
  if(p.action==='discard')db.prepare('UPDATE course SET draft=live,rev=rev+1').run()
  else{
   const release=p.action==='publish'
   check(release||p.action==='save','操作无效')
   validate(p.model,release)
   const value=JSON.stringify(p.model)
   check(value.length<1700000,'课程文本过长，请精简')
   if(release)db.prepare('UPDATE course SET live=?,draft=?,version=version+1,rev=rev+1').run(value,value)
   else db.prepare('UPDATE course SET draft=?,rev=rev+1').run(value)
  }
  return state()
 }
 async function upload(req){
  const chunks=[];let size=0
  for await(const part of req){size+=part.length;check(size<=20*1024*1024,'附件最大 20 MB');chunks.push(part)}
  const buf=Buffer.concat(chunks)
  const ext=buf.subarray(0,5).toString()==='%PDF-'?'pdf':buf.subarray(0,2).toString()==='PK'&&buf.includes(Buffer.from('ppt/presentation.xml'))?'pptx':''
  check(ext,'请上传有效的 PDF 或 PPTX 文件')
  const id=crypto.randomBytes(16).toString('hex')+'.'+ext
  db.prepare('INSERT INTO materials VALUES(?,?)').run(id,buf);return {id}
 }
 function download(id,manager,res){
  check(/^(?:[0-2]|[a-f0-9]{32}\.(?:pdf|pptx))$/.test(id),'附件无效')
  check(manager||current().docs.some(d=>d.share&&d.file===id),'附件未开放')
  const b=id.length===1?fs.readFileSync(path.join(__dirname,'private',id+'.pdf')):db.prepare('SELECT content FROM materials WHERE id=?').get(id)?.content
  check(b,'未找到文件')
  const pdf=!id.endsWith('.pptx')
  res.setHeader('Content-Type',pdf?'application/pdf':'application/vnd.openxmlformats-officedocument.presentationml.presentation')
  res.setHeader('Content-Disposition',(pdf&&!manager?'inline':'attachment')+'; filename="material.'+(pdf?'pdf':'pptx')+'"')
  res.end(b)
 }
 return {current,edit,upload,download}
}
