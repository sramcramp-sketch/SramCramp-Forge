"use strict";
let glDigit = 0,
  glPane = 0,
  glNode = 0,
  glPoint = 0,
  glHistory = [],
  glFuture = [],
  glLast = "",
  glTarget = null,
  glPreview = 11,
  glGuides = false;
function goalInit(design, layer = null) {
  mo = structuredClone(design);
  moProject = "goals:" + current().id;
  moEditing = layer;
  glHistory = [];
  glFuture = [];
  glLast = JSON.stringify(mo);
  glTarget = null;
  glDigit = 0;
  glPane = mo.track.layout === "count" ? 2 : 0;
  glPoint = glNode = 0;
  glGuides = false;
  moTime = mo.duration;
  moPlaying = false;
  drawing = false;
}
function startGoals(layer = null) {
  const draft = current().goalDraft;
  goalInit(
    layer?.design ||
      (draft?.track?.digits && validMotion(draft) ? draft : goalRecipe()),
    layer,
  );
  nav("goals");
}
function goalLoad(index) {
  const m = db.motionLibrary[index];
  closePop();
  if (!m.track) return openDesign(structuredClone(m));
  if (!m.track.route) return goalConvert(m);
  if (page !== "goals") {
    goalInit(m);
    saveGoal();
    return nav("goals");
  }
  mo = structuredClone(m);
  glNode = glPoint = 0;
  glPane = mo.track.layout === "count" ? 2 : 0;
  goalRefresh();
}
function goalConvert(old) {
  const m = structuredClone(old),
    b = m.track;
  Object.assign(b, goalSettings(), {
    layout: "line",
    look: "glass",
    flow: "linear",
    route: [
      [b.x, b.y],
      [Math.min(100, b.x + b.width), b.y],
    ],
  });
  b.nodes.forEach((c) => {
    c.at = c.pos;
  });
  goalInit(m, moEditing);
  saveGoal();
  nav("goals");
}
function saveGoal() {
  const next = JSON.stringify(mo);
  if (next !== glLast) {
    if (!glTarget || glTarget !== document.activeElement) {
      glHistory.push(glLast);
      if (glHistory.length > 55) glHistory.shift();
    }
    glTarget = document.activeElement.matches("input:not([type=file]),textarea")
      ? document.activeElement
      : null;
    glFuture = [];
    glLast = next;
  }
  current().goalDraft = structuredClone(mo);
  save();
  if ($("#glUndo")) goalUndoState();
}
function goalUndoState() {
  $("#glUndo button").disabled = !glHistory.length;
  $("#glUndo button:last-child").disabled = !glFuture.length;
}
function goalUndo(redo) {
  const source = redo ? glFuture : glHistory;
  if (!source.length) return;
  (redo ? glHistory : glFuture).push(glLast);
  glLast = source.pop();
  glTarget = null;
  mo = JSON.parse(glLast);
  glNode = glPoint = 0;
  goalRefresh();
}
function goalRefresh(t = mo.duration) {
  glDigit = clamp(glDigit, 0, mo.track.more?.length || 0);
  const scroll = $(".glSide .moControls")?.scrollTop || 0;
  glPoint = clamp(glPoint, 0, mo.track.route.length - 1);
  glNode = clamp(glNode, 0, mo.track.nodes.length - 1);
  pausePose(t);
  moRemember();
  render();
  if ($(".glSide .moControls")) $(".glSide .moControls").scrollTop = scroll;
}
function goalGrab(m, a, d, w, h) {
  const b = m.track,
    route = structuredClone(b.route);
  const n = [b.digits, ...(b.more || [])]
    .reverse()
    .find(
      (n) =>
        Math.abs(d - n.y) <= n.size * 1.1 &&
        Math.abs(a - n.x) < (n.size * 3.1 * Math.min(w, h)) / w,
    );
  const number = b.layout !== "line" && !!n;
  const title =
    !number &&
    m.title &&
    Math.abs(d - m.ty) < m.fontSize &&
    Math.abs(a - m.tx) < 24;
  const origin = number ? [n.x, n.y] : [m.tx, m.ty];
  return (x, y) => {
    const dx = x - a,
      dy = y - d;
    if (number || title) {
      const X = Math.round(clamp(origin[0] + dx, 0, 100)),
        Y = Math.round(clamp(origin[1] + dy, 0, 100));
      if (number) {
        n.x = X;
        n.y = Y;
      } else {
        m.tx = X;
        m.ty = Y;
      }
    } else {
      const shift = (i, v) =>
        clamp(
          v,
          -Math.min(...route.map((q) => q[i])),
          100 - Math.max(...route.map((q) => q[i])),
        );
      const X = shift(0, dx),
        Y = shift(1, dy);
      b.route = route.map((p) => [
        +(p[0] + X).toFixed(2),
        +(p[1] + Y).toFixed(2),
      ]);
    }
  };
}
document.addEventListener("keydown", (e) => {
  if (
    page !== "goals" ||
    $("#pop").open ||
    e.target.matches("input,textarea,select,[contenteditable]")
  )
    return;
  if ((e.ctrlKey || e.metaKey) && ["KeyZ", "KeyY"].includes(e.code)) {
    e.preventDefault();
    goalUndo(e.shiftKey || e.code === "KeyY");
  } else if (e.code === "Space" && !e.repeat && !e.target.closest("button")) {
    e.preventDefault();
    motionAction("mo_play");
  }
});

