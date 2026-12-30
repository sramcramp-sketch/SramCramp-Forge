"use strict";
// A performance is a motion design. The same sampled state drives the WebGL
// preview, timeline compositing and frame-by-frame transparent export.
const castMoods = [
  "Объясняю",
  "Возмущаюсь",
  "В шоке",
  "Показываю",
  "По секрету",
  "Смеюсь",
  "Фейспалм",
  "Праздную",
];
const castPoses = [
  "Стою",
  "Сижу",
  "Полулёжа",
  "Левый бок",
  "Правый бок",
  "В воздухе",
  "По пояс",
  "На спине",
  "На корточках",
  "Расслабленно",
];
const castSets = [
  "Прозрачно",
  "Полночь",
  "Закат",
  "Камень",
  "Трава",
  "Доски",
  "Студия",
  "Фон Forge",
  "Свой фон",
];
const castTones = [
  "#a497ff",
  "#ff746c",
  "#ffbe65",
  "#5adeff",
  "#e58bff",
  "#64e4be",
  "#91a3c6",
  "#f882c2",
];
const castRecipes = [
  ["Объяснение", 0, 6, 1, 0],
  ["Разнос", 1, 0, 6, 0],
  ["На расслабоне", 4, 3, 2, 0],
  ["Сверху", 0, 7, 4, 90],
  ["Наковальня", 2, 7, 3, 90],
  ["У доски", 3, 0, 6, 0],
  ["Сел и задумался", 6, 1, 5, 16],
  ["Победа", 7, 5, 2, 0],
];
let castPanel = 0,
  castOnce = false,
  castAttach = 0,
  castUndo = [],
  castRedo = [];
