import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { PLACES } from "../data/city";
import type { Car, Game } from "../rules/types";

export const PALETTE = {
  cobalt: 0x1646b8,
  white: 0xfff8e9,
  tangerine: 0xff8a24,
  lime: 0xc6f23c,
  deep: 0x0d2f80,
};

const P = PALETTE;
const geometries = new Map<string, THREE.BufferGeometry>();
const materials = new Map<string, THREE.Material>();

export function ceramic(color: number, glow = false): THREE.MeshStandardMaterial {
  const key = color + ":" + glow;
  let m = materials.get(key) as THREE.MeshStandardMaterial | undefined;
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color, roughness: glow ? .18 : .27, metalness: 0,
      emissive: glow ? color : 0x000000, emissiveIntensity: glow ? .65 : 0,
    });
    materials.set(key, m);
  }
  return m;
}

function rounded(w: number, h: number, d: number) {
  const r = Math.min(.12, w * .22, h * .22, d * .22);
  const key = [w, h, d, r].map((v) => v.toFixed(3)).join(",");
  let g = geometries.get(key);
  if (!g) { g = new RoundedBoxGeometry(w, h, d, 1, Math.max(.005, r)); geometries.set(key, g); }
  return g;
}

export function tile(parent: THREE.Object3D, color: number, w: number, h: number, d: number,
  x: number, y: number, z: number, glow = false) {
  const m = new THREE.Mesh(w > 4 || d > 4 ? bigBox(w, h, d) : rounded(w, h, d), ceramic(color, glow));
  m.position.set(x, y, z);
  m.castShadow = h > .15;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
function bigBox(w: number, h: number, d: number) {
  const key = "big" + w + "," + h + "," + d;
  let g = geometries.get(key);
  if (!g) { g = new THREE.BoxGeometry(w, h, d); geometries.set(key, g); }
  return g;
}
const sphere = new THREE.SphereGeometry(1, 10, 8);
const cylinder = new THREE.CylinderGeometry(1, 1, 1, 10);
export function ball(parent: THREE.Object3D, color: number, sx: number, sy: number, sz: number, x: number, y: number, z: number, glow = false) {
  const m = new THREE.Mesh(sphere, ceramic(color, glow));
  m.scale.set(sx, sy, sz); m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  parent.add(m); return m;
}
function post(parent: THREE.Object3D, color: number, r: number, h: number, x: number, y: number, z: number) {
  const m = new THREE.Mesh(cylinder, ceramic(color));
  m.scale.set(r, h, r); m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
function tube(parent: THREE.Object3D, points: THREE.Vector3[], color: number, radius = .045, material?: THREE.Material) {
  const path = new THREE.CurvePath<THREE.Vector3>();
  for (let i = 1; i < points.length; i++) path.add(new THREE.LineCurve3(points[i - 1], points[i]));
  const m = new THREE.Mesh(new THREE.TubeGeometry(path, Math.max(8, points.length * 8), radius, 6, false), material ?? ceramic(color, true));
  parent.add(m); return m;
}

function signTexture(text: string, color = "#ffffff") {
  const canvas = document.createElement("canvas");
  canvas.width = 256; canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#123c9e"; ctx.fillRect(0, 0, 256, 64);
  ctx.font = "bold 32px Trebuchet MS, Arial, sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.fillText(text.toUpperCase(), 128, 34, 238);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export type BuildingView = {
  group: THREE.Group; sign: THREE.Group; garage: THREE.Group;
  tubes: THREE.Mesh[]; emblem: THREE.Group; crowd: THREE.Group; ring: THREE.Mesh;
};
export type CarView = {
  group: THREE.Group; body: THREE.Object3D; ring: THREE.Mesh;
  kind: string; lastX: number; lastZ: number;
};

const carParts = new Map<string, THREE.Mesh[]>();
function joinCar(body: THREE.Group) {
  const category = body.userData.kind as string;
  let parts = carParts.get(category);
  if (!parts) {
    body.updateMatrixWorld(true);
    const inverse = body.matrixWorld.clone().invert();
    const batches = new Map<string, { material: THREE.Material; cast: boolean; pieces: THREE.BufferGeometry[] }>();
    body.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || Array.isArray(o.material)) return;
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, o.matrixWorld));
      for (const name of Object.keys(g.attributes)) if (name !== "position" && name !== "normal") g.deleteAttribute(name);
      const key = o.material.uuid + ":" + o.castShadow;
      let batch = batches.get(key);
      if (!batch) { batch = { material: o.material, cast: o.castShadow, pieces: [] }; batches.set(key, batch); }
      batch.pieces.push(g);
    });
    parts = [];
    for (const batch of batches.values()) {
      const merged = mergeGeometries(batch.pieces, false);
      if (merged) {
        const m = new THREE.Mesh(merged, batch.material);
        m.castShadow = batch.cast; m.receiveShadow = true; parts.push(m);
      }
      batch.pieces.forEach((g) => g.dispose());
    }
    carParts.set(category, parts);
  }
  body.clear();
  for (const part of parts) body.add(part.clone());
}

