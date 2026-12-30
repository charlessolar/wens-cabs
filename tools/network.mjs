
import './loader.mjs';
const G=await import('../src/rules/game.ts');

export function network(seed, fare=2, pre=4){
 const g=G.startGame(seed,0);
 let atFestival=null;
 while(!g.over && g.steps<30000){
  if(g.steps%20===0){
   const fleet=g.cars.filter(c=>c.owner==='wen');
   // Keep a permanent two-way network. Each car has a fixed place in the rotation.
   const routes=[[0,1],[0,2],[0,3]];
   if(g.places[4].open) routes.push([4,5],[4,1],[4,3]);
   if(g.places[6].open) routes.splice(0,routes.length,[0,6],[4,6],[0,6],[4,6],[0,6],[0,5],[4,6],[0,1]);
   const gs=g.places.filter(p=>p.garage).map(p=>p.id);
   const f=g.clock>=1140?fare:pre;
   const bill=G.publicState(g).bill;
   let a=null;
   if(g.bao===1){
     const c=fleet.find(c=>!c.passengers.length&&c.capacity>=4)??fleet[0];
     a={type:'route',from:1,to:0,fare:4,car:c.id};
   }
   if(!a){
    for(let i=0;i<fleet.length;i++){
      const c=fleet[i];
      const [from,to]=routes[i%routes.length];
      const r=g.routes.find(r=>r.id===c.route);
      const matches=r&&((r.from===from&&r.to===to)||(r.from===to&&r.to===from));
      if(!matches){a={type:'route',from,to,fare:f,car:c.id};break;}
    }
   }
   if(!a&&g.clock>=660&&gs.length>=2){
     for(let i=1;i<gs.length;i++){
       if(!g.links.some(([x,y])=>(x===gs[0]&&y===gs[i])||(y===gs[0]&&x===gs[i]))){a={type:'link',from:gs[0],to:gs[i]};break;}
     }
   }
   if(!a){
    const wrong=g.routes.find(r=>r.fare!==f);
    if(wrong)a={type:'fare',route:0,fare:f};
   }
   if(!a){
     const cap=gs.length*4;
     const kind=g.clock>=945&&fleet.filter(c=>c.kind==='bigvan').length<5?'bigvan':fleet.length%2===0?'van':'taxi';
     if(fleet.length<cap){
       const price={taxi:50,van:90,bigvan:150}[kind];
       if(g.cash>=price+Math.max(25,bill*3)) a={type:'buy',kind,place:0};
     }else if(gs.length<4&&g.clock>=300&&g.cash>=130+60+bill*3){
       const p=[3,4,6,1,2,5].find(i=>g.places[i].open&&!g.places[i].garage);
       if(p!==undefined)a={type:'buy',kind:'garage',place:p};
     }else if(g.clock>=945&&fleet.filter(c=>c.kind==='bigvan').length<5&&g.cash>=150+bill*3){
       const c=fleet.slice(1).reverse().find(c=>c.kind==='taxi'&&!c.passengers.length);
       if(c)a={type:'sell',car:c.id};
     }
   }
   if(a)G.applyAction(g,a);
  }
  if(g.steps===1140*20)atFestival={cash:g.cash,fleet:g.cars.filter(c=>c.owner==='wen').length};
  G.stepGame(g);
 }
 return {seed,fare,won:g.won,time:Math.round(g.time),cash:g.cash,fleet:g.cars.filter(c=>c.owner==='wen').length,atFestival,
 festival:g.festival,rivalFestival:g.rivalFestival,carried:g.carried,why:g.killedBy};
}
if(process.argv[1]?.endsWith('network.mjs')){
 for(const fare of (process.argv[2]||'2,4').split(',').map(Number))
 for(const seed of (process.argv[3]||'1,2,3').split(',').map(Number))console.log(JSON.stringify(network(seed,fare)));
}
