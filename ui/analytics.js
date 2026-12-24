"use strict";
const usedToday = (x) =>
  x &&
  (x.work >= 60 || x.edits > 0 || x.voice > 0 || x.marks > 0 || x.practice > 0);
const wday = (d) => new Date(d + "T12:00:00").getDay();
function onPlan(d) {
  if (inHoliday(d)) return false;
  return scheduledDay(d);
}
function scheduledDay(d, q = db.daily[d]?.schedule) {
  if (q === "rest" || q === "work") return q === "work";
  let days =
    db.schedules
      ?.slice()
      .reverse()
      .find((x) => x.from <= d)?.days || db.days;
  return days.includes(wday(d));
}
function dailyView(d) {
  let a = db.daily[d] || {},
    q = db.sessions.filter(
      (s) => day(s.start) <= d && day(s.stopped || s.last) >= d,
    );
  let dt = dates(1, d)[0],
    from = +new Date(dt + "T00:00:00"),
    to = +new Date(plus(dt, 1) + "T00:00:00");
  let apps = {},
    ids = new Set();
  for (let s of q)
    for (let y of s.timeline) {
      let n = Math.max(0, Math.min(to, y.to) - Math.max(from, y.from)) / 1000;
      if (!n) continue;
      ids.add(y.id);
      apps[y.kind] = num(apps[y.kind]) + n;
    }
  let title =
    d < db.start
      ? "До начала учёта"
      : db.daily[d]?.miss
        ? breakLabels[db.daily[d].miss.kind]
        : inHoliday(d)
          ? "Каникулы"
          : workedOn(d)
            ? "Рабочий день"
            : onPlan(d)
              ? d < day()
                ? "Пропущен"
                : d === day()
                  ? "Сегодня"
                  : "Запланировано"
              : "Выходной";
  modal(
    dateLabel(d) + " " + d.slice(0, 4) + " · " + title,
    '<div class="duo">' +
      card("timer", "В работе", clock(a.work), "Без простоя", C[2]) +
      card("pen", "Баланс слов", fmt(a.words), "В сценариях", C[4]) +
      '</div><div class="wrap">' +
      pill(fmt(a.marks) + " меток") +
      pill(clock(a.voice) + " дублей") +
      pill(fmt(a.practice) + " повторов") +
      "</div>" +
      (q.length
        ? "<h3>В этот день</h3>" +
          usage([{ apps }]) +
          projects()
            .filter((x) => ids.has(x.id))
            .map((x) => B("overview:" + x.id, esc(x.title), "folder", "mini"))
            .join("")
        : "") +
      pcDay(d) +
      '<label>Заметка дня<textarea id="dayNote" maxlength="4000" rows="3" placeholder="Что получилось?">' +
      esc(a.note || "") +
      "</textarea></label>" +
      B("planJump:" + d, "В календарь", "cal") +
      B("noteDay:" + d, "Сохранить заметку", "check", "primary"),
  );
}
function splitGraph(parts) {
  let groups = [
    ["Подготовка", ["ideas", "script", "lines", "ai"], C[4]],
    ["Съёмка", ["game", "obs"], C[0]],
    ["Голос", ["voice"], C[1]],
    ["Монтаж", ["edit", "cut"], C[2]],
    ["Оформление", ["cover", "release", "brand"], C[3]],
    ["Общее", ["studio", "manual"], "#9496aa"],
  ];
  let bins = groups.map(([name, keys, c]) => ({
      name,
      c,
      value: sum(parts, (x) => sum(keys, (k) => x.apps[k])),
    })),
    all = sum(bins, (b) => b.value),
    start = 0;
  let grad = bins
    .map((b) => {
      let u = start;
      start += (100 * b.value) / (all || 1);
      return b.c + " " + u + "% " + start + "%";
    })
    .join(",");
  return (
    '<div class="box stack"><div class="between"><h2>Куда уходит время</h2>' +
    pill("По сессиям") +
    '</div><div class="wheelLayout"><div class="wheel" style="background:' +
    (all ? "conic-gradient(" + grad + ")" : "#2c2e37") +
    '"><div><strong>' +
    clock(all) +
    '</strong><small>в работе</small></div></div><div class="stack tight grow">' +
    bins
      .map(
        (b) =>
          '<div class="row"><i style="background:' +
          b.c +
          '" class="swatch"></i><span class="grow">' +
          b.name +
          "</span><b>" +
          clock(b.value) +
          "</b><small>" +
          Math.round((100 * b.value) / (all || 1)) +
          "%</small></div>",
      )
      .join("") +
    "</div></div></div>"
  );
}
function subGraph(points) {
  let curr = last(points),
    first = points[0],
    change = curr.n - first.n;
  if (points.length < 2)
    return (
      '<div class="note">' +
      lab("Первая точка сохранена") +
      "Когда добавишь отметку в другой день, здесь появится график роста канала.</div>"
    );
  let min = Math.min(...points.map((x) => x.n)),
    max = Math.max(...points.map((x) => x.n)),
    w = 960,
    h = 155,
    d = Math.max(1, span(first.date, curr.date));
  let coords = points.map((o) => [
    28 + (span(first.date, o.date) / d) * (w - 56),
    h - 24 - ((o.n - min) / (max - min || 1)) * (h - 48),
  ]);
  return (
    '<div class="between"><span class="muted">С ' +
    dateLabel(first.date) +
    '</span><b class="' +
    (change < 0 ? "accent" : "green") +
    '">' +
    (change > 0 ? "+" : "") +
    fmt(change) +
    ' подписчиков</b></div><svg width="100%" viewBox="0 0 960 155" role="img" aria-label="График подписчиков"><defs><linearGradient id="tint" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#57e4bb" stop-opacity=".22"/><stop offset="1" stop-color="#57e4bb" stop-opacity=".01"/></linearGradient></defs>' +
    [24, 78, 131]
      .map(
        (y) =>
          '<path d="M28 ' +
          y +
          'H932" fill="none" stroke="#31323c" stroke-dasharray="4 8"/>',
      )
      .join("") +
    '<polygon points="28,155 ' +
    coords.join(" ") +
    ' 932,155" fill="url(#tint)"/><polyline points="' +
    coords.join(" ") +
    '" fill="none" stroke="#57e4bb" stroke-width="3"/>' +
    coords
      .map(
        ([x, y], i) =>
          '<circle cx="' +
          x +
          '" cy="' +
          y +
          '" r="5" stroke="#57e4bb" fill="#14171d" stroke-width="3"><title>' +
          dateLabel(points[i].date) +
          " · " +
          fmt(points[i].n) +
          "</title></circle>",
      )
      .join("") +
    "</svg>"
  );
}
function sessionRibbon(s) {
  if (!s.timeline.length) return "";
  let total = Math.max(
    0.001,
    sum(s.timeline, (x) => (x.to - x.from) / 1000),
  );
  return (
    '<div class="ribbon">' +
    s.timeline
      .map((x) => {
        let start = x.from,
          seconds = (x.to - start) / 1000;
        return (
          '<span title="' +
          local(start) +
          " · " +
          appNames[x.kind] +
          " · " +
          clock(seconds) +
          '" style="width:' +
          (100 * seconds) / total +
          "%;background:" +
          ({
            game: C[0],
            ai: C[4],
            voice: C[1],
            edit: C[2],
            idle: "#31323a",
            gap: "#222",
            other: "#515361",
            obs: C[0],
            script: C[3],
          }[x.kind] || "#9598ae") +
          ";border-bottom:" +
          (x.rec ? "3px solid white" : "0") +
          '"></span>'
        );
      })
      .join("") +
    "</div><small>Цвет меняется вместе с задачей. Белая линия снизу отмечает запись OBS.</small>"
  );
}
function dailyCSV() {
  const days = Object.entries(db.daily).sort((a, b) =>
    a[0].localeCompare(b[0]),
  );
  if (!days.length) return toast("Пока нет записанных дней");
  csv(
    [
      [
        "Дата",
        "Активность, сек",
        "Баланс слов",
        "Дубли, сек",
        "Метки",
        "Повторения",
        "Заметка",
      ],
      ...days.map(([d, x]) => [
        d,
        num(x.work).toFixed(1),
        num(x.words),
        num(x.voice).toFixed(1),
        num(x.marks),
        num(x.practice),
        x.note || "",
      ]),
    ],
    "days",
  );
}
function weeklyBlock(ds, data) {
  const sumKey = (k) => sum(data, (x) => x[k]),
    past = dates(ds.length, plus(ds[0], -1)).map((x) => db.daily[x] || {}),
    delta = sumKey("work") - sum(past, (x) => x.work);
  return (
    '<div class="box stack"><div class="between"><h3>Личный ритм</h3>' +
    B("dayCSV", "Все дни CSV", "dl", "mini") +
    "</div>" +
    [
      ["Дней работы", ds.filter(workedOn).length + " / " + ds.length],
      [
        "Изменение времени",
        ds[0] <= db.start
          ? "Мало данных"
          : (delta > 0 ? "+" : delta < 0 ? "−" : "") + dur(Math.abs(delta)),
      ],
      ["Повторено реплик", fmt(sumKey("practice"))],
      ["Слов вставлено из словаря", fmt(sumKey("fromBook"))],
      ["Слов вставлено из буфера", fmt(sumKey("pasted"))],
    ]
      .map(
        ([k, v]) =>
          '<div class="between"><span class="muted">' +
          k +
          "</span><b>" +
          v +
          "</b></div>",
      )
      .join("") +
    "<small>Изменение относительно предыдущих " +
    ds.length +
    " дней. Вставки входят в баланс текста. Клик по дате откроет подробности дня.</small></div>"
  );
}
