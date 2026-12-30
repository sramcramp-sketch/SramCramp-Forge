"use strict";
let deskIndex = 0,
  deskGL;
const navSections = [
  ["", ["home", "projects", "series18", "calendar","sequence2","chat2"]],
  ["Монтаж", ["room", "world17", "shelf17", "actor", "goals", "motion", "cut"]],
  ["Материалы", ["vault", "pictures", "gifs", "sounds"]],
  ["Подготовка", ["ideas", "script", "lines", "session", "voice"]],
  ["Публикация", ["cover", "brand", "release"]],
  ["Прогресс", ["stats", "retention18","activity", "rewards", "profile"]],
];
function deskNav() {
  document.body.classList.toggle("thinSide", !!db.thinSide);
  const pinned = Array.isArray(db.shortcuts)
    ? db.shortcuts.filter((k) => Object.hasOwn(tabs, k)).slice(0, 5)
    : [];
  const item = (k) =>
    B(
      "nav:" + k,
      "<span>" +
        esc(tabs[k][0]) +
        "</span>" +
        (k === "session" && live ? '<i class="right green dot"></i>' : ""),
      tabs[k][1],
      page === k ? "on" : "",
      tabs[k][0],
    );
  const parts = navSections.map(([title, items], j) => {
    const entries = items
      .filter((k) => !pinned.includes(k))
      .map(item)
      .join("");
    if (!entries || j === 0) return entries;
    if (j === 1) return '<div class="navtitle">' + title + "</div>" + entries;
    const opened = db.thinSide || items.includes(page) || db.navOpen?.[j];
    return `<details data-section="${j}" ${opened ? "open" : ""}><summary>${I(["", "", "box", "pen", "clip", "graph"][j])}${title}</summary>${entries}</details>`;
  });
  return (
    parts[0] +
    parts[1] +
    (pinned.length
      ? '<div class="navtitle">Закреплено</div>' + pinned.map(item).join("")
      : "") +
    parts.slice(2).join("") +
    '<div class="navEnd">' +
    item("settings") +
    "</div>"
  );
}
document.addEventListener(
  "toggle",
  (e) => {
    if (
      e.target.matches?.("nav details[data-section]") &&
      e.target.isConnected &&
      !db.thinSide
    ) {
      const j = e.target.dataset.section;
      if (
        e.target.open === !!db.navOpen?.[j] ||
        (navSections[j][1].includes(page) && e.target.open)
      )
        return;
      (db.navOpen ??= {})[j] = e.target.open;
      save();
    }
  },
  true,
);
function deskCuts() {
  const blade = mcDefaultSword(),
    skin = !!mcSkin();
  return [
    [blade, "Взмах", 2, "КРИТ!"],
    [vanilla.van_diamond_spear?"van_diamond_spear":"mc2_diamond_spear", "Копьё", 3, "ЦЕЛЬ"],
    [skin ? "mc_plush" : "mc_angel", "Тотем", 1, "ЕЩЁ ЖИВ"],
    [vanilla.van_mace?"van_mace":"mc_wind", "Булава", 4, "УДАР"],
    [vanilla.van_diamond_pickaxe?"van_diamond_pickaxe":"mc0_diamond_pickaxe", "Кирка", 5, "ДОБЫЧА"],
    ["mc_devil", "Портал", 7, "БОСС"],
    [vanilla.van_diamond_block?"van_diamond_block":"mc_diamond_block", "Сборка", 8, "ДЕНЬ 01"],
    ["mc1_emerald_sword", "Чары", 6, "УЛУЧШЕНИЕ"],
  ];
}
function deskRoll() {
  const list = deskCuts(),
    n = list.length;
  return Array.from({ length: 5 }, (_, i) => {
    const j = (i + deskIndex + n) % n,
      [key, name, fx] = list[j];
    return `<button type="button" class="cutPick" data-a="desk_cut:${j}" style="--vc:${palettes[fx]}"><span class="vThumb" data-look="${key}">${vaultThumb(key)}</span><span>${name}</span>${I("arrow")}</button>`;
  }).join("");
}
function deskDay() {
  const d = day(),
    s = db.daily[d] || {},
    todos = s.tasks || [],
    minutes = Math.floor(num(s.work) / 60),
    seq = periodDates(d, 1);
  return `<div class="todayDesk"><div class="between"><div><div class="label">Мой день</div><h2>${localDate(d, { weekday: "short", day: "numeric", month: "long" })}</h2></div>${Q("planOpen:" + d, "cal", "Открыть календарь")}</div>
 <div class="dWeek">${dates(7, seq[1])
   .map((v, i) =>
     B(
       "planOpen:" + v,
       `<span>${["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"][i]}</span><b>${+v.slice(-2)}</b><i></i>`,
       "",
       "dChip " +
         (v === d ? "hot" : workedOn(v) ? "won" : missedOn(v) ? "missed" : ""),
     ),
   )
   .join("")}</div>
 <div class="dFocus"><div class="between"><b>${I("timer")} Фокус</b><span>${fmt(minutes)} / 40 мин</span></div>${bar(Math.min(100, minutes * 2.5), "#78e6c6")}</div>
 <div class="dTodo">${
   todos.length
     ? todos
         .slice(0, 2)
         .map((t, j) =>
           B(
             "desk_check:" + j,
             esc(t.name),
             t.done ? "check" : "box",
             "plain " + (t.done ? "green" : ""),
           ),
         )
         .join("")
     : B("planOpen:" + d, "Запланировать задачу", "plus", "ghost mini")
 }</div>
 ${B("planFocus", live ? "К сессии" : minutes >= 40 ? "Ещё 40 минут" : "Начать фокус", "play", "focusBtn")}</div>`;
}
function deskCampaign(p) {
  const state = projectSpan(p),
    t = span(p.start, day()),
    i = Math.min(14, Math.max(1, t + 1));
  return `<section class="campaign"><div class="between"><div class="row"><span class="gold">${I("cup")}</span><b>Выпуск за 14 дней</b><span class="dReward">+500 XP</span></div>${Q("planSprint", "next", "Условия испытания")}</div>
 <div class="dChain">${Array.from({ length: 14 }, (_, j) => {
   const d = plus(p.start, j),
     done = workedOn(d);
   return B(
     "planOpen:" + d,
     done ? I("check") : String(j + 1),
     "",
     done ? "won" : missedOn(d) ? "missed" : d === day() ? "hot" : "",
     dateLabel(d),
   );
 }).join("")}</div>
 <div class="between"><small>${p.published ? (state.success ? "Выпуск в срок" : "Завершено") : t < 0 ? "Старт " + dateLabel(p.start) : t >= 14 ? "Срок прошёл" : "День " + i + " из 14"} · ${state.errors.length ? "Пропусков " + state.errors.length : "Без пропусков"}</small><small>${dateLabel(p.start)} — ${dateLabel(state.limit)}</small></div></section>`;
}
function home(p) {
  const id = p.done.findIndex((v) => !v),
    stageId = id < 0 ? 6 : id;
  const working = pcSummary(day(), day()),
    x = xpState(),
    a = cadence();
  return `<section class="deskGrid"><div class="coverDesk ${db.deskActor ? "withActor" : ""}"><div class="dSky"></div><div class="sunDisc"></div><div class="dSurface"></div>
 <div class="dCopy"><div class="dKicker"><i></i> ${p.published ? "Опубликовано" : "В работе"} <span>/</span> ВЫПУСК ${String(projects().length - projects().indexOf(p)).padStart(2, "0")}</div>
 <h2 class="${p.title.length > 42 ? "dSm" : ""}" title="${esc(p.title)}">${esc(p.title)}</h2>
 <div class="dMeta">${I("cal")} ${p.published ? dateLabel(p.published) : "До " + dateLabel(p.deadline || plus(p.start, 13))} <i></i> ${I("clock")} ${p.goal} мин <i></i> ${progress(p)}% готово</div>
 <div class="dStart">${B("nav:" + screens[stageId], steps[stageId], "arrow", "primary")}${B("nav:room", "Студия сцен", "clip", "glass")}</div></div>
 <button class="dCharacter" data-a="desk_skin" title="Открыть в 3D-редакторе"><canvas id="deskActor" width="640" height="640"></canvas></button>
 <div class="dMenu">${db.theme === "classic" ? "" : Q("desk_art", "image", "Ворон или 3D-персонаж")}${Q("edit", "pen", "Параметры ролика")}${Q("nav:projects", "folder", "Сменить ролик")}</div>
 </div>${deskDay()}
 <div class="dCollection"><div class="between"><div class="row"><h2>Быстрые вставки</h2>${B("nav:vault", "Вся коллекция", "arrow", "mini ghost")}</div><div class="tools">${Q("desk_scroll:-1", "prev", "Назад")}${Q("desk_scroll:1", "next", "Вперёд")}</div></div>
 <div class="dRoll">${deskRoll()}</div></div>
 ${deskCampaign(p)}
 <div class="dActions">${[
   ["nav:goals", "Полосы и счётчики", "flag", "#ff84ca"],
   ["nav:actor", "Персонаж", "people", "#ff91c9"],
   ["nav:motion", "Титры и главы", "spark", "#c5a5ff"],
   ["nav:gifs", "GIF-реакции", "image", "#67ceff"],
   ["nav:sounds", "Звуки и музыка", "sound", "#f8b86b"],
   ["nav:room", "Монтаж", "clip", "#66dec2"],
 ]
   .map(
     ([k, title, icon, c]) =>
       `<button data-a="${k}" style="--vc:${c}">${I(icon)}<b>${title}</b></button>`,
   )
   .join("")}</div>
 <button class="dLevel" data-a="nav:profile"><div class="levelRing" style="--fill:${x.percent * 3.6}deg"><strong>${x.level}</strong></div><div class="grow"><div class="between"><b>Уровень ${x.level}</b><span>${fmt(x.points)} XP</span></div>${bar(x.percent, "#ffc669")}<small>${x.cap - x.rest} XP до следующего уровня</small></div></button>
 <div class="stack">${deskGoalPlan(p)}${stepsView(p)}<section class="box stack tight"><div class="between"><h2>Фокус выпуска</h2>${Q("nav:ideas", "pen", "Изменить")}</div><span>${esc(p.focus || "Выбери одно улучшение для ролика")}</span></section></div>
 <div class="stack"><section class="box stack"><div class="between"><h2>Активность на ПК</h2>${Q("nav:activity", "graph", "Отчёт")}</div><div id="deskPC">${working.rows.length ? pcList(working.rows.slice(0, 3), working.total, day()) : pcIndicator()}</div></section>
 ${card("fire", "Серия", a.chain + " дн.", "Рекорд · " + a.best + " дн.", C[1], "nav:stats")}
 ${card("clock", "Время работы", dur(totalWork(p)), "Над этим роликом", C[2], "nav:session")}
 ${card("pen", "Сценарий", fmt(count(p)) + " слов", clock(lengthOf(p)) + " с паузами", C[4], "nav:script")}
 ${card("people", "Подписчики", fmt(last(db.subs).n), "Цель · " + fmt(db.goal), C[3], "subs")}</div></section>`;
}
function deskActor() {
  const m = actionPreset(mcSkin() ? "skin" : "mc_angel", 0);
  Object.assign(m, {
    pose: m.obj === "skin" ? 12 : 0,
    hand: m.obj === "skin" ? mcDefaultSword() : "",
    spin: 4,
    entry: 9,
    exit: 0,
    yaw: -18,
    tilt: 1,
    oy: 52,
    size: 96,
    gripScale: 80,
    gripRoll: -7,
    freeze: 0,
  });
  return m;
}
function deskPreviews() {
  for (const el of $$("[data-look]")) {
    const k = el.dataset.look;
    if ((mcInfo(k)?.skin || mcInfo(k)?.vanilla) && !mcThumb(k))
      newPreview(k)
        .then(() => (el.innerHTML = vaultThumb(k)))
        .catch(() => {});
  }
}
async function deskBind() {
  if (db.theme !== "classic" && !db.deskActor) {
    deskPreviews();
    return;
  }
  const c = $("#deskActor"),
    g = c.getContext("2d"),
    m = deskActor();
  if (deskGL == null) {
    const gl = document.createElement("canvas").getContext("webgl2");
    deskGL = !!gl;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  }
  if (!deskGL) {
    c.classList.add("flat");
    c.parentElement.innerHTML = vaultThumb("mc_angel");
    return;
  }
  deskPreviews();
  try {
    await ensureScene(m);
  } catch {
    c.parentElement && (c.parentElement.innerHTML = vaultThumb("mc_angel"));
    return;
  }
  if (!c.isConnected) return;
  let last = 0,
    start = performance.now(),
    aim = 0,
    currentAim = 0;
  c.onpointermove = (e) => {
    let b = c.getBoundingClientRect();
    aim = ((e.clientX - b.left) / b.width - 0.5) * 47;
  };
  c.onpointerleave = () => (aim = 0);
  function step(now) {
    if (!c.isConnected) return;
    if (db.motion) requestAnimationFrame(step);
    if (
      document.hidden ||
      (now - last < 50 && last) ||
      c.getBoundingClientRect().bottom < 0
    )
      return;
    last = now;
    let t = (now - start) / 1000;
    currentAim += (aim - currentAim) * 0.17;
    m.yaw = -15 + Math.sin(t * 1.6) * 7 + currentAim;
    m.oy = 52 + Math.sin(t * 2) * 0.64;
    g.clearRect(0, 0, c.width, c.height);
    drawMotion(g, 640, 640, m, t, 100000);
  }
  step(start);
}
function deskAction(k, x) {
  switch (k) {
    case "desk_map":
      return deskMap();
    case "desk_go":
      closePop();
      return nav(x);
    case "desk_travel":
      return deskTravel(+x === 1);
    case "desk_pin": {
      const list = (db.shortcuts ??= []);
      if (list.includes(page)) db.shortcuts = list.filter((k) => k !== page);
      else if (list.length < 5) list.push(page);
      else
        return toast("Закреплено пять разделов. Сними звезду с одного из них.");
      save();
      return layout();
    }
    case "desk_nav":
      db.thinSide = !db.thinSide;
      save();
      return layout();
    case "desk_art":
      db.deskActor = !db.deskActor;
      save(true);
      render();
      return;
    case "desk_skin":
      return openDesign(deskActor());
    case "desk_cut": {
      const [id, , n, title] = deskCuts()[+x];
      return openDesign(actionPreset(id, n, title));
    }
    case "desk_scroll":
      deskIndex =
        (deskIndex + Number(x) + deskCuts().length) % deskCuts().length;
      html(".dRoll", deskRoll());
      return deskPreviews();
    case "desk_check": {
      const t = db.daily[day()]?.tasks?.[+x];
      if (!t) return;
      t.done = !t.done;
      save(true);
      award();
      return render();
    }
  }
}