const castPose = () => ({
  posture: 6,
  mood: 0,
  camera: 0,
  manual: 0,
  arms: [45, -25, 45, 25],
});
function castDesign() {
  return {
    ...moDefaults,
    obj: "skin",
    title: "",
    duration: 5,
    entry: 9,
    exitMode: 0,
    spin: 4,
    pose: 0,
    freeze: 0,
    tilt: 0,
    yaw: 0,
    ox: 50,
    oy: 52,
    size: 92,
    ratio: 0,
    rig: newRig(),
    gain: 100,
    actor: {
      ...castPose(),
      face: false,
      force: 95,
      mouthY: 1.55,
      look: 0,
      voice: "",
      label: "",
      levels: [],
      marks: [],
      set: 1,
      back: "",
      prop: "",
      hit: 64,
      fall: 0.65,
      propSize: 32,
      impact: 75,
      aimX: 0,
      aimY: -21,
      caption: "",
      blend: 0.38,
      trim: 0,
    },
  };
}
function validActor(m) {
  const a = m.actor;
  if (a == null) return true;
  const n = (v, l, h) => Number.isFinite(v) && v >= l && v <= h;
  const pose = (p) =>
    p &&
    Number.isInteger(p.posture) &&
    !!castPoses[p.posture] &&
    Number.isInteger(p.mood) &&
    !!castMoods[p.mood] &&
    n(p.camera, -30, 105) &&
    n(p.manual, 0, 100) &&
    Array.isArray(p.arms) &&
    p.arms.length === 4 &&
    p.arms.every((x) => n(x, -180, 180));
  return (
    humanoid(m.obj) &&
    m.rig &&
    pose(a) &&
    typeof a.face === "boolean" &&
    n(a.force, 0, 160) &&
    n(a.mouthY, 0, 5) &&
    n(a.look, -90, 90) &&
    typeof a.voice === "string" &&
    (!a.voice || /^(mic|snd)_[a-f0-9-]{36}$/.test(a.voice)) &&
    typeof a.label === "string" &&
    Array.isArray(a.levels) &&
    a.levels.length <= 3601 &&
    a.levels.every((v) => n(v, 0, 100)) &&
    n(a.trim, 0, 7200) &&
    Array.isArray(a.marks) &&
    a.marks.length <= 60 &&
    a.marks.every(
      (k, i) => pose(k) && n(k.at, 0, 1) && (!i || k.at > a.marks[i - 1].at),
    ) &&
    Number.isInteger(a.set) &&
    !!castSets[a.set] &&
    validMediaKey(a.back) &&
    validMediaKey(a.prop) &&
    n(a.hit, 0, 100) &&
    n(a.fall, 0.1, 3) &&
    n(a.propSize, 5, 100) &&
    n(a.impact, 0, 100) &&
    n(a.aimX, -60, 60) &&
    n(a.aimY, -60, 60) &&
    typeof a.caption === "string" &&
    a.caption.length <= 200 &&
    n(a.blend, 0, 2)
  );
}
const castFields = (p) => ({
  posture: p.posture,
  mood: p.mood,
  manual: p.manual,
  arms: p.arms.slice(),
  camera: p.camera,
});
function castKey(m, t) {
  const a = m.actor;
  return a.marks.findLastIndex((k) => k.at * m.duration <= t + 0.0001);
}
function castFrame(m, t) {
  const a = m.actor,
    i = castKey(m, t),
    prev = a.marks[i] || a,
    p = a.marks[i + 1] || prev;
  const span = (p.at - (prev.at || 0)) * m.duration;
  const u =
    p === prev
      ? 1
      : !a.blend
        ? 0
        : clamp(
            1 + (t - p.at * m.duration) / Math.min(a.blend, span * 0.85),
            0,
            1,
          );
  const mix = u * u * (3 - 2 * u),
    rad = Math.PI / 180;
  const coords = (k) => ({
    ...castFields(k),
    manual: k.manual / 100,
    arms: k.arms.map((v) => v * rad),
  });
  const sample = (j) => (a.levels[j] || 0) / 100;
  const index = t * 40,
    j = Math.floor(index),
    delta = index - j;
  const liveMic = rec?.actor === m && page === "actor";
  let energy = liveMic
    ? clamp(((rec.meter.values.at(-1) || 0) - 1) / 22, 0, 1)
    : a.voice
      ? sample(j) * (1 - delta) + sample(j + 1) * delta
      : Math.max(0, Math.sin(t * 4.4) + 0.48) *
        (0.56 + 0.36 * Math.sin(21 * t));
  const beat =
    !liveMic && a.voice
      ? (sample(j - 3) +
          sample(j - 2) +
          sample(j - 1) +
          energy +
          sample(j + 1) +
          sample(j + 2)) /
        6
      : energy;
  const age = t - a.hit * m.duration * 0.01;
  return {
    ...coords(p),
    from: coords(prev),
    mix,
    energy,
    beat,
    look: a.look * rad,
    force: a.force / 100,
    face: a.face,expression:a.expression,
    mouthY: a.mouthY,
    camera: rad * (prev.camera * (1 - mix) + p.camera * mix),
    age,
    bump: a.prop && age > 0 ? Math.exp(-age * 10) * a.impact * 0.01 : 0,
  };
}
function actorSet(g, w, h, m, t) {
  const a = m.actor;
  if (!a.set) return;
  if (a.set === 7) return drawPlate(g, w, h, { ...m, openTime: 0 }, t);
  if (a.set === 8) {
    const img = a.back && frameAt(a.back, t);
    if (!img) return;
    const iw = img.displayWidth || img.width,
      ih = img.displayHeight || img.height,
      k = Math.max(w / iw, h / ih);
    g.drawImage(img, (w - iw * k) / 2, (h - ih * k) / 2, iw * k, ih * k);
    return;
  }
  g.save();
  const rand = (i) => Math.abs(Math.sin(i * 42.987) * 914.72) % 1;
  const sky = g.createLinearGradient(0, 0, 0, h);
  const sunset = a.set === 2;
  if (a.set <= 2) {
    sky.addColorStop(0, sunset ? "#341a50" : "#130f30");
    sky.addColorStop(0.68, sunset ? "#ff716c" : "#603080");
    sky.addColorStop(1, sunset ? "#ffce87" : "#df428f");
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    for (let i = 1; i <= 88; i++) {
      g.fillStyle =
        "rgba(255,235,255," + (0.48 + 0.28 * Math.sin(t * 1.6 + i)) + ")";
      g.fillRect(rand(i) * w, rand(i + 98) * h * 0.67, h * 0.004, h * 0.004);
    }
    const r = h * 0.19,
      x = w * 0.76,
      y = h * (sunset ? 0.52 : 0.32);
    g.fillStyle = sunset ? "#ffe09f" : "#ffa8d6";
    g.shadowBlur = r * 0.64;
    g.shadowColor = "#ff5899";
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
    g.shadowBlur = 0;
    for (let i = 0; i < 5; i++) {
      g.fillStyle = sunset ? "#fd8c70" : "#aa508e";
      g.fillRect(
        x - r * 0.98,
        y + r * (i * 0.15 + 0.21),
        r * 1.96,
        h * (0.003 + 0.002 * i),
      );
    }
    for (let z = 0; z < 3; z++) {
      const step = w / (18 - z * 3);
      for (let i = -1; i < 23; i++) {
        const bx = step * i + Math.sin(t * 0.2) * (z + 1) * w * 0.009,
          by = h * (0.49 + 0.15 * z + 0.23 * rand(i + 33 * z));
        g.fillStyle = (
          sunset
            ? ["#8b3f5b", "#542947", "#291936"]
            : ["#452361", "#281946", "#160f2d"]
        )[z];
        g.fillRect(bx, by, step + 1, h);
        g.fillRect(bx + step * 0.17, by - h * 0.027, step * 0.42, h * 0.03);
        g.fillRect(bx + step * 0.32, by - h * 0.065, w * 0.002, h * 0.065);
        for (let k = 0; k < 8; k++)
          if (rand(133 * i + k + z) > 0.44) {
            g.fillStyle = k % 3 ? "#ff86ab85" : "#ab9dff75";
            g.fillRect(
              bx + step * (0.12 + (k % 2) * 0.34),
              by + h * (0.029 + Math.floor(k / 2) * 0.055),
              step * 0.17,
              h * 0.015,
            );
          }
      }
    }
  } else {
    const c = [
      null,
      null,
      null,
      ["#3b3d58", "#565c7a", "#26293a"],
      ["#337351", "#498f59", "#255b46"],
      ["#834c43", "#ad7053", "#572e2d"],
      ["#261735", "#432856", "#140b24"],
    ][a.set];
    g.fillStyle = c[2];
    g.fillRect(0, 0, w, h);
    const tile = h / 6,
      tw = a.set === 5 ? tile * 2.7 : tile;
    for (let y = -1; y < 7; y++)
      for (let x = -1; x < w / tw + 1; x++) {
        const bx = x * tw + (y % 2 && a.set === 5 ? tw / 2 : 0),
          by = y * tile;
        g.fillStyle = c[0];
        g.fillRect(bx, by, tw - 2, tile - 2);
        g.fillStyle = c[1];
        if (a.set === 6) continue;
        for (let j = 0; j < 14; j++) {
          const k = x * 31 + y * 47 + j;
          g.fillRect(
            bx + (Math.floor(rand(k) * 12) * tw) / 16,
            by + (Math.floor(rand(k + 7) * 14) * tile) / 16,
            tw * (a.set === 5 ? 0.23 : 0.1),
            tile * 0.057,
          );
        }
      }
    if (a.set === 6) {
      g.fillStyle = "#ce64ff";
      g.shadowColor = "#cc38ff";
      g.shadowBlur = h * 0.064;
      for (const v of [0.12, 0.87])
        g.fillRect(w * v, h * 0.16, w * 0.009, h * 0.61);
    }
  }
  const shade = g.createRadialGradient(
    w / 2,
    h / 2,
    0,
    w / 2,
    h / 2,
    0.61 * Math.hypot(w, h),
  );
  shade.addColorStop(0, "#09031b00");
  shade.addColorStop(1, "#08031ab9");
  g.fillStyle = shade;
  g.fillRect(0, 0, w, h);
  g.restore();
}
function actorOverlay(g, w, h, m, t, state) {
  const a = m.actor;
  if (a.prop && state.age >= -a.fall) {
    const d = state.age,
      up = state.camera > 1.05,
      fall = clamp(1 + d / a.fall, 0, 1);
    const scale = Math.min(w / 1.26, h),
      ox = (w * (m.ox + a.aimX)) / 100,
      oy = (h * (m.oy + a.aimY)) / 100;
    const bounce = d < 0 ? 0 : Math.abs(Math.sin(d * 12)) * Math.exp(-d * 6);
    const size =
      scale *
      a.propSize *
      0.01 *
      (up ? 1 + (1 - fall * fall) * 2.65 + bounce : 1);
    const y =
      oy - (up ? 0 : (1 - fall * fall) * (oy + size) + bounce * h * 0.23);
    const img = ForgeObjects.render(
      a.prop,
      t,
      0.35 + 0.1 * Math.sin(t * 2),
      up ? 0.82 : 0.24,
      d < 0 ? 0.58 * (1 - fall) : 0.18 * bounce,
      0,
      384,
    );
    g.save();
    if (up) g.globalAlpha *= Math.min(1, fall * 4);
    if (img) g.drawImage(img, ox - size * 0.5, y - size * 0.5, size, size);
    if (d >= 0 && d < 0.45 && a.impact) {
      const u = d / 0.45;
      g.globalAlpha *= 1 - u;
      for (let j = 0; j < 12; j++) {
        g.save();
        g.translate(ox, oy);
        g.rotate((j * Math.PI) / 6 + u * 0.36);
        g.fillStyle = j % 2 ? "#ffce57" : "#fff7ed";
        g.fillRect(
          size * (0.26 + u * 0.57),
          -size * 0.017,
          size * (0.21 - u * 0.11),
          size * 0.034,
        );
        g.restore();
      }
    }
    g.restore();
  }
  if (a.caption) {
    g.save();
    g.textAlign = "center";
    g.textBaseline = "middle";
    const f = Math.min(w * 0.05, h * 0.069);
    g.font = "700 " + f + "px Man";
    const words = a.caption.trim().split(/\s+/),
      chunks = [];
    for (let i = 0; i < words.length; i += 5)
      chunks.push(words.slice(i, i + 5).join(" "));
    const line =
      chunks[
        Math.min(
          chunks.length - 1,
          Math.floor((t / m.duration) * chunks.length),
        )
      ];
    const tw = Math.min(g.measureText(line).width, w * 0.82);
    g.fillStyle = "#100b1ded";
    g.beginPath();
    g.roundRect(
      w / 2 - tw / 2 - f * 0.52,
      h * 0.87 - f * 0.74,
      tw + f * 1.04,
      f * 1.48,
      f * 0.3,
    );
    g.fill();
    g.fillStyle = "#fff";
    g.fillText(line, w / 2, h * 0.87, w * 0.82);
    g.restore();
  }
}

