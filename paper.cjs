const {randomInt}=require('node:crypto')
function shuffle(items){
 for(let i=items.length-1;i>0;i--){
  const j=randomInt(i+1)
  ;[items[i],items[j]]=[items[j],items[i]]
 }
 return items
}
function draw(m){
 const n=m.paperSize??m.questions.length
 const required=m.questions.filter(q=>q.required)
 if(!Number.isInteger(n)||n<1||n>m.questions.length||n<required.length)throw Error('组卷题数无效')
 const random=shuffle(m.questions.filter(q=>!q.required))
 return shuffle(required.concat(random.slice(0,n-required.length))).map(q=>q.id)
}
function paper(m,s){
 const byId=new Map(m.questions.map(q=>[q.id,q]))
 return s.paper.map(id=>byId.get(id))
}
module.exports={draw,paper}
