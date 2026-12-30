"use strict";
let studioSlot = 0,
  studioEvent = -1,
  studioTab = 0,
  studioClipboard,
  studioMotion,
  studioGroup = new Set();
const studioCases = [
  ["impact19","Ночная дуэль","Дубль Codex · 12 секунд · HP и цели"],
  ["village", "Разговор жителей", "Фермер и библиотекарь"],
  ["duo", "Диалог с зомби", "Два независимых персонажа"],
  ["tools", "Распад инструментов", "Броня остаётся, затем появляются блоки"],
  ["ench", "Зачарование", "Стол и книжная полка"],
  ["seq", "Заполнение", "По очереди, слева направо"],
  ["gear", "Смена инструмента", "Предмет из слота в руке"],
  ["clock", "Обратный отсчёт", "Голубой объёмный таймер"],
  ["last", "Последние секунды", "Тревога и распад на нуле"],
  ["explain", "Объяснение", "Персонаж с иллюстрацией"],
  ["all", "Испытание", "Скин, таймер и хотбар"],
  ["upgrade", "Улучшение", "От дерева до незерита"],
  ["recipe", "Рецепт кирки", "Три ряда и результат крафта"],
  ["start", "На старт", "Три, два, один и вспышка"],
  ["squad", "Команда", "Скин и два моба"],
];
const studioKind = (f) =>
  ({
    bar: ["Хотбар", "#44dccc"],
    clock: ["Таймер", "#64baff"],
    grid: ["Сетка", "#858fff"],
    mark: ["Выделение", "#ffbc49"],
  })[f.design?.hud?.kind] ||
  (f.design?.actor ? ["Персонаж", "#ff86bc"] : edKinds[f.type]);
