// One-time change for the four published chapters. Run offline on a backed-up database.
const {DatabaseSync}=require('node:sqlite')
const assert=require('node:assert/strict')
const db=new DatabaseSync(process.argv[2],{open:true})
db.exec('BEGIN IMMEDIATE')
try{
 const {live,draft,version}=db.prepare('SELECT * FROM course WHERE id=1').get()
 const m=JSON.parse(live)
 assert.deepEqual(m,JSON.parse(draft),'Unpublished changes detected')
 assert.deepEqual(m.docs.map(d=>d.title),['加盟流程','加盟政策','加盟宝典','企业文化'])
 assert.equal(m.intro,'了解加盟条件与开店预算，通过测评后即可申请。')
 const ids=()=>m.docs.flatMap(d=>d.items.map(l=>l.id))
 const before=ids()
 const [flow,fees,policy,culture]=m.docs
 fees.title='加盟费用'
 policy.title='加盟政策'
 m.docs=[culture,flow,fees,policy]
 m.intro='提交申请前，请学习大秦果果企业文化及相关加盟政策。'
 const after=ids()
 assert.equal(new Set(after).size,before.length)
 const map=i=>{const j=after.indexOf(before[i]);assert(j>=0);return j}
 let count=0
 for(const {id,val} of db.prepare('SELECT id,val FROM sessions').all()){
  const s=JSON.parse(val)
  if((s.version||1)!==version)continue
  s.read=s.read.map(map)
  s.review=s.review.map(map)
  s.version=version+1
  db.prepare('UPDATE sessions SET val=? WHERE id=?').run(JSON.stringify(s),id)
  count++
 }
 const data=JSON.stringify(m)
 db.prepare('UPDATE course SET live=?,draft=?,version=version+1,rev=rev+1 WHERE id=1').run(data,data)
 db.exec('COMMIT')
 console.log('updated version',version+1,'remapped current sessions',count)
}catch(e){db.exec('ROLLBACK');throw e}
finally{db.close()}
