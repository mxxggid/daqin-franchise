// Run against the existing course with the app stopped. Only the label changes.
const {DatabaseSync}=require('node:sqlite')
const assert=require('node:assert/strict')
const db=new DatabaseSync(require('node:fs').realpathSync(process.argv[2]))
db.exec('BEGIN IMMEDIATE')
try{
 const row=db.prepare('SELECT * FROM course WHERE id=1').get()
 const live=JSON.parse(row.live),draft=JSON.parse(row.draft)
 const chapter=live.docs[3]
 assert.equal(chapter.title,'加盟政策')
 const other=draft.docs.find(d=>d.id===chapter.id)
 assert.equal(other?.title,'加盟政策')
 chapter.title=other.title='加盟条件'
 db.prepare('UPDATE course SET live=?,draft=?,rev=rev+1 WHERE id=1').run(JSON.stringify(live),JSON.stringify(draft))
 db.exec('COMMIT')
}catch(e){db.exec('ROLLBACK');throw e}finally{db.close()}