const glPick = (key, label, value, options) =>
  `<label>${label}<select data-gl="${key}">${options.map(([k, n]) => `<option value="${esc(k)}" ${k === value ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label>`;
const glRange = (key, label, v, min = 0, max = 100, step = 1) =>
  `<label class="mRange">${label}<output>${v}</output><input data-gl="${key}" type="range" min="${min}" max="${max}" step="${step}" value="${v}"></label>`;
const glCheck = (key, label, on) =>
  `<label class="row"><input type="checkbox" data-gl="${key}" ${on ? "checked" : ""}>${label}</label>`;
const glColor = (key, label, v) =>
  `<label>${label}<input type="color" data-gl="${key}" value="${v}"></label>`;
const glNumber = (key, label, v, min = 0, max = 999999, step = 1) =>
  `<label>${label}<input type="number" min="${min}" max="${max}" step="${step}" data-gl="${key}" value="${v}"></label>`;
const glText = (key, label, v, max = 48) =>
  `<label>${label}<input maxlength="${max}" data-gl="${key}" value="${esc(v)}"></label>`;
const glTime = (n) => Number(n.toFixed(2));
function glRail() {
  const m = mo,
    b = m.track,
    full = sceneLength(m),
    width = (m.duration * 100) / full;
  return `<div class="glTicks">${Array.from({ length: 6 }, (_, i) => `<span>${glTime((i * full) / 5)} с</span>`).join("")}</div>
 <div id="glRail"><div class="glSpan" style="width:${width}%"></div>
 ${b.nodes.map((c, i) => `<button type="button" class="glMark ${i === glNode ? "sel" : ""}" data-cue="${i}" style="left:${(cueStart(m, c) * 100) / full}%" title="${esc(c.text)} · ${glTime(cueStart(m, c))} с">${i + 1}</button>`).join("")}
 <i id="glHead" style="left:${(moTime * 100) / full}%"></i></div>`;
}
function glStrip() {
  return (
    mo.track.nodes
      .map(
        (c, i) =>
          `<button data-a="gl_node:${i}" class="glCard ${i === glNode ? "on" : ""}"><span class="glThumb">${modelThumbs[c.media] ? `<img src="${modelThumbs[c.media]}" alt="">` : I(c.media ? "image" : "flag")}</span><span><b>${esc(c.text || "Событие " + (i + 1))}</b><small>${glTime(cueStart(mo, c))} с ${c.sound ? " · ♪" : ""}</small></span></button>`,
      )
      .join("") +
    (mo.track.nodes.length < 16
      ? B("gl_add", "Этап", "plus", "mini ghost glNew")
      : "")
  );
}
function goalPage(p) {
  if (moProject !== "goals:" + p.id)
    goalInit(
      validMotion(p.goalDraft) && p.goalDraft.track?.digits
        ? p.goalDraft
        : goalRecipe(),
    );
  const b = mo.track,
    editing = p.fx?.includes(moEditing);
  return `<div class="glToolbar between"><div class="wrap">${B("gl_gallery", "Заготовки", "spark", "mini on")}${B("gl_saved", "Мои полосы", "folder", "mini ghost")}
 <div id="glUndo" class="tools">${Q("gl_undo", "undo", "Отменить • Ctrl+Z")}${Q("gl_redo", "redo", "Повторить • Ctrl+Y")}</div></div>
 <div class="tools">${B("gl_plan", "План ролика", "check", "mini ghost")}${B("mo_save", "Сохранить", "save", "mini")}${B("mo_export", "Скачать", "dl", "mini")}${B("mo_apply", editing ? "Обновить слой" : "В монтаж · " + clock(playHead), "plus", "primary mini")}</div></div>
 <section class="glWorkspace"><div class="glMain">
 <div class="glMonitor box"><div class="between"><div class="glModes tools">${[
   ["both", "Вместе"],
   ["line", "Полоса"],
   ["count", "Счётчик"],
 ]
   .map(([key, title]) =>
     B(
       "gl_layout:" + key,
       title,
       "",
       "mini " + (key === b.layout ? "on" : "ghost"),
     ),
   )
   .join("")}</div>
 <div class="tools">${B("gl_back", mo.sky ? sceneSkies[mo.sky] : glPreview ? "Фон просмотра" : "Прозрачно", "image", "mini ghost")}${B("gl_ratio", ["16:9", "1:1", "9:16"][mo.ratio], "", "mini", "Изменить формат кадра")}</div></div>
 <div class="moView bg0"><canvas id="moCanvas"></canvas><div id="moStatus"></div></div>
 <div class="transport row">${Q("mo_play", moPlaying ? "pause" : "play", "Пауза или пуск")}${Q("mo_again", "loop", "Сначала")}${Q("cx_listen", "sound", "Воспроизвести со звуком")}<input type="range" aria-label="Время" id="moScrub" min="0" max="${sceneLength(mo)}" step=".01" value="${moTime}"><small id="moClock"></small></div></div>
 <div class="glScore box"><div class="between"><b>События · ${b.nodes.length}</b><small>Перетаскивай номера по времени</small>${B("gl_pane:5", "Время", "clock", "mini ghost")}</div>
 <div class="glRuler">${glRail()}</div><div class="glStrip">${glStrip()}</div></div></div>
 <div class="glSide moRight"><div class="glTabs">${["Этап", "Путь", "Счётчик", "Стиль", "Частицы", "Время"].map((n, i) => B("gl_pane:" + i, n, "", "mini " + (glPane === i ? "on" : "ghost"))).join("")}</div><div class="moControls stack">${glInspector()}</div></div></section>`;
}
function glInspector() {
  const b = mo.track,
    c = b.nodes[glNode],
    a = b.digits,
    p = "track.nodes." + glNode + ".",
    z = "track.digits.";
  if (glPane === 0)
    return `<div class="between"><h3>Этап ${glNode + 1}</h3><div class="tools">${Q("gl_prev", "prev", "Предыдущий")}${Q("gl_next", "next", "Следующий")}${Q("gl_clone", "copy", "Дублировать")}${b.nodes.length > 1 ? Q("gl_delete", "trash", "Удалить этап") : ""}</div></div>
 ${glText(p + "text", "Подпись", c.text)}
 <div class="mPair">${glNumber("when", "Появление, с", glTime(cueStart(mo, c)), 0, mo.duration, 0.01)}${glNumber(p + "pos", "На пути, %", c.pos, 0, 100, 0.1)}</div>
 ${["steps", "keys"].includes(a.mode) && b.layout !== "line" ? glNumber(p + "value", "Счёт после события", c.value ?? goalCount(b, goalTime(c) / 100)) : ""}
 ${glPick(p + "media", "Значок", c.media, [["", "Номер этапа"], ...glModelKeys(), ...fxKeys("gifs"), ...stillKeys(), ...Object.entries(stillIcons).map(([k, a]) => ["icon_" + k, a[0]])])}
 ${cxFile(p + "media")}
 ${glPick(p + "behavior", "Поведение", c.behavior || "plain", [
   ["plain", "Появиться и остаться"],
   ["check", "Силуэт → галочка"],
   ["card", "Открыть карточку"],
   ["ride", "Двигаться по пути"],
 ])}
 ${c.behavior === "card" ? glNumber(p + "cardTime", "Карточка, с", c.cardTime || 1.35, 0.2, 10, 0.05) : ""}
 ${glPick(p + "flow", "До этой точки", c.flow || "", [
   ["", "Как вся полоса"],
   ["linear", "Равномерно"],
   ["smooth", "Плавно"],
   ["step", "Скачок"],
 ])}
 <div class="mPair">${glPick(p + "effect", "Анимация", c.effect || "bounce", [
   ["bounce", "Пружина"],
   ["lift", "Вылет"],
   ["flip", "Переворот"],
   ["spin", "Вращение"],
   ["fade", "Наплыв"],
   ["stamp", "Удар"],
 ])}${glNumber(p + "pop", "Вход, с", c.pop ?? 0.34, 0.05, 2, 0.01)}</div>
 ${glRange(p + "zoom", "Масштаб, %", c.zoom ?? 100, 30, 200)}
 <div class="mPair">${glColor(p + "color", "Обводка", c.color || mo.accent)}${glPick(
   p + "flash",
   "Вспышка",
   c.flash || "",
   [
     ["", "Нет"],
     ["green", "Зелёная"],
     ["red", "Красная"],
   ],
 )}</div>
 ${glPick(p + "sound", "Звук при появлении", c.sound, soundKeys())}${cxFile(p + "sound", true)}${B("cx_listen", "Слушать сцену", "sound", "mini")}`;
  if (glPane === 1) return glRoutePanel(b);
  if (glPane === 2) return glDigitPanel(b);
  if (glPane === 3)
    return `<h3>Оформление</h3><div class="glLooks">${glLooks.map(([k, n, color]) => `<button class="mini ${b.look === k ? "on" : ""}" data-a="gl_look:${k}"><i style="background:${color}"></i>${n}</button>`).join("")}</div>
 ${glText("title", "Заголовок", mo.title, 500)}
 <div class="mPair">${moSelect("style", "Вид заголовка", moStyles)}${moSelect("font", "Шрифт", moFontNames)}</div>
 ${moRange("fontSize", "Размер заголовка", 3, 44)}
 <div class="glTri">${glColor("fg", "Текст", mo.fg)}${glColor("accent", "Линия", mo.accent)}${glColor("track.bg", "Подложка", b.bg)}</div>
 ${glPick("track.shape", "Рамка значков", b.shape, [
   ["round", "Круг"],
   ["square", "Квадрат"],
   ["diamond", "Ромб"],
   ["free", "Без рамки"],
 ])}
 ${glRange("track.size", "Размер значков", b.size, 3, 22)}
 ${glRange("track.thickness", "Толщина полосы", b.thickness, 0.3, 5, 0.05)}
 ${glCheck("track.labels", "Подписи", b.labels)}${glCheck("track.ghost", "Показывать будущие этапы", b.ghost)}${glCheck("track.trail", "Искры на конце линии", b.trail)}
 ${moSelect("sky", "Фон в готовом видео", sceneSkies)}
 ${mo.sky ? moRange("shadeBg", "Затемнить", 0, 90) + moRange("drift", "Движение фона", 0, 200) : ""}`;
  if (glPane === 4) return dustControls();
  return (
    timingControls() +
    glPick("track.flow", "Заполнение", b.flow, [
      ["smooth", "Плавно между этапами"],
      ["linear", "Линейно"],
      ["step", "Скачками"],
    ]) +
    moSelect("entry", "Вход заголовка", moEntries) +
    moSelect("exitMode", "Выход", [
      "Без выхода",
      "Затухание",
      "Вверх",
      "Уменьшение",
    ]) +
    moRange("enter", "Вход, с", 0, 4, 0.05) +
    moRange("exit", "Выход, с", 0, 4, 0.05) +
    glPick("cueSound", "Звук на старте", mo.cueSound || "", soundKeys()) +
    cxFile("cueSound", true) +
    glRange("gain", "Общая громкость, %", mo.gain ?? 75) +
    B("cx_listen", "Проиграть со звуком", "sound", "mini")
  );
}

const glPaths = [
  [
    "Вниз",
    [
      [10, 31],
      [88, 70],
    ],
  ],
  [
    "Вверх",
    [
      [10, 74],
      [88, 32],
    ],
  ],
  [
    "Прямая",
    [
      [10, 51],
      [90, 51],
    ],
  ],
  [
    "Вертикаль",
    [
      [28, 27],
      [28, 84],
    ],
  ],
  [
    "Зигзаг",
    [
      [10, 35],
      [35, 65],
      [60, 37],
      [88, 70],
    ],
  ],
  [
    "Ступени",
    [
      [10, 35],
      [36, 35],
      [36, 53],
      [60, 53],
      [60, 72],
      [88, 72],
    ],
  ],
  [
    "Дуга",
    [
      [11, 68],
      [30, 35],
      [70, 35],
      [89, 68],
    ],
  ],
  [
    "Петля",
    [
      [12, 38],
      [81, 38],
      [85, 65],
      [18, 72],
    ],
  ],
];
const glLooks = [
  ["neon", "Неон", "#ff4ca4", "#140e24"],
  ["glass", "Лёд", "#65e8ff", "#08182e"],
  ["retro", "Пиксели", "#85f763", "#10281c"],
  ["gold", "Золото", "#ffaf38", "#231017"],
];
function glRoutePanel(b) {
  const pt = b.route[glPoint];
  return `<div class="between"><h3>Направление</h3>${B("gl_reverse", "Развернуть", "loop", "mini ghost")}</div>
 <div class="glPaths">${glPaths.map(([n, pts], i) => `<button class="mini" data-a="gl_path:${i}"><svg viewBox="0 0 100 90"><polyline points="${pts.map((p) => p.join(",")).join(" ")}" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round"/><circle cx="${pts.at(-1)[0]}" cy="${pts.at(-1)[1]}" r="8" fill="currentColor"/></svg>${n}</button>`).join("")}</div>
 ${glCheck("track.smooth", "Сгладить углы", b.smooth)}
 ${B("gl_draw", glGuides ? "Закончить линию" : "Нарисовать свой путь", "pen", "mini " + (glGuides ? "on" : ""))}
 <small>${glGuides ? "Зажми мышь и нарисуй путь на кадре. При отпускании сгладим углы." : "Перетаскивай точки на кадре. Для изгиба добавь промежуточную точку."}</small>
 ${glPick("track.runner", "Кто движется по линии", b.runner || "", [["", "По настройкам этапа"], ...glModelKeys(), ...fxKeys("gifs"), ...stillKeys()])}${cxFile("track.runner")}
 <div class="between"><b>Точка ${glPoint + 1} из ${b.route.length}</b><div class="tools">${Q("gl_prevPt", "prev", "Предыдущая")}${Q("gl_nextPt", "next", "Следующая")}${Q("gl_addPt", "plus", "Добавить точку")}${b.route.length > 2 ? Q("gl_delPt", "trash", "Удалить точку") : ""}</div></div>
 ${glRange("track.route." + glPoint + ".0", "X, %", pt[0], 0, 100, 0.1)}
 ${glRange("track.route." + glPoint + ".1", "Y, %", pt[1], 0, 100, 0.1)}
 ${B("gl_space", "Расставить этапы равномерно", "loop", "mini ghost")}`;
}
function glDigitPanel(b) {
  const list = [b.digits, ...(b.more || [])],
    a = list[glDigit],
    z = glDigit ? "track.more." + (glDigit - 1) + "." : "track.digits.";
  return `<div class="wrap">${list.map((v, i) => B("gl_digit:" + i, esc(v.label || "Счёт " + (i + 1)), "", "mini " + (i === glDigit ? "on" : ""))).join("")}${list.length < 4 ? Q("gl_newDigit", "plus", "Ещё один счётчик") : ""}${glDigit ? Q("gl_delDigit", "trash", "Удалить счётчик") : ""}</div>
 ${glText(z + "label", "Название", a.label || "", 32)}
 <div class="between"><h3>Счётчик</h3>${B("gl_pixel", "Пиксели 9/29", "", "mini ghost")}</div>
 ${glPick(z + "mode", "Изменение числа", a.mode, [
   ["fixed", "Фиксированное"],
   ["tween", "От числа к числу"],
   ["steps", "По событиям"],
   ["keys", "По ключам с переходами"],
 ])}
 <div class="mPair">${!["steps", "keys"].includes(a.mode) ? glNumber(z + "now", a.mode === "fixed" ? "Сейчас" : "В конце", a.now) : glNumber(z + "from", "В начале", a.from)}${glNumber(z + "total", "Всего", a.total, 1)}</div>
 ${a.mode === "tween" ? glNumber(z + "from", "В начале", a.from) + glRange(z + "start", "Начало набора, %", a.start, 0, 99) + glRange(z + "finish", "Конец набора, %", a.finish, 1, 100) : ""}
 ${["steps", "keys"].includes(a.mode) ? `<div class="glScores">${b.nodes.map((c, i) => glNumber("track.nodes." + i + "." + scoreKey(a), c.text || "Этап " + (i + 1), c[scoreKey(a)] ?? goalCount(b, goalTime(c) / 100, a))).join("")}</div>` : ""}
 <div class="mPair">${glPick(z + "font", "Цифры", a.font, [
   ["pixel", "Пиксели"],
   ["bold", "Жирные"],
   ["thin", "Узкие"],
 ])}${glPick(z + "unit", "Формат", a.unit, [
   ["/", "9 / 29"],
   ["из", "9 из 29"],
   [":", "9 : 29"],
   ["%", "Процент"],
 ])}</div>
 <div class="glTri">${glColor(z + "ink", "Число", a.ink)}${glColor(z + "slash", "Знак", a.slash)}${glColor(z + "end", "Итог", a.end)}</div>
 ${glCheck(z + "plate", "Тёмная подложка", a.plate)}
 ${glRange(z + "size", "Высота цифр", a.size, 3, 28)}
 ${glRange(z + "x", "X, %", a.x)}${glRange(z + "y", "Y, %", a.y)}
 <small>Чтобы переместить счётчик, потяни его на кадре.</small>`;
}
const glRecipes = [
  ["Цель", "Броня, ферма и элитры", 0],
  ["Счётчик", "Пиксельный счёт 9/29", 1],
  ["Главы", "От вступления к финалу", 2],
  ["Маршрут", "Путешествие по локациям", 3],
  ["Дни", "История выживания", 4],
  ["Добыча", "Рост от 0 до 64", 5],
  ["Отсчёт", "Десять секунд до старта", 6],
  ["С нуля", "Пустая полоса", 7],
  ["План ролика", "Отмечай сделанное", 8],
  ["Статистика", "Смерти, алмазы, дни", 9],
];
function glRecipe(i) {
  const m = goalRecipe(),
    b = m.track,
    d = b.digits;
  if (i === 1 || i === 6) {
    m.title = "";
    b.layout = "count";
    Object.assign(d, { mode: "fixed", x: 50, y: 50, size: 18, plate: false });
  }
  if (i === 6) {
    Object.assign(d, {
      mode: "tween",
      from: 10,
      now: 0,
      total: 10,
      finish: 100,
    });
    m.duration = 10;
  }
  if ([2, 3, 4, 7].includes(i)) {
    b.layout = "line";
    m.title = ["", "", "ГЛАВЫ", "ПУТЬ", "ДНИ", "", "", ""][i];
    b.route = structuredClone(glPaths[i === 3 ? 4 : i === 4 ? 5 : 2][1]);
    const names = {
      2: ["Вступление", "Битва", "Финал"],
      3: ["Деревня", "Шахта", "Портал"],
      4: ["День 1", "День 50", "День 100"],
      7: ["", "", ""],
    };
    b.nodes.forEach((v, j) => {
      v.media = "";
      v.text = names[i][j];
    });
    if (i === 7) {
      b.nodes = [{ text: "", pos: 0, at: 0, media: "", sound: "" }];
      b.labels = false;
      b.ghost = false;
    }
  }
  if (i === 5) {
    m.title = "ДОБЫЧА";
    b.nodes.forEach((v, j) => (v.value = [8, 32, 64][j]));
    d.total = 64;
    b.shape = "square";
    m.accent = "#83fa75";
    b.look = "retro";
  }
  if (i === 3) {
    b.smooth = true;
    b.runner = "glide";
  }
  if (i === 8) {
    b.layout = "line";
    m.title = "ПЛАН";
    b.route = structuredClone(glPaths[2][1]);
    b.nodes.forEach((v, j) => {
      v.text = ["Найти броню", "Построить ферму", "Добыть элитры"][j];
      v.behavior = "check";
    });
  }
  if (i === 9) {
    m.title = "";
    b.layout = "count";
    Object.assign(d, { label: "Смерти", x: 23, y: 50, size: 7, total: 5 });
    b.nodes.forEach((v, j) =>
      Object.assign(v, {
        value: j,
        value1: [0, 12, 56][j],
        value2: [1, 6, 9][j],
      }),
    );
    b.more = [
      { ...d, label: "Алмазы", slot: 1, x: 50, total: 64, ink: "#58eaff" },
      { ...d, label: "Дни", slot: 2, x: 77, total: 100, ink: "#fff16a" },
    ];
  }
  return m;
}
async function glGallery() {
  modal(
    "Полосы и счётчики",
    `<div class="cxRecipes glGallery">${glRecipes.map(([n, s, i]) => `<button data-a="gl_use:${i}"><canvas data-example="${i}" width="320" height="180"></canvas><b>${n}</b><small>${s}</small></button>`).join("")}</div>`,
  );
  for (const canvas of $$("[data-example]")) {
    const m = glRecipe(+canvas.dataset.example);
    try {
      await ensureScene(m);
    } catch {
      continue;
    }
    if (!canvas.isConnected) break;
    const g = canvas.getContext("2d");
    drawMotion(g, 320, 180, m, m.duration, sceneLength(m));
  }
}

function goalAction(k, x) {
  if (k === "gl_convert") return goalConvert(mo);
  const b = mo.track,
    a = glDigit ? b.more[glDigit - 1] : b.digits,
    j = +x,
    N = b.nodes.length,
    R = b.route.length;
  let time = mo.duration;
  switch (k) {
    case "gl_plan":
      return glPlan();
    case "gl_done":
      b.nodes[j].done = !b.nodes[j].done;
      moRemember();
      render();
      return glPlan();
    case "gl_commitPlan": {
      closePop();
      saveGoal();
      return goalRefresh();
    }
    case "gl_planAdd": {
      const name = $("#glTask").value.trim();
      if (!name || N >= 16) return;
      b.nodes.push({
        text: name,
        media: "",
        sound: "",
        behavior: "check",
        done: false,
        pos: 92,
        at: 92,
      });
      b.nodes.forEach((v, i) => {
        v.at = v.pos = glTime((100 * (i + 0.35)) / (N + 0.7));
      });
      moRemember();
      render();
      return glPlan();
    }
    case "gl_tasks": {
      const todo = (db.daily[day()]?.tasks || []).filter((t) => t.name);
      if (!todo.length) return toast("На сегодня нет задач");
      b.nodes = todo
        .slice(0, 16)
        .map((t, i, arr) => ({
          text: t.name.slice(0, 48),
          media: "",
          sound: "",
          behavior: "check",
          done: t.done,
          at: glTime((90 * (i + 0.5)) / arr.length),
          pos: glTime((100 * (i + 0.5)) / arr.length),
        }));
      glNode = 0;
      glPane = 0;
      closePop();
      break;
    }
    case "gl_gallery":
      return glGallery();
    case "gl_saved":
      return modal(
        "Мои полосы",
        (db.motionLibrary || [])
          .map((m, i) =>
            m.track
              ? `<div class="between">${B("gl_load:" + i, esc(m.name), "play", "ghost")}${Q("gl_drop:" + i, "trash", "Удалить")}</div>`
              : "",
          )
          .join("") ||
          empty("Нажми «Сохранить», чтобы сделать свою заготовку."),
      );
    case "gl_drop":
      db.motionLibrary.splice(j, 1);
      save();
      return goalAction("gl_saved");
    case "gl_load":
      return goalLoad(j);
    case "gl_use":
      closePop();
      mo = glRecipe(j);
      glPoint = glNode = 0;
      glPane = mo.track.layout === "count" ? 2 : 0;
      time = mo.duration;
      break;
    case "gl_undo":
    case "gl_redo":
      return goalUndo(k === "gl_redo");
    case "gl_layout":
      if (x === "count" && b.layout !== "count") {
        if (mo.title) {
          b.hiddenTitle = mo.title;
          mo.title = "";
        }
      }
      if (x !== "count" && b.layout === "count" && b.hiddenTitle && !mo.title) {
        mo.title = b.hiddenTitle;
        delete b.hiddenTitle;
      }
      b.layout = x;
      glPane = x === "count" ? 2 : 0;
      break;
    case "gl_pane":
      glPane = j;
      glGuides = false;
      if ((j === 1 && b.layout === "count") || (j === 2 && b.layout === "line"))
        b.layout = "both";
      break;
    case "gl_digit":
      glDigit = j;
      break;
    case "gl_newDigit": {
      const group = (b.more ??= []);
      if (group.length >= 3) return;
      const slot = [1, 2, 3].find((v) => !group.some((n) => n.slot === v));
      group.push({
        ...goalSettings().digits,
        slot,
        label: ["", "Смерти", "Алмазы", "Дни"][slot],
        mode: "fixed",
        now: 0,
        total: [0, 5, 64, 100][slot],
        x: 83,
        y: 15 + slot * 22,
        size: 6,
      });
      glDigit = group.length;
      break;
    }
    case "gl_delDigit":
      if (glDigit) {
        b.nodes.forEach((c) => delete c[scoreKey(a)]);
        b.more.splice(glDigit - 1, 1);
        glDigit = 0;
      }
      break;
    case "gl_pixel":
      Object.assign(a, {
        font: "pixel",
        mode: "fixed",
        ink: "#23ff39",
        slash: "#ffffff",
        end: "#ff182d",
        unit: "/",
        now: 9,
        total: 29,
        plate: false,
      });
      break;
    case "gl_back":
      return modal(
        "Фон просмотра",
        `<small>Меняется только просмотр. Фон для экспорта выбирай в разделе «Стиль».</small><div class="wrap">${[0, 11, 9, 12, 15, 16].map((i) => B("gl_preview:" + i, i ? sceneSkies[i] : "Шахматка", "", "mini" + (i === glPreview ? " on" : ""))).join("")}</div>`,
      );
    case "gl_preview":
      glPreview = j;
      closePop();
      break;
    case "gl_ratio":
      mo.ratio = (mo.ratio + 1) % 3;
      break;
    case "gl_node":
    case "gl_next":
    case "gl_prev":
      glNode =
        k === "gl_node" ? j : (glNode + (k === "gl_prev" ? N - 1 : 1)) % N;
      glPane = 0;
      time = Math.min(mo.duration, cueStart(mo, b.nodes[glNode]) + 0.38);
      break;
    case "gl_delete":
      if (N > 1) b.nodes.splice(glNode, 1);
      break;
    case "gl_clone":
    case "gl_add": {
      if (N >= 16) return toast("До 16 событий");
      const clone = k === "gl_clone",
        c = clone
          ? structuredClone(b.nodes[glNode])
          : {
              text: "Этап " + (N + 1),
              media: "piston",
              sound: "",
              value: a.total,
            };
      const bounds = [0, ...b.nodes.map(goalTime).sort((a, b) => a - b), 100];
      let at = 50,
        gap = -1;
      for (let i = 1; i < bounds.length; i++)
        if (bounds[i] - bounds[i - 1] > gap) {
          gap = bounds[i] - bounds[i - 1];
          at = (bounds[i] + bounds[i - 1]) / 2;
        }
      c.at = glTime(at);
      c.pos = glTime(100 * goalProgress(b, at / 100));
      b.nodes.push(c);
      glNode = N;
      glPane = 0;
      break;
    }
    case "gl_space":
      b.nodes.forEach(
        (c, i) => (c.pos = glTime(((i + 0.25) * 100) / (N - 0.5))),
      );
      break;
    case "gl_path":
      b.route = structuredClone(glPaths[j][1]);
      b.smooth = j === 6;
      glPoint = 0;
      glGuides = false;
      break;
    case "gl_reverse":
      b.route.reverse();
      glPoint = 0;
      break;
    case "gl_draw":
      glGuides = !glGuides;
      break;
    case "gl_addPt": {
      if (R >= 128) return toast("До 128 точек");
      const i = Math.min(glPoint, R - 2),
        u = b.route[i],
        v = b.route[i + 1];
      b.route.splice(i + 1, 0, [
        glTime((u[0] + v[0]) / 2),
        glTime((u[1] + v[1]) / 2),
      ]);
      glPoint = i + 1;
      break;
    }
    case "gl_delPt":
      if (R > 2) b.route.splice(glPoint, 1);
      break;
    case "gl_prevPt":
    case "gl_nextPt":
      glPoint = (glPoint + (k === "gl_prevPt" ? R - 1 : 1)) % R;
      break;
    case "gl_look": {
      const [key, , accent, bg] = glLooks[j];
      b.look = key;
      b.bg = bg;
      mo.accent = accent;
      b.shape = j === 2 ? "square" : "round";
      break;
    }
  }
  if (glPane !== 1) glGuides = false;
  goalRefresh(time);
  $(".glSide .moControls").scrollTop = 0;
}

function glModelKeys() {
  return [
    ...(mcSkin() ? [["skin", "Персонаж · мой скин"]] : []),
    ...emblemKeys(),
    ...vaultKeys("all")
      .filter(
        (id) =>
          (id !== "skin" &&
            !emblems[id] &&
            !mcInfo(id)?.skin &&
            !!models3D[id]) ||
          (!!mcInfo(id)?.elements && !mcInfo(id)?.skin),
      )
      .map((id) => [id, moRow(id)[0]]),
  ];
}
function glPlan() {
  const items = mo.track.nodes;
  modal(
    "План · " + esc(current().title),
    `<div class="between"><b>Сделано ${items.filter((x) => x.done).length} из ${items.length}</b>${B("gl_commitPlan", "Готово", "check", "mini primary")}</div>
 ${bar((100 * items.filter((x) => x.done).length) / items.length)}
 ${items.map((c, i) => B("gl_done:" + i, esc(c.text || "Этап " + (i + 1)), c.done ? "check" : "box", c.done ? "green" : "ghost")).join("")}
 ${items.length < 16 ? `<div class="row"><input id="glTask" placeholder="Что сделать за ролик?" maxlength="48">${B("gl_planAdd", "Добавить", "plus", "mini")}</div><small>При добавлении сюда этапы распределятся равномерно. Для точной настройки используй шкалу событий.</small>` : ""}
 <small>Галочки служат для планирования. В самом видео прохождение задаётся временем этапа.</small>
 ${db.daily[day()]?.tasks?.length ? B("gl_tasks", "Заменить этапы задачами на сегодня", "cal", "mini") : ""}`,
  );
}
function goalFrame(g, c) {
  const w = c.width,
    h = c.height;

  if (glPane === 1 && !moPlaying) {
    g.save();
    mo.track.route.forEach(([x, y], i) => {
      g.beginPath();
      g.arc((x * w) / 100, (y * h) / 100, Math.max(5, w / 135), 0, Math.PI * 2);
      g.fillStyle = i === glPoint ? "#ff69b8" : "white";
      g.fill();
      g.strokeStyle = "#20112d";
      g.lineWidth = 2;
      g.stroke();
    });
    g.restore();
  }
  $("#glHead").style.left = (100 * moTime) / sceneLength(mo) + "%";
}
function glCanvas(c, e) {
  const b = mo.track,
    box = c.getBoundingClientRect();
  const xy = (ev) => [
    glTime(clamp((100 * (ev.clientX - box.left)) / box.width, 0, 100)),
    glTime(clamp((100 * (ev.clientY - box.top)) / box.height, 0, 100)),
  ];
  pausePose(moTime);
  if (drawing && mo.dust) return drawTrail(c, e);
  const [x, y] = xy(e),
    move = goalGrab(mo, x, y, c.width, c.height);
  const distance = ([u, v], [p, q]) =>
    Math.hypot(((u - p) * box.width) / 100, ((v - q) * box.height) / 100);
  let drag = -1,
    stroke = [];
  if (glPane === 1 && glGuides) {
    stroke = [[x, y]];
    b.smooth = true;
  } else if (glPane === 1) {
    const ds = b.route.map((p) => distance(p, [x, y]));
    if (Math.min(...ds) < 24) drag = glPoint = ds.indexOf(Math.min(...ds));
  }
  c.setPointerCapture(e.pointerId);
  c.onpointermove = (v) => {
    const pt = xy(v);
    if (stroke.length) {
      if (distance(stroke.at(-1), pt) < 7) return;
      stroke.push(pt);
      if (stroke.length > 128) stroke = stroke.filter((_, i) => !(i % 2));
      b.route = stroke.slice();
    } else if (drag >= 0) b.route[drag] = pt;
    else move(...pt);
  };
  c.onlostpointercapture = () => {
    c.onpointermove = null;
    if (stroke.length) {
      glGuides = false;
      glPoint = 0;
    }
    goalRefresh(moTime);
  };
}
function goalBind(c) {
  goalUndoState();
  moBindInputs();
  const target = $(".moControls"),
    prior = target.oninput;
  target.oninput = (e) => {
    const el = e.target,
      k = el.dataset.gl,
      b = mo.track;
    if (!k) {
      prior(e);
      if (
        ["duration", "hold"].includes(el.dataset.cx) ||
        ["exit", "exitMode"].includes(el.dataset.mo)
      )
        glSync();
      return;
    }
    if (el.type === "number" && el.value === "") return;
    const number = el.type === "range" || el.type === "number";
    let val = number
      ? clamp(+el.value, +el.min, +el.max)
      : el.type === "checkbox"
        ? el.checked
        : el.value;
    if (number && el.step === "1") val = Math.round(val);
    if (k === "when")
      b.nodes[glNode].at = Math.min(99, glTime((100 * val) / mo.duration));
    else {
      const parts = k.split("."),
        prop = parts.pop(),
        obj = parts.reduce((o, n) => o[n], mo);
      obj[prop] = val;
      if (prop === "start" && val >= obj.finish) obj.finish = val + 1;
      if (prop === "finish" && val <= obj.start) obj.start = val - 1;
    }
    if (el.type === "range") el.previousElementSibling.textContent = val;
    pausePose(
      k === "when" || k.endsWith(".pos")
        ? Math.min(mo.duration, cueStart(mo, b.nodes[glNode]) + 0.38)
        : mo.duration,
    );
    moRemember();
    if (k === "when" || k.endsWith(".text") || k.endsWith(".sound")) glSync();
  };
  target.onchange = (e) => {
    const el = e.target,
      k = el.dataset.gl;
    if (k && el.type === "number")
      el.value =
        k === "when"
          ? glTime(cueStart(mo, mo.track.nodes[glNode]))
          : k.split(".").reduce((o, n) => o[n], mo);
    if (
      k &&
      (el.tagName === "SELECT" || k.endsWith(".start") || k.endsWith(".finish"))
    )
      goalRefresh(moTime);
  };
  function glSync() {
    html(".glRuler", glRail());
    html(".glStrip", glStrip());
    glWire();
  }
  function glWire() {
    const rail = $("#glRail");
    rail.onpointerdown = (e) => {
      const rect = rail.getBoundingClientRect(),
        mark = e.target.closest("[data-cue]"),
        full = sceneLength(mo);
      if (mark) glNode = +mark.dataset.cue;
      const node = mo.track.nodes[glNode];
      rail.setPointerCapture(e.pointerId);
      let moved = false;
      rail.onpointermove = (v) => {
        const time = full * clamp((v.clientX - rect.left) / rect.width, 0, 1);
        if (!mark) return pausePose(time);
        if (Math.abs(v.clientX - e.clientX) < 2 && !moved) return;
        moved = true;
        node.at = clamp(glTime((100 * time) / mo.duration), 0, 99);
        mark.style.left = (100 * cueStart(mo, node)) / full + "%";
        pausePose(Math.min(mo.duration, cueStart(mo, node) + 0.28));
      };
      if (!mark) rail.onpointermove(e);
      rail.onlostpointercapture = () => {
        rail.onpointermove = null;
        if (mark) goalAction("gl_node", glNode);
      };
    };
  }
  glWire();
  c.onpointerdown = (e) => glCanvas(c, e);
  const currentCard = $(".glStrip button.on");
  if (currentCard)
    $(".glStrip").scrollLeft = Math.max(0, currentCard.offsetLeft - 120);
}

function glExportPanel() {
  const c = mo.track.nodes[glNode];
  return `<div class="glOut stack"><h3>DaVinci Resolve · MOV с альфа-каналом</h3>
 <label>Фрагмент<select id="glPiece"><option value="all">Вся вставка</option><option value="one">Этап ${glNode + 1} · ${esc(c.text)}</option></select></label>
 <div class="mPair"><label>До события, с<input type="number" step=".05" min="0" max="10" id="glBefore" value="0.35"></label><label>После события, с<input type="number" step=".05" min=".1" max="15" id="glAfter" value="1.2"></label></div>
 <label class="row"><input type="checkbox" id="glAlpha" checked>Прозрачный фон</label>
 <small>Для этапа берём участок общей сцены вокруг события. Фон просмотра и направляющие останутся только в редакторе.</small></div>`;
}
function glClip(m) {
  const t = cueStart(m, m.track.nodes[glNode]);
  return [
    Math.max(0, t - clamp(+$("#glBefore").value, 0, 10)),
    Math.min(sceneLength(m), t + clamp(+$("#glAfter").value, 0.1, 15)),
  ];
}
