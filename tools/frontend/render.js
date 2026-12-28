import { buildModel, buildSprite } from "./minecraft.js";
// Orthographic overlay renderer. Geometry is created once per catalog entry.
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
const objects = new Map(),
  ready = new Map(),
  packs = new Map();
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const manager = new T.LoadingManager();
manager.setURLModifier((u) => {
  if (!/^(data:|blob:)/.test(u)) throw Error("Нужен автономный GLB");
  return u;
});
const ownLoader = new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder);
const scene = new T.Scene(),
  camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 120);
camera.position.z = 7;
scene.add(new T.HemisphereLight(0xfffaff, 0xe5eaff, 1.9));
for (const [xyz, color, k] of [
  [[4, 7, 5], 0xfff4e5, 1.65],
  [[-4, 1, -3], 0xff91a9, 2],
]) {
  const light = new T.DirectionalLight(color, k);
  light.position.set(...xyz);
  scene.add(light);
}
let renderer;
function setup() {
  if (renderer) return;
  try {
    renderer = new T.WebGLRenderer({
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: "low-power",
    });
    renderer.setClearColor(0, 0);
  } catch {
    throw Error("3D недоступно. Проверь WebGL 2 и драйвер видеокарты.");
  }
}
async function picture(uri) {
  const img = new Image();
  img.src = uri;
  await img.decode();
  const texture = new T.Texture(img);
  texture.colorSpace = T.SRGBColorSpace;
  texture.minFilter = texture.magFilter = T.NearestFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}
