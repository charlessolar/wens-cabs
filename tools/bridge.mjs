
import './loader.mjs';
import readline from 'node:readline';
const G = await import('../src/rules/game.ts');
let g;
for await (const line of readline.createInterface({input: process.stdin})) {
  try {
    const m = JSON.parse(line);
    const result = {};
    if (m.op === 'start') g = G.startGame(m.seed, m.level);
    if (m.op === 'act') {
      if (!G.applyAction(g, m.a)) result.refused = g.message;
    }
    if (m.op === 'step') for (let i = 0; i < m.n && !g.over; i++) G.stepGame(g);
    result.s = G.publicState(g);
    process.stdout.write(JSON.stringify(result) + '\n');
  } catch (e) {
    process.stdout.write(JSON.stringify({error: String(e.stack)}) + '\n');
  }
}
