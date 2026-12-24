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
  const body = part(8, 12, 4, 0, 8, 0, 16, 16, 16, 32);
  const armR = part(4, 12, 4, -6, 8, 0, 40, 16, 40, 32),
    armL = part(4, 12, 4, 6, 8, 0, 32, 48, 48, 48);
  const legR = part(4, 12, 4, -2, -4, 0, 0, 16, 0, 32),
    legL = part(4, 12, 4, 2, -4, 0, 16, 48, 0, 48);
  return {
    node: group,
    animate(t, pose) {
      const walk = pose === 1,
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
    n = Math.min(48, map.image.naturalWidth || 32),
    g = c.getContext("2d");
  c.width = c.height = n;
  g.drawImage(map.image, 0, 0, n, n);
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
  if (typeof index === "number" || String(index).startsWith("data:model/")) {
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
    (category === "Блоки" ? 1.22 : clips.length ? 1.38 : 1.55) /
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
function render(id, time, yaw, pitch, roll, pose, size = 512) {
  const item = objects.get(id);
  if (!item) return;
  if (renderer.domElement.width !== size) renderer.setSize(size, size, false);
  item.animate(time, pose);
  item.node.rotation.set(pitch, yaw, roll, "YXZ");
  scene.add(item.node);
  renderer.render(scene, camera);
  scene.remove(item.node);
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
