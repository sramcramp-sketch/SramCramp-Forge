"use strict";
const sceneSkies = [
  "Прозрачный",
  "Багровая кузня",
  "Полярная волна",
  "Сетка чертежа",
  "Золотые осколки",
  "Млечный путь",
  "Закат в саванне",
  "Красный горизонт",
  "Звёздный коридор",
  ...scapes.map(([name]) => name),
];
const slideModes = [
  "Снизу",
  "Слева",
  "Из центра",
  "По диагонали",
  "Шторки",
  "Наплыв",
  "Сразу",
  "Пиксельная волна",
  "Полосы навстречу",
];
const artPixels = new Map(),
  picCache = new Map();
let picText = "",
  picGroup = "Иконки",
  picFrame,
  picFromMotion = false;
function flatSource(key) {
  if (key === "sky5") return "moonless_golf.webp";
  if (key === "sky6") return "dikhololo_sunset.webp";
  if (key.startsWith("icon_")) return stillIcons[key.slice(5)]?.[1];
  if (key.startsWith("photo_") && db.stills?.[key])
    return "imports/" + key.slice(6) + ".picture";
  if (key.startsWith("tex_")) return models3D[key.slice(4)]?.[2];
}
function flatLabel(key) {
  if (!key) return "";
  if (key.startsWith("icon_")) return stillIcons[key.slice(5)]?.[0];
  if (key.startsWith("photo_")) return db.stills?.[key]?.name;
  if (key.startsWith("tex_")) return models3D[key.slice(4)]?.[0];
  return "";
}
async function loadPicture(key) {
  if (!key) return;
  if (picCache.has(key)) return picCache.get(key);
  const promise = (async () => {
    const src = flatSource(key);
    if (!src) throw Error("Картинка недоступна");
    let img = new Image(),
      url = "";
    try {
      if (src.startsWith("imports/")) {
        const r = await fetch(src);
        if (!r.ok) throw Error("Нет файла картинки");
        url = URL.createObjectURL(
          new Blob([await r.arrayBuffer()], { type: db.stills[key].mime }),
        );
        img.src = url;
      } else img.src = src;
      await img.decode();
      artPixels.set(key, img);
      return img;
    } finally {
      if (url) URL.revokeObjectURL(url);
    }
  })();
  picCache.set(key, promise);
  try {
    return await promise;
  } catch (e) {
    picCache.delete(key);
    throw e;
  }
}
async function ensureScene(m) {
  if(m.world)return prepareWorld17(m.world);if(m.info17?.photo)await loadPicture(m.info17.photo);
  if(m.hud){await prepareHUD(m.hud);return []}
  const [clips] = await Promise.all([
    ensurePerformer(m),
    m.actor?.prop ? ensureObj(m.actor.prop) : null,
    ...eventImages(m).map(loadEventImage),
    humanoid(m.obj) && m.hand ? ensureObj(m.hand) : null,
    m.sky >= 5 && m.sky <= 6 ? loadPicture("sky" + m.sky) : null,
    m.photo ? loadPicture(m.photo) : null,
  ]);
  return clips;
}
function drawPlate(g, w, h, m, t) {
  const index = m.sky;
  if (!index) return;
  const q = m.wipe === 6 || !m.openTime ? 1 : moEase(t / m.openTime);
  if (q <= 0) return;
  g.save();
  g.globalAlpha *= m.strength / 100;
  g.beginPath();
  switch (m.wipe) {
    case 0:
      g.rect(0, (1 - q) * h, w, q * h);
      break;
    case 1:
      g.rect(0, 0, w * q, h);
      break;
    case 2:
      g.arc(w / 2, h / 2, 0.501 * Math.hypot(w, h) * q, 0, Math.PI * 2);
      break;
    case 3:
      g.moveTo(0, 0);
      g.lineTo(1.3 * q * w, 0);
      g.lineTo((1.3 * q - 0.3) * w, h);
      g.lineTo(0, h);
      break;
    case 4:
      for (let i = 0; i < 10; i++) g.rect((i * w) / 10, 0, w * 0.1 * q + 1, h);
      break;
    case 7: {
      const cols = 23,
        rows = 13;
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < cols; i++) {
          let d =
            (i / cols) * 0.52 +
            (j / rows) * 0.2 +
            ((i * 71 + j * 53) % 17) / 90;
          const p = clamp((q - d) * 9, 0, 1);
          if (p)
            g.rect(
              (i * w) / cols,
              (j * h) / rows,
              (w / cols + 1) * p,
              h / rows + 1,
            );
        }
      break;
    }
    case 8: {
      for (let i = 0; i < 12; i++) {
        const d = moEase(clamp((q - i * 0.02) * 1.31, 0, 1));
        g.rect(i % 2 ? w * (1 - d) : 0, (i * h) / 12, w * d, h / 12 + 1);
      }
      break;
    }
    default:
      g.rect(0, 0, w, h);
      if (m.wipe === 5) g.globalAlpha *= q;
  }
  g.clip();
  const drift = m.drift ? (t * m.drift) / 100 : 0;
  const themes = [
    null,
    ["#0c0910", "#6d1027", "#ff335d"],
    ["#081534", "#005a70", "#44ffde"],
    ["#080e20", "#263878", "#82abff"],
    ["#16111b", "#572b1e", "#ffb142"],
  ];
  if (index >= 9) landscape(g, w, h, drift, index - 9);
  else if (index === 7 || index === 8) drawHorizon(g, w, h, drift, index === 8);
  else if (index >= 5) {
    const img = artPixels.get("sky" + index);
    if (img) {
      let k = Math.max(w / img.width, h / img.height) * 1.23,
        bw = img.width * k,
        bh = img.height * k;
      g.drawImage(
        img,
        (w - bw) * (0.5 + Math.sin(drift * 0.47) * 0.44),
        (h - bh) * (index === 5 ? 0.26 : 0.48),
        bw,
        bh,
      );
    } else {
      g.fillStyle = "#10121b";
      g.fillRect(0, 0, w, h);
    }
  } else {
    const [dark, mid, ink] = themes[index],
      size = Math.max(w, h);
    const grad = g.createRadialGradient(
      w * (0.6 + 0.26 * Math.cos(drift)),
      h * 1.14,
      0,
      w * 0.62,
      h * 0.88,
      size * 0.89,
    );
    grad.addColorStop(0, mid);
    grad.addColorStop(1, dark);
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = ink;
    g.fillStyle = ink;
    if (index === 3) {
      g.save();
      g.globalAlpha *= 0.25;
      g.lineWidth = Math.max(0.6, w / 1200);
      const cell = Math.max(9, w / 23);
      g.beginPath();
      for (let x = (drift * cell) % cell; x < w; x += cell) {
        g.moveTo(x, 0);
        g.lineTo(x, h);
      }
      for (let y = 0; y < h; y += cell) {
        g.moveTo(0, y);
        g.lineTo(w, y);
      }
      g.stroke();
      g.lineWidth = 2;
      g.beginPath();
      g.arc(w * 0.81, h * 0.56, h * 0.31, drift, drift + 5.25);
      g.stroke();
      g.restore();
    }
    if (index === 2) {
      g.save();
      g.globalAlpha *= 0.14;
      for (let j = 0; j < 20; j++) {
        g.beginPath();
        g.moveTo(0, h * 0.62);
        g.bezierCurveTo(
          w * 0.37,
          h * (0.18 + Math.sin(drift + j * 0.03) * 0.24),
          w * 0.68,
          h * (1.38 - j * 0.014),
          w,
          h * (0.45 + 0.32 * Math.cos(drift + j * 0.05)),
        );
        g.lineWidth = h * 0.002;
        g.stroke();
      }
      g.restore();
    }
    if (index === 4) {
      for (let i = 0; i < 32; i++) {
        let x = w * ((Math.sin(i * 12.2) + 1) * 0.5),
          y = h * ((i * 0.631 + drift * 0.064) % 1),
          s = h * (0.013 + 0.09 * Math.sin(i * 5) ** 2);
        g.save();
        g.translate(x, y);
        g.rotate(i * 9 + drift * (i % 2 ? 0.24 : -0.15));
        g.globalAlpha *= 0.09 + 0.13 * (1 - Math.cos(i * 7));
        g.beginPath();
        g.moveTo(-s, -s * 0.55);
        g.lineTo(s * 0.8, -s * 0.25);
        g.lineTo(s * 0.38, s * 1.65);
        g.closePath();
        g.fill();
        g.restore();
      }
    }
    if (index === 1) {
      g.save();
      g.globalAlpha *= 0.1;
      for (let i = 0; i < 8; i++) {
        let x = ((i / 8 + drift * 0.025) % 1) * w;
        g.beginPath();
        g.moveTo(x, h);
        g.lineTo(x + w * 0.24, 0);
        g.lineTo(x + w * 0.26, 0);
        g.lineTo(x + w * 0.06, h);
        g.fill();
      }
      g.restore();
    }
    for (let n = 0; n < 62; n++) {
      const a = n * 84.93,
        depth = 0.4 + 0.6 * Math.sin(a) ** 2;
      g.save();
      g.globalAlpha *= depth * 0.65;
      g.translate(
        (0.5 + 0.49 * Math.cos(a * 1.43)) * w,
        h * (1 - ((n * 0.618 + drift * 0.12 * depth) % 1)),
      );
      g.rotate(a + drift);
      let r = h * (index === 4 ? 0.015 : 0.004) * depth;
      g.fillRect(-r / 2, -r / 2, r, r * (index === 1 ? 2 : 1));
      g.restore();
    }
  }
  if (m.shadeBg) {
    g.fillStyle = "rgba(5,5,11," + m.shadeBg / 100 + ")";
    g.fillRect(0, 0, w, h);
  }
  g.restore();
}
function drawStill(g, w, h, m, t) {
  const img = artPixels.get(m.photo);
  if (!img) return;
  const q = !m.picIn || !m.enter ? 1 : moEase(t / m.enter);
  g.save();
  g.translate(
    (w * m.px) / 100,
    (h * m.py) / 100 + (m.picIn === 2 ? (1 - q) * h : 0),
  );
  g.rotate((m.pAngle * Math.PI) / 180);
  const z =
    ((Math.min(w / img.width, h / img.height) * m.pSize) / 100) *
    (m.picIn === 1 ? q : 1);
  if (m.picIn === 3) g.globalAlpha *= q;
  g.imageSmoothingEnabled = img.naturalWidth > 80;
  g.drawImage(
    img,
    (-img.width * z) / 2,
    (-img.height * z) / 2,
    img.width * z,
    img.height * z,
  );
  g.restore();
}
function picChoices() {
  if (picGroup === "Мои") return Object.keys(db.stills || {}).reverse();
  if (picGroup === "Предметы")
    return Object.keys(models3D)
      .filter((k) => typeof models3D[k][2] === "string" && k !== "mace")
      .map((k) => "tex_" + k);
  if (picGroup === "Избранное") return db.picFav || [];
  return Object.keys(stillIcons).map((k) => "icon_" + k);
}
function picTiles() {
  const items = picChoices().filter((k) =>
    flatLabel(k)?.toLowerCase().includes(picText.toLowerCase()),
  );
  return (
    items
      .map(
        (k) =>
          `<article class="stillTile"><div class="between"><b>${esc(flatLabel(k))}</b>${B("pic_fav:" + k, "", "star", "mini ghost " + (db.picFav?.includes(k) ? "gold" : ""), "Избранное")}</div><button class="stillArt" data-a="pic_view:${k}"><img alt="" data-pic="${k}" loading="lazy" ${k.startsWith("photo_") ? "" : `src="${flatSource(k)}"`}></button><div class="tools">${B("pic_add:" + k, "В монтаж", "plus", "mini grow")}${Q("pic_edit:" + k, "pen", "Поместить в редактор")}${Q("pic_get:" + k, "dl", "Скачать картинку")}</div></article>`,
      )
      .join("") || empty("Пока пусто. Загрузи картинку или измени поиск.")
  );
}
function picturesPage() {
  const plates = picGroup === "Фоны";
  return `<div class="between"><div><h2>${plates ? "Фоны для глав" : "Картинки и наклейки"}</h2><small>${plates ? "Добавляй текст, скин или картинку поверх фона. Переход и скорость настраиваются в редакторе." : "Статичные картинки с исходной прозрачностью. Перо открывает редактор."}</small></div>
 <div class="tools">${!plates ? `<input type="search" id="picSearch" placeholder="Поиск картинок" value="${esc(picText)}">` : ""}${B("pic_import", "Загрузить", "folder", "primary mini")}<input type="file" id="picFile" hidden multiple accept="image/png,image/webp,image/jpeg"></div></div>
 <div class="wrap">${["Иконки", "Предметы", "Фоны", "Мои", "Избранное"].map((k) => B("pic_mode:" + k, k, k === "Фоны" ? "image" : "", "mini " + (k === picGroup ? "on" : ""))).join("")}${B("nav:motion", "В редактор", "pen", "mini ghost")}</div>
 ${
   plates
     ? `<div class="plateGrid">${sceneSkies
         .slice(1)
         .map(
           (n, i) =>
             `<article class="stillTile"><button class="platePreview" data-a="pic_sky:${i + 1}"><canvas data-plate="${i + 1}" width="560" height="315"></canvas></button><div class="between"><div><b>${n}</b><br><small>${i >= 4 && i <= 5 ? "Poly Haven · CC0" : "Forge · анимация"}</small></div><div class="tools">${B("pic_sky:" + (i + 1), "В редактор", "pen", "mini")}${Q("pic_bgLayer:" + (i + 1), "plus", "Добавить фоном в монтаж")}</div></div></article>`,
         )
         .join("")}</div>`
     : `<div class="stillGrid">${picTiles()}</div>`
 }`;
}
function picPopulate() {
  for (const img of $$('img[data-pic^="photo_"]'))
    loadPicture(img.dataset.pic)
      .then((src) => {
        if (img.isConnected)
          img.src = src.src.startsWith("blob:")
            ? "imports/" + img.dataset.pic.slice(6) + ".picture"
            : src.src;
      })
      .catch(() => (img.alt = "Файл недоступен"));
}
function picturesBind() {
  $("#picFile").onchange = async (e) => {
    try {
      for (const file of e.target.files) {
        if (
          !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
          file.size > 15 * 1048576
        )
          throw Error("Подойдут PNG, JPEG или WebP до 15 МБ");
        const id = uid(),
          img = new Image();
        img.src = URL.createObjectURL(file);
        try {
          await img.decode();
          if (img.width * img.height > 36000000)
            throw Error("Максимум 36 мегапикселей");
        } finally {
          URL.revokeObjectURL(img.src);
        }
        let res = await fetch("imports/" + id + ".picture", {
          method: "POST",
          body: file,
        });
        if (!res.ok) throw Error("Не удалось сохранить картинку");
        (db.stills ??= {})["photo_" + id] = {
          name: file.name,
          mime: file.type,
        };
        save(true);
      }
      picGroup = "Мои";
      picText = "";
      render();
    } catch (err) {
      toast(err.message);
    }
  };
  if ($("#picSearch"))
    $("#picSearch").oninput = (e) => {
      picText = e.target.value;
      html(".stillGrid", picTiles());
      picPopulate();
    };
  picPopulate();
  if (picGroup !== "Фоны") return;
  for (let n of [5, 6]) loadPicture("sky" + n).catch((e) => toast(e.message));
  let last = 0,
    start = performance.now();
  function frame(now) {
    if (page !== "pictures" || picGroup !== "Фоны") return;
    if (now - last > 60 && !document.hidden) {
      last = now;
      let time = db.motion ? ((now - start) / 1000) % 5 : 2;
      for (let c of $$("[data-plate]")) {
        const rect = c.getBoundingClientRect();
        if (rect.bottom < 0 || rect.top > innerHeight) continue;
        const n = +c.dataset.plate,
          g = c.getContext("2d");
        g.clearRect(0, 0, c.width, c.height);
        drawPlate(
          g,
          c.width,
          c.height,
          {
            sky: n,
            wipe: n > 8 ? n % 9 : n >= 7 ? n : n - 1,
            strength: 100,
            drift: 75,
            openTime: 0.85,
            shadeBg: 0,
          },
          time,
        );
      }
    }
    picFrame = requestAnimationFrame(frame);
  }
  picFrame = requestAnimationFrame(frame);
}
function backgroundOptions() {
  return `${moSelect("sky", "Фон", sceneSkies)}
 ${mo.sky ? moSelect("wipe", "Появление", slideModes) + moRange("openTime", "Переход", 0, 4, 0.05, " с") + moRange("drift", "Движение", 0, 200) + moRange("strength", "Плотность фона", 0, 100, 1, "%") + moRange("shadeBg", "Затемнение", 0, 90, 1, "%") : ""}
 ${B("pic_browse", "Выбрать картинку", "image", "mini")}
 ${mo.photo ? `<div class="between"><b>${esc(flatLabel(mo.photo))}</b>${Q("pic_clear", "x", "Убрать картинку")}</div>${moSelect("picIn", "Появление картинки", ["Без анимации", "Из центра", "Снизу", "Проявление"])}${moRange("pSize", "Размер", 2, 220, 1, "%")}${moRange("px", "Позиция X", 0, 100, 1, "%")}${moRange("py", "Позиция Y", 0, 100, 1, "%")}${moRange("pAngle", "Поворот", -180, 180, 1, "°")}` : ""}
 <small>Порядок слоёв снизу вверх — фон, картинка, модель и надпись. Настройки входят в файл вставки.</small>`;
}
async function picAction(k, x) {
  if (k === "pic_import") return $("#picFile").click();
  if (k === "pic_browse" || k === "pic_plates") {
    moRemember();
    picFromMotion = true;
    picGroup = k === "pic_plates" ? "Фоны" : "Иконки";
    return nav("pictures");
  }
  if (k === "pic_clear") {
    mo.photo = "";
    return moUpdate();
  }
  if (k === "pic_mode") {
    picText = "";
    picGroup = x;
    return render();
  }
  if (k === "pic_fav") {
    db.picFav ??= [];
    db.picFav = db.picFav.includes(x)
      ? db.picFav.filter((v) => v !== x)
      : [...db.picFav, x];
    save();
    return render();
  }
  if (k === "pic_get") {
    const data = await (await fetch(flatSource(x))).blob();
    return download(
      safeAsset(flatLabel(x)) + (x.startsWith("photo_") ? "" : ".png"),
      data,
    );
  }
  if (k === "pic_view") {
    await loadPicture(x);
    return (
      modal(
        esc(flatLabel(x)),
        `<canvas id="stillView" width="640" height="420"></canvas><div class="tools">${B("pic_edit:" + x, "В редактор", "pen")}${B("pic_add:" + x, "В монтаж", "plus", "primary")}</div>`,
      ),
      drawStill(
        $("#stillView").getContext("2d"),
        640,
        420,
        { photo: x, px: 50, py: 50, pSize: 85, pAngle: 0 },
        1,
      )
    );
  }
  if ($("#pop").open) closePop();
  const draft = moProject === current().id && picFromMotion,
    apply = k === "pic_add" || k === "pic_bgLayer",
    plate = k === "pic_sky" || k === "pic_bgLayer";
  if (!draft || apply) {
    mo = {
      ...moDefaults,
      obj: "",
      title: plate && !apply ? "ГЛАВА 01" : "",
      ty: 50,
      style: 3,
      entry: 7,
    };
    moEditing = null;
  }
  moProject = current().id;
  if (plate) {
    mo.sky = +x;
    mo.wipe = mo.sky > 8 ? mo.sky % 9 : mo.sky >= 7 ? mo.sky : +x - 1;
    mo.enter = 0.7;
  } else {
    delete mo.gif;
    mo.photo = x;
    mo.px = 50;
    mo.py = 50;
    mo.pSize = draft ? 42 : 65;
    mo.picIn = 0;
    if (draft && mo.title && !mo.obj) {
      mo.ty = 76;
      mo.py = 35;
      mo.pSize = 48;
    } else if (draft && mo.obj) {
      mo.px = 26;
      mo.ox = 69;
      mo.py = mo.oy;
      mo.pSize = 40;
    }
  }
  picFromMotion = false;
  moPane = 3;
  moRestart();
  if (apply) return motionAction("mo_apply");
  moRemember();
  nav("motion");
}

