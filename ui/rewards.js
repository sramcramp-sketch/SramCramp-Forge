"use strict";
// Append only. Indices 0..39 belong to earlier saves.
ranks.push(["Мифическая", 1500, "#ff588d"]);
Object.assign(units, {
  seasonDays: "рабочих дат с начала учёта",
  anniversary: "дней до годовщины при выполнении двух условий",
});
const prizeGroups = [
  ["Канал", "releases", [3, 8, 12, 24, 52], "Премьеры", "Режиссёр эфира", 6],
  [
    "В срок",
    "fortnight",
    [2, 4, 8, 16, 26],
    "Без переносов",
    "Повелитель сроков",
    19,
  ],
  [
    "Фокус",
    "focusDays",
    [10, 25, 60, 120, 240],
    "Чистый фокус",
    "Мастер внимания",
    17,
  ],
  [
    "Сценарий",
    "word",
    [10000, 25000, 50000, 100000, 250000],
    "Белый лист",
    "Автор миров",
    2,
  ],
  [
    "Озвучка",
    "audio",
    [900, 3600, 10800, 21600, 43200],
    "В один дубль",
    "Голос эпохи",
    7,
  ],
  ["Монтаж", "clips", [20, 40, 75, 150, 300], "На выход", "Мастер финала", 8],
  [
    "Дневник",
    "logDays",
    [14, 30, 90, 180, 365],
    "Архив автора",
    "Хранитель памяти",
    5,
  ],
  ["Разбор", "lesson", [3, 6, 12, 20, 36], "После титров", "Наставник", 11],
  [
    "Практика",
    "work",
    [72000, 180000, 360000, 900000, 1800000],
    "За пультом",
    "Мастер студии",
    10,
  ],
  [
    "План",
    "checklists",
    [14, 30, 75, 150, 300],
    "Сделано",
    "Капитан плана",
    12,
  ],
  [
    "Вставки",
    "fxCount",
    [25, 50, 100, 250, 500],
    "Слой за слоем",
    "Укротитель кадров",
    16,
  ],
  [
    "Год автора",
    "seasonDays",
    [14, 45, 90, 180, 365],
    "Год автора",
    "Легенда Forge",
    15,
  ],
];
const firstSeries = trophies.length,
  grades = ["I", "II", "III", "IV", "V"];
for (const [family, key, goals, title, role, shape] of prizeGroups)
  goals.forEach((value, j) => {
    let final = key === "seasonDays" && j === 4;
    trophies.push([
      title + " " + grades[j],
      role + " " + grades[j],
      final ? "anniversary" : key,
      value,
      shape,
      [3, 2, 4, 1, 0][j],
    ]);
    trophyRanks.push([1, 2, 2, 3, 4][j]);
  });
const yearPrize = trophies.length - 1;
function yearTrack(start, today, count, published) {
  const target = +start.slice(0, 4) + 1 + start.slice(4),
    days = Math.max(0, span(start, today));
  // Feb 29 anniversaries roll into March on non-leap years.
  return today >= target && count >= 180 && published >= 12
    ? 365
    : Math.min(
        364,
        days,
        Math.floor((count * 365) / 180),
        Math.floor((published * 365) / 12),
      );
}
function prizeGoal(i, av) {
  let [, , key, goal] = trophies[i];
  if (i === yearPrize)
    return "Годовщина старта · 180 рабочих дат · 12 выпусков";
  const hours = key === "work" || key === "audio",
    unit = hours
      ? key === "audio"
        ? "мин принятых дублей"
        : "ч работы"
      : units[key],
    factor = hours ? (key === "work" ? 3600 : 60) : 1;
  const n = +(av[key] / factor).toFixed(hours ? 1 : 0);
  if (key === "fortnight")
    return (
      fmt(n) +
      " / " +
      goal +
      " выпусков за 14 дней каждый без пропуска по плану"
    );
  return fmt(n) + " / " + fmt(goal / factor) + " " + unit;
}
let prizeFilter = "Все",
  prizeCategory = -1;
