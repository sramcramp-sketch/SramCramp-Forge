"use strict";
const $ = (s) => document.querySelector(s),
  $$ = (s) => Array.from(document.querySelectorAll(s)),
  uid = () => crypto.randomUUID(),
  esc = (x) =>
    String(x ?? "").replace(
      /[<>"'&]/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    ),
  fill = (s, v) => {
    if ($(s)) $(s).textContent = v;
  },
  html = (s, v) => {
    if ($(s)) $(s).innerHTML = v;
  },
  clamp = (v, l, h) => Math.max(l, Math.min(v, h)),
  num = (x) => Number(x) || 0,
  fmt = (x) => Math.round(num(x)).toLocaleString("ru-RU"),
  pad = (n) => String(n).padStart(2, "0"),
  sum = (a, f) => a.reduce((s, x) => s + num(f(x)), 0),
  last = (a) => a[a.length - 1],
  words = (t) => (t.match(/[\p{L}\d]+(?:[-‑’'][\p{L}\d]+)*/gu) || []).length;
const clock = (s, hours = false) => {
    s = Math.max(0, Math.floor(num(s)));
    return (
      (hours || s >= 3600 ? pad(Math.floor(s / 3600)) + ":" : "") +
      pad(Math.floor(s / 60) % 60) +
      ":" +
      pad(s % 60)
    );
  },
  dur = (s) =>
    s >= 3600
      ? Math.floor(s / 3600) + " ч " + (Math.floor(s / 60) % 60) + " мин"
      : s >= 60
        ? Math.floor(s / 60) + " мин"
        : Math.floor(s) + " с";
function day(d = new Date()) {
  d = new Date(d);
  return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
}
function plus(s, n) {
  let d = new Date(s + "T12:00:00");
  d.setDate(d.getDate() + n);
  return day(d);
}
const span = (s, t = day()) =>
    Math.round((Date.parse(t) - Date.parse(s)) / 864e5),
  dateLabel = (s) =>
    new Date(s + "T12:00:00").toLocaleDateString("ru", {
      day: "numeric",
      month: "short",
    }),
  local = (t) =>
    new Date(t).toLocaleTimeString("ru", {
      hour: "2-digit",
      minute: "2-digit",
    });
const icons = {
  pad: "M6 6h12q3 0 4 11q0 4-5-1H7q-5 5-5 1Q3 6 6 6zM6 11h4m-2-2v4m8-3h.1m2 2h.1",
  sound: "M3 9v6m4-10v14m5-17v20m5-16v12m4-9v6",
  search: "M18 10a8 8 0 11-16 0 8 8 0 1116 0M16 16l6 6",
  home: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  folder:
    "M3 6a2 2 0 012-2h5l2 3h7a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2z M3 10h18",
  pen: "M4 20l5-1L21 7l-4-4L5 15zM14 6l4 4M13 20h8",
  timer: "M20 14a8 8 0 11-16 0 8 8 0 1116 0M10 2h4M12 6V2M18 8l2-2M12 14l3-4",
  mic: "M9 5a3 3 0 016 0v7a3 3 0 01-6 0zM5 10v2a7 7 0 0014 0v-2M12 19v3M9 22h6",
  clip: "M3 5h18v14H3zM10 9l5 3-5 3zM6 5v14M18 5v14",
  graph: "M4 3v17h17M8 16v-5M13 16V6M18 16V9",
  cup: "M7 3h10v5c0 5-2 8-5 8S7 13 7 8zM7 5H2c0 6 3 7 6 7M17 5h5c0 6-3 7-6 7M12 16v5m-5 0h10",
  gear: "M4 7h6m4 0h6M4 17h10m4 0h2M14 7a2 2 0 11-4 0 2 2 0 014 0M18 17a2 2 0 11-4 0 2 2 0 014 0",
  fire: "M12 22c-5 0-8-4-8-8 0-2 1-5 3-7 0 3 1 4 2 4 3-2 4-6 2-9 5 2 9 7 9 12a8 8 0 01-8 8ZM9 20c-1-3 2-5 3-6 0 1 4 3 3 6",
  people:
    "M15 21v-2a5 5 0 00-5-5H7a5 5 0 00-5 5v2M12 7a4 4 0 11-8 0 4 4 0 018 0M16 4a3 3 0 010 7M18 15q4 1 4 6",
  check: "M5 12l4 4L19 6",
  plus: "M12 5v14M5 12h14",
  next: "M9 6l6 6-6 6",
  prev: "M15 6l-6 6 6 6",
  arrow: "M3 12h18m-7-7 7 7-7 7",
  down: "M6 9l6 6 6-6",
  up: "M6 15l6-6 6 6",
  x: "M6 6l12 12M6 18L18 6",
  play: "M6 4l13 8-13 8z",
  pause: "M8 5v14M16 5v14",
  stop: "M5 5h14v14H5z",
  flag: "M5 22V4q4-3 8-1t7 0v11q-3 2-7 0t-8 1",
  save: "M8 19H6a4 4 0 01-1-8 7 7 0 0114-1 5 5 0 011 9h-3M9 15l3 3 4-5",
  image: "M3 4h18v16H3z M3 16l5-5 4 4 3-3 6 6 M17 8a1 1 0 11-2 0 1 1 0 012 0",
  menu: "M3 6h18M3 12h18M3 18h18",
  copy: "M8 8h13v13H8zM4 16H3V3h13v1",
  dl: "M12 3v12M6 10l6 6 6-6M4 17v4h16v-4",
  expand: "M3 9V3h6M15 3h6v6M3 15v6h6M15 21h6v-6",
  bolt: "M13 2L4 14h7l-1 8 10-12h-8z",
  link: "M4 17v3h15v-7M4 18L19 3M10 3h9v9",
  cal: "M3 5h18v16H3zM7 3v4M17 3v4M3 10h18M7 15h3",
  book: "M4 3h12l4 4v14H4zM8 11h8M8 15h6M15 3v5h5",
  star: "M12 2l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z",
  clock: "M21 12a9 9 0 11-18 0 9 9 0 1118 0M12 7v5l4 2",
  bulb: "M9 21h6M9 17c0-4-4-4-4-9a7 7 0 0114 0c0 5-4 5-4 9z",
  trash: "M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7",
  eye: "M2 12q10-16 20 0-10 16-20 0M15 12a3 3 0 11-6 0 3 3 0 016 0",
  target: "M20 12a8 8 0 11-8-8M16 12a4 4 0 11-4-4M12 12l9-9M17 3v4h4",
  wave: "M2 11v2M6 7v10M10 3v18M14 6v12M18 8v8M22 11v2",
  undo: "M9 5l-6 6 6 6M4 11h10q6 0 6 8",
  redo: "M15 5l6 6-6 6M20 11H10q-6 0-6 8",
  loop: "M4 10a8 8 0 11.6 6M4 4v6h6",
  box: "M12 2L2 7v10l10 5 10-5V7zM2 7l10 5 10-5m-10 5v10",
};
const I = (k) =>
  '<svg class="ic" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  icons[k] +
  '"/></svg>';
function B(a, t, i = "", cls = "", title = "") {
  return (
    '<button type="button" class="' +
    cls +
    '" data-a="' +
    esc(a) +
    '" ' +
    (title
      ? 'aria-label="' + esc(title) + '" title="' + esc(title) + '"'
      : "") +
    ">" +
    (i ? I(i) : "") +
    t +
    "</button>"
  );
}
const Q = (a, i, t) => B(a, "", i, "ghost square", t),
  bar = (q, c = "var(--red)") =>
    '<span class="bar"><i style="width:' +
    clamp(q || 0, 0, 100) +
    "%;--c:" +
    c +
    '"></i></span>',
  lab = (t) => '<div class="label">' + t + "</div>",
  pill = (t) => '<span class="pill">' + t + "</span>",
  empty = (t) => '<p class="sub">' + t + "</p>";
function card(i, t, v, f, c = "var(--red)", a = "") {
  const tag = a ? "button" : "div";
  return (
    "<" +
    tag +
    ' class="stat" ' +
    (a ? 'data-a="' + a + '"' : "") +
    ' style="--c:' +
    c +
    '"><div class="row"><span class="ico">' +
    I(i) +
    "</span>" +
    t +
    (a ? '<span class="right">' + I("next") + "</span>" : "") +
    "</div><strong>" +
    v +
    '</strong><div class="foot">' +
    f +
    "</div></" +
    tag +
    ">"
  );
}
let toastID;
function toast(t) {
  clearTimeout(toastID);
  fill("#toast", t);
  $("#toast").className = "show";
  toastID = setTimeout(() => ($("#toast").className = ""), 3500);
}
function modal(t, m) {
  html(
    "#pop",
    '<div class="between"><h2>' +
      t +
      "</h2>" +
      Q("close", "x", "Закрыть") +
      '</div><div class="stack">' +
      m +
      "</div>",
  );
  if (!$("#pop").open) $("#pop").showModal();
}
function closePop() {
  $("#pop").close();
  $("#pop").innerHTML = "";
}
function download(name, content, type = "text/plain;charset=utf-8") {
  let a = document.createElement("a");
  let u = URL.createObjectURL(
    content instanceof Blob ? content : new Blob([content], { type }),
  );
  a.href = u;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 30000);
}
function field(name, id, val = "", attr = "") {
  return (
    "<label>" +
    name +
    '<input autocomplete="off" id="' +
    id +
    '" value="' +
    esc(val) +
    '" ' +
    attr +
    "></label>"
  );
}
const scene = (title = "Новая сцена", text = "", shot = "", sound = "") => ({
  id: uid(),
  title,
  text,
  shot,
  sound,
  ok: false,
  seconds: 0,
});
const steps = [
  "Проверить идею",
  "Написать сценарий",
  "Записать игру",
  "Озвучить сцены",
  "Собрать монтаж",
  "Подготовить обложку",
  "Опубликовать",
];
const screens = [
  "ideas",
  "script",
  "session",
  "voice",
  "cut",
  "cover",
  "release",
];
const projects = () => db.projects,
  current = () => projects().find((x) => x.id === db.active) || projects()[0];
const count = (p) => sum(p.scenes, (s) => words(s.text)),
  estimate = (s) => Math.round((words(s.text) * 60) / db.wpm) + num(s.seconds),
  lengthOf = (p) => sum(p.scenes, estimate),
  progress = (p) =>
    Math.round((100 * p.done.filter(Boolean).length) / steps.length);
function make(title, goal = 8, start = day()) {
  return {
    id: uid(),
    title,
    start,
    goal,
    focus:
      "Начать с одного игрового действия и дать зрителю самому заметить перемену.",
    question: "",
    concept: "",
    scenes: [
      scene("Первые секунды"),
      scene("Правило"),
      scene("Поворот"),
      scene("Финал"),
    ],
    done: steps.map(() => false),
    takes: [],
    marks: [],
    files: [],
    cuts: [],
    titleArt: "",
    stats: {},
    notes: "",
    lesson: "",
    published: "",
    cover: null,
  };
}
function defaults() {
  let p = make("Хардкор без страха", 7);
  p.concept =
    "Зритель написал, что играет под музыку и не хочет вздрагивать от каждого шороха. Я попробую прожить один вечер в хардкоре так, будто мне вообще нечего терять. Что окажется страшнее — умереть или потерять то, что я успел построить?";
  p.question = "Какое место в твоём мире тебе было бы страшнее всего потерять?";
  p.focus =
    "Меньше объяснять голосом. После первого шороха оставить три секунды чистого звука игры.";
  p.titleArt = "А ЕСЛИ НЕ БОЯТЬСЯ?";
  p.scenes = [
    scene(
      "Шорох за спиной",
      "У меня одна жизнь. И сейчас я сделаю то, чего в хардкоре обычно не делаю. Я сниму броню.",
      "Крупно снять пустые слоты брони. За спиной тёмный лес. На шорохе замереть.",
      "Тихо, будто рассказываешь одному другу. Затем оставить звук шагов.",
    ),
    scene(
      "Возражение зрителя",
      "После прошлого ролика мне написали, что можно просто включить музыку и спокойно играть. А я поймал себя на том, что даже дома хожу со щитом.",
      "Показать щит в руке у кровати. Сменить его на цветок.",
      "С лёгкой усмешкой. Дальше впустить музыку.",
    ),
    scene(
      "Один вечер",
      "До заката я хочу успеть построить пирс. Просто потому, что отсюда красиво видно солнце.",
      "В начале показать пустой берег. Запомнить позицию камеры для финала.",
      "Короткие склейки под стук дерева.",
    ),
    scene(
      "Когда музыка стихла",
      "",
      "Оставить первую настоящую реакцию на опасность. Если ничего не произошло, показать, сколько раз оглянулся.",
      "Снять музыку за мгновение до поворота камеры.",
    ),
    scene(
      "Цена одного мира",
      "",
      "Вернуться к первому ракурсу. Чем теперь отличается этот берег?",
      "Без музыки. Сказать только то, что действительно почувствовал.",
    ),
    scene(
      "Вопрос вместо титров",
      p.question,
      "Тот же пирс с другого берега. Оставить место под следующий ролик.",
      "Только вода и один шаг.",
    ),
  ];
  p.scenes[0].seconds = 3;
  p.scenes[5].seconds = 5;
  p.done[0] = true;
  return {
    version: 1,
    active: p.id,
    projects: [p],
    start: day(),
    wpm: 135,
    minutes: 90,
    days: [1, 2, 3, 4, 5, 6],
    sessions: [],
    daily: {},
    role: "Автор",
    unlocked: {},
    subs: [{ date: day(), n: 7, source: "Стартовый снимок канала" }],
    history: [
      {
        title: "МАЙКНРАФТ ХАРДКОР - СКУКОТА",
        url: "https://www.youtube.com/watch?v=fOh3ekHHUgg",
        views: 814,
        time: "8:32",
      },
      {
        title: "ПОЧЕМУ ВЫЖИВАНИЕ ПОСЛЕ МАЙНКРАФТ ХАРДКОРА - СКУКОТА",
        url: "https://www.youtube.com/watch?v=V_LB-kHWaoE",
        views: 45,
        time: "3:55",
      },
    ],
    folder: "",
    watch: false,
    track: true,
    motion: true,
    goal: 50,
  };
}
let db,
  page = "home",
  activeScene = 0,
  live = null,
  rec = null,
  full = false,
  hot = [false, false, false, false],
  busy = false,
  queued = false,
  dirty = false,
  delay,
  version = 0,
  broken = false,
  waitFrom = 0;
function status(t) {
  html(".save", I("save") + t);
}
async function flush() {
  if (busy) {
    queued = true;
    return;
  }
  busy = true;
  queued = false;
  waitFrom = 0;
  const copy = JSON.stringify(db);
  let rev = ++version;
  try {
    const r = await fetch("state?rev=" + rev, { method: "POST", body: copy });
    if (!r.ok) throw Error();
    if (copy === JSON.stringify(db)) {
      dirty = false;
      status("Сохранено");
    }
    broken = false;
  } catch {
    broken = true;
    status("Ошибка записи");
    toast("Сбой сохранения. Сделай резервную копию в настройках.");
  } finally {
    busy = false;
    if (queued) flush();
  }
}
function save(now = false) {
  dirty = true;
  status("Сохраняю…");
  clearTimeout(delay);
  waitFrom ||= Date.now();
  if (now || Date.now() - waitFrom > 1800) flush();
  else delay = setTimeout(flush, 300);
}
window.addEventListener("beforeunload", (e) => {
  if (
    rec ||
    busyAudio ||
    cutting ||
    (dirty && (broken || JSON.stringify(db).length > 26000))
  ) {
    e.preventDefault();
    e.returnValue = "";
  }
});
window.addEventListener("pagehide", () => {
  if (!db) return;
  if (live) {
    live.done = true;
    live.stopped = Date.now();
    live = null;
    dirty = true;
  }
  if (dirty) {
    const body = JSON.stringify(db);
    if (body.length < 30000)
      navigator.sendBeacon("state?rev=" + ++version, body);
  }
  navigator.sendBeacon("bye", "");
});
const ledger = (d = day()) =>
  (db.daily[d] ??= { work: 0, words: 0, voice: 0, edits: 0, marks: 0 });
function changeWord(s, v) {
  const n = words(v) - words(s.text);
  s.text = v;
  let a = ledger();
  a.words += n;
  a.edits++;
  if (live && !live.paused) {
    live.words += n;
    part().words += n;
  }
  save();
}
function dates(n, to = day()) {
  return Array.from({ length: n }, (_, i) => plus(to, i + 1 - n));
}
function cadence() {
  let best = 0,
    chain = 0,
    miss = 0,
    worked = 0,
    rest = 0;
  for (
    let d = db.start;
    d <= day() && span(db.start, d) < 36525;
    d = plus(d, 1)
  ) {
    let x = db.daily[d],
      yes = workedOn(d);
    if (yes) {
      worked++;
      best = Math.max(best, ++chain);
    } else if (d !== day()) {
      if (onPlan(d)) {
        chain = 0;
        miss++;
      } else rest++;
    }
  }
  return { best, chain, miss, worked, rest };
}
const allParts = () => db.sessions.flatMap((x) => x.parts),
  pt = (p) => allParts().filter((x) => x.id === p.id),
  totalWork = (p) => sum(pt(p), (x) => x.work),
  accepted = (p) => sum(p.takes, (t) => (t.best ? t.sec : 0)),
  ready = (p) => sum(p.cuts, (x) => x.sec);
const C = ["#ff465b", "#fcae50", "#b390ff", "#5ddac7", "#69b6ff", "#f989cf"];
const tabs = {
  home: ["Обзор", "home"],
  projects: ["Мои ролики", "folder"],
  calendar: ["Календарь", "cal"],
  ideas: ["Замысел", "bulb"],
  script: ["Сценарий", "pen"],
  lines: ["Реплики", "quote"],
  session: ["Сессия", "timer"],
  voice: ["Озвучка", "mic"],
  cut: ["Монтаж", "clip"],
  room: ["Таймлайн", "play"],
  vault: ["Minecraft", "box"],
  motion: ["3D и титры", "spark"],
  pictures: ["Картинки", "image"],
  gifs: ["GIF-реакции", "image"],
  sounds: ["Звуки", "sound"],
  cover: ["Обложка", "image"],
  brand: ["Стиль канала", "spark"],
  release: ["Выпуск", "flag"],
  stats: ["Статистика", "graph"],
  activity: ["Активность ПК", "pad"],
  rewards: ["Награды", "cup"],
  profile: ["Портфолио", "cup"],
  settings: ["Настройки", "gear"],
};
