"use strict";
const moves = [
  "Без эффекта",
  "Активация тотема",
  "Взмах клинка",
  "Бросок в цель",
  "Тяжёлый удар",
  "Добыча",
  "Зачарование",
  "Портал",
  "Сборка по пикселям",
  "Победа",
  "Сканер",
  "Вспышка камеры",
  "Падающая звезда",
];
const palettes = [
  "#ff4665",
  "#64ffb1",
  "#5ffbea",
  "#71e6ff",
  "#c99cff",
  "#ffbf62",
  "#cb87ff",
  "#9150ff",
  "#50e7cc",
  "#ffd768",
  "#7cf7e6",
  "#f8fbff",
  "#8dabff",
];
function defaultMove(key) {
  const g = moRow(key)[1];
  if(g==="Мобы")return 0;
  return (
    {
      Тотемы: 1,
      Мечи: 2,
      Копья: 3,
      Булавы: 4,
      Кирки: 5,
      Топоры: 2,
      Блоки: 8,
      Руды: 8,
      Ресурсы: 9,
      Книги: 6,
      Боссы: 7,
      Оружие: 2,
      Инструменты: 5,
    }[g] ?? 6
  );
}
function actionPreset(key, n = defaultMove(key), title = "") {
  const m = {
    ...moDefaults,
    obj: key,
    burst: n,
    power: 100,
    fxColor: palettes[n],
    spin: 4,
    enter: 0.32,
    freeze: 1.35,
    duration: 2.6,
    exit: 0.24,
    oy: title ? 34 : 50,
    size: title ? 69 : 91,
    title,
    accent: palettes[n],
    ty: 79,
  };
  if (n === 6 || n === 10) m.duration = 3;
  if (n === 7) m.spin = 0;
  if (n === 0) m.spin = 2;
  if (humanoid(key)) {
    m.pose = 2;
    m.ty = 39;
    m.yaw = m.tilt = 0;
    m.size = 95;
    m.oy = 50;
    m.fontSize = 10;
    m.freeze = 0;
  }
  if (!mcInfo(key) && moRow(key)[1] === "Блоки") m.tilt = 24;
  craftResetPose(m);
  return m;
}
function kinematic(m, s, x, y, side, rot, pitch, roll) {
  const n = m.burst || 0,
    a = (m.power ?? 100) / 100,
    q = clamp(s / 1.26, 0, 1),
    ease = (t) => moEase(t),
    cl = (t) => clamp(t, 0, 1);
  let fall = 1 - ease(q / 0.63),
    z = 1,
    hit = cl((q - 0.38) / 0.62),
    kick = Math.sin(hit * Math.PI * 4) * (1 - hit) ** 3;
  if (n === 1) {
    z += a * (0.36 * Math.sin(q * Math.PI * 3) * (1 - q) ** 2);
    y += side * a * (fall * 0.42 - 0.09 * Math.sin(Math.PI * q));
    rot += a * fall * 2 * Math.PI;
    roll += a * 0.3 * Math.sin(q * 15) * (1 - q);
  }
  if (n === 2) {
    let arc = ease((q - 0.17) / 0.23);
    roll += a * (0.91 * fall - (arc - ease((q - 0.41) / 0.48)) * 1.36);
    x += a * side * (-0.54 * fall + 0.14 * kick);
    y -= a * side * (fall * 0.39 + kick * 0.1);
    rot += a * 0.53 * fall;
  }
  if (n === 3) {
    let f = cl(1 - q / 0.41) ** 1.5;
    x -= 1.55 * a * side * f;
    y += 0.73 * a * side * f;
    roll += a * (-0.38 * f + 0.17 * kick);
    z += 0.18 * a * kick;
  }
  if (n === 4) {
    y -= side * a * (0.93 * cl(1 - (q / 0.38) ** 2) - kick * 0.12);
    roll += a * (0.73 * fall - kick * 0.19);
    x +=
      a *
      side *
      0.021 *
      Math.sin(hit * 64) *
      Math.sin(hit * Math.PI) *
      (1 - hit) ** 2;
  }
  if (n === 5) {
    const r =
      Math.sin(Math.PI * cl(q / 0.36)) +
      0.81 * Math.sin(Math.PI * cl((q - 0.38) / 0.36));
    roll += a * r * 0.96;
    x -= side * 0.1 * r * a;
    y -= side * 0.085 * a * r;
  }
  if (n === 6) {
    rot += a * 0.49 * Math.sin(q * 2 * Math.PI) * (1 - q);
    pitch += a * 0.21 * Math.sin(q * Math.PI);
  }
  if (n === 7) {
    rot += a * fall * Math.PI * 2;
    z -= 0.75 * fall;
    y += 0.21 * side * fall;
  }
  if (n === 8) rot += a * fall * 0.97;
  if (n === 9) {
    y -= side * 0.19 * a * Math.abs(Math.sin(q * 3 * Math.PI)) * (1 - q) ** 1.5;
    roll += a * 0.27 * Math.sin(q * 4 * Math.PI) * (1 - q);
  }
  if (n === 10) rot += fall * 0.84;
  if (n === 11) z += a * 0.46 * fall;
  if (n === 12) {
    x -= a * 0.75 * fall * side;
    y -= a * 0.82 * fall * side;
    roll -= a * fall * 6.28;
    z += 0.24 * kick;
  }
  return { x, y, side: side * Math.max(0.1, z), rot, pitch, roll, q };
}
// The same local clock feeds the viewport, timeline, GIF, MOV and PNG sequence.
function renderAccent(g, image, side, q, m) {
  const n = m.burst || 0,
    c = m.fxColor || m.accent,
    a = (m.power ?? 100) / 100,
    cl = (x) => clamp(x, 0, 1);
  if (!n || !a || q >= 1) {
    g.drawImage(image, -side / 2, -side / 2, side, side);
    return;
  }
  const rand = (i) => {
    let v = Math.sin(i * 123.3 + 93) * 6471;
    return v - Math.floor(v);
  };
  const tau = Math.PI * 2;
  g.save();
  g.scale(side, side);
  const tick = (start, d) => cl((q - start) / d);
  function wave(p, r = 1, clr = c, squash = 1, dy = 0) {
    if (p <= 0 || p >= 1) return;
    g.save();
    g.translate(0, dy);
    g.scale(1, squash);
    g.globalAlpha *= Math.min(1, 1.3 * a * (1 - p) ** 1.6);
    g.strokeStyle = clr;
    g.lineWidth = 0.004 + 0.017 * (1 - p);
    g.beginPath();
    g.arc(0, 0, r * (0.06 + 0.48 * moEase(p)), 0, tau);
    g.stroke();
    g.restore();
  }
  function scatter(
    start,
    count,
    originY,
    gravity,
    spread,
    confetti = false,
    originX = 0,
  ) {
    g.save();
    g.translate(originX, originY);
    for (let i = 0; i < count; i++) {
      let p = tick(start + rand(i + 8) * 0.16, 1 - start - 0.16);
      if (p <= 0 || p >= 1) continue;
      const theta = (rand(i) + i * 0.618) * tau,
        dist = spread * moEase(p) * (0.48 + rand(i + 6) * 0.52),
        size = (0.006 + rand(i + 52) * 0.018) * (1 - p * p);
      let dx = dist * Math.cos(theta),
        dy = dist * Math.sin(theta) + gravity * p * p;
      if (gravity > 0) dy = -Math.abs(dist * Math.sin(theta)) + gravity * p * p;
      g.save();
      g.translate(dx, dy);
      g.rotate(theta + p * 5);
      g.globalAlpha *= cl((1 - p) * 2.1 * a);
      g.fillStyle = [
        c,
        "#ffffff",
        confetti ? "#ffd355" : c,
        confetti ? "#66f995" : "#faf1c9",
      ][i % 4];
      g.fillRect(-size * 0.5, -size * 0.5, size * (confetti ? 1 : 1.6), size);
      if (i % 7 === 0) {
        g.fillRect(-size * 1.3, -size * 0.18, size * 2.6, size * 0.36);
        g.fillRect(-size * 0.18, -size * 1.3, size * 0.36, size * 2.6);
      }
      g.restore();
    }
    g.restore();
  }
  if (n === 1 || n === 9) {
    g.save();
    g.globalAlpha *= cl(a * Math.sin(q * Math.PI) ** 0.8 * 0.52);
    let halo = g.createRadialGradient(0, 0, 0.03, 0, 0, 0.51);
    halo.addColorStop(0, c);
    halo.addColorStop(1, c + "00");
    g.fillStyle = halo;
    g.rotate(q * 0.53);
    for (let j = 0; j < 20; j++) {
      g.rotate(Math.PI / 10);
      g.beginPath();
      g.moveTo(-0.016, 0);
      g.lineTo(0.013, 0);
      g.lineTo(0.082, 0.55);
      g.lineTo(-0.02, 0.52);
      g.closePath();
      g.fill();
    }
    g.restore();
    wave(tick(0.12, 0.64));
    wave(tick(0.21, 0.6), 0.86, "#fff");
  }
  if (n === 2) {
    const p = tick(0.14, 0.55);
    g.save();
    g.rotate(-0.8 + 2.6 * moEase(p));
    g.globalAlpha *= cl(a * Math.sin(p * Math.PI) * 1.3);
    for (let j = 0; j < 3; j++) {
      g.rotate(-0.12);
      g.fillStyle = [c, c + "88", "#ffffff"][j];
      let r = 0.47 + j * 0.017;
      g.beginPath();
      g.arc(0, 0, r, -3, 0.4);
      g.bezierCurveTo(0.28, -0.43, -0.13, -0.54, -r, -0.07);
      g.fill();
    }
    g.restore();
  }
  if (n === 3 || n === 12) {
    let p = tick(0.01, 0.56);
    g.save();
    g.rotate(n === 3 ? -0.46 : 0.78);
    g.globalAlpha *= cl(a * Math.sin(p * Math.PI));
    for (let j = 0; j < 14; j++) {
      g.fillStyle = j % 3 ? c : "#fff";
      g.fillRect(
        -1.02 + rand(j) * 0.42,
        (rand(j + 1) - 0.5) * 0.24,
        0.39 + rand(j + 7) * 0.23,
        0.004 + rand(j + 4) * 0.009,
      );
    }
    g.restore();
    wave(tick(0.36, 0.47), 0.87, c, 1);
  }
  if (n === 4 || n === 5) {
    const p = tick(0.37, 0.58);
    wave(p, 1.18, c, 0.24, 0.31);
    wave(tick(0.41, 0.5), 1, "#fff", 0.27, 0.31);
    if (n === 5) wave(tick(0.73, 0.27), 0.94, c, 0.2, 0.26);
    if (n === 4) {
      g.save();
      g.translate(0, 0.29);
      g.scale(1, 0.38);
      g.lineCap = "round";
      g.strokeStyle = c;
      g.lineWidth = 0.009 * (1.1 - p);
      g.globalAlpha *= cl(Math.sin(p * Math.PI) * a);
      for (let i = 0; i < 9; i++) {
        g.rotate(0.698);
        g.beginPath();
        g.moveTo(0, 0);
        for (let j = 1; j <= 6; j++)
          g.lineTo(j * 0.09 * moEase(p), (rand(i * 6 + j) - 0.5) * 0.105);
        g.stroke();
      }
      g.restore();
    }
  }
  if (n === 7) {
    for (let i = 0; i < 24; i++) {
      const p = (q * 2 + i / 24) % 1,
        b = i * 0.618 * tau + q * 3,
        r = 0.41 * p;
      g.save();
      g.rotate(b);
      g.globalAlpha *= cl(a * (1 - q) * 2);
      g.fillStyle = i % 3 ? c : "#fff";
      g.fillRect(r, 0, 0.016, 0.045);
      g.restore();
    }
    wave(tick(0.04, 0.85), 1.1);
  }
  if (n === 8 && q < 0.65) {
    const count = 12,
      cell = image.width / count;
    for (let j = 0; j < count; j++)
      for (let i = 0; i < count; i++) {
        let p = moEase((q - 0.24 * rand(i + j * count)) / 0.41);
        if (!p) continue;
        g.drawImage(
          image,
          i * cell,
          j * cell,
          cell,
          cell,
          i / count - 0.5 + (rand(i * count + j) - 0.5) * (1 - p) * a,
          j / count - 0.5 - 0.32 * (1 - p) * a,
          1 / count + 0.001,
          1 / count + 0.001,
        );
      }
  } else g.drawImage(image, -0.5, -0.5, 1, 1);
  if ([6, 10, 11].includes(n)) {
    const buff = (renderAccent.canvas ??= document.createElement("canvas"));
    if (buff.width !== image.width) buff.width = buff.height = image.width;
    const h = buff.getContext("2d");
    h.save();
    h.clearRect(0, 0, buff.width, buff.height);
    h.drawImage(image, 0, 0);
    h.globalCompositeOperation = "source-atop";
    h.scale(buff.width, buff.height);
    if (n === 6) {
      h.translate(0.5, 0.5);
      h.rotate(0.57);
      for (let j = -1; j < 2; j++) {
        let v = q * 1.99 - 1 + j * 0.68,
          shine = h.createLinearGradient(v - 0.19, 0, v + 0.15, 0);
        shine.addColorStop(0, c + "00");
        shine.addColorStop(0.42, c);
        shine.addColorStop(0.54, "#ffffff");
        shine.addColorStop(1, c + "00");
        h.fillStyle = shine;
        h.fillRect(v - 0.19, -1, 0.34, 2);
      }
    } else if (n === 10) {
      h.fillStyle = c;
      h.fillRect(0, q, 1, 1 - q);
      h.fillStyle = "white";
      h.fillRect(0, q - 0.012, 1, 0.025);
    } else {
      h.fillStyle = "white";
      h.fillRect(0, 0, 1, 1);
    }
    h.restore();
    g.save();
    g.globalAlpha *= cl(
      a *
        (n === 11
          ? (1 - tick(0.17, 0.3)) * 0.97
          : n === 6
            ? Math.sin(q * Math.PI) * 0.82
            : 0.75),
    );
    g.drawImage(buff, -0.5, -0.5, 1, 1);
    g.restore();
  }
  if (n === 1 || n === 9)
    scatter(0.11, 70, n === 1 ? 0 : 0.19, n === 1 ? -0.22 : 0.2, 0.58, true);
  if (n === 2 || n === 3 || n === 12) scatter(0.36, 39, 0, 0.29, 0.45);
  if (n === 4 || n === 5) {
    scatter(0.35, 45, 0.29, 0.37, 0.45);
    if (n === 5) scatter(0.69, 27, 0.21, 0.23, 0.33);
  }
  if (n === 6 || n === 7) scatter(0.14, 28, 0, -0.08, 0.41);
  if (n === 11) wave(tick(0.18, 0.48), 1.15);
  g.restore();
}

