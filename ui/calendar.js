"use strict";
let planDay = day(),
  planMode = "month",
  immersive = false,
  planQuery = "",
  lastDay = day();
const planDate = (d) => new Date(d + "T12:00:00");
const localDate = (d, style) => planDate(d).toLocaleDateString("ru", style);
function season(d = planDay) {
  const start = d.slice(0, 7) + "-01",
    m = planDate(start),
    end = plus(day(new Date(m.getFullYear(), m.getMonth() + 1, 1, 12)), -1);
  return [start, end];
}
function planIndex() {
  let byDay = {};
  for (let award of Object.values(pc.history.Badges))
    if (award.Day) (byDay[award.Day] ??= []).push(award);
  return byDay;
}
function planInfo(d, byDay) {
  let a = db.daily[d] || {},
    apps = Object.entries(pc.history.Days[d] || {}).sort((a, b) => b[1] - a[1]),
    wins = byDay[d] || [],
    worked = workedOn(d);
  let published = db.projects.filter((p) => p.published === d),
    due = db.projects.filter(
      (p) =>
        !p.published &&
        !p.archiveOnly &&
        (p.deadline || plus(p.start, 13)) === d,
    );
  let status = worked
    ? "done"
    : missedOn(d)
      ? "missed"
      : d < db.start
        ? "before"
        : !onPlan(d)
          ? "rest"
          : d === day()
            ? "today"
            : "scheduled";
  let label = {
    done: "Сделано",
    missed: "Пропуск",
    before: "До начала учёта",
    rest: "Выходной",
    today: "Сегодня",
    scheduled: "По плану",
  }[status];
  if (a.holiday) {
    status = "holiday";
    label = "Каникулы";
  }
  if (a.miss) {
    status = protectedDay(d) ? "safe" : "missed";
    label = breakLabels[a.miss.kind];
  }
  let jobs = a.tasks || [];
  let game =
    apps.find((x) => pc.history.Apps[x[0]]?.Steam)?.[0] || wins[0]?.Game;
  let total = sum(apps, (x) => x[1]) / 1000;
  let caption = published.length
    ? "Выпуск"
    : due.length
      ? "Дедлайн"
      : jobs.find((t) => !t.done)?.name || a.note || jobs[0]?.name || "";
  return {
    a,
    apps,
    wins,
    worked,
    published,
    due,
    status,
    label,
    jobs,
    game,
    total,
    caption,
    miss: !!a.miss,
  };
}
function planCell(d, byDay, week = false) {
  const info = planInfo(d, byDay);
  let {
    a,
    apps,
    wins,
    published,
    due,
    status,
    label,
    jobs,
    game,
    total,
    caption,
  } = info;

  const stars = Object.values(db.unlocked).filter((s) => s === d).length;
  return `<button data-a="planPick:${d}" style="--intensity:${Math.min(42, Math.round((agendaMode === "pc" ? total / 28800 : num(a.work) / 5400) * 42))}%" class="dayCell ${agendaClass({ ...info, awards: stars })} ${agendaMode} ${status} ${d === day() ? "now" : ""} ${d.slice(0, 7) !== planDay.slice(0, 7) && !week ? "outside" : ""}" aria-pressed="${d === planDay}" title="${esc([d, label, caption, clock(total, true)].filter(Boolean).join(" · "))}">
 <div class="dayTop"><strong>${+d.slice(-2)}</strong><span>${stars + wins.length ? I("cup") + (stars + wins.length) : ""}${rhythmIcon(dayKind(d, status))}</span></div>
 ${agendaChips(d, info, week)}
 ${
   week
     ? `<div class="weekBody"><small>${label}</small><b>${dur(num(a.work))}</b>${jobs
         .slice(0, 5)
         .map((t) => `<p>${t.done ? "✓" : "○"} ${esc(t.name)}</p>`)
         .join("")}</div>`
     : ""
 }
 <i style="width:${clamp((100 * num(a.work)) / 2400, 0, 100)}%"></i></button>`;
}
function planYear(y, idx) {
  return `<div class="yearGrid">${Array.from({ length: 12 }, (_, i) => {
    const start = y + "-" + pad(i + 1) + "-01",
      end = season(start)[1];
    return `<div class="yearMonth"><button class="plain" data-a="planJump:${start}">${localDate(start, { month: "long" })}</button><div class="yearDots">${"<i></i>".repeat((wday(start) + 6) % 7)}${dates(
      +end.slice(-2),
      end,
    )
      .map((d) => {
        let a = planInfo(d, idx);
        return `<button title="${d} · ${a.label}" class="${a.status} ${d === planDay ? "selected" : ""} ${a.published.length ? "premiere" : ""}" data-a="planPick:${d}">${+d.slice(-2)}</button>`;
      })
      .join("")}</div></div>`;
  }).join("")}</div>`;
}
function planGrid() {
  const idx = planIndex(),
    [month, end] = season(),
    week = planMode === "week",
    first = week
      ? periodDates(planDay, 1)[0]
      : plus(month, -((wday(month) + 6) % 7));
  let n = week ? 7 : Math.ceil((span(first, end) + 1) / 7) * 7;
  if (planQuery.trim()) {
    let q = planQuery.trim().toLowerCase(),
      keys = new Set([
        ...Object.keys(db.daily),
        ...Object.keys(pc.history.Days),
        ...Object.keys(idx),
        ...db.projects
          .flatMap((p) => [p.published, p.deadline || plus(p.start, 13)])
          .filter(Boolean),
      ]);
    return `<div class="planMatches">${
      Array.from(keys)
        .sort()
        .reverse()
        .map((d) => {
          const z = planInfo(d, idx),
            parts = [
              d,
              z.label,
              z.a.note,
              z.a.miss?.note,
              ...z.jobs.map((x) => x.name),
              ...z.apps.map(([id]) => pc.history.Apps[id]?.Name),
              ...z.wins.map((b) => b.Name),
              ...z.published.concat(z.due).map((p) => p.title),
            ];
          let hit = parts.find((s) => s?.toLowerCase().includes(q));
          return hit
            ? B(
                "planPick:" + d,
                "<b>" + d + "</b> " + esc(hit.slice(0, 100)),
                "cal",
                "ghost",
              )
            : "";
        })
        .join("") || empty("Совпадений нет")
    }</div>`;
  }
  if (planMode === "year") return planYear(planDay.slice(0, 4), idx);
  return `<div class="planDays ${week ? "week" : ""}" style="--weeks:${n / 7}">${["ПН", "ВТ", "СР", "ЧТ", "ПТ", "СБ", "ВС"].map((t) => `<label>${t}</label>`).join("")}${Array.from({ length: n }, (_, i) => planCell(plus(first, i), idx, week)).join("")}</div>`;
}
function hourBars(d) {
  let hours = pc.history.Hours?.[d] || [];
  if (!hours.length) return "";
  return `<div class="hourPlot">${hours.map((n, i) => `<i title="${pad(i)}:00 · ${clock(n / 1000, true)}" style="--h:${Math.max(4, n / 36000)}%"></i>`).join("")}</div><div class="between"><small>00</small><small>06</small><small>12</small><small>18</small><small>24</small></div>`;
}
function planDetails() {
  let d = planDay,
    { a, label, status, due, published, jobs, total } = planInfo(
      d,
      planIndex(),
    );
  let earned = Object.entries(db.unlocked).filter(([i, dt]) => dt === d);
  return `<div class="between"><h2>${localDate(d, { day: "numeric", month: "long" })}</h2><span class="dayLabel ${status}">${rhythmIcon(dayKind(d, status))} ${label}</span></div>
 ${rhythmPanel(d)}${agendaCard(d, a)}<div class="dayFacts"><div>${lab("Студия")}<b>${dur(num(a.work))}</b></div><div>${lab("На ПК")}<b>${dur(total)}</b></div><div>${lab("За день")}<b>+${dayXP(d) + sum(earned, ([i]) => rankFor(i)[1])} XP</b></div></div>
 ${published
   .concat(due)
   .map(
     (p) =>
       `<div class="dueRow">${I("flag")}<b>${p.published ? "Выпуск" : "Срок"} · ${esc(p.title)}</b></div>`,
   )
   .join("")}
 <div class="between"><h3>Задачи</h3><small>${jobs.filter((t) => t.done).length} / ${jobs.length}</small></div>
 <div class="taskList">${jobs.map((t, i) => `<div class="planTask" data-job="${i}" draggable="${!t.done}" style="--job:${jobInk(t)}" title="${t.done ? "Готово" : "Перетащи на другую дату"}">${B("planCheck:" + i, esc(t.name), t.done ? "check" : "box", "ghost grow " + (t.done ? "finished" : ""))}${Q("ag_change:" + i, "pen", "Название, метка и дата")}${Q("planMove:" + i, "next", "На завтра")}${Q("planDelete:" + i, "trash", "Удалить")}</div>`).join("")}
 <div class="row"><input id="planEntry" placeholder="Добавить задачу" value="${esc(a.draft || "")}" maxlength="160" aria-label="Задача">${Q("planAdd", "plus", "Добавить задачу")}</div></div>
 <label>Заметка дня<textarea id="planNote" rows="3" maxlength="4000" placeholder="Идеи, моменты для монтажа…">${esc(a.note || "")}</textarea></label>
 <div class="between"><small id="planAutosave">Сохраняется автоматически</small></div>
 ${earned.map(([i]) => B("trophy:" + i, esc(trophies[i][0]) + " · +" + rankFor(i)[1] + " XP", "cup", "mini gold")).join("")}
 <div id="dayLog">${hourBars(d)}${pcDay(d)}</div>${B("day:" + d, "Вся статистика дня", "graph", "mini")}`;
}
function planTitle() {
  let d = planDay;
  if (planMode === "year") return d.slice(0, 4);
  if (planMode === "week") return periodDates(d, 1).map(dateLabel).join(" — ");
  return localDate(d, { month: "long", year: "numeric" });
}
function calendarPage() {
  let [from, to] = periodDates(
      planDay,
      planMode === "week" ? 1 : planMode === "year" ? 4 : 2,
    ),
    ds = dates(span(from, to) + 1, to),
    miss = ds.filter(missedOn).length,
    done = ds.filter(workedOn).length;
  return `<section class="planShell"><div class="planHeader"><div class="row">${Q("planShift:-1", "prev", "Назад")}<h2>${planTitle()}</h2>${Q("planShift:1", "next", "Вперёд")}</div><div class="wrap">${B("planToday", "Сегодня", "", "mini ghost")}<div class="seg">${[
    ["week", "Неделя"],
    ["month", "Месяц"],
    ["year", "Год"],
  ]
    .map(([key, title]) =>
      B(
        "planMode:" + key,
        title,
        "",
        "mini " + (key === planMode ? "active" : ""),
      ),
    )
    .join(
      "",
    )}</div>${B("planFull", immersive ? "Выйти" : "На весь экран", "expand", "mini")} </div></div>
 <div class="planBody"><div class="planMain"><div class="planMetrics"><div class="row"><span>${I("check")} <b>${done}</b> с работой</span><span>${I("x")} <b>${miss}</b> пропусков</span><span>${I("fire")} <b>${cadence().chain}</b> серия</span></div><input id="planSearch" type="search" value="${esc(planQuery)}" placeholder="Заметки, игры, задачи…" aria-label="Поиск по календарю"></div>
 ${agendaRibbon()}<div id="planGrid">${planGrid()}</div><div class="between planFoot"><div class="wrap"><span><i class="token done"></i>Работа</span><span><i class="token missed"></i>Пропуск</span><span>${rhythmIcon("shield")}Защита</span><span>${rhythmIcon("holiday")}Каникулы</span><span><i class="token rest"></i>Выходной</span></div>${B("planDeadline", "Срок выпуска", "flag", "mini ghost")}</div></div>
 <div class="dayPanel stack" id="dayPanel">${planDetails()}</div></div></section>`;
}
function setImmersive(want) {
  immersive = want;
  document.body.classList.toggle("immersive", want);
  if (window.forgeExpand) window.forgeExpand(want);
  else if (want) document.documentElement.requestFullscreen?.().catch(() => {});
  else if (document.fullscreenElement)
    document.exitFullscreen?.().catch(() => {});
}
function planAction(k, x) {
  let d = planDay,
    i = +x;
  if (
    [
      "planRules",
      "planReason",
      "planExplain",
      "planHoliday",
      "planHolidayOK",
    ].includes(k)
  )
    return rhythmAction(k, d);
  if (k === "planXP") return xpBreakdown();
  if (k === "planFocus") {
    if (live) return nav("session");
    let remain = 2400 - num(db.daily[day()]?.work);
    return startSession(remain > 0 ? Math.ceil(remain / 60) : 40);
  }
  if (k === "planTier") {
    trophyFilter = x;
    return render();
  }
  if (k === "planSprint") return showSprint();
  if (k === "planRelease") {
    closePop();
    return nav("release");
  }
  if (k === "planJump" || k === "planOpen") {
    if ($("#pop").open) closePop();
    planDay = x || day();
    planQuery = "";
    planMode = "month";
    return nav("calendar");
  }
  let a = () => ledger(d);
  switch (k) {
    case "planMode":
      planMode = x;
      planQuery = "";
      break;
    case "planFull":
      setImmersive(!immersive);
      break;
    case "planToday":
      planDay = day();
      planQuery = "";
      break;
    case "planShift": {
      let dt = planDate(d),
        n = dt.getDate();
      dt.setDate(1);
      if (planMode === "week") planDay = plus(d, i * 7);
      else {
        dt.setMonth(dt.getMonth() + i * (planMode === "year" ? 12 : 1));
        planDay = plus(day(dt), Math.min(n, +season(day(dt))[1].slice(-2)) - 1);
      }
      planQuery = "";
      break;
    }
    case "planPick":
      planDay = x;
      if (planMode === "year" || planQuery) {
        planMode = "month";
        planQuery = "";
      }
      break;
    case "planAdd": {
      let t = $("#planEntry").value.trim();
      if (!t) return;
      (a().tasks ??= []).push({ name: t, done: false });
      delete a().draft;
      save(true);
      break;
    }
    case "planCheck":
      if (d > day()) return toast("Будущую задачу можно перенести на сегодня");
      a().tasks[i].done = !a().tasks[i].done;
      save(true);
      award();
      break;
    case "planMove":
      if (a().tasks[i].done) return toast("Сначала сними отметку выполнения");
      (ledger(plus(d, 1)).tasks ??= []).push(a().tasks.splice(i, 1)[0]);
      toast("Перенесено на " + dateLabel(plus(d, 1)));
      save(true);
      break;
    case "planDelete":
      a().tasks.splice(i, 1);
      save(true);
      break;
    case "planEdit":
      if (d < day() || inHoliday(d)) return toast("День закрыт");
      return modal(
        "Отметка дня",
        `<p>Автоматический пропуск появится после полуночи, если на рабочий день не было ни одной зачтённой активности. Игры и открытые приложения в серию не входят.</p><div class="wrap">${B("planMark:auto", "По расписанию", "cal")}${B("planMark:rest", "Выходной", "pause")}${B("planMark:work", "Рабочий", "timer")}${d <= day() ? B("planMark:done", "Работал вне Forge", "check", "primary") : ""}</div><small>Ручная отметка не добавляет минуты. Автоматически записанные данные останутся.</small>`,
      );
    case "planSwap":
      if (
        d < day() ||
        x < day() ||
        !weekOf(d).includes(x) ||
        !onPlan(d) ||
        onPlan(x) ||
        inHoliday(x) ||
        db.daily[d]?.miss ||
        db.daily[x]?.miss
      )
        return;
      ledger(x).schedule = "work";
      a().schedule = "rest";
      closePop();
      save(true);
      break;
    case "planMark":
      if (
        d < day() ||
        inHoliday(d) ||
        db.daily[d]?.miss ||
        (x === "done" && d !== day())
      )
        return toast("Дата недоступна");
      if (
        !scheduledDay(d, ["rest", "work"].includes(x) ? x : "") &&
        onPlan(d) &&
        weeklyCounts(d).rest >= 2
      ) {
        const moves = weekOf(d).filter(
          (t) =>
            t >= day() && !onPlan(t) && !inHoliday(t) && !db.daily[t]?.miss,
        );
        if ($("#pop").open && moves.length && x === "rest")
          return modal(
            "Перенести выходной",
            "<p>На этой неделе уже два выходных. Какой из них сделать рабочим, чтобы отдохнуть " +
              dateLabel(d) +
              '?</p><div class="wrap">' +
              moves
                .map((t) => B("planSwap:" + t, dateLabel(t), "cal"))
                .join("") +
              "</div>",
          );
        closePop();
        return toast("Уже два выходных. Сначала назначь один из них рабочим.");
      }
      a().marked = x === "done";
      a().schedule = x === "rest" || x === "work" ? x : "";
      closePop();
      save(true);
      award();
      break;
    case "planDeadline":
      return modal(
        "Срок выпуска",
        `<h3>${esc(current().title)}</h3>${field("Отметить дату", "planDue", planDay, 'type="date"')}<small>Срок плана можно менять. Для награды «Точно в срок» действует исходный период в 14 дней.</small>${B("planSetDue", "Сохранить", "check", "primary")}`,
      );
    case "planSetDue":
      if (!$("#planDue").value) return;
      current().deadline = planDay = $("#planDue").value;
      closePop();
      save(true);
      break;
  }
  render();
  if (k === "planAdd") $("#planEntry").focus();
  if (k === "planPick" && innerWidth < 900)
    $("#dayPanel").scrollIntoView({ block: "start" });
}
document.addEventListener("input", (e) => {
  if (e.target.id === "planNote") {
    ledger(planDay).note = e.target.value;
    save();
    fill("#planAutosave", "Изменения внесены");
    html("#planGrid", planGrid());
  }
  if (e.target.id === "planEntry") {
    ledger(planDay).draft = e.target.value;
    save();
  }
  if (e.target.id === "planSearch") {
    planQuery = e.target.value;
    html("#planGrid", planGrid());
  }
});
document.addEventListener("keydown", (e) => {
  if (page !== "calendar" || $("#pop").open) return;
  if (e.key === "Escape" && immersive) {
    setImmersive(false);
    render();
    return;
  }
  if (e.target.id === "planEntry" && e.key === "Enter")
    return planAction("planAdd");
  if (e.target.closest("input,textarea,select")) return;
  let n = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
  if (n) {
    e.preventDefault();
    planAction("planPick", plus(planDay, n));
    $(`[data-a="planPick:${planDay}"]`)?.focus();
  }
  if (e.code === "KeyF") {
    e.preventDefault();
    planAction("planFull");
  }
});
document.addEventListener("fullscreenchange", () => {
  if (!document.fullscreenElement && immersive && !window.forgeExpand) {
    setImmersive(false);
    render();
  }
});
setInterval(() => {
  if (!db) return;
  if (lastDay !== day()) {
    if (closeDays()) save(true);
    if (planDay === lastDay) planDay = day();
    lastDay = day();
    calendarMonth = lastDay.slice(0, 7) + "-01";
    if (
      ["home", "stats", "calendar"].includes(page) &&
      !$("#pop").open &&
      !document.activeElement?.closest("input,textarea")
    )
      render();
  }
  if (!document.hidden && !cutting) {
    award();
    if ($(".xpBadge")) $(".xpBadge").outerHTML = xpBadge();
  }
}, 15000);
