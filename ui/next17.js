"use strict";
let worldEditing17,
  who17 = 0,
  sceneT17 = 0,
  scenePlay17 = false;
const mini17 = (k, n, ico = "", hot = false) =>
  B("nx_" + k, n, ico, hot ? "mini primary" : "mini");
const values17 = (items, selected) =>
  items
    .map(
      ([id, n]) =>
        '<option value="' +
        esc(String(id)) +
        '" ' +
        (String(id) === String(selected) ? "selected" : "") +
        ">" +
        esc(n) +
        "</option>",
    )
    .join("");
const mobList17 = () => [
  ["skin", "Мой скин"],
  ...Object.keys(vanilla)
    .filter((k) => k.startsWith("van_mob_"))
    .map((k) => [k, vanilla[k].name]),
];
function facePanel17(m) {
  if (m.obj !== "skin") return "";
  const f = m.actor.expression;
  if (!f) return mini17("face", "Настроить лицо", "people");
  return (
    '<details class="stack" open><summary>Мимика · лицо</summary><select data-face17="mode">' +
    values17(
      [
        ["auto", "По эмоции позы"],
        ...[
          "Спокойно",
          "Злость",
          "Шок",
          "Внимание",
          "Сомнение",
          "Смех",
          "Слёзы",
          "Радость",
        ].map((n, i) => [i, n]),
      ],
      f.mode,
    ) +
    "</select>" +
    [
      ["eye", "Высота глаз", 1, 7],
      ["gap", "Расстояние", 1, 6],
      ["gaze", "Взгляд", -1, 1],
    ]
      .map(
        ([k, n, l, h]) =>
          "<label>" +
          n +
          '<input type="range" min="' +
          l +
          '" max="' +
          h +
          '" step=".05" data-face17="' +
          k +
          '" value="' +
          f[k] +
          '"></label>',
      )
      .join("") +
    '<div class="tools">' +
    [
      ["skin", "Кожа"],
      ["iris", "Глаза"],
      ["brow", "Брови"],
    ]
      .map(
        ([k, n]) =>
          "<label>" +
          n +
          '<input type="color" data-face17="' +
          k +
          '" value="' +
          esc(f[k]) +
          '"></label>',
      )
      .join("") +
    '</div><div class="tools">' +
    [
      ["eyes", "Глаза"],
      ["blink", "Моргание"],
      ["follow", "Движение"],
      ["wink", "Подмигнуть"],
    ]
      .map(
        ([k, n]) =>
          '<label><input type="checkbox" data-face17="' +
          k +
          '" ' +
          (f[k] ? "checked" : "") +
          ">" +
          n +
          "</label>",
      )
      .join("") +
    "</div>" +
    mini17("unface", "Вернуть исходное лицо") +
    "</details>"
  );
}
document.addEventListener("input", (e) => {
  let a = e.target,
    k = a.dataset.face17;
  if (k && page === "actor") {
    mo.actor.expression[k] =
      a.type === "range"
        ? +a.value
        : a.type === "checkbox"
          ? a.checked
          : a.value;
    moRemember();
    save();
  }
});
function actor17(key, x = 0) {
  return {
    key,
    x,
    y: 0,
    z: 1,
    dx: 0,
    dy: 0,
    dz: 0,
    yaw: 0,
    pose: 0,
    speed: 1,
    scale: 1,
  };
}
function defaultSet17() {
  let rows = [],
    palette = [
      "grass_block",
      "oak_log",
      "oak_leaves",
      "stone_bricks",
      "oak_planks",
      "bookshelf",
      "crafting_table",
      "lantern[hanging=false,waterlogged=false]",
      "poppy",
      "chiseled_stone_bricks",
    ];
  for (let x = -6; x <= 6; x++)
    for (let z = -4; z <= 4; z++)
      rows.push([x, -1, z, Math.abs(x) < 2 ? 4 : 0]);
  for (const x of [-4, 4]) {
    for (let y = 0; y < 4; y++) rows.push([x, y, -2, 1]);
    for (let y = 3; y <= 5; y++)
      for (let i = -1; i <= 1; i++)
        for (let z = -1; z <= 1; z++)
          if ((y !== 5 || !i || !z) && (y !== 3 || i || z))
            rows.push([x + i, y, z - 2, 2]);
    rows.push([x, 0, 1, 9], [x, 1, 1, 7], [x + 1, 0, 2, 8], [x - 1, 0, 2, 8]);
  }
  for (let x = -2; x <= 2; x++) rows.push([x, 0, -3, 3], [x, 1, -3, 5]);
  rows.push([0, 0, -1, 6]);
  return { name: "Лесная мастерская", dims: [13, 7, 9], rows, palette };
}
function world17() {
  return (current().world17 ??= {
    duration: 7,
    sky: "#89b9ed",
    clear: false,
    grid: false,
    distance: 10,
    pitch: 16,
    yaw: 20,
    orbit: -40,
    zoom: -15,
    cx: 0,
    cy: 1.3,
    cz: 0,
    bx: 0,
    by: 0,
    bz: 0,
    turn: 0,
    light: 35,
    build: defaultSet17(),
    cast: [
      { ...actor17("skin", -1), pose: 4, yaw: 20 },
      ...(vanilla.van_mob_zombie
        ? [{ ...actor17("van_mob_zombie", 1.3), yaw: -30 }]
        : []),
    ],
  });
}
async function prepareWorld17(w) {
  await Promise.all(w.cast.map((a) => ensureObj(a.key)));
  return ForgeObjects.prepareWorld(
    w,
    w.build.palette.map((k) => window.block17?.(k) || []),
  );
}
function design17(extra, duration) {
  return {
    ...moDefaults,
    title: "",
    obj: "",
    duration,
    entry: 9,
    exitMode: 0,
    ...extra,
  };
}
function worldPage17() {
  const w = world17(),
    build = w.build;
  who17 = clamp(who17, 0, Math.max(0, w.cast.length - 1));
  const a = w.cast[who17];
  const field = (k, n, min = -4096, max = 4096, actor = false) =>
    "<label>" +
    n +
    '<input type="number" step=".1" data-world="' +
    (actor ? "a" : "w") +
    k +
    '" min="' +
    min +
    '" max="' +
    max +
    '" value="' +
    edRound((actor ? a : w)[k]) +
    '"></label>';
  const xyz = (prefix, act = false) =>
    '<div class="nxyz">' +
    ["x", "y", "z"]
      .map((k) => field(prefix + k, k.toUpperCase(), -4096, 4096, act))
      .join("") +
    "</div>";
  return (
    '<div class="between"><div class="tools">' +
    mini17("import", "Импорт постройки", "folder", true) +
    '<input hidden type="file" id="build17" accept=".schem,.nbt,.litematic">' +
    mini17("example", "Пример") +
    mini17("clear", "Пустая сцена") +
    '</div><div class="tools">' +
    mini17("snapshot", "Кадр PNG", "dl") +
    mini17(
      "send",
      worldEditing17 ? "Обновить слой" : "В монтаж",
      "plus",
      true,
    ) +
    "</div></div>" +
    '<div class="nlayout"><div class="stack"><div class="nview"><canvas id="view17" width="1024" height="576"></canvas><div class="between">' +
    mini17("play", scenePlay17 ? "Пауза" : "Смотреть", "play") +
    '<input type="range" id="seek17" min="0" max="' +
    w.duration +
    '" step=".01" value="' +
    sceneT17 +
    '"><output id="time17"></output></div><small id="status17">Подготовка моделей…</small></div>' +
    '<div class="nview stack"><div class="between"><b>' +
    esc(build.name) +
    "</b><small>" +
    build.dims.join(" × ") +
    " · " +
    build.rows.length +
    ' блоков</small></div><small>Поворот мышью · Shift и перетаскивание для сдвига · колесо для приближения</small><div class="tools">' +
    mini17("front", "Спереди") +
    mini17("above", "Сверху") +
    mini17("iso", "Изометрия") +
    mini17("fit", "Вместить") +
    mini17("spin", "Облёт 360°") +
    "</div></div></div>" +
    '<aside class="nview stack"><div class="label">Участники · ' +
    w.cast.length +
    '</div><select id="who17">' +
    values17(
      w.cast.map((v, i) => [
        i,
        i + 1 + " · " + (v.key === "skin" ? "Мой скин" : moRow(v.key)[0]),
      ]),
      who17,
    ) +
    '</select><div class="tools"><select id="add17" style="flex:1;width:90px">' +
    values17(mobList17(), a?.key) +
    "</select>" +
    mini17("add", "Добавить", "plus") +
    mini17("remove", "Убрать") +
    "</div>" +
    (a
      ? '<div class="label">Координаты</div>' +
        xyz("", true) +
        '<div class="label">Сдвиг к концу сцены</div>' +
        xyz("d", true) +
        stPair(
          field("yaw", "Поворот", -360, 360, true),
          field("scale", "Размер", 0.1, 50, true),
        ) +
        (humanoid(a.key)
          ? '<select data-world="apose">' +
            values17(
              moPoses.map((n, i) => [i, n]),
              a.pose,
            ) +
            "</select>"
          : "<small>Движение модели</small>") +
        field("speed", "Темп · 0 для стоп-кадра", 0, 6, true)
      : "") +
    '<div class="label">Камера</div>' +
    stPair(
      field("duration", "Длина, с", 0.2, 90),
      field("distance", "Расстояние", 0.5, 5000),
    ) +
    stPair(
      field("pitch", "Высота, °", -89, 89),
      field("yaw", "Азимут", -720, 720),
    ) +
    stPair(
      field("orbit", "Облёт, °", -720, 720),
      field("zoom", "Отъезд, %", -90, 400),
    ) +
    xyz("c") +
    '<div class="label">Постройка и свет</div>' +
    xyz("b") +
    stPair(
      field("turn", "Поворот", -360, 360),
      field("light", "Солнце", -360, 360),
    ) +
    '<div class="tools"><input type="color" data-world="wsky" value="' +
    esc(w.sky) +
    '">' +
    ["grid", "clear"]
      .map(
        (k, i) =>
          '<label><input type="checkbox" data-world="w' +
          k +
          '" ' +
          (w[k] ? "checked" : "") +
          ">" +
          ["Сетка", "Без фона"][i] +
          "</label>",
      )
      .join("") +
    "</div><small>Java NBT · Sponge 2/3 · Litematica. До 50 000 блоков. Розовый куб означает недоступную модель.</small></aside></div>"
  );
}
function bindWorld17() {
  const w = world17(),
    c = $("#view17"),
    g = c.getContext("2d");
  let active = false,
    dirty17 = true,
    last = performance.now();
  function frame(now) {
    if (!c.isConnected) return;
    if (scenePlay17) sceneT17 = (sceneT17 + (now - last) / 1000) % w.duration;
    last = now;
    if (active && (dirty17 || scenePlay17)) {
      g.clearRect(0, 0, c.width, c.height);
      g.drawImage(ForgeObjects.world(w, sceneT17, c.width, c.height), 0, 0);
      $("#seek17").value = sceneT17;
      $("#time17").textContent = sceneT17.toFixed(2) + " с";
      dirty17 = false;
    }
    requestAnimationFrame(frame);
  }
  prepareWorld17(w)
    .then((n) => {
      if (c.isConnected) {
        active = true;
        fill("#status17", n ? "Упрощено блоков · " + n : "Все блоки загружены");
        requestAnimationFrame(frame);
      }
    })
    .catch((e) => {
      if (c.isConnected) fill("#status17", e.message);
    });
  $("#who17").onchange = (e) => {
    who17 = +e.target.value;
    render();
  };
  $("#seek17").oninput = (e) => {
    sceneT17 = +e.target.value;
    dirty17 = true;
  };
  $("#build17").onchange = async (e) => {
    try {
      if (!e.target.files[0]) return;
      const b = await readBuild(e.target.files[0]);
      w.build = b;
      sceneT17 = 0;
      w.cast = [];
      w.bx = w.by = w.bz = w.turn = 0;
      fit17(w);
      save();
      render();
    } catch (err) {
      toast(err.message);
    }
  };
  for (const el of $$("[data-world]"))
    el.oninput = () => {
      const v = el.dataset.world;
      if (el.value === "") return;
      (v[0] === "a" ? w.cast[who17] : w)[v.slice(1)] =
        el.type === "color"
          ? el.value
          : el.type === "checkbox"
            ? el.checked
            : el.type === "number"
              ? clamp(+el.value, +el.min, +el.max)
              : +el.value;
      dirty17 = true;
      $("#seek17").max = w.duration;
      save();
    };
  function refresh() {
    dirty17 = true;
    for (const k of ["yaw", "pitch", "distance", "cx", "cy"])
      $('[data-world="w' + k + '"]').value = edRound(w[k]);
    save();
  }
  c.onpointerdown = (e) => {
    c.setPointerCapture(e.pointerId);
    c.onpointermove = (v) => {
      if (v.shiftKey) {
        w.cx -= (v.movementX * w.distance) / 600;
        w.cy += (v.movementY * w.distance) / 600;
      } else {
        w.yaw -= v.movementX * 0.4;
        w.pitch = clamp(w.pitch + v.movementY * 0.35, -89, 89);
      }
      refresh();
    };
    c.onlostpointercapture = () => (c.onpointermove = null);
  };
  c.onwheel = (e) => {
    e.preventDefault();
    w.distance = clamp(w.distance * Math.exp(e.deltaY * 0.001), 0.5, 5000);
    refresh();
  };
}
function fit17(w) {
  w.cx = w.bx;
  w.cz = w.bz;
  w.cy = w.by + w.build.dims[1] / 2;
  w.distance = Math.max(3, Math.max(...w.build.dims) * 1.75);
  w.orbit = w.zoom = 0;
  w.pitch = 24;
  w.yaw = 32;
}