// Explicit transform keyframes, stored in seconds. Never mutate the key array of a saved layer.
const keyProps = [
  "ox",
  "oy",
  "size",
  "tilt",
  "yaw",
  "roll",
  "tx",
  "ty",
  "fontSize",
  "angle",
  "px",
  "py",
  "pAngle",
  "pSize",
  "opacity",
];
const keyValues = (m) => Object.fromEntries(keyProps.map((k) => [k, m[k]]));
const validCurve = (m) =>
  (m.power == null ||
    (Number.isFinite(m.power) && m.power >= 0 && m.power <= 200)) &&
  (m.burst == null || (Number.isInteger(m.burst) && moves[m.burst])) &&
  (m.fxColor == null || /^#[a-f0-9]{6}$/i.test(m.fxColor)) &&
  (m.curve == null || [0, 1, 2, 3, 4].includes(m.curve)) &&
  (m.keys == null ||
    (Array.isArray(m.keys) &&
      m.keys.length <= 80 &&
      m.keys.every(
        (k, j) =>
          k &&
          Number.isFinite(k.t) &&
          k.t >= 0 &&
          k.t <= 90 &&
          (!j || m.keys[j - 1].t < k.t) &&
          keyProps.every(
            (prop) => Number.isFinite(k[prop]) && Math.abs(k[prop]) <= 4096,
          ),
      )));
function tween(m, t) {
  const a = m.keys;
  if (!a?.length) return m;
  const j = a.findIndex((v) => v.t >= t);
  if (j <= 0) return { ...m, ...keyValues(a[j === 0 ? 0 : a.length - 1]) };
  const l = a[j - 1],
    r = a[j],
    u = clamp((t - l.t) / (r.t - l.t), 0, 1);
  let f = [u * u * (3 - 2 * u), u, 1 - (1 - u) ** 3, u < 1 ? 0 : 1, u * u * u][
    m.curve || 0
  ];
  const adjusted = { ...m };
  for (let k of keyProps) adjusted[k] = l[k] + (r[k] - l[k]) * f;
  return adjusted;
}
const atKey = (t = moTime) =>
  (mo.keys || []).findIndex((k) => Math.abs(k.t - t) < 0.009);
function keyBar() {
  const keys = mo.keys || [];
  return `<div class="keyBar"><div class="row">${B("key_add", "Ключ", "plus", "mini", "Запомнить положение, размер, наклон, текст и прозрачность")}${Q("key_prev", "prev", "Предыдущий ключ")}<div id="keyRail">${keys.map((v, j) => `<button type="button" class="kf" data-a="key_go:${j}" style="left:${clamp((100 * v.t) / sceneLength(mo), 0, 100)}%" title="${v.t.toFixed(2)} с"></button>`).join("")}<i></i></div>${Q("key_next", "next", "Следующий ключ")}${Q("key_remove", "trash", "Удалить текущий ключ")}</div></div>`;
}
function syncInputs() {
  for (const el of $$("[data-mo]")) {
    const k = el.dataset.mo;
    if (!keyProps.includes(k)) continue;
    el.value = mo[k];
    const out = el.previousElementSibling;
    if (out?.tagName === "OUTPUT")
      out.textContent = Math.round(mo[k] * 100) / 100 + out.dataset.unit;
  }
}
function pausePose(t) {
  moPlaying = false;
  stopAudition();
  moTime = clamp(t, 0, sceneLength(mo));
  Object.assign(mo, keyValues(tween(mo, sceneTimeAt(mo, moTime))));
  html('[data-a="mo_play"]', I("play"));
  syncInputs();
}
function paintKeys() {
  if ($(".keyBar")) $(".keyBar").outerHTML = keyBar();
}
function rememberPose(add = false) {
  let list = mo.keys || [],
    index = atKey();
  if (!add && !list.length) return;
  if (index < 0 && list.length >= 80) {
    if (add) toast("В слое уже 80 ключей");
    return;
  }
  const t = index >= 0 ? list[index].t : +sceneTimeAt(mo, moTime).toFixed(3);
  if (index < 0) index = atKey(t);
  mo.keys = [
    ...list.filter((_, i) => i !== index),
    { t, ...keyValues(mo) },
  ].sort((a, b) => a.t - b.t);
  paintKeys();
}
function keyAction(k, x) {
  const list = mo.keys || [];
  if (k === "key_add") {
    if (moPlaying) pausePose(moTime);
    if (!list.length) {
      mo.spin = 4;
      mo.burst = 0;
      mo.entry = 9;
      mo.exit = 0;
      toast("Ключ записан. Перемотай и перетащи объект для следующего ключа.");
    }
    rememberPose(true);
    return moUpdate(false);
  }
  if (!list.length) return toast("Нажми «Ключ», чтобы начать свою анимацию");
  if (k === "key_remove") {
    const j = atKey();
    if (j < 0) return toast("Сначала выбери ромб на шкале");
    mo.keys = list.filter((_, i) => i !== j);
    pausePose(moTime);
    return moUpdate(false);
  }
  if (k === "key_clear") {
    mo.keys = [];
    return moUpdate(false);
  }
  let point =
    k === "key_go"
      ? list[+x]
      : k === "key_prev"
        ? list.findLast((v) => v.t < moTime - 0.01) || last(list)
        : list.find((v) => v.t > moTime + 0.01) || list[0];
  if (point) pausePose(point.t);
}
function burstControls() {
  const v = mo.burst ?? 0;
  return `<div class="fxPanel">${moSelect("burst", "Эффект предмета", moves)}
 ${v ? `<div class="mPair"><label>Частицы<input data-mo="fxColor" type="color" value="${mo.fxColor || mo.accent}"></label>${B("mo_again", "Повтор", "loop", "mini")}</div>${moRange("power", "Сила", 0, 200, 1, "%")}` : ""}
 </div>`;
}
function curveControls() {
  return `<div class="fxPanel">${moSelect("curve", "Между ключами", ["Плавно", "Линейно", "Замедление", "Ступени", "Разгон"])}${mo.keys?.length ? B("key_clear", "Очистить " + mo.keys.length + " ключ.", "trash", "mini ghost") : "<small>Останови кадр и нажми «Ключ». Передвинь ползунок и потяни объект. Следующая точка добавится сама.</small>"}</div>`;
}

const mcDefaultSword = () =>
  vanilla.van_diamond_sword ? "van_diamond_sword" :
  mcPersonal.personal_diamond_sword
    ? "personal_diamond_sword"
    : "mc0_diamond_sword";
const validGrip = (m) =>
  (!m.hand ||
    (typeof m.hand === "string" &&
      m.hand !== "skin" &&
      /^[a-z0-9_-]+$/i.test(m.hand))) &&
  ["gripX", "gripY", "gripRoll", "gripYaw", "gripScale"].every(
    (k) => m[k] == null || (Number.isFinite(m[k]) && Math.abs(m[k]) <= 360),
  );
function gripControl(m, phase = 0) {
  const sprite = !!(mcInfo(m.hand)?.personal || mcInfo(m.hand)?.sprite);
  const blade = [
    "Мечи",
    "Копья",
    "Оружие",
    "Кирки",
    "Топоры",
    "Булавы",
  ].includes(moRow(m.hand)[1]);
  return {
    id: m.hand,
    size: m.gripScale ?? 65,
    x: (m.gripX ?? 0) + (blade && sprite ? -16 : -6),
    y: (m.gripY ?? 0) + (blade ? 21 : 8),
    angle:
      360 * phase * (m.rig?.hand || 0) +
      (m.gripRoll ?? 0) +
      (blade && sprite ? 74 : 13),
    side: m.gripYaw ?? 0,
  };
}
function gripMenu() {
  if (mo.pose === 3) return "";
  const names = vaultKeys("all");
  const options = names
    .map(
      (k) =>
        `<option value="${k}" ${k === mo.hand ? "selected" : ""}>${esc(moRow(k)[0])} · ${esc(mcSource(k).author)}</option>`,
    )
    .join("");
  const r = (key, title, max, init = 0) =>
    `<label class="mRange">${title}<output data-unit="">${mo[key] ?? init}</output><input type="range" min="${init ? 8 : -max}" max="${max}" value="${mo[key] ?? init}" data-mo="${key}"></label>`;
  return itemFilter("hand")+`<label>В правой руке<select data-mo="hand"><option value="">Пусто</option>${options}</select></label>${mo.hand ? `<details><summary>Настроить хват</summary>${r("gripScale", "Размер", 300, 65)}${r("gripX", "Сдвиг X", 70)}${r("gripY", "Сдвиг Y", 70)}${r("gripRoll", "Крен", 180)}${r("gripYaw", "Поворот", 180)}</details>` : ""}`;
}
