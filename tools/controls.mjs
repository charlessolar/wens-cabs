// Checks keyboard and mouse input in a separate headless Chrome profile.
// Start the Vite server first. Run: node tools/controls.mjs
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

const chrome=process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'wens-controls-'));
const port=9337;
const browser=spawn(chrome,['--headless=new','--no-first-run','--use-angle=swiftshader','--enable-unsafe-swiftshader',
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
    if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text);
  };
  const call=(method,params={})=>new Promise(res=>{const n=++id;pending.set(n,res);ws.send(JSON.stringify({id:n,method,params}));});
  const ev=async expression=>{
    const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
    if(r.result?.exceptionDetails)throw new Error(JSON.stringify(r.result.exceptionDetails));
    return r.result?.result?.value;
  };
  await call('Runtime.enable');await call('Page.enable');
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
  const snapshot=async()=>{
    await key('P');
    const s=await ev("JSON.parse(localStorage.getItem('wens-cabs-save')||'null')");
    await key('P');
    return s;
  };
  const open=async()=>{
    await call('Page.navigate',{url:'http://localhost:5176/'});
    for(let i=0;i<50;i++){await sleep(200);if(await ev("!!document.querySelector('canvas')"))break;}
    await sleep(500);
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
  assert.equal(route(s,0,1).fare,4);
  console.log('Q: route drawn from Apartments to Night Market');

  await key('W');await sleep(100);
  s=await snapshot();
  assert.equal(route(s,0,1).fare,6,'W cycles fare');
  console.log('W: fare changed from $4 to $6');

  await key('Escape');
  await down('W');await sleep(80);
  await key('Q');
  await key('1');await key('3');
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
  await key('Q');await key('1');
  await down('W');await sleep(50);
  await key('Q');
  await up('W');
  await key('4');await sleep(150);
  s=await snapshot();
  assert.equal(route(s,0,3)?.fare,2,'Q pressed again while holding W changes draft fare');
  console.log('Begin route, hold W, press Q: draft fare changed to $2');

  if(process.env.SCREENSHOT){
    const shot=await call('Page.captureScreenshot',{format:'png'});
    fs.writeFileSync(process.env.SCREENSHOT,Buffer.from(shot.result.data,'base64'));
  }
  assert.deepEqual(errors,[]);
  console.log('Controls passed.');
}finally{
  try{ws?.close();}catch{}
  browser.kill();
}