function drawHorizon(g, w, h, time, tunnel) {
  const tau = 2 * Math.PI;
  g.save();
  g.scale(w, h);
  const grad = g.createLinearGradient(0, 0, 0, 1);
  grad.addColorStop(0, tunnel ? "#07081b" : "#1d1028");
  grad.addColorStop(0.59, tunnel ? "#222454" : "#bd3950");
  grad.addColorStop(1, tunnel ? "#0c0c25" : "#2d1027");
  g.fillStyle = grad;
  g.fillRect(0, 0, 1, 1);
  if (tunnel) {
    const px = 0.5 + 0.091 * Math.sin(time * 0.4),
      py = 0.5 + 0.07 * Math.cos(time * 0.7);
    for (let i = 0; i < 165; i++) {
      const a = i * 2.39996,
        u = ((time * 0.49 + i * 0.618) % 1) ** 2;
      let dx = Math.sin(a) * 0.67,
        dy = Math.cos(a) * 1.17;
      g.strokeStyle = i % 4 ? "#798cf2" : "#d4c3ff";
      g.lineWidth = 0.0006 + u * 0.0022;
      g.save();
      g.globalAlpha *= Math.min(1, u * 2);
      g.beginPath();
      g.moveTo(px + dx * u, py + dy * u);
      g.lineTo(px + dx * u * 1.092, py + dy * u * 1.092);
      g.stroke();
      g.restore();
    }
    g.translate(px, py);
    g.scale(h / w, 1);
    for (let j = 0; j < 10; j++) {
      const t = (time * 0.32 + j / 10) % 1;
      g.save();
      g.rotate(time * 0.15 + t * 0.65);
      g.globalAlpha *= Math.sin(Math.PI * t) * 0.46;
      g.strokeStyle = "#b6a2ff";
      g.lineWidth = 0.002 + t * 0.004;
      let r = 0.13 + t * t * 0.84;
      g.strokeRect(-r, -r, r * 2, r * 2);
      g.restore();
    }
  } else {
    for (let i = 0; i < 70; i++) {
      let x = (i * 0.618 + time * 0.008) % 1,
        y = 0.018 + ((i * 17) % 71) / 160;
      g.fillStyle = i % 4 ? "#f7b38690" : "#ffddc6";
      g.fillRect(x, y, 0.0015, 0.0026);
    }
    g.save();
    g.translate(0.62, 0.49);
    g.scale(h / w, 1);
    g.beginPath();
    g.arc(0, 0, 0.285, 0, tau);
    g.clip();
    const sky = g.createLinearGradient(0, -0.285, 0, 0.285);
    sky.addColorStop(0, "#ffbf74");
    sky.addColorStop(1, "#ef1948");
    g.fillStyle = sky;
    for (let i = -1; i < 20; i++)
      g.fillRect(
        -0.29,
        -0.29 + i * 0.032 + ((time * 0.018) % 0.032),
        0.58,
        0.033 - (0.012 * Math.max(0, i)) / 19,
      );
    g.restore();
    for (let j = 0; j < 3; j++) {
      g.fillStyle = ["#65203b", "#38192f", "#170f20"][j];
      let shift = time * 0.37 * (j + 1);
      for (let i = -1; i < 31; i++) {
        let ix = i + Math.floor(shift);
        let wave =
          (Math.sin(ix * 0.58 + j * 4) +
            0.43 * Math.sin(ix * 2.2) +
            Math.cos(ix * 0.27 + j)) *
          0.061;
        let y = Math.round((0.66 + wave + j * 0.12) * 28) / 28;
        g.fillRect((i - (shift % 1)) / 30, y, 0.034, 1);
      }
    }
  }
  g.restore();
}
