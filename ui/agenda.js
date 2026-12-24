"use strict";
let agendaMode = "work",
  agendaFilter = "all",
  dragJob = null;
const planTemplate = [
  ["Определить цель ролика и финальный кадр", 0],
  ["Написать первые 15 секунд", 0],
  ["Собрать сценарий и список сцен", 0],
  ["Проверить запись, микрофон и мир", 1],
  ["Записать начало и основную игру", 1],
  ["Доснять пропущенные фрагменты", 1],
  ["Разметить удачные моменты", 1],
  ["Записать реплики и выбрать дубли", 2],
  ["Собрать черновой монтаж", 3],
  ["Добавить главы, GIF и приближения", 3],
  ["Свести голос, музыку и эффекты", 3],
  ["Подготовить обложку и заголовок", 4],
  ["Проверить экспорт и описание", 4],
  ["Опубликовать видео", 5],
];
const agendaColors = [
  "#91b4ff",
  "#62daba",
  "#c397fa",
  "#fe9c79",
  "#e78faf",
  "#ffcf69",
];
const agendaLabels = [
  "Сценарий",
  "Запись",
  "Голос",
  "Монтаж",
  "Обложка",
  "Выпуск",
];
const jobInk = (t) => agendaColors[t?.kind] || "#a2b3c9";
function agendaCard(d, a) {
  const tasks = a.tasks || [],
    minutes = Math.floor(num(a.work) / 60);
  return `<div class="agendaProgress"><div style="--pct:${Math.min(minutes * 9, 360)}deg"><b>${minutes}</b></div><div class="grow"><b>${minutes >= 40 ? "Цель выполнена" : "Фокус · 40 мин"}</b><small>${minutes >= 40 ? "+25 XP" : d > day() ? "План на день" : d === day() ? "Осталось " + (40 - minutes) + " мин" : "За этот день"} · ${tasks.filter((t) => t.done).length}/${tasks.length} задач</small></div>${d === day() ? Q("planFocus", "play", "Начать сессию") : Q("ag_stats", "graph", "Отчёт за этот день")}</div>`;
}
function agendaChips(d, info, compact = false) {
  const currentJob = info.jobs.find((t) => !t.done) || info.jobs[0];
  const labels = info.published.length
    ? "Выпуск"
    : info.due.length
      ? "Дедлайн"
      : currentJob?.name || info.a.note || "";
  const tone = info.published.length
    ? "#57e4bb"
    : info.due.length
      ? "#ffb060"
      : jobInk(currentJob);
  const count = info.jobs.length;
  const badges =
    info.wins.length + Object.values(db.unlocked).filter((v) => v === d).length;
  if (agendaMode === "pc") {
    const entries = info.apps,
      secs = info.total;
    return `<div class="agPc"><div>${entries
      .slice(0, 3)
      .map(([k]) => appSymbol(k))
      .join("")}</div><b>${secs ? dur(secs) : ""}</b></div>`;
  }
  return `${labels ? `<span class="agName" style="--tone:${tone}">${esc(labels)}</span>` : ""}<div class="agMarks">${info.apps
    .slice(0, compact ? 1 : 2)
    .map(([k]) => appSymbol(k))
    .join(
      "",
    )}${info.game && !info.apps.slice(0, compact ? 1 : 2).some(([id]) => id === info.game) ? appSymbol(info.game) : ""}${info.total ? `<small>${dur(info.total)}</small>` : count ? `<small>${info.jobs.filter((t) => t.done).length} / ${count}</small>` : ""}</div>`;
}
function agendaRibbon() {
  return `<div class="agRibbon"><div class="seg">${[
    ["work", "План"],
    ["pc", "Время на ПК"],
  ]
    .map(([key, title]) =>
      B(
        "ag_lens:" + key,
        title,
        "",
        "mini " + (agendaMode === key ? "active" : ""),
      ),
    )
    .join("")}</div>
 <select aria-label="Подсветить дни" id="agFilter">${[
   ["all", "Все дни"],
   ["miss", "Пропуски"],
   ["safe", "Защита"],
   ["holiday", "Каникулы"],
   ["rest", "Выходные"],
   ["jobs", "Открытые задачи"],
   ["games", "Игры Steam"],
   ["wins", "Достижения"],
   ["notes", "С заметками"],
   ["due", "Выпуски"],
 ]
   .map(
     ([key, title]) =>
       `<option value="${key}" ${key === agendaFilter ? "selected" : ""}>${title}</option>`,
   )
   .join("")}</select>
 ${B("ag_build", "План на 14 дней", "bolt", "mini planWizard")}${Q("ag_jump", "cal", "К дате")}</div>`;
}
function agendaClass(a) {
  return {
    all: true,
    miss: a.miss,
    safe: a.status === "safe",
    holiday: a.status === "holiday",
    rest: a.status === "rest",
    jobs: a.jobs.some((t) => !t.done),
    games: !!a.game,
    wins: a.wins.length || a.awards,
    notes: !!a.a.note,
    due: a.published.length + a.due.length,
  }[agendaFilter]
    ? "hit"
    : "dim";
}
function agendaHandle(k, x) {
  const d = planDay,
    i = +x,
    tasks = db.daily[d]?.tasks || [];
  switch (k) {
    case "ag_lens":
      agendaMode = x;
      return render();
    case "ag_stats":
      pcAnchor = d;
      pcRange = 0;
      return nav("activity");
    case "ag_jump":
      return modal(
        "Перейти к дате",
        field(
          "Дата",
          "agDate",
          d,
          'type="date" min="1900-01-01" max="2199-12-31"',
        ) + B("ag_go", "Открыть", "cal", "primary"),
      );
    case "ag_go":
      if (!$("#agDate").value || !$("#agDate").checkValidity())
        return toast("Проверь дату");
      return planAction("planOpen", $("#agDate").value);
    case "ag_build": {
      const p = current();
      return modal(
        "Распланировать выпуск",
        `<h3>${esc(p.title)}</h3>${field("Начать с даты", "agStart", p.start, 'type="date" min="1900-01-01" max="2199-12-31"')}
 <div class="agStages">${planTemplate.map(([text, c], j) => `<div><span style="color:${agendaColors[c]}">${pad(j + 1)}</span> ${text}</div>`).join("")}</div>
 <small>Задачи добавятся к существующим. Дата старта ролика и условия награды сохранятся. Повторный запуск пропустит уже добавленные этапы этого ролика.</small>
 ${B("ag_fill", "Добавить в календарь", "plus", "primary")}`,
      );
    }
    case "ag_fill": {
      const anchor = $("#agStart").value;
      if (!anchor || !$("#agStart").checkValidity())
        return toast("Проверь дату");
      const id = current().id;
      const seen = new Set(
        Object.values(db.daily).flatMap((v) =>
          (v.tasks || []).filter((t) => t.project === id).map((t) => t.step),
        ),
      );
      let count = 0;
      planTemplate.forEach(([name, kind], step) => {
        if (seen.has(step)) return;
        (ledger(plus(anchor, step)).tasks ??= []).push({
          name,
          kind,
          step,
          project: id,
          done: false,
        });
        count++;
      });
      closePop();
      save(true);
      planDay = anchor;
      planMode = "month";
      planQuery = "";
      agendaMode = "work";
      agendaFilter = "all";
      render();
      return toast(
        count ? "Задач добавлено · " + count : "Этапы этого ролика уже в плане",
      );
    }
    case "ag_change": {
      const t = tasks[i];
      if (!t) return;
      return modal(
        "Параметры задачи",
        `${field("Задача", "agTask", t.name, 'maxlength="160"')}${field("Дата", "agTaskDate", d, 'type="date" min="1900-01-01" max="2199-12-31"')}<label>Этап<select id="agType"><option value="-1">Без метки</option>${agendaLabels.map((s, j) => `<option value="${j}" ${j === t.kind ? "selected" : ""}>${s}</option>`).join("")}</select></label>
 ${B("ag_commit:" + i, "Сохранить", "check", "primary")}`,
      );
    }
    case "ag_commit": {
      const t = tasks[i],
        target = $("#agTaskDate").value,
        n = $("#agTask").value.trim();
      if (!target || !$("#agTaskDate").checkValidity() || !n)
        return toast("Нужны дата и название");
      if (target > day() && t.done)
        return toast("Сначала сними отметку выполнения");
      t.name = n;
      t.kind = +$("#agType").value;
      if (target !== d) {
        (ledger(target).tasks ??= []).push(tasks.splice(i, 1)[0]);
        planDay = target;
      }
      closePop();
      save(true);
      return render();
    }
  }
}
document.addEventListener("change", (e) => {
  if (e.target.id === "agFilter") {
    agendaFilter = e.target.value;
    html("#planGrid", planGrid());
  }
});
document.addEventListener("dragstart", (e) => {
  const item = e.target.closest("[data-job]");
  if (!item || page !== "calendar") return;
  dragJob = { d: planDay, i: +item.dataset.job };
  e.dataTransfer.effectAllowed = "move";
  e.dataTransfer.setData("text/plain", db.daily[planDay].tasks[dragJob.i].name);
  document.body.classList.add("agDragging");
});
function releaseJob() {
  dragJob = null;
  document.body.classList.remove("agDragging");
  for (const el of $$(".agOver")) el.classList.remove("agOver");
}
document.addEventListener("dragend", releaseJob);
document.addEventListener("dragover", (e) => {
  if (!dragJob) return;
  let b = e.target.closest(".dayCell");
  if (!b) return;
  e.preventDefault();
  e.dataTransfer.dropEffect = "move";
  for (const el of $$(".agOver")) if (el !== b) el.classList.remove("agOver");
  b.classList.add("agOver");
});
document.addEventListener("drop", (e) => {
  if (!dragJob) return;
  const b = e.target.closest(".dayCell"),
    { d, i } = dragJob;
  releaseJob();
  if (!b) return;
  e.preventDefault();
  const target = b.dataset.a.split(":")[1];
  if (d === target) return;
  const tasks = db.daily[d]?.tasks;
  if (!tasks?.[i]) return;
  if (tasks[i].done) return toast("Переносить можно открытые задачи");
  (ledger(target).tasks ??= []).push(tasks.splice(i, 1)[0]);
  save(true);
  planDay = target;
  render();
  toast("Перенесено на " + dateLabel(target));
});
