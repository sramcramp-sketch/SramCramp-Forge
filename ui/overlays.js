"use strict";
// Time is always a scene-local number. No playback state or random seeds in the renderer.
const hudImages = new Map(),
  hudLoading = new Map(),
  hudSamples = new Map();
const hudNames = {
  bar: "Хотбар",
  clock: "Таймер",
  grid: "Сетка",
  mark: "Выделение",
};
const hudStyles = [
  ["Diamond", "#54b6ff", "#133050", "#b0fbff"],
  ["Emerald", "#2ee197", "#064440", "#b7ffca"],
  ["Gold", "#ffbb32", "#7f360e", "#fff1a7"],
  ["Redstone", "#ff4253", "#600e26", "#ffb5a0"],
  ["Nether", "#ff7519", "#621122", "#ffe988"],
  ["Ender", "#b480ff", "#3c195e", "#ffc8fb"],
  ["Ice", "#a8ecff", "#3762ac", "#ffffff"],
  ["Classic", "#f7f8fb", "#363a45", "#ffffff"],
  ["Minimal", "#ffffff", "#252834", "#ffffff"],
  ["Свой цвет", "#55acff", "#182844", "#d4fbff"],
];
function clockStyle(h, i) {
  const [, face, edge, rim] = hudStyles[i];
  Object.assign(h, {
    style: i,
    face,
    edge,
    rim,
    glow: i >= 7 ? 0 : 30,
    depth: i === 8 ? 0 : i === 7 ? 4 : 8,
    lines: i >= 7 ? 0 : 35,
  });
}
function hudSlot(key = "", start = 0, stop = 0) {
  return {
    key,
    start,
    stop,
    inFx: 1,
    outFx: 2,
    span: 0.36,
    qty: 1,
    wear: 100,
    ink: "#ffaa41",
    tint: false,
    sound: "",
    endSound: "",
    action: -1,
    handAt: start,
    handEnd: 0,
  };
}
function makeHUD(kind) {
  const h = { kind };
  const m = {
    ...moDefaults,
    gain: 80,
    hud: h,
    obj: "",
    title: "",
    duration: 6,
    ox: 50,
    oy: 50,
    size: 86,
    entry: 9,
    exitMode: 0,
    freeze: 0,
  };
  if (kind === "bar")
    Object.assign(h, {
      slots: Array.from({ length: 9 }, () => hudSlot()),
      events: [],
      active: 0,
      vertical: false,
      recolor: false,
      frame: "#acacac",
      back: "#18202d",
      fill: 76,
      focus: "#ffffff",
      step: 0.15,
      count: 44,
      radius: 100,
      gravity: 70,
      wind: 0,
      pixel: 100,
      lifetime: 0.8,
      shine: 0,
      dye: false,
      dust: "#48f5e1",
      swirl: 0,
      vanilla: true,
    });
  if (kind === "clock") {
    clockStyle(h, 0);
    Object.assign(h, {
      mode: 0,
      from: 10,
      to: 0,
      speed: 1,
      delay: 0,
      format: 0,
      alert: 0,
      alertColor: "#ff4242",
      fx: 1,
      burst: false,
      tick: "",
      done: "",
      stops: [],
    });
    Object.assign(m, { size: 41, oy: 25, duration: 11 });
  }
  if (kind === "grid")
    Object.assign(h, {
      color: "#1953a3",
      line: "#92d0ff",
      gap: 55,
      alpha: 38,
      thick: 1,
      drift: 0,
      fade: 12,
    });
  if (kind === "mark") {
    Object.assign(h, { shape: 0, color: "#ffcb45", width: 6 });
    m.size = 28;
  }
  return m;
}
function hudEvents(h) {
  return [...h.slots, ...h.events].filter((s) => s.key);
}
async function hudImage(key) {
  if (hudLoading.has(key)) return hudLoading.get(key);
  const promise = (async () => {
    const img = new Image(),
      a = mcInfo(key);
    let url = key === gameHUD ? gameHUD : a?.sprite?.[0] || a?.src;
    if (!url) url = mcPreview.get(key) || (await newPreview(key, 256));
    img.src = url;
    await img.decode();
    let picture = img;
    if (a?.sprite?.[1] && img.height > img.width) {
      picture = document.createElement("canvas");
      picture.width = picture.height = img.width;
      picture.getContext("2d").drawImage(img, 0, 0);
    }
    hudImages.set(key, picture);
    return picture;
  })();
  hudLoading.set(key, promise);
  try {
    return await promise;
  } catch (e) {
    hudLoading.delete(key);
    throw e;
  }
}
async function prepareHUD(h) {
  if (h.kind !== "bar") return;
  if (gameHUD) await hudImage(gameHUD);
  for (const s of hudEvents(h)) {
    if (s.action >= 0) await ensureObj(s.key);
    await hudImage(s.key);
  }
}
function hudPixels(key, img) {
  if (hudSamples.has(key)) return hudSamples.get(key);
  const c = document.createElement("canvas");
  c.width = c.height = 16;
  const g = c.getContext("2d");
  g.imageSmoothingEnabled = false;
  g.drawImage(img, 0, 0, 16, 16);
  const data = g.getImageData(0, 0, 16, 16).data,
    p = [];
  for (let i = 0; i < 256; i++)
    if (data[i * 4 + 3] > 64)
      p.push([
        (i % 16) - 7.5,
        Math.floor(i / 16) - 7.5,
        "rgb(" + data.slice(i * 4, i * 4 + 3).join(",") + ")",
      ]);
  hudSamples.set(key, p);
  return p;
}
function hudBurst(g, pixels, x, y, size, q, h, seed) {
  if (!pixels.length || q < 0 || q >= 1) return;
  const rnd = (n) => {
    let v = Math.sin(n * 47.19 + seed * 3.1) * 3571.27;
    return v - Math.floor(v);
  };
  const alpha = g.globalAlpha;
  for (let i = 0; i < h.count; i++) {
    let [u, v, c] = pixels[Math.floor(rnd(i + 120) * pixels.length)],
      a = 6.283 * rnd(i),
      r = (0.15 + rnd(i + 50)) * h.radius * 0.01,
      progress = 1 - (1 - q) ** 2;
    let px =
        x + size * (u / 16 + Math.cos(a) * r * progress + h.wind * 0.01 * q),
      py =
        y +
        size *
          (v / 16 +
            (Math.sin(a) - 0.65) * r * progress +
            q * q * h.gravity * 0.01);
    const side =
      size * (0.047 + 0.09 * rnd(i + 400)) * h.pixel * 0.01 * (1 - q * 0.48);
    g.save();
    g.translate(px, py);
    g.rotate(h.swirl * q * (rnd(i + 30) - 0.5));
    g.globalAlpha = alpha * (1 - q ** 1.5);
    g.fillStyle = h.dye ? h.dust : c;
    if (h.shine) {
      g.shadowColor = g.fillStyle;
      g.shadowBlur = (size * h.shine) / 450;
    }
    g.fillRect(-side / 2, -side / 2, side, side);
    g.restore();
  }
}
function slotTransition(g, fx, q, d, exit) {
  if (fx === 0) return;
  const a = 1 - q;
  if (fx === 1) {
    const sc = Math.max(
      0.001,
      exit ? q * q : 1 + 2.7 * (q - 1) ** 3 + 1.7 * (q - 1) ** 2,
    );
    g.scale(sc, sc);
  }
  if (fx === 3) g.translate(0, a * a * d * 1.8);
  if (fx === 4) g.translate(0, -a * a * d * 1.8);
  if (fx === 5) g.rotate(a * 4.71);
  if (fx === 6) g.filter = "brightness(" + (1 + a * 5) + ")";
  if (fx === 7) g.translate(a * d * 1.5, a * d * 0.5);
  g.globalAlpha *= q;
}
function drawBar(g, w, h, m, t) {
  const b = m.hud,
    n = b.slots.length,
    vert = b.vertical,
    d = ((vert ? h : w) * m.size) / 100 / (n + 0.1),
    start = (-(n - 1) * d) / 2;
  const pos = (i) => (vert ? [0, start + i * d] : [start + i * d, 0]);
  g.imageSmoothingEnabled = false;
  const vanillaFrame =
    gameHUD &&
    hudImages.get(gameHUD) &&
    n === 9 &&
    !vert &&
    !b.recolor &&
    b.vanilla;
  if (vanillaFrame)
    g.drawImage(hudImages.get(gameHUD), -4.55 * d, -0.55 * d, 9.1 * d, 1.1 * d);
  b.slots.forEach((s, i) => {
    const [x, y] = pos(i);
    g.save();
    g.translate(x, y);
    g.scale(d / 20, d / 20);
    const rect = (x, y, w, h, c) => {
      g.fillStyle = c;
      g.fillRect(x, y, w, h);
    };
    if (!vanillaFrame) {
      g.strokeStyle = "#07070b";
      g.lineWidth = 1;
      g.strokeRect(-10.5, -10.5, 21, 21);
      g.strokeStyle = b.recolor ? b.frame : "#98999c";
      g.lineWidth = 2;
      g.strokeRect(-9, -9, 18, 18);
      rect(-10, -10, 20, 1, "#ffffff65");
      rect(-10, -9, 1, 18, "#ffffff52");
      rect(9, -9, 1, 19, "#00000051");
      rect(-9, 9, 18, 1, "#00000048");
      g.save();
      g.globalAlpha *= b.fill / 100;
      rect(-8, -8, 16, 16, b.back);
      g.restore();
      rect(-9, -9, 18, 1, "#282932");
      rect(-9, -8, 1, 17, "#292833");
      rect(8, -8, 1, 17, "#62636a");
      rect(-8, 8, 16, 1, "#62636a");
    }
    if (s.tint) rect(-8, -8, 16, 16, s.ink + "77");
    g.restore();
  });
  let active = b.active;
  for (const s of hudEvents(b).sort((a, b) => a.handAt - b.handAt))
    if (s.action >= 0 && t >= s.handAt && t < (s.handEnd || s.stop || Infinity))
      active = (s.index ?? b.slots.indexOf(s)) + 1;
  if (active > 0 && active <= n) {
    const [x, y] = pos(active - 1);
    g.strokeStyle = b.focus;
    g.lineWidth = 0.087 * d;
    g.strokeRect(x - 0.54 * d, y - 0.54 * d, 1.08 * d, 1.08 * d);
  }
  for (const s of hudEvents(b)) {
    const i = s.index ?? b.slots.indexOf(s),
      img = hudImages.get(s.key);
    if (!img || i >= n || t < s.start) continue;
    const [x, y] = pos(i),
      size = d * 0.79;
    const exit = s.stop > 0 && t >= s.stop,
      fx = exit ? s.outFx : s.inFx,
      age = t - (exit ? s.stop : s.start);
    if (fx === 2 && (exit || age < s.span)) {
      hudBurst(
        g,
        hudPixels(s.key, img),
        x,
        y,
        size,
        exit ? age / b.lifetime : 1 - age / s.span,
        b,
        i,
      );
      continue;
    }
    if (exit && (!fx || age >= s.span)) continue;
    g.save();
    g.translate(x, y);
    slotTransition(
      g,
      fx,
      exit ? 1 - age / s.span : clamp(age / s.span, 0, 1),
      d,
      exit,
    );
    g.drawImage(img, -size / 2, -size / 2, size, size);
    if (s.qty > 1) {
      g.font = "bold " + d * 0.33 + "px monospace";
      g.textAlign = "right";
      g.fillStyle = "#15151c";
      g.fillText(s.qty, d * 0.46, d * 0.43);
      g.fillStyle = "white";
      g.fillText(s.qty, d * 0.43, d * 0.4);
    }
    if (s.wear < 100) {
      g.fillStyle = "#111";
      g.fillRect(-d * 0.36, d * 0.27, d * 0.72, d * 0.09);
      g.fillStyle = "hsl(" + s.wear * 1.2 + ",85%,50%)";
      g.fillRect(-d * 0.36, d * 0.27, (d * 0.72 * s.wear) / 100, d * 0.055);
    }
    g.restore();
  }
}
// Square, cut-corner type with a narrow counter and coherent extrusion on every digit.
const hudGlyphs = [
  "M4 0H63L68 5V96L64 100H4L0 96V4Z M28 22V78H40V22Z",
  "M0 15L19 0H50V100H19V27H0Z",
  "M0 5L5 0H63L68 5V56L63 60H27V76H68V100H0V43L5 39H40V23H0Z",
  "M0 0H63L68 5V44L61 50L68 56V95L63 100H0V77H40V61H14V39H40V23H0Z",
  "M0 0H27V44H40V0H68V100H40V67H0Z",
  "M0 0H68V23H27V38H64L68 42V95L63 100H0V77H40V61H0Z",
  "M5 0H68V22H27V37H64L68 41V95L63 100H5L0 95V5Z M27 58V79H41V58Z",
  "M0 0H68V22L43 100H12L39 24H0Z",
  "M5 0H63L68 5V43L61 50L68 57V95L63 100H5L0 95V57L7 50L0 43V5Z M27 21V39H41V21Z M27 61V79H41V61Z",
  "M5 0H63L68 5V95L63 100H0V78H41V63H5L0 58V5Z M27 21V42H41V21Z",
  "M3 19H26L29 22V46H0V22Z M3 66H26L29 69V95H0V69Z",
  "M0 74H25V100H0Z",
].map((p) => new Path2D(p));
function timerValue(b, t) {
  let dt = Math.max(0, t - b.delay) * b.speed;
  if (b.mode === 3 && b.stops.length) {
    const keys = [{ t: 0, v: b.from }, ...b.stops],
      i = keys.findLastIndex((k) => k.t <= dt),
      a = keys[i],
      z = keys[i + 1];
    return z ? a.v + ((z.v - a.v) * (dt - a.t)) / (z.t - a.t) : a.v;
  }
  if (b.mode === 2) return b.from;
  if (b.mode === 1) return b.from + dt;
  return (
    b.from + Math.sign(b.to - b.from) * Math.min(Math.abs(b.to - b.from), dt)
  );
}
function timerString(b, val) {
  const n =
    b.mode === 0 && b.from > b.to
      ? Math.ceil(val - 1e-7)
      : Math.floor(val + 1e-7);
  return [
    Math.floor(n / 60) + ":" + pad(n % 60),
    pad(Math.floor(n / 60)) + ":" + pad(n % 60),
    pad(Math.floor(n / 3600)) +
      ":" +
      pad(Math.floor(n / 60) % 60) +
      ":" +
      pad(n % 60),
    val.toFixed(2),
    String(n),
    String(n),
  ][b.format];
}
function drawClock(g, w, h, m, t) {
  const b = m.hud,
    val = timerValue(b, t),
    s = timerString(b, val),
    danger = b.alert > 0 && val <= b.alert;
  const age = Math.max(0, t - b.delay) * b.speed,
    phase = age % 1,
    q = Math.max(0, 1 - phase / 0.28),
    done = age - Math.abs(b.from - b.to);
  const glyph = new Path2D();
  let length = 0;
  for (const c of s) {
    const i = c === ":" ? 10 : c === "." ? 11 : +c;
    glyph.addPath(hudGlyphs[i], new DOMMatrix().translate(length, 0));
    length += (i >= 10 ? 29 : i === 1 ? 50 : 68) + 12;
  }
  length -= 12;
  const sc = Math.min((w * m.size) / 100 / length, (h * 0.85) / 100),
    face = danger ? b.alertColor : b.face;
  g.scale(sc, sc);
  if (b.burst && b.mode === 0 && done >= 0) {
    const px = [];
    for (let i = 0; i < 240; i++)
      px.push([
        (((i * 97) % 240) / 240 - 0.5) * 16,
        (Math.sin(i * 42) * 800) / length,
        face,
      ]);
    hudBurst(
      g,
      px,
      0,
      0,
      length,
      done / 0.86,
      {
        count: 175,
        radius: 38,
        wind: 0,
        gravity: 45,
        pixel: 24,
        swirl: 5,
        shine: 1,
      },
      2,
    );
    return;
  }
  if (b.mode !== 2 && t >= b.delay) {
    if (b.fx === 1) g.scale(1 + q * 0.07, 1 + q * 0.12);
    if (b.fx === 2) g.scale(1, Math.max(0.05, 1 - q));
    if (b.fx === 3) g.translate(0, -q * 24);
    if (b.fx === 4)
      g.translate(3 * q * Math.cos(phase * 130), 3 * q * Math.sin(phase * 85));
    if (b.fx === 5)
      g.scale(
        1 + 0.045 * Math.sin(age * Math.PI * 2),
        1 + 0.045 * Math.sin(age * Math.PI * 2),
      );
  }
  g.translate(-length / 2, -50);
  g.save();
  g.fillStyle = b.edge;
  g.shadowBlur = sc * (6 + b.glow * 0.34);
  g.shadowColor = b.glow ? face : "#00000066";
  g.shadowOffsetY = 4 * sc;
  g.translate(-b.depth, b.depth * 0.4);
  g.fill(glyph, "evenodd");
  g.restore();
  g.fillStyle = b.edge;
  for (let i = b.depth; i > 0; i--) {
    g.save();
    g.translate(-i, i * 0.4);
    g.fill(glyph, "evenodd");
    g.restore();
  }
  const gradient = g.createLinearGradient(0, 0, 0, 100);
  gradient.addColorStop(0, b.rim);
  gradient.addColorStop(0.045, face);
  gradient.addColorStop(1, face);
  g.fillStyle = b.style === 8 ? face : gradient;
  g.fill(glyph, "evenodd");
  if (b.style !== 8) {
    g.strokeStyle = b.rim;
    g.lineWidth = 1.1;
    g.stroke(glyph);
  }
  if (b.lines) {
    g.save();
    g.clip(glyph, "evenodd");
    g.globalAlpha *= b.lines / 100;
    for (let i = 1; i < 100; i += 2.6) {
      g.fillStyle = b.edge;
      g.fillRect(0, i, length, 0.95);
      g.fillStyle = b.rim;
      g.fillRect(0, i + 1, length, 0.45);
    }
    g.restore();
  }
  if (b.format === 5) {
    g.font = "bold 27px Manrope, sans-serif";
    g.textAlign = "center";
    g.fillStyle = face;
    g.fillText("ДНЕЙ", length / 2, 133);
  }
}
function drawHUD(g, w, h, m, t) {
  const b = m.hud;
  g.save();
  g.globalAlpha *= m.opacity / 100;
  if (b.kind === "grid") {
    const step = w / b.gap,
      off = ((t * b.drift * step) / 10) % step;
    g.fillStyle = b.color;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = b.line;
    for (let j = 0; j < 2; j++)
      for (let i = -1; i <= (j ? h : w) / step + 1; i++) {
        g.globalAlpha =
          (m.opacity / 100) * b.alpha * 0.01 * (i % 4 === 0 ? 1 : 0.42);
        g.lineWidth = ((b.thick * w) / 1350) * (i % 4 === 0 ? 1.35 : 1);
        const k = i * step + off;
        g.beginPath();
        g.moveTo(j ? 0 : k, j ? k : 0);
        g.lineTo(j ? w : k, j ? k : h);
        g.stroke();
      }
    const fade = g.createRadialGradient(
      w / 2,
      h / 2,
      0,
      w / 2,
      h / 2,
      Math.hypot(w, h) / 2,
    );
    fade.addColorStop(0, "#00000000");
    fade.addColorStop(1, "#000000");
    g.globalAlpha = (b.fade * 0.01 * m.opacity) / 100;
    g.fillStyle = fade;
    g.fillRect(0, 0, w, h);
  } else {
    g.translate((w * m.ox) / 100, (h * m.oy) / 100);
    g.rotate((m.roll * Math.PI) / 180);
    if (b.kind === "bar") drawBar(g, w, h, m, t);
    if (b.kind === "clock") drawClock(g, w, h, m, t);
    if (b.kind === "mark") {
      const d = (w * m.size) / 200;
      g.lineWidth = (b.width * w) / 900;
      g.strokeStyle = b.color;
      g.lineCap = "round";
      g.lineJoin = "round";
      g.beginPath();
      if (b.shape === 0) {
        g.moveTo(-d, 0);
        g.lineTo(d, 0);
        g.lineTo(0.65 * d, -0.25 * d);
        g.moveTo(d, 0);
        g.lineTo(0.65 * d, 0.25 * d);
      } else if (b.shape === 1) g.ellipse(0, 0, d, d * 0.68, 0, 0, Math.PI * 2);
      else g.roundRect(-d, -0.58 * d, d * 2, 1.16 * d, d * 0.07);
      g.stroke();
    }
  }
  g.restore();
}

