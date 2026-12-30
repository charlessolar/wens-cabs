
import { describe, expect, it } from "vitest";
import { startGame, stepGame, applyAction, advice, scores, goal, incoming, bottleneck, publicState, type Game, type Action } from "../src/rules/game";
import { addCar, closeVenue, enterVenue, party, newVisitor, load } from "../src/rules/riders";
import { carWage, garageCapacity, shareCars, wageBill } from "../src/rules/economy";
import { loadGame, saveGame } from "../src/rules/save";
import { driverProfile, TIMES } from "../src/data/city";

const tick = (g: Game, seconds: number) => { for (let i = 0; i < Math.round(seconds * 20) && !g.over; i++) stepGame(g); };
const wen = (g: Game) => g.cars.filter(c => c.owner === "wen");

function isolated(level = 0): Game {
  const g = startGame(3, level);
  for (const p of g.places) {
    p.queue = []; p.inside = [];
    if (!p.home) p.changesAt = 100000;
    p.sorelFare = 2; p.priceChangesAt = Infinity;
  }
  g.cars = g.cars.filter(c => c.owner === "wen");
  g.spawned = 0; g.spawnDebt = -10000;
  return g;
}
function addParty(g: Game, at: number, dest: number, size: number) {
  const home = g.places[at].home ? at : dest === 0 || dest === 4 ? dest : 0;
  const q = party(g, Array.from({ length: size }, () => newVisitor(g, home)), dest);
  g.places[at].queue.push(q);
  return q;
}
function held(g: Game) {
  let n = g.homeCount + g.walked;
  for (const p of g.places) {
    n += p.inside.length;
    for (const q of p.queue) n += q.size;
  }
  for (const c of g.cars) n += load(c);
  return n;
}
function untilTime(g: Game, time: number) {
  // Jump the clock only to prepare a controlled milestone test.
  g.steps = Math.round((time - (g.clock - g.time)) * 20) - 1;
  g.time = g.steps / 20;
  g.clock = g.clock - g.clock + (startClock(g) + g.time);
}
let clockStarts = new WeakMap<Game, number>();
function startClock(g: Game) { return clockStarts.get(g) ?? 0; }
function goTo(g: Game, time: number) {
  clockStarts.set(g, g.clock - g.time);
  untilTime(g, time);
  stepGame(g);
}

describe("routes, choices and fares", () => {
  it("carries a party only along its drawn route and locks the boarding fare", () => {
    const g = isolated();
    const c = wen(g)[0];
    addParty(g, 0, 1, 1);
    tick(g, 1);
    expect(c.passengers).toHaveLength(0);
    expect(applyAction(g, { type: "route", from: 0, to: 1, fare: 4, car: c.id })).toBe(true);
    tick(g, .5);
    expect(load(c)).toBe(1);
    applyAction(g, { type: "fare", route: c.route, fare: 6 });
    tick(g, 5);
    expect(g.carried).toBe(1);
    expect(g.income).toBe(4);
  });

  it("refuses closed places, unknown fares and changing fares without a route", () => {
    const g = isolated();
    expect(applyAction(g, { type: "fare", route: 0, fare: 6 })).toBe(false);
    expect(g.message).toContain("Draw a route");
    expect(applyAction(g, { type: "route", from: 0, to: 6, car: 1 })).toBe(false);
    expect(applyAction(g, { type: "route", from: 0, to: 1, fare: 3, car: 1 })).toBe(false);
    expect(g.routes).toHaveLength(0);
  });

  it("lets cheaper driverless cars take singles while Wen carries whole groups", () => {
    const g = isolated();
    const s = addCar(g, "sorel", "sorel", 0);
    s.wait = 0;
    const one = addParty(g, 0, 1, 1);
    const four = addParty(g, 0, 1, 4);
    const c = wen(g)[0];
    applyAction(g, { type: "route", from: 0, to: 1, fare: 4, car: c.id });
    tick(g, .3);
    expect(s.passengers.map(q => q.id)).toContain(one.id);
    expect(s.passengers.map(q => q.id)).not.toContain(four.id);
    expect(c.passengers.map(q => q.id)).toContain(four.id);
  });

  it("lets Wen take a single rider when its fare matches Sorel", () => {
    const g = isolated();
    addParty(g, 0, 1, 1);
    applyAction(g, { type: "route", from: 0, to: 1, fare: 2, car: 1 });
    tick(g, .3);
    expect(load(wen(g)[0])).toBe(1);
  });

  it("makes single riders refuse six dollars", () => {
    const g = isolated();
    const q = addParty(g, 0, 1, 1);
    applyAction(g, { type: "route", from: 0, to: 1, fare: 6, car: 1 });
    tick(g, .3);
    expect(load(wen(g)[0])).toBe(0);
    expect(g.places[0].queue.find(p => p.id === q.id)?.reason).toBe("Won't pay $6");
  });

  it("answers a two-dollar route with a warned one-dollar Sorel fare", () => {
    const g = isolated();
    applyAction(g, { type: "route", from: 0, to: 1, fare: 2, car: 1 });
    tick(g, 30);
    expect(publicState(g).places[1].sorelNextFare).toBe(1);
    expect(g.places[1].sorelFare).toBe(2);
    tick(g, 10);
    expect(g.places[1].sorelFare).toBe(1);
  });
});

