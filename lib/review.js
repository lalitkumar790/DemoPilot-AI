'use strict';
const dns=require('node:dns').promises,https=require('node:https'),net=require('node:net');
function publicIPv4(s){
 if(net.isIP(s)!==4)return false;
 const [a,b,c]=s.split('.').map(Number);
 return !(a===0||a===10||a===127||a>=224||a===169&&b===254||a===172&&b>=16&&b<=31||a===192&&(b===168||b===0||b===88&&c===99||b===31&&c===196||b===52&&c===193||b===175&&c===48)||a===100&&b>=64&&b<=127||a===198&&(b===18||b===19||b===51&&c===100)||a===203&&b===0&&c===113);
}
function parseUrl(raw){
 const u=new URL(raw);
 if(u.protocol!=='https:'||u.username||u.password||u.port||!u.hostname.includes('.')||u.hostname.endsWith('.')||net.isIP(u.hostname)||/\.(local|internal|localhost|test|invalid|example|onion)$/i.test(u.hostname))throw Error('Only public HTTPS hostnames on port 443 are supported.');
 u.hash='';return u;
}
async function readPublic(raw){
 const u=parseUrl(raw);
 let timeout;
 const addresses=await Promise.race([dns.resolve4(u.hostname),new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('DNS timeout')),2500)})]).finally(()=>clearTimeout(timeout));
 if(!addresses.length||addresses.some(x=>!publicIPv4(x)))throw Error('Private or reserved DNS address blocked.');
 const ip=addresses[0];
 return new Promise((resolve,reject)=>{
  const req=https.request(u,{method:'GET',agent:false,family:4,lookup:(_host,opts,cb)=>opts.all?cb(null,[{address:ip,family:4}]):cb(null,ip,4),headers:{'User-Agent':'DemoPilot/0.2 read-only review','Accept':'text/html,application/json,text/plain'}},res=>{
   if(res.statusCode>=300&&res.statusCode<400){res.resume();return reject(Error('Redirect not followed; enter the final HTTPS URL.'))}
   if(res.statusCode!==200){res.resume();return reject(Error('HTTP '+res.statusCode))}
   if(!/^(text\/(html|plain|markdown)|application\/(json|xhtml\+xml))/i.test(res.headers['content-type']||'')){res.destroy();return reject(Error('Unsupported content type'))}
   let size=0;const chunks=[];res.on('data',c=>{size+=c.length;if(size>500000){req.destroy(Error('Response exceeds 500 KB'));return}chunks.push(c)});res.on('end',()=>resolve(Buffer.concat(chunks).toString('utf8')));res.on('error',reject);
  });const timer=setTimeout(()=>req.destroy(Error('Request timeout')),5000);req.on('close',()=>clearTimeout(timer));req.on('error',reject);req.end();
 });
}
function plain(s){return s.replace(/<(script|style|noscript|svg)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,' ').replace(/<!--[\s\S]*?-->/g,' ').replace(/<[^>]+>/g,' ').replace(/&(?:amp|lt|gt|quot|nbsp|#39);/g,x=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&nbsp;':' ','&#39;':"'"}[x])).replace(/\s+/g,' ').trim()}
function pageInfo(url,html){
 const u=parseUrl(url),links=[];
 for(const m of html.matchAll(/<a\b[^>]*\bhref\s*=\s*["']([^"']+)["']/gi)){
  try{const a=parseUrl(new URL(m[1],u).href);if(a.origin===u.origin&&!a.search&&a.href!==u.href&&!/logout|signout|delete|unsubscribe|\.(pdf|zip|png|jpg)$/i.test(a.pathname)&&!links.includes(a.href))links.push(a.href)}catch{}
 }
 const headings=[...html.matchAll(/<h[1-3]\b[^>]*>([\s\S]*?)<\/h[1-3]>/gi)].map(m=>plain(m[1]).slice(0,160)).filter(Boolean).slice(0,12);
 const controls=[...html.matchAll(/<(button|a)\b[^>]*>([\s\S]*?)<\/\1>/gi)].map(m=>plain(m[2]).slice(0,100)).filter(Boolean).slice(0,24);
 return {url:u.href,headings,controls,title:plain(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]||u.hostname).slice(0,200),text:plain(html).slice(0,12000),links:links.slice(0,8),method:'HTTP HTML only; no JavaScript execution or functional testing'};
}
async function inspect(raw,read=readPublic){
 const u=parseUrl(raw),m=u.pathname.match(/^\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)\/?$/);
 if(u.hostname==='github.com'&&m){
  const repo=m[2].replace(/\.git$/,'');const base='https://api.github.com/repos/'+encodeURIComponent(m[1])+'/'+encodeURIComponent(repo);
  const [meta,readme,tree]=await Promise.all([read(base).then(JSON.parse),read(base+'/readme').then(JSON.parse),read(base+'/contents').then(JSON.parse).catch(()=>[])]);
  return {url:u.href,title:meta.full_name||m[1]+'/'+repo,text:('Description: '+(meta.description||'')+'\nLanguage: '+(meta.language||'')+'\nRoot files: '+(Array.isArray(tree)?tree.slice(0,45).map(f=>f.path).join(', '):'Unavailable')+'\nREADME:\n'+Buffer.from(readme.content||'','base64').toString('utf8')).slice(0,12000),links:[],method:'GitHub metadata, root listing and README; documented claims only'};
 }
 return pageInfo(u.href,await read(u.href));
}
function plan(project,evidence,errors,duration,context=''){
 const times=[Math.round(duration*.15),Math.round(duration*.25),Math.round(duration*.40)];times.push(duration-times.reduce((a,b)=>a+b,0));
 const good=evidence.filter(e=>e.text.trim()),sources=good.map(e=>e.url),titles=good.map(e=>e.title);
 return {mode:'Template-assisted (not AI-generated)',summary:good.length+' readable sources inspected; '+errors.length+' failed. Content inspection is not proof of functionality.',findings:good.map(e=>({claim:e.title,status:e.method,source:e.url})),gaps:['Demonstrate one complete workflow and show its actual output.','Use independently reproducible metrics; distinguish implemented, simulated and planned work.',...(context?['Validate the supplied notes against observed evidence.']:[]),...errors.map(e=>e.error)],scenes:[
 {title:'Problem & audience',say:'Introduce '+project+' and explain who it helps and why.',show:'Problem statement',source:null},
 {title:'Solution & architecture',say:'Explain the actual implemented approach'+(titles.length?' using '+titles[0]:'')+'. Distinguish documented from tested features.',show:'Architecture or README',source:sources[0]||null},
 {title:'Live workflow & evidence',say:'Demonstrate the input, action and output in a single reproducible workflow. Explain the key technical decision.',show:'Working interface or hardware',source:sources.at(-1)||null},
 {title:'Results & limitations',say:'State measured results if available, acknowledge limitations and close with the contribution.',show:'Validation results and next steps',source:null}
 ].map((s,i)=>({...s,seconds:times[i]})),questions:['What is your strongest reproducible result?','Which features are implemented versus planned?','How was the approach validated?']};
}
async function review(data,inspector=inspect){
 if(!data||typeof data!=='object'||Array.isArray(data))throw Error('JSON object required');
 if(typeof data.project!=='string'||!data.project.trim())throw Error('Project name required');
 if(!Array.isArray(data.urls)||data.urls.some(x=>typeof x!=='string'||x.length>2048))throw Error('Invalid URL list');
 const project=data.project.trim().slice(0,200),context=String(data.context||'').slice(0,12000),duration=Number(data.duration||180);
 if(!Number.isInteger(duration)||duration<60||duration>900)throw Error('Duration must be 60–900 seconds');
 const urls=[...new Set(data.urls.map(x=>x.trim()).filter(Boolean))].slice(0,4),evidence=[],errors=[];
 const run=async raw=>{try{evidence.push(await inspector(raw))}catch(e){errors.push({url:raw,error:String(e.message||e).slice(0,200)})}};
 await Promise.all(urls.map(run));
 if(data.explore&&urls.length<4){const next=[...new Set(evidence.flatMap(e=>e.links))].filter(x=>!urls.includes(x)).slice(0,4-urls.length);await Promise.all(next.map(run))}
 return {evidence,errors,plan:plan(project,evidence,errors,duration,context)};
}
module.exports={publicIPv4,parseUrl,readPublic,pageInfo,inspect,plan,review};