function deskGoalPlan(p) {
  const nodes = p.goalDraft?.track?.nodes;
  if (!nodes?.length || p.goalDraft.track.layout === "count") return "";
  const done = nodes.filter((c) => c.done).length;
  return `<section class="box stack tight glSummary"><div class="between"><div><small>План ролика · ${done} из ${nodes.length}</small><h2>${esc(p.goalDraft.title || "События")}</h2></div>${B("nav:goals", "В конструктор", "arrow", "mini")}</div>
 ${bar((100 * done) / nodes.length, "#ff6ebe")}
 <div class="glDeskList">${nodes.map((c, i) => B("gl_homeDone:" + i, esc(c.text || "Событие " + (i + 1)), c.done ? "check" : "box", "mini " + (c.done ? "green" : "ghost"))).join("")}</div></section>`;
}

// Workspace navigation is local to this window. Never change the current video
// when returning to the previous tool.
let deskPast = [],
  deskNext = [],
  deskJumping = false;
function rememberTool(k) {
  if (!deskJumping && page !== k && Object.hasOwn(tabs, page)) {
    deskPast.push(page);
    if (deskPast.length > 40) deskPast.shift();
    deskNext = [];
  }
}
function deskTravel(forward) {
  const stack = forward ? deskNext : deskPast;
  if (!stack.length || cutting || rec || busyAudio || moSaving) return;
  const key = stack.pop();
  (forward ? deskPast : deskNext).push(page);
  deskJumping = true;
  try {
    nav(key);
  } finally {
    deskJumping = false;
  }
}
function deskTrail() {
  const entries = navSections.find(([, items]) => items.includes(page));
  const title = page === "settings" ? "Студия" : entries?.[0] || "Студия";
  return `<div class="deskTrail">${[deskPast, deskNext].map((s, i) => `<button type="button" class="ghost" data-a="desk_travel:${i}" ${s.length ? "" : "disabled"} title="${s.length ? tabs[s.at(-1)][0] : i ? "Вперёд" : "Назад"} · Alt ${i ? "→" : "←"}" aria-label="${i ? "Вперёд" : "Назад"}">${I(i ? "next" : "prev")}</button>`).join("")}</div><h1><button class="deskTitle" data-a="desk_map" title="Все инструменты"><small>${title}</small><span>${tabs[page][0]} ${I("down")}</span></button></h1>`;
}
function deskMap() {
  const recent = [...new Set(deskPast.slice().reverse())]
    .filter((k) => k !== page)
    .slice(0, 5);
  const button = (k) =>
    B(
      "desk_go:" + k,
      tabs[k][0],
      tabs[k][1],
      "mini " + (k === page ? "on" : "ghost"),
    );
  modal(
    "Все инструменты",
    `<div class="deskMap"><div class="mapProject"><span class="label">Текущий ролик</span><select id="mapVideo" aria-label="Сменить ролик">${projects()
      .map(
        (p) =>
          `<option value="${p.id}" ${p === current() ? "selected" : ""}>${esc(p.title)}</option>`,
      )
      .join("")}</select></div>
 ${recent.length ? `<div class="mapLast">${recent.map(button).join("")}</div>` : ""}
 ${navSections.map(([title, items], j) => `<section><b>${title || "Студия"}</b>${(j ? items : [...items, "settings"]).map(button).join("")}</section>`).join("")}</div>
 <small>Alt + ← / → для перехода между разделами. Ctrl + K для поиска по роликам и репликам.</small>`,
  );
  $("#mapVideo").onchange = (e) => {
    const id = e.target.value;
    closePop();
    switchTo(id);
  };
}
document.addEventListener("keydown", (e) => {
  if (
    e.altKey &&
    !e.ctrlKey &&
    !$("#pop").open &&
    ["ArrowLeft", "ArrowRight"].includes(e.code) &&
    !e.target.matches("input,textarea,select,[contenteditable]")
  ) {
    e.preventDefault();
    deskTravel(e.code === "ArrowRight");
  }
});