function rewardPins() {
  return Array.isArray(db.prizePins) ? db.prizePins : [];
}
function personalPrize(i) {
  return typeof db.selfRewards?.[i] === "string" ? db.selfRewards[i] : "";
}
function prizeRow(i, av) {
  let [title, role, k, goal] = trophies[i],
    [tier, points, c] = rankFor(i);
  let owned = !!db.unlocked[i],
    pin = rewardPins().includes(i),
    personal = personalPrize(i);
  return `<article class="prLine" style="--metal:${c}">
 <button data-a="trophy:${i}" class="prIcon" aria-label="Трофей ${i + 1}">${I(owned ? "cup" : "spark")}<small>${String(i + 1).padStart(2, "0")}</small></button>
 <div><b>${title}</b><small>${prizeGoal(i, av)}</small>${bar(owned ? 100 : Math.min(100, (av[k] * 100) / goal), c)}</div>
 <div>${rankTag(i)}<small>Роль «${role}» · PNG · титр</small>${personal ? "<b>🎁 " + esc(personal) + "</b>" : ""}</div>
 <div class="tools">${B("pr_pin:" + i, "", "star", "mini " + (pin ? "gold" : "ghost"), pin ? "Открепить" : "Закрепить")}${B("trophy:" + i, owned ? "Забрать" : "Условия", "", owned ? "mini on" : "mini")}</div></article>`;
}
function rewardsPage() {
  const av = achievementValues(),
    unlocked = Object.keys(db.unlocked).length,
    pins = rewardPins();
  const ids = trophies
    .map((_, i) => i)
    .filter(
      (i) =>
        (prizeCategory < 0 ||
          Math.floor((i - firstSeries) / 5) === prizeCategory) &&
        (prizeFilter === "Все" ||
          (prizeFilter === "Мифические" && trophyRanks[i] === 4) ||
          (prizeFilter === "Получены" && db.unlocked[i]) ||
          (prizeFilter === "В процессе" && !db.unlocked[i]) ||
          (prizeFilter === "Мои призы" && personalPrize(i))),
    );
  const progress = db.unlocked[yearPrize]
    ? 100
    : Math.floor((av.anniversary * 100) / 365);
  return `<section class="prHero"><div class="prRing" style="--arc:${progress * 3.6}deg"><strong>${progress}%</strong></div>
 <div class="grow"><small>МИФИЧЕСКАЯ НАГРАДА　/　+1 500 XP</small><h2>Год автора</h2>
 <p>${db.unlocked[yearPrize] ? "Открыто " + esc(db.unlocked[yearPrize]) : "Отработай 180 дней и выпусти 12 роликов. Награда откроется не раньше первой годовщины. Старт " + esc(db.start.split("-").reverse().join(".")) + "."}</p>
 <div class="wrap">${pill(fmt(Math.max(0, span(db.start))) + " дн. с начала")}${pill(av.seasonDays + " / 180 рабочих дат")}${pill(av.yearReleases + " / 12 выпусков")}</div></div>
 ${B("trophy:" + yearPrize, "Легенда Forge", "cup", "primary")}</section>
 <div class="between"><h2>Награды　${unlocked} / ${trophies.length}</h2><div class="tools">${B("planXP", "Как получить XP", "spark", "mini")}${B("nav:profile", "3D-коллекция", "cup", "mini")}</div></div>
 <small>Закрепи до трёх целей звёздочкой. В условиях можно придумать себе приз. Опыт начисляется автоматически.</small>
 ${pins.length ? "<h3>В фокусе</h3>" + pins.map((i) => prizeRow(i, av)).join("") : ""}
 <div class="wrap">${["Все", "Мифические", "В процессе", "Получены", "Мои призы"].map((t) => B("pr_filter:" + t, t, "", "mini " + (prizeFilter === t ? "on" : ""))).join("")}</div>
 <div class="wrap">${["Все серии", ...prizeGroups.map((a) => a[0])].map((t, j) => B("pr_series:" + (j - 1), t, "", "mini " + (prizeCategory === j - 1 ? "on" : "ghost"))).join("")}</div>
 <div class="prList">${ids.map((i) => prizeRow(i, av)).join("") || empty("Здесь пока нет наград. Выбери другую серию или фильтр.")}</div>`;
}
function prizeExtras(i) {
  return `<div class="wrap">${db.unlocked[i] ? B("pr_png:" + i, "Значок PNG", "dl", "mini") + B("pr_title:" + i, "Титр в редактор", "spark", "mini") : "<small>Откроются значок PNG и анимированный титр для монтажа.</small>"}</div>
 ${field("Мой приз за эту цель", "prCustom", personalPrize(i), 'maxlength="90" placeholder="Например, купить новый микрофон"')}${B("pr_save:" + i, "Сохранить приз", "", "mini")}`;
}
async function prizeAction(k, x) {
  const i = +x;
  if (k === "pr_filter") {
    prizeFilter = x;
    return render();
  }
  if (k === "pr_series") {
    prizeCategory = i;
    return render();
  }
  if (!trophies[i]) return;
  if (k === "pr_pin") {
    let a = rewardPins();
    if (!a.includes(i) && a.length >= 3)
      return toast("Сначала открепи одну из трёх целей");
    db.prizePins = a.includes(i) ? a.filter((id) => id !== i) : [...a, i];
    save();
    return render();
  }
  if (k === "pr_save") {
    db.selfRewards = {
      ...db.selfRewards,
      [i]: $("#prCustom").value.trim().slice(0, 90),
    };
    save();
    closePop();
    render();
    return toast("Приз сохранён");
  }
  if (!db.unlocked[i]) return;
  let [title, role, , , shape] = trophies[i],
    [tier, xp, c] = rankFor(i);
  if (k === "pr_title") {
    closePop();
    return openDesign(
      {
        ...moDefaults,
        obj: "",
        title: role,
        subtitle: title + "  /  +" + xp + " XP",
        accent: c,
        style: [0, 2, 1, 12, 17][trophyRanks[i]],
        entry: 10,
        ty: 50,
        fontSize: 10,
      },
      0,
    );
  }
  if (k === "pr_png") {
    let canvas = document.createElement("canvas");
    canvas.width = 1280;
    canvas.height = 720;
    let g = canvas.getContext("2d");
    g.textAlign = "center";
    pixel[shape].forEach((row, y) =>
      [...row].forEach((v, z) => {
        if (v === "0") return;
        g.fillStyle = ["", c, "#45445e", "#fff3d4"][+v];
        g.fillRect(460 + z * 40, 65 + y * 40, 40, 40);
      }),
    );
    g.lineJoin = "round";
    g.lineWidth = 12;
    g.strokeStyle = "#151524";
    [
      [role, 540, 80, "#ffffff"],
      [tier + "   /   +" + xp + " XP   /   " + db.unlocked[i], 615, 38, c],
    ].forEach(([msg, y, size, ink]) => {
      g.font = "bold " + size + "px Man, sans-serif";
      g.fillStyle = ink;
      g.strokeText(msg, 640, y, 1180);
      g.fillText(msg, 640, y, 1180);
    });
    return download("Forge-" + title + ".png", await moBlob(canvas));
  }
}
