"use strict";
// Append only. Existing projects store trophy indices, so the first 26 cannot move.
pixel.push(
  [
    "000131000",
    "010131010",
    "111131111",
    "132222231",
    "011313110",
    "001131100",
    "001121100",
    "011111110",
    "022222220",
  ],
  [
    "000131000",
    "001131100",
    "011333110",
    "113111311",
    "131323131",
    "113111311",
    "011333110",
    "001131100",
    "000131000",
  ],
  [
    "111111111",
    "131222131",
    "112333211",
    "122131221",
    "122131221",
    "122131221",
    "112333211",
    "131222131",
    "111111111",
  ],
  [
    "010000010",
    "111000111",
    "131101131",
    "113111311",
    "011131110",
    "001131100",
    "000131000",
    "000131000",
    "000010000",
  ],
  [
    "010000010",
    "111111111",
    "133333331",
    "111111111",
    "122122121",
    "121212131",
    "122131121",
    "122222221",
    "111111111",
  ],
  [
    "000010000",
    "000111000",
    "001131100",
    "011333110",
    "111333111",
    "011131110",
    "001131100",
    "001101100",
    "011000110",
  ],
);
Object.assign(units, {
  releases: "роликов, отмеченных в Forge",
  fortnight: "выпуск за первые 14 дней проекта без пропуска планового дня",
  perfect: "календарных дней подряд с работой",
  focusDays: "дней с 40 минутами работы",
  fxCount: "вставок в монтаже",
  clips: "экспортированных клипов со вставками",
  checklists: "дней с выполненной задачей",
  logDays: "дней с заметками",
  pair: "роликов со звуком и GIF",
  multi: "дней с работой над сценарием и озвучкой",
});
trophies.push(
  ["Первая премьера", "Автор выпуска", "releases", 1, 15, 0],
  ["Две недели в огне", "Несгибаемый", "perfect", 14, 18, 1],
  ["Точно в срок", "Мастер дедлайна", "fortnight", 1, 19, 1],
  ["Глубокий фокус", "Собранный", "focusDays", 1, 17, 3],
  ["Рабочая неделя", "Стратег", "focusDays", 5, 19, 4],
  ["Двойная дорожка", "Саунд-дизайнер", "pair", 1, 16, 2],
  ["Сила акцента", "Мастер реакций", "fxCount", 10, 18, 0],
  ["Финальный рендер", "Колорист", "clips", 1, 20, 3],
  ["На потоке", "Монтажный режиссёр", "clips", 10, 15, 2],
  ["Летопись", "Хронист", "logDays", 7, 19, 4],
  ["Всё по плану", "Тактик", "checklists", 5, 17, 5],
  ["От строки к голосу", "Универсал", "multi", 1, 16, 0],
  ["Месяц в игре", "Стальной характер", "best", 30, 20, 1],
  ["Сезон", "Создатель сериала", "releases", 5, 15, 1],
);
const ranks = [
  ["Обычная", 50, "#8cb3c9"],
  ["Редкая", 125, "#62bdff"],
  ["Эпическая", 250, "#c497ff"],
  ["Легендарная", 500, "#ffbd57"],
];
const trophyRanks = [
  0, 0, 0, 1, 1, 1, 2, 1, 1, 0, 1, 2, 2, 2, 1, 1, 2, 2, 3, 3, 0, 1, 1, 2, 2, 1,
  1, 3, 3, 0, 2, 1, 1, 1, 2, 1, 1, 0, 3, 3,
];
function rankFor(i) {
  return ranks[trophyRanks[i] ?? 0];
}
function rankTag(i) {
  const [title, xp, c] = rankFor(i);
  return `<span class="rankTag" style="--tier:${c}">${I("spark")} ${title} · ${xp} XP</span>`;
}
function workedOn(d) {
  if (db.daily[d]?.miss) return false;
  const a = db.daily[d];
  return !!(
    usedToday(a) ||
    a?.marked ||
    a?.production ||
    db.projects.some((x) => x.published === d && !x.archiveOnly)
  );
}
function missedOn(d) {
  return (
    !!db.daily[d]?.miss ||
    (d >= db.start && d < day() && onPlan(d) && !workedOn(d))
  );
}
function projectSpan(p) {
  let limit = plus(p.start, 13),
    until = p.published || day();
  let errors = [];
  for (let d = p.start; d <= limit && d <= until; d = plus(d, 1))
    if (missedOn(d) && !protectedDay(d)) errors.push(d);
  return {
    limit,
    errors,
    success: !!(
      p.published &&
      p.start >= db.start &&
      p.published >= p.start &&
      p.published <= limit &&
      p.published <= day() &&
      !errors.length
    ),
  };
}
function progressValues(ps) {
  let dates = Object.keys(db.daily).filter((d) => d <= day());
  let done = ps.filter((p) => p.published && p.published <= day());
  let active = Array.from(
    new Set([...dates.filter(workedOn), ...done.map((p) => p.published)]),
  ).sort();
  let previous = "",
    run = 0,
    perfect = 0;
  for (let d of active) {
    run = previous && plus(previous, 1) === d ? run + 1 : 1;
    previous = d;
    perfect = Math.max(perfect, run);
  }
  const seasonDays = active.filter((d) => d >= db.start).length,
    yearReleases = done.filter((p) => p.published >= db.start).length;
  return {
    seasonDays,
    yearReleases,
    anniversary: yearTrack(db.start, day(), seasonDays, yearReleases),
    releases: done.length,
    fortnight: done.filter((p) => projectSpan(p).success).length,
    perfect,
    focusDays: dates.filter((d) => db.daily[d].work >= 2400).length,
    fxCount: sum(ps, (p) => p.fx?.length),
    clips: sum(ps, (p) => p.clipExports),
    checklists: dates.filter((d) => db.daily[d].tasks?.some((t) => t.done))
      .length,
    logDays: dates.filter((d) => db.daily[d].note?.trim()).length,
    pair: ps.filter(
      (p) =>
        p.fx?.some((f) => f.type === "gifs") &&
        p.fx.some((f) => f.type === "sounds"),
    ).length,
    multi: dates.filter((d) => db.daily[d].edits && db.daily[d].voice).length,
  };
}
function dayXP(d) {
  let a = db.daily[d] || {};
  if (d > day()) return 0;
  return (
    (workedOn(d) ? 15 : 0) +
    (a.work >= 2400 ? 25 : 0) +
    (a.tasks?.some((t) => t.done) ? 10 : 0)
  );
}
function xpState() {
  let events = Object.entries(db.unlocked),
    trophiesXP = sum(events, ([i]) => rankFor(+i)[1]);
  let days = new Set([
    ...Object.keys(db.daily),
    ...db.projects.map((p) => p.published).filter(Boolean),
  ]);
  let workXP = sum(Array.from(days), dayXP);
  let points = trophiesXP + workXP,
    level = 1,
    rest = points;
  while (rest < 1e8 && rest >= 200 + 50 * level) {
    rest -= 200 + 50 * level;
    level++;
  }
  const cap = 200 + 50 * level;
  return {
    points,
    trophiesXP,
    workXP,
    level,
    rest,
    cap,
    percent: (100 * rest) / cap,
  };
}
function xpBadge() {
  let x = xpState();
  return `<button data-a="nav:profile" class="xpBadge" title="Открыть награды · ${x.points} XP"><span style="--fill:${x.percent * 3.6}deg">${x.level}</span><b>${fmt(x.points)} XP</b></button>`;
}
function missionPanel(p, compact = false) {
  const x = xpState(),
    a = db.daily[day()] || {},
    q = projectSpan(p),
    left = span(day(), q.limit),
    now = day();
  let missing = q.errors.length,
    deadline = p.published
      ? q.success
        ? "Срок выдержан"
        : "Выпуск отмечен"
      : left < 0
        ? "Срок прошёл"
        : left === 0
          ? "Дедлайн сегодня"
          : "До " + dateLabel(q.limit);
  return `<div class="missionPanel ${compact ? "slim" : ""}">
 <button data-a="nav:profile" class="xpPlate"><div class="levelRing" style="--fill:${x.percent * 3.6}deg"><strong>${x.level}</strong></div>
 <div class="grow">${lab("Уровень автора")}<b>${fmt(x.points)} XP</b>${bar(x.percent, "#ffb355")}<small>Ещё ${x.cap - x.rest} XP до уровня ${x.level + 1}</small></div></button>
 <button data-a="planFocus" class="missionItem"><span class="ico">${I(a.work >= 2400 ? "check" : "timer")}</span><div class="grow">${lab("Задача дня · 25 XP")}<b>Фокус · ${Math.min(40, Math.floor(num(a.work) / 60))} из 40 мин</b>${bar(num(a.work) / 24, C[3])}<small>${a.work >= 2400 ? "Цель на сегодня выполнена" : live ? "Перейти к сессии" : "Начать сессию"}</small></div></button>
 <button data-a="planSprint" class="missionItem"><span class="ico">${I("flag")}</span><div class="grow">${lab("Челлендж · 500 XP")}<b>Один выпуск за 14 дней</b><div class="sprintTicks">${Array.from(
   { length: 14 },
   (_, i) => {
     let d = plus(p.start, i);
     return `<i title="${d}" class="${workedOn(d) ? "done" : missedOn(d) ? "lost" : d === now ? "now" : !onPlan(d) ? "free" : ""}"></i>`;
   },
 ).join(
   "",
 )}</div><small>${deadline} · ${missing ? "Пропусков " + missing : "Без пропусков"}</small></div></button>
 </div>`;
}
function xpBreakdown() {
  const x = xpState();
  modal(
    "Опыт и награды",
    `<div class="between"><b>Уровень ${x.level}</b>${pill(fmt(x.points) + " XP")}</div>${bar(x.percent, C[1])}<div class="between">Трофеи <b>${fmt(x.trophiesXP)} XP</b></div><div class="between">Дни работы <b>${fmt(x.workXP)} XP</b></div><p>За день с работой даётся 15 XP. Ещё 25 XP за 40 минут активной сессии и 10 XP за выполненную задачу. Каждое условие считается один раз в день. Исправление календаря пересчитывает дневной опыт.</p>
 ${ranks.map(([n, x, c]) => `<div class="between" style="color:${c}"><b>${n}</b>+${x} XP</div>`).join("")}
 <small>Редкость установлена для наград Forge. Открытые трофеи сохраняются навсегда. Достижения Steam показаны отдельно и не меняют уровень автора.</small>`,
  );
}
let trophyFilter = "Все";
function trophyToolbar() {
  return `<div class="wrap trophyFilters">${["Все", "Открыты", "В процессе", ...ranks.map((r) => r[0])].map((t) => B("planTier:" + t, t, "", "mini " + (t === trophyFilter ? "on" : ""))).join("")}${B("planXP", "Как получить XP", "spark", "mini ghost")}</div>`;
}
function showTrophy(i) {
  return (
    trophyFilter === "Все" ||
    (trophyFilter === "Открыты" && db.unlocked[i]) ||
    (trophyFilter === "В процессе" && !db.unlocked[i]) ||
    rankFor(i)[0] === trophyFilter
  );
}
function projectAction(p = current(), d = day()) {
  let a = ledger(d);
  a.production = true;
  a.projectIDs ??= [];
  if (!a.projectIDs.includes(p.id)) a.projectIDs.push(p.id);
}
function unlockPulse(won) {
  const id = last(won),
    tag = rankFor(id);
  let card = document.createElement("aside");
  card.className = "unlockNotice";
  card.style.setProperty("--tier", tag[2]);
  card.innerHTML =
    I("cup") +
    `<div><small>${tag[0]} · +${sum(won, (i) => rankFor(i)[1])} XP</small><br><b>${esc(trophies[id][0])}${won.length > 1 ? " и ещё " + (won.length - 1) : ""}</b></div>`;
  $(".unlockNotice")?.remove();
  document.body.append(card);
  setTimeout(() => card.remove(), 4200);
}
function showSprint() {
  let p = current(),
    s = projectSpan(p);
  modal(
    "Один выпуск за 14 дней",
    rankTag(28) +
      `<h3>${esc(p.title)}</h3><div class="between">${dateLabel(p.start)} — ${dateLabel(s.limit)} ${pill(s.success ? "Выполнено" : s.errors.length ? "Пропуски · " + s.errors.length : day() > s.limit ? "Срок прошёл" : "В работе")}</div>
 <p>Выпусти этот ролик в первые 14 календарных дней проекта. Отметь выход во вкладке «Выпуск». В этот период до дня публикации не должно быть пропусков в рабочем календаре канала.</p>
 <small>По плану засчитываются минуты сессии, правки сценария, монтаж, озвучка, метки, повторение реплик и выпуск. День без работы становится пропуском после полуночи. Выходные не сбрасывают рабочую серию.</small>
 <div class="wrap">${s.errors.map((d) => B("planJump:" + d, dateLabel(d), "cal", "mini")).join("")}</div>${B("planRelease", "К выпуску", "flag", "primary")}${B("planJump:" + s.limit, "Дедлайн на календаре", "cal")}`,
  );
}
