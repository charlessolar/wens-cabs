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
  function project(x: number, y: number, z: number) {
    const v = new THREE.Vector3(x, y, z).project(camera);
    return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight };
  }
  function label(i: number, text: string, x: number, y: number, z: number, cls: string, data?: { place?: number; car?: number; route?: number; garage?: number }) {
    let el = labels[i];
    if (!el) { el = document.createElement("div"); overlay.append(el); labels.push(el); }
    if (el.textContent !== text) el.textContent = text;
    el.className = cls;
    for (const k of ["place", "car", "route", "garage"]) delete el.dataset[k];
    if (data) for (const [k, v] of Object.entries(data)) el.dataset[k] = String(v);
    const p = project(x, y, z);
    el.style.left = p.x + "px"; el.style.top = p.y + "px"; el.hidden = false;
  }

  let frameKey = "";
  function frame(east: boolean) {
    const key = innerWidth + ":" + innerHeight + ":" + east;
    if (key === frameKey) return;
    frameKey = key;
    const aspect = innerWidth / innerHeight;
    const cx = east ? 0 : -6;
    camera.position.set(cx, 32, 21.5);
    camera.lookAt(cx, 0, -1);
    const width = east ? 17 : 12;
    const half = Math.max(13, width / aspect);
    camera.left = -half * aspect; camera.right = half * aspect;
    camera.top = half; camera.bottom = -half;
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
      const byDest = [...new Set(groups.map((q) => q.dest))].map((d) =>
        groups.filter((q) => q.dest === d).map((q) => q.size).join(",") + " → " + g.places[d].name);
      const status = p.home ? "Home" : (p.lit ? "Lit · closes " : "Dark · opens ") +
        (Number.isFinite(p.changesAt) ? Math.ceil(Math.max(0, p.changesAt - g.clock)) + "s" : "closed") + " · " + p.inside.length + " inside";
      let detail = "";
      if (p.home) {
        const dests = [...new Set(p.queue.map((q) => q.dest))];
        detail = dests.map((d) => p.queue.filter((q) => q.dest === d).reduce((s, q) => s + q.size, 0) + "→" + g.places[d].name).join("  ") || "No riders waiting";
      } else detail = byDest.join("\n") + (singles ? (byDest.length ? "\n" : "") + singles + " single/pair" : "");
      const price = !p.home || p.id === 0 || p.id === 4 ? "Sorel $" + p.sorelFare +
        (p.priceChangesAt !== Infinity ? " → $" + p.sorelNextFare : "") : "";
      label(n++, (p.id + 1) + " · " + p.name + "\n" + status + (detail ? "\n" + detail : "") +
        "\n" + price + " · " + g.cars.filter((c) => c.target === p.id).length + " incoming",
        p.x, 2.4, p.z - 1.5, "place" + (p.lit ? "" : " dark") + (routeStart === p.id || cursor === p.id ? " chosen" : ""), { place: p.id });
      if (p.garage) label(n++, "Garage", p.x + 2, 1, p.z - 1.4, "garage", { garage: p.id });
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
      label(n++, "$" + r.fare + (r.keep ? " keep" : ""), (a.x + b.x) / 2, .3, a.z + .25 + (k % 3) * .3, "fare", { route: r.id });
    });
    for (let i = n; i < labels.length; i++) labels[i].hidden = true;
    renderer.render(scene, camera);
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
