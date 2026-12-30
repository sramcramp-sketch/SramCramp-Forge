"use strict";
const moFonts = [
    "Os",
    "Man",
    "Impact",
    "Georgia",
    "Consolas",
    "Arial Black",
    "Trebuchet MS",
    "Segoe Print",
    "Verdana",
    "Courier New",
    "Times New Roman",
    "Tahoma",
  ],
  moFontNames = ["Oswald", "Manrope", ...moFonts.slice(2)],
  moStyles = [
    "Чистый",
    "Неон",
    "Стикер",
    "Глава",
    "Глитч",
    "Кино",
    "Комикс",
    "Огонь",
    "Плашка",
    "Контур",
    "Субтитры",
    "Терминал",
    "Металл",
    "Тень",
    "Караоке",
    "Подложка",
    "Пиксель",
    "Штамп",
  ],
  moEntries = [
    "Пружина",
    "Вылет слева",
    "Снизу",
    "Печать",
    "Масштаб",
    "Поворот",
    "Проявление",
    "Разрез",
    "Удар",
    "Без входа",
    "Раскрытие из центра",
    "Из глубины",
    "Сжатие",
    "Сверху",
    "Волна по буквам",
    "Ступеньки",
  ],
  moPoses = [
    "Стоять",
    "Идти через кадр",
    "Держать надпись",
    "Появление головы",
    "Махать рукой",
    "Прыгнуть",
    "Кивнуть",
    "Пробежать",
    "Указать на текст",
    "Победа",
    "Замахнуться",
    "Рука к лицу",
    "Показать предмет",
    "Тянуть за собой",
    "Бег с прыжками",
    "Бег с предметом над головой",
    "Добывать ресурс",
    "Прикрыться",
    "Танцевать",
    "Натянуть тетиву",
  ],
  moSpin = [
    "Поворот и стоп",
    "По кругу",
    "Парение",
    "Качание",
    "Статично",
    "Вращение в плоскости",
  ],
  moPresets = [
    ["Цель", 0, 0, "#ffffff", "#ff3957"],
    ["Подземелье", 1, 4, "#fff8ff", "#ae67ff"],
    ["Добыча", 2, 0, "#fff0af", "#eb8221"],
    ["Глава 01", 3, 7, "#ffffff", "#ff4359"],
    ["Сбой", 4, 8, "#ffffff", "#00ecff"],
    ["Пролог", 5, 6, "#fff2e1", "#c5a475"],
    ["Удар", 6, 8, "#fff062", "#e73b52"],
    ["Финал", 7, 2, "#fff9d6", "#ff6800"],
    ["Метка", 8, 1, "#ffffff", "#1963d3"],
    ["Контур", 9, 5, "#f7f4ff", "#a993ff"],
    ["Реплика", 10, 2, "#ffffff", "#19161f"],
    ["Код", 11, 3, "#a4ffac", "#009b6f"],
    ["Металл", 12, 10, "#effaff", "#679de5"],
    ["Тень", 13, 11, "#ffeab7", "#ce4233"],
    ["Караоке", 14, 14, "#ffffff", "#79f3b1"],
    ["Маркер", 15, 13, "#171921", "#fbcc4d"],
    ["Пиксели", 16, 15, "#e1fff7", "#268968"],
    ["Штамп", 17, 12, "#fff4ea", "#ff4961"],
  ];
const moDefaults = {
  obj: "vl_tool_diamondspear",
  title: "ЦЕЛЬ",
  subtitle: "",
  style: 0,
  entry: 0,
  font: 0,
  fg: "#ffffff",
  accent: "#ff3957",
  duration: 3.2,
  enter: 0.7,
  exit: 0.35,
  freeze: 1.15,
  spin: 0,
  speed: 1,
  pose: 0,
  tilt: 8,
  yaw: -15,
  roll: 0,
  size: 66,
  ox: 50,
  oy: 35,
  tx: 50,
  ty: 78,
  fontSize: 17,
  stroke: 3,
  shade: 30,
  tracking: 0,
  angle: 0,
  opacity: 100,
  exitMode: 1,
  ratio: 0,
  decoration: 0,
  sky: 0,
  wipe: 0,
  openTime: 0.65,
  drift: 60,
  strength: 100,
  shadeBg: 16,
  photo: "",
  px: 50,
  py: 50,
  pSize: 60,
  pAngle: 0,
  picIn: 0,
};
let mo = { ...moDefaults },
  moProject = "",
  moCatalog = "all",
  moGroup = "Все",
  moSearch = "",
  moPane = 0,
  moFrame = 0,
  moStart = 0,
  moTime = 0.9,
  moPlaying = true,
  moSkin = "",
  moSkinRead = false,
  moEditing = null,
  moBg = 0,
  moSaving = false,
  moCancel = false,
  moListToken = 0;
const moRow = (id) =>
  id === "skin"
    ? ["Мой скин", "Персонаж"]
    : mcRow(id) ||
      models3D[id] ||
      (db.customArt?.[id] && [db.customArt[id].name, "Мои"]) || [
        "Только текст",
        "",
      ];
function validMotion(m, stageLayer = false) {
  // finishStage18 fills gaps over 15 ms, rounded to milliseconds.
  // A stage can span the last allowed cue at 80 s plus its 60 s duration.
  const stage = stageLayer === true;
  return (
    m &&
    (!m.hud || validHUD(m.hud)) &&
    validExtras(m) &&
    validGrip(m) &&
    validCurve(m) &&
    Object.keys(moDefaults).every(
      (k) =>
        typeof m[k] === typeof moDefaults[k] &&
        (typeof m[k] !== "number" || Number.isFinite(m[k])),
    ) &&
    /^#[a-f0-9]{6}$/i.test(m.fg) &&
    /^#[a-f0-9]{6}$/i.test(m.accent) &&
    /^[a-z0-9_-]*$/i.test(m.obj) &&
    m.sky >= 0 &&
    m.sky < sceneSkies.length &&
    Number.isInteger(m.sky) &&
    /^[a-z0-9_-]*$/i.test(m.photo) &&
    m.duration >= (stage ? 0.015 : 0.2) &&
    m.duration <= (stage ? 140 : 90) &&
    m.title.length <= 500 &&
    m.subtitle.length <= 200
  );
}
async function ensureObj(id) {
  if (!id) return [];
  if (ForgeObjects.has(id)) return ForgeObjects.ensure(id);
  if (id === "forge_anvil" && !mcInfo(id)) return ForgeObjects.ensure(id);
  if (id === "skin") {
    if (!moSkinRead) {
      const response = await fetch("skin");
      moSkin = await response.text();
      moSkinRead = true;
    }
    const data =
      db.ownSkin || (moSkin ? "data:image/webp;base64," + moSkin : "");
    if (!data) return ForgeObjects.ensure(id, null, previewSkin());
    return ForgeObjects.ensure(id, null, data);
  }
  if (mcInfo(id)) return mcEnsure(id);
  let row = models3D[id];
  if (!row && db.customArt?.[id]) {
    const art = db.customArt[id],
      r = await fetch("imports/" + id + "." + art.kind);
    if (!r.ok) throw Error("Не найден файл модели");
    const data = await fileURL(await r.blob());
    row = [
      art.name,
      "Мои",
      data.replace(
        /^data:.*?;/,
        "data:" + (art.kind === "glb" ? "model/gltf-binary" : art.mime) + ";",
      ),
    ];
  }
  if (!row) throw Error("Выбери другую модель");
  return ForgeObjects.ensure(id, row);
}
const fileURL = (file) =>
  new Promise((resolve, reject) => {
    let r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(Error("Ошибка чтения"));
    r.readAsDataURL(file);
  });
