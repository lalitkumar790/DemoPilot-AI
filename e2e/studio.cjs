const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=process.env.BASE_URL||'https://demopilot-ai.vercel.app';
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream']});
 try{
 const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{Object.defineProperty(window,'LanguageModel',{value:undefined,configurable:true});
  // Simulate user-approved screen sharing in headless CI. This is not a native picker test.
  Object.defineProperty(navigator.mediaDevices,'getDisplayMedia',{configurable:true,value:async()=>{
    const c=document.createElement('canvas');c.width=640;c.height=360;const x=c.getContext('2d');let n=0;
    const draw=()=>{x.fillStyle='#193245';x.fillRect(0,0,640,360);x.fillStyle='white';x.font='30px sans-serif';x.fillText('Demo frame '+(++n),30,80)};
    draw();const timer=setInterval(draw,80),stream=c.captureStream(12);const track=stream.getVideoTracks()[0],stop=track.stop.bind(track);track.stop=()=>{clearInterval(timer);stop()};return stream;
  }});
 });
 const r=await page.goto(base,{waitUntil:'domcontentloaded'});assert.equal(r.status(),200);
 await page.locator('#urls').fill(base);
 await page.locator('#duration').selectOption('120');await page.locator('#review').click();
 await page.locator('#result').getByText('Timed demo plan',{exact:true}).waitFor({timeout:30000});
 assert.match(await page.locator('#result').innerText(),/Evidence-based preview|Evidence unavailable/);
 assert.match(await page.locator('#sceneIndex').innerText(),/SCENE 1\//);
 if(await page.locator('#next').isEnabled()){await page.locator('#next').click();assert.match(await page.locator('#sceneIndex').innerText(),/SCENE 2\//)}
 console.log('PASS live review POST and cue navigation');
 await page.getByText('Workflow evidence (manual or browser agent)',{exact:true}).click();
 await page.locator('#obUrl').fill('https://example.com/');await page.locator('#obAction').fill('Open page');await page.locator('#obResult').fill('Reported test result');await page.locator('#addObservation').click();
 assert.match(await page.locator('#observations').innerText(),/not independently verified/);
 await page.locator('#transcript').fill('one two three four five six');await page.locator('#spokenSeconds').fill('3');await page.locator('#analyzeSpeech').click();assert.match(await page.locator('#speechResult').innerText(),/120 words\/min/);
 console.log('PASS workflow evidence and transcript pace');
 await page.locator('#mic').uncheck();await page.locator('#record').click();await page.locator('#stop').waitFor();await page.waitForFunction(()=>!document.getElementById('stop').disabled);await page.waitForTimeout(1100);
 await page.locator('#pause').click();assert.equal(await page.locator('#pause').innerText(),'Resume');await page.locator('#pause').click();await page.waitForTimeout(600);await page.locator('#stop').click();
 await page.locator('#download').waitFor({state:'visible',timeout:15000});
 const dlPromise=page.waitForEvent('download');await page.locator('#download').click();const dl=await dlPromise;const size=(await require('node:fs/promises').stat(await dl.path())).size;assert.ok(size>0);
 console.log('PASS simulated screen capture, pause/resume, stop and nonempty local recording');
 const api=await page.request.post(base+'/api/review',{data:{project:'SSRF guard',urls:['https://127.0.0.1'],duration:120,explore:false}});assert.equal(api.status(),200);const data=await api.json();assert.equal(data.evidence.length,0);assert.equal(data.errors.length,1);
 console.log('PASS live private URL rejection');assert.deepEqual(errors,[]);
 const aiPage=await browser.newPage();const aiErrors=[];aiPage.on('pageerror',e=>aiErrors.push(e.message));
 await aiPage.addInitScript(()=>{
  Object.defineProperty(window,'LanguageModel',{configurable:true,value:{availability:async()=> 'available',create:async()=>({prompt:async()=>JSON.stringify({summary:'Mock model saw the actual interface.',findings:[],gaps:['Validate the output'],questions:['What happens?'],scenes:[{title:'AI opening',say:'Hello. I will show this interface.',show:'Open the visible page',seconds:60,source:null,targetLabel:null},{title:'AI close',say:'Thank you for watching.',show:'Summarize the visible result',seconds:60,source:null,targetLabel:null}]})})}});
 });
 await aiPage.goto(base,{waitUntil:'domcontentloaded'});await aiPage.getByText('On-device AI ready — real AI is the default when no cloud key is selected.',{exact:true}).waitFor();
 await aiPage.locator('#urls').fill(base);await aiPage.locator('#duration').selectOption('120');await aiPage.locator('#explore').uncheck();await aiPage.locator('#review').click();
 await aiPage.getByText('AI-assisted • Chrome on-device model',{exact:true}).waitFor({timeout:30000});assert.match(await aiPage.locator('#say').innerText(),/Hello/);
 console.log('PASS keyless AI UI path with mocked browser model (not live inference)');assert.deepEqual(aiErrors,[]);await aiPage.close();
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});