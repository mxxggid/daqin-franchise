'use strict'
const {randomInt,randomBytes}=require('node:crypto')
const {summary,detailURL}=require('./flow.cjs')
const hints={
 40013:'请检查企业 ID',40001:'请检查应用 Secret',40014:'令牌失效',40003:'请核对成员 UserID',
 40056:'请核对 AgentId',40096:'请核对 AgentId',41004:'缺少 Secret',42001:'令牌已过期',
 48002:'应用无接口权限',60020:'请在企业微信后台核对应用的可信 IP',60011:'应用没有访问该成员的权限',
 81013:'请确认成员 UserID 正确且在应用可见范围内',45009:'请求过于频繁',301002:'请检查应用配置和可信 IP'
}
const problem=msg=>{throw Object.assign(Error(msg),{public:true})}
function config(p){
 const clean=k=>typeof p[k]==='string'?p[k].trim():''
 const [corp,agent,secret,user]=['corp','agent','secret','user'].map(clean)
 if(!/^[a-zA-Z0-9_-]{3,80}$/.test(corp)||!/^\d{1,12}$/.test(agent)||!Number(agent)||!/^\S{10,256}$/.test(secret))problem('请检查企业 ID、AgentId 和应用 Secret')
 if(!/^[a-zA-Z0-9_.@-]{1,64}$/.test(user)||user.toLowerCase()==='@all')problem('仅可填写一位企业成员的 UserID')
 return {corp,agent,secret,user,tag:randomBytes(16).toString('hex')}
}
async function call(route,body){
 let data
 try{
  const res=await fetch('https://qyapi.weixin.qq.com/cgi-bin/'+route,{method:body?'POST':'GET',headers:{'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(10000),redirect:'error'})
  if(!res.ok)throw Error()
  data=await res.json()
 }catch{problem('连接企业微信失败，请检查本机网络或代理设置')}
 if(data.errcode!==0){
  const code=Number(data.errcode)
  throw Object.assign(Error('企微错误 '+code+'，'+(hints[code]||'请在企业微信后台核对配置')),{public:true,code})
 }
 if(data.invaliduser||data.unlicenseduser||data.invalidparty||data.invalidtag)problem('接收成员无效或不在应用可见范围内')
 return data
}
async function deliver(c,r,code){
 const text=summary(r)+(code?'\n本次为虚构申请。收件验证码 '+code+'，请在 10 分钟内回填到测试工作台。':'')+'\n\n<a href="'+detailURL(r)+'">查看申请详情</a>'
 for(let i=0;i<2;i++){
  if(!c.token||Date.now()>=c.expiry){
   const data=await call('gettoken?'+new URLSearchParams({corpid:c.corp,corpsecret:c.secret}))
   if(!data.access_token)problem('未获取到应用令牌')
   c.token=data.access_token;c.expiry=Date.now()+Math.max(0,(Number(data.expires_in)||7200)-180)*1000
  }
  try{
   await call('message/send?access_token='+encodeURIComponent(c.token),{touser:c.user,agentid:Number(c.agent),msgtype:'text',text:{content:text},enable_duplicate_check:1,duplicate_check_interval:1800})
   return
  }catch(e){if(i===1||![40014,42001].includes(e.code))throw e;c.token=null}
 }
}
module.exports={config,deliver,problem,pin:()=>String(randomInt(100000,1000000))}