const moDims = (m, w = 1280) =>
  m.ratio === 2
    ? [Math.round((w * 9) / 16), w]
    : m.ratio === 1
      ? [w, w]
      : [w, Math.round((w * 9) / 16)];
const moEase = (q) => 1 - (1 - clamp(q, 0, 1)) ** 3;
function drawMotion(g, w, h, m, t, duration) {
  if(m.overlay18)return drawOverlay18(g,w,h,m.overlay18,t,duration);
  if(m.world){const frame=ForgeObjects.world(m.world,t,w,h);if(frame)g.drawImage(frame,0,0,w,h);return}if(m.info17)return drawInfo17(g,w,h,m.info17,t);
  if(m.hud)return drawHUD(g,w,h,m,t);
  const elapsed = t;
  t = sceneTimeAt(m, t);
  m = tween(m, t);
  const scale = Math.min(w / 1.26, h),
    u = clamp(t / Math.max(0.001, m.enter), 0, 1),
    e = moEase(u),
    end = m.exit
      ? clamp(
          (duration - elapsed) /
            (m.hold
              ? Math.min(
                  m.exit,
                  Math.max(0.001, duration - m.duration - m.hold),
                )
              : m.exit),
          0,
          1,
        )
      : 1,
    phase = m.freeze > 0 ? Math.min(m.freeze, t) : t;
  const s = phase * m.speed,
    rad = Math.PI / 180,
    skin = humanoid(m.obj);
  g.save();
  g.globalAlpha *= (m.opacity / 100) * (m.exitMode === 0 ? 1 : end);
  if (m.exitMode === 2) g.translate(0, -1 * (1 - end) ** 2 * h * 0.3);
  if (m.exitMode === 3) {
    g.translate(w / 2, h / 2);
    g.scale(end, end);
    g.translate(-w / 2, -h / 2);
  }
  const performancePose = m.actor ? castFrame(m, t) : null;
  if (performancePose) actorSet(g, w, h, m, t);
  else movingPlate(g, w, h, m, t, phase);
  if (m.track) {
    for (const c of m.track.nodes)
      if (c.flash)
        flashFrame(
          g,
          c.flash === "green" ? 1 : 2,
          t - cueStart(m, c),
          Math.min(0.4, m.duration - cueStart(m, c)),
          0.32,
        );
    renderTrack(g, w, h, m, t);
  }
  if (m.gif)
    centerImage(
      g,
      frameAt(m.gif, t),
      (m.px * w) / 100,
      (m.py * h) / 100,
      ((scale * m.pSize) / 100) * e,
      m.pAngle * rad,
    );
  else if (m.photo) drawStill(g, w, h, m, t);
  if (m.obj) {
    let rot = m.yaw * rad,
      pitch = m.tilt * rad,
      roll = m.roll * rad,
      x = (m.ox * w) / 100,
      y = (m.oy * h) / 100,
      side = (scale * m.size) / 100;
    if (m.spin === 0) rot += Math.PI * 2 * (1 - moEase(s / (m.freeze || 1.1)));
    if (m.spin === 1) rot += s * 3;
    if (m.spin === 2) {
      y += 0.035 * scale * Math.sin(s * 3);
      rot += 0.31 * Math.sin(s * 2);
    }
    if (m.spin === 3) roll += 0.32 * Math.sin(s * 4);
    if (m.spin === 5) roll += s * 3;
    if (m.rig)
      ({ x, y, rot, pitch, roll } = moveObject(
        m,
        w,
        h,
        phase,
        x,
        y,
        rot,
        pitch,
        roll,
      ));
    if (!m.rig && skin && [1, 7, 13, 14, 15].includes(m.pose)) {
      x =
        (s /
          Math.max(
            0.1,
            (m.freeze || (m.hold ? m.duration : duration)) * m.speed,
          )) *
          (w + side * 0.65) -
        side * 0.325;
      rot += 1.17;
    }
    if (skin && m.pose === 3) y += (1 - e) * h * 0.7;
    let q;
    ({ x, y, side, rot, pitch, roll, q } = kinematic(
      m,
      s,
      x,
      y,
      side,
      rot,
      pitch,
      roll,
    ));
    if (performancePose) {
      pitch += performancePose.camera;
      y += scale * 0.05 * performancePose.bump;
      roll += performancePose.bump * 0.16 * Math.sin(performancePose.age * 37);
    }
    const image = ForgeObjects.render(
      villagerKey(m),
      s,
      rot,
      pitch,
      roll,
      m.actor&&m.performance?m.performance-1:m.pose,
      side > 700 ? 1024 : side > 360 ? 640 : 384,
      skin && m.hand && elapsed >= (m.handFrom17 || 0) ? gripControl(m, phase) : null,
      m.performance?null:performancePose,
      m.armMode==="folded",performancePose,
    );
    if (image) {
      g.save();
      g.translate(x, y);
      const factor =
        m.entry === 9 ? 1 : Math.max(0.001, e + 0.1 * Math.sin(u * Math.PI));
      g.scale(factor, factor);
      if (performancePose && m.actor.set) {
        g.shadowColor = "#07041599";
        g.shadowBlur = 0.022 * scale;
        g.shadowOffsetY = 0.018 * scale;
      }
      renderAccent(g, image, side, q, m);
      g.restore();
    }
  }
  if (performancePose) actorOverlay(g, w, h, m, t, performancePose);
  if (m.dust) renderDust(g, w, h, m.dust, t);
  if (!m.title && !m.subtitle) {
    g.restore();
    return;
  }
  const fs = (m.fontSize / 100) * scale,
    style = m.style,
    ink = m.fg,
    color = m.accent;
  let x = (w * m.tx) / 100,
    y = (h * m.ty) / 100,
    letter = m.title;
  g.translate(x, y);
  g.rotate(m.angle * rad);
  if (m.entry !== 9) {
    g.globalAlpha *= Math.min(1, 5 * u);
    switch (m.entry) {
      case 0: {
        let k = Math.max(
          0.001,
          e + 0.2 * Math.sin(u * Math.PI * 1.6) * (1 - u),
        );
        g.scale(k, k);
        break;
      }
      case 1:
        g.translate(-(1 - e) * w, 0);
        break;
      case 2:
        g.translate(0, h * (1 - e) * 0.36);
        break;
      case 3:
        letter = Array.from(letter)
          .slice(0, Math.ceil(u * Array.from(letter).length))
          .join("");
        break;
      case 4:
        g.scale(1 + 2 * (1 - e), 1 + 2 * (1 - e));
        break;
      case 5:
        g.rotate((1 - e) * -Math.PI);
        g.scale(e, e);
        break;
      case 6:
        g.globalAlpha *= u;
        break;
      case 7:
        g.beginPath();
        g.rect(-w / 2, -h / 2, w * u, h);
        g.clip();
        break;
      case 10:
        g.beginPath();
        g.rect(-0.5 * w * e, -h, w * e, h * 2);
        g.clip();
        break;
      case 11:
        g.scale(0.29 + 0.71 * e, 0.29 + 0.71 * e);
        g.globalAlpha *= e;
        break;
      case 12:
        g.scale(1 + 1.6 * (1 - e), 0.02 + 0.98 * e);
        g.rotate(-0.08 * (1 - e));
        break;
      case 13:
        g.translate(0, -h * (1 - e));
        break;
      case 15: {
        const step = Math.floor(8 * u) / 8;
        g.translate(0, (1 - step) * 0.21 * h);
        g.globalAlpha *= step;
        break;
      }
      case 8:
        g.translate(
          Math.sin(u * 48) * (1 - u) * 0.065 * scale,
          Math.cos(u * 33) * (1 - u) * 0.034 * scale,
        );
        break;
    }
  }
  const lines = letter.split("\n").slice(0, 4);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineJoin = "round";
  const family = moFonts[m.font] || "Os";
  g.font = "bold " + fs + 'px "' + family + '", Man, sans-serif';
  g.letterSpacing = (m.tracking * scale) / 720 + "px";
  const max = w * 0.87,
    width = Math.min(
      max,
      Math.max(1, ...lines.map((s) => g.measureText(s).width)),
    ),
    height = fs * (lines.length * 1.12 - 0.12);
  const unit = fs * 0.12;
  if (m.track) {
    const safe = width / 2 + unit * 2;
    g.translate(clamp(x, safe, w - safe) - x, 0);
  }
  const plate = (dx, dy, pw, ph, c, r) => {
    g.beginPath();
    g.fillStyle = c;
    g.roundRect(dx, dy, pw, ph, r);
    g.fill();
  };
  if (
    m.decoration === 1 ||
    style === 8 ||
    style === 10 ||
    style === 11 ||
    (skin && m.pose === 2)
  ) {
    const plaque =
      skin && m.pose === 2 ? Math.max(width, scale * m.size * 0.00545) : width;
    plate(
      -plaque / 2 - unit * 1.55,
      -height / 2 - unit,
      plaque + unit * 3.1,
      height + unit * 2,
      style === 8 ? color : "#0c0b12ed",
      unit * 0.7,
    );
    if (style === 11 || (skin && m.pose === 2))
      plate(
        -plaque / 2 - unit * 1.55,
        height / 2 + unit * 0.55,
        plaque + unit * 3.1,
        unit * 0.45,
        color,
        unit * 0.1,
      );
  }
  if (style === 15) {
    g.save();
    g.transform(1, 0, -0.12, 1, 0, 0);
    plate(
      -width * 0.5 - unit,
      -height * 0.6,
      width + 2 * unit,
      height * 1.2,
      color,
      unit * 0.31,
    );
    g.restore();
  }
  if (style === 17) {
    g.save();
    g.rotate(-0.066);
    g.strokeStyle = color;
    g.lineWidth = 0.058 * fs;
    g.strokeRect(
      -width * 0.5 - unit * 1.6,
      -height * 0.71,
      width + 3.2 * unit,
      height * 1.42,
    );
    g.restore();
  }
  if (style === 3 || m.decoration === 2) {
    const r = width / 2 + unit;
    plate(-r, -height * 0.65, 2 * r, 0.25 * unit, color, 2);
    plate(-r, height * 0.61, 2 * r, 0.25 * unit, color, 2);
  }
  if (style === 5) {
    for (let sign of [-1, 1])
      plate(
        sign * (width / 2 + unit * 2) - unit * 1.3,
        -unit / 9,
        unit * 2.6,
        unit * 0.18,
        color,
        1,
      );
  }
  if (style === 6) g.transform(1, 0, -0.18, 1, 0, 0);
  if (m.decoration === 3) {
    for (let i = 0; i < 20; i++) {
      let q = (i * 0.618 + t * 0.5) % 1;
      g.globalAlpha *= 0.85;
      plate(
        Math.cos(i * 31) * width * 0.62,
        (0.69 - q * 1.65) * height,
        unit * 0.22,
        unit * 0.22,
        color,
        0,
      );
      g.globalAlpha /= 0.85;
    }
  }
  lines.forEach((v, j) => {
    const y = (j - (lines.length - 1) / 2) * fs * 1.12;
    const layer = (c, xx, yy, b = 0) => {
      g.fillStyle = g.strokeStyle = c;
      if (b) {
        g.lineWidth = b;
        g.strokeText(v, xx, y + yy, max);
      } else g.fillText(v, xx, y + yy, max);
    };
    g.save();
    g.shadowColor = "#000000dd";
    g.shadowBlur = (m.shade / 100) * fs * 0.4;
    g.shadowOffsetY = (m.shade / 100) * fs * 0.12;
    if (m.entry === 14 && u < 1) {
      let chars = Array.from(v),
        full = g.measureText(v).width;
      g.scale(Math.min(1, max / Math.max(1, full)), 1);
      let offset = -full / 2;
      for (let [i, ch] of chars.entries()) {
        let tw = g.measureText(ch).width,
          p = clamp(
            (u - (0.61 * i) / Math.max(1, chars.length - 1)) / 0.39,
            0,
            1,
          );
        g.save();
        g.globalAlpha *= p;
        g.translate(
          offset + tw / 2,
          y + fs * ((1 - p) * 0.67 - 0.18 * Math.sin(Math.PI * p)),
        );
        g.strokeStyle = "#14131f";
        g.lineWidth = (fs * m.stroke) / 95;
        if (m.stroke) g.strokeText(ch, 0, 0);
        g.fillStyle = ink;
        g.fillText(ch, 0, 0);
        g.restore();
        offset += tw;
      }
      g.restore();
      return;
    }
    if (style === 13 || style === 16) {
      g.shadowBlur = 0;
      g.shadowOffsetY = 0;
      for (let i = style === 13 ? 10 : 4; i > 0; i--)
        layer(color, i * 0.018 * fs, i * 0.022 * fs, fs * 0.04);
    }
    if (style === 1 || style === 7) {
      g.shadowColor = color;
      g.shadowBlur = 0.33 * fs;
      layer(color, 0, 0, unit * 0.85);
    }
    if (style === 2 || style === 6) {
      layer(color, unit * 0.45, unit * 0.7, unit * 1.58);
      layer("#11121e", 0, 0, unit * 1.21);
    }
    if (style === 4) {
      let z = 0.04 * fs * (1 + Math.sin(phase * 24));
      layer("#ff2756", z, 0);
      layer(color, -z, 0);
    }
    if (m.stroke && style !== 9) layer("#0c0d16", 0, 0, (m.stroke * fs) / 100);
    if (style === 12) {
      const grad = g.createLinearGradient(0, y - 0.48 * fs, 0, y + 0.49 * fs);
      for (let [pos, c] of [
        [0, ink],
        [0.35, color],
        [0.48, "#ffffff"],
        [0.51, "#354577"],
        [0.76, color],
        [1, ink],
      ])
        grad.addColorStop(pos, c);
      layer(grad, 0, 0);
    } else if (style === 14) {
      layer(ink, 0, 0);
      g.save();
      g.beginPath();
      g.rect(
        -width * 0.5 - unit,
        -height,
        width *
          clamp(
            (t - m.enter) /
              Math.max(
                0.15,
                m.hold ? m.duration - m.enter : duration - m.enter - m.exit,
              ),
            0,
            1,
          ) +
          unit,
        2 * height,
      );
      g.clip();
      layer(color, 0, 0);
      g.restore();
    } else if (style === 7) {
      let grad = g.createLinearGradient(0, y - 0.45 * fs, 0, y + 0.5 * fs);
      grad.addColorStop(0, ink);
      grad.addColorStop(1, color);
      layer(grad, 0, 0);
    } else layer(ink, 0, 0, style === 9 ? fs * 0.038 : 0);
    g.restore();
  });
  if (m.subtitle) {
    g.font = "bold " + Math.min(fs * 0.35, scale * 0.06) + "px Man";
    g.letterSpacing = scale * 0.004 + "px";
    g.fillStyle = ink;
    g.shadowColor = "black";
    g.shadowBlur = 6;
    g.fillText(m.subtitle, 0, height * 0.5 + fs * 0.35, w * 0.87);
  }
  g.restore();
}
const moSelect = (key, label, values) =>
  `<label>${label}<select data-mo="${key}">${values.map((name, i) => `<option value="${i}" ${i === (mo[key] ?? 0) ? "selected" : ""}>${esc(name)}</option>`).join("")}</select></label>`;