const library17 = () => (db.inserts17 ??= []);
function personal17() {
  const list = library17();
  return (
    '<div class="between"><h2>Вставки для всех проектов</h2>' +
    B("nav:room", "В студию", "play", "primary") +
    '</div><input placeholder="Поиск по названию и тегам" id="filter17" type="search"><p>Для добавления открой «Студия сцен → Сохранить сцену → В мои вставки».</p><div class="ngallery">' +
    list
      .map(
        (v, i) =>
          '<div class="ncard stack"><img src="' +
          (v.thumb?.startsWith("data:image/webp;base64,") ? esc(v.thumb) : "") +
          '"><b>' +
          esc(v.name) +
          "</b><small>" +
          v.layers.length +
          " слоёв · " +
          edRound(Math.max(...v.layers.map((f) => f.at + f.duration))) +
          ' с</small><div class="tools">' +
          mini17("put:" + i, "Вставить", "plus", true) +
          mini17("rename:" + i, "Изменить") +
          mini17("delete:" + i, "Удалить") +
          "</div></div>",
      )
      .join("") +
    "</div>"
  );
}
document.addEventListener("input", (e) => {
  if (e.target.id === "filter17")
    for (let el of $$(".ncard"))
      el.style.display = el.innerText
        .toLowerCase()
        .includes(e.target.value.toLowerCase())
        ? ""
        : "none";
});
function insert17(layers, editing) {
  const list = edLayers();
  edCheckpoint();
  if (layers[0]?.design?.world || layers[0]?.design?.info17) {
    if (editing) layers[0].id = editing.id;
    saveStage18(
      layers,
      layers[0].design.world?.build.name || layers[0].design.info17?.name,
    );
  }
  if (editing && list.includes(editing)) {
    edSelected = list.indexOf(editing);
    editing.design = layers[0].design;
    editing.duration = layers[0].duration;
    playHead = editing.at + 0.15;
  } else {
    const start =
      page === "room"
        ? playHead
        : Math.max(0, ...list.filter(edMatches).map((f) => f.at + f.duration));
    for (const l of layers) {
      l.at = edRound(l.at + start);
      list.push(l);
    }
    edSelected = list.length - 1;
    playHead = start + 0.2;
  }
  closePop();
  save(true);
  nav("room");
}
const expression17 = () => ({
  mode: "auto",
  eyes: true,
  blink: true,
  follow: true,
  eye: 3.5,
  gap: 4,
  gaze: 0,
  iris: "#3cbcd7",
  skin: "#ba815d",
  brow: "#322333",
});
async function action17(k, x) {
  if (cutting) return;
  const i = +x;
  if (k === "nx_edit") {
    edPause();
    return revise18(x);
  }
  if (k === "nx_again") {
    edPause();
    return insert17(studioCopy(current().studioScenes[i].layers));
  }
  if (k === "nx_direct") {
    edPause();
    return direct17();
  }
  if (k === "nx_explain" || k === "nx_rank") return infoDialog17(k.slice(3));
  if (k === "nx_face" || k === "nx_unface") {
    castCheckpoint();
    mo.actor.expression = k === "nx_face" ? expression17() : null;
    mo.actor.face = !!mo.actor.expression;
    moUpdate(false);
    return;
  }
  if (k === "nx_save") {
    const list = edLayers().filter(
      (l) =>
        edMatches(l) &&
        (!$("#only17").checked || l === edLayer() || studioGroup.has(l)),
    );
    if (!list.length) return toast("Выдели слой");
    const start = Math.min(...list.map((l) => l.at)),
      c = document.createElement("canvas");
    c.width = 360;
    c.height = 202;
    c.getContext("2d").drawImage(ed.c, 0, 0, 360, 202);
    const entry = {
      name: $("#stName").value.trim() || "Моя вставка",
      thumb: c.toDataURL("image/webp", 0.8),
      layers: studioCopy(list).map((f) => ({
        ...f,
        file: "",
        at: edRound(f.at - start),
      })),
    };
    if (JSON.stringify(db).length + JSON.stringify(entry).length > 26000000)
      return toast("Слишком большая библиотека");
    library17().unshift(entry);
    save(true);
    closePop();
    return toast("Сохранено в «Мои вставки»");
  }
  if (k === "nx_put") return insert17(studioCopy(library17()[i].layers));
  if (k === "nx_delete" || k === "nx_rename") {
    const del = k === "nx_delete";
    modal(
      del ? "Удалить вставку?" : "Название и теги",
      field(
        "Название",
        "nextname",
        esc(library17()[i].name),
        'maxlength="90"',
      ) +
        mini17(
          (del ? "erase:" : "name:") + i,
          del ? "Удалить" : "Сохранить",
          "",
          "true",
        ),
    );
    return;
  }
  if (k === "nx_name" || k === "nx_erase") {
    if (k === "nx_erase") library17().splice(i, 1);
    else library17()[i].name = $("#nextname").value.trim() || "Вставка";
    save(true);
    closePop();
    render();
    return;
  }
  const w = world17();
  switch (k) {
    case "nx_import":
      return $("#build17").click();
    case "nx_send":
      insert17(
        [studioLayer(design17({ world: structuredClone(w) }, w.duration))],
        worldEditing17,
      );
      worldEditing17 = null;
      return;
    case "nx_snapshot":
      $("#view17").toBlob((b) => download("Forge-3D.png", b));
      return;
    case "nx_play":
      scenePlay17 = !scenePlay17;
      fill('[data-a="nx_play"]', scenePlay17 ? "Пауза" : "Смотреть");
      return;
    case "nx_clear":
    case "nx_example":
      if (w.build.rows.length && !confirm("Заменить декорацию в черновике?"))
        return;
      w.build =
        k === "nx_clear"
          ? { name: "Площадка", dims: [6, 2, 6], rows: [], palette: [] }
          : defaultSet17();
      w.grid = k === "nx_clear";
      w.bx = w.by = w.bz = w.turn = 0;
      fit17(w);
      break;
    case "nx_add":
      if (w.cast.length >= 20) return toast("До 20 участников");
      who17 = w.cast.length;
      w.cast.push(actor17($("#add17").value, who17 * 0.6));
      break;
    case "nx_remove":
      w.cast.splice(who17, 1);
      break;
    case "nx_fit":
      fit17(w);
      break;
    case "nx_spin":
      w.orbit = 360;
      scenePlay17 = true;
      sceneT17 = 0;
      break;
    default:
      w.yaw = k === "nx_iso" ? 45 : 0;
      w.pitch = k === "nx_above" ? 89 : k === "nx_iso" ? 35 : 0;
      w.orbit = 0;
  }
  save();
  render();
}

