const docs=['加盟流程','加盟政策','加盟宝典']
const bounds=[0,3,7,10]
const captions=['申请、面谈与培训','开店预算与月费','选址、审核与开业']
const sources=[2,2,2,3,3,3,3,5,9,10]
const lessons=[
 ['申请与初次面谈','提交申请后，还要面谈','大秦果果是水果零售品牌。了解项目后，先填写加盟申请表。招商经理根据资料决定是否邀约。第一次面谈时，双方了解项目、参观考察并评估加盟资质。','线上测评通过后可以提交申请。能否取得加盟资格，还要经过后续面谈。'],
 ['门店体验','先到门店体验一周','按照加盟流程，双方在第一次面谈后签订意向协议，申请人缴纳意向金，公司安排一周的门店体验。之后，双方再通过第二次面谈深入沟通，确认加盟资格。','意向协议与正式加盟合同是两个不同的环节。这里的线上申请不收取费用。'],
 ['加盟商培训','谁要参加 21 天培训？','二面通过后，加盟商和门店实际管理人员都要参加公司为期 21 天的理论与实战培训。考核通过后，公司颁发结业证书。','如果计划聘请店长负责日常经营，请提前和店长一起预留培训时间。'],
 ['加盟费与保证金','加盟费和保证金分别计算','费用表列出一次性加盟费 3.98 万元，另收保证金 1 万元。合同终止且无违约时，公司无息退还保证金。','两笔费用合计 4.98 万元。开店还需要准备设备、装修、首批铺货和物料费用。'],
 ['开店预算','租金和转让费要另算','按资料中的参考预算，50–80 ㎡门店约需 17.98–20.98 万元，80–120 ㎡门店约需 20.98–23.98 万元。两档预算都不含房租和转让费。','实际费用随店铺情况变化。比较铺位时，请把房租和转让费另列，不能只看表内合计。'],
 ['每月费用','管理费和信息费分开收取','管理费按当月进货额的 1% 计算，每月最低 1,500 元、最高 2,500 元。信息费另收 400 元/月。','例如当月进货 20 万元，管理费为 2,000 元，加上信息费后，这两项合计 2,400 元。'],
 ['总部支持','开店前可以获得哪些支持？','2026 年政策列出三项免费服务，包括网点评估、门店布局与设计、开业前技能培训。总部还提供选址和开业活动策划等帮助。','免费设计和装修施工是两回事，装修费仍列在开店预算中。优惠的适用条件请与招商经理核实。'],
 ['门店选址','先看面积、门面宽度和商圈','选址要求包括面积 50 ㎡以上、门面宽度 7.5 米以上、商圈人口 3 万人以上。公司优先考虑转角铺位，也关注大型社区、成熟商圈和居民日常必经的路线。','现场还要观察门头是否醒目、停车是否方便、能否外摆，以及道路隔离带会不会影响顾客进店。'],
 ['铺面审核','看中铺位，先报备再签约','确定意向铺面后，联系招商专员报备。专员到现场审核并填写《选址评估报告》，审批通过后才可以签约。','资料明确，未经审核自行签约造成的后果由加盟商承担。即使铺位条件合适，也要先完成审核。'],
 ['新店员工培训','员工要参加 7 天培训','新店员工到指定培训门店参加 7 天培训，其中理论学习半天，实际操作 6 天半。培训通过后，门店才可以开业。','请区分两项安排：加盟商和门店实际管理人员参加 21 天培训，新店员工参加 7 天培训。']
]
const quiz=[
 ['通过线上测评并提交申请后，接下来怎样评估加盟资质？','直接取得加盟授权','由招商经理审核并决定是否邀约面谈','直接签订正式加盟合同'],
 ['签订意向协议并缴纳意向金后，门店体验安排多久？','一周','一个月','两天'],
 ['二面通过后，谁需要参加公司的 21 天培训？','仅门店实际管理人员','仅加盟商本人','加盟商和门店实际管理人员'],
 ['费用表中的一次性加盟费与保证金分别是多少？','加盟费 1 万元，保证金 3.98 万元','加盟费 3.98 万元，保证金 1 万元','加盟费 4.98 万元，另收保证金 1 万元'],
 ['开店预算表里的合计金额没有包含哪两项？','房租和转让费','装修和首批铺货','设备和开业前物料'],
 ['如果当月进货额为 20 万元，管理费和信息费合计是多少？','1,500 元','2,000 元','2,400 元'],
 ['按资料中的 2026 年政策，哪一项免费？','门店装修施工','门店布局与设计','首批水果铺货'],
 ['以下哪处铺位同时满足面积、门面宽度和商圈人口的要求？','60 ㎡，面宽 8 米，商圈 4 万人','45 ㎡，面宽 9 米，商圈 5 万人','75 ㎡，面宽 6 米，商圈 4 万人'],
 ['看中一处铺面，房东催签租约，应该怎样处理？','直接签约，再联系总部','拍照发给专员就签约','先报备并完成现场评估，审批通过再签约'],
 ['新店员工应当怎样完成开业前培训？','参加半天理论学习后直接上岗','在指定培训门店培训 7 天并通过考核','和加盟商一起参加 21 天培训即可']
]
const fields=[['name','姓名','示例申请人'],['phone','联系电话','13800000000'],['age','年龄段',['18–25 岁','26–35 岁','36–45 岁','46 岁及以上']],['city','常住城市','西安'],['target','意向开店区域','西安雁塔'],['budget','投资预算',['20 万元以下','20–30 万元','30–50 万元','50 万元以上']],['store','店铺情况',['尚未选址','已有意向铺面','已有店铺']],['plan','预计开店时间',['3 个月内','3–6 个月','半年以后','暂未确定']],['experience','经营经验',['无水果零售经验','有水果零售经验','无其他行业经营经验','有其他行业经营经验']],['operation','经营模式',['加盟商自己经营','加盟商雇店长经营','加盟商和店长共同经营','加盟商和合伙人共同经营']],['investment','投资方式',['合伙投资','独立投资']],['training','能否安排 21 天培训',['可以安排','需要协调时间','目前无法安排']]]