async function castAudio(ctx, id) {
  const key = id.slice(4);
  const source = id.startsWith("mic_")
    ? takeURL({ id: key })
    : fxURL({ type: "sounds", key });
  const response = await fetch(source);
  if (!response.ok)
    throw Error("Файл реплики недоступен. Выбери другой дубль.");
  return ctx.decodeAudioData(await response.arrayBuffer());
}
async function castVoice(id, label, trim = 0, file = null) {
  const scene = mo,
    token = ++castAttach;
  if (!id) {
    castCheckpoint();
    Object.assign(mo.actor, { voice: "", label: "", levels: [], trim: 0 });
    return moUpdate();
  }
  stopAudition();
  if (file?.size > 15 * 1048576) throw Error("Аудиофайл до 15 МБ");
  const ctx = new OfflineAudioContext(1, 1, 48000);
  const buf = file
    ? await ctx.decodeAudioData(await file.arrayBuffer())
    : await castAudio(ctx, id);
  if (trim >= buf.duration - 0.19)
    throw Error("После обрезки осталось меньше 0,2 с");
  const duration = Math.min(90, buf.duration - trim),
    step = 1200;
  const levels = [],
    ch = Array.from({ length: buf.numberOfChannels }, (_, j) =>
      buf.getChannelData(j),
    );
  for (let k = 0; k < Math.ceil(duration * 40); k++) {
    const start = Math.floor(trim * buf.sampleRate) + k * step,
      stop = Math.min(buf.length, start + step);
    let sum = 0;
    for (const s of ch) for (let j = start; j < stop; j++) sum += s[j] * s[j];
    levels.push(Math.sqrt(sum / Math.max(1, (stop - start) * ch.length)));
  }
  const sorted = levels.slice().sort((x, y) => x - y),
    hi = Math.max(0.018, sorted[Math.floor(levels.length * 0.96)]);
  const gate = Math.max(
    0.002,
    Math.min(0.2 * hi, sorted[Math.floor(levels.length * 0.1)] * 1.5),
  );
  if (file) {
    const info = { key: id.slice(4), type: "sounds", name: file.name };
    if (!(await fetch(fxURL(info), { method: "POST", body: file })).ok)
      throw Error("Не удалось сохранить аудио");
    (db.fxFiles ??= []).push(info);
    fxImports.push({ ...info, url: fxURL(info), file });
    save(true);
  }
  if (token !== castAttach || mo !== scene || page !== "actor") return;
  castCheckpoint();
  Object.assign(mo.actor, {
    voice: id,
    label,
    trim,
    levels: levels.map((v) =>
      Math.round(100 * Math.sqrt(clamp((v - gate) / (hi - gate), 0, 1))),
    ),
  });
  mo.duration = Math.max(0.2, Math.min(90, Math.ceil(duration * 1000) / 1000));
  moTime = 0;
  moPlaying = false;
  moUpdate(false);
  toast(
    buf.duration - trim > 90
      ? "Взяты первые 90 с. Старт можно изменить."
      : "Голос привязан к сцене",
  );
}
async function castPCM(m, frames, fps) {
  const rate = 48000,
    len = Math.round((rate * frames) / fps);
  const ctx = new OfflineAudioContext(2, len, rate);
  const hits = await eventAudio(ctx, m);
  soundFX(ctx, [{ at: 0, hits, duration: m.duration }], 0, ctx.destination);
  const rendered = await ctx.startRendering(),
    out = new Uint8Array(len * 4),
    v = new DataView(out.buffer);
  for (let c = 0; c < 2; c++) {
    const channel = rendered.getChannelData(c);
    for (let i = 0; i < len; i++)
      v.setInt16(
        i * 4 + c * 2,
        Math.round(clamp(channel[i], -1, 1) * 32767),
        true,
      );
  }
  return out;
}
async function castPlay(from = 0) {
  if (rec) return;
  stopAudition();
  const id = auditionId,
    scene = mo;
  if (mo.actor.voice) {
    audition ??= new AudioContext();
    await audition.resume();
    const hits = await eventAudio(audition, mo);
    if (id !== auditionId || mo !== scene || page !== "actor") return;
    auditionNodes = soundFX(
      audition,
      [{ hits, at: 0, duration: sceneLength(mo) }],
      from,
      audition.destination,
    );
  }
  moTime = from;
  moStart = performance.now() - 1000 * from;
  moPlaying = true;
  castOnce = true;
  html('[data-a="mo_play"]', I("pause"));
}
function castCheckpoint() {
  if (page !== "actor" || !mo.actor) return;
  castUndo.push(structuredClone(mo));
  if (castUndo.length > 35) castUndo.shift();
  castRedo = [];
}
function castInit(design, layer = null) {
  mo = structuredClone(design);
  moProject = "actor:" + current().id;
  moEditing = layer;
  moPane = 1;
  moTime = 0;
  moPlaying = !mo.actor.voice;
  castOnce = false;
  castPanel = 0;
  castUndo = [];
  castRedo = [];
}
function castMarkAt() {
  const i = castKey(mo, moTime);
  return mo.actor.marks[i] || mo.actor;
}
function castRecipe(i) {
  const [, mood, posture, set, camera] = castRecipes[i];
  Object.assign(mo.actor, castPose(), {
    mood,
    posture,
    set,
    camera,
    marks: [],
    prop: i === 4 ? "forge_anvil" : "",
    hit: 64,
    aimX: 0,
    aimY: -21,
    propSize: 32,
  });
  Object.assign(mo, {
    size: posture === 6 ? 92 : 88,
    oy: 52,
    ox: i === 5 ? 28 : 50,
    yaw: 0,
    tilt: 0,
    roll: 0,
    hand: "",
  });
  mo.rig = newRig();
  if (i === 4) {
    Object.assign(mo.actor, { posture: 0, camera: 0, mood: 0 });
    mo.actor.marks = [
      { ...castPose(), at: 0.12, posture: 7, camera: 90, mood: 2 },
      { ...castPose(), at: 0.64, posture: 7, camera: 90, mood: 6 },
    ];
  }
  moTime = 0;
  castPanel = 0;
}
function castWave() {
  const c = $("#castWave");
  if (!c) return;
  const a = mo.actor,
    g = c.getContext("2d"),
    len = sceneLength(mo);
  c.width = Math.max(300, c.clientWidth * 2);
  c.height = 90;
  const w = c.width;
  for (let i = 0; i < w; i += 8) {
    const index = Math.floor((i / w) * len * 40),
      span = Math.ceil((8 / w) * len * 40);
    const v = Math.max(0, ...a.levels.slice(index, index + span));
    g.fillStyle = a.voice ? "#b895ed" : "#655977";
    g.fillRect(i, 45 - 2 - v * 0.37, 5, 4 + v * 0.74);
  }
  for (const k of a.marks) {
    g.fillStyle = castTones[k.mood];
    g.fillRect((w * k.at * mo.duration) / len, 0, 4, 90);
  }
  if (a.prop) {
    g.fillStyle = "#ffbf6c";
    g.fillRect((w * a.hit * 0.01 * mo.duration) / len, 0, 4, 90);
  }
}