describe("venues and riders", () => {
  it("releases visitors from every venue together and keeps riders conserved", () => {
    for (const id of [1, 2, 3, 5, 6]) {
      const g = isolated();
      const p = g.places[id]; p.open = true; p.lit = true;
      for (let i = 0; i < 6; i++) enterVenue(g, p, party(g, [newVisitor(g, 0)], id));
      closeVenue(g, p);
      expect(p.inside).toHaveLength(0);
      expect(p.queue.reduce((n, q) => n + q.size, 0)).toBe(6);
      expect(p.queue.some(q => q.size >= 3)).toBe(true);
      expect(held(g)).toBe(g.spawned);
    }
  });

  it("makes tired waiting groups walk home without paying either company", () => {
    const g = isolated();
    addParty(g, 1, 0, 4);
    tick(g, 74);
    expect(g.walked).toBe(0);
    tick(g, 2);
    expect(g.walked).toBe(4);
    expect(g.missedGroups).toBe(4);
    expect(g.carried + g.rivalCarried).toBe(0);
  });

  it("repeats a seed and changes schedules for another seed", () => {
    const a = startGame(1, 0), b = startGame(1, 0), c = startGame(2, 0);
    expect(a.places.map(p => p.changesAt)).toEqual(b.places.map(p => p.changesAt));
    expect(a.places.map(p => [p.changesAt, p.attraction])).not.toEqual(c.places.map(p => [p.changesAt, p.attraction]));
  });

  it("plays all experimental grouping and payment rules", () => {
    for (const level of [90, 91, 92, 93, 94, 95]) {
      const g = startGame(2, level);
      while (!g.over) {
        if (g.steps % 10 === 0) { const a = advice(g).action; if (a) applyAction(g, a); }
        stepGame(g);
      }
      expect(held(g), "level " + level).toBe(g.spawned);
      expect(g.carried).toBeGreaterThan(0);
      expect(g.wages).toBeGreaterThan(0);
    }
    const routes = startGame(1, 90), fleet = startGame(1, 91);
    expect(applyAction(routes, { type: "buy", kind: "taxi", place: 0 })).toBe(false);
    expect(applyAction(fleet, { type: "route", from: 0, to: 1, car: 1 })).toBe(false);
  });
});

