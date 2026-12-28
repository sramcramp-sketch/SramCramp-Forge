"use strict";
let drawing = false;
const cxOptions = (key, label, value, rows) =>
  `<label>${label}<select data-cx="${key}">${rows.map(([k, name]) => `<option value="${esc(String(k))}" ${k === value ? "selected" : ""}>${esc(name)}</option>`).join("")}</select></label>`;
const cxRange = (k, v, [label, min, max, step = 1]) =>
  `<label class="mRange">${label}<output>${v}</output><input type="range" min="${min}" max="${max}" step="${step}" value="${v}" data-cx="${k}"></label>`;
const cxFile = (key, sound = false, gif = false) =>
  `<label class="cxFile">${I("folder")} ${sound ? "Свой звук" : gif ? "Загрузить GIF" : "Фото или GIF"}<input type="file" data-upload="${key}" accept="${sound ? "audio/*" : gif ? "image/gif" : "image/gif,image/png,image/webp,image/jpeg"}"></label>`;
function timingControls() {
  return `<div class="cxTiming"><div class="between"><b>Время сцены</b><small id="cxTotal">${sceneLength(mo)} с</small></div>
  <div class="mPair"><label>Анимация, с<input type="number" step=".05" min=".2" max="90" value="${mo.duration}" data-cx="duration"></label><label>Статика, с<input type="number" step=".05" min="0" max="60" value="${mo.hold || 0}" data-cx="hold"></label></div>
  <small>При удержании выход добавляется в конце.</small></div>`;
}
function cueControls() {
  const b = mo.track;
  return `${
    b
      ? `${B("gl_convert", "В конструктор полосы", "flag", "mini primary")}<div class="between"><b>Полоса целей</b>${Q("cx_off", "trash", "Убрать полосу")}</div>
    <label>Заголовок<input data-mo="title" maxlength="500" value="${esc(mo.title)}"></label>
    <div class="mPair"><label>Полоса<input type="color" data-mo="accent" value="${mo.accent}"></label><label>Подложка<input type="color" data-cx="track.bg" value="${b.bg}"></label></div>
    <div class="cxRail">${b.nodes.map((c, i) => `<button data-a="cx_seek:${i}" style="left:${c.pos}%" title="${cueStart(mo, c).toFixed(2)} с">${i + 1}</button>`).join("")}</div>
    ${b.nodes
      .map((c, i) => {
        const key = "track.nodes." + i + ".";
        return `<details class="cxNode" ${i === 0 ? "open" : ""}><summary>${i + 1} · <span>${esc(c.text || "Этап")}</span><small>${cueStart(mo, c).toFixed(2)} с</small></summary>
        <div class="stack"><div class="row"><input aria-label="Подпись этапа" maxlength="48" data-cx="${key}text" value="${esc(c.text)}">${b.nodes.length > 1 ? Q("cx_remove:" + i, "trash", "Убрать этап") : ""}</div>
        ${cxRange(key + "pos", c.pos, ["Позиция, %", 0, 100])}
        ${cxOptions(key + "media", "Изображение", c.media, [["", "Без значка"], ...emblemKeys(), ...fxKeys("gifs"), ...stillKeys(), ...Object.entries(stillIcons).map(([k, a]) => ["icon_" + k, a[0]])])}
        ${cxFile(key + "media")}${cxOptions(key + "sound", "При появлении", c.sound, soundKeys())}${cxFile(key + "sound", true)}${cxOptions(
          key + "flash",
          "Вспышка",
          c.flash || "",
          [
            ["", "Нет"],
            ["green", "Зелёная"],
            ["red", "Красная"],
          ],
        )}</div></details>`;
      })
      .join("")}
    ${b.nodes.length < 8 ? B("cx_add", "Добавить этап", "plus", "mini") : ""}
    ${B("cx_space", "Распределить равномерно", "loop", "mini ghost")}
    ${cxRange("track.x", b.x, ["Начало X, %", 0, 100])}${cxRange("track.y", b.y, ["Высота Y, %", 0, 100])}
    ${cxRange("track.width", b.width, ["Длина, %", 10, 95])}${cxRange("track.size", b.size, ["Значки, %", 3, 22])}`
      : B("cx_track", "Добавить полосу целей", "plus", "mini on")
  }
    <b>Медиа сцены</b>${cxOptions("gif", "GIF вместо фото", mo.gif || "", [["", "Без GIF"], ...fxKeys("gifs")])}${cxFile("gif", false, true)}
    ${mo.gif ? moRange("pSize", "Размер GIF", 2, 220) + moRange("px", "Позиция X", 0, 100) + moRange("py", "Позиция Y", 0, 100) : ""}
    ${cxOptions("cueSound", "Звук при входе", mo.cueSound || "", soundKeys())}${cxFile("cueSound", true)}
    ${cxRange("gain", mo.gain ?? 75, ["Громкость, %", 0, 100])}
    ${B("cx_listen", "Проиграть со звуком", "sound", "mini")}<small>Звук сохраняется при экспорте видео в таймлайне.</small>`;
}
function dustControls() {
  const p = mo.dust;
  return `<div class="cxChoices">${["Искры", "Снег", "Звёзды", "Разлёт"].map((n, i) => B("cx_dust:" + i, n, "", "mini")).join("")}</div>${
    p
      ? `
    <div class="between"><b>Частицы</b>${Q("cx_clear", "trash", "Убрать частицы")}</div>
    <div class="mPair"><label>Цвет<input type="color" data-cx="dust.ink" value="${p.ink}"></label>
    ${cxOptions(
      "dust.shape",
      "Форма",
      p.shape,
      ["Квадрат", "Круг", "Звезда", "Луч"].map((n, i) => [i, n]),
    )}</div>
    ${B("cx_draw", drawing ? "Завершить рисование" : "Рисовать траекторию", "pen", "mini " + (drawing ? "on" : ""))}
    ${p.path.length ? B("cx_path", "Стереть траекторию", "loop", "mini") : ""}
    <small>Проведи по кадру. Вылет частиц повторит линию за заданное время.</small>
    ${Object.entries(particleSpecs)
      .filter(([k]) => !p.path.length || !["x", "y"].includes(k))
      .map(([k, s]) => cxRange("dust." + k, p[k], s))
      .join("")}`
      : "<small>Выбери эффект, чтобы настроить вылет или нарисовать путь.</small>"
  }`;
}
async function cxAction(k, x) {
  const b = mo.track;
  switch (k) {
    case "cx_presets":
      return (
        modal(
          "Сцены",
          `<div class="cxRecipes">${recipes.map(([n, s, fn], i) => `<button data-a="cx_use:${i}"><canvas width="360" height="202" data-recipe="${i}"></canvas><b>${n}</b><small>${s}</small></button>`).join("")}</div>`,
        ),
        previewRecipes()
      );
    case "cx_use":
      closePop();
      mo = recipes[+x][2]();
      moPane = mo.track ? 4 : 0;
      break;
    case "cx_track":
      mo.track = defaultTrack();
      break;
    case "cx_off":
      delete mo.track;
      break;
    case "cx_remove":
      if (b.nodes.length > 1) b.nodes.splice(+x, 1);
      break;
    case "cx_seek":
      pausePose(Math.min(mo.duration, cueStart(mo, b.nodes[+x]) + 0.26));
      {
        const panel = $$(".cxNode")[+x];
        panel.open = true;
        panel.scrollIntoView({ block: "nearest" });
      }
      return;
    case "cx_add":
      if (b.nodes.length === 8) return;
      b.nodes.push({
        text: "Этап " + (b.nodes.length + 1),
        media: "piston",
        sound: "",
        pos: 90,
      });
    // Spread new markers to avoid overlap.
    case "cx_space":
      b.nodes.forEach(
        (c, i) =>
          (c.pos = Math.round((100 * (i + 0.35)) / (b.nodes.length - 0.3))),
      );
      break;
    case "cx_listen":
      return listenScene();
    case "cx_dust":
      mo.dust = plume(
        [
          {},
          {
            shape: 1,
            y: 0,
            speed: 14,
            flow: 3,
            life: 5,
            gravity: 8,
            spread: 110,
            direction: 90,
            ink: "#defaff",
          },
          { shape: 2, spread: 360, ink: "#e1afff" },
          { shape: 3, gravity: 0, spread: 360, speed: 95, ink: "#ff5364" },
        ][+x],
      );
      break;
    case "cx_clear":
      delete mo.dust;
      drawing = false;
      break;
    case "cx_path":
      mo.dust.path = [];
      break;
    case "cx_draw":
      drawing = !drawing;
      return moUpdate(false);
  }
  moUpdate();
}
async function previewRecipes() {
  for (const canvas of $$("[data-recipe]")) {
    const m = recipes[+canvas.dataset.recipe][2]();
    await ensureScene(m);
    if (!canvas.isConnected) return;
    drawMotion(
      canvas.getContext("2d"),
      360,
      202,
      m,
      m.track ? 2.9 : 1.04,
      sceneLength(m),
    );
  }
}
function drawTrail(c, e) {
  const b = c.getBoundingClientRect(),
    p = mo.dust;
  p.path = [];
  p.flow ||= 1;
  c.setPointerCapture(e.pointerId);
  c.onpointermove = (v) => {
    const point = [
      (v.clientX - b.left) / b.width,
      (v.clientY - b.top) / b.height,
    ].map((n) => Math.round(clamp(n, 0, 1) * 1000) / 10);
    if (p.path.length < 256) p.path.push(point);
    moTime = Math.min(mo.duration, p.delay + p.flow * 0.8);
  };
  c.onpointermove(e);
  c.onlostpointercapture = () => {
    c.onpointermove = null;
    drawing = false;
    moUpdate();
  };
}
function setCx(path, v) {
  const keys = path.split("."),
    key = keys.pop(),
    o = keys.reduce((a, k) => a[k], mo);
  o[key] = v;
  if (path === "actor.back") mo.actor.set = 8;
  if (path === "gif" && v) mo.photo = "";
  moRemember();
}
function cxInput(el) {
  const key = el.dataset.cx;
  if (!key) return;
  if (el.type === "number" && el.value === "") return;
  let v = el.value;
  if (["range", "number"].includes(el.type)) v = clamp(+v, +el.min, +el.max);
  if (key === "dust.shape") v = +v;
  if (key === "duration" && mo.keys?.length)
    mo.keys = mo.keys.map((k) => ({ ...k, t: (k.t * v) / mo.duration }));
  setCx(key, v);
  if (el.type === "range") el.previousElementSibling.textContent = v;
  if (key === "duration" || key === "hold") {
    mo.freeze = 0;
    const stop = $('[data-mo="freeze"]');
    if (stop) {
      stop.value = 0;
      stop.max = mo.duration;
      stop.previousElementSibling.textContent = "0 с";
    }
    syncClock();
    moRemember();
  }
  if (key.endsWith(".text"))
    el.closest("details").querySelector("summary span").textContent = v;
  if (key.endsWith(".pos")) {
    const i = +key.split(".")[2];
    el.closest("details").querySelector("summary small").textContent =
      cueStart(mo, mo.track.nodes[i]).toFixed(2) + " с";
    $(".cxRail").children[i].style.left = v + "%";
    pausePose(Math.min(mo.duration, cueStart(mo, mo.track.nodes[i]) + 0.28));
  }
}
async function cxUpload(el) {
  const file = el.files[0],
    key = el.dataset.upload,
    m = mo;
  if (!file) return;
  if (file.size > 15 * 1048576) throw Error("Файл больше 15 МБ");
  const sound = key.toLowerCase().endsWith("sound"),
    gif = file.type === "image/gif",
    id = uid();
  if (sound) {
    const ctx = new AudioContext();
    try {
      await ctx.decodeAudioData(await file.arrayBuffer());
    } finally {
      await ctx.close();
    }
  } else if (gif) {
    const loop = await decodeLoop(file);
    loop.frames.forEach((f) => f.image.close());
  } else {
    if (
      key === "gif" ||
      !["image/png", "image/jpeg", "image/webp"].includes(file.type)
    )
      throw Error("Проверь формат изображения");
    const bmp = await createImageBitmap(file);
    const pixels = bmp.width * bmp.height;
    bmp.close();
    if (pixels > 36000000) throw Error("Максимум 36 мегапикселей");
  }
  const info = { key: id, type: sound ? "sounds" : "gifs", name: file.name };
  const url = sound || gif ? fxURL(info) : "imports/" + id + ".picture";
  if (!(await fetch(url, { method: "POST", body: file })).ok)
    throw Error("Ошибка импорта");
  if (sound || gif) {
    (db.fxFiles ??= []).push(info);
    fxImports.push({ ...info, url, file });
  } else
    (db.stills ??= {})["photo_" + id] = { name: file.name, mime: file.type };
  save(true);
  if (m === mo && el.isConnected) {
    setCx(key, sound || gif ? id : "photo_" + id);
    refreshCx(el);
  }
}
function refreshCx(el) {
  if (page === "goals") {
    pausePose(mo.duration);
    return goalRefresh();
  }
  const scroll = $(".moControls").scrollTop,
    open = $$(".cxNode").map((e) => e.open);
  moUpdate();
  $$(".cxNode").forEach((e, i) => (e.open = !!open[i]));
  $(".moControls").scrollTop = scroll;
}
function syncClock() {
  moTime = Math.min(moTime, sceneLength(mo));
  $("#moScrub").max = sceneLength(mo);
  fill("#cxTotal", sceneLength(mo) + " с");
  paintKeys();
}
document.addEventListener("change", (e) => {
  const el = e.target;
  if (el.dataset.upload) cxUpload(el).catch((e) => toast(e.message));
  if (el.dataset.cx) {
    if (el.type === "number") {
      el.value = mo[el.dataset.cx] ?? 0;
      moRestart();
    }
    if (el.tagName === "SELECT") refreshCx(el);
    else if (
      el.dataset.cx.endsWith(".pos") ||
      el.dataset.cx.startsWith("dust.")
    )
      moRestart();
  }
});
