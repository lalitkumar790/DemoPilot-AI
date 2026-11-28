'use strict';
let tab,brief,origin;
const $=id=>document.getElementById(id);
(async()=>{try{
 [tab]=await chrome.tabs.query({active:true,currentWindow:true});
 if(!tab.url?.startsWith('https://demopilot-ai.vercel.app/'))throw Error('Open the DemoPilot Studio tab first.');
 brief=await chrome.tabs.sendMessage(tab.id,{type:'studio-target'});
 const u=new URL(brief.url);if(u.protocol!=='https:'||u.username||u.password||u.search||!u.hostname.includes('.')||/^\d|:/.test(u.hostname)||/\.(local|internal|localhost|test|invalid|onion)$/i.test(u.hostname))throw Error('Enter a public HTTPS project URL without query parameters.');
 origin=u.origin+'/*';$('target').textContent=u.href;$('grant').disabled=false;
}catch(e){$('status').textContent=e.message}})();
$('grant').onclick=async()=>{try{
 if(!await chrome.permissions.request({origins:[origin]}))throw Error('Site access declined.');
 $('status').textContent='Exploring project. Return to the studio.';
 await chrome.runtime.sendMessage({type:'popup-scan',studioId:tab.id,url:brief.url,explore:brief.explore});
}catch(e){$('status').textContent=e.message}};