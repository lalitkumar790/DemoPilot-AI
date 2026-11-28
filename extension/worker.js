'use strict';
const STUDIO='https://demopilot-ai.vercel.app',sessions=new Map();
async function remember(id,s){await chrome.storage.session.set({['session:'+id]:{root:s.root,tabId:s.tabId,pages:[...s.pages],busy:false}})}
async function restore(id){if(sessions.has(id))return sessions.get(id);const key='session:'+id,stored=(await chrome.storage.session.get(key))[key];if(!stored)return null;const s={...stored,pages:new Map(stored.pages)};sessions.set(id,s);return s}
function allowed(raw,origin){const u=new URL(raw);if(u.protocol!=='https:'||u.username||u.password||u.search||!u.hostname.includes('.')||/^\d|:/.test(u.hostname)||/\.(local|internal|localhost|test|invalid|onion)$/i.test(u.hostname)||origin&&u.origin!==origin||/logout|signout|delete|unsubscribe|checkout|payment|oauth|\/auth(?:\/|$)/i.test(u.pathname+u.hash))throw Error('Only safe-looking same-site public HTTPS navigation is supported');return u}
function send(id,message){return chrome.tabs.sendMessage(id,message).catch(()=>{})}
function status(id,message){return send(id,{type:'scan-status',message})}
async function waitPage(id,url){await chrome.tabs.update(id,{url});for(let i=0;i<20;i++){await new Promise(r=>setTimeout(r,350));const t=await chrome.tabs.get(id);if(t.status==='complete'){await new Promise(r=>setTimeout(r,900));return}}throw Error('Page load timed out')}
function collect(){
 const visible=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none'};
 const label=e=>(e.innerText||e.getAttribute('aria-label')||e.getAttribute('title')||'').replace(/\s+/g,' ').trim().slice(0,100);
 const clean=s=>String(s||'').replace(/\s+/g,' ').trim();
 const body=(document.querySelector('main')||document.body).cloneNode(true);body.querySelectorAll('input,textarea,select,script,style,[contenteditable],form,[hidden],[aria-hidden=true]').forEach(e=>e.remove());
 // innerText on the live document reflects rendered CSS; exclude editable and form text nodes.
 const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);const parts=[];let size=0,node;
 while((node=w.nextNode())&&size<4200){const p=node.parentElement;if(!p||p.closest('input,textarea,select,script,style,[contenteditable],form,[hidden],[aria-hidden=true]')||!visible(p))continue;const t=clean(node.textContent);if(t){parts.push(t);size+=t.length}}
 return {url:location.href,title:clean(document.title).slice(0,160),text:parts.join(' ').slice(0,4200),headings:[...document.querySelectorAll('h1,h2,h3,[role=heading]')].filter(visible).map(e=>clean(e.innerText).slice(0,160)).filter(Boolean).slice(0,12),controls:[...new Set([...document.querySelectorAll('button,[role=button],a[href],[role=tab]')].filter(visible).map(label).filter(Boolean))].slice(0,24),links:[...document.querySelectorAll('a[href]')].filter(visible).map(e=>({url:e.href,label:label(e)})).filter(x=>x.label).slice(0,60)};
}
function highlight(label){
 const elements=[...document.querySelectorAll('button,[role=button],a[href],[role=tab]')];const target=elements.find(e=>(e.innerText||e.getAttribute('aria-label')||e.getAttribute('title')||'').replace(/\s+/g,' ').trim()===label);
 if(!target)return false;target.scrollIntoView({behavior:'smooth',block:'center'});const old=target.style.outline,offset=target.style.outlineOffset;target.style.outline='3px solid #14b8a6';target.style.outlineOffset='4px';setTimeout(()=>{target.style.outline=old;target.style.outlineOffset=offset},4000);return true;
}
async function scan(studioId,raw,explore){
 const root=allowed(raw);if(!await chrome.permissions.contains({origins:[root.origin+'/*']})){await status(studioId,'Click the DemoPilot extension icon, then Grant site access & explore.');return}
 await restore(studioId);if(sessions.get(studioId)?.busy){await status(studioId,'A scan is already running.');return}
 const prior=sessions.get(studioId),state={busy:true,root:root.origin,pages:new Map(),tabId:prior?.tabId};sessions.set(studioId,state);
 try{
  if(state.tabId){try{await chrome.tabs.get(state.tabId)}catch{state.tabId=null}}
  if(!state.tabId)state.tabId=(await chrome.tabs.create({url:'about:blank',active:false})).id;
  const queue=[root.href],seen=new Set();
  while(queue.length&&state.pages.size<(explore?4:1)&&seen.size<5){
   const url=queue.shift();if(seen.has(url))continue;seen.add(url);
   await status(studioId,'Inspecting rendered page '+(state.pages.size+1)+': '+url);
   try{
    await waitPage(state.tabId,url);const tab=await chrome.tabs.get(state.tabId);allowed(tab.url,root.origin);
    const [{result:s}]=await chrome.scripting.executeScript({target:{tabId:state.tabId},func:collect});if(!s)continue;const final=allowed(s.url,root.origin).href;s.url=final;
    state.pages.set(final,s);
    if(explore){const links=s.links.map(x=>{try{return {...x,url:allowed(x.url,root.origin).href}}catch{return null}}).filter(Boolean).filter(x=>x.url!==final&&!seen.has(x.url)&&!queue.includes(x.url)&&!/\.(pdf|zip|png|jpg|svg)$/i.test(new URL(x.url).pathname)).sort((a,b)=>Number(/demo|dashboard|simulation|feature|experiment|result|docs|about|project|analytics/i.test(b.label))-Number(/demo|dashboard|simulation|feature|experiment|result|docs|about|project|analytics/i.test(a.label)));for(const x of links.slice(0,5))if(queue.length<6)queue.push(x.url)}
   }catch(e){await status(studioId,'Skipped unavailable page: '+String(e.message).slice(0,120))}
  }
  const snapshots=[...state.pages.values()].map(({links,...x})=>x);
  if(!snapshots.length)throw Error('No rendered page could be inspected. Check URL and site permissions.');
  await remember(studioId,state);await send(studioId,{type:'scan-result',url:raw,snapshots});
 }catch(e){await status(studioId,String(e.message).slice(0,200))}
 finally{state.busy=false}
}
async function openScene(studioId,raw,label){
 const s=await restore(studioId);if(!s||s.busy){await status(studioId,'Scan a project before opening guided scenes.');return}
 const url=allowed(raw,s.root).href,page=s.pages.get(url);if(!page){await status(studioId,'Scene was not part of the rendered scan. Open its link manually.');return}
 if(label&&!page.controls.includes(label))throw Error('Control was not observed on this screen');
 try{await chrome.tabs.get(s.tabId)}catch{s.tabId=(await chrome.tabs.create({url:'about:blank',active:false})).id}
 const current=await chrome.tabs.get(s.tabId);
 if(current.url!==url)await waitPage(s.tabId,url);
 await chrome.tabs.update(s.tabId,{active:true});const t=await chrome.tabs.get(s.tabId);allowed(t.url,s.root);
 await remember(studioId,s);if(label){const [{result:found}]=await chrome.scripting.executeScript({target:{tabId:s.tabId},func:highlight,args:[label]});await status(studioId,found?'Scene opened and relevant control highlighted.':'Scene opened; control no longer visible. Locate it manually.')}
 else await status(studioId,'Scene opened in project tab.');
}