const moRange = (key, title, min, max, step = 1, unit = "") =>
  `<label class="mRange">${title}<output data-unit="${unit}">${mo[key] ?? 100}${unit}</output><input type="range" min="${min}" max="${max}" step="${step}" value="${mo[key] ?? 100}" data-mo="${key}"></label>`;
function moInspector() {
  const r = moRange,
    s = moSelect;
  return `<div class="moTabs">${["Текст", "Модель", "Время", "Фон", "Цели и GIF", "Частицы", "Движение"].map((n, j) => B("mo_tab:" + j, n, "", "mini " + (moPane === j ? "on" : "ghost"))).join("")}</div><div class="moControls stack">${
    moPane === 6
      ? dynamicsPanel()
      : moPane === 4
        ? cueControls()
        : moPane === 5
          ? dustControls()
          : moPane === 3
            ? backgroundOptions()
            : moPane === 0
              ? `
 <label>Текст<textarea rows="2" data-mo="title" maxlength="500" placeholder="Например, ГЛАВА 1">${esc(mo.title)}</textarea></label>
 <input data-mo="subtitle" maxlength="200" value="${esc(mo.subtitle)}" placeholder="Вторая строка" aria-label="Подзаголовок">
 <div class="mPair">${s("style", "Стиль", moStyles)}${s("font", "Шрифт", moFontNames)}</div>
 <div class="mPair"><label>Текст<input type="color" data-mo="fg" value="${mo.fg}"></label><label>Акцент<input type="color" data-mo="accent" value="${mo.accent}"></label></div>
 ${r("fontSize", "Размер", 3, 44, 1, "%")}${r("tx", "Центр X", 0, 100, 1, "%")}${r("ty", "Центр Y", 0, 100, 1, "%")}
 ${r("angle", "Наклон", -180, 180, 1, "°")}${r("stroke", "Обводка", 0, 24)}${r("shade", "Тень", 0, 100)}${r("tracking", "Интервал", -4, 24)}
 ${s("decoration", "Декор", ["Нет", "Плашка", "Линии", "Искры"])}`
              : moPane === 1
                ? `<div class="between"><b>${esc(mo.obj ? moRow(mo.obj)[0] : mo.track ? "Полоса целей" : mo.gif ? "GIF" : flatLabel(mo.photo) || (mo.sky ? sceneSkies[mo.sky] : "Только текст"))}</b>${Q("mo_no", "x", "Убрать объект")}</div>
 ${mo.obj ? burstControls() : ""}<div id="moClip">${humanoid(mo.obj) ? s("pose", "Действие", moPoses) + gripMenu() : ""}</div>
 ${s("spin", "Вращение", moSpin)}${r("size", "Масштаб", 1, 300, 1, "%")}${r("ox", "Позиция X", -10, 110, 1, "%")}${r("oy", "Позиция Y", -10, 110, 1, "%")}
 ${r("yaw", "Разворот", -180, 180, 1, "°")}${r("tilt", "Наклон", -100, 100, 1, "°")}${r("roll", "Крен", -180, 180, 1, "°")}
 <small>Потяни объект в окне. С зажатым Shift он вращается.</small>`
                : `
 ${timingControls()}${s("entry", "Вход", moEntries)}${s("exitMode", "Выход", ["Без выхода", "Затухание", "Вверх", "Уменьшение"])}
 ${r("enter", "Вход", 0, 4, 0.05, " с")}${r("exit", "Выход", 0, 4, 0.05, " с")}
 <details><summary>Отдельный стоп модели</summary>${r("freeze", "Стоп модели", 0, Math.max(mo.duration, mo.freeze), 0.05, " с")}<small>0 — двигаться весь клип. Затем модель остаётся в выбранной позе.</small></details>
 ${r("speed", "Скорость", 0.1, 4, 0.1, "×")}${r("opacity", "Непрозрачность", 0, 100, 1, "%")}
 ${curveControls()}${s("ratio", "Холст для скачивания", ["16:9", "1:1", "9:16"])}`
  }</div>`;
}
function moGrid() {
  const entries = vaultKeys(moCatalog).filter((k) => {
    const [n, group] = moRow(k);
    return (
      (moGroup === "Все" ||
        moGroup === group ||
        (moGroup === "★" && db.artFav?.includes(k))) &&
      vanillaMatch(k,moSearch)
    );
  });
  return (
    entries
      .slice(0, 2000)
      .map((k) => {
        const row = moRow(k),
          img =
            mcThumb(k) ||
            (typeof modelThumbs !== "undefined" && modelThumbs[k]) ||
            db.customArt?.[k]?.preview ||
            (typeof row[2] === "string" ? row[2] : "");
        return `<button type="button" class="assetTile ${mo.obj === k ? "picked" : ""}" data-a="mo_pick:${k}" title="${esc(row[0])}">${img ? `<img loading="lazy" src="${img}" alt="">` : I("box")}<span>${esc(row[0])}</span>${db.artFav?.includes(k) ? "<i>★</i>" : ""}</button>`;
      })
      .join("") || empty("Ничего не найдено")
  );
}
function motionPage(p) {
  if (moProject !== p.id) {
    moProject = p.id;
    mo = validMotion(p.motionDraft)
      ? structuredClone(p.motionDraft)
      : { ...moDefaults };
    moEditing = null;
  }
  const cats = [
      "Все",
      "★",
      ...new Set(vaultKeys(moCatalog).map((k) => moRow(k)[1])),
    ],
    editing = moEditing && p.fx?.includes(moEditing);
  return `<div class="studioBar between"><div class="row">${B("cx_presets", "Сцены", "spark", "mini on")}${B("mo_no", "Текст", "pen", "mini " + (!mo.obj ? "on" : "ghost"))}${B("mo_skin", "Мой скин", "box", "mini " + (humanoid(mo.obj) ? "on" : "ghost"))}${B("pic_plates", "Фоны", "image", "mini ghost")}${B("mo_saved", "Мои сцены", "folder", "mini ghost")}${Q("mo_reset", "loop", "Сбросить сцену")}</div>
 <div class="tools">${B("mo_save", "Сохранить", "save", "mini")}${B("mo_export", "Скачать", "dl", "mini")}${B("mo_apply", editing ? "Обновить слой" : "В монтаж · " + clock(playHead), "plus", "primary mini")}</div></div>
 <section class="motionStudio">
 <div class="moShelf"><div class="between"><h3>Модели <small>${vaultKeys(moCatalog).length}</small></h3>${Q("nav:vault", "box", "Коллекция Minecraft")}${B("mo_import", "Импорт", "plus", "mini ghost", "Импортировать PNG, JPG, WebP или GLB")}</div>
 <select id="moCatalog" aria-label="Коллекция">${vaultSelect(moCatalog)}</select><input type="search" id="moSearch" placeholder="Поиск модели…" value="${esc(moSearch)}"><div class="chips">${cats.map((n) => B("mo_group:" + n, n, "", "mini " + (moGroup === n ? "on" : "ghost"))).join("")}</div>
 <div class="moTiles">${moGrid()}</div><div class="between">${B("nav:room", "К таймлайну", "prev", "mini ghost")}${Q("mo_credits", "link", "Источники и лицензии")}</div></div>
 <div class="moSpace"><div class="between"><div class="row">${mo.obj && !humanoid(mo.obj) ? B("mo_fav", "", "star", "mini ghost " + (db.artFav?.includes(mo.obj) ? "gold" : ""), "В избранное") : ""}<b>${esc(mo.obj ? moRow(mo.obj)[0] : mo.track ? "Полоса целей" : mo.gif ? "GIF" : flatLabel(mo.photo) || (mo.sky ? sceneSkies[mo.sky] : "Только текст"))}</b></div><div class="tools">${humanoid(mo.obj) ? B("mo_upload", "Сменить скин", "folder", "mini") : ""}${Q("mo_bg", "image", "Сменить фон просмотра")}</div></div>
 <div class="moView bg${moBg}"><canvas id="moCanvas"></canvas><div id="moStatus"></div></div>
 <div class="transport row">${Q("mo_play", moPlaying ? "pause" : "play", "Пауза или пуск")}<input type="range" id="moScrub" min="0" max="${sceneLength(mo)}" step=".01" value="${moTime}"><small id="moClock"></small>${Q("mo_again", "loop", "Сначала")}</div>
 ${keyBar()}<div class="between"><b>Оформление</b><small>${humanoid(mo.obj) ? "Действия во вкладке «Модель»" : "Перетаскивай текст и предмет"}</small></div>
 <div class="styleGrid">${moPresets.map(([n, s, e, c, a], i) => `<button data-a="mo_preset:${i}" class="moSample s${s} ${mo.style === i ? "picked" : ""}" style="--ink:${c};--accent:${a}">${n}</button>`).join("")}</div>
 </div>
 <div class="moRight">${moInspector()}</div></section><input type="file" id="moHandFile" hidden accept=".glb,image/png,image/jpeg,image/webp"><input type="file" id="moFile" hidden accept=".glb,image/png,image/jpeg,image/webp"><input type="file" hidden id="moSkinFile" accept="image/png,image/webp">`;
}
function motionStop() {
  if (page === "actor" && castOnce && auditionNodes.length) {
    moPlaying = false;
    castOnce = false;
  }
  cancelRecording();
  stopAudition();
  cancelAnimationFrame(moFrame);
  moListToken++;
}
function moRestart() {
  stopAudition();
  moTime = 0;
  moPlaying = true;
  moStart = performance.now();
  html('[data-a="mo_play"]', I("pause"));
}
function moRemember() {
  if (moProject === "actor:" + current().id && mo.actor) {
    current().actorDraft = structuredClone(mo);
    save();
    return;
  }
  if (moProject === "goals:" + current().id) {
    saveGoal();
    return;
  }
  if (moProject !== current().id) return;
  current().motionDraft = structuredClone(mo);
  save();
}
function moUpdate(restart = true) {
  const shelf = $(".moTiles")?.scrollTop || 0;
  moRemember();
  if (restart) moRestart();
  render();
  if ($(".moTiles")) $(".moTiles").scrollTop = shelf;
}
function moAim() {
  delete mo.rig;
  mo.keys = [];
  mo.burst = 0;
  mo.roll = 0;
  if (humanoid(mo.obj)) {
    Object.assign(mo, {
      spin: 4,
      tilt: 0,
      yaw: -10,
      roll: 0,
      size: 92,
      ox: 50,
      oy: 50,
      ty: 78,
      tx: 50,
      freeze: 0,
    });
    if (mo.pose === 2) Object.assign(mo, { ty: 39, fontSize: 10, yaw: 0 });
    if (mo.pose === 3) Object.assign(mo, { size: 60, oy: 36, yaw: -18 });
    if (mo.pose === 7)
      Object.assign(mo, { duration: 2.2, ty: 13, size: 78, oy: 58 });
    if (mo.pose === 8)
      Object.assign(mo, {
        ox: 31,
        oy: 53,
        size: 87,
        tx: 69,
        ty: 39,
        fontSize: 12,
        yaw: 0,
      });
    if (mo.pose === 10 || mo.pose === 12)
      Object.assign(mo, {
        ox: 52,
        size: 80,
        oy: 49,
        ty: 89,
        fontSize: 10,
        yaw: 9,
        hand: mo.hand || mcDefaultSword(),
        freeze: mo.pose === 10 ? 1.32 : 0,
      });
    if (mo.pose === 1)
      Object.assign(mo, { duration: 4, ty: 16, size: 78, oy: 60 });
  } else
    Object.assign(mo, {
      pose: 0,
      spin: 0,
      size: mo.title ? 66 : 92,
      tilt: moRow(mo.obj)[1] === "Блоки" ? 24 : 8,
      yaw: -22,
      ox: 50,
      oy: mo.title ? 35 : 50,
      ty: 78,
      freeze: 1.15,
    });
  craftResetPose(mo);
}
function moBindInputs() {
  const target = $(".moControls");
  if (!target) return;
  target.oninput = (e) => {
    let key = e.target.dataset.mo;
    if (!key) return cxInput(e.target);
    if (keyProps.includes(key) && mo.keys?.length && moPlaying)
      pausePose(moTime);
    if (key === "hand") {
      mo.hand = e.target.value;
      Object.assign(mo, {
        gripX: 0,
        gripY: 0,
        gripRoll: 0,
        gripYaw: 0,
        gripScale: 65,
      });
      return moUpdate();
    }

    mo[key] =
      typeof moDefaults[key] === "number" ||
      ["power", "burst", "curve", "gain"].includes(key) ||
      key.startsWith("grip")
        ? +e.target.value
        : e.target.value;
    const out = e.target.previousElementSibling;
    if (out?.tagName === "OUTPUT") out.textContent = mo[key] + out.dataset.unit;
    if (key === "burst") {
      mo.fxColor = palettes[mo.burst];
      mo.power ??= 100;
      if (mo.burst) mo.spin = 4;
      return moUpdate();
    }
    if (key === "power" || key === "fxColor") moRestart();
    if (keyProps.includes(key) && mo.keys?.length) rememberPose();
    if (key === "pose" && humanoid(mo.obj)) {
      if (mo.rig) return moUpdate();
      moAim();
      return moUpdate();
    }
    if (key === "sky") return moUpdate();
    if (["wipe", "picIn"].includes(key)) moRestart();

    if (key === "exit" || key === "exitMode") syncClock();
    if (key === "ratio") return moUpdate(false);
    if (
      [
        "pose",
        "style",
        "entry",
        "spin",
        "exitMode",
        "font",
        "decoration",
      ].includes(key)
    )
      moRestart();
    if (["title", "subtitle"].includes(key)) {
      moPlaying = false;
      moTime = mo.duration * 0.6;
      html('[data-a="mo_play"]', I("play"));
    }
    moRemember();
  };
}
function motionBind() {
  if ((page === "goals" ? glPane !== 4 : moPane !== 5) || !mo.dust)
    drawing = false;
  releaseMedia(eventImages(mo));
  const c = $("#moCanvas"),
    g = c.getContext("2d"),
    token = ++moListToken;
  [c.width, c.height] = moDims(mo, page === "actor" ? 960 : 1280);
  moStart = performance.now() - moTime * 1000;
  if (page === "goals") goalBind(c);
  else if (page === "actor") castBind(c);
  else {
    $("#moCatalog").onchange = (e) => {
      moCatalog = e.target.value;
      moSearch = "";
      moGroup = "Все";
      moUpdate(false);
    };
    motionPreviews();
    $("#moSearch").oninput = (e) => {
      moSearch = e.target.value;
      html(".moTiles", moGrid());motionPreviews();
    };
  }
  $("#moScrub").oninput = (e) => {
    pausePose(+e.target.value);
    if (page === "actor") castRefreshPanel();
    html('[data-a="mo_play"]', I("play"));
  };
  if (page === "motion") {
    $("#moHandFile").onchange = (e) =>
      moImport(e.target.files[0], false, false, true).catch((e) =>
        toast(e.message),
      );
    $("#moFile").onchange = (e) =>
      moImport(e.target.files[0], false).catch((e) => toast(e.message));
    $("#moSkinFile").onchange = (e) =>
      moImport(e.target.files[0], true).catch((e) => toast(e.message));
    moBindInputs();
  }
  if (mo.obj && !ForgeObjects.has(mo.obj))
    fill("#moStatus", "Загружаю модель…");
  ensureScene(mo)
    .then((clips) => {
      if (token !== moListToken) return;
      fill("#moStatus", "");
      if (mo.obj === "skin" && !moSkin && !db.ownSkin)
        fill(".moSpace .between .row b", "Демо-скин");
      if (clips?.length && !humanoid(mo.obj))
        html(
          "#moClip",
          moSelect("pose", "Действие модели", ["Авто", ...clips]),
        );
    })
    .catch((e) => {
      if (token === moListToken) fill("#moStatus", e.message);
    });
  let last = -1,
    previous = "";
  function run(now) {
    if (!c.isConnected) return;
    if (rotationTake && sampleRotation(now)) return;
    if (page === "actor" && rec?.actor === mo) {
      moTime = Math.min(90, (Date.now() - rec.t) / 1000);
      if (moTime >= 89.8) stopTake();
    } else if (
      moPlaying &&
      page === "actor" &&
      castOnce &&
      (now - moStart) / 1000 >= sceneLength(mo)
    ) {
      pausePose(sceneLength(mo));
      castOnce = false;
    } else if (moPlaying)
      moTime = (Math.max(0, now - moStart) / 1000) % sceneLength(mo);
    const key =
      moTime +
      " " +
      JSON.stringify(mo) +
      ForgeObjects.has(mo.obj) +
      artPixels.size +
      [...customMedia.values()].filter((x) => x.loop).length +
      eventImages(mo).filter((k) => ForgeObjects.has(k)).length;
    if (
      now - last > (page === "actor" ? 40 : 30) &&
      !document.hidden &&
      key !== previous
    ) {
      previous = key;
      last = now;
      g.clearRect(0, 0, c.width, c.height);
      if (page === "goals" && !mo.sky && glPreview)
        drawPlate(
          g,
          c.width,
          c.height,
          { ...mo, sky: glPreview, shadeBg: 30, openTime: 0, strength: 100 },
          moTime,
        );
      drawMotion(g, c.width, c.height, mo, moTime, sceneLength(mo));
      if (drawing && mo.dust?.path.length) {
        g.save();
        g.strokeStyle = mo.dust.ink;
        g.lineWidth = 4;
        g.beginPath();
        mo.dust.path.forEach(([x, y]) =>
          g.lineTo((x * c.width) / 100, (y * c.height) / 100),
        );
        g.stroke();
        g.restore();
      }
      if (page === "goals") goalFrame(g, c);
      $("#moScrub").value = moTime;
      if (page === "actor") castTick();
      if ($("#keyRail i"))
        $("#keyRail i").style.left = (100 * moTime) / sceneLength(mo) + "%";
      fill("#moClock", moTime.toFixed(2) + " / " + sceneLength(mo) + " с");
    }
    moFrame = requestAnimationFrame(run);
  }
  moFrame = requestAnimationFrame(run);
  if (page === "goals") return;
  c.onpointerdown = (e) => {
    if (page === "actor" && rec) return;
    if (page === "actor") castCheckpoint();
    if (armedScene === mo || rotationTake) return beginRecording(c, e);
    pausePose(moTime);
    if (drawing && mo.dust) return drawTrail(c, e);
    const b = c.getBoundingClientRect(),
      at = ((e.clientY - b.top) / b.height) * 100;
    const text =
      (!mo.obj && !mo.photo && !mo.gif && !mo.track) ||
      (mo.title &&
        Math.abs(at - mo.ty) < Math.max(8, mo.fontSize * 0.72) &&
        !e.shiftKey);
    let photo = (mo.photo || mo.gif) && (!mo.obj || moPane === 3) && !text;
    let a = e.shiftKey ? "yaw" : text ? "tx" : photo ? "px" : "ox",
      d = e.shiftKey ? "tilt" : text ? "ty" : photo ? "py" : "oy",
      x = mo[a],
      y = mo[d],
      k = e.shiftKey ? 260 : 100;
    const target =
      mo.track &&
      !text &&
      !photo &&
      !e.shiftKey &&
      Math.abs(at - mo.track.y) < mo.track.size
        ? mo.track
        : mo;
    if (target !== mo) {
      a = "x";
      d = "y";
      x = target.x;
      y = target.y;
    }
    c.setPointerCapture(e.pointerId);
    moPlaying = false;
    html('[data-a="mo_play"]', I("play"));
    const startPose = keyValues(mo);
    c.onpointermove = (v) => {
      target[a] = Math.round(
        clamp(
          x + ((v.clientX - e.clientX) / b.width) * k,
          k === 100 ? 0 : -180,
          k === 100 ? 100 : 180,
        ),
      );
      target[d] = Math.round(
        clamp(
          y + ((v.clientY - e.clientY) / b.height) * k,
          k === 100 ? 0 : -100,
          100,
        ),
      );
      if (mo.keys?.length && target === mo) rememberPose();
      for (const key of [a, d]) {
        let el =
          target === mo
            ? $('[data-mo="' + key + '"]')
            : $('[data-cx="track.' + key + '"]');
        if (el) {
          el.value = target[key];
          el.previousElementSibling.textContent =
            target[key] + (el.previousElementSibling.dataset.unit || "");
        }
      }
    };
    c.onlostpointercapture = () => {
      c.onpointermove = null;
      if (
        target === mo &&
        mo.keys?.length &&
        (startPose[a] !== mo[a] || startPose[d] !== mo[d])
      )
        rememberPose();
      moRemember();
    };
  };
}
async function moImport(file, isSkin, processed = false, equip = false) {
  if (!file) return;
  if (file.size > (isSkin ? 524288 : 15 * 1048576))
    throw Error("Скин до 512 КБ, модели до 15 МБ");
  const glb = !isSkin && /\.glb$/i.test(file.name);
  if (
    !isSkin &&
    !glb &&
    !processed &&
    ["image/png", "image/webp", "image/jpeg"].includes(file.type)
  )
    return cutoutDialog(file, equip);
  if (!glb && !["image/png", "image/webp"].includes(file.type))
    throw Error("Выбери PNG, JPG, WebP или GLB");
  let uri = await fileURL(file);
  if (!glb) {
    let image = new Image();
    image.src = uri;
    await image.decode();
    if (isSkin && (image.width !== 64 || image.height !== 64))
      throw Error("Нужна развёртка скина 64 × 64");
    if (Math.max(image.width, image.height) > 4096)
      throw Error("Максимум 4096 пикселей по стороне");
  }
  if (isSkin) {
    ForgeObjects.reset("skin");
    mcResetSkin();
    db.ownSkin = uri;
    if (mo.obj === "skin" && mo.rig) return moUpdate();
    mo.obj = "skin";
    mo.pose = 0;
    moPane = 1;
    moAim();
    return moUpdate();
  }
  const id = uid(),
    name = file.name.replace(/\.[^.]+$/, "").slice(0, 54),
    kind = glb ? "glb" : "picture";
  await ForgeObjects.ensure(id, [
    name,
    "Мои",
    glb ? uri.replace(/^data:.*?;/, "data:model/gltf-binary;") : uri,
  ]);
  const preview = ForgeObjects.render(id, 0, -0.4, 0.15, 0, 0, 128).toDataURL(
    "image/webp",
  );
  const result = await fetch("imports/" + id + "." + kind, {
    method: "POST",
    body: file,
  });
  if (!result.ok) throw Error("Не удалось сохранить модель");
  (db.customArt ??= {})[id] = {
    kind,
    name,
    mime: glb ? "model/gltf-binary" : file.type,
    preview,
  };
  if (equip && humanoid(mo.obj)) {
    Object.assign(mo, {
      hand: id,
      gripScale: 65,
      gripX: 0,
      gripY: 0,
      gripYaw: 0,
      gripRoll: 0,
    });
    return moUpdate();
  }
  mo.obj = id;
  moCatalog = "all";
  moGroup = "Мои";
  moSearch = "";
  moPane = 1;
  moAim();
  moUpdate();
}
async function motionAction(k, x) {
  let p = current(),
    id = mo.obj;
  switch (k) {
    case "mo_group":
      moGroup = x;
      moSearch = "";
      moUpdate(false);
      $(".moTiles").scrollTop = 0;
      return;
    case "mo_pick":
      mo.obj = x;
      moPane = 1;
      moAim();
      if (emblems[x])
        Object.assign(mo, {
          freeze: 0,
          spin: 4,
          tilt: x === "glide" ? 3 : 17,
          yaw: x === "glide" ? 0 : -22,
          enter: 0.32,
        });
      if (mcInfo(x) && !humanoid(x)) {
        mo.burst = defaultMove(x);
        mo.power = 100;
        mo.fxColor = palettes[mo.burst];
        mo.spin = 4;
        mo.enter = 0.3;
        mo.freeze = 1.35;
      }
      if (mo.photo || mo.gif) {
        mo.ox = 70;
        mo.px = 27;
        mo.py = mo.oy;
        mo.pSize = 41;
      }
      return moUpdate();
    case "mo_fav":
      db.artFav ??= [];
      db.artFav = db.artFav.includes(id)
        ? db.artFav.filter((k) => k !== id)
        : [...db.artFav, id];
      return moUpdate(false);
    case "mo_tab":
      moPane = +x;
      return moUpdate(false);
    case "mo_play":
      if (page === "actor" && moPlaying) {
        pausePose(moTime);
        return castRefreshPanel();
      }
      if (page === "actor" && !moPlaying)
        return castPlay(moTime >= sceneLength(mo) - 0.02 ? 0 : moTime);
      stopAudition();
      moPlaying = !moPlaying;
      moStart = performance.now() - moTime * 1000;
      return html('[data-a="mo_play"]', I(moPlaying ? "pause" : "play"));
    case "mo_again":
      if (page === "actor") return castPlay();
      return moRestart();
    case "mo_bg":
      moBg = (moBg + 1) % 3;
      $(".moView").className = "moView bg" + moBg;
      return;
    case "mo_no":
      delete mo.rig;
      mo.obj = "";
      mo.burst = 0;
      mo.ty = 50;
      mo.tx = 50;
      moPane = 0;
      return moUpdate();
    case "mo_skin":
      mo.obj = "skin";
      moPane = 1;
      mo.pose = 2;
      moAim();
      return moUpdate();
    case "mo_upload":
      return $("#moSkinFile").click();
    case "mo_import":
      return $("#moFile").click();
    case "mo_reset":
      mo = { ...moDefaults };
      moPane = 0;
      moEditing = null;
      return moUpdate();
    case "mo_preset": {
      let [, style, entry, fg, accent] = moPresets[+x];
      Object.assign(mo, {
        style,
        entry,
        fg,
        accent,
        font:
          [0, 0, 1, 1, 2, 3, 2, 0, 1, 0, 1, 4, 0, 2, 1, 1, 9, 0][style] ?? 0,
        tracking: style === 5 ? 9 : style === 3 ? 4 : 0,
      });
      moPane = 0;
      return moUpdate();
    }
    case "mo_save":
      return modal(
        "Сохранить шаблон",
        field(
          "Название",
          "moName",
          mo.title ||
            flatLabel(mo.photo) ||
            (mo.sky ? sceneSkies[mo.sky] : moRow(id)[0]),
          'maxlength="80"',
        ) + B("mo_commit", "В шаблоны", "save", "primary"),
      );
    case "mo_commit":
      (db.motionLibrary ??= []).push({
        ...structuredClone(mo),
        name: $("#moName").value.trim() || "Шаблон",
      });
      save(true);
      closePop();
      return toast("Шаблон сохранён");
    case "mo_saved":
      return modal(
        "Шаблоны",
        (db.motionLibrary || [])
          .map(
            (m, i) =>
              `<div class="between">${B("mo_load:" + i, esc(m.name), "play", "ghost")}${Q("mo_drop:" + i, "trash", "Удалить")}</div>`,
          )
          .join("") ||
          empty("Нажми «Сохранить» в редакторе, чтобы добавить шаблон."),
      );
    case "mo_drop":
      db.motionLibrary.splice(+x, 1);
      if (page === "actor") {
        save();
        return castAction("cast_saved");
      }
      save();
      return motionAction("mo_saved");
    case "mo_load":
      if (db.motionLibrary[+x].actor) {
        castInit(db.motionLibrary[+x]);
        closePop();
        moRemember();
        return nav("actor");
      }
      if (page === "actor" && !db.motionLibrary[+x].track?.route) {
        closePop();
        return openDesign(structuredClone(db.motionLibrary[+x]));
      }
      if (db.motionLibrary[+x].track?.route || page === "goals")
        return goalLoad(+x);
      mo = structuredClone(db.motionLibrary[+x]);
      closePop();
      return moUpdate();
    case "mo_apply": {
      if (page === "goals") moRemember();
      if (
        !mo.obj &&
        !mo.title &&
        !mo.subtitle &&
        !mo.photo &&
        !mo.sky &&
        !mo.gif &&
        !mo.track &&
        !mo.dust
      )
        throw Error("Добавь текст или модель");
      await ensureScene(mo);
      p.fx ??= [];
      edCheckpoint();
      const f = {
        id:uid(),type: "motion",
        i: 0,
        mine: "",
        file: videoProject === p.id ? mediaName : "",
        at: videoProject === p.id ? +playHead.toFixed(3) : 0,
        size: 100,
        volume: 0,
        y: 50,
        duration: sceneLength(mo),
        design: structuredClone(mo),
      };
      if (moEditing && p.fx.includes(moEditing)) {
        moEditing.design = f.design;
        moEditing.duration = f.duration;
        edSelected = p.fx.indexOf(moEditing);
      } else if (mo.sky) {
        p.fx.unshift(f);
        edSelected = 0;
      } else edSelected = p.fx.push(f) - 1;
      moEditing = null;
      projectAction(p);
      save(true);
      award();
      return nav("room");
    }
    case "mo_export":
      return modal(
        "Сохранить вставку",
        (page === "goals" ? glExportPanel() : "") +
          `<p>${mo.actor ? "MOV включает выбранную реплику. GIF и кадры без звука." : "Звук добавляется при экспорте видео через таймлайн."} Без выбранного фона сохраняется прозрачность. MOV сохраняет полупрозрачные края, частицы и тени в одном видеофайле. PNG — текущий кадр. ZIP содержит последовательность PNG с альфа-каналом, GIF — зацикленную анимацию.</p><div class="mPair"><label>Длинная сторона<select id="moRes"><option>640</option><option>960</option><option selected>1280</option><option>1920</option></select></label><label>Кадров в секунду<select id="moRate"><option>12</option><option selected>20</option><option>24</option><option>30</option></select></label></div><div class="wrap">${["MOV", "GIF", "PNG", "ZIP"].map((n) => B("mo_out:" + n, n, "dl", "primary")).join("")}</div><small id="moProgress">GIF до 960 пикселей. Для монтажа выбирай MOV с альфа-каналом или ZIP.</small>${B("mo_cancel", "Отмена", "", "ghost")}`,
      );
    case "mo_cancel":
      moCancel = true;
      closePop();
      return;
    case "mo_out":
      return moDownload(x);
    case "mo_credits":
      return modal(
        "Источники и использование",
        `<p>${esc(mcSource(mo.obj)?.title || "")} · ${esc(mcSource(mo.obj)?.author || "")} · ${esc(mcSource(mo.obj)?.license || "")}</p>${B("va_notice", "Лицензии Java-паков", "dl")}<p>Объекты 3D и часть иконок — Netforge, Quaternius и Kenney, CC0. Булава — Lorc, Game-icons.net, CC BY 3.0. Текстуры VoxeLibre — XSSheep и участники, CC BY-SA 3.0. Для них сохраняй указание автора и условия лицензии при публикации.</p>${B("mo_notice", "Сохранить атрибуцию", "dl")}`,
      );
    case "mo_notice":
      return download("Forge-Credits.txt", moCredits());
  }
}
function moCredits() {
  const credits = [
    ...new Set([mo.obj, mo.hand].filter((k) => mcInfo(k)?.author)),
  ]
    .map((k) => {
      const a = mcSource(k);
      return [
        moRow(k)[0],
        a.author,
        a.title,
        a.license,
        a.page,
        "Java model rendered and animated in Forge.",
      ].join(" · ");
    })
    .join("\n");
  return (
    credits +
    "\nVoxeLibre / Pixel Perfection, XSSheep & contributors. https://github.com/VoxeLibre/VoxeLibre/tree/4492ce6ff8d856daa4567abe2ea689f4e7a39842/textures · CC BY-SA 3.0 https://creativecommons.org/licenses/by-sa/3.0/ · textures rendered in 3D.\nSpiked mace, Lorc, https://game-icons.net/1x1/lorc/spiked-mace.html · CC BY 3.0 https://creativecommons.org/licenses/by/3.0/ · background removed and voxelized.\nNetforge asset library 0.2.0, Quaternius, Kenney and contributors · CC0."
  );
}
const moBlob = (c) =>
  new Promise((res, rej) =>
    c.toBlob(
      (blob) => (blob ? res(blob) : rej(Error("Не удалось закодировать кадр"))),
      "image/png",
    ),
  );