function hudSounds(m) {
  const b = m.hud;
  if (!b) return [];
  if (b.kind === "bar")
    return hudEvents(b).flatMap((s) => [
      [s.start, s.sound],
      ...(s.stop ? [[s.stop, s.endSound]] : []),
    ]);
  if (b.kind !== "clock" || b.mode >= 2) return [];
  const end =
    b.mode === 0 ? b.delay + Math.abs(b.from - b.to) / b.speed : Infinity;
  const ticks = [];
  if (b.tick)
    for (
      let i = 1;
      i <= 1800 && b.delay + i / b.speed < Math.min(end, m.duration);
      i++
    )
      ticks.push([b.delay + i / b.speed, b.tick]);
  if (end < m.duration) ticks.push([end, b.done]);
  return ticks;
}
function handCue(list, time, actor) {
  let best;
  for (const f of list) {
    const b = f.design?.hud,
      t = time - f.at;
    if (
      f.muted ||
      b?.kind !== "bar" ||
      t < 0 ||
      t >= f.duration ||
      (b.actorId && b.actorId !== actor.id)
    )
      continue;
    for (const s of hudEvents(b)) {
      const at = f.at + s.handAt;
      if (
        s.action < 0 ||
        t < s.handAt ||
        t >= (s.handEnd || s.stop || Infinity) ||
        best?.at > at
      )
        continue;
      best = { ...s, at };
    }
  }
  return best;
}
function actorWithItem(m, s, t) {
  const a = t - s.at,
    u = clamp(a / 0.2, 0, 1),
    k = 1 - (1 - u) ** 3;
  const poses = [
    12, 10, 16, 17, 19, 15, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12,
  ];
  const hand = {
    ...m,
    performance: 0,
    hand: s.key,
    pose: poses[s.action] ?? 12,
    gripScale: (m.gripScale || 65) * k,
  };
  const beat = Math.sin(a * 7);
  const arm = [
    [74, -30],
    [90 + beat * 53, -22],
    [70 + beat * 60, -15],
    [85, -10],
    [90, -5],
    [160, -20],
    [117 + beat * 5, 10],
    [155, -38],
    [60 - 40 * k, -15],
    [30, -15],
    [103, 0],
    [90, -40],
    [110, 15],
    [128, 8],
    [42 + 40 * k, -20],
    [62, -25],
  ][s.action];
  if (s.action === 7) hand.gripY = 20 + Math.abs(Math.sin(a * 3)) * 55;
  if (s.action === 8 || s.action === 11) {
    hand.gripX = -a * 110;
    hand.gripY = 20 + 70 * a - 120 * a * a;
    if (a > 1) hand.hand = "";
  }
  if (s.action === 9) hand.gripScale *= 1 - clamp(a / 0.5, 0, 1);
  if (s.action === 6 || s.action === 12 || s.action === 13)
    hand.gripRoll = 35 + beat * 12;
  if (m.actor) {
    const mark = (p) => ({
      ...p,
      manual: 100 * k,
      arms: [...arm, s.action === 4 ? 86 : 18, s.action === 4 ? 17 : 9],
    });
    hand.actor = { ...mark(m.actor), marks: m.actor.marks.map(mark) };
  }
  return hand;
}
const layerEffects = [
  "Нет",
  "Пружина",
  "Вылет снизу",
  "Слева",
  "Проявление",
  "Поворот",
  "Сверху",
  "Справа",
  "Вспышка",
];
const layerLoops = [
  "Нет",
  "Парение",
  "Качание",
  "Пульс",
  "Тряска",
  "Вращение",
  "Свечение",
];
function layerDefaults() {
  return {
    entry: 0,
    leave: 0,
    loop: 0,
    span: 0.4,
    power: 1,
    speed: 1,
    x: 0,
    y: 0,
    scale: 100,
    rotate: 0,
    alpha: 100,
    points: [],
  };
}
function layerAt(a, t) {
  if (!a.points.length) return a;
  const i = a.points.findLastIndex((p) => p.t <= t),
    left = a.points[i] || { ...a, t: 0 },
    right = a.points[i + 1];
  if (!right) return { ...a, ...left };
  const q = clamp((t - left.t) / (right.t - left.t || 1), 0, 1),
    u = q * q * (3 - 2 * q),
    v = { ...a };
  for (const k of ["x", "y", "scale", "rotate", "alpha"])
    v[k] = left[k] + (right[k] - left[k]) * u;
  return v;
}
function layerBegin(g, f, t, w, h) {
  if (!f.motion16) return;
  const a = layerAt(f.motion16, t),
    m = f.design,
    px =
      (w * (m?.obj || m?.hud ? m.ox : m?.photo ? m.px : (m?.tx ?? 50))) / 100,
    py =
      (h * (m?.obj || m?.hud ? m.oy : m?.photo ? m.py : (m?.ty ?? 50))) / 100;
  const age = t * a.speed,
    s = Math.sin(age * 3),
    k = a.power;
  g.translate(px + (a.x * w) / 100, py + (a.y * h) / 100);
  g.scale(a.scale / 100, a.scale / 100);
  g.rotate((a.rotate * Math.PI) / 180);
  g.globalAlpha *= a.alpha / 100;
  if (a.loop === 1) g.translate(0, h * 0.025 * s * k);
  if (a.loop === 2) g.rotate(s * 0.1 * k);
  if (a.loop === 3) g.scale(1 + s * 0.06 * k, 1 + s * 0.06 * k);
  if (a.loop === 4)
    g.translate(
      w * 0.005 * Math.sin(age * 58) * k,
      h * 0.009 * Math.cos(age * 64) * k,
    );
  if (a.loop === 5) g.rotate(age * k);
  if (a.loop === 6) {
    g.shadowColor = "#e2ecff";
    g.shadowBlur = (12 + 10 * s) * k;
  }
  for (const [fx, dt] of [
    [a.entry, t],
    [a.leave, f.duration - t],
  ]) {
    if (!fx || dt > a.span) continue;
    const q = dt / a.span,
      r = (1 - q) ** 3;
    g.globalAlpha *= Math.min(1, 2 * q);
    if (fx === 1) {
      const sc = Math.max(0.001, 1 - 2.7 * r + 1.7 * (1 - q) ** 2);
      g.scale(sc, sc);
    }
    if (fx === 2 || fx === 6) g.translate(0, h * r * (fx === 2 ? 1 : -1));
    if (fx === 3 || fx === 7) g.translate(w * r * (fx === 7 ? 1 : -1), 0);
    if (fx === 5) g.rotate(r * 4);
    if (fx === 8) g.filter = "brightness(" + (1 + r * 6) + ")";
  }
  g.translate(-px, -py);
}
function studioLayer(m, at = 0, duration = m.duration) {
  return {
    id: uid(),
    type: "motion",
    design: m,
    file: "",
    i: 0,
    at,
    duration,
    volume: 100,
    y: 50,
    size: 100,
    motion16: layerDefaults(),
  };
}
function studioActor() {
  const m = structuredClone(current().actorDraft || castDesign());
  m.actor.set = 0;
  m.actor.back = "";
  m.actor.prop = "";
  m.actor.caption = "";
  m.actor.posture = 0;
  Object.assign(m, {
    oy: 49,
    ox: 50,
    size: 84,
    duration: m.actor.voice ? m.duration : 6,
  });
  return m;
}
function templateLayers(id) {
  if(id==="impact19")return readyFight19();
  let b = makeHUD("bar"),
    timer = makeHUD("clock"),
    grid = makeHUD("grid"),
    actor = studioActor();
  const add = (m) => studioLayer(m),
    slots = b.hud.slots;
  const tools = [
    "sword",
    "pickaxe",
    "axe",
    "shovel",
    "helmet",
    "chestplate",
    "leggings",
    "boots",
  ];
  const key = (k) =>
    vanilla["van_" + k]
      ? "van_" + k
      : Object.keys(legacyVanilla).find(
          (i) => legacyVanilla[i] === "van_" + k,
        ) ||
        Object.keys(models3D).find((i) => i.endsWith(k.replaceAll("_", ""))) ||
        mcDefaultSword();
  tools.forEach(
    (v, i) =>
      (slots[i] = hudSlot(
        key("diamond_" + v),
        0.2 + i * 0.15,
        i < 4 ? 2.5 : 4,
      )),
  );
  const ench = ["enchanting_table", "bookshelf"].map((k, i) => ({
    ...hudSlot(key(k), 4.5 + i * 0.3),
    index: i,
  }));
  b.hud.events = ench;
  b.oy = 65;
  b.hud.dye = true;
  b.hud.count = 23;
  b.hud.pixel = 142;
  b.hud.dust = "#5ed5ca";
  if (id === "duo" || id === "village") {
    const guest = castDesign();
    guest.obj = vanilla.van_mob_zombie ? "van_mob_zombie" : "skin";
    Object.assign(guest, {
      ox: 72,
      oy: 54,
      size: 86,
      yaw: -26,
      duration: actor.duration,
      hand: key("diamond_axe"),
    });
    Object.assign(guest.actor, {
      set: 0,
      posture: 0,
      mood: 2,
      marks: [
        { ...castPose(), at: 0.4, mood: 1, posture: 0 },
        { ...castPose(), at: 0.76, mood: 6, posture: 0 },
      ],
    });
    Object.assign(actor, {
      obj: "skin",
      ox: 28,
      oy: 54,
      size: 86,
      yaw: 25,
      hand: key("diamond_sword"),
    });
    actor.actor.mood = 3;
    if (id === "village" && vanilla.van_mob_villager) {
      Object.assign(actor, {
        obj: "van_mob_villager",
        profession: "farmer",
        armMode: "folded",
        rank: "diamond",
        hand: "",
        performance: 0,
      });
      Object.assign(guest, {
        obj: "van_mob_villager",
        profession: "librarian",
        biome: "taiga",
        rank: "gold",
        hand: "",
      });
    }
    return [add(actor), add(guest)];
  }
  if (id === "upgrade") {
    b.hud.slots = [
      "wooden",
      "stone",
      "iron",
      "golden",
      "diamond",
      "netherite",
    ].map((mat, i) => ({
      ...hudSlot(key(mat + "_pickaxe"), i * 0.75),
      action: 2,
      handAt: i * 0.75,
      handEnd: i === 5 ? 6 : (i + 1) * 0.75,
    }));
    b.hud.events = [];
    b.oy = 84;
    b.size = 62;
    actor.oy = 39;
    actor.size = 63;
    return [add(grid), add(actor), add(b)];
  }
  if (id === "start") {
    timer.oy = 50;
    timer.size = 30;
    timer.duration = 4;
    timer.hud.from = 3;
    timer.hud.format = 4;
    timer.hud.burst = true;
    timer.hud.fx = 1;
    clockStyle(timer.hud, 2);
    return [add(timer)];
  }
  if (id === "recipe") {
    const rows = [add(grid)];
    for (let j = 0; j < 3; j++) {
      const row = makeHUD("bar");
      row.ox = 31;
      row.oy = 28 + 22 * j;
      row.size = 38;
      row.hud.slots = [0, 1, 2].map((i) =>
        hudSlot(
          !j ? key("diamond") : i === 1 ? key("stick") : "",
          0.24 * (j * 2 + i),
        ),
      );
      rows.push(add(row));
    }
    const arrow = makeHUD("mark");
    arrow.ox = 59;
    arrow.size = 11;
    arrow.hud.color = "#e3e8fa";
    rows.push(add(arrow));
    b.ox = 78;
    b.oy = 50;
    b.size = 18;
    b.hud.slots = [hudSlot(key("diamond_pickaxe"), 1.64)];
    b.hud.events = [];
    return [...rows, add(b)];
  }
  if (id === "squad") {
    const team = [add(grid)];
    for (const [i, obj] of [
      "van_mob_zombie",
      "skin",
      "van_mob_skeleton",
    ].entries()) {
      const d = i === 1 ? actor : castDesign();
      Object.assign(d, {
        obj: vanilla[obj] ? obj : "skin",
        ox: 21 + i * 29,
        oy: 52,
        hand: key(["iron_axe", "diamond_sword", "bow"][i]),
        yaw: 22 - i * 22,
        size: i === 1 ? 85 : 71,
        duration: 6,
      });
      Object.assign(d.actor, {
        set: 0,
        posture: 0,
        mood: [2, 3, 7][i],
        marks: [],
      });
      team.push(add(d));
    }
    return team;
  }
  if (id === "ench") {
    b.hud.events = [];
    b.hud.slots = b.hud.slots.map((_, i) =>
      hudSlot(ench[i]?.key || "", i * 0.45),
    );
    return [add(grid), add(b)];
  }
  if (id === "seq") {
    b.hud.events = [];
    for (const s of slots) s.stop = 0;
    return [add(b)];
  }
  if (id === "gear" || id === "all") {
    b.oy = 86;
    b.size = 79;
    b.hud.events = [];
    slots.forEach((s, i) => {
      s.stop = 0;
      s.start = i * 0.21;
      if (i < 4) {
        s.action = [0, 2, 1, 0][i];
        s.handAt = 0.5 + i * 1.25;
        s.handEnd = s.handAt + 1.25;
      }
    });
    actor.oy = 49;
    actor.size = 74;
    timer.oy = 15;
    timer.size = 24;
    timer.hud.from = 5;
    timer.duration = 6;
    if (id === "all") {
      actor.ox = 31;
      timer.ox = 72;
      timer.oy = 22;
      timer.size = 31;
    }
    return [
      add(grid),
      add(actor),
      add(b),
      ...(id === "all" ? [add(timer)] : []),
    ];
  }
  if (id === "clock" || id === "last") {
    timer.oy = 50;
    timer.size = 55;
    if (id === "last") {
      timer.hud.alert = 3;
      timer.hud.burst = true;
      timer.hud.fx = 4;
    }
    return [add(timer)];
  }
  if (id === "explain") {
    actor.ox = 26;
    actor.oy = 54;
    actor.size = 92;
    actor.actor.mood = 3;
    const photo =
      Object.keys(db.stills || {}).at(-1) ||
      "icon_" + Object.keys(stillIcons)[0];
    const pic = add({
      ...moDefaults,
      photo,
      px: 70,
      py: 48,
      pSize: 43,
      obj: "",
      title: "",
      duration: actor.duration,
      entry: 9,
      exitMode: 0,
    });
    pic.motion16.entry = 7;
    pic.motion16.leave = 4;
    return [add(actor), pic];
  }
  return [add(grid), add(b)];
}