function castPage(p) {
  if (moProject !== "actor:" + p.id || !mo.actor)
    castInit(
      p.actorDraft?.actor && validMotion(p.actorDraft)
        ? p.actorDraft
        : castDesign(),
    );
  const a = mo.actor,
    edit = p.fx?.includes(moEditing);
  return `<div class="castBar between"><div class="tools">${B("cast_presets", "Сцены", "spark", "mini on")}${B("cast_saved", "Мои сцены", "folder", "mini ghost")}${Q("cast_undo", "undo", "Отмена · Ctrl Z")}${Q("cast_redo", "redo", "Повтор · Ctrl Y")}</div>
 <div class="tools">${B("mo_save", "Сохранить", "save", "mini")}${B("mo_export", "Скачать", "dl", "mini")}${B("mo_apply", edit ? "Обновить слой" : "В монтаж · " + clock(playHead), "plus", "primary mini")}</div></div>
 <section class="castGrid"><div class="castStage"><div class="castMonitor">
 <div class="between"><div class="tools">${performerSelect(mo,'id="castWho"')}${B("mo_upload", db.ownSkin ? "Мой скин" : "Загрузить скин", "people", "mini ghost")}${B("cast_face", a.face ? "С мимикой" : "Без рта", "", "mini " + (!a.face ? "on" : ""))}</div><div class="tools">${["16:9", "1:1", "9:16"].map((n, i) => B("cast_ratio:" + i, n, "", "mini " + (mo.ratio === i ? "on" : "ghost"))).join("")}</div></div>
 <div class="castView"><canvas id="moCanvas"></canvas><div id="moStatus"></div></div>
 <div class="between"><div class="tools">${Q("mo_again", "loop", "С начала со звуком")}${Q("mo_play", moPlaying ? "pause" : "play", "Пуск или пауза")}<small id="moClock"></small></div>
 <div class="tools">${B("cast_mark", "Поза в моменте", "plus", "mini")}${Q("cast_del", "trash", "Удалить выбранную смену позы")}</div></div>
 <div class="castTrack"><canvas id="castWave"></canvas><i id="castHead"></i><input id="moScrub" aria-label="Время сцены" type="range" min="0" max="${sceneLength(mo)}" step=".001" value="${moTime}"></div>
 <div class="castMarks">${B("cast_jump:-1", "0,00 · " + castMoods[a.mood], "", "mini ghost")}${a.marks.map((k, i) => B("cast_jump:" + i, (k.at * mo.duration).toFixed(2) + " · " + castMoods[k.mood], "", "mini ghost")).join("")}</div></div>
 <section class="castAudio"><div class="between"><div><div class="label">Мой голос</div><b>${rec ? "Записываю…" : esc(a.label || "Добавь реплику")}</b></div>
 <div class="tools">${B("take", rec ? "Остановить" : "Записать", rec ? "pause" : "mic", "mini " + (rec ? "primary" : "on"))}${rec ? "" : B("cast_audio", "Дубли", "folder", "mini") + Q("cast_file", "plus", "Аудиофайл с компьютера")}</div></div>
 ${rec ? ' <canvas id="wave"></canvas><div class="between"><small id="level"></small><b id="recClock">00:00</b></div>' : `<input maxlength="200" data-cast="caption" value="${esc(a.caption)}" placeholder="Титры по желанию · введи текст реплики" aria-label="Титры">`}</section></div>
 <aside class="castControls"><div class="castTabs">${["Подача", "Руки", "Камера", "Фон", "Предметы", "Звук"].map((n, i) => B("cast_panel:" + i, n, "", "mini " + (castPanel === i ? "on" : "ghost"))).join("")}</div>
 <div class="moControls stack" id="castPanel">${castInspector()}</div></aside></section>
 <input hidden type="file" id="castFile" accept="audio/*"><input hidden type="file" id="moSkinFile" accept="image/png,image/webp"><input hidden type="file" id="moHandFile" accept=".glb,image/png,image/jpeg,image/webp">`;
}
function castInspector() {
  const a = mo.actor,
    p = castMarkAt(),
    key = castKey(mo, moTime);
  const range = (k, title, min, max, step = 1, val = a[k]) =>
    `<label class="mRange">${title}<output>${val}</output><input type="range" min="${min}" max="${max}" step="${step}" value="${val}" data-cast="${k}" data-key="${key}"></label>`;
  const title = `<div class="between"><b>${key < 0 ? "Начальная поза" : "Поза " + (key + 1) + " · " + (p.at * mo.duration).toFixed(2) + " с"}</b>${B("cast_mark", "Ключ", "plus", "mini ghost")}</div>`;
  const select = (k, label, v, options) =>
    `<label>${label}<select data-cast="${k}">${options.map(([id, n]) => `<option value="${esc(String(id))}" ${v === id ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label>`;
  const tiles = (k, rows, active) =>
    `<div class="castTiles">${rows.map((n, j) => B("cast_" + k + ":" + j, (k === "mood" ? `<i style="background:${castTones[j]}"></i>` : "") + n, "", "mini " + (j === active ? "on" : ""))).join("")}</div>`;
  const propOptions = castPanel===4 ? [
    ["", "Без предмета"],
    ["forge_anvil", "Наковальня"],
    ...vaultKeys("all").map((k) => [k, moRow(k)[0]]),
  ]:[];
  if (castPanel === 0)
    return (
      title + facePanel17(mo)+ villagePanel(mo,true) + select("performance","Действие",mo.performance||0,[[0,"Мимика и жесты"],...moPoses.map((n,i)=>[i+1,n])]).replace("data-cast","data-resident") +
      (key >= 0
        ? range(
            "when",
            "Момент позы, с",
            0.01,
            mo.duration,
            0.01,
            +(p.at * mo.duration).toFixed(2),
          )
        : "") +
      (a.voice ? B("cast_auto", "Жесты по голосу", "wave", "mini on") : "") +
      `<div class="label">Эмоция</div>` +
      tiles("mood", castMoods, p.mood) +
      `<div class="label">Положение тела</div>` +
      tiles("posture", castPoses, p.posture) +
      range("force", "Выразительность, %", 0, 160) +
      range("blend", "Смена позы, с", 0, 2, 0.05) +
      moRange("speed", "Темп жестов", 0.2, 3, 0.1, "×") +
      range("look", "Направление взгляда, °", -90, 90) +
      (a.face ? range("mouthY", "Высота рта", 0, 5, 0.05) : "")
    );
  if (castPanel === 1)
    return (
      title +
      `<div class="label">Свои жесты</div><small>Смешивай автоматические движения с ручной позой. Поставь следующий ключ, чтобы провести рукой по дуге.</small>` +
      range("manual", "Доля ручной позы, %", 0, 100, 1, p.manual) +
      `<div class="castTiles">${["Объяснить", "Развести", "Руки вверх", "На себя", "Вправо", "Сбросить"].map((n, i) => B("cast_gesture:" + i, n, "", "mini")).join("")}</div>` +
      ["Правая · вперёд", "Правая · вбок", "Левая · вперёд", "Левая · вбок"]
        .map((n, i) => range("arm" + i, n, -180, 180, 1, p.arms[i]))
        .join("") +
      gripMenu() +
      B("dyn_equip", "Свой предмет в руку", "plus", "mini")
    );
  if (castPanel === 2)
    return (
      title +
      `<div class="castTiles">${B("cast_cam:0", "Спереди", "", "mini")}${B("cast_cam:90", "Сверху", "", "mini")}${B("cast_cam:35", "Под углом", "", "mini")}${B("cast_center", "По центру", "", "mini")}</div>` +
      range("camera", "Угол камеры, °", -30, 105, 1, p.camera) +
      moRange("size", "Размер", 12, 240, 1, "%") +
      moRange("ox", "По горизонтали", 0, 100) +
      moRange("oy", "По вертикали", 0, 100) +
      moRange("yaw", "Разворот", -180, 180) +
      moRange("roll", "Крен", -180, 180) +
      B("dyn_record", "Записать поворот", "target", "mini") +
      `<small>Тяни мышью по холсту. Shift + движение меняет ракурс без записи.</small>` +
      (mo.rig.take.length
        ? B("cast_resetTurn", "Очистить поворот", "", "mini")
        : "")
    );
  if (castPanel === 3)
    return (
      `<b>Окружение</b>` +
      tiles("set", castSets, a.set) +
      (a.set === 7 ? moSelect("sky", "Коллекция", sceneSkies) : "") +
      select("back", "Фото или анимация", a.back, [
        ["", "Выбрать"],
        ...stillKeys(),
        ...fxKeys("gifs"),
      ]) +
      cxFile("actor.back") +
      `<small>Режим «Прозрачно» сохраняет альфа-канал в MOV, PNG и ZIP.</small>`
    );
  if (castPanel === 4)
    return (
      `<b>Падение предмета</b>` +
      itemFilter("prop")+select("prop", "Что падает", a.prop, propOptions) +
      B("cast_anvil", "Сцена с наковальней", "spark", "mini on") +
      (a.prop
        ? B("cast_hit", "Удар в текущем кадре", "target", "mini") +
          range("hit", "Момент, %", 0, 100, 0.1) +
          range("fall", "Время падения, с", 0.1, 3, 0.05) +
          range("propSize", "Размер, %", 5, 100) +
          range("aimX", "Цель X", -60, 60) +
          range("aimY", "Цель Y", -60, 60) +
          range("impact", "Сила реакции", 0, 100)
        : "") +
      gripMenu() +
      B("dyn_equip", "Загрузить в руку", "plus", "mini")
    );
  return (
    `<b>Реплика</b>` +
    B("cast_audio", "Из озвучки", "mic", "mini") +
    B("cast_file", "Импортировать файл", "folder", "mini") +
    (a.voice
      ? `<small>${esc(a.label)}</small><div class="mPair"><label>Старт в файле, с<input type="number" step=".05" id="castTrim" min="0" max="7200" value="${a.trim}"></label>${B("cast_trim", "Применить", "", "mini")}</div>` +
        moRange("gain", "Громкость", 0, 150, 1, "%") +
        B("cast_detach", "Убрать из сцены", "x", "mini")
      : "") +
    timingControls() +
    `<small>До 90 секунд на сцену. В конце можно оставить стоп-кадр. Твой голос сохраняется в MOV и при экспорте таймлайна.</small>`
  );
}
function castRefreshPanel() {
  const el = $("#castPanel");
  if (!el) return;
  const pos = el.scrollTop;
  el.innerHTML = castInspector();
  el.scrollTop = pos;
  castWave();
}
function castTick() {
  const el = $("#castHead");
  if (el) el.style.left = clamp((100 * moTime) / sceneLength(mo), 0, 100) + "%";
  const j = castKey(mo, moTime);
  const track = $("#castPanel");
  if (track.dataset.mark !== String(j)) {
    track.dataset.mark = String(j);
    if (moPlaying && castPanel < 3 && !track.contains(document.activeElement))
      castRefreshPanel();
  }
  for (const b of $$(".castMarks button"))
    b.classList.toggle("on", b.dataset.a === "cast_jump:" + j);
}
function castBind() {
  $("#castPanel").addEventListener("change",e=>{
    const k=e.target.dataset.resident;
    if(!k)return;
    castCheckpoint();mo[k]=k==="performance"?+e.target.value:e.target.value;moUpdate(false)
  });
  $("#castWho").onchange=e=>{castCheckpoint();mo.obj=e.target.value;moUpdate(false)};
  moBindInputs();
  $("#moSkinFile").onchange = (e) =>
    moImport(e.target.files[0], true).catch((err) => toast(err.message));
  $("#moHandFile").onchange = (e) =>
    moImport(e.target.files[0], false, false, true).catch((err) =>
      toast(err.message),
    );
  $("#castFile").onchange = (e) => {
    const f = e.target.files[0];
    if (f)
      castVoice("snd_" + uid(), f.name, 0, f).catch((err) =>
        toast(err.message),
      );
  };
  castWave();
  $(".castControls").addEventListener("pointerdown", (e) => {
    if (e.target.matches("input,select")) {
      if (moPlaying && castPanel < 3) pausePose(moTime);
      castCheckpoint();
    }
  });
  const input = (e) => {
    const el = e.target,
      k = el.dataset.cast;
    if (!k || rec) return;
    const a = mo.actor,
      p = castMarkAt();
    if (k === "when") {
      const i = +el.dataset.key;
      if (!Number.isInteger(i) || !a.marks[i]) return;
      const lower = (a.marks[i - 1]?.at || 0) * mo.duration + 0.005,
        upper = (a.marks[i + 1]?.at || 1) * mo.duration - 0.005;
      const t = clamp(+el.value, lower, upper);
      a.marks[i].at = t / mo.duration;
      el.previousElementSibling.textContent = t.toFixed(2);
      pausePose(t);
      castWave();
      fill(
        '[data-a="cast_jump:' + i + '"]',
        t.toFixed(2) + " · " + castMoods[a.marks[i].mood],
      );
      return moRemember();
    }
    if (k === "caption") a.caption = el.value;
    else if (k === "prop" || k === "back") {
      a[k] = el.value;
      if (k === "back") a.set = el.value ? 8 : 0;
      moUpdate(false);
      return;
    } else if (k === "manual" || k === "camera") p[k] = +el.value;
    else if (k.startsWith("arm")) {
      p.arms[+k[3]] = +el.value;
      if (!p.manual) {
        p.manual = 100;
        const slider = $('[data-cast="manual"]');
        slider.value = 100;
        slider.previousElementSibling.textContent = 100;
      }
    } else a[k] = +el.value;
    if (el.type === "range") el.previousElementSibling.textContent = el.value;
    if (k === "hit") castWave();
    moRemember();
  };
  $(".castGrid").addEventListener("input", input);
  if (rec) {
    $(".castControls").inert = true;
    $(".castMonitor").inert = true;
  }
}

async function castAction(k, x) {
  const p = current(),
    i = +x;
  if (k === "cast_take") {
    const t = p.takes.find((t) => t.id === x);
    if (!t) return;
    closePop();
    if (page !== "actor") nav("actor");
    return castVoice("mic_" + t.id, t.title + " · " + local(t.time));
  }
  if (k === "cast_audio") {
    return modal(
      "Выбрать реплику",
      `<div class="stack tight">${B("cast_file", "Загрузить с компьютера", "folder", "mini on")}${p.takes
        .slice()
        .reverse()
        .map((t) =>
          B(
            "cast_take:" + t.id,
            esc(t.title) +
              " · " +
              local(t.time) +
              " · " +
              t.sec.toFixed(1) +
              " с",
            "mic",
            "mini",
          ),
        )
        .join("")}${fxKeys("sounds")
        .map(([id, n]) => B("cast_sound:" + id, esc(n), "sound", "mini"))
        .join("")}</div>`,
    );
  }
  if (k === "cast_sound") {
    closePop();
    return castVoice("snd_" + x, fxImports.find((f) => f.key === x).name);
  }
  if (k === "cast_file") {
    closePop();
    $("#castFile").value = "";
    return $("#castFile").click();
  }
  if (k === "cast_saved")
    return modal(
      "Мои сцены с персонажем",
      (db.motionLibrary || [])
        .map((m, j) =>
          m.actor
            ? `<div class="between">${B("mo_load:" + j, esc(m.name), "play", "ghost")}${Q("mo_drop:" + j, "trash", "Удалить")}</div>`
            : "",
        )
        .join("") || empty("Нажми «Сохранить», чтобы добавить сцену."),
    );
  if (k === "cast_presets")
    return modal(
      "Готовые сцены",
      `<div class="castRecipes">${castRecipes.map(([n, m, s], j) => B("cast_recipe:" + j, `<b>${n}</b><small>${castPoses[s]} · ${castMoods[m]}</small>`, "", "castR" + j)).join("")}</div><small>Поменяются позы и фон. Голос и титры сохранятся.</small>`,
    );
  if (k === "cast_panel") {
    castPanel = i;
    castRefreshPanel();
    $$(".castTabs button").forEach((el, j) => {
      el.classList.toggle("on", j === i);
      el.classList.toggle("ghost", j !== i);
    });
    $("#castPanel").scrollTop = 0;
    return;
  }
  const a = mo.actor;
  if (k === "cast_detach") return castVoice("");
  if (k === "cast_trim")
    return castVoice(a.voice, a.label, clamp(+$("#castTrim").value, 0, 7200));
  if (k === "cast_jump") {
    pausePose(i < 0 ? 0 : mo.duration * a.marks[i].at);
    return castRefreshPanel();
  }
  if (k === "cast_undo" || k === "cast_redo") {
    const undo = k === "cast_undo",
      stack = undo ? castUndo : castRedo;
    if (!stack.length) return toast("История пуста");
    (undo ? castRedo : castUndo).push(structuredClone(mo));
    mo = stack.pop();
    pausePose(moTime);
    return moUpdate(false);
  }
  castCheckpoint();
  const target = castMarkAt(),
    pos = $("#castPanel").scrollTop;
  let restart = false;
  switch (k) {
    case "cast_auto": {
      // Place gestures at phrase starts and emphatic peaks, preserving the voice.
      const next = [],
        gap = Math.max(0.6, mo.duration / 14);
      let quiet = 0,
        last = -0.35;
      for (let j = 0; j < a.levels.length; j++) {
        const t = j / 40,
          v = a.levels[j];
        if (t >= mo.duration - 0.18 || next.length === 20) break;
        if (v < 14) {
          quiet++;
          continue;
        }
        const onset = quiet >= 6;
        quiet = 0;
        if (t - last < gap || t < 0.28 || (!onset && v < 85)) continue;
        const mood = onset ? 0 : v >= 97 ? 1 : next.length % 2 ? 3 : 2;
        next.push({ ...castFields(a), at: t / mo.duration, mood, manual: 0 });
        last = t;
      }
      if (!next.length)
        return toast("Нужно больше пауз или громких акцентов в реплике");
      a.marks = next;
      moTime = 0;
      moPlaying = false;
      toast("Жесты по громкости и паузам · " + next.length + " ключей");
      break;
    }
    case "cast_recipe":
    case "cast_anvil":
      closePop();
      castRecipe(k === "cast_anvil" ? 4 : i);
      restart = true;
      break;
    case "cast_face":
      a.face = !a.face;
      break;
    case "cast_mood":
      target.mood = i;
      target.manual = 0;
      break;
    case "cast_posture":
      if ([7, 9].includes(i)) target.camera = 90;
      else if (target.camera === 90) target.camera = 0;
      target.posture = i;
      break;
    case "cast_gesture":
      target.manual = i === 5 ? 0 : 100;
      target.arms = [
        [60, -64, 40, 52],
        [10, -85, 10, 85],
        [0, -143, 0, 143],
        [54, 25, 54, -25],
        [0, -20, 12, 95],
        [45, -25, 45, 25],
      ][i];
      break;
    case "cast_cam":
      target.camera = i;
      break;
    case "cast_center":
      Object.assign(mo, { ox: 50, oy: 52, roll: 0, tilt: 0, yaw: 0, size: 92 });
      break;
    case "cast_set":
      a.set = i;
      if (i === 7 && !mo.sky) mo.sky = 8;
      if (i === 8 && !a.back) return $('[data-upload="actor.back"]').click();
      break;
    case "cast_resetTurn":
      mo.rig.take = [];
      break;
    case "cast_ratio":
      mo.ratio = i;
      break;
    case "cast_hit":
      a.hit = +clamp((100 * moTime) / mo.duration, 0, 100).toFixed(1);
      break;
    case "cast_mark": {
      pausePose(moTime);
      if (a.marks.length >= 60) return toast("До 60 ключей в сцене");
      const at = moTime / mo.duration;
      if (
        at * mo.duration < 0.01 ||
        at * mo.duration > mo.duration - 0.01 ||
        a.marks.some((q) => Math.abs(q.at - at) * mo.duration < 0.035)
      )
        return toast("Выбери другое время внутри реплики");
      a.marks.push({ ...castFields(target), at });
      a.marks.sort((v, b) => v.at - b.at);
      break;
    }
    case "cast_del": {
      const idx = castKey(mo, moTime);
      if (idx < 0) return toast("Начальная поза остаётся");
      a.marks.splice(idx, 1);
      break;
    }
  }
  moUpdate(restart);
  if (!restart) $("#castPanel").scrollTop = pos;
}
document.addEventListener(
  "keydown",
  (e) => {
    if (
      page !== "actor" ||
      rec ||
      $("#pop").open ||
      e.target.matches("input,textarea,select") ||
      e.repeat
    )
      return;
    const key =
      e.code === "Space"
        ? "mo_play"
        : e.ctrlKey && e.code === "KeyZ"
          ? "cast_undo"
          : e.ctrlKey && e.code === "KeyY"
            ? "cast_redo"
            : e.code === "KeyK" && !e.ctrlKey
              ? "cast_mark"
              : "";
    if (key) {
      e.preventDefault();
      e.stopImmediatePropagation();
      runClick(key, e);
    }
  },
  true,
);
