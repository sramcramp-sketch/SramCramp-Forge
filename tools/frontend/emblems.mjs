// Run with node tools/frontend/emblems.mjs after npm ci. Original miniature rigs.
import * as T from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { writeFileSync } from "node:fs";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend();
  }
};
const root = new URL("../../ui/", import.meta.url);
const result = {},
  packs = [];
let parts, tracks, rig;
function part(name, x = 0, y = 0, z = 0) {
  const group = new T.Group();
  group.name = name;
  group.position.set(x, y, z);
  parts.set(group, []);
  rig.add(group);
  return group;
}
function box(group, color, x, y, z, w, h, d, angle = 0) {
  const geom = new T.BoxGeometry(w, h, d);
  geom.deleteAttribute("uv");
  geom.rotateZ(angle).translate(x, y, z);
  const c = new T.Color("#" + color);
  geom.setAttribute(
    "color",
    new T.Float32BufferAttribute(
      Array(geom.attributes.position.count).fill(c.toArray()).flat(),
      3,
    ),
  );
  parts.get(group).push(geom);
}
function move(group, channel, values) {
  const times = values.map(([t]) => t);
  if (channel === "rotation") {
    const data = values.flatMap(([, a]) =>
      new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), a).toArray(),
    );
    tracks.push(
      new T.QuaternionKeyframeTrack(group.name + ".quaternion", times, data),
    );
  } else
    tracks.push(
      new T.VectorKeyframeTrack(
        group.name + "." + channel,
        times,
        values.flatMap(([, v]) => v),
      ),
    );
}
function armor() {
  const chest = part("cuirass");
  box(chest, "14293f", 0, 0, 0, 10, 9, 5);
  for (let i = 0; i < 4; i++) {
    box(
      chest,
      ["1da7b7", "24cbd0", "1693b1", "167698"][i],
      0,
      2.95 - i * 2,
      0,
      10.6 - i * 0.65,
      1.96,
      5.6 + i * 0.08,
    );
    for (const s of [-1, 1])
      box(
        chest,
        "75f6ee",
        s * (4.7 - i * 0.33),
        3.29 - i * 2,
        2.98,
        0.65,
        0.95,
        0.4,
      );
  }
  for (const s of [-1, 1]) {
    const p = part(s < 0 ? "left" : "right", s * 5.7, 4, 0);
    box(p, "163650", 0, 0, 0, 4.7, 4.6, 6.6);
    box(p, "13aabb", 0, 0.65, 0, 5.1, 2.65, 7);
    box(p, "7dfafa", 0, 2, 0, 4, 1, 6.9);
    box(p, "ffd980", 0, -1.03, 0, 5, 0.65, 7);
    box(p, "dffffb", s * 1.3, 1, 3.55, 1.1, 1, 0.28);
    move(p, "position", [
      [0, [s * 7, 5.7, 0]],
      [0.44, [s * 5.45, 3.6, 0]],
      [0.59, [s * 5.7, 4, 0]],
      [1.65, [s * 5.7, 4, 0]],
      [2, [s * 7, 5.7, 0]],
    ]);
    box(chest, "14293f", s * 1.5, 3.25, 2.95, 4, 1.5, 0.4, s * 0.58);
    box(chest, "ffc264", s * 1.5, 2.47, 3, 4, 0.65, 0.4, s * 0.58);
    box(chest, "37cbd6", s * 3, 4.55, -0.2, 2, 2.3, 5.6);
  }
  box(chest, "14293f", 0, -4, 0, 9.3, 1.45, 6);
  box(chest, "f9b753", 0, -4, 3.06, 2.3, 1.42, 0.3);
  const jewel = part("core", 0, 0.3, 3.5);
  box(jewel, "633652", 0, 0, 0, 2.8, 2.8, 0.5, 0.785);
  box(jewel, "ff345f", 0, 0, 0.4, 2.1, 2.1, 0.36, 0.785);
  box(jewel, "ffdf99", 0, 0.25, 0.68, 0.85, 0.85, 0.25, 0.785);
  move(jewel, "scale", [
    [0, [0.1, 0.1, 1]],
    [0.48, [0.1, 0.1, 1]],
    [0.69, [1.26, 1.26, 1]],
    [0.92, [1, 1, 1]],
    [1.7, [1, 1, 1]],
    [2, [0.1, 0.1, 1]],
  ]);
}
function wings() {
  const spine = part("spine");
  box(spine, "291e44", 0, -1, 0, 2.5, 5, 2.5);
  box(spine, "ffe1a3", 0, 0, 1, 2.3, 2.3, 1, 0.785);
  box(spine, "9d55fc", 0, 0, 1.65, 1.45, 1.45, 0.65, 0.785);
  for (const s of [-1, 1]) {
    const wing = part(s < 0 ? "port" : "starboard", s * 0.99, 0, 0);
    for (let i = 0; i < 10; i++) {
      const y = 1 + i * 0.54,
        h = [5, 7, 9, 10, 10, 11, 9, 8, 6, 3][i];
      box(wing, "251f49", s * (i + 0.48), y - h / 2, 0, 1.02, h, 1.36);
      box(
        wing,
        ["4d428a", "6451ae", "8b66da", "b190ff"][i % 4],
        s * (i + 0.48),
        y - h / 2 + 0.1,
        0,
        0.98,
        h - 1.6,
        1.57,
      );
      box(
        wing,
        i % 3 ? "b59eff" : "fbdbff",
        s * (i + 0.48),
        y - 0.5,
        0,
        1,
        1.1,
        1.85,
      );
      box(wing, "60e6fa", s * (i + 0.48), y - h + 1, 0, 0.97, 1.1, 1.7);
    }
    move(wing, "rotation", [
      [0, -s * 0.44],
      [0.26, -s * 0.74],
      [0.63, s * 0.15],
      [0.93, 0],
      [1.55, -s * 0.09],
      [2, -s * 0.44],
    ]);
  }
}
function farm(windmill) {
  const base = part("island");
  box(base, "412f3a", 0, -2.9, 0, 12, 2, 10);
  box(base, "795343", 0, -1.46, 0, 14, 2, 12);
  box(base, "86b844", 0, -0.3, 0, 14.2, 0.72, 12.2);
  box(base, "3181cf", 0, 0.07, 0, 2, 0.22, 12.3);
  for (const x of [-5, -3, 3, 5]) {
    const row = part("crop" + (x + 6), x, 0, 0);
    box(base, "5f3b2b", x, 0.08, 0, 1.96, 0.28, 10);
    for (let i = 0; i < 6; i++) {
      const z = 4.2 - i * 1.67,
        h = 1.6 + Math.sin(i * x) * 0.52;
      box(row, windmill ? "b88326" : "31874a", 0, h / 2, z, 1.4, h, 1.3);
      box(row, windmill ? "ffe168" : "96e04d", 0, h, z, 1.58, 0.84, 1.45);
      box(
        row,
        windmill ? "ffb843" : "5fc041",
        0.35,
        h + 0.64,
        z,
        0.6,
        0.54,
        0.5,
      );
    }
    move(row, "scale", [
      [0, [1, 1, 1]],
      [0.2, [1, 0.12, 1]],
      [0.65 + (x + 5) * 0.045, [1, 1, 1]],
      [2, [1, 1, 1]],
    ]);
  }
  if (windmill) {
    box(base, "ffe2ad", 0, 3, -4, 4, 6, 3.7);
    for (let i = 0; i < 3; i++)
      box(base, "cb4239", 0, 6 + i, -4, 6 - 1.75 * i, 1, 4.3);
    const rotor = part("rotor", 0, 5.3, -1.45);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      box(
        rotor,
        "603946",
        2.4 * Math.cos(a),
        2.4 * Math.sin(a),
        0,
        5,
        0.56,
        0.45,
        a,
      );
      box(
        rotor,
        "fff0ca",
        3.25 * Math.cos(a) - 0.58 * Math.sin(a),
        3.25 * Math.sin(a) + 0.58 * Math.cos(a),
        0,
        3.4,
        1,
        0.42,
        a,
      );
    }
    box(rotor, "e48c41", 0, 0, 0.38, 1.6, 1.6, 1);
    move(rotor, "rotation", [
      [0, 0],
      [2, -Math.PI / 2],
    ]);
  } else {
    for (const s of [-1, 1]) {
      box(base, "384b65", s * 6, 2.8, -4, 1.3, 5.6, 1.6);
      box(base, "ff5050", s * 6, 5.8, -4, 1.5, 1.4, 1.7);
    }
    box(base, "66778b", 0, 4.3, -4, 12, 1.5, 1.9);
    const head = part("harvester");
    for (let i = -2; i <= 2; i++) {
      box(head, "c69957", i * 2.15, 3.8, 0, 1.8, 1.5, 1.7);
      box(head, "ffe194", i * 2.15, 4.7, 0, 2, 0.6, 1.9);
    }
    move(head, "position", [
      [0, [0, 0, -2.15]],
      [0.88, [0, 0, 4.8]],
      [1.84, [0, 0, -2.15]],
      [2, [0, 0, -2.15]],
    ]);
  }
}
for (const [id, title, clip, build] of [
  ["aegis", "Броня · Лазурь", "Сборка", armor],
  ["glide", "Элитры · Призма", "Взмах", wings],
  ["harvest", "Ферма · Мельница", "Урожай", () => farm(true)],
  ["piston", "Ферма · Автомат", "Поршни", () => farm(false)],
]) {
  rig = new T.Group();
  parts = new Map();
  tracks = [];
  build();
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.13,
    roughness: 0.65,
  });
  for (const [group, geos] of parts)
    group.add(new T.Mesh(mergeGeometries(geos), mat));
  const glb = Buffer.from(
    await new GLTFExporter().parseAsync(rig, {
      binary: true,
      animations: [new T.AnimationClip(clip, 2, tracks)],
    }),
  );
  result[id] = [title, "Символы", 4, Buffer.concat(packs).length, glb.length];
  packs.push(glb);
}
writeFileSync(new URL("models4.bin", root), Buffer.concat(packs));
writeFileSync(
  new URL("emblems.js", root),
  "const emblems = " +
    JSON.stringify(result, null, 2) +
    ";\nObject.assign(models3D, emblems);\n",
);