function infoDialog17(kind, editing) {
  const old = editing?.design.info17,
    rank = kind === "rank";
  let photo = old?.photo || Object.keys(db.stills || {}).at(-1) || "";
  const initial = rank
    ? "Алмазная кирка | 4 | 9 | 13\nНезеритовая кирка | 3 | 11 | 17\nЖелезная кирка | 5 | 7 | 10"
    : "50 | 50 | Главная деталь";
  modal(
    rank ? "Сравнение и испытание" : "Объяснение картинки",
    '<section id="ninfo" class="stack">' +
      field(
        "Заголовок",
        "iname",
        esc(old?.name || (rank ? "Добыто блоков" : "Как это работает")),
        'maxlength="60"',
      ) +
      (rank
        ? '<small>По строке на участника. Имя | очки в первом раунде | во втором | в финале. Числа ниже для примера.</small><label><input id="less17" type="checkbox" ' +
          (old?.less ? "checked" : "") +
          "> Побеждает меньшее значение</label>"
        : '<input id="ifile" type="file" accept="image/png,image/jpeg,image/webp"><select id="ipic">' +
          values17([["", "Выбрать картинку"], ...stillKeys()], photo) +
          '</select><canvas id="nimage"></canvas><small>Нажми на детали изображения по порядку. В строках ниже меняются координаты в процентах и подписи.</small>') +
      '<textarea rows="5" id="iedit">' +
      esc(old ? old.rows.map((r) => r.join(" | ")).join("\n") : initial) +
      '</textarea><div class="mPair">' +
      field(
        "Секунд на шаг",
        "istep",
        old?.step || 2,
        'type="number" step=".1" min=".5" max="9"',
      ) +
      '<label>Акцент<input type="color" id="icolor" value="' +
      (old?.color || "#48e9c9") +
      '"></label></div>' +
      (!rank && !editing
        ? '<label><input type="checkbox" id="ilead" checked> Добавить ведущего отдельным слоем</label>'
        : "") +
      '<button id="iok" class="primary">Применить</button></section>',
  );
  const area = $("#iedit"),
    preview = $("#nimage");
  let first = !old;
  async function show() {
    if (!preview || !photo) return;
    const img = await loadPicture(photo);
    preview.width = 720;
    preview.height = Math.min(700, Math.round((720 * img.height) / img.width));
    preview
      .getContext("2d")
      .drawImage(img, 0, 0, preview.width, preview.height);
    preview.style.height = "auto";
    preview.style.maxHeight = "none";
  }
  if (!rank) {
    show().catch((e) => toast(e.message));
    $("#ipic").onchange = (e) => {
      photo = e.target.value;
      show();
    };
    $("#ifile").onchange = async (e) => {
      try {
        photo = await studioPhoto(e.target.files[0]);
        $("#ipic").innerHTML = values17(stillKeys(), photo);
        await show();
      } catch (err) {
        toast(err.message);
      }
    };
    preview.onclick = (e) => {
      const r = preview.getBoundingClientRect();
      if (first) area.value = "";
      first = false;
      area.value +=
        (area.value.trim() ? "\n" : "") +
        Math.round(((e.clientX - r.left) * 100) / r.width) +
        " | " +
        Math.round(((e.clientY - r.top) * 100) / r.height) +
        " | Деталь " +
        (area.value.trim() ? area.value.trim().split("\n").length + 1 : 1);
      const g = preview.getContext("2d");
      g.strokeStyle = "#ff5599";
      g.lineWidth = 4;
      g.strokeRect(
        (e.offsetX * preview.width) / r.width - 14,
        (e.offsetY * preview.height) / r.height - 14,
        28,
        28,
      );
    };
  }
  $("#iok").onclick = () => {
    const rows = area.value
        .trim()
        .split(/\n/)
        .map((x) => x.split("|").map((z) => z.trim())),
      step = clamp(+$("#istep").value, 0.5, 9),
      n = rank ? rows[0].length - 1 : rows.length;
    if (
      rank
        ? rows.length < 2 ||
          rows.length > 8 ||
          n < 1 ||
          rows.some(
            (r) =>
              r.length !== n + 1 ||
              r.slice(1).some((v) => !v || !Number.isFinite(+v) || +v < 0),
          )
        : !photo ||
          rows.some(
            (r) =>
              r.length !== 3 ||
              r.slice(0, 2).some((v) => !v || !(+v >= 0 && +v <= 100)),
          )
    )
      return toast(
        rank
          ? "Нужны 2–8 участников и одинаковое число результатов"
          : "Выбери фото и укажи X | Y | Подпись",
      );
    const duration = n * step + (rank ? 1 : 0);
    if (duration > 90) return toast("Длина до 90 секунд");
    const info17 = {
      kind,
      name: $("#iname").value,
      photo: rank ? "" : photo,
      rows,
      step,
      color: $("#icolor").value,
      less: !!$("#less17")?.checked,
    };
    const layers = [studioLayer(design17({ info17 }, duration))];
    if ($("#ilead")?.checked) {
      const a = castDesign();
      Object.assign(a, { ox: 18, oy: 55, size: 75, yaw: 25, duration });
      Object.assign(a.actor, { mood: 3, set: 0 });
      layers.push(studioLayer(a));
    }
    insert17(layers, editing);
  };
}
function drawInfo17(g, w, h, b, t) {
  const r = b.rows,
    s = b.step,
    n = b.kind === "rank" ? r[0].length - 1 : r.length,
    j = Math.min(n - 1, Math.floor(t / s)),
    u = clamp(((t - j * s) / s) * 2, 0, 1),
    p = u * u * (3 - 2 * u);
  g.save();
  g.scale(w / 1000, h / 562);
  g.textAlign = "center";
  g.textBaseline = "middle";
  function rect(x, y, a, d, c) {
    g.fillStyle = c;
    g.beginPath();
    g.roundRect(x, y, a, d, Math.min(10, a / 2));
    g.fill();
  }
  function text17(str, x, y, size, color, max) {
    g.font = "bold " + size + "px Man, sans-serif";
    g.fillStyle = color;
    g.fillText(str, x, y, max);
  }
  if (b.kind === "rank") {
    rect(66, 33, 868, 496, "#101322f5");
    text17(b.name, 500, 78, 32, "white", 754);
    const best = (k) =>
        r
          .map((v, i) => i)
          .sort((a, b) => (b17(a, k) - b17(b, k)) * (b.less ? 1 : -1)),
      b17 = (i, k) => +r[i][k + 1];
    const order = best(j),
      prev = j ? best(j - 1) : r.map((v, i) => i),
      max = Math.max(1, ...r.flatMap((v) => v.slice(1).map(Number))),
      gap = 326 / r.length;
    r.forEach((v, i) => {
      const y =
          126 +
          (prev.indexOf(i) * (1 - p) + order.indexOf(i) * p) * gap +
          gap / 2,
        val = (j ? +v[j] : 0) * (1 - p) + p * v[j + 1];
      text17(v[0], 229, y, Math.min(24, gap * 0.48), "white", 238);
      rect(370, y - 11, 416, 22, "#33384d");
      rect(
        370,
        y - 11,
        Math.max(1, (val / max) * 416),
        22,
        order[0] === i ? b.color : "#938bff",
      );
      text17(+val.toFixed(1), 846, y, 24, "white", 87);
    });
    const winners = order
      .filter((i) => b17(i, j) === b17(order[0], j))
      .map((i) => r[i][0]);
    text17(
      t >= n * s
        ? (winners.length > 1 ? "Ничья · " : "Победа · ") + winners.join(", ")
        : "Раунд " + (j + 1) + " / " + n,
      500,
      482,
      24,
      b.color,
      780,
    );
  } else {
    const img = artPixels.get(b.photo);
    if (img) {
      const scale = Math.min(600 / img.width, 346 / img.height),
        iw = img.width * scale,
        ih = img.height * scale,
        x = 654 - iw / 2,
        y = 270 - ih / 2;
      rect(329, 26, 650, 510, "#111627ef");
      text17(b.name, 654, 63, 29, "white", 590);
      g.drawImage(img, x, y, iw, ih);
      const point = (k) => [x + (iw * r[k][0]) / 100, y + (ih * r[k][1]) / 100],
        a = point(Math.max(0, j - 1)),
        z = point(j),
        cx = a[0] * (1 - p) + z[0] * p,
        cy = a[1] * (1 - p) + z[1] * p;
      g.fillStyle = "#05071888";
      g.fillRect(x, y, iw, ih);
      g.save();
      g.beginPath();
      g.arc(cx, cy, 57, 0, 2 * Math.PI);
      g.clip();
      g.drawImage(img, cx + (x - cx) * 2, cy + (y - cy) * 2, iw * 2, ih * 2);
      g.restore();
      g.strokeStyle = b.color;
      g.lineWidth = 4;
      g.stroke();
      g.beginPath();
      g.moveTo(310, 267);
      g.lineTo(cx - 57, cy);
      g.stroke();
      text17(j + 1 + " / " + n + "    " + r[j][2], 654, 494, 23, b.color, 590);
    }
  }
  g.restore();
}

