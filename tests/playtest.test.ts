import { describe, expect, it } from "vitest";
import { startGame, stepGame, applyAction, advice, groupWarning, desiredFare, publicState, patience, goal, type Game } from "../src/rules/game";
import { addCar, party, newVisitor } from "../src/rules/riders";
import { VEHICLES, TIMES } from "../src/data/city";

const tick = (g: Game, seconds: number) => { for (let i = 0; i < Math.round(seconds * 20) && !g.over; i++) stepGame(g); };
function group(g: Game, at: number, dest: number, size: number) {
  const q = party(g, Array.from({ length: size }, () => newVisitor(g, 0)), dest);
  g.places[at].queue.push(q);
  return q;
}
function wen(g: Game) { return g.cars.filter(c => c.owner === "wen"); }

describe("changes after the Phase 2 playtest", () => {
  it("dispatches free cars to Apartments and Station", () => {
    const g = startGame(3, 3);
    const c = addCar(g, "wen", "van", 1);
    for (const other of wen(g)) if (other !== c) other.parked = true;
    c.passengers = [];
    expect(applyAction(g, { type: "dispatch", place: 0 })).toBe(true);
    expect(c.dispatch).toBe(0);
    g.dispatchReady = 0;
    expect(applyAction(g, { type: "dispatch", place: 4 })).toBe(true);
    expect(c.dispatch).toBe(4);
  });

  it("starts a new route at the fare suggested for its riders", () => {
    const g = startGame(1, 0);
    const fare = desiredFare(g, 0, 1);
    expect(applyAction(g, { type: "route", from: 0, to: 1, car: wen(g)[0].id })).toBe(true);
    expect(g.routes[0].fare).toBe(fare);
  });

  it("recommends a vehicle large enough and does not immediately resume a parked driver", () => {
    const g = startGame(1, 0);
    const c = wen(g)[0];
    applyAction(g, { type: "route", from: 0, to: 1, fare: 4, car: c.id });
    group(g, 1, 0, 6);
    g.cash = 300;
    const a = advice(g);
    if (a.action?.type === "buy") expect(VEHICLES[a.action.kind].seats).toBeGreaterThanOrEqual(6);
    expect(a.text).not.toMatch(/#\d+/);

    const extra = addCar(g, "wen", "van", 0);
    applyAction(g, { type: "park", car: extra.id });
    expect(extra.parked).toBe(true);
    for (let i = 0; i < 20; i++) {
      tick(g, 1);
      const next = advice(g).action;
      expect(next?.type === "park" && next.car === extra.id && extra.parked).toBe(false);
    }
  });

  it("holds unchanged advice steady", () => {
    const g = startGame(1, 0);
    const first = advice(g);
    for (let i = 0; i < 5; i++) {
      tick(g, .5);
      expect(advice(g)).toEqual(first);
    }
  });

  it("warns before a group walks away", () => {
    const g = startGame(1, 0);
    const c = wen(g)[0];
    applyAction(g, { type: "park", car: c.id });
    g.cars = [c];
    const q = group(g, 1, 0, 5);
    tick(g, 20);
    q.since = g.time - patience(g) + 8;
    expect(groupWarning(g)?.place).toBe(1);
    expect(publicState(g).warning).toBeTruthy();
    tick(g, 9);
    expect(g.places[1].queue).not.toContain(q);
  });

  it("announces middle-evening outings and late Sorel discounts and recharging", () => {
    const g = startGame(2, 3);
    let outings = false, outingGroups = false;
    for (let i = 0; i < 27 && !g.over; i++) {
      tick(g, 1);
      if (g.outing) outings = true;
      outingGroups ||= g.places.some(p => p.queue.some(q => q.reason === "Friends going out together"));
    }
    expect(outings).toBe(true);
    expect(outingGroups).toBe(true);

    const later = startGame(2, 4);
    later.cash = 1000;
    let discount = false, recharge = false;
    for (let i = 0; i < 27 && !later.over; i++) {
      tick(later, 1);
      if (later.sweep && later.clock >= later.sweep.start && later.clock < later.sweep.end) discount = true;
      if (later.sweep && later.clock >= later.sweep.end && later.clock < later.sweep.chargeEnd) recharge = true;
    }
    expect(discount).toBe(true);
    expect(recharge).toBe(true);
    expect(TIMES.end).toBe(960);
  });

  it("explains a loss by the largest recorded cause rather than a few people walking", () => {
    const g = startGame(1, 3);
    const c = wen(g)[0];
    applyAction(g, { type: "route", from: 0, to: 1, car: c.id });
    g.losses = [
      { kind: "walked", place: 1, dest: 0, count: 8 },
      { kind: "late", place: 4, dest: 2, count: 30 },
    ];
    g.missedGroups = 8;
    g.carried = 10;
    g.rivalCarried = 40;
    g.endAt = g.time + .05;
    stepGame(g);
    expect(g.over).toBe(true);
    expect(g.killedBy).toContain("Sorel carried 40");
    expect(g.killedBy).toContain("Noodle Hall–Station, 30 riders lost");
    expect(g.killedBy).toContain("30 took Sorel before your assigned cars could collect them");
    expect(g.killedBy).not.toContain("gave up waiting");

    const short = startGame(1, 3);
    applyAction(short, { type: "route", from: 0, to: 1, car: wen(short)[0].id });
    short.carried = goal(short) - 1;
    short.rivalCarried = 0;
    short.endAt = short.time + .05;
    stepGame(short);
    expect(short.killedBy).toContain("beat Sorel");
    expect(short.killedBy).toContain("shift target");
  });
});