function studioTicks(f) {
  const b = f.design?.hud;
  let times = (f.motion16?.points || []).map((k) => k.t);
  if (b?.kind === "bar")
    times.push(
      ...hudEvents(b).flatMap((s) => [
        s.start,
        s.stop,
        s.action >= 0 ? s.handAt : 0,
      ]),
    );
  if (b?.kind === "clock")
    times.push(...b.stops.map((k) => k.t / b.speed + b.delay));
  return [...new Set(times)]
    .filter((t) => t > 0 && t < f.duration)
    .map(
      (t) =>
        '<em class="cueTick" style="left:' +
        (t / f.duration) * 100 +
        '%" title="' +
        edStamp(t) +
        '"></em>',
    )
    .join("");
}
function studioShelf() {
  return (
    '<div class="stShelf">' +
    [
      ["bar", "Хотбар", "box"],
      ["clock", "Таймер", "timer"],
      ["actor", "Персонаж", "people"],
      ["photo", "Картинка", "image"],
      ["grid", "Сетка", "grid"],
      ["mark", "Стрелка", "arrow"],
    ]
      .map(([k, n, i]) => B("st_add:" + k, n, i, "mini"))
      .join("") +
    mini17("explain","Объяснение","image")+mini17("rank","Рейтинг","star")+'<span class="grow"></span>' +
    B(
      "st_ratio",
      ["16:9", "1:1", "9:16"][current().studioRatio || 0],
      "",
      "mini",
      "Формат без исходного видео",
    ) +
    Q("st_loop", "loop", "Повторять выделенный фрагмент") +
    Q("st_collapse", "menu", "Свернуть свойства") +
    "</div>"
  );
}
const stPair = (a, b) => '<div class="mPair">' + a + b + "</div>";
function stFields(object, prefix) {
  const input = (key, title, min = 0, max = 90, step = 0.05) =>
    "<label>" +
    title +
    '<input data-st="' +
    prefix +
    "." +
    key +
    '" type="number" step="' +
    step +
    '" min="' +
    min +
    '" max="' +
    max +
    '" value="' +
    edRound(object[key]) +
    '"></label>';
  const color = (key, title) =>
    '<label class="stColor">' +
    title +
    '<input type="color" data-st="' +
    prefix +
    "." +
    key +
    '" value="' +
    esc(object[key]) +
    '"></label>';
  const select = (key, title, values) =>
    "<label>" +
    title +
    '<select data-st="' +
    prefix +
    "." +
    key +
    '">' +
    values
      .map((row, i) => {
        const [k, v] = Array.isArray(row) ? row : [i, row];
        return (
          '<option value="' +
          esc(String(k)) +
          '" ' +
          (String(k) === String(object[key]) ? "selected" : "") +
          ">" +
          esc(v) +
          "</option>"
        );
      })
      .join("") +
    "</select></label>";
  const toggle = (key, title) =>
    '<label class="stCheck"><input data-st="' +
    prefix +
    "." +
    key +
    '" type="checkbox" ' +
    (object[key] ? "checked" : "") +
    ">" +
    title +
    "</label>";
  return { input, color, select, toggle };
}
function studioLayerTools(f) {
  return (
    '<div class="tools stLayer">' +
    B("st_z:1", "Вперёд", "next", "mini") +
    B("st_z:-1", "Назад", "prev", "mini") +
    B(
      "st_lock",
      f.locked ? "Открыть" : "Закрепить",
      "",
      "mini " + (f.locked ? "on" : ""),
    ) +
    B(
      "st_group",
      f.bundle ? "Разъединить" : "Связать",
      "",
      "mini",
      "Ctrl + клик по дорожкам для выбора группы",
    ) +
    "</div>"
  );
}
function animationPanel(f) {
  const a = f.motion16 || layerDefaults(),
    { input: n, select: l } = stFields(a, "a");
  return (
    '<details class="stFold"><summary>Движение и ключевые кадры</summary><div class="stack">' +
    stPair(
      l("entry", "Вход", layerEffects),
      l("leave", "Выход", layerEffects),
    ) +
    stPair(
      l("loop", "В кадре", layerLoops),
      n("span", "Переход, с", 0.05, 10),
    ) +
    stPair(n("power", "Сила", 0, 3), n("speed", "Скорость", 0, 5)) +
    stPair(
      n("x", "Сдвиг X, %", -150, 150, 1),
      n("y", "Сдвиг Y, %", -150, 150, 1),
    ) +
    stPair(
      n("scale", "Размер, %", 1, 500, 1),
      n("rotate", "Угол, °", -720, 720, 1),
    ) +
    stPair(
      n("alpha", "Видимость, %", 0, 100, 1),
      B("st_key", "Ключ", "plus", "mini on"),
    ) +
    '<div class="tools">' +
    a.points
      .map(
        (v, i) =>
          B("st_goto:" + i, v.t + " с", "", "mini") +
          Q("st_unkey:" + i, "x", "Удалить ключ"),
      )
      .join("") +
    "</div>" +
    stPair(
      B("st_copyfx", "Копировать", "copy", "mini"),
      B("st_pastefx", "Применить", "", "mini"),
    ) +
    "</div></details>"
  );
}
function currentSlot(b) {
  studioSlot = clamp(studioSlot, 0, b.slots.length - 1);
  if (b.events[studioEvent]?.index !== studioSlot) studioEvent = -1;
  return b.events[studioEvent] || b.slots[studioSlot];
}
function slotTiles(b, picker = false) {
  return (
    '<div class="stSlots" style="--slots:' +
    Math.min(9, b.slots.length) +
    '">' +
    b.slots
      .map((v, i) => {
        const src = mcThumb(v.key) || db.customArt?.[v.key]?.preview;
        return (
          '<button type="button" class="' +
          (studioSlot === i ? "picked" : "") +
          '" data-a="st_slot:' +
          i +
          '" data-slot="' +
          i +
          '" title="' +
          esc(v.key ? moRow(v.key)[0] : "Слот " + (i + 1)) +
          '">' +
          (src ? '<img draggable="false" src="' + esc(src) + '">' : i + 1) +
          "</button>"
        );
      })
      .join("") +
    "</div>"
  );
}
const slotFx = [
  "Сразу",
  "Отскок",
  "Частицы",
  "Снизу",
  "Сверху",
  "Вращение",
  "Вспышка",
  "По диагонали",
];
function hudPanel(m) {
  const b = m.hud,
    { input: n, select: l, color: c, toggle: t } = stFields(b, "b"),
    p = stFields(m, "m");
  const pair = stPair;
  const transform =
    '<details class="stFold"><summary>Положение и размер</summary><div class="stack">' +
    pair(p.input("ox", "X, %", 0, 100, 1), p.input("oy", "Y, %", 0, 100, 1)) +
    pair(
      p.input("size", "Размер, %", 2, 200, 1),
      p.input("roll", "Поворот, °", -360, 360, 1),
    ) +
    p.input("opacity", "Видимость, %", 0, 100, 1) +
    "</div></details>";
  if (b.kind === "grid")
    return (
      pair(c("color", "Поле"), c("line", "Линии")) +
      pair(
        n("gap", "Столбцы", 5, 160, 1),
        n("thick", "Толщина", 0.25, 8, 0.25),
      ) +
      pair(
        n("alpha", "Яркость, %", 0, 100, 1),
        n("drift", "Движение", -50, 50, 1),
      ) +
      pair(
        n("fade", "Виньетка", 0, 100, 1),
        p.input("opacity", "Видимость, %", 0, 100, 1),
      )
    );
  if (b.kind === "mark")
    return (
      l("shape", "Фигура", ["Стрелка", "Овал", "Рамка"]) +
      pair(c("color", "Цвет"), n("width", "Толщина", 1, 40, 1)) +
      transform
    );
  let tabs =
    b.kind === "bar"
      ? ["Слоты", "Стиль", "Частицы"]
      : ["Время", "Стиль", "Эффекты"];
  let body =
    '<div class="stTabs">' +
    tabs
      .map((v, i) =>
        B("st_tab:" + i, v, "", "mini " + (i === studioTab ? "on" : "ghost")),
      )
      .join("") +
    "</div>";
  if (b.kind === "bar") {
    const s = currentSlot(b),
      z = stFields(s, "s");
    if (!studioTab) {
      body +=
        slotTiles(b) +
        pair(
          B(
            "st_pick",
            s.key ? esc(moRow(s.key)[0]) : "Предмет",
            "box",
            "mini on",
          ),
          B("st_clear", "Очистить", "trash", "mini ghost"),
        );
      body +=
        '<div class="tools">' +
        B(
          "st_event:-1",
          "№" + (studioSlot + 1) + " · старт",
          "",
          "mini " + (studioEvent < 0 ? "on" : ""),
        ) +
        b.events
          .map((v, i) =>
            v.index === studioSlot
              ? B(
                  "st_event:" + i,
                  v.start + " c",
                  "",
                  "mini " + (studioEvent === i ? "on" : ""),
                )
              : "",
          )
          .join("") +
        B("st_next", "Замена", "plus", "mini") +
        "</div>";
      body +=
        pair(
          z.input("start", "Вход, с", 0, 86400),
          z.input("stop", "Выход, с · 0 нет", 0, 86400),
        ) +
        pair(
          z.select("inFx", "Появление", slotFx),
          z.select("outFx", "Исчезновение", slotFx),
        ) +
        pair(
          z.input("span", "Переход, с", 0.05, 5),
          z.input("qty", "Количество", 1, 999, 1),
        ) +
        pair(
          z.input("wear", "Прочность, %", 0, 100, 1),
          n("step", "Интервал, с", 0, 30),
        );
      body +=
        '<div class="tools">' +
        B("st_order:1", "По очереди", "", "mini") +
        B("st_order:-1", "Обратно", "", "mini") +
        B("st_order:0", "Вместе", "", "mini") +
        "</div>";
      body += z.select("action", "Действие скина", [
        [-1, "Без связи"],
        ...[
          "Показать",
          "Замахнуться",
          "Добывать",
          "Защититься",
          "Натянуть лук",
          "Поднять",
          "Рассмотреть",
          "Подбросить",
          "Выбросить",
          "Убрать",
          "Взять",
          "Передать",
          "Съесть",
          "Выпить",
          "Поставить",
          "Держать",
        ].map((k, i) => [i, k]),
      ]);
      if (s.action >= 0)
        body +=
          pair(
            z.input("handAt", "Взять, с", 0, 86400),
            z.input("handEnd", "Убрать, с · 0 авто", 0, 86400),
          ) +
          l("actorId", "Применить к", [
            ["", "Все персонажи"],
            ...edLayers().flatMap((f, i) =>
              humanoid(f.design?.obj) && f.id
                ? [[f.id, moRow(f.design.obj)[0] + " · слой " + (i + 1)]]
                : [],
            ),
          ]) +
          (edLayers().some((f) => humanoid(f.design?.obj))
            ? ""
            : B("st_add:actor", "Добавить персонажа", "people", "mini"));
      body +=
        pair(
          z.select("sound", "Звук входа", soundKeys()),
          z.select("endSound", "Звук выхода", soundKeys()),
        ) + p.input("gain", "Громкость, %", 0, 100, 1);
    }
    if (studioTab === 1)
      body +=
        pair(
          B("st_count:-1", "Убрать слот", "", "mini"),
          B("st_count:1", "Добавить слот", "", "mini"),
        ) +
        n("active", "Выделить слот · 0 нет", 0, b.slots.length, 1) +
        t("vertical", "Вертикально") +
        t("recolor", "Свои цвета вместо ванильных") +
        pair(c("frame", "Рамка"), c("back", "Ячейки")) +
        pair(c("focus", "Выбор"), n("fill", "Заливка, %", 0, 100, 1)) +
        pair(
          z.toggle("tint", "Цвет слота №" + (studioSlot + 1)),
          z.color("ink", "Оттенок"),
        );
    if (studioTab === 2)
      body +=
        pair(
          n("count", "Количество", 1, 300, 1),
          n("pixel", "Размер, %", 10, 400, 5),
        ) +
        pair(
          n("radius", "Разлёт, %", 0, 600, 5),
          n("gravity", "Гравитация", -300, 500, 5),
        ) +
        pair(
          n("wind", "Ветер", -350, 350, 5),
          n("lifetime", "Время, с", 0.05, 10),
        ) +
        pair(
          n("swirl", "Вращение", 0, 50, 1),
          n("shine", "Свечение", 0, 100, 1),
        ) +
        pair(t("dye", "Свой цвет"), c("dust", "Частицы")) +
        B("st_break", "Распад в курсоре", "spark", "mini on");
  } else {
    if (!studioTab) {
      body +=
        l("mode", "Режим", [
          "От числа до числа",
          "Секундомер",
          "Стоп-кадр",
          "По ключам",
        ]) +
        pair(
          n("from", "Начало", 0, 999999, 0.01),
          n("to", "Цель", 0, 999999, 0.01),
        ) +
        pair(
          n("delay", "Задержка, с", 0, 86400),
          n("speed", "Скорость", 0.05, 100),
        ) +
        l("format", "Отображение", [
          "0:01",
          "00:01",
          "00:00:01",
          "59.99",
          "Число",
          "Дни",
        ]);
      if (b.mode === 3)
        body +=
          B("st_timekey", "Записать цель в курсоре", "plus", "mini") +
          b.stops
            .map((k, i) =>
              B("st_untime:" + i, k.t + " с · " + k.v, "x", "mini"),
            )
            .join("");
      body +=
        pair(l("tick", "Тик", soundKeys()), l("done", "Финиш", soundKeys())) +
        p.input("gain", "Громкость, %", 0, 100, 1);
    }
    if (studioTab === 1)
      body +=
        '<div class="stStyles">' +
        hudStyles
          .map(([name, face, edge], i) =>
            B(
              "st_style:" + i,
              '<b style="color:' +
                face +
                ";text-shadow:-2px 2px " +
                edge +
                '">0:01</b>' +
                name,
              "",
              "mini " + (i === b.style ? "on" : ""),
            ),
          )
          .join("") +
        "</div>" +
        pair(c("face", "Цифры"), c("edge", "Грань")) +
        pair(c("rim", "Блик"), n("depth", "Глубина", 0, 24, 1)) +
        pair(
          n("lines", "Полосы, %", 0, 100, 1),
          n("glow", "Свечение", 0, 100, 1),
        );
    if (studioTab === 2)
      body +=
        l("fx", "Смена цифр", [
          "Сразу",
          "Отскок",
          "Переворот",
          "Прокрутка",
          "Тряска",
          "Пульсация",
        ]) +
        pair(n("alert", "Тревога, с", 0, 999, 1), c("alertColor", "Цвет")) +
        t("burst", "Распад при достижении цели");
  }
  return body + transform;
}
function studioInput(e, commit) {
  const el = e.target,
    field = el.dataset.st;
  if (!field) return false;
  const f = edLayer(),
    m = f.design,
    b = m?.hud,
    [type, key] = field.split(".");
  if (el.value === "" && el.type === "number" && !commit) return true;
  const obj =
    type === "s"
      ? currentSlot(b)
      : type === "a"
        ? (f.motion16 ??= layerDefaults())
        : type === "b"
          ? b
          : m;
  let val =
    el.type === "number"
      ? clamp(num(el.value), +el.min, +el.max)
      : el.type === "checkbox"
        ? el.checked
        : typeof obj[key] === "number"
          ? +el.value
          : el.value;
  if (el.type === "number" && +el.step === 1) val = Math.round(val);
  obj[key] = val;
  if (key === "frame" || key === "back" || key === "fill") b.recolor = true;
  if (key === "dust") b.dye = true;
  if (key === "ink") obj.tint = true;
  if (commit && el.type === "number") el.value = val;
  if (
    commit &&
    [
      "obj",
      "profession",
      "biome",
      "rank",
      "performance",
      "action",
      "mode",
      "actorId",
      "sound",
      "endSound",
      "tick",
      "done",
      "gain",
      "handAt",
      "handEnd",
      "start",
      "stop",
      "delay",
      "speed",
      "from",
      "to",
    ].includes(key)
  ) {
    if (key === "performance") obj.performance = +val;
    if (type === "s" && key === "action" && val >= 0 && !obj.handAt)
      obj.handAt = obj.start;
    studioReload();
    return true;
  }
  edTick();
  edDrawRows();
  save();
  return true;
}
function studioReload() {
  const side = $("#edInspector"),
    scroll = side?.scrollTop || 0;
  edRebuild();
  const active = ed;
  const restore = () => {
    if (ed !== active) return;
    if ($("#edInspector")) $("#edInspector").scrollTop = scroll;
    if (!ed.ready && Date.now() < limit) requestAnimationFrame(restore);
  };
  const limit = Date.now() + 3500;
  restore();
}

