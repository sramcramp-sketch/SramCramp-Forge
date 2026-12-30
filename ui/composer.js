"use strict";
// Editor, timeline and offline renders share one clock. Hold is added before the exit.
const sceneLength = (m) =>
  +(m.duration + (m.hold || 0) + (m.hold && m.exitMode ? m.exit : 0)).toFixed(
    4,
  );
const sceneTimeAt = (m, t) => (m.hold ? Math.min(m.duration, t) : t);
const cueStart = (m, c) => (m.duration * goalTime(c)) / 100;
const customMedia = new Map();
const stillKeys = () =>
  Object.entries(db.stills || {}).map(([k, v]) => [k, v.name]);
const fxKeys = (type) =>
  fxImports.filter((x) => x.type === type).map((x) => [x.key, x.name]);
const emblemKeys = () => Object.entries(emblems).map(([k, v]) => [k, v[0]]);
const soundKeys = () => [
  ["", "Без звука"],
  ...fxKeys("sounds"),
  ...samples.flatMap(([n, group], i) =>
    group !== "Музыка" && !isMusic(i) ? [[String(i), n]] : [],
  ),
];
const validAudioKey = (k) =>
  k == null ||
  k === "" ||
  /^[a-f0-9-]{36}$/.test(k) ||
  (/^\d+$/.test(k) && !!samples[+k]);
const validMediaKey = (k) =>
  typeof k === "string" && /^[a-z0-9_-]{0,64}$/i.test(k);
