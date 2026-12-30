import type { Game } from "./types";

// Infinity marks places whose lights do not change; JSON needs an explicit value.
export function saveGame(g: Game): string {
  return JSON.stringify(g, (_key, value) => value === Infinity ? "__infinity" : value);
}
export function loadGame(text: string): Game | null {
  try {
    const g = JSON.parse(text, (_key, value) => value === "__infinity" ? Infinity : value) as Game;
    if (!g || !Array.isArray(g.places) || !Array.isArray(g.cars) || typeof g.seed !== "number") return null;
    return g;
  } catch { return null; }
}
