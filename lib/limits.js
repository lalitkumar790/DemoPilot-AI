'use strict';
// Warm-instance guard; does not replace distributed edge rate limits.
function createLimiter({limit=8,windowMs=60000,maxKeys=1500,now=Date.now}={}){
 const buckets=new Map();
 return key=>{
  const t=now();for(const [k,v] of buckets)if(v.until<=t)buckets.delete(k);
  if(!buckets.has(key)){if(buckets.size>=maxKeys)return false;buckets.set(key,{until:t+windowMs,count:0})}
  const b=buckets.get(key);if(b.count>=limit)return false;b.count++;return true;
 };
}
module.exports={createLimiter};