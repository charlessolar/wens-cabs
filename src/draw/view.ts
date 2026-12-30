import * as THREE from "three";
import type { Game } from "../rules/game";
import { PLACES } from "../data/city";

export function createView(root: HTMLElement) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setClearColor(0x777777);
  root.prepend(renderer.domElement);
  const overlay = document.createElement("div");
  overlay.className = "labels";
  root.append(overlay);
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 150);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x888888, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 1.5);
  sun.position.set(-5, 20, 8);
  scene.add(sun);

  const box = new THREE.BoxGeometry(1, 1, 1);
  const materials = new Map<number, THREE.MeshStandardMaterial>();
  function mat(color: number) {
    let m = materials.get(color);
    if (!m) { m = new THREE.MeshStandardMaterial({ color, roughness: 0.8 }); materials.set(color, m); }
    return m;
  }
  function mesh(color: number, w: number, h: number, d: number, x: number, y: number, z: number, parent: THREE.Object3D = scene) {
    const m = new THREE.Mesh(box, mat(color));
    m.scale.set(w, h, d); m.position.set(x, y, z); parent.add(m);
    return m;
  }
  mesh(0x666666, 80, 0.2, 60, 0, -0.2, 0);
  for (const x of [...new Set(PLACES.map((p) => p.x))]) mesh(0xaaaaaa, 1.3, 0.03, 18, x, -0.08, 0);
  for (const z of [...new Set(PLACES.map((p) => p.z))]) mesh(0xaaaaaa, 30, 0.03, 1.3, -1, -0.07, z);
  mesh(0x444444, 1, 0.04, 18, 3, -0.04, 0);
  const bridge = mesh(0xbbbbbb, 1.4, 0.08, 1.4, 3, 0, 0);

  const buildings = PLACES.map((p) => {
    const group = new THREE.Group(); scene.add(group);
    const b = mesh(0xd0d0d0, 2.4, p.home ? 1.7 : 1.2, 1.6, p.x, p.home ? .85 : .6, p.z - 1.5, group);
    const sign = mesh(0xffffff, 2.2, .35, .3, p.x, p.home ? 1.9 : 1.4, p.z - .65, group);
    const garage = mesh(0x444444, 1.3, .65, .9, p.x + 2, .32, p.z - 1.4, group);
    return { group, b, sign, garage };
  });
  const cars = new Map<number, { group: THREE.Group; body: THREE.Mesh; roof: THREE.Mesh }>();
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
    const cx = east ? 0 : -6;
    camera.position.set(cx, 32, 21.5);
    camera.lookAt(cx, 0, -1);
    const width = east ? 16 : 10;
    const h = Math.max(80, area.bottom - area.top);
    const w = innerWidth;
    // Fit the city into the space between the header and the controls.
    const units = Math.max(21 / h, width * 2 / w);
    const centerY = (area.top + area.bottom) / 2;
    camera.left = -w / 2 * units;
    camera.right = w / 2 * units;
    camera.top = centerY * units;
    camera.bottom = -(innerHeight - centerY) * units;
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    renderer.setSize(innerWidth, innerHeight);
  }
  const routes = new THREE.Group(); scene.add(routes);
  let routeKey = "";

  function render(g: Game, selected: number[], routeStart: number, cursor: number) {
    frame(g.places[4].open);
    bridge.visible = g.places[4].open;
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
        segment(a.x, a.z, b.x, a.z, 0xeeeeee);
        segment(b.x, a.z, b.x, b.z, 0xeeeeee);
      }
      for (const [a, b] of g.links) {
        const p = g.places[a], q = g.places[b];
        segment(p.x, p.z, p.x, q.z, 0x222222);
        segment(p.x, q.z, q.x, q.z, 0x222222);
      }
    }
    let n = 0;
    for (const p of g.places) {
      const v = buildings[p.id];
      v.group.visible = p.open;
      if (!p.open) continue;
      v.sign.material = mat(p.home ? 0x999999 : p.lit ? (p.changesAt - g.clock < (g.quick ? 4 : 20) ? 0xcccccc : 0xffffff) : 0x333333);
      v.garage.visible = p.garage;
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
      label(n++, (p.id + 1) + " · " + p.name + "\n" + status + (detail ? "\n" + detail : "") +
        "\n" + price + " · " + g.cars.filter((c) => c.target === p.id).length + " incoming" + warning,
        p.x, 2.4, p.z - 1.5, "place" + (p.lit ? "" : " dark") + (routeStart === p.id || cursor === p.id ? " chosen" : "") +
        (urgent.length ? " urgent" : ""), { place: p.id });
      if (p.garage) label(n++, p.name + " Garage", p.x + 2, 1, p.z - 1.4, "garage", { garage: p.id });
    }
    const live = new Set<number>();
    g.cars.forEach((c, i) => {
      live.add(c.id);
      let v = cars.get(c.id);
      if (!v) {
        const group = new THREE.Group(); scene.add(group);
        const long = c.kind === "van" || c.kind === "bigvan" || c.kind === "sorelvan";
        const body = mesh(c.owner === "wen" ? 0x222222 : 0xf2f2f2, long ? .9 : .65, c.owner === "wen" ? .55 : .25, long ? 1.65 : .9, 0, c.owner === "wen" ? .35 : .2, 0, group);
        const roof = mesh(c.owner === "wen" ? 0xeeeeee : 0x555555, .3, .25, .3, 0, c.owner === "wen" ? .75 : .42, 0, group);
        v = { group, body, roof }; cars.set(c.id, v);
      }
      const angle = i * 2.4;
      const atCurb = c.at >= 0;
      const ox = atCurb ? Math.cos(angle) * .8 : 0;
      const oz = atCurb ? .6 + Math.sin(angle) * .45 : 0;
      v.group.position.set(c.x + ox, 0, c.z + oz);
      if (c.target >= 0) {
        const t = g.places[c.target];
        v.group.rotation.y = Math.abs(t.x - c.x) > .01 && Math.abs(t.z - c.z) < .01 ? Math.PI / 2 : v.group.rotation.y;
      }
      const riders = c.passengers.reduce((s, q) => s + q.size, 0);
      label(n++, (c.owner === "wen" ? c.driver + " " : "Sorel ") + riders + "/" + c.capacity + (c.parked ? " P" : "") + (c.fatigue >= .8 ? " tired" : ""),
        c.x + ox, 1, c.z + oz, "car " + c.owner + (selected.includes(c.id) ? " chosen" : ""), { car: c.id });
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
  return { render, pick, pickLabel, labelAt, project, canvas: renderer.domElement };
}
