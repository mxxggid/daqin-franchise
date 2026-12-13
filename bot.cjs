'use strict'
const WebSocket=require('./ws')
const crypto=require('node:crypto')
const {summary,detailURL}=require('./flow.cjs')
const safe=msg=>Object.assign(new Error(msg),{public:true})
const random=()=>crypto.randomBytes(16).toString('hex')
class Bot {
 constructor(p,bind){
  this.id=String(p.bot||'').trim()
  this.secret=String(p.secret||'').trim()
  if(!/^[a-zA-Z0-9_-]{4,160}$/.test(this.id)||!/^\S{8,300}$/.test(this.secret))throw safe('请填写专用智能机器人的 Bot ID 和 Secret')
  this.bind=bind;this.tag=random();this.requests=new Map()
  this.ticket=crypto.randomBytes(5).toString('hex').toUpperCase()
  this.until=Date.now()+600000;this.retries=0;this.ready=false;this.closed=false
 }
 start(){
  if(this.closed)return
  this.status='连接中'
  const socket=this.socket=new WebSocket('wss://openws.work.weixin.qq.com',{handshakeTimeout:10000,perMessageDeflate:false,maxPayload:1024*1024,followRedirects:false})
  socket.on('open',async()=>{
   if(this.closed||socket!==this.socket)return
   try{
    await this.rpc('aibot_subscribe',{bot_id:this.id,secret:this.secret})
    if(this.closed||socket!==this.socket)return
    this.ready=true;this.retries=0;this.status='已连接'
    this.heartbeat=setInterval(()=>this.rpc('ping').catch(()=>socket.terminate()),25000)
   }catch(e){if(e.refused)this.stop('认证失败（'+e.code+'），请检查 Bot ID、Secret 和长连接模式');else socket.terminate()}
  })
  socket.on('message',bytes=>{
   if(this.closed||socket!==this.socket)return
   let f
   try{f=JSON.parse(bytes.toString())}catch{return}
   if(!f||typeof f!=='object')return
   if(f.cmd==='aibot_event_callback'&&f.body?.event?.eventtype==='disconnected_event'){
    this.stop('该机器人已在其他服务上线，请使用专用机器人');return
   }
   if(f.cmd==='aibot_msg_callback'){
    const b=f.body
    if(!this.ready||!this.ticket||Date.now()>this.until||b?.chattype!=='single'||b.msgtype!=='text'||b.aibotid&&b.aibotid!==this.id)return
    const uid=b.from?.userid
    if(typeof uid!=='string'||!uid||uid.length>512||/[|,\s]/.test(uid)||uid.toLowerCase()==='@all')return
    if(String(b.text?.content||'').trim().toUpperCase()!==this.ticket)return
    this.ticket='';this.user=uid
    this.bind(this)
    return
   }
   const id=f.headers?.req_id,job=this.requests.get(id)
   if(!job||!Number.isInteger(f.errcode))return
   clearTimeout(job.timer);this.requests.delete(id)
   if(f.errcode===0)job.resolve()
   else job.reject(Object.assign(safe('企微机器人错误 '+f.errcode+'，请确认机器人有单聊推送权限'),{refused:true,code:f.errcode}))
  })
  socket.on('error',()=>socket.terminate())
  socket.on('close',()=>{
   if(socket!==this.socket)return
   this.reset()
   if(this.closed)return
   if(this.retries++>=7){this.stop('无法连接企业微信，请检查网络后重新连接');return}
   this.status='连接中断，正在重连'
   this.retry=setTimeout(()=>this.start(),Math.min(30000,1000*2**(this.retries-1)))
  })
 }
 rpc(cmd,body){
  return new Promise((resolve,reject)=>{
   if(this.closed||this.socket?.readyState!==WebSocket.OPEN)return reject(safe('企微机器人未连接'))
   const req_id=cmd+'_'+random()
   const timer=setTimeout(()=>{this.requests.delete(req_id);reject(safe('企微响应超时，请核对是否收到'))},10000)
   this.requests.set(req_id,{resolve,reject,timer})
   this.socket.send(JSON.stringify({cmd,headers:{req_id},body}),err=>{
    if(err){clearTimeout(timer);this.requests.delete(req_id);reject(safe('企微连接中断'))}
   })
  })
 }
 async send(r,code){
  if(!this.ready||!this.user)throw safe('机器人未连接或未绑定')
  const text=summary(r).replace(/[\\[*_~\]<>]/g,x=>'\\'+x)
  const content=text+(code?'\n\n**测试收件验证码 '+code+'**，请在 10 分钟内回填至招商工作台。':'')+'\n\n[查看申请详情]('+detailURL(r)+')'
  return this.rpc('aibot_send_msg',{chatid:this.user,msgtype:'markdown',markdown:{content}})
 }
 reset(){
  this.ready=false;clearInterval(this.heartbeat)
  for(const job of this.requests.values()){clearTimeout(job.timer);job.reject(safe('企微连接已断开'))}
  this.requests.clear()
 }
 stop(reason='已断开'){
  this.closed=true;this.status=reason;this.secret='';this.ticket=''
  clearTimeout(this.retry);this.reset();this.socket?.terminate()
 }
}
module.exports=Bot
