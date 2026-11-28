'use strict';
const ORIGIN='https://demopilot-ai.vercel.app';
const post=(type,props={})=>window.postMessage({type,...props},ORIGIN);
chrome.runtime.onMessage.addListener((m,_s,reply)=>{
 if(m.type==='studio-target'){reply({url:document.getElementById('urls')?.value.trim()||'',explore:!!document.getElementById('explore')?.checked});return}
 if(m.type==='scan-status')post('DEMO_COMPANION_STATUS',{message:m.message});
 if(m.type==='interaction-result')post('DEMO_COMPANION_INTERACTION',{root:m.root,observation:m.observation});
 if(m.type==='scan-result')post('DEMO_COMPANION_RESULT',{url:m.url,snapshots:m.snapshots});
});
window.addEventListener('message',e=>{
 if(e.source!==window||e.origin!==ORIGIN||!e.data)return;
 if(e.data.type==='DEMO_STUDIO_HELLO')post('DEMO_COMPANION_READY');
 if(e.data.type==='DEMO_STUDIO_SCAN')chrome.runtime.sendMessage({type:'scan',url:e.data.url,explore:e.data.explore}).catch(()=>post('DEMO_COMPANION_STATUS',{message:'Companion unavailable. Reload the studio.'}));
 if(e.data.type==='DEMO_STUDIO_INSPECT')chrome.runtime.sendMessage({type:'inspect',url:e.data.url,label:e.data.label,test:e.data.test}).catch(()=>post('DEMO_COMPANION_STATUS',{message:'Could not inspect screen.'}));
 if(e.data.type==='DEMO_STUDIO_OPEN')chrome.runtime.sendMessage({type:'open',url:e.data.url,label:e.data.label}).catch(()=>post('DEMO_COMPANION_STATUS',{message:'Scene could not be opened.'}));
});
post('DEMO_COMPANION_READY');