import * as THREE from "three";
import type { Game } from "../rules/game";

export function createView(root: HTMLElement) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x163c91);
  root.prepend(renderer.domElement);
  const overlay = document.createElement("div");
  overlay.className = "labels";
  root.append(overlay);

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 100);
  camera.position.set(0, 24, 17);
  camera.lookAt(0, 0, 0);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x274b9b, 2.4));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(-5, 15, 8);
  scene.add(sun);

  const box = new THREE.BoxGeometry(1, 1, 1);
  function mesh(color: number, w: number, h: number, d: number, x: number, y: number, z: number) {
    const m = new THREE.Mesh(box, new THREE.MeshStandardMaterial({ color, roughness: 0.35 }));
    m.scale.set(w, h, d);
    m.position.set(x, y, z);
    scene.add(m);
    return m;
  }
  mesh(0x1646b5, 40, 0.2, 40, 0, -0.2, 0);
  for (const x of [-1, 0, 1]) mesh(0x1d55c6, 1.4, 0.03, 30, x * 5, -0.08, 0);
  for (const z of [-1, 0, 1]) mesh(0x1d55c6, 30, 0.03, 1.4, 0, -0.07, z * 4);

  function line(a: THREE.Vector3, b: THREE.Vector3, color: number, width: number) {
    const m = mesh(color, width, 0.08, a.distanceTo(b), 0, 0.04, 0);
    m.position.set((a.x + b.x) / 2, 0.04, (a.z + b.z) / 2);
    m.lookAt(b.x, 0.04, b.z);
    return m;
  }
  const locations = [[-6, 4], [-4, -4], [5, -3.5], [6, 4]];
  const buildings = locations.map(([x, z], i) => {
    const b = mesh(0xf4f3eb, 2.5, i === 0 ? 1.8 : 1.3, 1.8, x, i === 0 ? 0.9 : 0.65, z - 0.8);
    const sign = mesh(i % 2 ? 0xff8c32 : 0xb6ed45, 2.2, 0.28, 0.2, x, i === 0 ? 1.95 : 1.45, z + 0.15);
    return { b, sign };
  });
  for (const [x, z, h] of [[-9, -1, 2], [0, -7, 2.4], [9, 0, 1.8], [0, 7, 1.4], [1, 0, 1], [-1, -1, 1.5]]) {
    mesh(0xc8d5e8, 1.5, h, 1.5, x, h / 2, z);
  }

  const carViews = new Map<number, THREE.Mesh>();
  const labels: HTMLDivElement[] = [];
  function label(i: number, text: string, x: number, y: number, z: number, cls: string) {
    let el = labels[i];
    if (!el) { el = document.createElement("div"); overlay.append(el); labels.push(el); }
    if (el.textContent !== text) el.textContent = text;
    el.className = cls;
    const p = project(x, y, z);
    el.style.left = p.x + "px";
    el.style.top = p.y + "px";
    el.hidden = false;
  }
  function project(x: number, y: number, z: number) {
    const v = new THREE.Vector3(x, y, z).project(camera);
    return { x: (v.x + 1) / 2 * window.innerWidth, y: (1 - v.y) / 2 * window.innerHeight };
  }
  let lastRoutes = "";
  let routeMeshes: THREE.Object3D[] = [];

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h);
    const aspect = w / h;
    const half = Math.max(8, 10.5 / aspect);
    camera.left = -half * aspect; camera.right = half * aspect;
    camera.top = half; camera.bottom = -half;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  window.addEventListener("resize", resize);
  resize();

  function render(g: Game, selected: number, routeStart: number) {
    const active = g.routes.filter((r) => g.cars.some((c) => c.owner === "wen" && c.route === r.id));
    const key = JSON.stringify(active);
    if (key !== lastRoutes) {
      lastRoutes = key;
      for (const m of routeMeshes) {
        scene.remove(m);
        ((m as THREE.Mesh).material as THREE.Material).dispose();
      }
      routeMeshes = active.map((r) => {
        const a = g.places[r.from], b = g.places[r.to];
        return line(new THREE.Vector3(a.x, 0, a.z), new THREE.Vector3(b.x, 0, b.z), 0xff9d45, 0.18);
      });
    }
    let n = 0;
    g.places.forEach((p, i) => {
      const color = p.lit ? (i % 2 ? 0xff8c32 : 0xb6ed45) : 0x52617c;
      (buildings[i].sign.material as THREE.MeshStandardMaterial).color.setHex(color);
      const singles = p.queue.filter((q) => q.size <= 2).reduce((s, q) => s + q.size, 0);
      const groups = p.queue.filter((q) => q.size > 2);
      const groupPeople = groups.reduce((s, q) => s + q.size, 0);
      const status = i === 0 ? (p.garage ? "Home garage" : "Home") :
        (p.lit ? "Closes in " : "Reopens in ") + Math.ceil(p.changesAt - g.time) + "s" + (p.garage ? " · Garage" : "");
      label(n++, (i + 1) + "  " + p.name + "\n" + status +
        "\n" + (i === 0 ? singles + " single riders waiting" :
          p.inside + " inside · " + groupPeople + " in groups" + (singles ? " · " + singles + " small" : "")),
        p.x, 2.7, p.z - 0.8, "place" + (p.lit ? "" : " dark") + (routeStart === i ? " chosen" : ""));
    });

    const live = new Set<number>();
    g.cars.forEach((c, i) => {
      live.add(c.id);
      let m = carViews.get(c.id);
      if (!m) {
        m = mesh(c.owner === "wen" ? 0xff8c32 : 0xdce3ed, c.kind === "van" ? 0.85 : 0.6, 0.4, c.kind === "van" ? 1.4 : 0.9, c.x, 0.25, c.z);
        carViews.set(c.id, m);
      }
      const angle = i * 2.4;
      const ox = Math.cos(angle) * 0.45, oz = 0.8 + Math.sin(angle) * 0.3;
      m.position.set(c.x + ox, 0.25, c.z + oz);
      if (c.target >= 0) {
        const t = g.places[c.target];
        m.rotation.y = Math.atan2(t.x - c.x, t.z - c.z);
      }
      const riders = c.passengers.reduce((s, p) => s + p.size, 0);
      label(n++, (c.owner === "wen" ? (c.kind === "van" ? "Van " : "Taxi ") : "Sorel ") + riders + "/" + c.capacity +
        (c.parked ? " parked" : ""), c.x + ox, 0.9, c.z + oz,
        "car " + c.owner + (selected === c.id ? " chosen" : ""));
    });
    for (const [id, m] of carViews) if (!live.has(id)) {
      scene.remove(m); (m.material as THREE.Material).dispose(); carViews.delete(id);
    }
    let k = 0;
    for (const r of active) {
      const a = g.places[r.from], b = g.places[r.to];
      label(n++, "$" + r.fare, (a.x + b.x) / 2 + (k++ % 2) * 0.5, 0.3, (a.z + b.z) / 2, "fare");
    }
    for (let i = n; i < labels.length; i++) labels[i].hidden = true;
    renderer.render(scene, camera);
  }

  function pick(clientX: number, clientY: number, g: Game): number {
    let best = -1, bestD = Math.max(55, Math.min(window.innerWidth, window.innerHeight) * 0.11);
    for (const p of g.places) {
      const a = project(p.x, 0.6, p.z);
      const b = project(p.x, 2.7, p.z - 0.8);
      const d = Math.min(Math.hypot(a.x - clientX, a.y - clientY), Math.hypot(b.x - clientX, b.y - clientY));
      if (d < bestD) { best = p.id; bestD = d; }
    }
    return best;
  }
  return { render, pick, canvas: renderer.domElement };
}