function clickTab(label){
 const matches=[...document.querySelectorAll('[role=tab]')].filter(e=>{const r=e.getBoundingClientRect(),name=(e.innerText||e.getAttribute('aria-label')||'').replace(/\s+/g,' ').trim();return r.width>0&&r.height>0&&name===label&&!e.closest('form')&&!e.matches('a,[disabled],[aria-disabled=true]')&&!e.hasAttribute('href')&&!/delete|remove|reset|payment|buy|send|submit|publish|logout|sign out|checkout/i.test(name)});
 if(matches.length!==1)return false;matches[0].click();return true;
}
async function inspectScene(studioId,raw,label,test){
 const s=await restore(studioId);if(!s||s.busy)throw Error('Scan a project before inspecting a scene.');
 const url=allowed(raw,s.root).href;if(!s.pages.has(url))throw Error('Scene not previously scanned');
 const tab=await chrome.tabs.get(s.tabId),current=allowed(tab.url,s.root).href;if(current!==url)throw Error('Open the target scene before inspecting it.');
 const [{result:before}]=await chrome.scripting.executeScript({target:{tabId:s.tabId},func:collect});
 if(test===true){
  if(!label||!s.pages.get(url).controls.includes(label))throw Error('Control not observed in original scan');
  const [{result:clicked}]=await chrome.scripting.executeScript({target:{tabId:s.tabId},func:clickTab,args:[label]});if(!clicked)throw Error('Only uniquely matched, visible ARIA tabs outside forms may be tested automatically. Operate other features manually, then inspect current screen.');
  await new Promise(r=>setTimeout(r,1000));
 }
 const afterTab=await chrome.tabs.get(s.tabId);if(allowed(afterTab.url,s.root).href!==url)throw Error('Interaction navigated away. Scan the new page instead.');
 const [{result:after}]=await chrome.scripting.executeScript({target:{tabId:s.tabId},func:collect});
 const original=s.pages.get(url);
 await send(studioId,{type:'interaction-result',root:s.root,observation:{url,action:test?'User-approved ARIA tab: '+label:'Manual live screen inspection',beforeText:(test?before.text:original.text).slice(0,1800),afterText:after.text.slice(0,3000),controls:after.controls,changed:(test?before.text:original.text)!==after.text,provenance:'Local rendered observation; not a verified functional outcome'}});
 await status(studioId,'Screen inspected. Review the observation in the studio.');
}
chrome.runtime.onMessage.addListener((m,sender,reply)=>{
 let id=sender.tab?.id;const studioSender=sender.url?.startsWith(STUDIO+'/');
 if(m.type==='popup-scan'&&sender.url===chrome.runtime.getURL('popup.html'))id=m.studioId;
 else if(!studioSender)return;
 if(!Number.isInteger(id))return;
 if(m.type==='scan'||m.type==='popup-scan'){scan(id,m.url,m.explore).catch(e=>status(id,e.message));reply({accepted:true})}
 else if(m.type==='inspect'){inspectScene(id,m.url,m.label,m.test).catch(e=>status(id,e.message));reply({accepted:true})}
 else if(m.type==='open'){openScene(id,m.url,m.label).catch(e=>status(id,e.message));reply({accepted:true})}
});
chrome.tabs.onRemoved.addListener(id=>{sessions.delete(id);chrome.storage.session.remove('session:'+id).catch(()=>{})});