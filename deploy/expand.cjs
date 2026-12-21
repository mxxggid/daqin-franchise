// Run once against a backed-up installation with the original 12 questions.
const {DatabaseSync}=require('node:sqlite'),assert=require('node:assert/strict')
const db=new DatabaseSync(require('node:fs').realpathSync(process.argv[2]))
const release=process.argv[3]==='--publish'
const course=require('../content.cjs')(db)
db.exec('BEGIN IMMEDIATE')
try{
 const row=db.prepare('SELECT * FROM course WHERE id=1').get()
 assert.deepEqual(JSON.parse(row.draft),JSON.parse(row.live),'Resolve pending edits first')
 const m=JSON.parse(row.live)
 assert.equal(m.questions.length,12)
 assert.deepEqual(m.docs.map(d=>d.title),['企业文化','加盟流程','加盟费用','加盟条件'])
 delete m.pass
 m.paperSize=12
 const start=m.docs[1].items[0]
 start.tip='完成线上测评即可提交申请，成绩仅供招商经理参考。加盟资格还需经过后续面谈确认。'
 m.questions.forEach(q=>{q.text=q.text.replace('通过线上测评并提交申请后','完成线上测评并提交申请后')})
 const base=JSON.stringify(m)
 db.prepare('UPDATE course SET draft=?,live=? WHERE id=1').run(base,base)
 const add=(d,i,text)=>{m.docs[d].items[i].body+='\n'+text}
 add(0,2,'例如，面对外观有瑕疵的水果，应如实说明情况，让顾客知情选择。')
 add(1,0,'申请时请分清谁出资和谁负责日常经营。与合伙人共同出资、本人独自经营时，应分别选择合伙投资和加盟商自己经营。')
 add(2,1,'面谈前请分清可投入资金和资金来源。前者是可用于开店的金额，后者说明资金从哪里来，例如自有存款或合伙人出资。')
 const rows=require('./bank.cjs')
 const positions=[1,2,0,2,1,1,0,2,0,1,2,0,0,1,2,1,2,0,1,0,2,2,0,1,0,2,1,0,2,1,2,1,0,1,2,0,0,2]
 rows.forEach(([d,i,text,right,a,b],n)=>{
  const opts=[a,b],answer=positions[n]
  opts.splice(answer,0,right)
  m.questions.push({id:'bank-v1-'+n,text,opts,answer,link:m.docs[d].items[i].id,approved:release,required:false})
 })
 m.paperSize=20
 const counts=m.docs.map(d=>m.questions.filter(q=>d.items.some(i=>i.id===q.link)).length)
 assert.deepEqual(counts,[12,12,13,13])
 course.edit({action:release?'publish':'save',rev:row.rev,model:m})
 for(const {id,val} of db.prepare('SELECT id,val FROM sessions').all()){
  const s=JSON.parse(val)
  if((s.version||1)!==row.version)continue
  if(release)s.version=row.version+1
  if(s.history.length){s.passed=true;s.review=[]}
  db.prepare('UPDATE sessions SET val=? WHERE id=?').run(JSON.stringify(s),id)
 }
 db.exec('COMMIT')
 console.log({counts,release})
}catch(err){db.exec('ROLLBACK');throw err}finally{db.close()}
