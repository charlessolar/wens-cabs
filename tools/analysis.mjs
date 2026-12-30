
import './loader.mjs';
import { network } from './network.mjs';
const G = await import('../src/rules/game.ts');

function finish(g) {
  while (!g.over && g.time < 100) {
    if (g.steps % 10 === 0) {
      const a = G.advice(g).action;
      if (a) G.applyAction(g, a);
    }
    G.stepGame(g);
  }
  return { won: g.won, carried: g.carried, cash: g.cash };
}
const changed = (a, b) => a.won !== b.won || Math.abs(a.carried - b.carried) >= 3;
const utility = a => (a.won ? 100 : 0) + a.carried;

function alternatives(g, a) {
  const fleet = g.cars.filter(c => c.owner === 'wen');
  const c = g.cars.find(c => c.id === a.car) ?? fleet.find(c => !c.passengers.length) ?? fleet[0];
  const out = [];
  if (g.mode !== 'routes') {
    for (const kind of ['taxi', 'van']) {
      if (a.type === 'buy' && a.kind === kind) continue;
      out.push({ type: 'buy', kind, place: 0 });
    }
  }
  if (g.mode !== 'routes' && fleet.length > 1 && (a.type === 'buy' || a.type === 'park')) out.push({ type: 'hold' });
  if (g.mode !== 'fleet' && c) {
    if (a.type === 'fare') {
      for (const fare of [2, 4, 6]) if (fare !== a.fare) out.push({ type: 'fare', route: a.route, fare });
    } else {
      for (const p of g.places) {
        if (!p.open || p.home) continue;
        if (a.type === 'route' && (a.from === p.id || a.to === p.id)) continue;
        out.push({ type: 'route', from: 0, to: p.id, fare: 4, car: c.id });
      }
    }
  }
  return out.filter(o => o.type === 'hold' || G.applyAction(structuredClone(g), o));
}

function moments(level, wanted) {
  const r = { moments: 0, altered: 0, paused: 0, originalBetter: 0, alternateBetter: 0, winFlips: 0, examples: [] };
  const perSeed = Math.ceil(wanted / 5);
  for (let seed = 1; seed < 100 && r.moments < wanted; seed++) {
    const g = G.startGame(seed, level);
    let taken = 0, last = -10;
    while (!g.over && r.moments < wanted) {
      if (g.steps % 10 === 0) {
        const a = G.advice(g).action;
        if (a && taken < perSeed && g.time - last >= 2 && g.time < g.endAt - 3) {
          const opts = alternatives(g, a);
          if (opts.length) {
            const alt = opts[(r.moments + seed) % opts.length];
            const base = structuredClone(g), other = structuredClone(g), wait = structuredClone(g);
            G.applyAction(base, a);
            if (alt.type !== 'hold') G.applyAction(other, alt);
            for (let i = 0; i < 5; i++) G.stepGame(wait);
            G.applyAction(wait, a);
            const b = finish(base), o = finish(other), w = finish(wait);
            r.moments++; taken++; last = g.time;
            if (changed(b, o)) r.altered++;
            if (changed(b, w)) r.paused++;
            if (b.won !== o.won) r.winFlips++;
            if (utility(b) > utility(o) + 1) r.originalBetter++;
            else if (utility(o) > utility(b) + 1) r.alternateBetter++;
            if (b.won !== o.won && r.examples.length < 3) r.examples.push({ seed, time: g.time, original: a, alternative: alt, base: b, other: o });
          }
        }
        if (a) G.applyAction(g, a);
      }
      G.stepGame(g);
    }
  }
  return r;
}

// A middling player reacts every third second and skips some decisions.
function middling(g) {
  if (g.steps % 60 !== 0) return null;
  return G.advice(g).action;
}

function replay(seed, level, tape) {
  const g = G.startGame(seed, level);
  let i = 0;
  while (!g.over && g.time < 100) {
    while (i < tape.length && tape[i].step === g.steps) G.applyAction(g, tape[i++].a);
    G.stepGame(g);
  }
  return g.won;
}

