import * as T from "three";
import { buildModel } from "./minecraft.js";
const cache = new WeakMap(),
  rad = Math.PI / 180;
export async function makeSet(w, defs, picture, actors) {
  const stage = new T.Scene(),
    camera = new T.PerspectiveCamera(42, 16 / 9, 0.025, 10000),
    sun = new T.DirectionalLight(0xffecc9, 2.1);
  stage.add(new T.HemisphereLight(0xfffaff, 0xb6b8db, 1.8), sun);
  const blocks = new T.Group();
  stage.add(blocks);
  const groups = defs.map(() => []),
    ticks = [];
  for (const [x, y, z, id] of w.build.rows) groups[id].push([x, y, z]);
  let missing = 0;
  for (const [j, g] of groups.entries()) {
    for (const def of defs[j].length ? defs[j] : [null]) {
      let node;
      if (def)
        try {
          const built = await buildModel(def, picture);
          node = built.node;
          ticks.push(built.tick);
        } catch {}
      if (!node) {
        missing += g.length;
        node = new T.Mesh(
          new T.BoxGeometry(16, 16, 16),
          new T.MeshLambertMaterial({ color: 0xaf658a }),
        );
        node.position.set(8, 8, 8);
      }
      node.updateMatrixWorld(true);
      node.traverse((obj) => {
        if (!obj.isMesh) return;
        const batch = new T.InstancedMesh(obj.geometry, obj.material, g.length);
        const mat = new T.Matrix4(),
          local = new T.Matrix4()
            .makeRotationFromEuler(
              new T.Euler(-(def?.x || 0) * rad, -(def?.y || 0) * rad, 0, "YXZ"),
            )
            .multiply(new T.Matrix4().makeScale(1 / 16, 1 / 16, 1 / 16))
            .multiply(new T.Matrix4().makeTranslation(-8, -8, -8))
            .multiply(obj.matrixWorld);
        g.forEach(([x, y, z], i) =>
          batch.setMatrixAt(
            i,
            mat.makeTranslation(x, y + 0.5, z).multiply(local),
          ),
        );
        blocks.add(batch);
      });
    }
  }
  const grid = new T.GridHelper(40, 40, 0x596a92, 0x465678);
  grid.position.y = -0.008;
  stage.add(grid);
  const cast = actors.map((item) => {
    const holder = new T.Group(),
      node = item.node.clone(true),
      src = [],
      dst = [];
    item.node.traverse((o) => src.push(o));
    node.traverse((o) => dst.push(o));
    holder.add(node);
    stage.add(holder);
    return { holder, node, item, src, dst };
  });
  const state = { stage, camera, blocks, grid, cast, ticks, sun, missing };
  cache.set(w, state);
  return missing;
}
export function drawSet(renderer, w, t, width, height) {
  const state = cache.get(w);
  if (!state) return;
  const { stage, camera, blocks, grid, cast, ticks, sun } = state;
  stage.background = w.clear ? null : new T.Color(w.sky);
  grid.visible = w.grid;
  sun.position.set(Math.sin(w.light * rad) * 7, 9, Math.cos(w.light * rad) * 7);
  blocks.position.set(w.bx, w.by, w.bz);
  blocks.rotation.y = w.turn * rad;
  ticks.forEach((fn) => fn(t));
  const u = Math.min(1, t / w.duration);
  cast.forEach(({ item, src, dst, holder, node }, i) => {
    const a = w.cast[i];
    if (!a) return;
    const time = t * a.speed;
    item.animate(time, a.pose, null, false);
    src.forEach((s, j) => {
      const d = dst[j];
      d.position.copy(s.position);
      d.quaternion.copy(s.quaternion);
      d.scale.copy(s.scale);
      d.visible = s.visible;
    });
    node.rotation.set(0, 0, 0);
    holder.rotation.y = a.yaw * rad;
    holder.scale.setScalar(a.scale);
    holder.position.set(
      a.x + a.dx * u,
      a.y + 0.84 * a.scale + a.dy * u,
      a.z + a.dz * u,
    );
  });
  const angle = (w.yaw + w.orbit * u) * rad,
    pitch = w.pitch * rad,
    r = w.distance * (1 + (w.zoom * u) / 100);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  camera.position.set(
    w.cx + r * Math.sin(angle) * Math.cos(pitch),
    w.cy + r * Math.sin(pitch),
    w.cz + r * Math.cos(angle) * Math.cos(pitch),
  );
  camera.lookAt(w.cx, w.cy, w.cz);
  if (
    renderer.domElement.width !== width ||
    renderer.domElement.height !== height
  )
    renderer.setSize(width, height, false);
  renderer.render(stage, camera);
  return renderer.domElement;
}
export function faceRig(head) {
  let plane, c, g, map;
  return (t, a) => {
    if (plane) plane.visible = false;
    if (!a?.face || !a.expression) return;
    if (!plane) {
      c = document.createElement("canvas");
      c.width = 128;
      c.height = 128;
      g = c.getContext("2d");
      map = new T.CanvasTexture(c);
      map.colorSpace = T.SRGBColorSpace;
      map.magFilter = T.NearestFilter;
      plane = new T.Mesh(
        new T.PlaneGeometry(8, 8),
        new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
      );
      plane.position.set(0, 4, 4.59);
      head.add(plane);
    }
    plane.visible = true;
    g.clearRect(0, 0, 128, 128);
    const f = a.expression,
      m = f.mode === "auto" ? a.mood : +f.mode,
      blink = f.blink && t % 3.25 < 0.14;
    const rect = (x, y, w, h, col) => {
      g.fillStyle = col;
      g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    };
    const y = 128 - f.eye * 16;
    for (const s of [-1, 1]) {
      const x = 64 + s * f.gap * 8,
        closed = blink || m === 5 || m === 6 || (f.wink && s === 1);
      if (f.eyes) {
        rect(x - 16, y - 17, 32, 34, f.skin);
        if (!closed) {
          rect(x - 15, y - 8, 30, m === 2 ? 20 : 16, "#fff");
          const px = x + f.gaze * 8 + (f.follow ? Math.sin(t * 2) * 4 : 0);
          rect(px - 6, y - 7, 12, 15, f.iris);
          rect(px - 3, y - 6, 5, 12, "#1b1524");
          rect(px, y - 6, 3, 4, "#ffffff");
        } else rect(x - 14, y, 28, 4, "#231b28");
        g.save();
        g.translate(x, y - (m === 2 ? 24 : 15));
        g.rotate(s * (m === 1 ? -0.32 : m === 4 ? 0.31 : 0.02));
        rect(-13, -2, 26, 4, f.brow);
        g.restore();
      }
      if (m === 6) rect(x - 4, y + 6, 7, 10 + 12 * (t % 1), "#6be1fc");
      if (m === 7) rect(x - 10, y + 13, 20, 6, "#ef8188");
    }
    const h = 3 + Math.min(1, a.energy) * 17 + (m === 2 ? 7 : 0),
      my = 128 - a.mouthY * 16,
      wide = m === 2 ? 15 : 30;
    rect(64 - wide / 2, my - h / 2, wide, h, "#351a23");
    if (h > 9) {
      rect(66 - wide / 2, my - h / 2, wide - 4, 4, "#fff");
      rect(58, my + h / 2 - 5, 12, 4, "#f47989");
    }
    if ([5, 7, 1, 6].includes(m))
      for (const s of [-1, 1])
        rect(62 + s * 16, my + ([5, 7].includes(m) ? -5 : 2), 5, 6, "#371521");
    map.needsUpdate = true;
  };
}