const verbs17 = {
  talk: "Речь",
  run: "Бег",
  trip: "Споткнуться",
  duel: "Выпад",
  combo: "Серия ударов",
  parry: "Удар в блок",
  dodge: "Уворот от удара",
  finish: "Отбрасывание",
  rush: "Рывок",
  counter: "Контратака",
  uppercut: "Подброс",
  retreat: "Отступление",
  taunt: "Вызов",
  stagger: "Пошатнуться",
  fall: "Упасть",
  rise: "Подняться",
  hold: "Ожидать",
  exit: "Уйти",
  look: "Оглянуться",
  nod: "Кивнуть",
  point: "Указать",
  cry: "Заплакать",
  celebrate: "Победа",
  sit: "Сесть",
  lie: "Лечь",
  fly: "Парить",
  aim: "Прицелиться",
  progress: "Полоса",
  goals: "Список целей",
  check: "Зачеркнуть",
  fail: "Провал цели",
  health: "Здоровье",
  xp: "Опыт",
  score: "Счётчик",
  grid: "Сетка",
  flash: "Вспышка",
  label: "Плашка",
  hearts: "Сердца",
  jump: "Прыжок",
  angry: "Злость",
  shock: "Шок",
  laugh: "Смех",
  mine: "Добывать",
  wave: "Привет",
  hide: "Защита",
  dance: "Танец",
  take: "Взять",
  throw: "Бросок",
  give: "Передать",
  attack: "Удар",
  timer: "Таймер",
  burst: "Рассыпать",
  text: "Титр",
  bar: "В слот",
};
const id17 = (v, mob = false) => {
  if (!v) return "";
  let n = String(v || "")
      .toLowerCase()
      .trim()
      .replace(/^minecraft:/, ""),
    prefix = mob ? "van_mob_" : "van_";
  if (mob && n === "skin") return n;
  return (
    Object.keys(vanilla).find(
      (k) =>
        k.startsWith("van_mob_") === mob &&
        (k === n ||
          k === prefix + n ||
          vanilla[k].name.toLowerCase() === n ||
          vanilla[k].english?.toLowerCase() === n),
    ) || ""
  );
};
function parse17(text) {
  const special = local18(text);
  if (special) return special;
  const shots = [],
    miss = [],
    sides = {},
    multi =
      /зомби|скелет|крипер|жител/i.test(text.toLowerCase()) &&
      /(^|\s)я\s|скин/i.test(text.toLowerCase());
  let actor = "skin",
    start = 0,
    held = "",
    slot = 1;
  const verbs = {
    shock: "шок|испуг|удив",
    angry: "злит|злой|злюсь",
    laugh: "сме|рж",
    run: "бег|беж|крад|подкра|ид[её]т",
    mine: "копа|добыв|лома",
    jump: "пры",
    wave: "маш|привет",
    dance: "танц",
    hide: "пряч|закрыв",
    attack: "бь|удар|атак",
    take: "заб[еи]|бер[уеё]|взя|хват",
    throw: "брос|кида",
    give: "отда|переда",
    timer: "таймер|отсч",
    burst: "исчез|рассып|частиц",
    bar: "хотбар|полож|кла[дс]|слот",
    text: "титр|надпись",
    talk: "говор|объяс|расска",
  };
  for (const part of text
    .toLowerCase()
    .split(/[,;.!?\n]+|\s+(?:потом|затем|и|а потом|после этого)\s+/)
    .map((s) => s.trim())
    .filter(Boolean)) {
    let found = mobList17()
      .slice(1)
      .sort((a, b) => b[1].length - a[1].length)
      .find(
        ([k, n]) => part.includes(n.toLowerCase()) || part.includes(k.slice(8)),
      )?.[0];
    if (/(^|\s)я(\s|$)|скин/.test(part)) found = "skin";
    if (found && actor !== found) held = "";
    actor = found || actor;
    let side = (sides[actor] = /слева|налево/.test(part)
      ? "left"
      : /справа|направо/.test(part)
        ? "right"
        : sides[actor] ||
          (multi ? (actor === "skin" ? "left" : "right") : "center"));
    let action = Object.keys(verbs).find((k) => RegExp(verbs[k]).test(part));
    if (!action) {
      if (!/наклон/.test(part)) miss.push(part);
      continue;
    }
    let num = part.match(/([1-9])(?:-?[а-я]*)?\s*слот|слот[а-я]*\s*([1-9])/);
    slot =
      Number(num?.[1] || num?.[2]) ||
      1 +
        [
          "перв",
          "втор",
          "трет",
          "четв",
          "пят",
          "шест",
          "седьм",
          "восьм",
          "девят",
        ].findIndex((n) => part.includes(n)) ||
      slot;
    const metal = /желез/.test(part)
      ? "iron"
      : /незерит/.test(part)
        ? "netherite"
        : /камен/.test(part)
          ? "stone"
          : "diamond";
    const match = Object.entries({
      кирк: metal + "_pickaxe",
      меч: metal + "_sword",
      топор: metal + "_axe",
      лопат: metal + "_shovel",
      щит: "shield",
      лук: "bow",
      яблок: "apple",
      алмаз: "diamond",
    }).find(([p]) => part.includes(p));
    let item =
      Object.keys(vanilla)
        .filter(
          (k) =>
            !k.startsWith("van_mob_") &&
            (" " + part + " ").includes(
              " " + vanilla[k].name.toLowerCase() + " ",
            ),
        )
        .sort((a, b) => vanilla[b].name.length - vanilla[a].name.length)[0] ||
      id17(match?.[1]) ||
      held;
    if (action === "take") held = item;
    let duration = +(
      part.match(/(\d+)\s*с(?:ек)?/)?.[1] || (action === "timer" ? 10 : 1.6)
    );
    let at = /одновременно|в это время/.test(part)
      ? shots.at(-1)?.start || 0
      : start;
    const theft = shots.findLast(
      (r) => r.action === "take" && r.actor !== actor,
    );
    if (action === "shock" && theft && !/потом|через|после побега/.test(part)) {
      at = edRound(theft.start + theft.duration * 0.42);
      duration = Math.max(duration, edRound(start - at));
    }
    shots.push({
      actor,
      action,
      item,
      side,
      start: at,
      duration,
      slot,
      caption: part.match(/[«"](.+?)[»"]/)?.[1] || "",
    });
    start = Math.max(start, at + duration);
  }
  return {
    shots,
    notes: miss.length ? "Не распознано · " + miss.join(", ") : "",
  };
}
function direct17() {
  modal(
    "Режиссура одной фразой",
    '<section class="stack"><textarea id="nscript" maxlength="3000">Зомби подкрадывается справа, забирает алмазную кирку из второго слота и убегает, а я в шоке</textarea><div class="tools"><button id="nlocal" class="primary">Разобрать локально</button><button id="nai" disabled>Создать через Codex</button><small id="nstatus">Проверка входа…</small></div><small>Только кнопка Codex отправит описание в ИИ через вход ChatGPT. Расходуются лимиты аккаунта.</small><div id="nnotes"></div><div id="nplan"></div><div class="between"><button id="nadd">+ Действие</button><button class="primary" id="napply">Добавить в монтаж</button></div><datalist id="nitems">' +
      Object.keys(vanilla)
        .filter((k) => !k.startsWith("van_mob_"))
        .map(
          (k) =>
            '<option value="' +
            esc(vanilla[k].name) +
            '">' +
            esc(vanilla[k].id) +
            "</option>",
        )
        .join("") +
      "</datalist></section>",
  );
  const script = $("#nscript"),
    ai = $("#nai"),
    status = $("#nstatus"),
    plan = $("#nplan"),
    notes = $("#nnotes"),
    apply = $("#napply");
  fetch("director17")
    .then((r) => r.json())
    .then((d) => {
      ai.disabled = !d.ready;
      status.textContent = d.ready
        ? "ChatGPT подключён"
        : "Войди в Codex через ChatGPT";
    })
    .catch(() => (status.textContent = "Codex недоступен"));
  let rows = [],
    revision = 0;
  const num = (v, l, h, d) =>
    Number.isFinite(+v) ? edRound(clamp(+v, l, h)) : d;
  function draw() {
    apply.disabled = !rows.length;
    plan.innerHTML =
      '<div class="nline muted"><small>Кто</small><small>Действие</small><small>Предмет</small><small>Сторона</small><small>Старт</small><small>Сек.</small><small>Слот</small></div>' +
      rows
        .map(
          (r) =>
            '<div class="step17"><div class="nline"><select>' +
            values17(mobList17(), r.actor) +
            "</select><select>" +
            values17(Object.entries(verbs17), r.action) +
            '</select><input list="nitems" value="' +
            esc(vanilla[r.item]?.name || "") +
            '"><select>' +
            values17(
              [
                ["left", "Слева"],
                ["center", "Центр"],
                ["right", "Справа"],
              ],
              r.side,
            ) +
            "</select>" +
            [r.start, r.duration, r.slot]
              .map((v) => '<input type="number" step=".1" value="' + v + '">')
              .join("") +
            "<button>×</button></div>" +
            (r.caption || r.action === "text" || graphics18.includes(r.action)
              ? '<input placeholder="Титр" value="' + esc(r.caption) + '">'
              : "") +
            "</div>",
        )
        .join("");
    plan.querySelectorAll(".step17").forEach((el, i) => {
      const r = rows[i];
      el.querySelector("button").onclick = () => {
        rows.splice(i, 1);
        draw();
      };
      el.oninput = (e) => {
        const [actor, act, item, side, start, dur, slot, caption] =
          el.querySelectorAll("input,select");
        Object.assign(r, {
          actor: actor.value,
          action: act.value,
          item: id17(item.value),
          side: side.value,
          start: num(start.value, 0, 80, 0),
          duration: num(dur.value, 0.3, 60, 2),
          slot: Math.round(num(slot.value, 1, 9, 1)),
          caption: caption?.value || "",
        });
        item.setCustomValidity(
          item.value && !r.item ? "Выбери предмет из списка" : "",
        );
        if (e.target === act) draw();
      };
    });
  }
  function show(data) {
    const warnings = new Set();
    rows = data.shots

      .filter((r) => r && Object.hasOwn(verbs17, r.action))
      .map((r) => {
        let actor = id17(r.actor, true),
          item = id17(r.item);
        if (!actor) warnings.add("Вместо " + r.actor + " выбран скин.");
        if (!item && r.item) warnings.add("Не найден предмет " + r.item);
        if (actor && !humanoid(actor))
          warnings.add("Для зверей используется движение модели.");
        return {
          actor: actor || "skin",
          item,
          action: r.action,
          side: ["left", "right"].includes(r.side) ? r.side : "center",
          start: num(r.start, 0, 80, 0),
          duration: num(r.duration, 0.3, 60, 2),
          slot: Math.round(num(r.slot, 1, 9, 1)),
          caption: String(r.caption || "").slice(0, 150),
        };
      });

    notes.textContent = [data.notes, ...warnings].filter(Boolean).join(" ");
    draw();
  }
  examples18(script);
  script.value = current().directorDraft18 ?? script.value;
  script.oninput = () => {
    current().directorDraft18 = script.value;
    save();
    revision++;
    rows = [];
    notes.textContent = "";
    draw();
  };
  $("#nlocal").onclick = () => {
    revision++;
    show(parse17(script.value));
  };
  $("#nadd").onclick = () => {
      rows.push({
        actor: "skin",
        action: "talk",
        item: "",
        side: "center",
        start: 0,
        duration: 2,
        slot: 1,
        caption: "",
      });
      draw();
      plan.scrollTop = plan.scrollHeight;
  };
  ai.onclick = async () => {
    if (!script.value.trim()) return;
    const rev = ++revision;
    ai.disabled = true;
    rows = [];
    draw();
    notes.textContent = "Codex собирает план…";
    try {
      const res = await fetch("director17", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Forge-Director": "plan",
        },
        body: JSON.stringify({ text: script.value }),
      });
      if (!res.ok) throw Error();
      const data = await res.json();
      if (rev === revision) show(data);
    } catch {
      if (rev === revision)
        notes.textContent =
          "Не удалось получить план. Проверь вход и лимиты Codex или выбери локальный режим.";
    } finally {
      ai.disabled = false;
    }
  };
  apply.onclick = () => {
    for (const inp of plan.querySelectorAll("[list]"))
      if (!inp.reportValidity()) return;
    current().directorDraft18 = script.value;
    compile17(rows, script.value);
  };
  $("#nlocal").click();
}

