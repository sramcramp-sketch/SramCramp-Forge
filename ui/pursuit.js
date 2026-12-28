"use strict";
const pursuits = [
  ["Сценарий", "pen", "script", "Написать вступление"],
  ["Запись", "mic", "cut", "Записать первый дубль"],
  ["Монтаж", "clip", "room", "Собрать черновой монтаж"],
  ["Озвучка", "sound", "voice", "Озвучить первую сцену"],
  ["Обложка", "image", "cover", "Подготовить обложку"],
];
function applyLook() {
  document.body.dataset.accent = ["iris", "ice", "mint"].includes(db.tintUI)
    ? db.tintUI
    : "rose";
  for (const el of $$("[data-a^='accentUI:']"))
    el.setAttribute(
      "aria-pressed",
      String(el.dataset.a === "accentUI:" + document.body.dataset.accent),
    );
  document.body.dataset.density =
    db.density === "compact" ? "compact" : "regular";
  for (const el of $$("[data-a^='density:']"))
    el.classList.toggle(
      "on",
      el.dataset.a === "density:" + document.body.dataset.density,
    );
  document.body.classList.toggle("nocturne", db.theme !== "classic");
  for (const b of $$("[data-a^='look:']"))
    b.setAttribute(
      "aria-pressed",
      String(
        b.dataset.a ===
          "look:" + (db.theme === "classic" ? "classic" : "nocturne"),
      ),
    );
}
function chooseLook() {
  return (
    `<section class="box stack tight"><div class="between"><h2>Оформление</h2><small>Сохраняется сразу</small></div>
  <div class="looks">` +
    ["nocturne", "classic"]
      .map(
        (
          k,
          i,
        ) => `<button class="look ${k}" data-a="look:${k}" aria-pressed="${(db.theme === "classic") === !!i}">
  <b>${i ? "Классика" : "NOCTURNE"}</b>${I("check")}</button>`,
      )
      .join("") +
    `</div><div class="accentSet"><b>Акцент NOCTURNE</b><div class="tools">${[
      ["rose", "Малина"],
      ["iris", "Ирис"],
      ["ice", "Лёд"],
      ["mint", "Мята"],
    ]
      .map(
        ([key, title]) =>
          `<button class="mini" data-a="accentUI:${key}" aria-pressed="${key === (db.tintUI || "rose")}"><i></i>${title}</button>`,
      )
      .join(
        "",
      )}</div></div><div class="between"><b>Плотность интерфейса</b><div class="tools">${B("density:regular", "Обычная", "", "mini " + (db.density !== "compact" ? "on" : ""))}${B("density:compact", "Компактная", "", "mini " + (db.density === "compact" ? "on" : ""))}</div></div><small>Нажми название раздела вверху, чтобы быстро сменить инструмент или ролик.</small></section>`
  );
}
function workMode(s) {
  return pursuits[s?.mode]?.[0] ? s.mode : 0;
}
function latestSession(p) {
  return db.sessions.findLast((s) => s.done && last(s.parts)?.id === p.id);
}
function pursuitView(p) {
  const prev = latestSession(p),
    s = live || p.pursuit || {},
    i = workMode(s),
    [name, icon, route, hint] = pursuits[i];
  if (live)
    return `<div class="between"><b class="row">${I(icon)} ${esc(name)}</b>${B("nav:" + route, "Открыть", "arrow", "mini ghost")}</div>
    <div class="mission">${esc(s.aim || name)}</div>`;
  return (
    `<div class="modes">` +
    pursuits
      .map(
        ([text, ic], j) =>
          `<button class="mini ${j === i ? "on" : ""}" aria-pressed="${j === i}" data-a="pursue:${j}">${I(ic)}${text}</button>`,
      )
      .join("") +
    `</div>
    <label class="stack tight">Цель сессии<input id="aim" maxlength="160" placeholder="${hint}" value="${esc(s.aim)}"></label>` +
    (prev && (prev.next || prev.interrupted)
      ? `<div class="between catchUp"><small>${prev.interrupted ? "Прервано · " + clock(Math.max(0, prev.goal - prev.elapsed)) + " осталось" : "Дальше"} · ${esc(prev.next || prev.aim || pursuits[workMode(prev)][0])}</small>${B("resumePlan", "Подставить", "arrow", "mini")}</div>`
      : "")
  );
}
function aimAction(k, i) {
  const p = current();
  if (k === "extend") {
    if (!live || live.goal >= 18000)
      return toast("Лимит одной сессии — 5 часов");
    if (!live.paused) tick(Date.now());
    if (!live) return;
    const add = Math.min(300, 18000 - live.goal);
    live.goal += add;
    if (live.paused) live.left += add * 1000;
    else live.end += add * 1000;
    track();
    save(true);
    updateClock();
    return;
  }
  if (live) return;
  p.pursuit ??= {};
  if (k === "resumePlan") {
    const prev = latestSession(p);
    if (!prev) return;
    Object.assign(p.pursuit, {
      mode: workMode(prev),
      aim: prev.next || prev.aim || "",
    });
    if (prev.interrupted)
      p.pursuit.minutes = clamp(
        Math.ceil((prev.goal - prev.elapsed) / 60),
        1,
        300,
      );
  } else p.pursuit.mode = i;
  save();
  render();
}
function aimInput(el) {
  if (el.id === "aim" && !live) {
    (current().pursuit ??= {}).aim = el.value;
    save();
  }
  if (el.id === "sessionMinutes" && !live) {
    (current().pursuit ??= {}).minutes = clamp(num(el.value), 1, 300);
    save();
  }
  if (el.dataset.after) {
    const s = db.sessions.find((x) => x.id === el.dataset.after);
    if (s) {
      s.next = el.value;
      save();
    }
  }
}
function pursuitReport(s) {
  const work = sum(s.parts, (x) => x.work);
  const idle = sum(s.parts, (x) => x.apps.idle);
  const missed = sum(s.parts, (x) => x.apps.gap);
  const extra = sum(s.parts, (x) => x.apps.other);
  const rows = [
    ["Работа", work, "#66e3c3"],
    ["Без ввода", idle, "#e4ad6d"],
    ["Другие окна", extra, "#b19bff"],
    ["Нет данных", missed, "#898496"],
  ];
  return `<div class="stack tight">
  ${s.mode != null ? `<h3>${pursuits[workMode(s)][0]}${s.aim ? " · " + esc(s.aim) : ""}</h3>` : ""}
  <div class="focusBar">${rows.map(([, n, c]) => `<i style="width:${(100 * n) / Math.max(0.001, s.elapsed)}%;background:${c}"></i>`).join("")}</div>
  <div class="wrap">${rows
    .filter(([, n], i) => n || !i)
    .map(([k, n, c]) => `<small style="color:${c}">${k} · ${clock(n)}</small>`)
    .join("")}
  ${s.pausedSeconds ? `<small>Пауза · ${clock(s.pausedSeconds)}</small>` : ""}</div>
  <label class="stack tight">С чего продолжить<input maxlength="160" data-after="${s.id}" value="${esc(s.next)}" placeholder="Следующий шаг для этого ролика"></label></div>`;
}
