import './loader.mjs';
import { network } from './network.mjs';
const G = await import('../src/rules/game.ts');

function run(seed, level, mode) {
  const g = G.startGame(seed, level);
  let bought = 0;
  const initial = g.cars.filter(c => c.owner === 'wen').length;
  if (mode === 'four') {
    if (!g.routes.length) G.applyAction(g, { type:'route', from:0, to:1, fare:4, car:g.cars[0].id });
    for (let i=0; i<4; i++) {
      const c = g.cars.find(c=>c.owner==='wen');
      const place = level === 0 ? 1 : 0;
      if (G.applyAction(g,{type:'buy',kind:'taxi',place,car:c.id})) bought++;
    }
  }
  while (!g.over && g.steps < 30000) {
    if (mode === 'advice' && g.steps % 20 === 0) {
      const a=G.advice(g).action;
      if(a)G.applyAction(g,a);
    }
    if (mode === 'buy-everything' && g.steps % 20 === 0) {
      if(!g.routes.length) G.applyAction(g,{type:'route',from:0,to:1,fare:4,car:g.cars[0].id});
      if(g.bao===1) {
        const c=g.cars.find(c=>c.owner==='wen'&&!c.passengers.length)||g.cars.find(c=>c.owner==='wen');
        G.applyAction(g,{type:'route',from:1,to:0,fare:4,car:c.id});
      }
      const fleet=g.cars.filter(c=>c.owner==='wen');
      const unrouted=fleet.find(c=>c.route<0);
      if(unrouted) {
        const r=g.routes[fleet.indexOf(unrouted)%g.routes.length] ?? g.routes[0];
        G.applyAction(g,{type:'route',from:r.from,to:r.to,car:unrouted.id});
      }
      const cap=g.places.filter(p=>p.garage).length*4;
      if(g.cash>=50 && fleet.length<cap)G.applyAction(g,{type:'buy',kind:'taxi',place:0,car:fleet[0].id});
      else if(fleet.length>=cap && g.clock>=300 && g.cash>=130) {
        const p=g.places.find(p=>p.open&&!p.garage);
        if(p)G.applyAction(g,{type:'buy',kind:'garage',place:p.id});
      }
    }
    if(mode==='four' && g.bao===1) {
      const c=g.cars.find(c=>c.owner==='wen'&&!c.passengers.length) ?? g.cars.find(c=>c.owner==='wen');
      G.applyAction(g,{type:'route',from:1,to:0,fare:4,car:c.id});
    }
    G.stepGame(g);
  }
  return {mode,level,seed,won:g.won,score:G.scores(g).join('-'),cash:g.cash,
    fleet:g.cars.filter(c=>c.owner==='wen').length,initial,bought,time:Math.round(g.time),
    moments:g.bestMoments,loans:g.loans,why:g.killedBy};
}

const seeds=(process.argv[2]||'1,2,3,4,5').split(',').map(Number);
if (process.argv[1]?.endsWith('playtest.mjs')) {
  for(const level of [0,2,3,4,5,98]) {
    for(const mode of ['advice','four','buy-everything']) {
      const rs=seeds.map(seed=>run(seed,level,mode));
      console.log('level',level,mode,rs.filter(r=>r.won).length+'/'+rs.length,
        rs.map(r=>r.score+' $'+r.cash+' cars '+r.fleet+(r.level===0?' t'+r.time+' moments '+r.moments:'')).join(' | '));
      if(mode==='advice') for(const r of rs) if(!r.won) console.log('  loss:',r.why);
    }
  }
  for(const fare of [2,4]) {
    const rs=seeds.map(seed=>network(seed,fare));
    console.log('network',fare,rs.filter(r=>r.won).length+'/'+rs.length,rs.map(r=>r.festival+'-'+r.rivalFestival+' $'+r.cash+' t'+r.time).join(' | '));
  }
}
