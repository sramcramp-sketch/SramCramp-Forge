"use strict";
// A miss is a permanent event. Explanations change only its effect on the streak.
const breakLabels = {
  pending: "Автопропуск",
  self: "По моей вине",
  force: "Форс-мажор",
  other: "Из-за другого человека",
  shield: "Защита серии",
};
const weekOf = (d) => dates(7, plus(d, 6 - ((wday(d) + 6) % 7)));
const inHoliday = (d) => !!db.daily[d]?.holiday;
function nextHoliday() {
  const d =
    Object.keys(db.daily)
      .filter((k) => db.daily[k].holiday === k)
      .sort()
      .pop() || db.start;
  const month = planDate(d);
  month.setDate(1);
  month.setMonth(month.getMonth() + 2);
  return plus(
    day(month),
    Math.min(+season(day(month))[1].slice(-2), +d.slice(-2)) - 1,
  );
}
function closeDays(today = day()) {
  let changed = false;
  for (
    let d = db.start;
    d < today && span(db.start, d) < 36525;
    d = plus(d, 1)
  ) {
    if (!db.daily[d]?.miss && onPlan(d) && !workedOn(d)) {
      ledger(d).miss = { kind: "pending", note: "" };
      changed = true;
    }
  }
  return changed;
}
function weeklyCounts(d) {
  const ds = weekOf(d);
  return {
    rest: ds.filter((k) => k >= db.start && !inHoliday(k) && !onPlan(k)).length,
    other: ds.filter((k) => db.daily[k]?.miss?.kind === "other").length,
  };
}
function canSchedule(days) {
  if (days.length < 5) return false;
  const today = day(),
    starts = new Set([weekOf(today)[0]]);
  for (const [d, a] of Object.entries(db.daily))
    if (d >= today && a.schedule) starts.add(weekOf(d)[0]);
  for (const start of starts) {
    const rests = weekOf(start).filter((d) => {
      if (d < db.start || inHoliday(d)) return false;
      if (d < today || db.daily[d]?.schedule) return !onPlan(d);
      return !days.includes(wday(d));
    });
    if (rests.length > 2) return false;
  }
  return true;
}
function protectedDay(d) {
  return ["other", "force", "shield"].includes(db.daily[d]?.miss?.kind);
}
function rhythm(to = day()) {
  let best = 0,
    chain = 0,
    miss = 0,
    worked = 0,
    rest = 0,
    shield = 0,
    protectedCount = 0;
  for (let d = db.start; d <= to && span(db.start, d) < 36525; d = plus(d, 1)) {
    if (missedOn(d)) {
      miss++;
      if (protectedDay(d)) {
        protectedCount++;
        if (db.daily[d].miss.kind === "shield") shield = 0;
      } else chain = shield = 0;
    } else if (inHoliday(d)) rest++;
    else if (workedOn(d)) {
      worked++;
      best = Math.max(best, ++chain);
      if (chain % 30 === 0) shield = 1;
    } else if (d < day() && !onPlan(d)) rest++;
  }
  return { best, chain, miss, worked, rest, shield, protectedCount };
}
function dayKind(d, status) {
  return db.daily[d]?.miss?.kind || (inHoliday(d) ? "holiday" : status);
}
const rhythmPaths = {
  pending: "M12 3 2 20h20L12 3Zm0 6v5m0 3v.2",
  self: "M5 5l14 14M5 19 19 5",
  other: "M9 8H7a4 4 0 0 0 0 8h2m6-8h2a4 4 0 0 1 0 8h-2M7 12h10",
  force: "M14 2 4 14h7l-1 8 10-12h-7Z",
  shield: "M12 2 4 5v7q0 6 8 10 8-4 8-10V5ZM8 12l3 3 5-6",
  holiday: "M2 17h20M6 17a6 6 0 0 1 12 0M12 3v4M3 8l3 2M21 8l-3 2M5 21h14",
  done: "M3 13l6 6L21 5",
  rest: "M13 3A9 9 0 1 0 21 14 8 8 0 0 1 13 3Z",
  today: "M12 3v9l5 3M7 4a9 9 0 1 0 10 0",
};
function rhythmIcon(k) {
  return rhythmPaths[k]
    ? `<svg class="rhIcon rh-${k}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="${rhythmPaths[k]}"/></svg>`
    : "";
}
function rhythmPanel(d) {
  const a = db.daily[d] || {},
    { rest, other } = weeklyCounts(d),
    { chain, shield } = cadence(),
    next = nextHoliday();
  const flag = a.miss,
    saved = protectedDay(d);
  let body = "";
  if (flag) {
    body = `<strong>${saved ? "Серия защищена" : "Серия прервана"}</strong>
    ${flag.note ? `<p>${esc(flag.note)}</p>` : ""}
    ${B("planReason", flag.kind === "pending" ? "Указать причину" : "Комментарий", "pen", "mini")}`;
  } else if (a.holiday)
    body = `<b>Отдых до ${dateLabel(plus(a.holiday, 6))} включительно</b>`;
  else if (d >= day()) {
    body =
      B(
        "planEdit",
        onPlan(d) ? "Отметить день" : "Изменить выходной",
        "cal",
        "mini",
      ) +
      (d === day() && d >= next
        ? B("planHoliday", "Взять 7 дней", "pause", "mini")
        : "");
  }
  return `<div class="rhPanel"><div class="between"><b>${I("fire")} Серия · ${chain}</b>${B("planRules", shield ? "Защита ×1" : "До защиты · " + (30 - (chain % 30)), "", "mini ghost")}</div>
  <div class="rhMeter" title="Одна защита каждые 30 дней работы"><i style="width:${shield ? 100 : (chain % 30) / 0.3}%"></i></div>
  <div class="between"><small>Выходные · ${rest}/2</small><small>Из-за других · ${other}/2</small></div>
  <div class="wrap">${body}</div></div>`;
}
function rhythmAction(k, d) {
  if (closeDays()) save(true);
  const a = db.daily[d] || {},
    miss = a.miss;
  const next = nextHoliday(),
    { other } = weeklyCounts(d);
  if (k === "planRules")
    return modal(
      "Серия и отдых",
      `<p>После местной полуночи пустой рабочий день прерывает серию. Пропуск навсегда остаётся в журнале. Выбери его в календаре, чтобы объяснить причину.</p>
    <p>Понедельник — воскресенье · до двух выходных и отдельно до двух пропусков из-за других людей. Форс-мажор сохраняет серию. Личная вина обнуляет серию и защиту.</p>
    <p>Каждые 30 зачтённых дней дают защиту одного случайного пропуска. Запас — один день. Защищённые дни сохраняют счётчик без прибавки.</p>
    <p>Каникулы на семь дней доступны ${next <= day() ? "сегодня" : "с " + next}. Повторно — через два календарных месяца после старта. Включай их в карточке сегодняшнего дня.</p>`,
    );
  if (k === "planHoliday" || k === "planHolidayOK") {
    if (d !== day() || d < next) return toast("Каникулы доступны с " + next);
    if (k === "planHoliday")
      return modal(
        "Неделя отдыха",
        `<p>${dateLabel(d)} — ${dateLabel(plus(d, 6))}. На эти семь дней серия замрёт. Задачи и записи останутся. После начала отменить каникулы нельзя.</p>${B("planHolidayOK", "Начать сегодня", "check", "primary")}`,
      );
    for (let i = 0; i < 7; i++) ledger(plus(d, i)).holiday = d;
  } else if (k === "planReason") {
    if (!miss) return;
    const pending = miss.kind === "pending",
      protect = rhythm(plus(d, -1)).shield;
    return modal(
      dateLabel(d) + " · " + breakLabels[miss.kind],
      `
    ${
      pending
        ? `<label>Причина<select id="rhReason"><option value="">Выбери причину</option>
    <option value="self">Моя вина · сброс серии</option><option value="force">Форс-мажор · сохранить</option>
    <option value="other" ${other >= 2 ? "disabled" : ""}>Из-за человека · осталось ${2 - other}</option>
    ${protect ? '<option value="shield">Случайность · потратить защиту</option>' : ""}</select></label>
    <small>Причину можно указать один раз. Комментарий можно менять. Пропуск останется в календаре.</small>`
        : ""
    }
    <label>Что произошло<textarea rows="3" id="rhNote" maxlength="800" placeholder="Кто или что помешало работе">${esc(miss.note)}</textarea></label>
    ${B("planExplain", "Сохранить", "check", "primary")}`,
    );
  } else if (k === "planExplain") {
    if (!miss || !$("#rhNote")) return;
    if (miss.kind === "pending") {
      const reason = $("#rhReason")?.value;
      if (!["self", "other", "force", "shield"].includes(reason))
        return toast("Нужна причина");
      if (reason === "other" && other >= 2)
        return toast("Лимит недели исчерпан");
      if (reason === "shield" && !rhythm(plus(d, -1)).shield)
        return toast("Защита недоступна");
      miss.kind = reason;
    }
    miss.note = $("#rhNote").value.trim();
  } else return;
  closePop();
  save(true);
  award();
  render();
}
