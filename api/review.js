const {review,parseUrl}=require('../lib/review');
const {normalizeSnapshots,directorPlan}=require('../lib/director');
const {enhance,MODEL}=require('../lib/intelligence');
const {createLimiter}=require('../lib/limits');
const allow=createLimiter();
module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','no-store');
 if(req.method==='GET')return res.status(200).json({ok:true,version:'0.5.1',mode:'URL-first director; on-device or optional user-key AI',model:MODEL,browserRendering:'local companion',rateLimit:'warm instance'});
 if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
 try{
  const origin=req.headers.origin;
  if(origin&&new URL(origin).host!==req.headers.host)throw Error('Cross-origin request blocked');
  if(!String(req.headers['content-type']||'').startsWith('application/json'))throw Error('JSON required');
  if(!allow(String(req.headers['x-vercel-forwarded-for']||req.headers['x-forwarded-for']||'unknown').split(',')[0].trim().slice(0,100)))return res.status(429).json({error:'Too many reviews; retry in one minute.'});
  const data=typeof req.body==='string'?JSON.parse(req.body):req.body;
  if(!data||JSON.stringify(data).length>32000)throw Error('Invalid or oversized payload');
  const {gatewayKey,aiConsent,snapshots,...brief}=data;
  let report;
  if(brief.director===true){
   if(!Array.isArray(brief.urls)||typeof brief.urls[0]!=='string')throw Error('Enter your project HTTPS URL');
   const root=parseUrl(brief.urls[0]);if(root.search)throw Error('Enter a project URL without query parameters');
   const duration=Number(brief.duration||180);if(!Number.isInteger(duration)||duration<60||duration>900)throw Error('Invalid duration');
   brief.project=String(brief.project||root.hostname).slice(0,200);
   if(Array.isArray(snapshots)&&snapshots.length){const evidence=normalizeSnapshots(snapshots,root.href);report={evidence,errors:[]}}
   else report=await review(brief);
   if(report.evidence.length)brief.project=report.evidence[0].title||brief.project;
   report.plan=directorPlan(brief.project,report.evidence,report.errors,duration,brief.language);
  }else report=await review(brief);
  if(aiConsent===true&&gatewayKey){
   try{report.plan=await enhance(brief,report,gatewayKey);report.ai={status:'generated',model:MODEL}}
   catch(e){report.ai={status:'fallback',reason:'AI generation unavailable or failed evidence/timing validation. Check the key, credits and source content.'}}
  }else report.ai={status:'not requested'};
  return res.status(200).json(report);
 }catch(e){return res.status(400).json({error:String(e.message||e).slice(0,200)})}
};