function compile17(input, request = "", preview = false) {
  const rows = structuredClone(input);
  const scene = uid();
  rows.forEach((r) => {
    r.key18 ||= uid();
  });
  for (const row of rows.filter((r) => r.action === "take")) {
    const same = rows
      .filter((r) => r.actor === row.actor)
      .sort((a, b) => a.start - b.start);
    const run = same[same.indexOf(row) + 1];
    row.item ||=
      rows
        .filter(
          (r) =>
            r.action === "bar" && r.slot === row.slot && r.start <= row.start,
        )
        .at(-1)?.item || "";
    if (run && ["run", "trip"].includes(run.action) && !run.item)
      run.item = row.item;
  }
  let layers = [],
    end = Math.max(...rows.map((r) => r.start + r.duration)),
    bar = makeHUD("bar"),
    used = false;
  Object.assign(bar, { duration: end, oy: 87, size: 68 });
  const point = (t, x, y = 0) => ({
    t,
    x,
    y,
    scale: 100,
    rotate: 0,
    alpha: 100,
  });
  for (const r of rows.slice().sort((a, b) => a.start - b.start)) {
    const { action: k, start, duration, actor, item, side, slot, caption } = r,
      ox = { left: 26, center: 50, right: 74 }[side],
      sign = side === "left" ? -1 : 1;
    if (specialLayer18(layers, r, rows, end)) continue;
    if (caption || k === "text")
      layers.push(
        studioLayer(
          design17({ title: caption || "Титр", ty: 14, tx: 50 }, duration),
          start,
        ),
      );
    if (k === "text") continue;
    if (k === "timer") {
      let m = makeHUD("clock");
      Object.assign(m, { duration, oy: 18, size: 29 });
      m.hud.from = Math.ceil(duration);
      layers.push(studioLayer(m, start));
      continue;
    }
    if (["bar", "take", "burst"].includes(k)) {
      used = true;
      let i = slot - 1,
        h = bar.hud,
        s = h.events.findLast((e) => e.index === i) || h.slots[i];
      if (k === "bar") {
        if (s.key) {
          if (!s.stop) s.stop = start;
          h.events.push({ ...hudSlot(item, start), index: i });
        } else h.slots[i] = hudSlot(item, start);
      } else {
        if (!s.key) s.key = item;
        s.stop = edRound(
          k === "take" ? start + duration * 0.42 : Math.max(0.01, start),
        );
        if (k === "take") {
          s.pick18 = r.key18;
          s.endSound =
            soundKeys().find(
              ([id, n]) =>
                /^\d+$/.test(id) && /щелчок|pop|клик|подбор/i.test(n),
            )?.[0] || "";
        }
        s.outFx = 2;
      }
      if (k !== "take") continue;
    }
    const m = humanoid(actor)
      ? castDesign()
      : design17({ spin: 4, tilt: 0, freeze: 0 }, duration);
    Object.assign(m, { obj: actor, duration, ox, oy: 48, size: 72 });
    if (m.actor) {
      const mood = { shock: 2, angry: 1, laugh: 5 }[k] || 0;
      Object.assign(m.actor, {
        posture: 0,
        set: 0,
        mood,
        face: actor === "skin" && !!mood,
        expression: mood ? expression17() : null,
      });
      m.performance =
        ({
          run: 7,
          jump: 5,
          mine: 16,
          wave: 4,
          hide: 17,
          dance: 18,
          take: 12,
          throw: 10,
          give: 12,
          attack: 10,
        }[k] ?? -1) + 1;
      m.hand = item;
      if (k === "take") {
        // A separate burst within a take marks the instant the item leaves its slot.
        const hit = rows.find(
          (e) =>
            e.action === "burst" &&
            e.slot === slot &&
            (!e.item || e.item === item) &&
            e.start >= start &&
            e.start < start + duration,
        );
        if (hit) m.handFrom17 = edRound(hit.start - start);
      }
    }
    let f = studioLayer(m, start);
    f.shot18 = r.key18;
    if (k === "run")
      f.motion16.points = item
        ? [point(0, 0), point(duration, sign * 12)]
        : [point(0, sign * 12), point(duration, 0)];
    if (k === "take")
      f.motion16.points = [
        point(0, 0),
        point(duration * 0.3, (50 - ox) * 0.5, 12),
        point(duration, 0),
      ];
    if (["throw", "give"].includes(k) && item) {
      const obj = studioLayer(
        design17({ obj: item, ox, oy: 48, size: 13, spin: 4 }, duration * 0.55),
        start + duration * 0.45,
      );
      obj.motion16.points = [
        point(0, 0),
        point(obj.duration * 0.5, -sign * 21, -16),
        point(obj.duration, -sign * 42),
      ];
      layers.push(obj);
      f.duration = duration * 0.45;
    }
    layers.push(f);
  }
  if (used) {
    bar.hud.count = 84;
    bar.hud.radius = 145;
    layers.unshift(studioLayer(bar));
  }
  for (const f of layers) {
    f.stage18 = scene;
  }
  if (!layers.length) {
    if (!preview) toast("Добавь список целей перед зачёркиванием");
    return [];
  }
  layers[0].plan18 = { request, rows };
  setupStage18(layers, rows);
  finishStage18(layers, rows, end, scene);
  if (preview) return layers;
  saveStage18(layers);
  insert17(layers);
}