export function buildCar(c: Car): CarView {
  const group = new THREE.Group();
  const body = new THREE.Group(); group.add(body);
  body.userData.kind = c.owner + ":" + c.kind;
  const wen = c.owner === "wen";
  const len = c.kind === "bigvan" ? 1.55 : c.kind === "van" || c.kind === "sorelvan" ? 1.28 : c.kind === "taxi" ? 1.02 : .88;
  const wid = wen ? .64 : .57;
  if (wen) {
    const height = c.kind === "taxi" ? .43 : .64;
    tile(body, P.tangerine, wid, height, len, 0, .18 + height / 2, 0);
    tile(body, P.white, wid + .04, .11, len - .10, 0, .23 + height, -.03);
    // Open-sided glazed cabin: visible human driver and passengers.
    for (const side of [-1, 1]) {
      for (let i = 0; i < (c.kind === "taxi" ? 2 : 3); i++) {
        const count = c.kind === "taxi" ? 2 : 3;
        const z = -len * .34 + i * (len * .65 / count);
        tile(body, P.deep, .035, .25, len * .48 / count + .08, side * (wid / 2 + .005), .22 + height * .65, z);
      }
    }
    tile(body, P.deep, wid * .78, .26, .035, 0, .24 + height * .65, len / 2 + .005);
    tile(body, P.white, .35, .18, .23, 0, .38 + height, .02);
    tile(body, P.tangerine, .36, .05, .24, 0, .38 + height, .02);
    // A driver with a cap sits visibly at the front.
    ball(body, 0xc8875a, .105, .12, .105, -.12, .28 + height * .65, len / 2 + .035);
    tile(body, P.white, .24, .06, .16, -.12, .39 + height * .65, len / 2 + .055);
  } else {
    tile(body, 0xfffdf5, wid, .26, len, 0, .29, 0);
    const canopy = ball(body, P.cobalt, wid * .43, .27, len * .34, 0, .43, -.05);
    canopy.scale.y = c.kind === "sorelvan" ? .36 : .24;
    tile(body, P.cobalt, wid + .025, .07, len * .86, 0, .25, 0);
    post(body, P.cobalt, .10, .10, 0, c.kind === "sorelvan" ? .84 : .70, -.08);
    const nose = ball(body, 0xffffff, .25, .13, .16, 0, .32, len / 2 - .02);
    nose.castShadow = true;
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const wheel = post(body, 0x18345f, .13, .10, sx * wid / 2, .14, sz * len * .31);
      wheel.rotation.z = Math.PI / 2;
    }
    ball(body, 0xfff1b8, .075, .065, .035, sx * wid * .30, .29, len / 2 + .015, true);
  }
  const ring = new THREE.Mesh(new THREE.RingGeometry(.62, .78, 32), new THREE.MeshBasicMaterial({ color: P.lime, side: THREE.DoubleSide, transparent: true, opacity: .95, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = .055; group.add(ring);
  body.scale.setScalar(.92);
  joinCar(body);
  return { group, body, ring, kind: c.kind, lastX: c.x, lastZ: c.z };
}

export function buildCity(scene: THREE.Scene) {
  // A broad ceramic table under the city.
  tile(scene, 0x8fb4df, 100, .2, 80, 0, -.43, 0);
  tile(scene, P.deep, 35.4, .5, 23.4, 0, -.38, -1);
  tile(scene, 0xf4e8cc, 35, .22, 23, 0, -.17, -1);

  const xs = [...new Set(PLACES.map((p) => p.x))];
  const zs = [...new Set(PLACES.map((p) => p.z))];
  for (const x of xs) tile(scene, P.cobalt, 1.65, .08, 17.4, x, -.025, -1.1);
  for (const z of zs) tile(scene, P.cobalt, 32.5, .08, 1.65, 0, -.018, z);

  // White paving seams and small street dashes are instanced.
  const dashGeo = new THREE.BoxGeometry(1, 1, 1);
  const dashes: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();
  for (const z of zs) for (let x = -15.5; x <= 15.5; x += 1.2) {
    if (xs.some((v) => Math.abs(v - x) < 1.1) || Math.abs(x - 3) < 1.2) continue;
    dummy.position.set(x, .035, z); dummy.scale.set(.48, .015, .065); dummy.updateMatrix();
    dashes.push(dummy.matrix.clone());
  }
  for (const x of xs) for (let z = -9; z <= 7; z += 1.2) {
    if (zs.some((v) => Math.abs(v - z) < 1.1)) continue;
    dummy.position.set(x, .035, z); dummy.scale.set(.065, .015, .48); dummy.updateMatrix();
    dashes.push(dummy.matrix.clone());
  }
  const marks = new THREE.InstancedMesh(dashGeo, ceramic(0xdce7ff), dashes.length);
  dashes.forEach((m, i) => marks.setMatrixAt(i, m)); scene.add(marks);

  // Canal between the old city and the eastern district.
  tile(scene, 0x35a9c5, 1.8, .06, 22.7, 3, -.045, -1);
  for (const side of [-1, 1]) tile(scene, P.white, .18, .22, 22.7, 3 + side * .98, .01, -1);
  for (let z = -11; z < 10; z += 1.6) tile(scene, 0x8bd5e0, .65, .02, .07, 3 + Math.sin(z) * .3, -.005, z);
  const bridge = new THREE.Group(); scene.add(bridge);
  for (const z of zs) {
    tile(bridge, P.cobalt, 2.4, .13, 1.7, 3, .015, z);
    for (const side of [-1, 1]) {
      tile(bridge, P.white, 2.4, .13, .13, 3, .38, z + side * .88);
      for (const dx of [-1, 0, 1]) post(bridge, P.white, .08, .45, 3 + dx, .23, z + side * .88);
    }
  }

  const buildings: BuildingView[] = PLACES.map((p) => {
    const group = new THREE.Group(); group.position.set(p.x, 0, p.z - 1.65); scene.add(group);
    const h = p.id === 0 ? 2.65 : p.id === 6 ? .35 : p.id === 4 ? 1.35 : p.id === 5 ? 1.9 : 1.5;
    tile(group, p.id % 2 ? 0xe8dcc2 : 0xfffdf4, 3.0, .18, 2.25, 0, .03, .03);
    if (p.id === 6) {
      tile(group, P.white, 2.8, .35, 1.9, 0, .25, 0);
      for (const x of [-1.2, 1.2]) post(group, P.white, .14, 2.3, x, 1.35, -.25);
      tile(group, P.cobalt, 2.8, .18, .25, 0, 2.45, -.25);
      // A glazed carousel marks Festival Square.
      post(group, P.tangerine, .75, .16, 0, .52, .25);
      post(group, P.white, .10, 1.45, 0, 1.2, .25);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(.95, .55, 8), ceramic(P.cobalt));
      roof.position.set(0, 1.95, .25); roof.castShadow = true; group.add(roof);
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2;
        post(group, P.white, .035, 1.1, Math.cos(a) * .55, 1.15, .25 + Math.sin(a) * .55);
        ball(group, i % 2 ? P.lime : P.tangerine, .13, .17, .20, Math.cos(a) * .55, .95, .25 + Math.sin(a) * .55);
      }
    } else {
      tile(group, P.white, 2.55, h, 1.65, 0, h / 2 + .1, 0);
      tile(group, P.cobalt, 2.8, .20, 1.9, 0, h + .18, 0);
      tile(group, P.cobalt, 2.65, .16, 1.75, 0, .16, 0);
      const floors = p.id === 0 ? 3 : p.id === 5 ? 2 : 1;
      for (let f = 0; f < floors; f++) for (let col = 0; col < 3; col++) {
        const y = .48 + f * .72;
        const x = (col - 1) * .76;
        tile(group, f === 0 && col === 1 ? 0x274f9e : 0x4c83cf, .43, .48, .06, x, y, .84);
        tile(group, 0xfffdf5, .55, .07, .15, x, y - .27, .87);
      }
      for (let i = 0; i < 2; i++) tile(group, 0x4c83cf, .06, .43, .43, 1.29, .55 + i * .65, -.35 + i * .7);
      if (p.id === 0) {
        tile(group, P.white, 1.1, .45, .9, -.45, h + .48, -.1);
        ball(group, 0x6fae76, .32, .32, .32, .75, h + .55, .1);
      } else if (p.id === 1) {
        for (let i = 0; i < 6; i++) {
          const awning = tile(group, i % 2 ? P.white : P.tangerine, .46, .10, .65, -1.15 + i * .46, 1.05, 1.02);
          awning.rotation.x = .18;
        }
        for (const x of [-.7, .7]) {
          post(group, P.white, .25, .35, x, h + .45, -.2);
          ball(group, P.tangerine, .34, .14, .34, x, h + .65, -.2);
        }
      } else if (p.id === 2) {
        const bowl = new THREE.Mesh(new THREE.SphereGeometry(.48, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), ceramic(P.tangerine));
        bowl.position.set(0, h + .88, 0); group.add(bowl);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(.48, .06, 8, 24), ceramic(P.white));
        rim.rotation.x = Math.PI / 2; rim.position.copy(bowl.position); group.add(rim);
        const chop = tile(group, P.white, .06, .95, .06, .12, h + 1.12, 0); chop.rotation.z = -.5;
      } else if (p.id === 3) {
        post(group, P.white, .8, .35, 0, h + .43, 0);
        ball(group, P.cobalt, .65, .42, .65, 0, h + .65, 0);
        ball(group, P.white, .22, .22, .22, 0, h + 1.15, 0);
      } else if (p.id === 4) {
        tile(group, P.white, .8, 1.4, .8, 0, h + .85, -.25);
        const clock = new THREE.Mesh(new THREE.CylinderGeometry(.29, .29, .06, 24), ceramic(P.tangerine));
        clock.rotation.x = Math.PI / 2; clock.position.set(0, h + 1.12, .18); group.add(clock);
        tile(group, P.deep, .04, .22, .03, 0, h + 1.16, .22);
        const roof = new THREE.Mesh(new THREE.ConeGeometry(.65, .65, 4), ceramic(P.cobalt));
        roof.rotation.y = Math.PI / 4; roof.position.set(0, h + 1.85, -.25); group.add(roof);
      } else {
        for (let i = -2; i <= 2; i++) tile(group, P.tangerine, .22, h - .15, .13, i * .48, h / 2, .92);
        const roof = new THREE.Mesh(new THREE.ConeGeometry(1.6, .8, 4), ceramic(P.white));
        roof.rotation.y = Math.PI / 4; roof.scale.z = .7; roof.position.y = h + .65; group.add(roof);
      }
    }

    const signY = p.id === 6 ? 2.45 : h + .05;
    const sign = new THREE.Group(); sign.position.set(0, signY, .98); group.add(sign);
    tile(sign, P.deep, 2.35, .62, .18, 0, 0, 0);
    const color = p.id % 2 === 0 ? P.lime : P.tangerine;
    const litMat = ceramic(color, true);
    const tubes: THREE.Mesh[] = [];
    if (!p.home) {
      const v = (x: number, y: number) => new THREE.Vector3(x, y, .13);
      tubes.push(tube(sign, [v(-1.08, -.23), v(1.08, -.23), v(1.08, .23), v(-1.08, .23), v(-1.08, -.23)], color));
    }
    const face = new THREE.Mesh(new THREE.PlaneGeometry(1.95, .40), new THREE.MeshBasicMaterial({ map: signTexture(p.name, p.home ? "#ffffff" : p.id % 2 === 0 ? "#c6f23c" : "#ffa34f"), transparent: true }));
    // The texture already contains the sign's colors.
    face.position.z = .105; sign.add(face);

    const emblem = new THREE.Group(); emblem.position.set(0, p.id === 6 ? 3.1 : h + 1.6, -.1); group.add(emblem);
    const star = new THREE.Mesh(new THREE.TorusGeometry(.27, .065, 8, 24), litMat);
    emblem.add(star); emblem.visible = false;

    const garage = new THREE.Group(); garage.position.set(2.15, 0, .05); group.add(garage);
    tile(garage, P.white, 1.25, .85, 1.35, 0, .46, 0);
    tile(garage, P.tangerine, 1.4, .18, 1.5, 0, .96, 0);
    tile(garage, P.deep, .91, .62, .06, 0, .36, .69);
    for (let i = 0; i < 3; i++) tile(garage, P.white, .88, .045, .04, 0, .5 + i * .10 - .18, .73);

    // Pickup island on the street.
    const island = post(scene, P.white, .48, .08, p.x, .035, p.z);
    void island;
    const ring = new THREE.Mesh(new THREE.RingGeometry(.58, .76, 40), new THREE.MeshBasicMaterial({ color: P.lime, side: THREE.DoubleSide, transparent: true, opacity: .9, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(p.x, .09, p.z); scene.add(ring);
    const crowd = new THREE.Group(); crowd.position.set(p.x - .65, 0, p.z + 1.05); scene.add(crowd);
    for (let i = 0; i < 12; i++) {
      const person = new THREE.Group();
      person.position.set((i % 6) * .27, 0, Math.floor(i / 6) * .28);
      post(person, i % 3 === 0 ? P.tangerine : i % 3 === 1 ? P.white : P.cobalt, .085, .27, 0, .16, 0);
      ball(person, [0xe8b98e, 0x9e6848, 0xc78d62][i % 3], .09, .09, .09, 0, .37, 0);
      crowd.add(person);
    }
    return { group, sign, garage, tubes, emblem, crowd, ring };
  });

  // Fill the blocks between roads without covering playable streets.
  let seed = 17;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const west = new THREE.Group(), east = new THREE.Group();
  scene.add(west, east);
  function tree(parent: THREE.Object3D, x: number, z: number, s = 1) {
    post(parent, 0xb58c62, .07 * s, .5 * s, x, .2 * s, z);
    ball(parent, rnd() > .5 ? 0x579e78 : 0x73ad70, .36 * s, .48 * s, .36 * s, x, .72 * s, z);
    ball(parent, 0x8abd78, .24 * s, .29 * s, .24 * s, x + .12 * s, 1.02 * s, z + .04 * s);
  }
  const slots: [number, number][] = [];
  for (const x of [-16, -9, -3, 1.2, 8.9, 15.3]) {
    for (const z of [-9.7, -3, 3, 8.5]) slots.push([x + (rnd() - .5) * .4, z]);
  }
  for (const [x, z] of slots) {
    const parent = x > 3 ? east : west;
    if (rnd() < .28 || Math.abs(x) > 15) {
      tree(parent, x, z, 1.1);
      tree(parent, x + .65, z + .5, .8);
      continue;
    }
    const g = new THREE.Group(); g.position.set(x, 0, z); parent.add(g);
    const w = Math.abs(x - 1.2) < .1 ? 1.25 : 1.5 + rnd() * .7;
    const h = .65 + rnd() * 1.25;
    tile(g, 0xf8f3e6, w, h, 1.35, 0, h / 2, 0);
    tile(g, rnd() > .35 ? 0x3766c8 : 0xe9b77d, w + .15, .16, 1.5, 0, h + .06, 0);
    for (let i = 0; i < 2; i++) tile(g, 0x668fcf, .32, .35, .04, (i - .5) * w * .45, Math.min(.45, h / 2), .69);
    if (h > 1.2) for (let i = 0; i < 2; i++) tile(g, 0x668fcf, .32, .35, .04, (i - .5) * w * .45, 1.0, .69);
    tree(parent, x + w / 2 + .3, z + .85, .65);
  }

  // Combine unchanging scenery into a few meshes to reduce drawing work.
  function combine(parent: THREE.Group, onlyOwnChildren = false) {
    scene.updateMatrixWorld(true);
    const inverse = new THREE.Matrix4().copy(parent.matrixWorld).invert();
    const batches = new Map<string, { material: THREE.Material; cast: boolean; pieces: THREE.BufferGeometry[] }>();
    const remove: THREE.Mesh[] = [];
    const consider = (object: THREE.Object3D) => {
      if (!(object instanceof THREE.Mesh) || object instanceof THREE.InstancedMesh || Array.isArray(object.material)) return;
      const material = object.material as THREE.Material;
      if ((material as THREE.MeshStandardMaterial).map) return;
      const g = object.geometry.index ? object.geometry.toNonIndexed() : object.geometry.clone();
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, object.matrixWorld));
      for (const name of Object.keys(g.attributes)) if (name !== "position" && name !== "normal") g.deleteAttribute(name);
      const key = material.uuid + ":" + object.castShadow;
      let batch = batches.get(key);
      if (!batch) { batch = { material, cast: object.castShadow, pieces: [] }; batches.set(key, batch); }
      batch.pieces.push(g); remove.push(object);
    };
    if (onlyOwnChildren) parent.children.forEach(consider); else parent.traverse(consider);
    for (const object of remove) object.removeFromParent();
    if (!onlyOwnChildren) parent.clear();
    for (const batch of batches.values()) {
      const merged = mergeGeometries(batch.pieces, false);
      if (merged) {
        const m = new THREE.Mesh(merged, batch.material);
        m.castShadow = batch.cast; m.receiveShadow = true; parent.add(m);
      }
      batch.pieces.forEach((g) => g.dispose());
    }
  }
  combine(west); combine(east); combine(bridge);
  for (const b of buildings) combine(b.garage as THREE.Group);
  // Each venue keeps its changing sign, garage and investment emblem separate.
  for (const b of buildings) {
    const dynamic = [b.sign, b.garage, b.emblem];
    const fixed = new THREE.Group();
    const children = [...b.group.children].filter((o) => !dynamic.includes(o as THREE.Group));
    b.group.add(fixed);
    for (const o of children) fixed.add(o);
    combine(fixed);
    for (const person of b.crowd.children) combine(person as THREE.Group);
  }
  // Merge static ground and streets without touching dynamic objects.
  {
    const ground = new THREE.Group();
    const fixed = scene.children.filter((o) => o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh) &&
      !buildings.some((b) => b.ring === o));
    scene.add(ground);
    for (const o of fixed) ground.attach(o);
    combine(ground);
  }

  // Celebration tiles for the Night Market convoy.
  const burst = new THREE.Group(); scene.add(burst);
  for (let i = 0; i < 36; i++) {
    const m = tile(burst, i % 3 === 0 ? P.tangerine : i % 3 === 1 ? P.lime : P.white, .12, .04, .18, 0, 0, 0, true);
    m.castShadow = false;
  }
  burst.visible = false;
  const trail = new THREE.InstancedMesh(new THREE.BoxGeometry(.22, .025, .22), ceramic(P.tangerine), 80);
  trail.count = 0; trail.frustumCulled = false; scene.add(trail);
  const trailPoints: { x: number; z: number; t: number }[] = [];

  let lastBest = 0, burstAt = -100, lastTime = 0, lastSample = -1;
  return {
    buildings,
    update(g: Game, reduced: boolean) {
      const t = g.time;
      if (t < lastTime) { burstAt = -100; lastBest = 0; trailPoints.length = 0; }
      lastTime = t;
      if (g.bestMoments > lastBest) burstAt = t;
      lastBest = g.bestMoments;
      bridge.visible = g.places[4].open;
      east.visible = g.places[4].open;
      for (const p of g.places) {
        const v = buildings[p.id];
        v.group.visible = p.open;
        v.crowd.visible = p.open;
        if (!p.open) { v.ring.visible = false; continue; }
        const closing = !p.home && p.lit && p.changesAt - g.clock < (g.quick ? 4 : 20);
        const sponsored = (g.investments ?? []).some((i) => i.kind === "sponsor" && i.place === p.id && g.clock < i.start + 80);
        const base = p.id % 2 === 0 ? P.lime : P.tangerine;
        for (const m of v.tubes) m.material = ceramic(!p.lit ? 0x6880ad : closing ? P.tangerine : sponsored ? P.lime : base, p.lit);
        v.garage.visible = p.garage;
        v.emblem.visible = sponsored;
        if (sponsored && !reduced) v.emblem.rotation.y = t * 1.5;
        const waiting = p.queue.reduce((n, q) => n + q.size, 0);
        v.crowd.children.forEach((person, i) => {
          person.visible = i < waiting;
          person.position.y = reduced ? 0 : Math.max(0, Math.sin(t * 3 + i * 1.7)) * .035;
        });
      }
      if (g.time - lastSample > .7 || g.time < lastSample) {
        lastSample = g.time;
        for (const c of g.cars) if (c.owner === "wen" && c.target >= 0 && c.passengers.length)
          trailPoints.push({ x: c.x, z: c.z, t });
        while (trailPoints.length > 80) trailPoints.shift();
      }
      while (trailPoints.length && t - trailPoints[0].t > 4) trailPoints.shift();
      trailPoints.forEach((p, i) => {
        dummy.position.set(p.x, .045, p.z);
        const s = Math.max(.1, 1 - (t - p.t) / 4);
        dummy.scale.set(s, s, s); dummy.rotation.set(0, 0, 0); dummy.updateMatrix();
        trail.setMatrixAt(i, dummy.matrix);
      });
      trail.count = trailPoints.length; trail.instanceMatrix.needsUpdate = true;
      const age = t - burstAt;
      burst.visible = !reduced && age >= 0 && age < 2.5;
      if (burst.visible) burst.children.forEach((m, i) => {
        const a = i * 2.399;
        const r = .3 + age * (1.1 + (i % 5) * .15);
        m.position.set(Math.cos(a) * r, 1.2 + age * 2.1 - age * age * 1.1, Math.sin(a) * r);
        m.rotation.set(age * 4 + i, age * 3, i);
      });
    },
  };
}
