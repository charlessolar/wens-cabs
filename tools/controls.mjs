// Checks keyboard and mouse input in a separate headless Chrome profile.
// Start the Vite server first. Run: node tools/controls.mjs
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

// WENS_PLAY=1 checks the standalone play.html opened directly from disk.
const offline=!!process.env.WENS_PLAY;
const baseUrl=offline ? (process.env.WENS_PLAY==='1' ? pathToFileURL(path.resolve('play.html')).href : process.env.WENS_PLAY) : 'http://localhost:5176/';
const chrome=process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'wens-controls-'));
const port=9337;
const rendererArgs=process.env.WENS_GPU ? [] : ['--use-angle=swiftshader','--enable-unsafe-swiftshader'];
const browser=spawn(chrome,['--headless=new','--no-first-run',...rendererArgs,
  '--window-size=1600,1000','--remote-debugging-port='+port,'--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let ws;
try{
  let targets;
  for(let i=0;i<50;i++){
    try{targets=await (await fetch('http://127.0.0.1:'+port+'/json')).json();break;}catch{await sleep(200);}
  }
  const page=targets.find(t=>t.type==='page');
  ws=new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej;});
  let id=0;const pending=new Map();const errors=[];
  ws.onmessage=e=>{
    const m=JSON.parse(e.data);
    if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);}
    if(m.method==='Runtime.exceptionThrown'){const d=m.params.exceptionDetails;errors.push((d.exception?.description||d.text)+' ('+(d.url||'')+':'+(d.lineNumber??'')+')');}
  };
  const call=(method,params={})=>new Promise(res=>{const n=++id;pending.set(n,res);ws.send(JSON.stringify({id:n,method,params}));});
  const ev=async expression=>{
    const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
    if(r.result?.exceptionDetails)throw new Error(JSON.stringify(r.result.exceptionDetails));
    return r.result?.result?.value;
  };
  const requests=[];
  await call('Runtime.enable');await call('Page.enable');
  if(offline){
    const previous=ws.onmessage;
    ws.onmessage=e=>{previous(e);const m=JSON.parse(e.data);if(m.method==='Network.requestWillBeSent'){const u=m.params.request.url;if(!u.startsWith('file:')&&!u.startsWith('data:')&&!u.startsWith('blob:')&&u!=='about:blank'&&!u.startsWith(baseUrl))requests.push(u);}};
    await call('Network.enable');
    if(baseUrl.startsWith('file:'))await call('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
  }
  await call('Emulation.setDeviceMetricsOverride',{width:1600,height:1000,deviceScaleFactor:1,mobile:false});

  const keyInfo=k=>{
    if(/^[0-9]$/.test(k))return {key:k,code:'Digit'+k,windowsVirtualKeyCode:48+Number(k)};
    if(k===' ')return {key:' ',code:'Space',windowsVirtualKeyCode:32};
    if(k==='Escape')return {key:k,code:k,windowsVirtualKeyCode:27};
    if(k==='Enter')return {key:k,code:k,windowsVirtualKeyCode:13};
    return {key:k.toLowerCase(),code:'Key'+k.toUpperCase(),windowsVirtualKeyCode:k.toUpperCase().charCodeAt(0)};
  };
  const down=k=>call('Input.dispatchKeyEvent',{type:'keyDown',...keyInfo(k)});
  const up=k=>call('Input.dispatchKeyEvent',{type:'keyUp',...keyInfo(k)});
  const key=async k=>{await down(k);await up(k);await sleep(120);};
  const displayed=()=>ev("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))");
  const snapshot=async()=>{
    await key('P');
    const s=await ev("JSON.parse(localStorage.getItem('wens-cabs-save')||'null')");
    await key('P');
    return s;
  };
  const open=async()=>{
    await call('Page.navigate',{url:baseUrl+'?reload='+Date.now()});
    for(let i=0;i<50;i++){await sleep(200);if(await ev("!!document.querySelector('canvas')"))break;}
    await sleep(500);
    assert.equal(await ev("!document.getElementById('title-screen').hidden"),true,'title screen opens');
    await ev("document.activeElement && document.activeElement.blur()");
    await key('Enter');
    assert.equal(await ev("document.getElementById('title-screen').hidden"),true,'Enter starts from title');
  };
  const point=async text=>ev("(()=>{const e=[...document.querySelectorAll('.labels > *')].find(e=>!e.hidden&&e.textContent.startsWith("+
    JSON.stringify(text)+"));if(!e)return null;const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()");
  const fleet=s=>s.cars.filter(c=>c.owner==='wen');
  const route=(s,a,b)=>s.routes.find(r=>(r.from===a&&r.to===b)||(r.from===b&&r.to===a));

  await open();
  await key('Q');await key('1');await key('Escape');
  await key('Q');await key('1');await key('2');
  await sleep(150);
  let s=await snapshot();
  assert.equal(s.routes.length,1,'Q draws one route');
  const initialFare=route(s,0,1).fare;
  assert.ok([2,4,6].includes(initialFare));
  console.log('Q: route drawn from Apartments to Night Market at $'+initialFare);

  await key('W');await sleep(100);
  s=await snapshot();
  assert.equal(route(s,0,1).fare,initialFare,'opening W does not change fare');
  assert.equal(await ev("!document.getElementById('tray').hidden"),true,'W shows fare choices');
  await key('W');
  s=await snapshot();
  assert.equal(route(s,0,1).fare,initialFare,'previewing another fare does not apply it');
  await key('Enter');await sleep(100);
  s=await snapshot();
  const confirmed=initialFare===2?4:initialFare===4?6:2;
  assert.equal(route(s,0,1).fare,confirmed,'Enter confirms previewed fare');

  await key('W');await key('3');await sleep(100);
  s=await snapshot();
  assert.equal(route(s,0,1).fare,6,'W and 3 choose $6');
  console.log('W: fare panel opened without changing fare; preview confirmed with Enter');

  await key('Escape');
  await down('W');await sleep(80);
  await key('Q');
  await key('1');
  for(let i=0;i<3;i++){
    const shown=await ev("[...document.querySelectorAll('[data-draft].chosen')].map(e=>Number(e.dataset.draft))[0]");
    if(shown===6)break;
    await key('Q');
  }
  await key('3');
  await up('W');await sleep(150);
  s=await snapshot();
  assert.equal(route(s,0,2)?.fare,6,'hold W during Q sets the drawn route fare');
  assert.equal(route(s,0,1).fare,6);
  console.log('Hold W + Q: drew Noodle Hall route at $6');

  await key('E');
  assert.equal(await ev("!document.getElementById('tray').hidden"),true);
  await key('1');await sleep(100);
  s=await snapshot();
  assert.equal(fleet(s).length,2,'E and 1 buy a taxi');
  console.log('E + 1: bought a taxi; fleet',fleet(s).length);

  await key('R');await sleep(100);
  s=await snapshot();
  assert.equal(fleet(s)[0].parked,true,'R parks');
  await key('R');await sleep(100);
  s=await snapshot();
  assert.equal(fleet(s)[0].parked,false,'R resumes');
  console.log('R: parked and resumed Wen');

  await key('Escape');
  await key(' ');
  await key('4');
  await sleep(150);
  s=await snapshot();
  assert.ok(s.dispatchReady>s.time,'Space dispatches and starts cooldown');
  console.log('Space + 4: dispatched free cars to Club');

  await open();
  const a=await point('1 · Apartments'),b=await point('4 · Club');
  assert.ok(a&&b,'place labels visible');
  await call('Input.dispatchMouseEvent',{type:'mousePressed',x:a.x,y:a.y,button:'left',clickCount:1});
  await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:b.x,y:b.y,button:'left',buttons:1});
  await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:b.x,y:b.y,button:'left',clickCount:1});
  await sleep(200);
  s=await snapshot();
  assert.ok(route(s,0,3),'mouse drag draws a route');
  console.log('Mouse: dragged a route from Apartments to Club');

  await open();
  assert.equal((await ev("document.querySelector('.top').textContent")).includes('Festival starts in'),true,'festival goal is visible before the festival');
  // The first route uses the same fare as the advice when both describe the same route.
  const opening=await ev("document.getElementById('advice').textContent");
  console.log('Opening advice:',opening);
  await key('Q');await key('1');
  await down('W');await sleep(50);await displayed();
  const before=await ev("[...document.querySelectorAll('[data-draft].chosen')].map(e=>Number(e.dataset.draft))[0]");
  await key('Q');
  await up('W');await displayed();
  await key('4');await sleep(150);await displayed();
  s=await snapshot();
  const after=before===2?4:before===4?6:2;
  assert.equal(route(s,0,3)?.fare,after,'Q pressed again while holding W changes draft fare');
  console.log('Begin route, hold W, press Q: draft fare changed to $'+after);


  // Pause for 12 seconds and verify that paused time is not applied on resume.
  await open();
  await key('Q');await key('1');await key('4');
  await sleep(1800);
  await key('P');
  const pauseSave=JSON.parse(await ev("localStorage.getItem('wens-cabs-save')"));
  await sleep(12000);
  await key('P');
  await sleep(250);
  await key('P');
  const afterPause=JSON.parse(await ev("localStorage.getItem('wens-cabs-save')"));
  const advanced=afterPause.time-pauseSave.time;
  assert.ok(advanced>=0&&advanced<1.2,'pause does not accumulate time: '+pauseSave.time+' -> '+afterPause.time);
  console.log('Pause: 12 seconds paused; game advanced '+advanced.toFixed(2)+'s around resume ('+pauseSave.time+' -> '+afterPause.time+')');

  await open();
  await key('E');await key('1');await sleep(150);
  await key('Escape');
  await key(' ');
  await key('1');
  await sleep(150);
  await key('P');
  s=JSON.parse(await ev("localStorage.getItem('wens-cabs-save')"));
  assert.ok(s.dispatchReady>s.time,'Space dispatches to Apartments: '+s.message);
  assert.ok(fleet(s).some(c=>c.dispatch===0||c.at===0),'dispatched car goes to Apartments');
  console.log('Space + 1: dispatched free cars to Apartments');

  const openBookmark=async(level,query)=>{
    await call('Page.navigate',{url:baseUrl+query+'&reload='+Date.now()});
    if(!offline)return;
    for(let i=0;i<50;i++){await sleep(100);if(await ev("!!document.querySelector('canvas')"))break;}
    await sleep(300);
    await ev("document.getElementById('"+(level===4?'practice-big':'practice-share')+"').click()");
  };
  for(const [level,width,height] of [[3,1600,1000],[4,1280,720]]){
    await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
    await openBookmark(level,'?bookmark='+level);
    await sleep(1200);
    await key('P');
    s=JSON.parse(await ev("localStorage.getItem('wens-cabs-save')"));
    assert.equal(s.level,level,'opened later bookmark');
    await key('Q');
    const garagePoint=id=>ev("(()=>{const e=document.querySelector('.labels [data-garage=\""+id+"\"]');if(!e||e.hidden)return null;const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()");
    const g1=await garagePoint(0),g2=await garagePoint(4);
    assert.ok(g1&&g2,'garage badges are visible');
    for(const g of [g1,g2]){
      await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:g.x,y:g.y});
      await call('Input.dispatchMouseEvent',{type:'mousePressed',x:g.x,y:g.y,button:'left',clickCount:1});
      await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:g.x,y:g.y,button:'left',clickCount:1});
      await sleep(120);
    }
    await key('P');await sleep(1200);await key('P');
    s=JSON.parse(await ev("localStorage.getItem('wens-cabs-save')"));
    assert.ok(s.links.length>0,'Q and two Garage badges link garages');
    console.log('Level '+level+': Q and Garage badges linked garages');

    const layout=await ev(`(()=>{
      const top=document.querySelector('.top').getBoundingClientRect();
      const bottom=document.querySelector('.bottom').getBoundingClientRect();
      const ls=[...document.querySelectorAll('.labels > *')].filter(e=>!e.hidden).map(e=>{const r=e.getBoundingClientRect();return {text:e.textContent,place:e.dataset.place,x:r.x,y:r.y,r:r.right,b:r.bottom};});
      const bad=[];
      for(let i=0;i<ls.length;i++){
        const a=ls[i];
        if(a.x< -1||a.r>innerWidth+1||a.y<top.bottom-1||a.b>bottom.top+1)bad.push('outside: '+a.text);
        for(let j=i+1;j<ls.length;j++){const b=ls[j];if(a.x<b.r-1&&a.r>b.x+1&&a.y<b.b-1&&a.b>b.y+1)bad.push('overlap: '+a.text+' / '+b.text);}
      }
      return {places:ls.filter(l=>l.place!==undefined).length,labels:ls.length,bad};
    })()`);
    assert.equal(layout.places,6,'all open places have labels');
    assert.deepEqual(layout.bad,[]);
    console.log('Layout '+width+'x'+height+': '+layout.labels+' labels, no overlaps or covered labels');
    if(process.env.SCREENSHOT){
      const shot=await call('Page.captureScreenshot',{format:'png'});
      fs.writeFileSync(process.env.SCREENSHOT.replace(/.png$/,'')+'-level'+level+'.png',Buffer.from(shot.result.data,'base64'));
    }
  }

  // Select a whole route and move all of its cars with one order.
  await call('Emulation.setDeviceMetricsOverride',{width:1600,height:1000,deviceScaleFactor:1,mobile:false});
  await openBookmark(3,'?bookmark=3');
  await sleep(1200);
  await key('P');
  s=JSON.parse(await ev("localStorage.getItem('wens-cabs-save')"));
  const grouped=s.routes.find(r=>fleet(s).filter(c=>c.route===r.id).length>1);
  assert.ok(grouped,'bookmark has a route with several cars');
  const movedIds=fleet(s).filter(c=>c.route===grouped.id).map(c=>c.id);
  await ev("document.querySelector('[data-selectroute=\""+grouped.id+"\"]').click()");
  await key('Q');await key('2');await key('3');
  await key('P');await sleep(200);await key('P');
  s=JSON.parse(await ev("localStorage.getItem('wens-cabs-save')"));
  const destination=route(s,1,2);
  assert.ok(destination,'route or garage order created a route');
  assert.ok(movedIds.every(id=>s.cars.find(c=>c.id===id).route===destination.id),'all cars on the selected route moved together');
  assert.ok(fleet(s).every(c=>!c.lend),'lending is not enabled by default');
  console.log('Fleet: one route order moved '+movedIds.length+' cars together');

  await ev("document.getElementById('save-title').click()");
  assert.equal(await ev("!document.getElementById('title-screen').hidden"),true,'returns to title');
  await ev("document.getElementById('continue').click()");
  await key('P');await key('P');
  const continued=JSON.parse(await ev("localStorage.getItem('wens-cabs-save')"));
  assert.equal(continued.level,3);
  assert.ok(Math.abs(continued.time-s.time)<1.5,'continued save keeps the time');
  assert.deepEqual(fleet(continued).map(c=>c.route),fleet(s).map(c=>c.route));
  console.log('Save: returned to title and continued the saved evening');

  await ev("document.getElementById('save-title').click()");
  continued.steps=continued.endAt*20-20; continued.time=continued.steps/20;
  continued.clock=540+continued.time;
  await ev("localStorage.setItem('wens-cabs-save',"+JSON.stringify(JSON.stringify(continued))+")");
  await ev("document.getElementById('continue').click()");
  await key('P');
  await sleep(1800);
  assert.equal(await ev("!document.getElementById('ending').hidden"),true,'practice shift reaches the ending');
  await ev("document.getElementById('end-title').click()");
  assert.equal(await ev("!document.getElementById('title-screen').hidden"),true,'ending returns to title');
  console.log('Ending: finished a shift and returned to title');

  if(process.env.SCREENSHOT){
    const shot=await call('Page.captureScreenshot',{format:'png'});
    fs.writeFileSync(process.env.SCREENSHOT,Buffer.from(shot.result.data,'base64'));
  }
  assert.deepEqual(errors,[]);
  assert.deepEqual(requests,[],'standalone game makes no external requests');
  console.log('Controls passed.');
}finally{
  try{ws?.close();}catch{}
  browser.kill();
}
