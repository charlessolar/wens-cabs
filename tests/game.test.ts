import { describe, expect, it } from "vitest";
import { startGame, stepGame, applyAction, advice } from "../src/rules/game";
import { closeVenue, enterVenue, party, newVisitor } from "../src/rules/riders";
import { loadGame, saveGame } from "../src/rules/save";

describe("Wen's Cabs", () => {
  it("starts with one taxi and driverless competitors", () => {
    const g = startGame(1, 0);
    expect(g.cars.filter(c => c.owner === "wen")).toHaveLength(1);
    expect(g.cash).toBe(120);
    expect(g.cars.some(c => c.owner === "sorel")).toBe(true);
  });
  it("refuses a route that starts and ends at the same place", () => {
    const g = startGame();
    expect(applyAction(g, {type:"route", from:0, to:0, car:1})).toBe(false);
    expect(g.routes).toHaveLength(0);
    expect(applyAction(g, {type:"route", from:0, to:1, car:1})).toBe(true);
  });
  it("groups visitors regardless of which company brought them", () => {
    const g = startGame(1, 0);
    const p = g.places[1];
    for (let i=0;i<6;i++) enterVenue(g,p,party(g,[newVisitor(g,0)],1));
    const ids = p.inside.map(v=>v.id);
    closeVenue(g,p);
    expect(p.queue.some(q=>q.size>=3)).toBe(true);
    expect(p.queue.flatMap(q=>q.ids).sort()).toEqual(ids.sort());
  });
  it("wins when the fleet serves riders and loses without routes", () => {
    const g=startGame(1,1);
    while(!g.over){const a=advice(g).action;if(a && g.steps%10===0)applyAction(g,a);stepGame(g);}
    expect(g.won).toBe(true);
    const idle=startGame(1,0);
    while(!idle.over && idle.time<1400)stepGame(idle);
    expect(idle.over).toBe(true);
    expect(idle.won).toBe(false);
  });
  it("restarts and restores the same state", () => {
    const g=startGame(4,2);
    applyAction(g,{type:"route",from:0,to:1,car:1});
    for(let i=0;i<20;i++)stepGame(g);
    expect(loadGame(saveGame(g))).toEqual(g);
    expect(startGame(4,2)).toEqual(startGame(4,2));
    expect(loadGame("broken")).toBeNull();
  });
});
