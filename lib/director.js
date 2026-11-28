'use strict';
const {parseUrl}=require('./review');
function clean(s,max){return typeof s==='string'?s.replace(/\s+/g,' ').trim().slice(0,max):''}
function targetUrl(s,origin){
 const u=new URL(s);parseUrl(u.href);
 if(u.origin!==origin||u.search||/logout|signout|delete|unsubscribe|checkout|payment|oauth|\/auth(?:\/|$)/i.test(u.pathname+u.hash))throw Error('Scene URL outside permitted project navigation');
 return u.href;
}
function normalizeSnapshots(items,root){
 if(!Array.isArray(items)||items.length>4)throw Error('Maximum four rendered snapshots');
 const origin=parseUrl(root).origin,seen=new Set();
 return items.map(x=>{
  const url=targetUrl(x.url,origin);if(seen.has(url))throw Error('Duplicate snapshot');seen.add(url);
  const title=clean(x.title,160)||new URL(url).hostname;
  const headings=(Array.isArray(x.headings)?x.headings:[]).slice(0,12).map(h=>clean(h,160)).filter(Boolean);
  const controls=(Array.isArray(x.controls)?x.controls:[]).slice(0,24).map(c=>clean(c,100)).filter(Boolean);
  const visible=clean(x.text,4200);
  return {url,title,headings,controls,text:[visible,...headings,...controls].filter(Boolean).join('\n'),links:[],method:'Rendered browser snapshot supplied by local companion; not a functional test'};
 });
}
function directorPlan(project,evidence,errors,duration,language='English'){
 const good=evidence.filter(e=>e.text.trim()),pages=good.filter(e=>!e.method.includes('GitHub')).slice(0,4);
 const scenes=[];
 const label=e=>e.headings?.[0]||e.title;
 const action=e=>(e.controls||[]).find(x=>!/login|sign in|sign up|delete|pay|buy|logout|submit|send|publish|checkout/i.test(x))||null;
 if(!pages.length){
  return {mode:'Evidence unavailable — not AI-generated',summary:'No readable project screen was collected. Open the site and use the browser companion; no project claims were invented.',findings:[],gaps:['Inspect rendered project pages before presenting.'],scenes:[{title:'Open your project',say:'Today I will demonstrate this project. I will begin by opening its interface.',show:'Open the project manually and inspect the visible interface.',source:null,targetLabel:null,seconds:duration}],questions:[]};
 }
 const lines=(e,i)=>{
  const h=label(e),a=action(e),intro=i===0;
  if(language==='Hindi')return intro?'नमस्कार। आज मैं '+project+' का प्रदर्शन करूँगा। यहाँ आप “'+h+'” देख सकते हैं।'+(a?' अब मैं “'+a+'” विकल्प दिखाऊँगा।':' पहले इस स्क्रीन को देखें।'):'अब हम “'+h+'” स्क्रीन पर हैं।'+(a?' यहाँ “'+a+'” विकल्प दिख रहा है। मैं इसका उपयोग और दिखाई देने वाला परिणाम समझाऊँगा।':' मैं इस स्क्रीन की दिखाई देने वाली जानकारी समझाऊँगा।');
  if(language==='Hinglish')return intro?'Hello everyone, aaj main '+project+' ka demo dunga. Yahan aap “'+h+'” screen dekh sakte hain.'+(a?' Ab main “'+a+'” option dikhaunga.':' Pehle interface ko dekhte hain.'):'Ab hum “'+h+'” screen par hain.'+(a?' Yahan “'+a+'” option hai. Main iska use aur actual output dikhaunga.':' Main yahan dikh rahi information explain karunga.');
  return intro?'Hello everyone. Today I am demonstrating '+project+'. On this opening screen, you can see “'+h+'”.'+(a?' I will begin by showing the “'+a+'” control and what it does.':' I will start with the visible interface.'):'Next, we are looking at “'+h+'”.'+(a?' Notice the “'+a+'” control. I will demonstrate its behavior and explain the result as it appears.':' I will walk through the information visible on this screen.');
 };
 for(const [i,e] of pages.entries()){const a=action(e);scenes.push({title:label(e),say:lines(e,i),show:a?'Locate “'+a+'”. If safe, operate it yourself and describe the actual output.':'Show the visible heading and explain the information on this page.',source:e.url,targetLabel:a})}
 if(scenes.length===1){const e=pages[0],a=(e.controls||[]).filter(x=>x!==scenes[0].targetLabel&&!/login|sign in|delete|pay|send|submit|publish|checkout/i.test(x))[0];scenes.push({title:a||'Demonstrate the interface',say:language==='Hindi'?'अब मैं इस इंटरफ़ेस पर एक उदाहरण दिखाऊँगा और वास्तविक परिणाम समझाऊँगा।':language==='Hinglish'?'Ab main isi interface par ek example dikhaunga aur actual result explain karunga.':a?'Next, I will show the “'+a+'” option. I will explain the result after it appears, rather than assuming what it does.':'Now I will demonstrate one available workflow and describe what actually happens.',show:a?'Locate “'+a+'” and demonstrate it if safe.':'Choose a visible workflow and demonstrate the actual result.',source:e.url,targetLabel:a||null})}
 scenes.push({title:'Close the demonstration',say:language==='Hindi'?'यह मेरा प्रदर्शन था। मैंने स्क्रीन पर दिखाई देने वाली कार्यक्षमता दिखाई है। धन्यवाद।':language==='Hinglish'?'Yeh tha mera demo. Maine screen par available functionality dikhayi hai. Thank you.':'That concludes the demonstration. I have shown the available interface and will distinguish what was demonstrated from what still needs testing. Thank you.',show:'Recap the observed workflow, its result and any limitations.',source:pages.at(-1).url,targetLabel:null});
 const n=scenes.length,each=Math.floor(duration/n);scenes.forEach((s,i)=>s.seconds=i===n-1?duration-each*(n-1):each);
 return {mode:'Evidence-based preview — not AI-generated',summary:pages.length+' project screen(s) inspected. Preview narration is grounded in visible labels, not inferred functionality.',findings:good.map(e=>({claim:e.title,status:e.method,source:e.url})),gaps:['Use the real AI mode for deeper project-specific narration.','Verify each workflow and explain the actual output; no control has been functionally tested.',...errors.map(e=>e.error)],scenes,questions:['What outcome did the demonstrated workflow produce?','What has not been validated?']};
}
module.exports={normalizeSnapshots,directorPlan,targetUrl};