function studioPlace(layers, at = playHead) {
  edCheckpoint();
  for (const f of layers) {
    f.at = edRound(f.at + at);
    edLayers().push(f);
  }
  edSelected = edLayers().length - 1;
  studioGroup.clear();
  studioSlot = studioTab = 0;
  studioEvent = -1;
  playHead = at + Math.min(0.6, layers.at(-1).duration / 2);
  edOut = 0;
  closePop();
  edRebuild();
}
function studioTemplates() {
  const saved = current().studioScenes || [];
  modal(
    "Сцены",
    savedScenes18(saved)+'<div class="stCases">' +
      studioCases
        .map(([id, n, d]) =>
          B(
            "st_case:" + id,
            '<canvas width="336" height="189" data-case="' +
              id +
              '"></canvas><strong>' +
              n +
              "</strong><small>" +
              d +
              "</small>",
            "",
            "plain",
          ),
        )
        .join("") +
      "</div>" +
      "<small>Слои добавятся в курсор. Существующие дорожки сохранятся.</small>",
  );
  previewSaved18(saved);
  (async () => {
    for (const canvas of $$("[data-case]")) {
      if (!canvas.isConnected) break;
      const id = canvas.dataset.case;
      try {
        const layers=templateLayers(id);
        for (const f of layers) await ensureScene(f.design);
        paintFX(
          canvas,
          layers,
          id === "impact19" ? 7.72 : id === "tools" ? 2.7 : id === "last" ? 8.5 : 2.1,
        );
        canvas.dataset.ready = "1";
      } catch (e) {
        canvas.title = e.message;
      }
    }
  })();
}
function studioPicker() {
  const b = edLayer().design.hud;
  modal(
    "Предметы хотбара",
    '<div id="stDrop">' +
      slotTiles(b, true) +
      '</div><div class="row"><input class="grow" id="stSearch" type="search" placeholder="Поиск по названию или minecraft:id"><select id="stSource">' +
      vaultSelect(Object.keys(vanilla).length ? "vanilla" : "all") +
      '</select></div><div class="stResults"></div><small>Перетащи предмет на слот или нажми, чтобы поставить в выделенный.</small>' +
      B("st_done", "Готово", "check", "primary"),
  );
  let changed = false,
    observer;
  const picker = $("#stDrop");
  $("#pop").addEventListener(
    "close",
    () => {
      observer?.disconnect();
      if (changed && page === "room" && ed) studioReload();
    },
    { once: true },
  );
  const draw = () => {
    observer?.disconnect();
    const q = $("#stSearch").value,
      items = vaultKeys($("#stSource").value).filter((k) => vanillaMatch(k, q));
    const results = $(".stResults");
    results.innerHTML =
      items
        .map(
          (k) =>
            '<button type="button" class="plain" draggable="true" data-id="' +
            esc(k) +
            '" data-a="st_put:' +
            esc(k) +
            '"><span>' +
            vaultThumb(k) +
            "</span>" +
            esc(moRow(k)[0]) +
            "</button>",
        )
        .join("") || empty("Совпадений нет");
    const obs = (observer = new IntersectionObserver(
      (entries) => {
        for (const en of entries)
          if (en.isIntersecting) {
            const target = en.target,
              k = target.dataset.id;
            obs.unobserve(target);
            if (!target.isConnected) continue;
            hudImage(k)
              .then(() => {
                if (target.isConnected)
                  target.querySelector("span").innerHTML = vaultThumb(k);
              })
              .catch(() => {});
          }
      },
      { root: results },
    ));
    for (const el of results.children)
      if (el.dataset.id && !mcThumb(el.dataset.id)) obs.observe(el);
  };
  picker.addEventListener("updated", () => (changed = true));
  $("#stSearch").oninput = $("#stSource").onchange = draw;
  $(".stResults").ondragstart = (e) => {
    const el = e.target.closest("[data-id]");
    if (el) e.dataTransfer.setData("text/plain", el.dataset.id);
  };
  $("#stDrop").ondragover = (e) => e.preventDefault();
  $("#stDrop").ondrop = (e) => {
    e.preventDefault();
    const slot = e.target.closest("[data-slot]"),
      k = e.dataTransfer.getData("text/plain");
    if (!slot || !vaultKeys("all").includes(k)) return;
    studioSlot = +slot.dataset.slot;
    studioEvent = -1;
    studioAction("st_put", k);
  };
  draw();
  $("#stSearch").focus();
}
async function studioPhoto(file) {
  if (!file) return;
  if (
    !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
    file.size > 15 * 1048576
  )
    throw Error("Подойдут PNG, JPEG или WebP до 15 МБ");
  const image = await createImageBitmap(file),
    size = image.width * image.height;
  image.close();
  if (size > 36000000) throw Error("Максимум 36 мегапикселей");
  const id = uid(),
    r = await fetch("imports/" + id + ".picture", {
      method: "POST",
      body: file,
    });
  if (!r.ok) throw Error("Не удалось сохранить картинку");
  const key = "photo_" + id;
  (db.stills ??= {})[key] = { name: file.name, mime: file.type };
  return key;
}
function studioPickPhoto(replace = false) {
  modal(
    "Картинка",
    '<input type="file" id="stFile" accept="image/png,image/webp,image/jpeg"><div class="stPhotos">' +
      stillKeys()
        .map(([key, title]) =>
          B("st_picture:" + key, esc(title), "image", "mini"),
        )
        .join("") +
      "</div>",
  );
  $("#stFile").dataset.replace = replace;
  $("#stFile").onchange = async (e) => {
    try {
      const key = await studioPhoto(e.target.files[0]);
      if (key) await studioAction("st_picture", key);
    } catch (e) {
      toast(e.message);
    }
  };
}
const studioCopy = (list) => {
  const copy = structuredClone(list),
    ids = new Map();
  for (const f of copy) {
    const id = uid();
    if (f.id) ids.set(f.id, id);
    f.id = id;
    if(f.stage18){if(!ids.has(f.stage18))ids.set(f.stage18,uid());f.stage18=ids.get(f.stage18)}
    if (f.bundle) {
      if (!ids.has(f.bundle)) ids.set(f.bundle, uid());
      f.bundle = ids.get(f.bundle);
    }
  }
  for (const f of copy) {
    let b = f.design?.hud;
    if (b?.actorId && ids.has(b.actorId)) b.actorId = ids.get(b.actorId);
  }
  return copy;
};
async function studioAction(k, x) {
  if (!ed || cutting) return;
  const f = edLayer(),
    m = f?.design,
    b = m?.hud,
    s = b?.kind === "bar" ? currentSlot(b) : null,
    i = +x,
    arr = edLayers();
  edPause();
  if (k === "st_templates") return studioTemplates();
  if (k === "st_case") {
    const layers = templateLayers(x);
    studioPlace(layers);
    edSeek(playHead + (x === "tools" ? 2.14 : x === "all" ? 1.3 : 0));
    return;
  }
  if (k === "st_save")
    return modal(
      "Сохранить сцену",
      field(
        "Название",
        "stName",
        "Сцена " + ((current().studioScenes?.length || 0) + 1),
        'maxlength="64"',
      ) + B("st_store", "В этот проект", "check", "primary")+'<label><input id="only17" type="checkbox"> Только выделенные слои для библиотеки</label>'+mini17("save","В мои вставки","folder"),
    );
  if (k === "st_store") {
    const layers = arr.filter(edMatches);
    if (!layers.length) return toast("Добавь хотя бы один слой");
    const name = $("#stName").value.trim();
    if (!name) return;
    (current().studioScenes ??= []).push({
      name,
      layers: studioCopy(layers).map((f) => ({ ...f, file: "" })),
    });
    save(true);
    closePop();
    return toast("Сцена сохранена в этом проекте");
  }
  if (k === "st_saved")
    return studioPlace(studioCopy(current().studioScenes[i].layers));
  if (k === "st_forget") {
    current().studioScenes.splice(i, 1);
    save();
    return studioTemplates();
  }
  if (k === "st_export") return studioExportDialog();
  if (k === "st_render") return studioExport(x);
  if (k === "st_loop") {
    ed.loop = !ed.loop;
    $('[data-a="st_loop"]').classList.toggle("on", ed.loop);
    if (ed.loop) edSeek(edIn);
    return;
  }
  if (k === "st_collapse") return $(".edGrid").classList.toggle("stWide");
  if (k === "st_ratio") {
    if (ed.v) return toast("Формат задаёт исходное видео");
    current().studioRatio = ((current().studioRatio || 0) + 1) % 3;
    return edRebuild();
  }
  if (k === "st_add") {
    if (x === "photo") return studioPickPhoto();
    const d = x === "actor" ? studioActor() : makeHUD(x);
    d.gain ??= 80;
    if (x === "grid") {
      edCheckpoint();
      arr.unshift(studioLayer(d, 0, Math.max(ed.duration, 6)));
      edSelected = 0;
      return edRebuild();
    }
    return studioPlace([studioLayer(d)]);
  }
  if (k === "st_replace") return studioPickPhoto(true);
  if (k === "st_picture") {
    if ($("#stFile")?.dataset.replace === "true" && f?.design?.photo) {
      edCheckpoint();
      f.design.photo = x;
      closePop();
      return edRebuild();
    }
    return studioPlace([
      studioLayer({
        ...moDefaults,
        photo: x,
        obj: "",
        title: "",
        duration: 6,
        px: 68,
        py: 48,
        pSize: 42,
        picIn: 1,
        exitMode: 0,
      }),
    ]);
  }
  if (!f) return;
  if (k === "st_lock") {
    edCheckpoint();
    f.locked = !f.locked;
    save();
    return edUpdatePanel();
  }
  if (f.locked) return toast("Сначала открепи слой");
  if (k === "st_tab") {
    studioTab = i;
    return edUpdatePanel();
  }
  if (k === "st_slot") {
    studioSlot = i;
    studioEvent = -1;
    if ($("#stDrop")) return html("#stDrop", slotTiles(b));
    if (!b.slots[i].key) return studioPicker();
    return edUpdatePanel();
  }
  if (k === "st_event") {
    studioEvent = i;
    return edUpdatePanel();
  }
  if (k === "st_pick") return studioPicker();
  if (k === "st_done") {
    closePop();
    return;
  }
  if (k === "st_put") {
    edCheckpoint();
    s.key = x;
    if (studioEvent < 0 && studioSlot < b.slots.length - 1) studioSlot++;
    html("#stDrop", slotTiles(b));
    $("#stDrop").dispatchEvent(new Event("updated"));
    save();
    return;
  }
  const a = (f.motion16 ??= layerDefaults()),
    dt = edRound(clamp(playHead - f.at, 0, f.duration));
  if (k === "st_goto") {
    edSeek(f.at + a.points[i].t);
    Object.assign(a, a.points[i]);
    return edUpdatePanel();
  }
  if (k === "st_copyfx") {
    studioMotion = structuredClone(a);
    return toast("Движение скопировано");
  }
  edCheckpoint();
  switch (k) {
    case "st_z": {
      const to = clamp(edSelected + i, 0, arr.length - 1);
      arr.splice(edSelected, 1);
      arr.splice(to, 0, f);
      edSelected = to;
      break;
    }
    case "st_group": {
    if (f.bundle) {
        const group = f.bundle;
        arr.forEach((l) => {
          if (l.bundle === group) delete l.bundle;
        });
      } else {
        studioGroup.add(f);
        const list = arr.filter((l) => studioGroup.has(l));
        if (list.length < 2)
          return toast("Зажми Ctrl и выбери дорожки на шкале");
        const id = uid();
        list.forEach((l) => (l.bundle = id));
      }
      studioGroup.clear();
      break;
    }
    case "st_key": {
      const point = { t: dt };
      for (const k of ["x", "y", "scale", "rotate", "alpha"]) point[k] = a[k];
      a.points = [
        ...a.points.filter((p) => Math.abs(p.t - dt) > 0.005),
        point,
      ].sort((a, b) => a.t - b.t);
      edUpdatePanel();
      if ($(".stFold")) $(".stFold").open = true;
      save();
      return toast("Ключ · " + dt + " с");
    }
    case "st_unkey":
      a.points.splice(i, 1);
      break;
    case "st_pastefx":
      if (!studioMotion) return toast("Скопируй движение с другого слоя");
      f.motion16 = structuredClone(studioMotion);
      break;
    case "st_count":
      if (i < 0 && b.slots.length > 1) {
        b.slots.pop();
        b.events = b.events.filter((s) => s.index < b.slots.length);
        b.active = Math.min(b.active, b.slots.length);
      } else if (i > 0 && b.slots.length < 18) b.slots.push(hudSlot());
      break;
    case "st_style":
      clockStyle(b, i);
      break;
    case "st_timekey": {
      const t = edRound(Math.max(0, dt - b.delay) * b.speed);
      b.stops = [...b.stops.filter((s) => s.t !== t), { t, v: b.to }].sort(
        (a, b) => a.t - b.t,
      );
      break;
    }
    case "st_untime":
      b.stops.splice(i, 1);
      break;
    case "st_order": {
      let list = b.slots.filter((s) => s.key);
      if (i < 0) list.reverse();
      list.forEach((v, j) => {
        v.start = edRound((i ? j : 0) * b.step);
        v.handAt = v.start;
      });
      break;
    }
    case "st_next": {
      const start = edRound(Math.max(dt, s.start + 0.5));
      if (!s.stop || s.stop > start) s.stop = start;
      studioEvent =
        b.events.push({ ...hudSlot("", start), index: studioSlot }) - 1;
      save();
      return studioPicker();
    }
    case "st_clear":
      if (studioEvent < 0) b.slots[studioSlot] = hudSlot();
      else b.events.splice(studioEvent, 1);
      studioEvent = -1;
      break;
    case "st_break":
      s.outFx = 2;
      s.stop = Math.max(s.start + 0.01, dt);
      playHead = f.at + s.stop + 0.21;
      break;
    default:
      return;
  }
  studioReload();
}
function studioBind() {
  if (!ed.v)
    [ed.c.width, ed.c.height] = moDims(
      { ratio: current().studioRatio || 0 },
      960,
    );
  $("#edRail").addEventListener(
    "wheel",
    (e) => {
      if (!e.ctrlKey && !e.shiftKey) return;
      e.preventDefault();
      roomAction("ed_scale", e.deltaY > 0 ? -1 : 1);
    },
    { passive: false },
  );
  const panel = $("#edInspector");
  panel.oncontextmenu = (e) => {
    if (e.target.closest("input,textarea")) return;
    e.preventDefault();
    studioMenu();
  };
  $("#edRows").oncontextmenu = (e) => {
    const bar = e.target.closest("[data-layer]");
    if (!bar) return;
    e.preventDefault();
    edSelected = +bar.dataset.layer;
    edUpdatePanel();
    studioMenu();
  };
  const handle = document.createElement("div");
  handle.className = "stGrip";
  $(".edGrid").append(handle);
  handle.onpointerdown = (e) => {
    handle.setPointerCapture(e.pointerId);
    const width = panel.offsetWidth;
    handle.onpointermove = (v) =>
      $(".edGrid").style.setProperty(
        "--panel",
        clamp(width + e.clientX - v.clientX, 278, 520) + "px",
      );
    handle.onlostpointercapture = () => (handle.onpointermove = null);
  };
}
function studioMenu() {
  if (!edLayer()) return;
  edPause();
  modal(
    "Слой · " + esc(fxName(edLayer())),
    [
      ["ed_copy", "Дублировать"],
      ["ed_mute", "Скрыть / показать"],
      ["st_z:1", "На передний план"],
      ["st_z:-1", "На задний план"],
      ["st_lock", "Закрепить / открыть"],
      ["ed_del", "Удалить"],
    ]
      .map(([a, t]) => B(a, t, "", "mini"))
      .join(""),
  );
  $("#pop").addEventListener("click", () => closePop(), { once: true });
}
document.addEventListener("keydown", (e) => {
  if (
    page !== "room" ||
    !ed ||
    cutting ||
    $("#pop").open ||
    e.target.closest("textarea,input,select")
  )
    return;
  if (e.ctrlKey && e.code === "KeyC" && edLayer()) {
    studioClipboard = studioCopy([edLayer()]);
    toast("Слой скопирован");
  }
  if (e.ctrlKey && e.code === "KeyV" && studioClipboard)
    studioPlace(studioCopy(studioClipboard));
  if (!e.ctrlKey && e.code === "KeyK" && edLayer()) studioAction("st_key");
});

