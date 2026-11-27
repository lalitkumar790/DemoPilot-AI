const {review}=require('../lib/review');
module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','no-store');
 if(req.method==='GET')return res.status(200).json({ok:true,mode:'template',browserRendering:false});
 if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
 try{
  const origin=req.headers.origin;
  if(origin&&new URL(origin).host!==req.headers.host)throw Error('Cross-origin request blocked');
  if(!String(req.headers['content-type']||'').startsWith('application/json'))throw Error('JSON required');
  const data=typeof req.body==='string'?JSON.parse(req.body):req.body;
  if(!data||JSON.stringify(data).length>32000)throw Error('Invalid or oversized payload');
  return res.status(200).json(await review(data));
 }catch(e){return res.status(400).json({error:String(e.message||e).slice(0,200)})}
};