async function moDownload(type) {
  if (moSaving) return;
  const single = $("#glPiece")?.value === "one";
  const m = structuredClone(mo);
  if ($("#glAlpha")?.checked) {
    m.sky = 0;
    m.photo = "";
    m.gif = "";
  }
  const seg = single ? glClip(m) : [0, sceneLength(m)];
  const fps = +$("#moRate").value,
    size = Math.min(+$("#moRes").value, type === "GIF" ? 960 : 1920);
  const frames =
      type === "PNG" ? 1 : Math.max(1, Math.round(fps * (seg[1] - seg[0]))),
    files = {},
    c = document.createElement("canvas");
  [c.width, c.height] = moDims(m, size);
  let mov = type === "MOV" ? new AlphaMovie(c.width, c.height, fps) : null,
    g = c.getContext("2d", { willReadFrequently: true }),
    gif = type === "GIF" ? forgeGIF.GIFEncoder() : null;
  const name =
    "Forge-" +
    (single ? "Step-" + (glNode + 1) + "-" : "") +
    safeAsset(
      m.title ||
        flatLabel(m.photo) ||
        (m.sky ? sceneSkies[m.sky] : moRow(m.obj)[0]),
    );
  const time = moTime;
  stopAudition();
  moSaving = true;
  moCancel = false;
  moPlaying = false;
  html('[data-a="mo_play"]', I("play"));
  try {
    await ensureScene(m);
    const pcm = mov && m.actor?.voice ? await castPCM(m, frames, fps) : null;
    await document.fonts.ready;
    let bytes = 0;
    for (let j = 0; j < frames; j++) {
      if (moCancel || !$("#moProgress")) return;
      g.clearRect(0, 0, c.width, c.height);
      drawMotion(
        g,
        c.width,
        c.height,
        m,
        type === "PNG" ? time : seg[0] + j / fps,
        sceneLength(m),
      );
      if (mov) mov.add(g);
      else if (gif) {
        let px = g.getImageData(0, 0, c.width, c.height).data;
        const palette = forgeGIF.quantize(px, 128, {
          format: "rgba4444",
          oneBitAlpha: true,
        });
        const idx = forgeGIF.applyPalette(px, palette, "rgba4444"),
          transparentIndex = palette.findIndex((p) => p[3] === 0);
        gif.writeFrame(idx, c.width, c.height, {
          palette,
          delay:
            Math.round(((j + 1) * 100) / fps) * 10 -
            Math.round((j * 100) / fps) * 10,
          transparent: transparentIndex >= 0,
          transparentIndex: Math.max(0, transparentIndex),
          dispose: 2,
        });
      } else {
        const data = await moBlob(c);
        if (type === "PNG") {
          download(name + ".png", data);
          closePop();
          return;
        }
        files["frames/" + String(j).padStart(5, "0") + ".png"] = new Uint8Array(
          await data.arrayBuffer(),
        );
        bytes += data.size;
        if (bytes > 320 * 1024 * 1024)
          throw Error("Больше 320 МБ. Уменьши длину или разрешение.");
      }
      fill("#moProgress", `Кадр ${j + 1} из ${frames} · ${fps} к/с`);
      if (j % 2 === 0) await new Promise((r) => setTimeout(r, 0));
    }
    if (mov) download(name + ".mov", mov.finish(pcm));
    else if (gif) {
      gif.finish();
      download(name + ".gif", gif.bytes(), "image/gif");
    } else {
      files["credits.txt"] = new TextEncoder().encode(moCredits());
      download(
        name + "-" + fps + "fps.zip",
        ForgeZip(files, { level: 0 }),
        "application/zip",
      );
    }
    if ($("#moProgress")) closePop();
    toast("Вставка готова");
  } catch (e) {
    if ($("#moProgress")) fill("#moProgress", e.message);
    else toast(e.message);
  } finally {
    moSaving = false;
  }
}
