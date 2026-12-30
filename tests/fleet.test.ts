import { describe, expect, it } from "vitest";
import { startGame, stepGame, applyAction, bottleneck, groupWarning, festivalWarning, type Game } from "../src/rules/game";
import { addCar, newVisitor, party } from "../src/rules/riders";
import { fleetOf, shareCars } from "../src/rules/economy";
import { updateFleetEvents, investmentError } from "../src/rules/fleet";
import { largestLoss, recordLoss } from "../src/rules/events";
import { loadGame, saveGame } from "../src/rules/save";

function setup() {
  const g = startGame(1, 0);
  g.cars = g.cars.filter((c) => c.owner === "wen");
  for (const p of g.places) { p.queue = []; p.inside = []; }
  g.cash = 3000;
  g.places[3].garage = true;
  for (const [f, t] of [[0, 1], [0, 1], [3, 2]]) {
    const c = addCar(g, "wen", "van", f);
    applyAction(g, { type: "route", from: f, to: t, fare: 4, car: c.id });
  }
  return g;
}
function riders(g: Game, at: number, dest: number, size: number) {
  const q = party(g, Array.from({ length: size }, () => newVisitor(g, at)), dest);
  g.places[at].queue.push(q);
  return q;
}
function jump(g: Game, time: number) {
  g.steps = time * 20 - 1; g.time = g.steps / 20; g.clock = g.time;
}

describe("fleet orders and later investments", () => {
  it("moves several cars together and saves a planned festival move", () => {
    const g = setup();
    const team = fleetOf(g).slice(1, 3).map((c) => c.id);
    expect(applyAction(g, { type: "route", from: 0, to: 3, fare: 4, car: team[0], cars: team })).toBe(true);
    expect(fleetOf(g).filter((c) => team.includes(c.id)).map((c) => g.routes.find((r) => r.id === c.route)!.to)).toEqual([3, 3]);
    g.clock = 740;
    expect(applyAction(g, { type: "prepare", car: team[0], cars: team, from: 0, to: 6, when: "festival" })).toBe(true);
    const restored = loadGame(saveGame(g))!;
    jump(restored, 780);
    for (let i = 0; i < 21; i++) stepGame(restored);
    for (const c of restored.cars.filter((c) => team.includes(c.id))) {
      const r = restored.routes.find((r) => r.id === c.route)!;
      expect([r.from, r.to]).toContain(6);
    }
  });

  it("lends only permitted cars and revokes permission on reassignment or at the festival", () => {
    const g = setup();
    g.clock = 550;
    const [a, b] = fleetOf(g).slice(1);
    applyAction(g, { type: "link", from: 0, to: 3 });
    b.garage = 3;
    riders(g, 3, 2, 6);
    riders(g, 3, 2, 6);
    shareCars(g);
    expect(fleetOf(g).every((c) => c.loan < 0)).toBe(true);

    const permit = () => applyAction(g, { type: "lend", car: a.id, cars: [a.id, b.id], allow: true });
    permit();
    for (let i = 0; i < 3; i++) shareCars(g);
    const lent = fleetOf(g).filter((c) => c.loan >= 0);
    expect(lent.length).toBeGreaterThan(0);
    expect(lent.every((c) => c.lend)).toBe(true);
    const c = lent[0];
    applyAction(g, { type: "route", from: 0, to: 1, fare: 4, car: c.id });
    expect(c.lend).toBeFalsy();
    expect(c.loan).toBe(-1);
    permit();
    shareCars(g);
    jump(g, 780);
    stepGame(g);
    expect(fleetOf(g).every((x) => !x.lend && x.loan < 0)).toBe(true);
  });

  it("reports unserved groups immediately and names a suitable vehicle", () => {
    const g = setup();
    g.clock = 300;
    riders(g, 0, 2, 5);
    expect(bottleneck(g)).toContain("5 riders at Apartments going to Noodle Hall");
    expect(bottleneck(g)).toContain("van");
    expect(groupWarning(g)?.text).toContain("No suitable car");
    expect(groupWarning(g)!.remaining).toBeGreaterThanOrEqual(30);
  });

  it("upgrades existing drivers and offers later investments", () => {
    const g = setup();
    const first = fleetOf(g)[0];
    applyAction(g, { type: "route", from: 0, to: 1, fare: 4, car: first.id });
    const route = first.route;
    g.clock = 179;
    expect(applyAction(g, { type: "upgrade", car: first.id })).toBe(false);
    g.clock = 180;
    expect(applyAction(g, { type: "upgrade", car: first.id })).toBe(true);
    expect(first.capacity).toBe(6);
    expect(first.route).toBe(route);
    g.clock = 360;
    g.places[2].lit = true;
    expect(applyAction(g, { type: "invest", kind: "sponsor", place: 2 })).toBe(true);
    expect(investmentError(g, "sponsor", 2)).not.toBeNull();
    expect(applyAction(g, { type: "invest", kind: "workshop", place: 3 })).toBe(true);
    g.clock = 725;
    expect(festivalWarning(g)).toContain("festival score starts at 0–0");
    expect(applyAction(g, { type: "invest", kind: "host", place: 0 })).toBe(true);
    expect(applyAction(g, { type: "invest", kind: "host", place: 0 })).toBe(false);
  });

  it("gives festival visitors a real home and explains the route with the most losses", () => {
    const g = setup();
    g.places[4].open = true; g.places[5].open = true;
    g.places[6].open = true; g.places[6].lit = true;
    g.clock = 855;
    updateFleetEvents(g);
    const festival = [2, 5].flatMap((p) => g.places[p].queue);
    expect(festival.length).toBeGreaterThan(0);
    expect(festival.every((q) => g.places[q.home].home)).toBe(true);
    recordLoss(g, "route", 0, 1, 5);
    recordLoss(g, "seats", 0, 1, 4);
    recordLoss(g, "fare", 2, 3, 6);
    recordLoss(g, "walked", 3, 2, 5, "fare");
    const text = largestLoss(g);
    expect(text).toContain("Noodle Hall–Club, 11 riders lost");
    expect(text).toContain("because of your fare");
  });
});