describe("fleet", () => {
  it("buys cars and garages and refuses purchases without money or space", () => {
    const g = isolated();
    expect(applyAction(g, { type: "buy", kind: "garage", place: 1 })).toBe(false);
    expect(applyAction(g, { type: "buy", kind: "van", place: 1 })).toBe(true);
    expect(g.cash).toBe(30);
    expect(wen(g)).toHaveLength(2);
    expect(applyAction(g, { type: "buy", kind: "taxi", place: 0 })).toBe(false);
    expect(g.message).toContain("$20");
    g.clock = 300; g.cash = 1000;
    while (wen(g).length < garageCapacity(g)) applyAction(g, { type: "buy", kind: "taxi", place: 0 });
    expect(applyAction(g, { type: "buy", kind: "taxi", place: 0 })).toBe(false);
    expect(applyAction(g, { type: "buy", kind: "garage", place: 0 })).toBe(false);
    expect(applyAction(g, { type: "buy", kind: "garage", place: 1 })).toBe(true);
    expect(garageCapacity(g)).toBe(8);
  });

  it("parks a loaded car only after delivery and resumes the same car", () => {
    const g = isolated();
    const c = wen(g)[0];
    const other = addCar(g, "wen", "taxi", 0);
    addParty(g, 0, 1, 3);
    applyAction(g, { type: "route", from: 0, to: 1, fare: 4, car: c.id });
    tick(g, .3);
    expect(load(c)).toBe(3);
    expect(applyAction(g, { type: "park", car: c.id })).toBe(true);
    expect(carWage(g, c)).toBe(1);
    tick(g, 5);
    expect(g.carried).toBe(3);
    expect(c.at).toBe(1);
    expect(c.target).toBe(-1);
    expect(other.parked).toBe(false);
    c.fatigue = .9;
    tick(g, 3);
    expect(c.fatigue).toBeLessThan(.9);
    applyAction(g, { type: "park", car: c.id });
    expect(c.parked).toBe(false);
  });

  it("dispatches only free cars and enforces the cooldown", () => {
    const g = isolated();
    const a = wen(g)[0];
    const b = addCar(g, "wen", "van", 0);
    const c = addCar(g, "wen", "taxi", 0);
    b.passengers.push(addParty(g, 2, 0, 3));
    g.places[2].queue = [];
    b.deliver = 0;
    c.parked = true;
    expect(applyAction(g, { type: "dispatch", place: 1 })).toBe(true);
    expect(a.dispatch).toBe(1);
    expect(b.dispatch).toBe(-1);
    expect(c.dispatch).toBe(-1);
    expect(incoming(g, 1)).toBeGreaterThan(0);
    expect(applyAction(g, { type: "dispatch", place: 2 })).toBe(false);
    tick(g, 8);
    expect(a.dispatch).toBe(-1);
  });

  it("sells an empty extra car but keeps Wen's original taxi", () => {
    const g = isolated();
    applyAction(g, { type: "buy", kind: "taxi", place: 0 });
    const c = wen(g)[1];
    expect(applyAction(g, { type: "sell", car: wen(g)[0].id })).toBe(false);
    c.passengers.push(addParty(g, 0, 1, 1)); g.places[0].queue = [];
    expect(applyAction(g, { type: "sell", car: c.id })).toBe(false);
    c.deliver = 1;
    c.passengers.splice(0);
    expect(applyAction(g, { type: "sell", car: c.id })).toBe(true);
    expect(g.cash).toBe(95);
    expect(g.sold).toBe(25);
  });

  it("ends after the company cannot pay two wage bills", () => {
    const g = isolated();
    g.cash = 0;
    const bill = wageBill(g);
    tick(g, 20);
    expect(g.cash).toBe(-bill);
    expect(g.over).toBe(false);
    tick(g, 20);
    expect(g.over).toBe(true);
    expect(g.won).toBe(false);
    expect(g.killedBy).toContain("pay");
    expect(applyAction(g, { type: "park", car: 1 })).toBe(false);
  });
});

