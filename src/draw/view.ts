import * as THREE from "three";
import type { Game } from "../rules/game";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { buildCar, buildCity, ceramic, PALETTE, type CarView } from "./city-view";

export function createView(root: HTMLElement) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setClearColor(0x8fb4df);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  root.prepend(renderer.domElement);
  const overlay = document.createElement("div");
  overlay.className = "labels";
  root.append(overlay);
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 150);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  scene.environment = pmrem.fromScene(room, .04).texture;
  scene.environmentIntensity = .45;
  room.dispose(); pmrem.dispose();
  scene.add(new THREE.HemisphereLight(0xfff8e8, 0x7793bf, 1.65));
  const sun = new THREE.DirectionalLight(0xfff0d6, 2.6);
  sun.position.set(-14, 27, 13);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -25, right: 25, top: 22, bottom: -22, near: 1, far: 80 });
  sun.shadow.bias = -.0005;
  sun.shadow.normalBias = .04;
  scene.add(sun);

  const city = buildCity(scene);
  const buildings = city.buildings;
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let reducedMotion = motion.matches;
  const box = new THREE.BoxGeometry(1, 1, 1);
  function mesh(color: number, w: number, h: number, d: number, x: number, y: number, z: number, parent: THREE.Object3D = scene) {
    const m = new THREE.Mesh(box, ceramic(color));
    m.scale.set(w, h, d); m.position.set(x, y, z); parent.add(m);
    return m;
  }
  const cars = new Map<number, CarView>();
  const labels: HTMLDivElement[] = [];
  type Area = { left: number; top: number; right: number; bottom: number };
  let area: Area = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
  function project(x: number, y: number, z: number) {
    const v = new THREE.Vector3(x, y, z).project(camera);
    return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight };
  }
  const anchors = new Map<HTMLDivElement, { x: number; y: number }>();
  function label(i: number, text: string, x: number, y: number, z: number, cls: string, data?: { place?: number; car?: number; route?: number; garage?: number }) {
    let el = labels[i];
    if (!el) { el = document.createElement("div"); overlay.append(el); labels.push(el); }
    if (el.textContent !== text) el.textContent = text;
    el.className = cls;
    for (const k of ["place", "car", "route", "garage"]) delete el.dataset[k];
    if (data) for (const [k, v] of Object.entries(data)) el.dataset[k] = String(v);
    const p = project(x, y, z);
    el.style.left = p.x + "px"; el.style.top = p.y + "px"; el.hidden = false;
    anchors.set(el, p);
  }

  let frameKey = "";
  function frame(east: boolean) {
    const top = root.querySelector<HTMLElement>(".top")?.getBoundingClientRect().bottom ?? 0;
    const bottom = root.querySelector<HTMLElement>(".bottom")?.getBoundingClientRect().top ?? innerHeight;
    area = { left: 6, top: Math.min(top + 4, innerHeight - 100), right: innerWidth - 6, bottom: Math.max(top + 80, bottom - 4) };
    const key = [innerWidth, innerHeight, east, Math.round(area.top), Math.round(area.bottom)].join(":");
    if (key === frameKey) return;
    frameKey = key;
    const cx = east ? 0 : -6.6;
    camera.position.set(cx, 32, 21.5);
    camera.lookAt(cx, 0, -1);
    camera.updateMatrixWorld();
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    const h = Math.max(80, area.bottom - area.top);
    const w = innerWidth;
    // Measure the visible city in camera space and fit it between the panels.
    const left = -17.8, right = east ? 17.8 : 4.2;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const x of [left, right]) for (const z of [-12.7, 10.7]) for (const y of [-.65, 1.2]) {
      const v = new THREE.Vector3(x, y, z).applyMatrix4(camera.matrixWorldInverse);
      minX = Math.min(minX, v.x); maxX = Math.max(maxX, v.x);
      minY = Math.min(minY, v.y); maxY = Math.max(maxY, v.y);
    }
    const units = Math.max((maxY - minY + .5) / h, (maxX - minX + .5) / (w - 12));
    const centerY = (area.top + area.bottom) / 2;
    const midX = (minX + maxX) / 2, midY = (minY + maxY) / 2;
    camera.left = midX - w / 2 * units;
    camera.right = midX + w / 2 * units;
    camera.top = midY + centerY * units;
    camera.bottom = midY - (innerHeight - centerY) * units;
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    renderer.setSize(innerWidth, innerHeight);
  }
  const routes = new THREE.Group(); scene.add(routes);
  let routeKey = "";

  function render(g: Game, selected: number[], routeStart: number, cursor: number) {
    // Keep one steady view of the whole city throughout the evening.
    frame(true);
    city.update(g, reducedMotion);
    const active = g.routes.filter((r) => g.cars.some((c) => c.owner === "wen" && (c.route === r.id || c.loan === r.id)));
    const key = JSON.stringify([active.map((r) => [r.id, r.from, r.to]), g.links, routeStart, cursor]);
    if (key !== routeKey) {
      routeKey = key; routes.clear();
      const segment = (x1: number, z1: number, x2: number, z2: number, color: number) => {
        const len = Math.abs(x2 - x1) + Math.abs(z2 - z1);
        if (!len) return;
        mesh(color, x1 === x2 ? .16 : len, .05, x1 === x2 ? len : .16, (x1 + x2) / 2, .02, (z1 + z2) / 2, routes);
      };
      for (const r of active) {
        const a = g.places[r.from], b = g.places[r.to];
        segment(a.x, a.z, b.x, a.z, 0xfff4d6);
        segment(b.x, a.z, b.x, b.z, 0xfff4d6);
      }
      for (const [a, b] of g.links) {
        const p = g.places[a], q = g.places[b];
        segment(p.x, p.z, p.x, q.z, PALETTE.lime);
        segment(p.x, q.z, q.x, q.z, PALETTE.lime);
      }
    }
    let n = 0;
    for (const p of g.places) {
      const v = buildings[p.id];
      v.ring.visible = p.open && (routeStart === p.id || cursor === p.id);
      if (!p.open) continue;
      const singles = p.queue.filter((q) => q.size <= 2).reduce((s, q) => s + q.size, 0);
      const groups = p.queue.filter((q) => q.size > 2);
      const byDest = [...new Set(groups.map((q) => q.dest))].map((d) => {
        const counts = new Map<number, number>();
        for (const q of groups) if (q.dest === d) counts.set(q.size, (counts.get(q.size) ?? 0) + 1);
        const entries = [...counts].sort((a, b) => b[0] - a[0]);
        const shown = entries.slice(0, 3).map(([size, count]) => size + " riders" + (count > 1 ? " ×" + count : ""));
        const rest = entries.slice(3).reduce((n, [, count]) => n + count, 0);
        if (rest) shown.push("+" + rest + " more groups");
        const total = groups.filter((q) => q.dest === d).reduce((n, q) => n + q.size, 0);
        return total + " → " + g.places[d].name + " (" + (entries.length ? "groups: " : "") + shown.join(", ") + ")";
      });
      const status = p.home ? "Home" : (p.lit ? "Lit · closes " : "Dark · opens ") +
        (Number.isFinite(p.changesAt) ? Math.ceil(Math.max(0, p.changesAt - g.clock)) + "s" : "closed") + " · " + p.inside.length + " inside";
      let detail = "";
      if (p.home) {
        const dests = [...new Set(p.queue.map((q) => q.dest))];
        detail = dests.map((d) => {
          const waiting = p.queue.filter((q) => q.dest === d);
          const total = waiting.reduce((s, q) => s + q.size, 0);
          const grouped = waiting.filter((q) => q.size > 2).length;
          return total + " → " + g.places[d].name + (grouped ? " (" + grouped + (grouped === 1 ? " group" : " groups") + ")" : "");
        }).join(" · ") || "No riders waiting";
      } else detail = byDest.join("\n") + (singles ? (byDest.length ? "\n" : "") + singles + " single/pair" : "");
      const sweep = g.sweep && g.sweep.place === p.id && g.clock >= g.sweep.start && g.clock < g.sweep.end;
      const price = "Sorel $" + p.sorelFare +
        (p.priceChangesAt !== Infinity ? " → $" + p.sorelNextFare : "") + (sweep ? " · big cars $1" : "");
      const urgent = g.over ? [] : p.queue.filter((q) => !q.bao && q.size > 2 &&
        (g.quick ? 16 : 75) - (g.time - q.since) <= (g.quick ? 10 : 30));
      const leaving = urgent.reduce((n, q) => n + q.size, 0);
      const leaveIn = urgent.length ? Math.max(0, Math.ceil((g.quick ? 16 : 75) - (g.time - Math.min(...urgent.map((q) => q.since))))) : 0;
      const warning = urgent.length ? "\n⚠ " + leaving + " leaving on foot in " + leaveIn + "s" : "";
      const compact = area.bottom - area.top < 520;
      const shortParts: string[] = [];
      for (const d of [...new Set(p.queue.map((q) => q.dest))]) {
        const waiting = p.queue.filter((q) => q.dest === d);
        const total = waiting.reduce((n, q) => n + q.size, 0);
        const grouped = waiting.filter((q) => q.size > 2).length;
        shortParts.push(total + " → " + (d + 1) + (grouped ? " (" + grouped + (grouped === 1 ? " group)" : " groups)") : ""));
      }
      const incoming = g.cars.filter((c) => c.target === p.id).length;
      const shortStatus = p.home ? "Home" : (p.lit ? "Lit " : "Dark ") +
        (Number.isFinite(p.changesAt) ? Math.ceil(Math.max(0, p.changesAt - g.clock)) + "s" : "closed");
      const fullText = (p.id + 1) + " · " + p.name + "\n" + status + (detail ? "\n" + detail : "") +
        "\n" + price + " · " + incoming + " incoming" + warning;
      const shortText = (p.id + 1) + " · " + p.name + " · " + shortStatus +
        (shortParts.length ? "\n" + shortParts.join(" · ") : "") +
        "\n" + price + " · " + incoming + " incoming" + warning;
      label(n++, compact ? shortText : fullText,
        p.x, 2.4, p.z - 1.5, "place" + (p.lit ? "" : " dark") + (routeStart === p.id || cursor === p.id ? " chosen" : "") +
        (urgent.length ? " urgent" : ""), { place: p.id });
      if (labels[n - 1].title !== fullText) labels[n - 1].title = fullText;
      if (p.garage) label(n++, area.bottom - area.top < 520 ? (p.id + 1) + " Garage" : p.name + " Garage", p.x + 2, 1, p.z - 1.4, "garage", { garage: p.id });
    }
    const live = new Set<number>();
    const fleetCount = g.cars.filter((c) => c.owner === "wen").length;
    g.cars.forEach((c, i) => {
      live.add(c.id);
      let v = cars.get(c.id);
      if (v && v.kind !== c.kind) { scene.remove(v.group); cars.delete(c.id); v = undefined; }
      if (!v) { v = buildCar(c); scene.add(v.group); cars.set(c.id, v); }
      const angle = i * 2.4;
      const atCurb = c.at >= 0;
      const ox = atCurb ? Math.cos(angle) * .8 : 0;
      const oz = atCurb ? .6 + Math.sin(angle) * .45 : 0;
      v.group.position.set(c.x + ox, 0, c.z + oz);
      const dx = c.x - v.lastX, dz = c.z - v.lastZ;
      if (Math.abs(dx) + Math.abs(dz) > .0001 && Math.abs(dx) + Math.abs(dz) < 5) {
        const target = Math.atan2(dx, dz);
        let diff = target - v.group.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        v.group.rotation.y += reducedMotion ? diff : diff * .3;
      }
      v.lastX = c.x; v.lastZ = c.z;
      const riders = c.passengers.reduce((s, q) => s + q.size, 0);
      const moving = c.target >= 0 && !c.parked;
      v.body.position.y = !reducedMotion && moving ? Math.abs(Math.sin(g.time * 9 + c.id)) * .025 : 0;
      v.ring.visible = c.owner === "wen" && selected.includes(c.id);
      v.body.scale.setScalar(c.parked ? .83 : .92);
      if (c.owner === "wen" || fleetCount < 3) {
        label(n++, (c.owner === "wen" ? c.driver + " " : "Sorel ") + riders + "/" + c.capacity + (c.parked ? " P" : "") + (c.fatigue >= .8 ? " tired" : ""),
          c.x + ox, 1, c.z + oz, "car " + c.owner + (selected.includes(c.id) ? " chosen" : ""), { car: c.id });
      }
    });
    for (const [id, c] of cars) if (!live.has(id)) { scene.remove(c.group); cars.delete(id); }
    active.forEach((r, k) => {
      const a = g.places[r.from], b = g.places[r.to];
      label(n++, (r.from + 1) + "↔" + (r.to + 1) + " $" + r.fare + (g.cars.some((c) => c.owner === "wen" && c.route === r.id && c.lend) ? " lends" : ""), (a.x + b.x) / 2, .3, a.z + .25 + (k % 3) * .3, "fare", { route: r.id });
    });
    for (let i = n; i < labels.length; i++) labels[i].hidden = true;
    arrangeLabels(labels.slice(0, n));
    renderer.domElement.style.clipPath = "inset(" + Math.max(0, area.top - 4) + "px 0 " +
      Math.max(0, innerHeight - area.bottom - 4) + "px 0)";
    renderer.render(scene, camera);
  }

  function arrangeLabels(items: HTMLDivElement[]) {
    type Rect = { x: number; y: number; w: number; h: number };
    const placed: Rect[] = [];
    const priority = (e: HTMLDivElement) => {
      if (e.dataset.place !== undefined) return 0;
      if (e.dataset.garage !== undefined) return 1;
      if (e.dataset.route !== undefined) return 2;
      if (e.classList.contains("chosen")) return 3;
      if (e.classList.contains("wen")) return 4;
      return 5;
    };
    const measured = items.map((e) => ({ e, w: e.offsetWidth, h: e.offsetHeight, p: anchors.get(e)!, priority: priority(e) }));
    measured.sort((a, b) => a.priority - b.priority);
    const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(v, Math.max(lo, hi)));
    for (const item of measured) {
      const { e, w, h, p } = item;
      const x0 = p.x - w / 2, y0 = e.dataset.place !== undefined ? p.y - h : p.y + 3;
      let chosen: Rect | null = null;
      const candidates: [number, number][] = [[0, 0]];
      const maxRing = item.priority === 0 ? 14 : item.priority <= 3 ? 8 : 5;
      for (let ring = 1; ring <= maxRing; ring++) {
        const dx = (w + 5) * .5, dy = h + 5;
        for (let j = -ring; j <= ring; j++) {
          candidates.push([j * dx, -ring * dy], [j * dx, ring * dy]);
        }
        for (let j = -ring + 1; j < ring; j++) {
          candidates.push([-ring * dx, j * dy], [ring * dx, j * dy]);
        }
      }
      let fallback: Rect | null = null;
      for (let k = 0; k < candidates.length; k++) {
        const [dx, dy] = candidates[k];
        const rect = {
          x: clamp(x0 + dx, area.left, area.right - w),
          y: clamp(y0 + dy, area.top, area.bottom - h), w, h,
        };
        fallback ??= rect;
        if (!placed.some((o) => rect.x < o.x + o.w + 3 && rect.x + rect.w + 3 > o.x &&
            rect.y < o.y + o.h + 3 && rect.y + rect.h + 3 > o.y)) {
          chosen = rect; break;
        }
      }
      if (!chosen && item.priority === 0) {
        // Search the whole map if the nearest space around a place is occupied.
        let distance = Infinity;
        for (let y = area.top; y + h <= area.bottom; y += 12) {
          for (let x = area.left; x + w <= area.right; x += 12) {
            const d = Math.hypot(x - x0, y - y0);
            if (d >= distance) continue;
            if (!placed.some((o) => x < o.x + o.w + 3 && x + w + 3 > o.x && y < o.y + o.h + 3 && y + h + 3 > o.y)) {
              chosen = { x, y, w, h }; distance = d;
            }
          }
        }
      }
      if (!chosen && item.priority >= 1) { e.hidden = true; continue; }
      const rect = chosen ?? fallback!;
      placed.push(rect);
      e.style.left = rect.x + "px";
      e.style.top = rect.y + "px";
    }
  }

  function labelAt(x: number, y: number): HTMLElement | null {
    // Labels are checked explicitly so dragging and right-clicking use the same coordinates.
    for (let i = labels.length - 1; i >= 0; i--) {
      const el = labels[i];
      if (el.hidden) continue;
      const r = el.getBoundingClientRect();
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return el;
    }
    return null;
  }
  function pickLabel(x: number, y: number, kind: "place" | "car" | "route" | "garage"): number {
    for (let i = labels.length - 1; i >= 0; i--) {
      const el = labels[i];
      if (el.hidden || el.dataset[kind] === undefined) continue;
      const r = el.getBoundingClientRect();
      if (x >= r.left - 3 && x <= r.right + 3 && y >= r.top - 3 && y <= r.bottom + 3) return Number(el.dataset[kind]);
    }
    return -1;
  }
  function pick(x: number, y: number, g: Game): number {
    const direct = pickLabel(x, y, "place");
    if (direct >= 0) return direct;
    let best = -1, bestD = Math.max(48, Math.min(innerWidth, innerHeight) * .09);
    for (const p of g.places) {
      if (!p.open) continue;
      const a = project(p.x, .4, p.z);
      const d = Math.hypot(a.x - x, a.y - y);
      if (d < bestD) { best = p.id; bestD = d; }
    }
    return best;
  }
  return { render, pick, pickLabel, labelAt, project, canvas: renderer.domElement,
    setReducedMotion: (value: boolean) => { reducedMotion = value; },
    stats: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }) };
}