const seed={title:'加盟学习中心',intro:'了解加盟条件与开店预算，通过测评后即可申请。',time:'约 6 分钟',pass:80,
 docs:docs.map((title,d)=>({id:'d'+d,title,caption:captions[d],file:String(d),share:false,items:lessons.slice(bounds[d],bounds[d+1]).map(([title,heading,body,tip],i)=>({id:'s'+(i+bounds[d]),title,heading,body,tip,ref:sources[i+bounds[d]]}))})),
 questions:quiz.map(([text,...opts],i)=>({id:'q'+i,text,opts,answer:[1,0,2,1,0,2,1,0,2,1][i],approved:false,link:'s'+i}))}
const states=['待审核','待联系','已邀约','暂缓跟进']
const initial=()=>({read:[],review:[],history:[],passed:false,submitted:null})
const latest=s=>s.history.at(-1)
const summary=r=>[
 '【大秦果果 · 加盟申请】'+r.id,
 '提交时间　'+new Date(r.created).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false}),
 '',
 ...fields.map(([key,title])=>title+'　'+(r[key]||'未填写')),
 '',
 '测评成绩　首次 '+r.history[0].score+' 分，最终 '+latest(r).score+' 分，共 '+r.history.length+' 次',
 '历次成绩　'+r.history.map(h=>h.score+' 分').join(' → '),
 '最终错题　'+(latest(r).wrong.length?(latest(r).titles||latest(r).wrong.map(i=>lessons[i][0])).join('、'):'无')
].join('\n')
function change(s,type,p,record,live=false,m=seed){
 const lessons=m.docs.flatMap(d=>d.items), quiz=m.questions
 const check=(ok,msg='当前进度不允许此操作，请刷新页面')=>{if(!ok)throw Error(msg)}
 if(type==='read'){
  check(Number.isInteger(p)&&lessons[p]&&!s.submitted)
  if(!s.read.includes(p))s.read.push(p)
  s.review=s.review.filter(i=>i!==p)
 }else if(type==='grade'){
  check(!s.passed&&s.read.length===lessons.length&&!s.review.length)
  check(Array.isArray(p)&&p.length===quiz.length&&[...p].every(x=>[0,1,2].includes(x)),'请先完成全部题目')
  const wrong=quiz.map((_,i)=>i).filter(i=>p[i]!==quiz[i].answer)
  const score=Math.floor((quiz.length-wrong.length)*100/quiz.length)
  const titles=wrong.map(i=>lessons.find(l=>l.id===quiz[i].link).title);s.history.push({wrong,titles,score,at:Date.now()})
  s.passed=score>=m.pass
  s.review=s.passed?[]:[...new Set(wrong.map(i=>lessons.findIndex(l=>l.id===quiz[i].link)))]
 }else if(type==='submit'){
  check(s.passed&&p.consent===true,'请通过测评并确认申请信息授权')
  if(s.submitted)return
  const data={}
  for(const [key,title,opt] of fields){
   const v=String(p[key]??'').trim()
   check(v&&v.length<=32&&!/[<>\r\n]/.test(v)&&(!Array.isArray(opt)||opt.includes(v)),'请检查'+title)
   data[key]=v
  }
  check(/^1[3-9][0-9]{9}$/.test(data.phone),'请填写 11 位手机号')
  s.submitted='DQ'+crypto.randomUUID().slice(0,8).toUpperCase()
  record({...data,history:s.history,id:s.submitted,created:Date.now(),status:states[0],note:'',delivery:live?'待发送':'未启用'})
 }else throw Error('操作无效')
}
function decide(r,p){
 if(!r||!states.includes(p.status)||typeof p.note!=='string'||p.note.length>400)throw Error('请检查跟进内容')
 r.status=p.status;r.note=p.note.trim()
}



module.exports={seed,initial,change,decide,summary,fields}

const root=new URL(process.env.DQ_PUBLIC_ORIGIN||'http://127.0.0.1:'+(process.env.DEMO_PORT||18763))
if((root.protocol!=='https:'&&root.hostname!=='127.0.0.1')||root.username||root.password||root.origin==='null')throw Error('请使用有效的 HTTPS 网站地址')
const detailURL=r=>root.origin+'/admin/?id='+encodeURIComponent(r.id)
module.exports.detailURL=detailURL
