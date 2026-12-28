"use strict";
// Rotation takes use relative time, independent of the model's keyframes.
const rigSpec = {
  turns: ["Обороты в секунду", -4, 4, 0.05],
  bob: ["Парение, %", 0, 30, 0.5],
  radius: ["Орбита, %", 0, 50, 1],
  freq: ["Частота орбиты, Гц", -3, 3, 0.05],
  hand: ["Вращение в руке, об/с", -4, 4, 0.05],
  edge: ["Изгиб края, %", 0, 18, 1],
  offset: ["Смещение края, %", -25, 25, 1],
};
function newRig() {
  return {
    route: "still",
    style: "pull",
    axis: "y",
    back: "",
    turns: 0,
    bob: 0,
    radius: 0,
    freq: 0.5,
    hand: 0,
    edge: 4,
    offset: 0,
    take: [],
  };
}
function validRig(r) {
  if (r == null) return true;
  return (
    ["still", "right", "left", "pullR", "pullL"].includes(r.route) &&
    ["pull", "reveal"].includes(r.style) &&
    ["x", "y", "z"].includes(r.axis) &&
    validMediaKey(r.back) &&
    Object.entries(rigSpec).every(
      ([k, [, l, h]]) => Number.isFinite(r[k]) && r[k] >= l && r[k] <= h,
    ) &&
    Array.isArray(r.take) &&
    r.take.length <= 600 &&
    r.take.every(
      (v, i) =>
        Array.isArray(v) &&
        v.length === 3 &&
        v.every(Number.isFinite) &&
        v[0] >= 0 &&
        v[0] <= 1 &&
        (!i || v[0] > r.take[i - 1][0]) &&
        Math.abs(v[1]) <= 3600 &&
        Math.abs(v[2]) <= 180,
    )
  );
}
const isCurtain = (r) => r?.route === "pullR" || r?.route === "pullL";
const travelSign = (r) => (r.route === "pullL" || r.route === "left" ? -1 : 1);
function dynamicX(m, w, h, phase) {
  const sign = travelSign(m.rig),
    p = clamp(phase / m.duration, 0, 1);
  const pad = Math.max(h * 0.13, (Math.min(w / 1.26, h) * m.size) / 190);
  return w / 2 + sign * (p - 0.5) * (w + 2 * pad);
}
function movingPlate(g, w, h, m, t, phase) {
  const r = m.rig;
  if (!isCurtain(r)) return drawPlate(g, w, h, m, t);
  const p = clamp(phase / m.duration, 0, 1),
    dir = travelSign(r);
  if (p === 0) return;
  const gate = Math.sin(p * Math.PI);
  const line = dynamicX(m, w, h, phase) + dir * w * r.offset * 0.01 * gate;
  const image = r.back && frameAt(r.back, t);
  g.save();
  g.beginPath();
  const start = dir === 1 ? 0 : w;
  g.moveTo(start, 0);
  for (let i = 0; i <= 80; i++) {
    const a = i / 80;
    const wave = Math.sin((a - m.oy / 100) * 7) * (0.7 + 0.3 * Math.cos(t * 9));
    g.lineTo(line + dir * w * 0.01 * r.edge * wave * gate, a * h);
  }
  g.lineTo(start, h);
  g.closePath();
  g.clip();
  if (r.style === "pull") {
    const margin = w * 0.01 * r.edge * gate;
    g.translate(
      dir > 0 ? Math.min(0, line + margin - w) : Math.max(0, line - margin),
      0,
    );
  }
  if (image) {
    const iw = image.displayWidth || image.width,
      ih = image.displayHeight || image.height;
    const scale = Math.max(w / iw, h / ih);
    g.drawImage(
      image,
      (w - iw * scale) / 2,
      (h - ih * scale) / 2,
      iw * scale,
      ih * scale,
    );
  } else if (!r.back) drawPlate(g, w, h, { ...m, openTime: 0, wipe: 6 }, t);
  g.restore();
}
function takeAt(keys, p) {
  if (!keys.length) return [0, 0];
  const i = keys.findIndex((k) => k[0] >= p);
  if (i < 1) return keys[i < 0 ? keys.length - 1 : 0].slice(1);
  const a = keys[i - 1],
    b = keys[i],
    f = (p - a[0]) / (b[0] - a[0]);
  return [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}
function moveObject(m, w, h, phase, x, y, rot, pitch, roll) {
  const r = m.rig,
    turn = phase * r.turns * 2 * Math.PI,
    orbit = phase * r.freq * 2 * Math.PI;
  const [yaw, tilt] = takeAt(r.take, phase / m.duration);
  rot += (yaw * Math.PI) / 180;
  pitch += (tilt * Math.PI) / 180;
  if (r.axis === "y") rot += turn;
  if (r.axis === "x") pitch += turn;
  if (r.axis === "z") roll += turn;
  if (r.route !== "still") {
    x = dynamicX(m, w, h, phase);
    if (m.obj === "skin") rot += travelSign(r) * 1.36;
  }
  x += w * r.radius * 0.01 * Math.cos(orbit);
  y += h * 0.01 * (r.bob + r.radius * 0.45) * Math.sin(orbit);
  return { x, y, rot, pitch, roll };
}
function dynamicsPanel() {
  const r = mo.rig,
    skin = mo.obj === "skin";
  const btn = (id, label, icon = "") => B("dyn_" + id, label, icon, "mini");
  const controls = (...ks) =>
    ks.map((k) => cxRange("rig." + k, r[k], rigSpec[k])).join("");
  return `<div class="dynHead"><b>Движение</b><small>${mo.obj ? esc(moRow(mo.obj)[0]) : "Выбери модель"}</small>
  <div class="dynGrid">${btn("pull", "Бег с фоном", "image")}${btn("run", "Бег на месте", "play")}${btn("top", "Вращать сверху", "loop")}${btn("orbit", "По орбите", "target")}</div></div>
  ${!mo.obj ? btn("import", "Загрузить предмет", "plus") : !r ? btn("enable", "Настроить движение", "spark") : rigInspector(r, skin, btn, controls)}`;
}
function rigInspector(r, skin, btn, controls) {
  const options = (k, title, rows) => cxOptions("rig." + k, title, r[k], rows);
  return `<div class="dynTake">${B("dyn_record", "Записать поворот", "target", "primary mini")}<small>Зажми мышь на холсте и веди в стороны или вверх. Запись идёт с начала сцены.</small>
  ${r.take.length ? `<div class="between"><b>Дубль · ${(r.take.at(-1)[0] * mo.duration).toFixed(2)} с</b>${btn("clear", "Стереть")}</div>` : ""}${lastTake?.scene === mo ? btn("undo", "Вернуть прошлый дубль") : ""}</div>
  ${options("route", "Маршрут", [
    ["still", "На месте"],
    ["right", "Слева направо →"],
    ["left", "Справа налево ←"],
    ["pullR", "Тянуть фон →"],
    ["pullL", "Тянуть фон ←"],
  ])}
  ${
    isCurtain(r)
      ? `<div class="cxTiming stack">${options("style", "Переход", [
          ["pull", "Тащить полотно"],
          ["reveal", "Открывать кадр"],
        ])}
  ${options("back", "Полотно", [["", "Фон сцены"], ...stillKeys(), ...fxKeys("gifs")])}
  ${r.back ? "" : moSelect("sky", "Фон сцены", sceneSkies)}${cxFile("rig.back")}
  ${controls("edge", "offset")}</div>`
      : ""
  }
  ${skin ? moSelect("pose", "Действие", moPoses) + gripMenu() + (mo.pose === 3 ? "" : btn("equip", "Свой предмет в руку", "plus")) + (mo.hand && mo.pose !== 3 ? controls("hand") : "") : ""}
  ${moRange("size", "Масштаб", 1, 300, 1, "%")}
  ${r.route === "still" ? moRange("ox", "По горизонтали", -50, 150, 1, "%") : ""}${moRange("oy", "По вертикали", -50, 150, 1, "%")}
  ${options("axis", "Ось вращения", [
    ["y", "Y · вокруг себя"],
    ["x", "X · кувырок"],
    ["z", "Z · в плоскости"],
  ])}
  ${controls("turns", "bob", "radius", "freq")}
  ${moRange("speed", "Темп действия", 0.1, 4, 0.1, "×")}${timingControls()}${btn("off", "Отключить движение")}`;
}

let armedScene = null,
  rotationTake = null,
  lastTake = null;
function runner(m, pull, back = "") {
  if (!back && pull)
    back = m.gif || (m.photo?.startsWith("photo_") ? m.photo : "");
  const skin = m.obj === "skin";
  Object.assign(m, {
    obj: "skin",
    pose: pull ? 13 : 7,
    spin: 4,
    entry: 9,
    exitMode: 0,
    freeze: 0,
    yaw: 0,
    tilt: 0,
    roll: 0,
    size: pull ? 53 : 80,
    ox: 50,
    oy: pull ? 59 : 51,
    keys: [],
    burst: 0,
    hand: skin ? m.hand : db.customArt?.[m.obj] ? m.obj : "",
    rig: {
      ...newRig(),
      route: pull ? "pullR" : "still",
      take: skin && m.rig ? m.rig.take : [],
      offset: pull ? -7 : 0,
      back,
    },
  });
  if (pull)
    Object.assign(m, {
      sky: m.sky || 8,
      photo: "",
      gif: "",
      title: "",
      subtitle: "",
      duration: 2.4,
      hold: 0.25,
    });
  return m;
}
async function runTransition(capture = false) {
  const v = ed?.v,
    project = current();
  let back = "";
  edPause();
  if (capture) {
    if (!v?.videoWidth || v.readyState < 2)
      throw Error("Открой видео и выбери кадр на таймлайне");
    const c = document.createElement("canvas"),
      ratio = Math.min(1, 3840 / Math.max(v.videoWidth, v.videoHeight));
    c.width = Math.round(v.videoWidth * ratio);
    c.height = Math.round(v.videoHeight * ratio);
    c.getContext("2d").drawImage(v, 0, 0, c.width, c.height);
    const id = uid(),
      name = "Кадр · " + edStamp(v.currentTime);
    const blob = await new Promise((ok) => c.toBlob(ok, "image/png"));
    if (
      !blob ||
      !(
        await fetch("imports/" + id + ".picture", {
          method: "POST",
          body: blob,
        })
      ).ok
    )
      throw Error("Кадр не сохранился");
    back = "photo_" + id;
    (db.stills ??= {})[back] = { name, mime: "image/png" };
    save(true);
    if (project !== current() || ed?.v !== v) return;
  }
  openDesign(runner({ ...moDefaults }, true, back), 6);
}
async function dynamicAction(k) {
  if (k === "dyn_transition" || k === "dyn_capture")
    return runTransition(k === "dyn_capture");
  if (k === "dyn_equip") return $("#moHandFile").click();
  if (k === "dyn_import") return $("#moFile").click();
  if (k === "dyn_record") {
    if (!ForgeObjects.has(mo.obj)) return toast("Дождись загрузки модели");
    armedScene = armedScene === mo ? null : mo;
    $("#moCanvas").classList.toggle("armed", !!armedScene);
    fill("#moStatus", armedScene ? "Зажми мышь и поворачивай модель" : "");
    html(
      '[data-a="dyn_record"]',
      armedScene ? "Отменить запись" : "Записать поворот",
    );
    return;
  }
  if (k === "dyn_pull" || k === "dyn_run")
    runner(mo, k === "dyn_pull", mo.rig?.back);
  else if (!mo.obj) return toast("Сначала выбери модель слева");
  else if (k === "dyn_off") delete mo.rig;
  else if (k === "dyn_clear" || k === "dyn_undo") {
    const prev = mo.rig.take;
    mo.rig.take = k === "dyn_clear" ? [] : lastTake.take;
    lastTake = { scene: mo, take: prev };
  } else {
    mo.rig ??= newRig();

    Object.assign(mo, { freeze: 0, spin: 4, burst: 0, entry: 9, exitMode: 0 });
    if (k === "dyn_top" || k === "dyn_orbit") {
      const top = k === "dyn_top";
      Object.assign(mo, {
        size: top ? 32 : 42,
        ox: 50,
        oy: top ? 20 : 50,
        keys: [],
      });
      Object.assign(mo.rig, {
        route: "still",
        turns: top ? 0.55 : 0.35,
        bob: top ? 2 : 0,
        radius: top ? 0 : 23,
        freq: 0.45,
        axis: "y",
      });
    }
  }
  moPane = 6;
  moUpdate();
}
function cancelRecording() {
  armedScene = null;
  if (rotationTake) {
    rotationTake.abort.abort();
    rotationTake.scene.rig.take = rotationTake.previous;
    rotationTake.scene.freeze = rotationTake.freeze;
    rotationTake = null;
  }
}
function beginRecording(c, e) {
  if (e.button !== 0 || rotationTake) return;
  e.preventDefault();
  c.setPointerCapture(e.pointerId);
  armedScene = null;
  const abort = new AbortController(),
    options = { signal: abort.signal };
  rotationTake = {
    scene: mo,
    previous: mo.rig.take,
    freeze: mo.freeze,
    abort,
    yaw: 0,
    tilt: 0,
  };
  mo.rig.take = [[0, 0, 0]];
  mo.freeze = 0;
  moRestart();
  const box = c.getBoundingClientRect();
  c.addEventListener(
    "pointermove",
    (v) => {
      if (v.pointerId !== e.pointerId) return;
      rotationTake.yaw = clamp(
        ((v.clientX - e.clientX) / box.width) * 540,
        -3600,
        3600,
      );
      rotationTake.tilt = clamp(
        ((v.clientY - e.clientY) / box.height) * 210,
        -180,
        180,
      );
    },
    options,
  );
  c.addEventListener(
    "pointerup",
    () => sampleRotation(performance.now(), true),
    options,
  );
  c.addEventListener(
    "pointercancel",
    () => {
      cancelRecording();
      moUpdate();
    },
    options,
  );
  window.addEventListener(
    "blur",
    () => sampleRotation(performance.now(), true),
    options,
  );
}
function sampleRotation(now, end = false) {
  if (!rotationTake) return false;
  const p = clamp((now - moStart) / (mo.duration * 1000), 0, 1),
    a = mo.rig.take;
  const final = end || p === 1;
  if (
    p > a.at(-1)[0] &&
    (final || p - a.at(-1)[0] >= Math.max(1 / 598, 1 / (mo.duration * 30)))
  )
    a.push([p, rotationTake.yaw, rotationTake.tilt]);
  fill("#moStatus", "● Запись  " + (p * mo.duration).toFixed(2) + " с");
  if (!final) return false;
  lastTake = { scene: mo, take: rotationTake.previous };
  rotationTake.abort.abort();
  rotationTake = null;
  moUpdate();
  toast("Дубль сохранён · можно просмотреть или перезаписать");
  return true;
}
function previewSkin() {
  const c = document.createElement("canvas"),
    g = c.getContext("2d");
  c.width = c.height = 64;
  const rect = (x, y, w, h, ink) => {
    g.fillStyle = ink;
    g.fillRect(x, y, w, h);
  };
  rect(0, 0, 32, 16, "#302238");
  rect(8, 10, 8, 5, "#f1ba9c");
  rect(9, 11, 2, 2, "#42183e");
  rect(13, 11, 2, 2, "#42183e");
  rect(0, 8, 32, 2, "#b82779");
  for (const [x, y] of [
    [0, 16],
    [16, 48],
    [40, 16],
    [32, 48],
  ]) {
    rect(x, y, 16, 16, "#544374");
    rect(
      x,
      y + 12,
      16,
      4,
      (y === 16 && x === 40) || x === 32 ? "#edb08b" : "#1d1b32",
    );
    rect(x, y + 10, 16, 2, "#ee438e");
  }
  rect(16, 16, 24, 16, "#643562");
  rect(16, 20, 24, 2, "#b82779");
  rect(23, 22, 2, 4, "#fe73bc");
  rect(25, 22, 2, 2, "#fe73bc");
  return c.toDataURL();
}

// Estimate the key color from the border. Only erase the connected outside
// region, so that a white gem inside a dark outline survives white keying.
function keyBackground(data, w, h, mode, tolerance, feather) {
  let white = 0,
    blue = 0,
    edges = 0,
    sum = [0, 0, 0];
  function border(fn) {
    for (let i = 0; i < w; i++) {
      fn(i);
      fn((h - 1) * w + i);
    }
    for (let y = 1; y < h - 1; y++) {
      fn(y * w);
      fn(y * w + w - 1);
    }
  }
  border((j) => {
    edges++;
    const i = 4 * j,
      r = data[i],
      g = data[i + 1],
      b = data[i + 2];
    if (data[i + 3] < 120) return;
    if (Math.min(r, g, b) > 210) white++;
    if (b > 100 && b - r > 65 && b - g > 25) {
      blue++;
      sum[0] += r;
      sum[1] += g;
      sum[2] += b;
    }
  });
  const key =
    mode === "auto"
      ? Math.max(white, blue) < edges * 0.33
        ? "none"
        : blue > white
          ? "blue"
          : "white"
      : mode;
  if (key === "none") return key;
  const [r, g, b] =
    key === "white"
      ? [255, 255, 255]
      : blue
        ? sum.map((v) => v / blue)
        : [0, 0, 255];
  const queue = new Uint32Array(w * h),
    visited = new Uint8Array(w * h);
  let head = 0,
    tail = 0;
  function add(j) {
    if (visited[j]) return;
    visited[j] = 1;
    const i = j * 4;
    const d = Math.max(
      Math.abs(data[i] - r),
      Math.abs(data[i + 1] - g),
      Math.abs(data[i + 2] - b),
    );
    if (data[i + 3] && d > tolerance + feather) return;
    data[i + 3] *= d <= tolerance ? 0 : (d - tolerance) / Math.max(1, feather);
    queue[tail++] = j;
  }
  border(add);
  while (head < tail) {
    const j = queue[head++];
    if (j >= w) add(j - w);
    if (j < w * (h - 1)) add(j + w);
    if (j % w) add(j - 1);
    if (j % w < w - 1) add(j + 1);
  }
  return key;
}
async function cutoutDialog(file, equip) {
  const bitmap = await createImageBitmap(file);
  const W = bitmap.width,
    H = bitmap.height;
  if (Math.max(W, H) > 4096) {
    bitmap.close();
    throw Error("До 4096 пикселей по стороне");
  }
  const source = document.createElement("canvas");
  source.width = W;
  source.height = H;
  source.getContext("2d").drawImage(bitmap, 0, 0);
  bitmap.close();
  modal(
    "Свой предмет",
    `<div class="cutPreview"><div><canvas id="keyBefore"></canvas><small>${esc(file.name)} · ${W} × ${H}</small></div>
    <div><canvas id="keyAfter"></canvas><small id="keyLabel"></small></div></div>
    <label>Убрать фон<select id="keyMode"><option value="auto">Автоматически</option><option value="white">Белый</option><option value="blue">Синий</option><option value="none">Сохранить фон</option></select></label>
    <label class="mRange">Допуск<output>40</output><input type="range" min="0" max="160" value="40" id="keyTolerance"></label>
    <label class="mRange">Мягкость края<output>16</output><input type="range" min="0" max="80" value="16" id="keyFeather"></label>
    <small>Будут удалены только области, связанные с краями. Для полноценной 3D-модели импортируй GLB. Картинка получит пиксельную толщину.</small>
    <button id="keyApply" class="primary">Добавить в мои модели</button>`,
  );
  const before = $("#keyBefore"),
    after = $("#keyAfter"),
    apply = $("#keyApply");
  const scale = Math.min(1, 640 / Math.max(W, H));
  before.width = after.width = Math.max(1, Math.round(W * scale));
  before.height = after.height = Math.max(1, Math.round(H * scale));
  before.getContext("2d").drawImage(source, 0, 0, before.width, before.height);
  function paint(c, original) {
    const g = c.getContext("2d", { willReadFrequently: true }),
      w = c.width,
      h = c.height;
    g.clearRect(0, 0, w, h);
    g.drawImage(original, 0, 0);
    const img = g.getImageData(0, 0, w, h);
    const type = keyBackground(
      img.data,
      w,
      h,
      $("#keyMode").value,
      +$("#keyTolerance").value,
      +$("#keyFeather").value,
    );
    g.putImageData(img, 0, 0);
    fill(
      "#keyLabel",
      { none: "Фон сохранён", blue: "Убран синий", white: "Убран белый" }[type],
    );
    return img.data;
  }
  for (const el of [$("#keyMode"), $("#keyTolerance"), $("#keyFeather")])
    el.oninput = () => {
      if (el.type === "range") el.previousElementSibling.textContent = el.value;
      paint(after, before);
    };
  paint(after, before);
  apply.onclick = async () => {
    apply.disabled = true;
    try {
      const out = document.createElement("canvas");
      out.width = W;
      out.height = H;
      const data = paint(out, source);
      let l = W,
        r = -1,
        t = H,
        b = -1;
      for (let j = 0; j < W * H; j++)
        if (data[j * 4 + 3] >= 90) {
          const x = j % W,
            y = Math.floor(j / W);
          l = Math.min(l, x);
          r = Math.max(r, x);
          t = Math.min(t, y);
          b = Math.max(b, y);
        }
      if (r < l)
        throw Error("Весь предмет исчез. Уменьши допуск или сохрани фон.");
      const trim = document.createElement("canvas");
      trim.width = r - l + 1;
      trim.height = b - t + 1;
      trim.getContext("2d").drawImage(out, -l, -t);
      const blob = await new Promise((ok) => trim.toBlob(ok, "image/png"));
      if (!apply.isConnected) return;
      if (!blob) throw Error("Не удалось подготовить PNG");
      await moImport(
        new File([blob], file.name.replace(/\.[^.]+$/, "") + ".png", {
          type: "image/png",
        }),
        false,
        true,
        equip,
      );
      if (apply.isConnected) closePop();
    } catch (e) {
      apply.disabled = false;
      fill("#keyLabel", e.message);
    }
  };
}
