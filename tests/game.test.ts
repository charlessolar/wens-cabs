import { describe, expect, it } from "vitest";
import { applyAction, publicState, startGame, stepGame, type Game } from "../src/rules/game";

function advance(g: Game, seconds: number) {
  for (let i = 0; i < Math.round(seconds * 20) && !g.over; i++) stepGame(g);
}
function play(g: Game) {
  while (!g.over) {
    if (g.steps % 10 === 0) {
      const venues = g.places.slice(1).sort((a, b) => (b.queue.reduce((n, p) => n + p.size, 0) * 2 + b.inside) - (a.queue.reduce((n, p) => n + p.size, 0) * 2 + a.inside));
      g.cars.filter((c) => c.owner === "wen").forEach((c, i) => {
        if (!c.passengers.length) {
          const v = venues[i % venues.length];
          const r = g.routes.find((r) => r.id === c.route);
          if (!r || r.to !== v.id) applyAction(g, { type: "route", from: 0, to: v.id, fare: 4, car: c.id });
        }
      });
      if (g.cars.filter((c) => c.owner === "wen").length < 3 && g.cash >= 115)
        applyAction(g, { type: "buy", kind: "van", place: venues[0].id });
    }
    stepGame(g);
  }
  return g;
}

describe("Wen's Cabs rules", () => {
  it("starts with one taxi and repeats the same seed", () => {
    const a = startGame(2), b = startGame(2);
    expect(a.cars.filter((c) => c.owner === "wen")).toHaveLength(1);
    expect(publicState(a)).toEqual(publicState(b));
  });
  it("gives different seeds different venue schedules", () => {
    const times = (s: number) => startGame(s).places.map((p) => p.changesAt);
    expect(times(2)).not.toEqual(times(3));
  });
  it("draws a two-way route and refuses invalid endpoints", () => {
    const g = startGame(1);
    expect(applyAction(g, { type: "route", from: 0, to: 0, fare: 4, car: 0 })).toBe(false);
    expect(applyAction(g, { type: "route", from: 0, to: 1, fare: 4, car: 0 })).toBe(true);
    g.places[0].queue = [{ id: 999, size: 4, dest: 1, since: 0, reason: "" }];
    advance(g, 3);
    expect(g.carried).toBeGreaterThan(0);
  });
  it("changes fares only for an existing route", () => {
    const g = startGame(1);
    expect(applyAction(g, { type: "fare", route: 0, fare: 6 })).toBe(false);
    applyAction(g, { type: "route", from: 0, to: 1, fare: 4, car: 0 });
    expect(applyAction(g, { type: "fare", route: 0, fare: 3 })).toBe(false);
    expect(applyAction(g, { type: "fare", route: 0, fare: 6 })).toBe(true);
    expect(g.routes[0].fare).toBe(6);
  });
  it("lets cheap Sorel cars take single riders but never groups larger than two", () => {
    const g = startGame(1);
    advance(g, 15);
    expect(g.carried).toBe(0);
    expect(g.rivalCarried).toBeGreaterThan(0);
    const waitingGroups = g.places.flatMap((p) => p.queue).filter((p) => p.size > 2);
    expect(waitingGroups.length).toBeGreaterThan(0);
    for (const c of g.cars.filter((c) => c.owner === "sorel"))
      expect(c.passengers.reduce((n, p) => n + p.size, 0)).toBeLessThanOrEqual(2);
  });
  it("forms departing groups from visitors delivered by Sorel", () => {
    const g = startGame(1);
    const p = g.places[1];
    p.inside = 0;
    const sorel = g.cars.find((c) => c.owner === "sorel")!;
    // Deliver four individual visitors in two trips.
    for (let trip = 0; trip < 2; trip++) {
      sorel.passengers = [0, 1].map((i) => ({ id: 1000 + trip * 2 + i, size: 1, dest: 1, since: 0, reason: "" }));
      sorel.x = p.x; sorel.z = p.z; sorel.at = -1; sorel.target = 1; sorel.deliver = 1;
      stepGame(g);
    }
    expect(p.inside).toBe(4);
    p.changesAt = g.time;
    g.places[1].queue = [];
    // Closing happens before movement on the next step.
    stepGame(g);
    expect(p.lit).toBe(false);
    expect(p.queue.reduce((n, q) => n + q.size, 0)).toBe(4);
    expect(p.queue.every((q) => q.size > 2 && q.dest === 0)).toBe(true);
  });
  it("buys vehicles and garages and refuses unaffordable purchases", () => {
    const g = startGame(1);
    expect(applyAction(g, { type: "buy", kind: "van", place: 0 })).toBe(true);
    expect(g.cash).toBe(65);
    expect(applyAction(g, { type: "buy", kind: "van", place: 0 })).toBe(false);
    expect(g.cash).toBe(65);
    g.cash = 500;
    expect(applyAction(g, { type: "buy", kind: "garage", place: 0 })).toBe(false);
    expect(applyAction(g, { type: "buy", kind: "garage", place: 2 })).toBe(true);
    expect(g.places[2].garage).toBe(true);
  });
  it("parks and resumes cars and reduces wages", () => {
    const g = startGame(1);
    expect(applyAction(g, { type: "park", car: 999 })).toBe(false);
    applyAction(g, { type: "route", from: 0, to: 1, fare: 4, car: 0 });
    expect(applyAction(g, { type: "park", car: 0 })).toBe(true);
    advance(g, 5);
    expect(g.cars[0].at).toBe(0);
    expect(g.wages).toBe(1);
    applyAction(g, { type: "park", car: 0 });
    stepGame(g);
    expect(g.cars[0].parked).toBe(false);
  });
  it("dispatches free cars but not loaded cars", () => {
    const g = startGame(1);
    expect(applyAction(g, { type: "dispatch", place: 2 })).toBe(true);
    expect(g.cars[0].target).toBe(2);
    g.cars[0].passengers = [{ id: 999, size: 3, dest: 0, since: 0, reason: "" }];
    expect(applyAction(g, { type: "dispatch", place: 1 })).toBe(false);
  });
  it("wins by routing cars to groups and buying vans", () => {
    const g = play(startGame(2));
    expect(g.won).toBe(true);
    expect(g.carried).toBeGreaterThan(g.rivalCarried);
    expect(g.groupsCarried).toBeGreaterThanOrEqual(8);
    expect(play(startGame(2))).toEqual(g);
  });
  it("loses if no route is drawn or drivers cannot be paid", () => {
    const g = startGame(1);
    advance(g, 30);
    expect(g.over).toBe(true);
    expect(g.won).toBe(false);
    expect(g.killedBy).toContain("without a route");
    expect(applyAction(g, { type: "route", from: 0, to: 1, fare: 4, car: 0 })).toBe(false);
    const broke = startGame(1);
    broke.cash = 0;
    advance(broke, 5);
    expect(broke.over).toBe(true);
    expect(broke.killedBy).toContain("Could not pay drivers");
  });
});
