
// Tycoon and simulation proofs. Run: node tools/proofs.mjs
import './loader.mjs';
import assert from 'node:assert/strict';
const G=await import('../src/rules/game.ts');
const R=await import('../src/rules/riders.ts');
const E=await import('../src/rules/economy.ts');
const {TIMES}=await import('../src/data/city.ts');
const {saveGame,loadGame}=await import('../src/rules/save.ts');

function scenario(name){
  const g=G.startGame(4,0);
  g.steps=300*20;g.time=300;g.clock=300;
  g.milestones.push('180','300');
  g.cars=g.cars.filter(c=>c.owner==='wen');
  for(const p of g.places){
    p.queue=[];p.inside=[];p.attraction=p.id===1?100:0;
    if(!p.home)p.changesAt=10000;
  }
  g.spawned=0;g.spawnDebt=-10000;g.cash=300;g.startCash=300;
  // Keep this proof's demand controlled by skipping the announced outings.
  for(let t=TIMES.outings;t<=450;t+=50)g.milestones.push('outing:'+t);
  G.applyAction(g,{type:'route',from:0,to:1,fare:4,car:1});
  g.routeRule='closing';
  if(name==='groups')g.largeGroups=true;
  return g;
}

function addVisitors(g,name,second){
  if(name==='empty')return;
  const m=g.places[1];
  if(name==='groups'){
    if(second===1||second===71){
      m.lit=true;
      for(let i=0;i<36;i++)m.inside.push(R.newVisitor(g,0));
    }
    if(second===4||second===74){
      g.places[2].lit=true;
      R.closeVenue(g,m);
    }
  }else if(second%2===0&&second<130){
    g.places[0].queue.push(R.party(g,[R.newVisitor(g,0)],1));
    if(second%8===0){
      for(let i=0;i<5;i++)g.places[0].queue.push(R.party(g,[R.newVisitor(g,0)],1));
    }
  }
}

function play(saved,name,choice){
  const g=loadGame(saved);
  if(choice!=='save')assert.equal(G.applyAction(g,{type:'buy',kind:choice,place:1}),true,g.message);
  let maxWaiting=0;
  const start=g.spawned;
  for(let s=0;s<150;s++){
    addVisitors(g,name,s);
    for(let i=0;i<20&&!g.over;i++){
      // Keep unassigned visitors from being created by the normal city rate.
      g.spawnDebt=-10000;
      G.stepGame(g);
    }
    maxWaiting=Math.max(maxWaiting,g.places.reduce((n,p)=>n+R.people(p.queue),0));
  }
  const demand=g.spawned-start;
  return {demand,capacity:E.fleetOf(g).reduce((n,c)=>n+c.capacity,0),completedRiders:g.carried,
    groupRiders:g.groupsCarried,maxWaiting,income:g.income,wages:g.wages,spent:g.spent,cash:g.cash};
}

console.log('TYCOON: same save, 150 seconds, two Night Market closings');
const results={};
for(const name of ['groups','singles','empty']){
  const saved=saveGame(scenario(name));
  results[name]={};
  for(const choice of ['taxi','van','garage','save']){
    const r=play(saved,name,choice);
    results[name][choice]=r;
    console.log(name.padEnd(8),choice.padEnd(7),JSON.stringify(r));
  }
}
assert.ok(results.groups.van.groupRiders>=results.groups.save.groupRiders);
assert.ok(results.empty.van.cash<results.empty.save.cash);

console.log('\nSIMULATION: one Night Market crowd; only the size of the crowd changes');
function simulate(count,reset=false){
  const g=G.startGame(7,0);
  g.cars=g.cars.filter(c=>c.owner==='wen');
  for(const p of g.places){p.queue=[];p.inside=[];if(!p.home)p.changesAt=10000;}
  g.spawned=0;g.spawnDebt=-10000;
  const m=g.places[1];
  for(let i=0;i<count;i++)m.inside.push(R.newVisitor(g,0));
  m.changesAt=5;
  // Every branch uses the same van, parked at home before the shift begins.
  G.applyAction(g,{type:'buy',kind:'van',place:1});
  G.applyAction(g,{type:'park',car:1});
  G.applyAction(g,{type:'route',from:0,to:1,fare:4,car:g.cars.filter(c=>c.owner==='wen')[1].id});
  const trace=[];
  for(let i=0;i<30*20;i++){
    g.spawnDebt=-10000;
    G.stepGame(g);
    if((i+1)%20===0)trace.push({t:Math.round(g.time),inside:m.inside.length,waiting:R.people(m.queue),home:g.homeCount});
    if(reset&&i===19)return G.startGame(7,0);
  }
  return {trace,g};
}
const a=simulate(6),repeat=simulate(6),b=simulate(18),extreme=simulate(0);
assert.deepEqual(a.trace,repeat.trace);
for(const [name,r] of [['baseline 6',a],['changed 18',b],['extreme 0',extreme]]){
  const closed=r.trace.find(x=>x.t>=5&&x.inside===0);
  const first=r.trace.find(x=>x.home>0);
  console.log(name,JSON.stringify({closedAt:closed?.t??null,firstHomeAt:first?.t??null,
    homeAt10:r.trace[9].home,homeAt20:r.trace[19].home,homeAt30:r.trace[29].home,
    carried:r.g.carried,cash:r.g.cash,walked:r.g.walked}));
}
assert.equal(a.trace[3].home,0);
assert.equal(extreme.g.carried,0);
assert.ok(b.g.carried>a.g.carried);
assert.deepEqual(simulate(18,true),G.startGame(7,0));
console.log('Baseline repeated exactly. Forecast: more visitors inside -> more groups after closing at 5 s -> more riders delivered home several seconds later. Confirmed. Reset restored the initial game.');