function skinModel(map) {
  const group = new T.Group(),
    mat = new T.MeshLambertMaterial({
      map,
      alphaTest: 0.1,
      side: T.DoubleSide,
    });
  function part(w, h, d, x, y, z, u, v, a, b) {
    const bone = new T.Group();
    bone.position.set(x, y, z);
    group.add(bone);
    for (const [sx, sy, ex] of [
      [u, v, 0],
      [a, b, w === 8 && h === 8 ? 1 : 0.5],
    ]) {
      const geo = new T.BoxGeometry(w + ex, h + ex, d + ex);
      const coords = [
        [d + w, d, d, h],
        [0, d, d, h],
        [d, 0, w, d],
        [d + w, 0, w, d],
        [d, d, w, h],
        [2 * d + w, d, w, h],
      ];
      coords.forEach(([l, t, r, s], j) => {
        for (let k = 0; k < 4; k++) {
          geo.attributes.uv.setXY(
            4 * j + k,
            (sx + l + (k % 2 ? r : 0)) / 64,
            1 - (sy + t + (k >= 2 !== (j === 3) ? s : 0)) / 64,
          );
        }
      });
      const mesh = new T.Mesh(geo, mat);
      mesh.position.y = -h / 2;
      bone.add(mesh);
    }
    return bone;
  }
  const head = part(8, 8, 8, 0, 16, 0, 0, 0, 32, 0);
  head.position.y = 8;
  for (const mesh of head.children) mesh.position.y += 8;
  const body = part(8, 12, 4, 0, 8, 0, 16, 16, 16, 32);
  const armR = part(4, 12, 4, -6, 8, 0, 40, 16, 40, 32),
    armL = part(4, 12, 4, 6, 8, 0, 32, 48, 48, 48);
  const legR = part(4, 12, 4, -2, -4, 0, 0, 16, 0, 32),
    legL = part(4, 12, 4, 2, -4, 0, 16, 48, 0, 48);
  const grip = new T.Group();
  grip.position.set(0, -10, 0.7);
  armR.add(grip);
  return {
    node: group,
    grip,
    animate(t, pose) {
      const walk = pose === 1 || pose === 7,
        hold = pose === 2,
        face = pose === 3,
        wave = pose === 4,
        jump = pose === 5;
      let swing = walk ? Math.sin(10 * t) * 0.78 : 0,
        breath = 0.035 * Math.cos(3 * t);
      for (const p of group.children) p.visible = p === head || !face;
      group.scale.setScalar(face ? 0.169 : 0.053);
      group.position.y = face
        ? -2.03
        : walk
          ? 0.046 * Math.abs(swing)
          : jump
            ? 0.26 * Math.abs(Math.sin(t * 5)) - 0.13
            : 0.018 * Math.cos(3 * t);
      head.rotation.set(
        0.03 * Math.sin(3 * t),
        0.12 * Math.sin(2 * t),
        wave ? 0.09 : 0,
      );
      armR.rotation.set(
        hold ? -1.35 : -swing + breath,
        0,
        hold
          ? -0.32
          : wave
            ? -2.5 + 0.32 * Math.sin(10 * t)
            : jump
              ? -2.3
              : -0.06,
      );
      armL.rotation.set(
        hold ? -1.35 : swing + breath,
        0,
        hold ? 0.32 : jump ? 2.3 : 0.06,
      );
      legR.rotation.x = swing;
      legL.rotation.x = -swing;
      body.rotation.x = 0;
      head.position.set(0, 8, 0);
      if (pose === 6) {
        const beat = Math.sin(t * 7);
        head.rotation.x = 0.07 + beat * 0.31;
        armL.rotation.z = 0.14;
        armR.rotation.z = -0.14;
      }
      if ([7,13,14,15].includes(pose)) {
        const run = 1.13 * Math.sin(16 * t);
        group.position.y = 0.075 * Math.abs(run);
        armR.rotation.x = -run;
        armL.rotation.x = run;
        legR.rotation.x = run;
        legL.rotation.x = -run;
        head.rotation.x = 0.14;
      }
      if (pose === 8) {
        armL.rotation.z = 1.61 + 0.09 * Math.sin(t * 4);
        armL.rotation.x = -0.1;
        head.rotation.y = 0.53;
        head.rotation.z = -0.09;
      }
      if (pose === 9) {
        const beat = Math.sin(6 * t);
        armR.rotation.z = -2.38 + beat * 0.19;
        armL.rotation.z = -armR.rotation.z;
        group.position.y = 0.17 * Math.abs(beat) - 0.045;
        head.rotation.x = -0.19;
        legL.rotation.x = beat * 0.21;
        legR.rotation.x = -beat * 0.21;
      }
      if (pose === 10 || pose === 12) {
        const v = Math.min(1, t / 1.26),
          lift =
            pose === 10 ? Math.sin(Math.PI * Math.min(1, v / 0.63)) ** 2 : 0,
          strike =
            pose === 10
              ? Math.sin(Math.PI * Math.min(1, Math.max(0, v - 0.22) / 0.48)) **
                2
              : 0;
        armR.rotation.set(
          -1.28 - 0.84 * lift + 0.94 * strike,
          -0.12,
          -0.33 - 0.58 * lift + 0.52 * strike,
        );
        armL.rotation.set(0.16 + 0.48 * strike, 0, 0.2 + 0.43 * lift);
        head.rotation.y = -0.17 + 0.59 * strike;
        head.rotation.x = 0.25 * strike - 0.12 * lift;
        legL.rotation.x = 0.32;
        legR.rotation.x = -0.25;
      }
      if (pose === 13) {
        // Keep the trailing hand close to the moving curtain.
        armR.rotation.set(1.02 + 0.1 * Math.sin(16*t), 0, -0.22);
        head.rotation.y = -0.42 * Math.cos(4*t);
        armL.rotation.x *= 1.18;
      }
      if (pose === 14) {
        const u = Math.max(0, Math.sin(5.2*t));
        group.position.y += 0.31 * u;
        legR.rotation.x -= 0.6*u;
        legL.rotation.x += 0.35*u;
        armL.rotation.z += u;
        armR.rotation.z -= u;
        head.rotation.x -= 0.35*u;
      }
      if (pose === 15) {
        armR.rotation.x = -2.72 + 0.16 * Math.cos(16*t);
        armR.rotation.z = -0.29;
        head.rotation.x = -0.18;
      }
      if (pose === 16) {
        const hit = 0.5 - 0.5*Math.cos(t*9);
        armR.rotation.set(-2.81 + 2.08*hit, 0.12, -0.25);
        armL.rotation.set(-0.88 + 0.62*hit, 0, 0.27);
        legR.rotation.x = -0.38;
        legL.rotation.x = 0.35;
        head.rotation.x = 0.07 + 0.4*hit;
        group.position.y = -0.08*hit;
      }
      if (pose === 17) {
        const recoil = Math.pow(Math.max(0,Math.sin(t*5)),6);
        armR.rotation.set(-1.32 + 0.14*recoil, -0.4, 0.28);
        armL.rotation.set(-1.22, 0.3, -0.16);
        head.rotation.x = 0.19 - recoil*0.32;
        legR.rotation.x = 0.34;
        legL.rotation.x = -0.48;
        group.position.y = -0.08 - recoil*0.035;
      }
      if (pose === 18) {
        const beat = Math.sin(t*8);
        head.rotation.z = 0.2 * beat;
        armL.rotation.z = 1.7 + 0.9*beat;
        armR.rotation.z = -1.7 + 0.9*beat;
        legR.rotation.x = beat*0.51;
        legL.rotation.x = -beat*0.51;
        group.position.y = 0.1*Math.abs(beat);
      }
      if (pose === 19) {
        const reach = 0.5 - 0.5*Math.cos(t*4);
        armR.rotation.set(-1.45 - reach * 0.3, -0.18, 0.19);
        armL.rotation.set(-1.53 + 0.18*reach, -1.29*reach, 0.23);
        head.rotation.y = 0.43;
        legR.rotation.x = -0.32;
        legL.rotation.x = 0.35;
      }
      if (pose === 11) {
        const q = Math.min(1, t * 3),
          s = q * q * (3 - 2 * q);
        armR.rotation.set(-1.92 * s, -0.55 * s, -0.12);
        head.rotation.set(0.49 * s, -0.14, -0.16 * s);
      }
      grip.rotation.set(1.38, 0, 0);
    },
  };
}
async function flat(uri, block) {
  const map = await picture(uri);
  if (block)
    return new T.Mesh(
      new T.BoxGeometry(),
      new T.MeshLambertMaterial({ map, alphaTest: 0.4 }),
    );
  let c = document.createElement("canvas"),
    n = Math.min(48, Math.max(map.image.naturalWidth, map.image.naturalHeight) || 32),
    g = c.getContext("2d");
  c.width = c.height = n;
  const fit = n / Math.max(map.image.width, map.image.height);
  g.drawImage(map.image, 0, 0, map.image.width*fit, map.image.height*fit);
  let data = g.getImageData(0, 0, n, n).data;
  let mesh = new T.InstancedMesh(
    new T.BoxGeometry(1.002, 1.002, n / 10),
    new T.MeshLambertMaterial(),
    n * n,
  );
  let count = 0;
  for (let j = 0; j < n * n; j++) {
    const i = 4 * j;
    if (data[i + 3] < 90) continue;
    mesh.setMatrixAt(
      count,
      new T.Matrix4().makeTranslation(j % n, Math.floor(j / n) * -1, 0),
    );
    mesh.setColorAt(
      count++,
      new T.Color().setRGB(
        data[i] / 255,
        data[i + 1] / 255,
        data[i + 2] / 255,
        T.SRGBColorSpace,
      ),
    );
  }
  if (!count) throw Error("Изображение пустое");
  mesh.count = count;
  mesh.computeBoundingBox();
  return mesh;
}
async function build(id, row, skin) {
  setup();
  if (id === "skin") return skinModel(await picture(skin));
  let [name, category, index, at, size] = row,
    node,
    clips = [];
  let tick;
  if (index && typeof index === "object") {
    const built = index.elements
      ? await buildModel(index, picture)
      : await buildSprite(index, picture);
    node = built.node;
    tick = built.tick;
    tick(0);
  } else if (
    typeof index === "number" ||
    String(index).startsWith("data:model/")
  ) {
    let model;
    if (typeof index === "number") {
      if (!packs.has(index))
        packs.set(
          index,
          fetch("models" + index + ".bin").then((r) => r.arrayBuffer()),
        );
      const data = await packs.get(index);
      model = await loader.parseAsync(data.slice(at, at + size), "");
    } else {
      const data = Uint8Array.from(atob(index.split(",")[1]), (s) =>
        s.charCodeAt(0),
      );
      model = await ownLoader.parseAsync(data.buffer, "");
    }
    node = model.scene;
    clips = model.animations;
  } else node = await flat(index, category === "Блоки");
  const mixer = new T.AnimationMixer(node),
    group = new T.Group(),
    wrap = new T.Group();
  const defaults = clips.findIndex((c) => /Idle|Flying|Walk|Run/i.test(c.name));
  const names = clips.map((c) => c.name.split("|").pop().replaceAll("_", " "));
  let last = -1;
  function animate(t, index) {
    tick?.(t);
    if (!clips.length) return;
    const i =
      index > 0 && index <= clips.length ? index - 1 : Math.max(0, defaults);
    if (last !== i) {
      mixer.stopAllAction();
      mixer.clipAction(clips[i]).reset().play();
      last = i;
    }
    mixer.setTime(t % Math.max(clips[i].duration, 0.001));
  }
  animate(0, 0);
  wrap.add(node);
  group.add(wrap);
  node.updateWorldMatrix(true, true);
  node.traverse((m) => {
    if (m.isSkinnedMesh) {
      m.skeleton.update();
      m.computeBoundingBox();
      m.frustumCulled = false;
    }
  });
  const bounds = new T.Box3().setFromObject(node),
    scale = bounds.getSize(new T.Vector3());
  wrap.position.copy(bounds.getCenter(new T.Vector3())).negate();
  group.scale.setScalar(
    (category === "Блоки" ? 1.19 : clips.length ? 1.38 : 1.55) /
      Math.max(0.001, scale.x, scale.y, scale.z),
  );
  return { node: group, animate, names };
}
function ensure(id, row, skin) {
  if (!id) return Promise.resolve();
  if (!ready.has(id))
    ready.set(
      id,
      build(id, row, skin)
        .then((item) => {
          objects.set(id, item);
          return item.names || [];
        })
        .catch((e) => {
          ready.delete(id);
          throw e;
        }),
    );
  return ready.get(id);
}
function render(id, time, yaw, pitch, roll, pose, size = 512, held = null) {
  const item = objects.get(id);
  if (!item) return;
  if (renderer.domElement.width !== size) renderer.setSize(size, size, false);
  item.animate(time, pose);
  item.node.rotation.set(pitch, yaw, roll, id.startsWith("personal_") ? "XYZ" : "YXZ");
  const prop = item.grip && pose !== 3 && held && objects.get(held.id);
  let holder;
  if (prop && prop !== item) {
    holder = new T.Group();
    prop.animate(time, 0);
    prop.node.rotation.set(0, 0, 0);
    holder.add(prop.node);
    holder.scale.setScalar(held.size * 0.12);
    holder.rotation.set(
      0,
      (held.side * Math.PI) / 180,
      (held.angle * Math.PI) / 180,
    );
    holder.position.set(held.x * 0.15, held.y * 0.15, 2);
    item.grip.add(holder);
  }
  scene.add(item.node);
  try {
    renderer.render(scene, camera);
  } finally {
    if (holder) {
      holder.remove(prop.node);
      item.grip.remove(holder);
    }
    scene.remove(item.node);
  }
  return renderer.domElement;
}
function reset(id) {
  const node = objects.get(id)?.node;
  node?.traverse((child) => {
    child.geometry?.dispose();
    child.material?.map?.dispose();
    child.material?.dispose?.();
    if (child.isInstancedMesh) child.dispose();
  });
  objects.delete(id);
  ready.delete(id);
}
window.ForgeObjects = { ensure, render, reset, has: (key) => objects.has(key) };
