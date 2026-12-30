"use strict";
let filter = "all",
  calendarMonth = day().slice(0, 7) + "-01",
  statsPeriod = 14,
  scope = "all",
  editing = false,
  selected = 0;
function layout() {
  document.body.dataset.page18=page;
  const group18=navSections.findIndex(([,items])=>items.includes(page));
  document.body.style.setProperty("--tone",({session:"#76ebca",calendar:"#8ebeff",series18:"#b8a0ff",retention18:"#66e2d0",world17:"#85d7ff",room:"#ff7cb8"})[page]||["#ff83bb","#c4acff","#7bd9fc","#9de8d1","#ffc58d","#93bafa"][group18]||"#ff94c7");
  applyLook();
  if(db.shade18&&values18.some(([c])=>c===db.shade18))document.body.style.setProperty("--tone",db.shade18);
  document.body.classList.toggle("focus", full);
  document.body.classList.toggle("still", !db.motion);
  html(
    "#side",
    '<div class="brand"><img alt="" src="logo.svg"><b>FORGE</b><small>2.1</small></div><nav>' +
      ForgeTwo.navigation() +
      '</nav><div class="grow"></div><button data-a="nav:activity" class="ghost mini" id="pcLive">' +
      pcIndicator() +
      '</button><a class="profile" href="https://www.youtube.com/@SramCramp" target="_blank" rel="noreferrer"><div class="avatar"></div><div class="grow"><b>SramCramp</b><small>' +
      esc(db.role) +
      "</small></div>" +
      I("link") +
      "</a>",
  );
  html(
    "header",
    B("menu", "", "menu", "ghost square hamb", "Меню") +
      B("desk_nav", "", "menu", "ghost square navShrink", "Свернуть меню") +
      deskTrail() +
      (![
        "home",
        "projects",
        "calendar",
        "room",
        "goals",
        "motion",
        "cut",
        "settings",
      ].includes(page)
        ? B(
            "desk_pin",
            "",
            "star",
            "ghost square " + (db.shortcuts?.includes(page) ? "gold" : ""),
            db.shortcuts?.includes(page)
              ? "Открепить от меню"
              : "Закрепить в меню",
          )
        : "") +
      '<button class="find ghost mini" data-a="search" aria-label="Поиск по студии">' +
      I("search") +
      ' <kbd>Ctrl K</kbd></button><span class="save sub">' +
      I("save") +
      (broken ? "Ошибка записи" : dirty ? "Сохраняю…" : "Сохранено") +
      "</span>" +
      ForgeTwo.top() +
      (page !== "session" && (page !== "home" || live)
        ? B(
            "nav:session",
            '<span id="quickTime">Сессия</span>',
            "timer",
            live ? "on mini" : "mini",
          )
        : "") +
      B("new", "Новый ролик", "plus", "primary", "Новый ролик"),
  );
}
function projectBar(p) {
  return (
    '<div class="between"><div class="row"><span class="ico">' +
    I("folder") +
    '</span><select style="max-width:min(470px,57vw)" id="projectSelect" aria-label="Выбрать ролик">' +
    projects()
      .map(
        (x) =>
          '<option value="' +
          x.id +
          '" ' +
          (x === p ? "selected" : "") +
          ">" +
          esc(x.title) +
          "</option>",
      )
      .join("") +
    "</select>" +
    Q("edit", "pen", "Параметры ролика") +
    '</div><div class="tools">' +
    (page === "script"
      ? B("full", full ? "Выйти из фокуса" : "Фокус", "expand", "mini") +
        B("txt", "Текст", "dl", "mini")
      : B("nav:script", "К сценарию", "pen", "mini")) +
    pill(progress(p) + "% этапов") +
    "</div></div>"
  );
}
function runDate(p) {
  return dateLabel(plus(p.start, 13)) + " — " + dateLabel(plus(p.start, 20));
}
function stepsView(p) {
  return (
    '<div class="box"><div class="between"><h2>План выпуска</h2>' +
    pill(p.done.filter(Boolean).length + " из " + steps.length) +
    '</div><div style="margin:15px 0 5px">' +
    bar(progress(p)) +
    "</div>" +
    steps
      .map(
        (x, i) =>
          '<div class="task">' +
          B(
            "task:" + i,
            "",
            p.done[i] ? "check" : "",
            "check " + (p.done[i] ? "done" : ""),
            x + " · изменить статус",
          ) +
          B("nav:" + screens[i], x, "", "plain") +
          "<small>" +
          [1, 4, 8, 11, 15, 17, 21].map((n) => dateLabel(plus(p.start, n - 1)))[
            i
          ] +
          "</small>" +
          Q("nav:" + screens[i], "next", "Перейти") +
          "</div>",
      )
      .join("") +
    "</div>"
  );
}
function cal() {
  const d = new Date(calendarMonth + "T12:00:00"),
    month = d.toLocaleDateString("ru", { month: "long", year: "numeric" }),
    start = plus(calendarMonth, -((d.getDay() + 6) % 7)),
    n =
      span(
        start,
        plus(day(new Date(d.getFullYear(), d.getMonth() + 1, 1)), -1),
      ) + 1;
  return (
    '<div class="box stack"><div class="between"><h3 style="text-transform:capitalize">' +
    month +
    '</h3><div class="tools">' +
    Q("planOpen", "expand", "Открыть календарь") +
    Q("month:-1", "prev", "Прошлый месяц") +
    Q("month:1", "next", "Следующий месяц") +
    '</div></div><div class="cal">' +
    ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"]
      .map((x) => "<small>" + x + "</small>")
      .join("") +
    Array.from({ length: Math.ceil(n / 7) * 7 }, (_, i) => {
      const s = plus(start, i),
        a = db.daily[s],
        worked = workedOn(s),
        plan = onPlan(s),
        missed = s >= db.start && s < day() && plan && !worked;
      return (
        '<button data-a="day:' +
        s +
        '" class="' +
        (s.slice(0, 7) !== calendarMonth.slice(0, 7)
          ? "off"
          : worked
            ? a?.work >= db.minutes * 60
              ? "hot"
              : "hit"
            : missed
              ? "miss"
              : !plan
                ? "off"
                : "") +
        (s === day() ? " today" : "") +
        '" title="' +
        s +
        " · " +
        (a
          ? dur(a.work) + " · " + fmt(a.words) + " слов"
          : missed
            ? "Пропущен"
            : plan
              ? "Рабочий день"
              : "Выходной") +
        '">' +
        num(s.slice(-2)) +
        '<span class="pcMark">' +
        pcDateMark(s) +
        "</span></button>"
      );
    }).join("") +
    '</div><div class="between sub"><span><i class="dot accent"></i> Работа</span><span>◯ Сегодня</span><span>· Пропуск</span></div></div>'
  );
}
function projectList() {
  return (
    '<div class="between"><h2>' +
    projects().length +
    " " +
    (projects().length === 1 ? "проект" : "· проекты") +
    '</h2><div class="tools">' +
    [
      ["all", "Все"],
      ["work", "В работе"],
      ["done", "Опубликованы"],
    ]
      .map(([k, t]) =>
        B("filter:" + k, t, "", filter === k ? "mini on" : "mini"),
      )
      .join("") +
    '</div></div><div class="duo">' +
    (projects()
      .filter((x) => filter === "all" || (filter === "done") === !!x.published)
      .map(
        (x, i) =>
          '<section class="box stack"><div class="between">' +
          lab(
            x.published
              ? "Опубликован"
              : x.id === db.active
                ? "Открыт сейчас"
                : "Черновик",
          ) +
          Q("edit:" + x.id, "pen", "Изменить") +
          "</div>"+ForgeTwo.projectStrip(x)+"<h2>" +
          esc(x.title) +
          "</h2><small>" +
          runDate(x) +
          " · " +
          count(x) +
          " слов · " +
          dur(totalWork(x)) +
          "</small>" +
          bar(progress(x), C[i % 6]) +
          '<div class="wrap">' +
          B("editfilm:" + x.id, "В монтажную", "clip", "primary") +
          B("open:" + x.id, "Сценарий", "pen") +
          B("overview:" + x.id, "Обзор", "home") +
          "</div></section>",
      )
      .join("") || empty("В этой группе пока нет проектов.")) +
    "</div>" +
    portfolio()
  );
}
function portfolio() {
  const pubs = projects().filter((x) => x.published);
  return (
    '<div class="box"><div class="between"><h2>Работы на канале</h2><a class="btn mini" target="_blank" rel="noreferrer" href="https://www.youtube.com/@SramCramp">YouTube ' +
    I("link") +
    "</a></div>" +
    pubs
      .map(
        (p) =>
          '<div class="entry"><span class="ico">' +
          I("check") +
          '</span><div class="grow"><b>' +
          esc(p.title) +
          "</b><br><small>" +
          dateLabel(p.published) +
          " · " +
          (p.stats.views !== undefined
            ? fmt(p.stats.views) + " просмотров"
            : "свой выпуск") +
          "</small></div>" +
          B("review:" + p.id, "Разбор", "graph", "mini") +
          "</div>",
      )
      .join("") +
    db.history
      .map(
        (x) =>
          '<a target="_blank" rel="noreferrer" class="entry" href="' +
          esc(x.url) +
          '"><span class="ico">' +
          I("play") +
          '</span><div class="grow"><b>' +
          esc(x.title) +
          "</b><br><small>" +
          esc(x.time) +
          " · " +
          fmt(x.views) +
          " просмотров при добавлении</small></div>" +
          I("link") +
          "</a>",
      )
      .join("") +
    '<p class="sub">Два первых длинных видео взяты с публичной страницы. Данные этого снимка не обновляются автоматически.</p></div>'
  );
}
const library = [
  [
    "Пирс вместо брони",
    "Один вечер без брони и без цели победить. Построй что-то бесполезное, а потом спроси себя, стало ли страшнее это потерять.",
    "Броня или дом — что тебе жалко потерять?",
    "НЕ ПРО БРОНЮ",
  ],
  [
    "Выживание после хардкора",
    "Сними одну дорогу дважды в разных режимах. Убери интерфейс и предложи зрителю угадать режим по тому, как ты идёшь.",
    "В какой момент ты понял, где я на хардкоре?",
    "ГДЕ ХАРДКОР?",
  ],
  [
    "Один звук меняет мир",
    "Пройди одинаковый маршрут сначала без звука, потом в наушниках. Посчитай, сколько раз изменил путь из-за шороха.",
    "Какой звук в игре до сих пор заставляет тебя обернуться?",
    "ТЫ ЭТО СЛЫШАЛ?",
  ],
  [
    "Мой самый дорогой блок",
    "Покажи две вещи из своего мира. Одна добывается часами, вторую можно сделать за секунду, но с ней связана история. Сохрани в финале только одну.",
    "Что в твоём мире ценнее алмазов?",
    "ЦЕНА БЛОКА",
  ],
  [
    "Мод, который убрал спешку",
    "Сравни вечер с привычным набором модов и вечер без одного удобства. Зафиксируй одну деталь, на которую раньше не хватало внимания.",
    "Какой мод изменил твой способ играть?",
    "БЕЗ НЕГО",
  ],
  [
    "Когда мир стал чужим",
    "Вернись на старое сохранение. Попробуй по трём следам восстановить свой последний вечер и закончи одну брошенную постройку.",
    "Как давно ты заходил в самый первый мир?",
    "Я ВЕРНУЛСЯ",
  ],
];
function textField(t, k, v, r = 3, ph = "") {
  return (
    "<label>" +
    t +
    '<textarea data-bind="' +
    k +
    '" rows="' +
    r +
    '" placeholder="' +
    esc(ph) +
    '">' +
    esc(v) +
    "</textarea></label>"
  );
}
function ideas(p) {
  return (
    projectBar(p) +
    '<div class="cols"><div class="box stack"><h2>О чём этот выпуск?</h2>' +
    textField(
      "Обещание зрителю",
      "concept",
      p.concept,
      5,
      "Что проверишь прямо в игре?",
    ) +
    textField("Улучшение относительно прошлого ролика", "focus", p.focus, 3) +
    textField(
      "Вопрос для закреплённого комментария",
      "question",
      p.question,
      3,
    ) +
    B("nav:script", "Разложить по сценам", "pen", "primary") +
    '</div><div class="stack"><div class="box stack"><h3>От комментария к сцене</h3>' +
    textField(
      "Мысль зрителя",
      "comment",
      p.comment || "",
      3,
      "Например, без адреналина спокойнее…",
    ) +
    field(
      "Как проверишь её в игре?",
      "proof",
      p.proof || "",
      'data-bind="proof"',
    ) +
    B("toScene", "Добавить в сценарий", "plus") +
    '</div><div class="note">' +
    lab("После хардкора") +
    'Зрители предложили менять интонацию и чаще показывать мысль в игре. Попробуй оставить одну сцену без объяснения и сравнить обе версии вслух.</div></div></div><h2>Идеи для SramCramp</h2><div class="trio">' +
    library
      .map(
        ([t, m, q], i) =>
          '<div class="box stack"><span class="num">SC / ' +
          pad(i + 1) +
          "</span><h3>" +
          t +
          '</h3><div class="muted grow">' +
          m +
          "</div><small>" +
          q +
          "</small>" +
          B("idea:" + i, "Создать ролик", "plus", "mini") +
          "</div>",
      )
      .join("") +
    "</div>"
  );
}
function sceneCard(s, i) {
  return (
    '<article class="scene" id="s' +
    i +
    '"><div class="row"><span class="num">' +
    pad(i + 1) +
    '</span><input class="title grow" data-s="' +
    i +
    '" data-field="title" value="' +
    esc(s.title) +
    '" aria-label="Название сцены"><div class="tools">' +
    Q("up:" + i, "up", "Поднять") +
    Q("down:" + i, "down", "Опустить") +
    Q("remove:" + i, "trash", "Удалить") +
    '</div></div><textarea class="text" data-s="' +
    i +
    '" data-field="text" rows="2" placeholder="Напиши, что скажешь зрителю…" aria-label="Реплика">' +
    esc(s.text) +
    '</textarea><div class="duo"><label>' +
    I("image") +
    ' Кадр<textarea class="shot" data-s="' +
    i +
    '" data-field="shot" rows="2" placeholder="Что видит зритель?">' +
    esc(s.shot) +
    "</textarea></label><label>" +
    I("wave") +
    ' Звук и подача<textarea class="shot" data-s="' +
    i +
    '" data-field="sound" rows="2" placeholder="Тише, с улыбкой, под шум воды…">' +
    esc(s.sound) +
    '</textarea></label></div><div class="between" style="margin-top:16px"><div class="tools"><label class="row"><input type="checkbox" data-s="' +
    i +
    '" data-field="ok" ' +
    (s.ok ? "checked" : "") +
    '>Готово</label><small id="len' +
    i +
    '"></small></div><div class="tools"><label class="row">Пауза <input style="width:60px;padding:5px" data-s="' +
    i +
    '" data-field="seconds" type="number" min="0" max="3600" value="' +
    s.seconds +
    '"> с</label>' +
    Q("captureLine:" + i, "quote", "Сохранить выделение или реплику") +
    Q("addLine:" + i, "book", "Вставить из реплик") +
    Q("cue:" + i, "mic", "Озвучить") +
    "</div></div></article>"
  );
}
function scriptView(p) {
  return (
    projectBar(p) +
    '<div class="editor"><div class="stack">' +
    p.scenes.map(sceneCard).join("") +
    '<div class="wrap">' +
    B("scene", "Добавить сцену", "plus", "primary") +
    B("txt", "Скачать план", "dl") +
    B("srt", "Черновик SRT", "dl") +
    B("version", "Снимок текста", "copy") +
    '</div></div><div class="stack sticky"><div class="box stack"><div class="between"><h3>Хронометраж</h3>' +
    pill(p.goal + " мин") +
    '</div><div class="big" id="eta"></div><div id="epbar"></div><small id="wordCount"></small><div class="line"></div><div id="outline" class="stack tight"></div>' +
    B("scene", "Новая сцена", "plus", "mini") +
    B("nav:voice", "Озвучка", "mic", "primary") +
    '</div><div class="note">' +
    lab("Одно улучшение") +
    esc(p.focus) +
    '</div><div class="box stack tight"><h3>История текста</h3>' +
    B("version", "Сохранить версию", "copy", "mini") +
    '<div id="versions"></div></div></div></div>'
  );
}
function grow(el) {
  if (!el) return;
  el.style.height = "auto";
  el.style.height = el.scrollHeight + 3 + "px";
}
function outline() {
  let p = current(),
    sec = lengthOf(p),
    n = count(p),
    offset = 0;
  fill("#eta", clock(sec));
  fill(
    "#wordCount",
    fmt(n) +
      " слов · " +
      db.wpm +
      " слов/мин + паузы · " +
      p.scenes.filter((s) => s.ok).length +
      "/" +
      p.scenes.length +
      " готово",
  );
  html(
    "#epbar",
    bar((sec * 100) / (p.goal * 60), sec > p.goal * 60 ? C[1] : C[0]),
  );
  html(
    "#outline",
    p.scenes
      .map((x, i) => {
        let from = offset;
        offset += estimate(x);
        fill("#len" + i, words(x.text) + " сл. · " + clock(estimate(x)));
        return B(
          "jump:" + i,
          '<span class="mono num">' +
            clock(from) +
            '</span><span class="grow" style="text-align:left">' +
            esc(x.title) +
            "</span>" +
            (x.ok ? I("check") : ""),
          "",
          "ghost mini",
        );
      })
      .join(""),
  );
  html(
    "#versions",
    (p.versions || [])
      .map((x, i) =>
        B(
          "restoreText:" + i,
          dateLabel(day(x.t)) + " · " + local(x.t) + " · " + count(x) + " сл.",
          "book",
          "ghost mini",
        ),
      )
      .join(""),
  );
}
function newProject(id = "", idea = null) {
  if (rec) return toast("Останови запись дубля");
  let p = projects().find((x) => x.id === id),
    preset = idea !== null ? library[idea] : null;
  editing = { id, idea };
  modal(
    p ? "Параметры ролика" : "Новый ролик",
    field(
      "Рабочее название",
      "newName",
      p?.title || preset?.[0] || "",
      'maxlength="140" placeholder="Как назовём этот выпуск?"',
    ) +
      '<div class="duo">' +
      field("Первый день", "newDate", p?.start || day(), 'type="date"') +
      field(
        "Длина, мин",
        "newGoal",
        p?.goal || 8,
        'type="number" min="1" max="300"',
      ) +
      "</div>" +
      (!p && !preset
        ? '<label>Начать с<select id="template"><option value="essay">Видеоэссе</option><option value="challenge">Челленджа</option><option value="mod">Обзора мода</option><option value="empty">Чистого листа</option></select></label>'
        : "") +
      "<small>Окно выпуска — с 14-го по 21-й день. У каждого ролика свой текст, дубли, метки и монтажный лист.</small>" +
      B(
        "commitProject",
        p ? "Сохранить" : "Создать и открыть",
        p ? "check" : "plus",
        "primary",
      ),
  );
  $("#newName").focus();
}
function commitProject() {
  let title = $("#newName").value.trim(),
    d = $("#newDate").value,
    g = clamp(num($("#newGoal").value), 1, 300);
  if (!title || !d || d.length !== 10) {
    $("#newName").focus();
    return;
  }
  let p = projects().find((x) => x.id === editing.id);
  if (p) {
    Object.assign(p, { title, start: d, goal: g });
    closePop();
    save();
    render();
    return;
  }
  p = make(title, g, d);
  let idea = library[editing.idea],
    mode = $("#template")?.value;
  if (idea) {
    p.concept = idea[1];
    p.question = idea[2];
    p.titleArt = idea[3];
    p.scenes[1].shot = idea[1];
    p.scenes[3].text = idea[2];
  }
  if (mode === "empty") p.scenes = [scene("Сцена 1")];
  if (mode === "challenge")
    p.scenes = [
      "Риск",
      "Правило и ставка",
      "Первая попытка",
      "Ошибка",
      "Решение",
      "Цена победы",
    ].map((x) => scene(x));
  if (mode === "mod")
    p.scenes = [
      "До и после",
      "Версия и настройки",
      "Тест в игре",
      "Неожиданность",
      "Кому пригодится",
    ].map((x) => scene(x));
  let prev = projects().find((x) => x.lesson.trim() && x.published);
  if (prev) p.focus = prev.lesson;
  if (editing.from) p.focus = editing.from;
  projects().unshift(p);
  closePop();
  switchTo(p.id, "script");
}