function combined(level = 98, count = 20) {
  const runs = [], tapes = [];
  for (let seed = 1; seed <= count; seed++) {
    const g = G.startGame(seed, level), tape = [];
    let half = null, decisions = 0, last = 0, gap = 0, previousLeader = 0, reversals = 0;
    while (!g.over) {
      if (g.steps % 20 === 0) {
        const m = middling(g);
        if (m && G.applyAction(g, m)) {
          decisions++; gap = Math.max(gap, g.time - last); last = g.time;
          tape.push({ step: g.steps, a: m });
        }
      }
      G.stepGame(g);
      if (g.steps === Math.round(g.endAt * 10)) half = g.carried - g.rivalCarried;
      const lead = g.carried === g.rivalCarried ? 0 : Math.sign(g.carried - g.rivalCarried);
      if (g.time > 2 && lead && previousLeader && lead !== previousLeader) reversals++;
      if (lead) previousLeader = lead;
    }
    gap = Math.max(gap, g.time - last);
    runs.push({ seed, won: g.won, half, final: g.carried - g.rivalCarried, close: Math.abs(g.carried-g.rivalCarried) <= .15*(g.carried+g.rivalCarried), reversals, decisions, gap, carried:g.carried, walked:g.walked });
    tapes.push(tape);
  }
  const leads = runs.filter(r => r.half > 0);
  const behind = runs.filter(r => r.half <= 0);
  let cross = 0, same = 0;
  for (let i = 0; i < count; i++) {
    if (replay((i + 1) % count + 1, level, tapes[i])) cross++;
    if (replay(i + 1, level, tapes[i])) same++;
  }
  const fixed = [];
  for (const venue of [1, 2, 3]) for (const fare of [2, 4, 6]) {
    let wins = 0;
    for (let seed = 1; seed <= count; seed++) {
      const g = G.startGame(seed, level);
      G.applyAction(g, { type:'route', from:0, to:venue, fare, car:0 });
      while (!g.over) {
        if (g.steps % 40 === 0) {
          const plan = { type:'buy', kind: g.steps % 120 === 0 ? 'van' : 'taxi', place:venue };
          if (g.cash >= (plan.kind === 'van' ? 110 : 70)) G.applyAction(g, plan);
          for (const c of g.cars) if (c.owner === 'wen' && c.route < 0) G.applyAction(g,{type:'route',from:0,to:venue,fare,car:c.id});
        }
        G.stepGame(g);
      }
      if (g.won) wins++;
    }
    fixed.push({venue,fare,wins});
  }
  return {
    middleWins:runs.filter(r=>r.won).length, count,
    halfAhead:leads.length, halfAheadWins:leads.filter(r=>r.won).length,
    halfBehind:behind.length, halfBehindWins:behind.filter(r=>r.won).length,
    reversals:runs.filter(r=>r.reversals>0).length, close:runs.filter(r=>r.close).length,
    longestGap:Math.max(...runs.map(r=>r.gap)), averageDecisions:runs.reduce((n,r)=>n+r.decisions,0)/count,
    distinctTapes:new Set(tapes.map(t=>JSON.stringify(t.map(x=>x.a)))).size,
    sameSeedWins:same, otherSeedWins:cross, fixed,
    bestFixed:fixed.reduce((a,b)=>b.wins>a.wins?b:a),
    runs
  };
}

function full() {
  const out=[];
  for (let seed=1;seed<=5;seed++) {
    const result={seed};
    for (const mode of ['adaptive','early','middle']) {
      const g=G.startGame(seed,0);
      let lateMissed=0, earlyMissed=0, lateTypes=new Set(), earlyTypes=new Set();
      while(!g.over && g.steps<30000) {
        if(g.steps%20===0) {
          let a=G.advice(g).action;
          if(mode==='early' && g.clock>=300 && a) {
            // Keep the first part's behavior: buy only taxis, use one garage, never link.
            if(a.type==='link' || a.type==='sell' || (a.type==='buy'&&a.kind!=='taxi')) {
              if(a.type==='buy' && g.cars.filter(c=>c.owner==='wen').length<g.places.filter(p=>p.garage).length*4)
                a={type:'buy',kind:'taxi',place:0};
              else a=null;
            }
          }
          if(mode==='middle' && g.steps%60!==0 && g.bao!==1) a=null;
          if(a) {
            if(G.applyAction(g,a)) {
              if(g.clock<460)earlyTypes.add(a.type);
              if(g.clock>=920)lateTypes.add(a.type);
            }
          }
        }
        const walked=g.walked;
        G.stepGame(g);
        if(g.clock<460)earlyMissed+=g.walked-walked;
        if(g.clock>=920)lateMissed+=g.walked-walked;
      }
      result[mode]={won:g.won,time:Math.round(g.time),festival:g.festival,rivalFestival:g.rivalFestival,cash:g.cash,
        earlyMissed,lateMissed,earlyTypes:[...earlyTypes],lateTypes:[...lateTypes],bestMoments:g.bestMoments,why:g.killedBy};
    }
    result.network=network(seed,2);
    out.push(result);
  }
  return out;
}

const args=process.argv.slice(2);
const levels=(args.find(a=>a.startsWith('--levels='))?.split('=')[1] ?? '90,92,93,91,94,95,96,97,98').split(',').map(Number);
const wanted=Number(args.find(a=>a.startsWith('--moments='))?.split('=')[1] ?? 20);
const result={moments:{}};
for(const level of levels)result.moments[level]=moments(level,level===98 && args.includes('--full') ? 100 : wanted);
if(!args.includes('--moments-only')) {
  result.combined=combined();
  if(args.includes('--full'))result.full=full();
}
process.stdout.write(JSON.stringify(result));