describe("the evening", () => {
  it("shares a car only between linked garages and respects kept routes", () => {
    const g = isolated(3);
    const fleet = wen(g);
    for (const c of fleet) c.passengers = [];
    const source = g.routes.find(r => r.from === 0 && r.to === 1)!;
    const target = g.routes.find(r => r.from === 4 && r.to === 5)!;
    const targetCars = fleet.filter(c => c.route === target.id);
    // Keep one car on the target route and move the other cars to the source.
    for (const c of fleet) c.route = source.id;
    targetCars[0].route = target.id;
    targetCars[0].at = 4;
    for (let i = 0; i < 12; i++) addParty(g, 5, 4, 1);
    shareCars(g);
    expect(g.loans).toBe(0);
    // Linking alone never lends cars away from the player's route.
    expect(applyAction(g, { type: "link", from: 0, to: 4 })).toBe(true);
    shareCars(g);
    expect(g.loans).toBe(0);
    applyAction(g, { type: "keep", route: source.id });
    shareCars(g);
    expect(g.loans).toBe(1);
    const lent = fleet.find(c => c.loan === target.id)!;
    expect(lent).toBeDefined();
    expect(source.id).toBe(lent.route);
    expect(applyAction(g, { type: "link", from: 0, to: 4 })).toBe(true);
    expect(g.links).toHaveLength(0);
  });

  it("brings larger driverless cars only after the announcement", () => {
    const g = isolated();
    for (const t of [450, 580, 678, 740, 570, 625]) g.milestones.push(String(t), "pair-warning:" + t);
    goTo(g, TIMES.announceBig);
    expect(g.message).toContain("announces");
    expect(g.cars.some(c => c.kind === "sorelvan")).toBe(false);
    expect(applyAction(g, { type: "buy", kind: "bigvan", place: 0 })).toBe(false);
    g.cash = 500;
    goTo(g, TIMES.big);
    expect(g.cars.filter(c => c.kind === "sorelvan")).toHaveLength(2);
    expect(applyAction(g, { type: "buy", kind: "bigvan", place: 0 })).toBe(true);
  });

  it("changes crowds for late shows and sends most closing festival groups to Station", () => {
    const g = isolated();
    goTo(g, 450);
    expect(g.featured).toBeDefined();
    expect(g.places[g.featured!].attraction).toBe(4);
    goTo(g, TIMES.festival);
    const f = g.places[6];
    for (let i = 0; i < 80; i++) f.inside.push(newVisitor(g, 0));
    goTo(g, TIMES.festivalClose);
    expect(f.lit).toBe(false);
    const station = f.queue.filter(q => q.dest === 4).reduce((n, q) => n + q.size, 0);
    expect(station).toBeGreaterThan(40);
  });

  it("decides the ending by festival riders", () => {
    for (const [mine, theirs, won] of [[20, 10, true], [10, 10, false], [5, 10, false]] as const) {
      const g = isolated();
      goTo(g, TIMES.end - 1);
      g.carried = 100; g.rivalCarried = 0;
      g.festival = mine; g.rivalFestival = theirs; g.bao = 3;
      g.cash = 100;
      tick(g, 1);
      expect(scores(g)).toEqual([mine, theirs]);
      expect(g.won).toBe(won);
      expect(goal(g)).toBe(theirs + 1);
    }
  });

  it("gives named drivers different habits", () => {
    const profiles = ["Wen", "Mara", "Jun", "Inez"].map(driverProfile);
    expect(new Set(profiles.map(p => p.trait)).size).toBe(4);
    expect(driverProfile("Wen").favorite).toBe(1);
  });

  it("wins a complete evening from one taxi and reaches the market moment", () => {
    const g = startGame(1, 0);
    const actions = new Set<Action["type"]>();
    while (!g.over && g.steps < 30000) {
      if (g.steps % 20 === 0) {
        const a = advice(g).action;
        if (a && applyAction(g, a)) actions.add(a.type);
      }
      stepGame(g);
    }
    expect(g.won, g.killedBy ?? "").toBe(true);
    expect(wen(g).length).toBeGreaterThanOrEqual(10);
    expect(g.bestMoments).toBeGreaterThan(0);
    expect(actions.has("link")).toBe(true);
    expect(held(g)).toBe(g.spawned);
    expect(g.cash).toBe(g.startCash + g.income + g.sold - g.wages - g.spent);
    expect(loadGame(saveGame(g))).toEqual(g);
    expect(bottleneck(startGame(1, 0))).toContain("No route");
    clockStarts = new WeakMap();
  });

  it("loses with a permanent network that cuts every festival fare", () => {
    const g = startGame(2, 0);
    let reachedFestival = false;
    // Fixed rotation: never reacts to signs, queues or Sorel.
    while (!g.over && g.steps < 30000) {
      if (g.steps % 20 === 0) {
        const fleet = wen(g);
        const routes: [number, number][] = [[0, 1], [0, 2], [0, 3]];
        if (g.places[4].open) routes.push([4, 5], [4, 1], [4, 3]);
        if (g.places[6].open) routes.splice(0, routes.length, [0, 6], [4, 6], [0, 6], [4, 6], [0, 6], [0, 5], [4, 6], [0, 1]);
        const gs = g.places.filter(p => p.garage).map(p => p.id);
        const fare = g.clock >= TIMES.festival ? 2 : 4;
        const bill = wageBill(g);
        let a: Action | null = null;
        if (g.bao === 1) {
          const c = fleet.find(c => !c.passengers.length && c.capacity >= 4) ?? fleet[0];
          a = { type: "route", from: 1, to: 0, fare: 4, car: c.id };
        }
        for (let i = 0; !a && i < fleet.length; i++) {
          const c = fleet[i];
          const [from, to] = routes[i % routes.length];
          const r = g.routes.find(r => r.id === c.route);
          const matches = r && ((r.from === from && r.to === to) || (r.from === to && r.to === from));
          if (!matches) a = { type: "route", from, to, fare, car: c.id };
        }
        if (!a && g.clock >= TIMES.share && gs.length >= 2) {
          for (let i = 1; i < gs.length && !a; i++) {
            if (!g.links.some(([x, y]) => (x === gs[0] && y === gs[i]) || (y === gs[0] && x === gs[i])))
              a = { type: "link", from: gs[0], to: gs[i] };
          }
        }
        if (!a && g.routes.some(r => r.fare !== fare)) a = { type: "fare", route: 0, fare };
        if (!a) {
          const big = fleet.filter(c => c.kind === "bigvan").length;
          const kind = g.clock >= TIMES.big && big < 5 ? "bigvan" : fleet.length % 2 === 0 ? "van" : "taxi";
          if (fleet.length < garageCapacity(g)) {
            const price = { taxi: 50, van: 90, bigvan: 150 }[kind];
            if (g.cash >= price + Math.max(25, bill * 3)) a = { type: "buy", kind, place: 0 };
          } else if (gs.length < 4 && g.clock >= 300 && g.cash >= 190 + bill * 3) {
            const p = [3, 4, 6, 1, 2, 5].find(i => g.places[i].open && !g.places[i].garage);
            if (p !== undefined) a = { type: "buy", kind: "garage", place: p };
          } else if (g.clock >= TIMES.big && big < 5 && g.cash >= 150 + bill * 3) {
            const c = fleet.slice(1).reverse().find(c => c.kind === "taxi" && !c.passengers.length);
            if (c) a = { type: "sell", car: c.id };
          }
        }
        if (a) applyAction(g, a);
      }
      if (g.clock >= TIMES.festival) reachedFestival = true;
      stepGame(g);
    }
    expect(reachedFestival).toBe(true);
    expect(wen(g).length).toBeGreaterThanOrEqual(8);
    expect(g.links.length).toBeGreaterThan(0);
    expect(g.won).toBe(false);
  });
});