const particleSpecs = {
  count: ["Количество", 0, 250, 1, 55],
  direction: ["Направление, °", -180, 180, 1, -90],
  spread: ["Разброс, °", 0, 360, 1, 140],
  speed: ["Скорость", 0, 200, 1, 64],
  gravity: ["Гравитация", -150, 200, 1, 65],
  size: ["Размер", 1, 35, 1, 9],
  life: ["Жизнь, с", 0.1, 6, 0.05, 1.3],
  delay: ["Старт, с", 0, 30, 0.05, 0.1],
  flow: ["Длительность вылета, с", 0, 30, 0.05, 0.3],
  x: ["Центр X, %", 0, 100, 1, 50],
  y: ["Центр Y, %", 0, 100, 1, 50],
};
function plume(overrides = {}) {
  return {
    ...Object.fromEntries(
      Object.entries(particleSpecs).map(([k, v]) => [k, v[4]]),
    ),
    ink: "#ffcc66",
    shape: 0,
    path: [],
    ...overrides,
  };
}
function validExtras(m) {
  const n = (v, l, r) => Number.isFinite(v) && v >= l && v <= r;
  const p = m.dust,
    b = m.track;
  return (
    validRig(m.rig) &&
    validActor(m) &&
    (m.hold == null || n(m.hold, 0, 60)) &&
    validAudioKey(m.cueSound) &&
    (m.gain == null || n(m.gain, 0, 100)) &&
    (!m.gif || validMediaKey(m.gif)) &&
    (!p ||
      (/^#[a-f0-9]{6}$/i.test(p.ink) &&
        n(p.shape, 0, 3) &&
        Object.entries(particleSpecs).every(([k, [, l, r]]) => n(p[k], l, r)) &&
        Array.isArray(p.path) &&
        p.path.length <= 256 &&
        p.path.every(
          (q) =>
            Array.isArray(q) && q.length === 2 && q.every((v) => n(v, 0, 100)),
        ))) &&
    (!b ||
      (n(b.x, 0, 100) &&
        n(b.y, 0, 100) &&
        n(b.width, 10, 95) &&
        n(b.size, 3, 22) &&
        /^#[a-f0-9]{6}$/i.test(b.bg) &&
        Array.isArray(b.nodes) &&
        b.nodes.length > 0 &&
        b.nodes.length <= 16 &&
        isGoalData(b) &&
        b.nodes.every(
          (c) =>
            n(c.pos, 0, 100) &&
            validMediaKey(c.media) &&
            validAudioKey(c.sound) &&
            (!c.flash || ["green", "red"].includes(c.flash)) &&
            typeof c.text === "string" &&
            c.text.length <= 48,
        )))
  );
}
function defaultTrack() {
  return {
    x: 9,
    y: 32,
    width: 48,
    size: 12,
    bg: "#151826",
    nodes: ["aegis", "harvest", "glide"].map((media, j) => ({
      media,
      pos: [9, 45, 83][j],
      text: ["Броня", "Ферма", "Элитры"][j],
      sound: "",
    })),
  };
}
function goalDesign() {
  return {
    ...moDefaults,
    title: "ЦЕЛЬ",
    subtitle: "",
    obj: "",
    duration: 3,
    hold: 1.5,
    tx: 13,
    ty: 13,
    fontSize: 10,
    style: 8,
    entry: 1,
    enter: 0.45,
    accent: "#ff5264",
    track: defaultTrack(),
  };
}
const recipes = [
  ["Полоса целей", "Появление по этапам", goalDesign],
  [
    "Новая глава",
    "Титр и золотая пыль",
    () => ({
      ...moDefaults,
      obj: "",
      title: "ГЛАВА 01",
      subtitle: "Начало пути",
      ty: 48,
      style: 3,
      entry: 7,
      sky: 9,
      dust: plume({
        count: 105,
        gravity: -7,
        spread: 360,
        speed: 30,
        flow: 2.6,
        life: 2,
        size: 4,
      }),
    }),
  ],
  [
    "Достижение",
    "Броня и вспышка",
    () => ({
      ...moDefaults,
      obj: "aegis",
      title: "ПОЛНАЯ БРОНЯ",
      style: 2,
      fontSize: 12,
      spin: 4,
      freeze: 0,
      duration: 1.5,
      hold: 1,
      dust: plume({
        shape: 2,
        delay: 0.45,
        spread: 360,
        ink: "#71ffe2",
        y: 36,
      }),
    }),
  ],
  [
    "Взлёт",
    "Элитры и шлейф",
    () => ({
      ...moDefaults,
      obj: "glide",
      spin: 4,
      freeze: 0,
      style: 1,
      title: "В ПОЛЁТ!",
      accent: "#ad8bff",
      yaw: 0,
      duration: 1.35,
      hold: 1.5,
      dust: plume({
        direction: 90,
        gravity: 25,
        shape: 3,
        flow: 1.1,
        ink: "#aacaff",
        y: 28,
      }),
    }),
  ],
  [
    "Урожай",
    "Мельница и счётчик",
    () => ({
      ...moDefaults,
      obj: "harvest",
      title: "+ 64",
      spin: 4,
      freeze: 0,
      tilt: 22,
      style: 6,
      dust: plume({ shape: 1, delay: 0.56, y: 40 }),
    }),
  ],
  [
    "Подпись",
    "Имя и вторая строка",
    () => ({
      ...moDefaults,
      obj: "",
      title: "SramCramp",
      subtitle: "Хардкор • День 01",
      fontSize: 8,
      tx: 24,
      ty: 78,
      style: 8,
      entry: 1,
      hold: 1,
    }),
  ],
];
function eventImages(m) {
  if (m.track?.layout === "count") return m.gif ? [m.gif] : [];
  return [
    m.gif,
    m.rig?.back,
    m.actor?.set === 8 ? m.actor.back : "",
    m.track?.runner,
    ...(m.track?.nodes || []).map((c) => c.media),
  ].filter(Boolean);
}
async function loadEventImage(id) {
  if (Object.hasOwn(models3D, id) || mcInfo(id) || id === "skin")
    return ensureObj(id);
  if (id.startsWith("photo_") || id.startsWith("icon_")) return loadPicture(id);
  if (customMedia.has(id)) return customMedia.get(id).promise;
  const src = fxImports.find((f) => f.key === id && f.type === "gifs");
  if (!src) throw Error("GIF отсутствует в проекте");
  const entry = {};
  entry.promise = (async () => {
    const r = src.file || (await fetch(src.url));
    if (r.ok === false) throw Error("Нет файла " + src.name);
    const loop = await decodeLoop(src.file || (await r.blob()));
    const pixels = (a) =>
      a?.frames.reduce(
        (n, f) => n + f.image.displayWidth * f.image.displayHeight,
        0,
      ) || 0;
    if (
      [...customMedia.values()].reduce(
        (n, v) => n + pixels(v.loop),
        pixels(loop),
      ) > 80000000
    ) {
      loop.frames.forEach((f) => f.image.close());
      throw Error("Слишком много кадров GIF. Уменьши размер или длину.");
    }
    if (customMedia.get(id) !== entry)
      loop.frames.forEach((f) => f.image.close());
    else entry.loop = loop;
  })().catch((e) => {
    if (customMedia.get(id) === entry) customMedia.delete(id);
    throw e;
  });
  customMedia.set(id, entry);
  return entry.promise;
}
function releaseMedia(keep = []) {
  for (const [id, v] of customMedia)
    if (!keep.includes(id)) {
      v.loop?.frames.forEach((f) => f.image.close());
      customMedia.delete(id);
    }
}
function frameAt(id, t) {
  if (Object.hasOwn(models3D, id) || mcInfo(id) || id === "skin")
    return ForgeObjects.has(id)
      ? ForgeObjects.render(id, t, -0.32, 0.24, 0, 0, 256)
      : null;
  const a = customMedia.get(id)?.loop;
  if (a) return a.frames.find((f) => f.ms > (t * 1000) % a.ms)?.image;
  return artPixels.get(id);
}
function centerImage(g, img, x, y, size, angle = 0) {
  if (!img) return;
  const w = img.displayWidth || img.width,
    h = img.displayHeight || img.height,
    k = size / Math.max(w, h);
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.drawImage(img, (-w * k) / 2, (-h * k) / 2, w * k, h * k);
  g.restore();
}
function renderTrack(g, w, h, m, t) {
  if (m.track.route) return renderGoal(g, w, h, m, t);
  const b = m.track,
    unit = Math.min(w, h),
    x = (w * b.x) / 100,
    y = (h * b.y) / 100,
    len = (w * b.width) / 100,
    r = (unit * b.size) / 200;
  const q = clamp(t / m.duration, 0, 1);
  g.save();
  g.translate(x, y);
  g.lineCap = "round";
  function line(color, width, progress) {
    g.beginPath();
    g.strokeStyle = color;
    g.lineWidth = width;
    g.moveTo(0, 0);
    g.lineTo(len * progress, 0);
    g.stroke();
  }
  g.globalAlpha *= moEase(t / 0.24);
  line(b.bg, unit * 0.024, 1);
  line(m.accent, unit * 0.011, q);
  for (const c of b.nodes) {
    const age = t - cueStart(m, c),
      cx = (len * c.pos) / 100;
    g.save();
    g.translate(cx, 0);
    g.fillStyle = age < 0 ? b.bg : m.accent;
    g.beginPath();
    g.arc(0, 0, unit * 0.013, 0, Math.PI * 2);
    g.fill();
    if (age >= 0) {
      const u = clamp(age / 0.29, 0, 1),
        pop = 0.08 + 0.92 * moEase(u) + 0.14 * Math.sin(Math.PI * u);
      g.translate(0, -r * 0.36 * (1 - u));
      g.scale(pop, pop);
      g.beginPath();
      g.arc(0, 0, r, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = b.bg;
      g.beginPath();
      g.arc(0, 0, r * 0.91, 0, Math.PI * 2);
      g.fill();
      g.save();
      g.clip();
      centerImage(g, frameAt(c.media, age), 0, 0, 2 * r);
      g.restore();
      if (c.text) {
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.font = "bold " + Math.round(0.49 * r) + "px Man";
        const width = Math.min(3.1 * r, g.measureText(c.text).width) + 0.55 * r;
        g.fillStyle = b.bg;
        g.beginPath();
        g.roundRect(-width / 2, 1.14 * r, width, 0.81 * r, 0.22 * r);
        g.fill();
        g.fillStyle = m.fg;
        g.fillText(c.text, 0, 1.54 * r, width - 0.38 * r);
      }
    }
    g.restore();
  }
  g.restore();
}
function renderDust(g, w, h, p, t) {
  const rnd = (i) => {
      const x = Math.sin(38.91 * i + 177) * 44587;
      return x - Math.floor(x);
    },
    unit = Math.min(w, h) / 100;
  for (let i = 0; i < p.count; i++) {
    const u = i / Math.max(1, p.count - 1),
      age = t - p.delay - u * p.flow,
      life = p.life * (0.55 + 0.45 * rnd(7 * i));
    if (age < 0 || age >= life) continue;
    const at = p.path[Math.round(u * (p.path.length - 1))] || [p.x, p.y];
    const a =
      ((p.direction + (rnd(i * 7 + 1) - 0.5) * p.spread) * Math.PI) / 180;
    const dist = (0.3 + 0.7 * rnd(i * 7 + 2)) * p.speed * age * unit;
    const s =
      p.size *
      unit *
      0.12 *
      (0.42 + 0.58 * rnd(i * 7 + 3)) *
      (1 - (age / life) * 0.6);
    g.save();
    g.globalAlpha *= Math.min(1, 4 * (1 - age / life));
    g.translate(
      (w * at[0]) / 100 + dist * Math.cos(a),
      (h * at[1]) / 100 +
        dist * Math.sin(a) +
        (unit * p.gravity * age * age) / 2,
    );
    g.rotate(p.shape === 3 ? a : age * (rnd(i * 7 + 4) - 0.5) * 7);
    g.fillStyle = i % 6 ? p.ink : "#ffffff";
    if (p.shape === 1) {
      g.beginPath();
      g.arc(0, 0, s * 0.55, 0, Math.PI * 2);
      g.fill();
    } else if (p.shape === 2) {
      g.beginPath();
      for (let j = 0; j < 8; j++) {
        const v = (j * Math.PI) / 4,
          r = j % 2 ? s * 0.28 : s;
        g.lineTo(r * Math.cos(v), r * Math.sin(v));
      }
      g.fill();
    } else if (p.shape === 3) g.fillRect(-s * 2, -s * 0.18, s * 3, s * 0.36);
    else g.fillRect(-s / 2, -s / 2, s, s);
    g.restore();
  }
}
function effectEvents(m) {
  return [
    ...hudSounds(m),
    [0, m.cueSound],
    [0, m.actor?.voice],
    ...(m.track?.nodes || []).map((c) => [cueStart(m, c), c.sound]),
  ].filter(([, id]) => id);
}
async function eventAudio(ctx, m, cache = new Map()) {
  return Promise.all(
    effectEvents(m).map(async ([delay, id]) => {
      if (id === m.actor?.voice) {
        if (!cache.has(id)) cache.set(id, await castAudio(ctx, id));
        return {
          delay,
          buffer: cache.get(id),
          offset: m.actor.trim,
          volume: m.gain ?? 100,
        };
      }
      if (!cache.has(id)) {
        if (/^\d+$/.test(id)) cache.set(id, await sampleBuffer(ctx, +id));
        else {
          const file = fxImports.find(
            (x) => x.key === id && x.type === "sounds",
          );
          if (!file) throw Error("Звук недоступен");
          const r = file.file || (await fetch(file.url));
          if (r.ok === false) throw Error("Не найден " + file.name);
          cache.set(id, await ctx.decodeAudioData(await r.arrayBuffer()));
        }
      }
      return { delay, buffer: cache.get(id), volume: m.gain ?? 75 };
    }),
  );
}
function expandAudio(list) {
  return list.flatMap((f) =>
    f.hits
      ? f.hits
          .filter((c) => c.delay < f.duration)
          .map((c) => ({
            ...c,
            at: f.at + c.delay,
            duration: f.duration - c.delay,
            muted: f.muted,
          }))
      : [f],
  );
}
let audition,
  auditionNodes = [],
  auditionId = 0;
function stopAudition() {
  auditionId++;
  for (const n of auditionNodes) n.stop();
  auditionNodes = [];
}
async function listenScene() {
  stopAudition();
  const id = auditionId;
  audition ??= new AudioContext();
  await audition.resume();
  const hits = await eventAudio(audition, mo);
  if (id !== auditionId || !["motion", "goals"].includes(page)) return;
  moRestart();
  auditionNodes = soundFX(
    audition,
    [{ hits, at: 0, duration: sceneLength(mo) }],
    0,
    audition.destination,
  );
}