function statsView() {
  let ds = dates(statsPeriod),
    data = ds.map((d) => db.daily[d] || {}),
    profile = cadence(),
    sessions = db.sessions.filter((s) => day(s.start) >= ds[0]),
    parts = sessions.flatMap((s) => s.parts),
    work = sum(data, (x) => x.work),
    max = Math.max(60, ...data.map((x) => num(x.work))),
    talk = sum(parts, (x) => x.talk),
    ticks = db.subs.slice(-15);
  return (
    '<div class="between"><div><h2>Работа над каналом</h2><small>' +
    dateLabel(ds[0]) +
    " — " +
    dateLabel(day()) +
    '</small></div><div class="tools">' +
    [7, 14, 30, 90]
      .map((x) =>
        B(
          "period:" + x,
          x + " дн.",
          "",
          x === statsPeriod ? "mini on" : "mini",
        ),
      )
      .join("") +
    "</div></div>" +
    '<div class="stats">' +
    card("clock", "Учтено", dur(work), sessions.length + " сессий", C[2]) +
    card(
      "pen",
      "Баланс слов",
      fmt(sum(data, (x) => x.words)),
      "Добавлено минус удалено",
      C[4],
    ) +
    card(
      "mic",
      "Микрофон",
      clock(sum(data, (x) => x.voice)),
      "Длительность дублей",
      C[1],
    ) +
    card(
      "flag",
      "Метки",
      fmt(sum(data, (x) => x.marks)),
      "Поставлено за период",
      C[3],
    ) +
    "</div>" +
    '<div id="pcStats">' +
    pcStats(ds) +
    '</div><div class="cols"><div class="stack">' +
    splitGraph(parts) +
    '<div class="box stack"><div class="between"><h2>Время по дням</h2>' +
    pill("Пик · " + dur(Math.max(0, ...data.map((x) => num(x.work))))) +
    '</div><div class="chart">' +
    data
      .map(
        (x, i) =>
          '<div role="button" tabindex="0" data-day="' +
          ds[i] +
          '" title="' +
          dateLabel(ds[i]) +
          " · " +
          dur(num(x.work)) +
          '" class="' +
          (x.work ? "filled" : "") +
          '" style="height:' +
          Math.max(3, (120 * num(x.work)) / max) +
          'px"></div>',
      )
      .join("") +
    '</div><div class="between"><small>' +
    dateLabel(ds[0]) +
    "</small><small>" +
    dateLabel(ds[Math.floor(ds.length / 2)]) +
    '</small><small>Сегодня</small></div></div><div class="box stack"><h2>Приложения и задачи</h2>' +
    usage(parts) +
    '<div class="line"></div><div class="between">Запись OBS<b>' +
    clock(sum(parts, (x) => x.rec)) +
    '</b></div><div class="between">Из неё с активным Minecraft<b>' +
    clock(sum(parts, (x) => x.overlap)) +
    '</b></div><div class="between">Похожий на речь звук<b>' +
    clock(talk) +
    '</b></div><small>Эти интервалы могут пересекаться. Таймер не складывает их. Другое окно, простой и пробелы в данных исключены из работы. Разбивка приложений учитывает сессии, начавшиеся в выбранный период.</small></div></div><div class="stack">' +
    cal() +
    weeklyBlock(ds, data) +
    '<div class="box stack tight"><h3>С начала учёта · ' +
    dateLabel(db.start) +
    "</h3>" +
    [
      ["Серия", profile.chain],
      ["Рекорд", profile.best],
      ["Дней работы", profile.worked],
      ["Выходных", profile.rest],
      ["Пропущено", profile.miss],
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
    "<small>День засчитан за минуту работы, правку сценария, повтор, дубль или метку. Выходные сохраняют серию. Сегодня ещё можно успеть.</small></div></div></div>" +
    '<div class="box stack"><div class="between"><h2>Аудитория</h2>' +
    B("subs", "Обновить", "people", "mini") +
    '</div><div class="big">' +
    fmt(last(ticks).n) +
    " <small>из " +
    fmt(db.goal) +
    "</small></div>" +
    bar((last(ticks).n / db.goal) * 100, C[3]) +
    subGraph(ticks) +
    '<div class="wrap">' +
    ticks.map((x) => pill(dateLabel(x.date) + " · " + fmt(x.n))).join("") +
    "</div><small>Последние 15 отметок. Источник последней — " +
    esc(last(ticks).source) +
    ".</small></div>" +
    '<div class="box"><h2>По роликам · всё время</h2>' +
    projects()
      .map(
        (p) =>
          '<div class="entry"><div class="grow"><b>' +
          esc(p.title) +
          "</b><br><small>" +
          count(p) +
          " слов · " +
          clock(lengthOf(p)) +
          " по тексту · " +
          clock(accepted(p)) +
          " голоса · " +
          clock(ready(p)) +
          " монтажа</small></div><b>" +
          dur(totalWork(p)) +
          "</b>" +
          Q("overview:" + p.id, "next", "Обзор") +
          "</div>",
      )
      .join("") +
    '</div><div class="box"><h2>История сессий</h2>' +
    logList(sessions.filter((x) => x.done)) +
    "</div>"
  );
}
function subDialog() {
  modal(
    "Подписчики SramCramp",
    field(
      "На канале сейчас",
      "subCount",
      last(db.subs).n,
      'type="number" min="0"',
    ) +
      field("Следующая цель", "subGoal", db.goal, 'type="number" min="1"') +
      B("saveSubs", "Сохранить отметку", "check", "primary") +
      "<details><summary>Получить число через YouTube Data API</summary><p>Если у тебя уже есть ключ YouTube Data API v3, можно разово запросить публичный счётчик @SramCramp. Ключ уйдёт только Google и не попадёт в проект. Число может быть округлено.</p>" +
      field("Ключ Google API", "ytKey", "", 'type="password"') +
      '<p class="sub" id="ytNote"></p>' +
      B("fetchSubs", "Получить данные", "people", "mini") +
      "</details><small>Первая отметка — 7 подписчиков с публичной страницы при сборке. Уточни её, если число изменилось.</small>",
  );
}
async function getSubs() {
  let key = $("#ytKey").value.trim();
  if (!key) return fill("#ytNote", "Укажи собственный ключ Data API.");
  $("#ytKey").value = "";
  fill("#ytNote", "Запрашиваю…");
  try {
    let r = await fetch(
        "https://www.googleapis.com/youtube/v3/channels?part=statistics&forHandle=SramCramp",
        {
          headers: { "X-Goog-Api-Key": key },
          credentials: "omit",
          signal: AbortSignal.timeout(12000),
        },
      ),
      j = await r.json(),
      x = j.items?.[0]?.statistics;
    if (
      !r.ok ||
      !x ||
      x.hiddenSubscriberCount ||
      !Number.isFinite(+x.subscriberCount)
    )
      throw Error();
    $("#subCount").value = x.subscriberCount;
    $("#subCount").dataset.api = x.subscriberCount;
    fill("#ytNote", "Получено. Подтверди отметку кнопкой выше.");
  } catch {
    fill(
      "#ytNote",
      "Не удалось получить число. Проверь подключение, доступ к API и настройки ключа либо внеси число вручную.",
    );
  }
}
function release(p) {
  let recent = projects().find(
    (x) =>
      x.id !== p.id &&
      x.published &&
      x.stats.ret !== " " &&
      x.stats.ret != null &&
      x.stats.ret !== "",
  );
  return (
    projectBar(p) +
    '<div class="cols"><div class="stack"><section class="box stack"><h2>Перед публикацией</h2>' +
    field(
      "Заголовок на YouTube",
      "ytTitle",
      p.ytTitle || p.title,
      'data-bind="ytTitle" maxlength="100"',
    ) +
    textField("Описание", "description", p.description ?? p.concept, 5) +
    textField("Вопрос для закрепа", "question", p.question, 3) +
    '<div class="wrap">' +
    B("pubtxt", "Забрать текст", "dl", "primary") +
    '<a href="https://studio.youtube.com" target="_blank" rel="noreferrer" class="btn">Открыть Studio ' +
    I("link") +
    '</a></div><small>Сверь заголовок, первый кадр и финальный ответ. Публикация выполняется вручную на YouTube.</small></section><div class="box stack"><h2>Разбор после выпуска</h2><small>Внеси цифры из Studio за одинаковый период после выхода. На небольшой выборке сравнивай осторожно.</small><div class="duo">' +
    [
      ["views", "Просмотры"],
      ["ctr", "CTR показов, %"],
      ["ret", "Осталось к 0:30, %"],
      ["gain", "Прирост подписчиков"],
    ]
      .map(([k, t]) =>
        field(
          t,
          k,
          p.stats[k] ?? "",
          'type="number" step="any" data-stat="' + k + '"',
        ),
      )
      .join("") +
    '</div><div id="compare"></div>' +
    textField("Где зритель ушёл или пересмотрел момент?", "notes", p.notes, 3) +
    textField(
      "Одно изменение в следующем ролике",
      "lesson",
      p.lesson,
      3,
      "Что именно проверишь и по какому признаку поймёшь результат?",
    ) +
    B("nextEpisode", "Создать следующий выпуск", "arrow", "primary") +
    '</div></div><div class="stack">' +
    stepsView(p) +
    '<div class="note">' +
    lab("Твоя проверка") +
    esc(p.focus) +
    '</div><div class="box stack"><h3>Контроль перед выходом</h3>' +
    [
      "Шорохи слышны, голос не тонет",
      "Обложка читается на телефоне",
      "Название без опечаток",
      "Ролик отвечает на первый вопрос",
      "Проверены права на музыку",
    ]
      .map(
        (x, i) =>
          '<label class="row"><input type="checkbox" data-qa="' +
          i +
          '" ' +
          (p.qa?.[i] ? "checked" : "") +
          ">" +
          x +
          "</label>",
      )
      .join("") +
    "</div></div></div>"
  );
}
function comparison() {
  let p = current(),
    ref = projects()
      .filter(
        (x) =>
          x.id !== p.id &&
          x.published &&
          x.stats.ret != null &&
          x.stats.ret !== "",
      )
      .sort((a, b) => b.published.localeCompare(a.published))[0];
  if (!$("#compare")) return;
  if (!ref || p.stats.ret === undefined || p.stats.ret === "")
    return html(
      "#compare",
      empty(
        "Когда появятся два выпуска с данными, здесь будет сравнение удержания.",
      ),
    );
  let delta = Number(p.stats.ret) - Number(ref.stats.ret);
  html(
    "#compare",
    '<div class="note">К 30-й секунде · ' +
      (delta > 0 ? "+" : "") +
      delta.toFixed(1) +
      " п. п. относительно «" +
      esc(ref.title) +
      "». Проверь первые кадры рядом. Разница сама по себе не доказывает причину.</div>",
  );
}
function settings() {
  return (
    chooseLook() +
    '<div class="duo"><div class="stack"><div class="box stack"><h2>Рабочий ритм</h2>' +
    field(
      "Длительность сессии по умолчанию, мин",
      "defTime",
      db.minutes,
      'type="number" min="1" max="300"',
    ) +
    field(
      "Твой темп речи, слов в минуту",
      "wpm",
      db.wpm,
      'type="number" min="40" max="300"',
    ) +
    '<label>Плановые дни</label><div class="wrap">' +
    [1, 2, 3, 4, 5, 6, 0]
      .map(
        (x, i) =>
          '<label class="row"><input class="weekday" type="checkbox" value="' +
          x +
          '" ' +
          (db.days.includes(x) ? "checked" : "") +
          ">" +
          ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"][i] +
          "</label>",
      )
      .join("") +
    '</div><small>До двух выходных с понедельника по воскресенье. Новое расписание действует с сегодняшнего дня и сохраняет прошлую серию.</small><label class="row"><input type="checkbox" id="motion" ' +
    (db.motion ? "checked" : "") +
    '>Анимации и вращение наград</label></div><div class="box stack"><h2>Во время сессии</h2><label class="row"><input type="checkbox" id="track" ' +
    (db.track ? "checked" : "") +
    '>Определять активную программу</label><small>Windows проверяет категорию окна раз в секунду. ChatGPT определяется по приложению или слову ChatGPT в заголовке вкладки. Для Minecraft Java нужен заголовок с Minecraft. Возможны пропуски. Заголовки и текст других программ не сохраняются.</small><label class="row"><input type="checkbox" id="watch" ' +
    (db.watch ? "checked" : "") +
    ">Замечать рост файлов в папке записи</label>" +
    field(
      "Папка OBS на этом ПК",
      "folder",
      db.folder,
      'placeholder="D:&#92;Видео&#92;OBS"',
    ) +
    "<small>Работает вместе с определением программ. Запоминает имена и путь локальных записей при изменении размера. Рост файла сам по себе не подтверждает работу OBS.</small>" +
    B("options", "Сохранить настройки", "check", "primary") +
    '</div></div><div class="stack">' +
    '<div id="pcPrefs">' +
    pcPrefsView() +
    "</div>" +
    obsBox() +
    '<div class="box stack"><h2>Данные на компьютере</h2><small>Для полного переноса сохрани папку Forge целиком, включая Media2 с видео и voice с дублями. В JSON находятся тексты, метки, статистика и обложки. Исходные видео и аудиофайлы туда не включены.</small>' +
    B("folder", "Открыть папку данных", "folder") +
    '<a href="archive" download class="btn">ZIP с озвучкой и вставками</a><small>История ПК хранится отдельно в activity.json и в архив не входит.</small>' +
    B("backup", "Скачать проект JSON", "dl") +
    B("import", "Восстановить из JSON", "book") +
    B("old", "Предыдущее сохранение", "prev", "mini") +
    '<input hidden type="file" id="loadDb" accept=".json,.bak">' +
    B("subs", "Обновить подписчиков", "people") +
    '</div><div class="box stack"><h3>Метки во время сессии</h3>' +
    markerTitles
      .map(
        (t, i) =>
          '<div class="between">' +
          t +
          "<kbd>" +
          (live && !hot[i] ? "Кнопка в студии" : "Ctrl + Alt + F" + (i + 6)) +
          "</kbd></div>",
      )
      .join("") +
    '</div><div class="box stack tight"><h3>Forge · SramCramp</h3><small>Персональная редакция 2.1.1 · Windows x64</small><div class="wrap"><a target="_blank" href="manrope-LICENSE.txt">Manrope · OFL</a><a target="_blank" href="oswald-LICENSE.txt">Oswald · OFL</a><a target="_blank" href="three-LICENSE.txt">Three.js · MIT</a><a target="_blank" href="mp4-LICENSE.txt">MP4 Muxer · MIT</a><a target="_blank" href="vad-LICENSE.txt">WebRTC VAD</a><a target="_blank" href="fflate-LICENSE.txt">fflate · MIT</a></div></div></div></div>'
  );
}
function nav(k) {
  if (!tabs[k] || cutting) return;
  if (immersive && k !== "calendar") setImmersive(false);
  fxStop();
  full = false;
  if (page === "pictures" && k !== "pictures") picFromMotion = false;
  if (k === "rewards" || k === "profile") award();
  if (page !== k) releaseMedia();
  rememberTool(k);
  page = k;
  $("#side").classList.remove("open");
  render(true);
  window.scrollTo(0, 0);
}
function render(animate = false) {
  ForgeTwo.leave();
  roomStop();
  cancelAnimationFrame(picFrame);
  motionStop();
  window.Forge3D?.clear();
  let p = current();
  prompting = false;
  cancelAnimationFrame(promptFrame);
  const sidePos = $("#side").scrollTop;
  layout();
  $("#side").scrollTop = sidePos;
  $("main").className = animate && db.motion ? "enter" : "";
  html(
    "main",
    {
      home: ForgeTwo.home, sequence2:ForgeTwo.view, chat2:ForgeTwo.view,
      calendar: calendarPage,
      vault: vaultPage,
      goals: goalPage,
      actor: castPage,
      motion: motionPage,
      pictures: picturesPage,
      series18:seriesPage18,retention18:retentionPage18,world17:worldPage17,shelf17:personal17,room: roomPage,
      projects: projectList,
      ideas,
      script: editorPage,
      lines: lineView,
      voice: voiceView,
      session: sessionView,
      cut: videoView,
      cover: coverView,
      brand: brandView,
      stats: statsView,
      activity: activityPage,
      gifs: catalogPage,
      sounds: catalogPage,
      rewards: rewardsPage,
      profile: gallery,
      release,
      settings,
    }[page](p),
  );
  if (page === "script") {
    $$(".scene textarea").forEach(grow);
    outline();
    bindBoard();
    $(".projectTabs .current")?.scrollIntoView({
      block: "nearest",
      inline: "nearest",
    });
  }
  polish18();
  ForgeTwo.bind(p);
  if (page === "pictures") picturesBind();
  if (page === "vault") vaultBind();
  if (["motion", "goals", "actor"].includes(page)) motionBind();
  if(page==="series18")bindSeries18();if(page==="retention18")bindRetention18();if(page==="world17")bindWorld17();
  if (page === "room") roomBind();
  if (page === "home") deskBind();
  refreshTrophyShelf(true);
  if (page === "voice") {
    $$("[data-wave]").forEach((x) =>
      drawWave(x, p.takes.find((t) => t.id === x.dataset.wave).values),
    );
    drawWave($("#wave"), []);
  }
  if (page === "cut") {
    hookVideo();
    selectReady();
    fxMount();
  }
  if (page === "sounds" || page === "gifs") fxBind();
  if (page === "cover") loadCover();
  if (page === "brand") brandEvents();
  if (page === "release") comparison();
  updateClock();
  if (rec && page !== "voice" && page !== "actor")
    $("header").insertAdjacentHTML(
      "beforeend",
      B("nav:voice", "Идёт запись", "mic", "primary mini"),
    );
  if (monitor && page !== "session")
    $("header").insertAdjacentHTML(
      "beforeend",
      B("monitor", "", "mic", "on square", "Выключить микрофон"),
    );
}

let dbImport = null;
function opts() {
  if (live) return toast("Заверши текущую сессию перед изменением настроек");
  let days = $$(".weekday:checked").map((x) => +x.value);
  if (days.join() !== db.days.join() && !canSchedule(days))
    return toast("До двух выходных в неделю. Проверь также разовые выходные");
  let folder = $("#folder").value.trim().replace(/^"|"$/g, "");
  if ($("#watch").checked && (!folder || !$("#track").checked))
    return toast("Укажи папку и включи определение программ");
  if (!db.schedules) db.schedules = [{ from: db.start, days: db.days }];
  db.schedules = db.schedules.filter((x) => x.from !== day());
  db.schedules.push({ from: day(), days });
  Object.assign(db, {
    minutes: clamp(Math.round(num($("#defTime").value)), 1, 300),
    wpm: clamp(Math.round(num($("#wpm").value)), 40, 300),
    motion: $("#motion").checked,
    days,
    track: $("#track").checked,
    watch: $("#watch").checked,
    folder,
  });
  save(true);
  render();
  toast("Настройки сохранены");
}
function resetFilm() {
  clearJob21();source21=null;
  if (mediaURL) URL.revokeObjectURL(mediaURL);
  mediaName = mediaURL = videoProject = "";
  playHead = 0;
}
function stage(i) {
  let p = current();
  if (i === 6 && !p.published) {
    modal(
      "Отметить выход",
      field(
        "Дата публикации",
        "pubDate",
        day(),
        'type="date" max="' + day() + '"',
      ) +
        "<small>Только запись в портфолио. Файл на YouTube не отправляется.</small>" +
        B("published", "Добавить в портфолио", "check", "primary"),
    );
    return;
  }
  if (i === 6) {
    modal(
      "Снять отметку о выходе?",
      empty("Это изменит только локальное портфолио.") +
        B("undoPub", "Вернуть в работу", "prev"),
    );
    return;
  }
  p.done[i] = !p.done[i];
  if (p.done[i]) projectAction(p);
  save();
  render();
}
function runClick(a, e) {
  let [k, x] = a.split(":"),
    i = +x,
    p = current(),
    s = p.scenes[i],
    m = p.marks.find((z) => z.id === x),
    t = p.takes.find((z) => z.id === x),
    v = $("#film");
  if (cutting) return toast("Дождись экспорта клипа");
  if (
    rec &&
    !["take", "stop", "pause", "mark", "close", "menu", "nav"].includes(k)
  )
    return toast("Сначала останови запись дубля");
  if (rec && k === "nav" && x !== page)
    return toast("Останови дубль перед переходом");
  if (k === "accentUI") {
    db.tintUI = x;
    applyLook();
    save(true);
    return;
  }
  if (k === "density") {
    db.density = x;
    applyLook();
    save(true);
    return;
  }
  if (k === "look") {
    db.theme = x;
    applyLook();
    save(true);
    return;
  }
  if (["pursue", "resumePlan", "extend"].includes(k)) return aimAction(k, i);
  if (k.startsWith("cast_"))
    return castAction(k, x).catch((e) => toast(e.message));
  if (k.startsWith("pr_"))
    return prizeAction(k, x).catch((e) => toast(e.message));
  if (k.startsWith("quick_"))
    return quickAction(k, x).catch((e) => toast(e.message));
  if (k.startsWith("desk_")) return deskAction(k, x);
  if (k.startsWith("ag_")) return agendaHandle(k, x);
  if (k.startsWith("plan")) return planAction(k, x);
  if (k.startsWith("pic_"))
    return picAction(k, x).catch((e) => toast(e.message));
  if (k.startsWith("va_"))
    return vaultAction(k, x).catch((e) => toast(e.message));
  if (k.startsWith("key_")) return keyAction(k, x);
  if (k === "gl_homeDone") {
    const node = p.goalDraft.track.nodes[i];
    node.done = !node.done;
    if (moProject === "goals:" + p.id) moProject = "";
    save(true);
    render();
    return;
  }
  if (k.startsWith("gl_")) return goalAction(k, x);
  if (k.startsWith("cx_")) return cxAction(k, x).catch((e) => toast(e.message));
  if (k.startsWith("dyn_"))
    return dynamicAction(k, x).catch((e) => toast(e.message));
  if (k.startsWith("mo_"))
    return motionAction(k, x).catch((e) => toast(e.message));
  if(k.startsWith("nx_"))return action17(k,x).catch(e=>toast(e.message));
  if(k.startsWith("st_")) return studioAction(k,x).catch(e=>toast(e.message));
  if (k.startsWith("ed_"))
    return roomAction(k, x).catch((e) => toast(e.message));
  if (k.startsWith("pc")) return pcAction(k, x);
  if (k.startsWith("fx")) return fxAction(k, x).catch((e) => toast(e.message));
  if (k.startsWith("stamp") || k === "playStamp") return brandClick(k, i);
  if (
    ["read30", "view", "analysis", "sceneEdit", "search", "locate"].includes(k)
  )
    return directorClick(a);
  if (
    /Line$/.test(k) ||
    ["lineFilter", "lineExport", "practice", "clearFilter", "answer"].includes(
      k,
    )
  )
    return lineClick(a);
  switch (k) {
    case "dayCSV":
      return dailyCSV();
    case "day":
      return dailyView(x);
    case "noteDay":
      ledger(x).note = $("#dayNote").value;
      closePop();
      save(true);
      if (page === "activity" || page === "stats" || page === "home") render();
      return;
    case "menu":
      $("#side").classList.toggle("open");
      return;
    case "nav":
      return nav(x);
    case "close":
      closePop();
      return;
    case "new":
      return newProject();
    case "edit":
      return newProject(x || p.id);
    case "idea":
      return newProject("", i);
    case "commitProject":
      return commitProject();
    case "forge_queue":return ForgeTwo.queueDialog();
    case "editfilm":return switchTo(x,"sequence2");
    case "open":
      return switchTo(x, "script");
    case "overview":
      return switchTo(x, "home");
    case "review":
      return switchTo(x, "release");
    case "task":
      return stage(i);
    case "filter":
      filter = x;
      break;
    case "period":
      statsPeriod = i;
      break;
    case "month": {
      let d = new Date(calendarMonth + "T12:00:00");
      d.setMonth(d.getMonth() + i);
      calendarMonth = day(d);
      break;
    }
    case "toScene":
      if (!p.comment && !p.proof)
        return toast("Введи мысль зрителя или свой опыт");
      p.scenes.push(
        scene("Проверка комментария", p.comment || "", p.proof || ""),
      );
      save();
      nav("script");
      $("#s" + (p.scenes.length - 1)).scrollIntoView();
      return;
    case "scene":
      if (readingMode === "map") readingMode = "scenes";
      p.scenes.push(scene("Сцена " + (p.scenes.length + 1)));
      save();
      render();
      $("#s" + (p.scenes.length - 1) + " .title").select();
      return;
    case "up":
    case "down": {
      let j = i + (k === "up" ? -1 : 1);
      if (j < 0 || j >= p.scenes.length) return toast("Это крайняя сцена");
      [p.scenes[i], p.scenes[j]] = [p.scenes[j], s];
      save();
      break;
    }
    case "remove":
      if (p.scenes.length < 2) return toast("Оставь хотя бы одну сцену");
      modal(
        "Убрать сцену?",
        empty(
          "Сохраню снимок сценария до удаления. Записанные дубли останутся.",
        ) + B("drop:" + i, "Убрать сцену", "trash", "primary"),
      );
      return;
    case "drop":
      snapshot(p);
      p.scenes.splice(i, 1);
      closePop();
      save();
      break;
    case "jump":
      $("#s" + i).scrollIntoView({
        behavior: db.motion ? "smooth" : "instant",
        block: "center",
      });
      $("#s" + i + " .text").focus({ preventScroll: true });
      return;
    case "full":
      full = !full;
      break;
    case "version":
      snapshot(p);
      save(true);
      outline();
      toast("Снимок сохранён · хранится до 12 версий");
      return;
    case "restoreText":
      modal(
        "Вернуться к версии?",
        empty("Текущий текст тоже сохранится в истории.") +
          B("useText:" + i, "Восстановить", "prev", "primary"),
      );
      return;
    case "useText": {
      let old = p.versions[i].scenes;
      snapshot(p);
      p.scenes = structuredClone(old);
      closePop();
      save();
      break;
    }
    case "txt":
      return txt(p);
    case "srt":
      return srt(p);
    case "cue":
      activeScene = i;
      return nav("voice");
    case "cueSize":
      db.large = !db.large;
      save();
      break;
    case "scroll":
      return promptScroll();
    case "take":
      return take();
    case "best": {
      let set = !t.best;
      p.takes.forEach((z) => {
        if (z.scene === t.scene) z.best = false;
      });
      t.best = set;
      save();
      award();
      break;
    }
    case "pitch":
      return pitchReport(t);
    case "master":
      return masterDialog();
    case "mix":
      return renderMaster();
    case "wav":
      return wav(t);
    case "start":
      return startSession($("#sessionMinutes").value);
    case "minutes":
      $("#sessionMinutes").value = i;
      aimInput($("#sessionMinutes"));
      fill("#timer", clock(i * 60));
      return;
    case "pause":
      return pause();
    case "stop":
      if (live) {
        tick(Date.now());
        finish(true);
      }
      return;
    case "detail":
      modal("Сессия", sessionDetail(db.sessions.find((z) => z.id === x)));
      return;
    case "monitor":
      return meterToggle();
    case "pip":
      return smallWindow();
    case "obsPreview":
      return shotDialog();
    case "getShot":
      return getShot();
    case "obs":
      return obsDialog();
    case "connect": {
      let pw = $("#password").value;
      closePop();
      connect(pw);
      return;
    }
    case "mark":
      if (!live || live.paused)
        return toast("Запусти сессию, чтобы поставить метку");
      return mark(i);
    case "delmark":
      p.marks = p.marks.filter((z) => z.id !== x);
      save();
      html("#marks", marksList(p));
      if (v) visualTimeline(v, p);
      return;
    case "seek":
      if (!v) {
        nav("cut");
        return toast("Открой файл нужного дубля");
      }
      if (m.sec > v.duration) return toast("Метка за пределами видео");
      v.currentTime = m.sec;
      v.pause();
      return;
    case "selects":
      return selectModal();
    case "commitPlan":
      return applySelects();
    case "video":
      $("#videoFile").click();
      return;
    case "manualMark":
      mark(0, Date.now(), v.currentTime);
      visualTimeline(v, p);
      return;
    case "in":
    case "out":
      $("#" + k + "Sec").value = v.currentTime.toFixed(2);
      return;
    case "frame":
      return imageToProject(v);
    case "short":
      return shortVideo();
    case "addCut": {
      let range = bounds();
      if (!range) return;
      let [, a, b] = range;
      p.cuts.push({
        name: $("#cutName").value.trim() || "Фрагмент " + (p.cuts.length + 1),
        sec: b - a,
        start: a,
        file: mediaName,
      });
      save();
      award();
      break;
    }
    case "cutUp":
      if (!i) return toast("Фрагмент уже первый");
      [p.cuts[i], p.cuts[i - 1]] = [p.cuts[i - 1], p.cuts[i]];
      save();
      break;
    case "cutDel":
      p.cuts.splice(i, 1);
      save();
      break;
    case "cutPlay": {
      let z = p.cuts[i];
      if (!v || z.file !== mediaName) return toast("Сначала открой " + z.file);
      v.currentTime = z.start;
      stopAt = z.start + z.sec;
      v.play().catch(() => toast("Файл недоступен"));
      return;
    }
    case "marksCSV":
      if (!p.marks.length) return toast("Добавь метки");
      return csv(
        [
          ["Источник", "Запись", "Секунды", "Название", "Дата", "Сцена OBS"],
          ...p.marks.map((m) => [
            m.source,
            m.take,
            m.sec,
            m.name,
            new Date(m.time).toLocaleString("ru"),
            m.scene,
          ]),
        ],
        "markers",
      );
    case "cutsCSV":
      if (!p.cuts.length) return toast("Добавь фрагменты");
      return csv(
        [
          ["Файл", "Начало", "Конец", "Описание"],
          ...p.cuts.map((z) => [
            z.file,
            z.start,
            (z.start + z.sec).toFixed(2),
            z.name,
          ]),
        ],
        "cuts",
      );
    case "edl":
      if (!p.cuts.length || p.cuts.length > 999)
        return toast("Для EDL нужно от 1 до 999 фрагментов");
      modal(
        "Монтажный лист EDL",
        '<p>Черновая видеодорожка без звука. Используй исходники с нулевым таймкодом и одинаковой целой частотой кадров. После импорта в Resolve может потребоваться привязка файлов по имени.</p><div class="wrap">' +
          [24, 25, 30, 50, 60]
            .map((f) => B("rate:" + f, f + " fps", "", "mini"))
            .join("") +
          "</div>",
      );
      return;
    case "rate":
      edl(p, i);
      closePop();
      return;
    case "photo":
      $("#photoFile").click();
      return;
    case "color":
      p.accent = i;
      save();
      break;
    case "artReset":
      p.cover = null;
      save();
      break;
    case "jpg":
      $("#cover").toBlob(
        (b) => {
          if (b) download("SramCramp-1920x1080.jpg", b);
        },
        "image/jpeg",
        0.93,
      );
      return;
    case "variant":
      p.variants ??= [];
      p.variants.unshift(
        Object.fromEntries(
          [
            "titleArt",
            "accent",
            "position",
            "scale",
            "vertical",
            "dark",
            "shift",
            "stamp",
          ].map((k) => [k, p[k] ?? null]),
        ),
      );
      p.variants = p.variants.slice(0, 3);
      save();
      break;
    case "useVariant":
      Object.assign(p, p.variants[i]);
      save();
      break;
    case "published": {
      let d = $("#pubDate").value;
      if (!d || d > day()) return;
      p.published = d;
      p.done[6] = true;
      closePop();
      save();
      award();
      break;
    }
    case "undoPub":
      p.published = "";
      p.done[6] = false;
      closePop();
      save();
      break;
    case "pubtxt":
      download(
        "SC-YouTube.txt",
        "\uFEFF" +
          [
            p.ytTitle || p.title,
            p.description ?? p.concept,
            "Закреплённый комментарий",
            p.question,
          ].join("\r\n\r\n"),
      );
      return;
    case "nextEpisode":
      if (!p.lesson.trim()) return toast("Сначала запиши одно улучшение");
      newProject();
      editing.from = p.lesson;
      return;
    case "subs":
      return subDialog();
    case "fetchSubs":
      return getSubs();
    case "saveSubs": {
      let el = $("#subCount"),
        n = Math.floor(+el.value);
      if (!el.value || n < 0 || !Number.isFinite(n))
        return fill("#ytNote", "Проверь число");
      db.goal = clamp(Math.floor(num($("#subGoal").value)), 1, 1e10);
      let z = {
        date: day(),
        n,
        source: el.dataset.api === el.value ? "YouTube Data API" : "Вручную",
      };
      if (last(db.subs).date === day()) db.subs.pop();
      db.subs.push(z);
      closePop();
      save();
      award();
      break;
    }
    case "trophy":
      return reward(i);
    case "role":
      if (!db.unlocked[i]) return;
      db.role = trophies[i][1];
      closePop();
      save();
      if (db.motion) sparks();
      break;
    case "options":
      return opts();
    case "folder":
      fetch("folder", { method: "POST" });
      return;
    case "backup":
      download(
        "SramCramp-" + day() + ".json",
        JSON.stringify(db),
        "application/json",
      );
      return;
    case "old":
      if (live || rec) return toast("Сначала заверши сессию");
      return backupRestore();
    case "loadOld":
      return loadOld();
    case "import":
      if (live || rec) return toast("Заверши сессию и запись");
      $("#loadDb").click();
      return;
    case "replaceDb":
      if (!dbImport) return;
      download("SC-before-import.json", JSON.stringify(db), "application/json");
      db = dbImport;
      closeDays();
      restoreFX();
      dbImport = null;
      db.sessions.forEach((x) => (x.done = true));
      db.watch = false;
      closePop();
      resetFilm();
      save(true);
      return nav("home");
  }
  render();
}
function snapshot(p) {
  p.versions ??= [];
  p.versions.unshift({ t: Date.now(), scenes: structuredClone(p.scenes) });
  p.versions = p.versions.slice(0, 12);
}
document.addEventListener("click", (e) => {
  if (e.target.dataset.day) return dailyView(e.target.dataset.day);
  let button = e.target.closest("button[data-a]");
  if (
    $("#side").classList.contains("open") &&
    !e.target.closest("aside") &&
    button?.dataset.a !== "menu"
  ) {
    $("#side").classList.remove("open");
    return;
  }
  if (button) {
    if (
      button.closest("#matches") ||
      (button.closest("#pop") && button.dataset.a.startsWith("overview:"))
    )
      closePop();
    runClick(button.dataset.a, e);
  }
});
document.addEventListener("input", (e) => {
  let el = e.target,
    { s, field, bind, stat, qa, mark } = el.dataset,
    p = current(),
    val = el.type === "checkbox" ? el.checked : el.value;
  aimInput(el);
  if (el.id === "sessionMinutes" && !live)
    fill("#timer", clock(clamp(num(el.value), 1, 300) * 60));
  if (el.id === "pan" && $("#film"))
    crop($("#vertical"), $("#film"), +val / 100);
  if (s !== undefined) {
    let z = p.scenes[+s];
    if (field === "text") {
      if (e.inputType === "insertFromPaste") {
        let a = ledger();
        a.pasted = num(a.pasted) + Math.max(0, words(val) - words(z.text));
      }
      changeWord(z, val);
    } else z[field] = field === "seconds" ? clamp(num(val), 0, 3600) : val;
    if (el.tagName === "TEXTAREA") grow(el);
    outline();
    save();
  } else if (bind) {
    p[bind] = val;
    if (page === "cover") paintCover();
    save();
  } else if (stat) {
    p.stats[stat] =
      val === ""
        ? ""
        : clamp(
            num(val),
            stat === "gain" ? -1e9 : 0,
            ["ctr", "ret"].includes(stat) ? 100 : 1e10,
          );
    comparison();
    save();
  } else if (qa !== undefined) {
    p.qa ??= {};
    p.qa[qa] = val;
    save();
  } else if (mark) {
    p.marks.find((x) => x.id === mark).name = val;
    save();
  }
});
document.addEventListener("change", async (e) => {
  let el = e.target,
    file = el.files?.[0];
  if (el.id === "projectSelect") {
    if (rec || cutting || busyAudio) {
      el.value = db.active;
      return;
    }
    switchTo(el.value);
    return;
  }
  if (el.id === "voiceScene") {
    activeScene = +el.value;
    render();
    return;
  }
  if (!file) return;
  if (el.id === "videoFile") {
    if (cutting) return;
    resetFilm();
    source21=file;
    mediaName = file.name;
    mediaURL = URL.createObjectURL(file);
    videoProject = db.active;
    render();
  }
  if (el.id === "photoFile") {
    let img = new Image(),
      url = URL.createObjectURL(file);
    img.onload = () => {
      imageToProject(img);
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      toast("Не удалось открыть изображение");
    };
    img.src = url;
  }
  if (el.id === "loadDb") {
    try {
      if (file.size > 32 * 1024 * 1024) throw Error();
      let x = JSON.parse(await file.text());
      if (!validDB(x)) throw Error();
      dbImport = x;
      modal(
        "Восстановить проекты?",
        empty(
          "Найдено роликов · " +
            x.projects.length +
            ". Текущие данные будут заменены, а их копия отправится в загрузки. Открывай только свои копии.",
        ) + B("replaceDb", "Восстановить", "check", "primary"),
      );
    } catch {
      toast("Некорректная копия или слишком большой файл");
    }
  }
});
document.addEventListener("keydown", (e) => {
  if (e.target.dataset.day && ["Enter", " "].includes(e.key))
    return dailyView(e.target.dataset.day);
  if (e.key === "Escape") {
    if ($("#pop").open) return;
    if (full) {
      full = false;
      render();
    }
    $("#side").classList.remove("open");
  }
  if (e.key === "Enter" && e.target.id === "newName") commitProject();
  if (e.ctrlKey && e.code === "KeyS") {
    e.preventDefault();
    if (db) {
      if (page === "script") {
        snapshot(current());
        outline();
      }
      save(true);
    }
  }
});
window.addEventListener("resize", () => {
  if (page === "script") $$(".scene textarea").forEach(grow);
  if (page === "profile") refreshTrophyShelf();
});
async function boot() {
  let phase = "Не удалось прочитать данные проекта.";
  try {
    let r = await fetch("state");
    if (!r.ok) throw Error();
    version = num(r.headers.get("X-Forge-Revision"));
    let recovered = r.headers.get("X-Forge-Recovered");
    let s = await r.json();
    phase = "Сохранённый проект не прошёл проверку формата. Сохрани оба файла studio.json и studio.json.bak перед восстановлением.";
    if (s !== null && !validDB(s)) throw Error();
    phase = "Проект прочитан, но при запуске интерфейса произошла ошибка.";
    db = s || defaults();
    if (closeDays()) save(true);
    await mcLoad();
    restoreFX();
    db.sessions.forEach((s) => {
      if (!s.done) {
        s.done = true;
        s.stopped = s.last;
        s.interrupted = true;
      }
    });
    award(true);
    eventStream();
    render(true);
    refreshPC();
    if (recovered) toast("Проект восстановлен из последней копии");
    if (!s || recovered || db.sessions.some((x) => x.interrupted)) save(true);
  } catch (e) {
    console.error(e);
    html(
      "main",
      '<div class="box stack"><h2>Не удалось открыть студию</h2><p>' + esc(phase) + '</p>' +
        B("folder", "Папка данных", "folder") +
        "</div>",
    );
  }
}
$("#pop").addEventListener("close", () => {
  shotRequest = null;
  if (!$("#pop").open) $("#pop").replaceChildren();
  if (page === "profile" && !$("#pop").open && !$(".trophyStage canvas"))
    render();
  if (page === "lines" && !$("#pop").open && reviewed) {
    reviewed = 0;
    render();
  }
});
boot();