function validHUD(b) {
  if (!Object.hasOwn(hudNames, b.kind)) return false;
  const matches = (value, defaults) =>
    value &&
    Object.entries(defaults).every(([k, sample]) => {
      const v = value[k];
      if (Array.isArray(sample)) return Array.isArray(v);
      if (typeof v !== typeof sample) return false;
      if (typeof v === "number") return Number.isFinite(v);
      if (typeof v === "string" && sample.startsWith("#"))
        return /^#[a-f0-9]{6}$/i.test(v);
      return true;
    });
  if (!matches(b, makeHUD(b.kind).hud)) return false;
  if (b.kind === "bar") {
    const slot = (s) =>
      matches(s, hudSlot()) &&
      s.span > 0 &&
      s.start >= 0 &&
      s.stop >= 0 &&
      s.action >= -1 &&
      s.action < 16 &&
      Number.isInteger(s.action) &&
      /^[a-z0-9_-]*$/i.test(s.key);
    return (
      b.slots.length > 0 &&
      b.slots.length <= 18 &&
      b.slots.every(slot) &&
      b.events.every(
        (v) =>
          slot(v) &&
          Number.isInteger(v.index) &&
          v.index >= 0 &&
          v.index < b.slots.length,
      ) &&
      b.lifetime > 0 &&
      b.count >= 0 &&
      b.count <= 300
    );
  }
  if (b.kind === "clock")
    return (
      b.speed > 0 &&
      b.from >= 0 &&
      b.to >= 0 &&
      b.format >= 0 &&
      b.format <= 5 &&
      b.depth >= 0 &&
      b.depth <= 24 &&
      b.stops.every(
        (k) =>
          k &&
          Number.isFinite(k.t) &&
          Number.isFinite(k.v) &&
          k.t >= 0 &&
          k.v >= 0,
      )
    );
  if (b.kind === "grid") return b.gap >= 5 && b.gap <= 160;
  return true;
}