function studioExportDialog() {
  if (!ed.ready) throw Error("Дождись загрузки слоёв");
  if (!edLayers().some((f) => edMatches(f) && !f.muted))
    throw Error("Добавь видимый слой");
  const mp4 = !!window.VideoEncoder && !!window.AudioEncoder;
  modal(
    "Экспорт вставки",
    "<p>Сохранятся видимые слои и их звук. Исходное видео и его звук остаются в монтаже. Для прозрачности скрой фон и выбери MOV.</p>" +
      stPair(
        field("Начало, с", "stFrom", edIn, 'type="number" step=".01" min="0"'),
        field(
          "Конец, с",
          "stTo",
          edOut || ed.duration,
          'type="number" step=".01" min="0"',
        ),
      ) +
      stPair(
        '<label>Длинная сторона<select id="stSize"><option>960</option><option selected>1280</option><option>1920</option></select></label>',
        '<label>Кадров в секунду<select id="stFPS"><option>24</option><option selected>30</option><option>60</option></select></label>',
      ) +
      '<small>До 520 МБ для MOV. PNG сохранит текущий кадр. Для MP4 и WebM прозрачные области заполняются тёмным цветом.</small><div class="tools">' +
      B("st_render:sequence", "В монтажную 2.0", "clip", "primary") + B("st_render:mov", "MOV · альфа", "dl", "primary") +
      B("st_render:png", "PNG", "image") +
      B("st_render:" + (mp4 ? "mp4" : "webm"), mp4 ? "MP4" : "WebM", "play") +
      "</div>",
  );
}
async function studioPCM(list, a, count, fps) {
  if (!expandAudio(list).some((f) => f.buffer)) return null;
  const n = Math.round((count * 48000) / fps),
    ctx = new OfflineAudioContext(2, n, 48000);
  soundFX(ctx, list, a, ctx.destination);
  const rendered = await ctx.startRendering(),
    out = new Uint8Array(n * 4),
    v = new DataView(out.buffer);
  for (let c = 0; c < 2; c++) {
    const channel = rendered.getChannelData(c);
    for (let i = 0; i < n; i++)
      v.setInt16(
        i * 4 + c * 2,
        Math.round(clamp(channel[i], -1, 1) * 32767),
        true,
      );
  }
  return out;
}
async function studioExport(type) {
  const sendSequence=type==="sequence"; if(sendSequence)type="mp4";
  const state = ed,
    fps = +$("#stFPS").value,
    size = +$("#stSize").value,
    a = clamp(+$("#stFrom").value, 0, ed.duration),
    b = clamp(+$("#stTo").value, 0, ed.duration);
  if (type !== "png" && b <= a) throw Error("Проверь границы фрагмента");
  if (type === "mov" && b - a > 300)
    throw Error("Выбери фрагмент до 5 минут для MOV");
  const count = Math.ceil((b - a) * fps - 1e-8),
    c = document.createElement("canvas"),
    ratio = size / Math.max(state.c.width, state.c.height);
  c.width = 2 * Math.round((state.c.width * ratio) / 2);
  c.height = 2 * Math.round((state.c.height * ratio) / 2);
  const g = c.getContext("2d", { willReadFrequently: type === "mov" }),
    name = "Forge-" + Date.now() + "." + type;
  let abort = false;
  const progress = document.createElement("section");
  progress.className = "renderProgress";
  progress.innerHTML =
    "<b>Экспорт · " +
    type.toUpperCase() +
    '</b><progress max="1"></progress><button>Отмена</button>';
  progress.querySelector("button").onclick = () => (abort = true);
  const meter = progress.querySelector("progress");
  const frame = (t, solid = false) => {
    g.clearRect(0, 0, c.width, c.height);
    if (solid) {
      g.fillStyle = "#101017";
      g.fillRect(0, 0, c.width, c.height);
    }
    paintFX(c, state.list, t);
  };
  edPause();
  closePop();
  cutting = true;
  $("#body").inert = $("#side").inert = true;
  document.body.append(progress);
  try {
    await document.fonts.ready;
    if (type === "png") {
      frame(playHead);
      const blob = await new Promise((ok) => c.toBlob(ok, "image/png"));
      if (!blob) throw Error("Ошибка PNG");
      download(name, blob);
      return;
    }
    if (type === "mov") {
      const movie = new AlphaMovie(c.width, c.height, fps);
      for (let i = 0; i < count; i++) {
        if (abort) return;
        frame(a + i / fps);
        movie.add(g);
        if (i % 3 === 0) {
          meter.value = (i + 1) / count;
          await new Promise((ok) => setTimeout(ok, 0));
        }
      }
      const pcm = await studioPCM(state.list, a, count, fps);
      if (!abort) download(name, movie.finish(pcm));
      return;
    }
    if (type === "mp4") {
      const file = await encodeStudioMP4(
        c,
        frame,
        state.list,
        a,
        count,
        fps,
        meter,
        () => abort,
      );
      if (file && !abort) {if(sendSequence){await ForgeTwo.transfer(file);setTimeout(()=>nav("sequence2"),0)}else download(name, file);}
      return;
    }
    const ctx = state.ctx;
    await ctx.resume();
    const dest = ctx.createMediaStreamDestination(),
      stream = c.captureStream(fps),
      parts = [];
    stream.addTrack(dest.stream.getAudioTracks()[0]);
    let sources = [],
      recorder;
    try {
      const mimeType =
        type === "mp4"
          ? "video/mp4;codecs=avc1.42E028,mp4a.40.2"
          : "video/webm;codecs=vp8,opus";
      recorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: 10000000,
      });
      const done = new Promise((ok, fail) => {
        recorder.ondataavailable = (e) => {
          if (e.data.size) parts.push(e.data);
        };
        recorder.onstop = ok;
        recorder.onerror = () => fail(Error("Кодек недоступен"));
      });
      frame(a, true);
      recorder.start(500);
      sources = soundFX(ctx, state.list, a, dest);
      const start = performance.now();
      while (!abort && recorder.state === "recording") {
        const dt = (performance.now() - start) / 1000;
        if (a + dt >= b) break;
        frame(a + dt, true);
        meter.value = dt / (b - a);
        await new Promise((ok) => requestAnimationFrame(ok));
      }
      if (recorder.state === "recording") recorder.stop();
      await done;
      if (!abort && parts.length)
        download(name, new Blob(parts, { type: "video/" + type }));
    } finally {
      sources.forEach((s) => s.stop());
      stream.getTracks().forEach((t) => t.stop());
      dest.disconnect();
    }
  } finally {
    cutting = false;
    $("#body").inert = $("#side").inert = false;
    progress.remove();
    edTick();
  }
}

async function encodeStudioMP4(
  canvas,
  draw,
  list,
  start,
  count,
  fps,
  progress,
  cancelled,
) {
  const { width, height } = canvas,
    hasAudio = expandAudio(list).some((f) => f.buffer);
  const target = new Mp4Muxer.ArrayBufferTarget();
  const video = {
    codec: "avc1.42002a",
    width,
    height,
    framerate: fps,
    bitrate: Math.min(18000000, width * height * 7),
    latencyMode: "realtime",
    avc: { format: "avc" },
  };
  const audio = {
    codec: "mp4a.40.2",
    numberOfChannels: 2,
    sampleRate: 48000,
    bitrate: 160000,
  };
  if (
    !(await VideoEncoder.isConfigSupported(video)).supported ||
    (hasAudio && !(await AudioEncoder.isConfigSupported(audio)).supported)
  )
    throw Error("Для этой конфигурации выбери MOV или другое разрешение");
  const mux = new Mp4Muxer.Muxer({
    target,
    video: { codec: "avc", width, height, frameRate: fps },
    audio: hasAudio
      ? { codec: "aac", numberOfChannels: 2, sampleRate: 48000 }
      : undefined,
    fastStart: "in-memory",
    firstTimestampBehavior: "offset",
  });
  let failure = null,
    ae,
    frames = 0;
  const error = (e) => (failure = e);
  const ve = new VideoEncoder({
    output: (chunk, meta) => {
      mux.addVideoChunk(chunk, meta);
      frames++;
    },
    error,
  });
  const wait = () => new Promise((ok) => setTimeout(ok, 4));
  try {
    ve.configure(video);
    for (let i = 0; i < count; i++) {
      if (cancelled()) return;
      if (failure) throw failure;
      draw(start + i / fps, true);
      const timestamp = Math.round((i * 1e6) / fps),
        frame = new VideoFrame(canvas, {
          timestamp,
          duration: Math.round(((i + 1) * 1e6) / fps) - timestamp,
        });
      try {
        ve.encode(frame, { keyFrame: i % (fps * 2) === 0 });
      } finally {
        frame.close();
      }
      progress.value = (0.92 * (i + 1)) / count;
      if (i % 5 === 0) await wait();
      while (ve.encodeQueueSize > 5 && !failure) await wait();
    }
    await ve.flush();
    if (failure) throw failure;
    if (frames !== count) throw Error("Не все кадры записаны. Выбери MOV.");
    if (hasAudio) {
      const raw = await studioPCM(list, start, count, fps);
      ae = new AudioEncoder({
        output: (chunk, meta) => mux.addAudioChunk(chunk, meta),
        error,
      });
      ae.configure(audio);
      for (let i = 0; i < raw.length; i += 4096) {
        const data = raw.subarray(i, i + 4096),
          block = new AudioData({
            format: "s16",
            numberOfFrames: data.length / 4,
            numberOfChannels: 2,
            sampleRate: 48000,
            timestamp: Math.round(((i / 4) * 1e6) / 48000),
            data,
          });
        try {
          ae.encode(block);
        } finally {
          block.close();
        }
        if (cancelled()) return;
        while (ae.encodeQueueSize > 12 && !failure) await wait();
        if (failure) throw failure;
      }
      await ae.flush();
      if (failure) throw failure;
    }
    mux.finalize();
    return new Blob([target.buffer], { type: "video/mp4" });
  } finally {
    if (ve.state !== "closed") ve.close();
    if (ae && ae.state !== "closed") ae.close();
  }
}
