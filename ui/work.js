"use strict";
const appNames = {
  lines: "Реплики",
  brand: "Стиль канала",
  script: "Сценарий",
  ideas: "Замысел",
  cut: "Разбор видео",
  cover: "Обложка",
  voice: "Озвучка",
  release: "Выпуск",
  studio: "Студия",
  game: "Minecraft",
  edit: "DaVinci Resolve",
  obs: "OBS",
  ai: "ChatGPT",
  other: "Другое окно",
  idle: "Без ввода",
  manual: "По таймеру",
  gap: "Нет данных",
};
const part = () => last(live.parts),
  remaining = () =>
    live ? Math.max(0, live.paused ? live.left : live.end - Date.now()) : 0;
let source,
  obs = null,
  obsOnline = false,
  recording = false,
  obsSec = 0,
  obsPoll,
  obsAt = 0,
  obsScene = "",
  lastApp = "",
  watching = false,
  focusAt = 0,
  obsTake = "",
  monitor = null;
const originOf = (app) =>
  app === "studio" &&
  [
    "ideas",
    "script",
    "cut",
    "cover",
    "voice",
    "release",
    "brand",
    "lines",
  ].includes(page)
    ? page
    : app;
function segment() {
  let p = current();
  live.parts.push({
    id: p.id,
    start: Date.now(),
    apps: {},
    work: 0,
    words: 0,
    rec: 0,
    overlap: 0,
    talk: 0,
  });
  live.last = Date.now();
  live.project = p.id;
}
async function track() {
  const ts = live && !live.paused ? live.end : 0;
  try {
    await fetch(
      "session?end=" +
        ts +
        "&track=" +
        (db.track ? 1 : 0) +
        "&p=" +
        db.active +
        "&s=" +
        (live?.id || ""),
      { method: "POST" },
    );
    if (db.track && db.watch && db.folder && !!ts !== watching) {
      let r = await fetch("watch", {
        method: "POST",
        body: ts ? db.folder : "",
      });
      watching = r.ok && !!ts;
      if (!r.ok) toast("Не удалось открыть папку записей");
    }
  } catch {
    toast("Нет связи со студией");
  }
}
function startSession(min) {
  if (live) return;
  let ms = clamp(num(min) || db.minutes, 1, 300) * 60000;
  live = {
    id: uid(),
    start: Date.now(),
    end: Date.now() + ms,
    goal: ms / 1000,
    mode: workMode(current().pursuit),
    aim: current().pursuit?.aim?.trim() || "",
    pausedSeconds: 0,
    elapsed: 0,
    words: 0,
    parts: [],
    timeline: [],
    paused: false,
    done: false,
  };
  current().pursuit = { mode: live.mode };
  db.sessions.push(live);
  segment();
  track();
  save(true);
  nav("session");
  toast("Сессия началась · " + Math.round(ms / 60000) + " мин");
}
function addTime(t, category) {
  if (!live || live.paused || t <= live.last) return;
  let until = Math.min(t, live.end),
    d = Math.max(0, until - live.last) / 1000;
  if (!d) return;
  let p = part(),
    kind = category;
  if (d > 12) {
    kind = "gap";
  }
  if (!kind) kind = db.track ? lastApp || "gap" : "manual";
  let f = last(live.timeline),
    active = recording && Date.now() - obsAt < 5000;
  if (
    !f ||
    f.kind !== kind ||
    f.id !== p.id ||
    f.rec !== active ||
    live.last - f.to > 1000
  ) {
    f = { kind, id: p.id, from: live.last, to: until, rec: active };
    live.timeline.push(f);
  } else f.to = until;
  p.apps[kind] = num(p.apps[kind]) + d;
  if (kind !== "gap" && kind !== "idle" && kind !== "other") {
    p.work += d;
    let a = live.last;
    while (a < until) {
      let b = Math.min(
        until,
        new Date(plus(day(a), 1) + "T00:00:00").getTime(),
      );
      if (b <= a) break;
      ledger(day(a)).work += (b - a) / 1000;
      a = b;
    }
  }
  if (active && kind !== "gap") {
    p.rec += d;
    if (kind === "game") p.overlap += d;
  }
  live.elapsed += d;
  live.last = until;
  if (live.elapsed >= live.goal - 0.01 || t >= live.end) {
    finish(true);
    return;
  }
  if (!live.saved || until - live.saved > 6000) {
    live.saved = until;
    save(true);
  }
}
function tick(t, app) {
  if (!live || live.paused) return;
  if (app) {
    lastApp = originOf(app);
    focusAt = t;
  }
  addTime(t, db.track ? (t - focusAt < 5500 ? lastApp : "gap") : "manual");
  if (live) updateClock();
}
function pause() {
  if (!live) return;
  if (!live.paused) {
    tick(Date.now());
    if (!live) return;
    live.breakAt = Date.now();
    live.paused = true;
    live.left = Math.max(0, live.end - Date.now());
    stopMonitor();
  } else {
    live.pausedSeconds += (Date.now() - live.breakAt) / 1000;
    live.paused = false;
    live.end = Date.now() + live.left;
    live.last = Date.now();
    lastApp = "";
    focusAt = 0;
  }
  track();
  save(true);
  render();
  drawPip();
}
function finish(show = true) {
  if (!live) return;
  let s = live;
  live = null;
  stopMonitor();
  s.done = true;
  s.stopped = Date.now();
  if (s.paused) s.pausedSeconds += (s.stopped - s.breakAt) / 1000;
  track();
  save(true);
  if (pipWin) pipWin.close();
  if (show) {
    award();
    render();
    modal(
      "Итоги сессии",
      sessionDetail(s) + B("close", "Готово", "check", "primary"),
    );
  }
}
function switchTo(id, dest) {
  if (rec) return toast("Сначала останови дубль");
  if (!projects().some((p) => p.id === id)) return;
  if (live && !live.paused) tick(Date.now());
  let old = db.active;
  db.active = id;
  activeScene = 0;
  if (live && old !== id) {
    segment();
    track();
    lastApp = "";
    focusAt = 0;
  }
  save();
  nav(dest || page);
}
function updateClock() {
  pipTime();
  let display = live
    ? clock(Math.ceil(remaining() / 1000))
    : clock(($("#sessionMinutes")?.value || db.minutes) * 60);
  fill("#timer", display);
  fill(
    "#quickTime",
    live ? (live.paused ? "Пауза · " : "") + display : "Начать сессию",
  );
  if (live) {
    fill(
      "#liveApp",
      live.paused
        ? "Пауза"
        : !db.track
          ? "Только таймер"
          : appNames[lastApp] || "Определяю окно…",
    );
    fill("#liveWord", fmt(live.words));
    fill("#liveRec", clock(sum(live.parts, (x) => x.rec)));
    fill("#overlap", clock(sum(live.parts, (x) => x.overlap)));
    fill("#liveWork", clock(sum(live.parts, (x) => x.work)));
    let q = $("#timerBar i");
    if (q)
      q.style.width = clamp(100 - remaining() / (10 * live.goal), 0, 100) + "%";
    if ($("#nowApps")) html("#nowApps", usage(live.parts));
    fill("#voiced", clock(sum(live.parts, (x) => x.talk)));
  }
  $$(".obs-status").forEach((x) => {
    x.textContent = obsOnline
      ? recording
        ? "Запись · " + clock(obsSec)
        : "Подключён · запись не идёт"
      : obs
        ? "Соединение…"
        : "Не подключён";
    x.classList.toggle("green", obsOnline);
  });
  fill("#obsScene", obsOnline ? obsScene : "");
  if (monitor)
    fill(
      "#soundState",
      monitor.vad
        ? monitor.speech
          ? "Похоже на речь"
          : "Слушаю…"
        : "Детектор недоступен",
    );
}
function usage(parts) {
  let values = {};
  for (let p of parts)
    for (let [k, v] of Object.entries(p.apps)) values[k] = num(values[k]) + v;
  let all = sum(Object.values(values), (x) => x);
  return (
    Object.entries(values)
      .filter((x) => x[1] > 0.05)
      .sort((a, b) => b[1] - a[1])
      .map(
        ([k, v], i) =>
          '<div class="stack tight"><div class="between"><b>' +
          appNames[k] +
          "</b><small>" +
          clock(v) +
          "</small></div>" +
          bar(
            (100 * v) / all,
            ["idle", "other", "gap"].includes(k) ? "#595d70" : C[i % 6],
          ) +
          "</div>",
      )
      .join("") || empty("Здесь появится время по приложениям.")
  );
}
function sessionDetail(s) {
  return (
    '<div class="between"><b>' +
    dateLabel(day(s.start)) +
    " · " +
    local(s.start) +
    "</b>" +
    pill(clock(s.elapsed) + " из " + clock(s.goal)) +
    "</div>" +
    pursuitReport(s) +
    sessionRibbon(s) +
    s.parts
      .map(
        (x) =>
          '<div class="box stack tight"><h3>' +
          esc(projects().find((p) => p.id === x.id)?.title || "Ролик") +
          '</h3><div class="wrap">' +
          pill(clock(x.work) + " работы") +
          pill(fmt(x.words) + " слов") +
          pill(clock(x.rec) + " OBS") +
          pill(clock(x.overlap) + " OBS + игра") +
          pill(clock(x.talk) + " речи") +
          "</div>" +
          usage([x]) +
          "</div>",
      )
      .join("") +
    "<details><summary>Хронология · " +
    s.timeline.length +
    "</summary>" +
    s.timeline
      .map(
        (x) =>
          '<div class="between entry"><small>' +
          local(x.from) +
          " — " +
          local(x.to) +
          "</small>" +
          appNames[x.kind] +
          (x.rec ? " · REC" : "") +
          "<b>" +
          clock((x.to - x.from) / 1000) +
          "</b></div>",
      )
      .join("") +
    "</details>"
  );
}
function logList(sessions) {
  return sessions.length
    ? sessions
        .slice()
        .reverse()
        .map(
          (x) =>
            '<div class="entry"><span class="ico">' +
            I("timer") +
            '</span><div class="grow"><b>' +
            dateLabel(day(x.start)) +
            " · " +
            local(x.start) +
            (x.mode != null ? " · " + pursuits[workMode(x)][0] : "") +
            "</b><br><small>" +
            esc(
              [
                ...new Set(
                  x.parts.map(
                    (y) => projects().find((p) => p.id === y.id)?.title,
                  ),
                ),
              ].join(" / "),
            ) +
            "</small></div><b>" +
            clock(x.elapsed) +
            "</b>" +
            Q("detail:" + x.id, "next", "Итоги") +
            "</div>",
        )
        .join("")
    : empty("Закончи первую сессию, чтобы увидеть распределение времени.");
}
const markerTitles = ["Сильный кадр", "Смешно", "Переснять", "Для Shorts"];
function mark(index, time = Date.now(), manual = null) {
  let p = current();
  if (manual === null && (!live || live.paused || time < part().start)) return;
  let real = manual === null && recording && Date.now() - obsAt < 5000,
    at =
      manual !== null
        ? manual
        : real
          ? Math.max(0, obsSec + (time - obsAt) / 1000)
          : live.elapsed + Math.max(0, (time - live.last) / 1000);
  p.marks.push({
    id: uid(),
    time,
    sec: Math.round(at * 100) / 100,
    kind: index,
    name: markerTitles[index],
    source: manual !== null ? "Видео" : real ? "OBS" : "Таймер",
    take: manual !== null ? mediaName || "Видео" : real ? obsTake : live.id,
    scene: real ? obsScene : "",
  });
  ledger().marks++;
  save();
  award();
  toast(markerTitles[index] + " · " + clock(at));
  html("#marks", marksList(p));
  fill("#markNum", p.marks.length);
}
function marksList(p) {
  return p.marks.length
    ? p.marks
        .slice()
        .reverse()
        .map(
          (m, i) =>
            '<div class="entry"><button class="mini mono" data-a="seek:' +
            m.id +
            '">' +
            clock(m.sec) +
            '</button><div class="grow"><input class="clean" aria-label="Подпись метки" data-mark="' +
            m.id +
            '" value="' +
            esc(m.name) +
            '"><small>' +
            esc(m.source) +
            " · " +
            dateLabel(day(m.time)) +
            " " +
            local(m.time) +
            " " +
            esc(m.scene) +
            "</small></div>" +
            Q("delmark:" + m.id, "x", "Удалить метку") +
            "</div>",
        )
        .join("")
    : empty(
        "Метки сохранятся здесь. Во время игры используй сочетания клавиш.",
      );
}
function markButtons() {
  return (
    '<div class="duo">' +
    markerTitles
      .map((t, i) =>
        B(
          "mark:" + i,
          t + (hot[i] ? "<kbd>Ctrl Alt F" + (i + 6) + "</kbd>" : ""),
          ["star", "bolt", "flag", "clip"][i],
          "mini",
        ),
      )
      .join("") +
    "</div>"
  );
}
function eventStream() {
  source = new EventSource("events");
  source.onmessage = ({ data }) => {
    let e = JSON.parse(data);
    if (!e) {
      if (live && !live.paused && !db.track) tick(Date.now());
      return;
    }
    if (Array.isArray(e)) {
      hot = e;
      if ($("#markPad")) html("#markPad", markButtons());
      return;
    }
    if (
      e.Link &&
      (!live || e.Link.Session !== live.id || e.Link.Project !== db.active)
    )
      return;
    if (e.Type === "lost") {
      watching = false;
      toast("Папка записей недоступна");
      return;
    }
    if (e.Type === "focus" && live && !live.paused && e.Time >= part().start)
      tick(e.Time, e.Name);
    if (e.Type === "key" && e.Time > Date.now() - 5000)
      mark(e.Size - 1, e.Time);
    if (["start", "end"].includes(e.Type) && live && !live.paused && watching) {
      let f = projects()
        .flatMap((p) => p.files)
        .find((x) => x.path === db.folder && x.name === e.Name);
      if (!f) {
        f = { name: e.Name, path: db.folder, start: e.Time };
        current().files.push(f);
      }
      f.size = e.Size;
      f.finish = e.Type === "end" ? e.Time : 0;
      save();
      html("#files", fileList(current()));
    }
  };
  source.onerror = () => {
    lastApp = "";
    if (live) toast("Проверяю связь со студией…");
  };
}
const hash64 = async (s) =>
  btoa(
    String.fromCharCode(
      ...new Uint8Array(
        await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)),
      ),
    ),
  );
function disconnect() {
  clearInterval(obsPoll);
  let old = obs;
  obs = null;
  if (old) {
    old.onclose = null;
    old.close();
  }
  recording = false;
  obsOnline = false;
  obsScene = "";
  updateClock();
  fill("#obsBtn", "Подключить OBS");
}
function connect(pass) {
  disconnect();
  let ws = (obs = new WebSocket("ws://127.0.0.1:4455", "obswebsocket.json"));
  let send = (op, d) => {
    if (ws.readyState === 1) ws.send(JSON.stringify({ op, d }));
  };
  let query = () => {
    send(6, { requestType: "GetRecordStatus", requestId: "rec" });
    send(6, { requestType: "GetCurrentProgramScene", requestId: "scene" });
  };
  ws.onmessage = async (e) => {
    try {
      let { op, d } = JSON.parse(e.data);
      if (ws !== obs) return;
      if (op === 0) {
        let a = d.authentication,
          hello = { rpcVersion: 1, eventSubscriptions: 64 };
        if (a)
          hello.authentication = await hash64(
            (await hash64(pass + a.salt)) + a.challenge,
          );
        pass = "";
        send(1, hello);
      }
      if (op === 2) {
        obsOnline = true;
        query();
        obsPoll = setInterval(query, 1250);
        fill("#obsBtn", "Отключить OBS");
        toast("OBS подключён");
      }
      if (op === 5 && d.eventType === "RecordStateChanged") query();
      if (op === 7 && d.requestId === shotRequest) receiveFrame(d);
      if (op === 7 && d.requestStatus.result) {
        let a = d.responseData;
        if (d.requestId === "scene") obsScene = a.currentProgramSceneName;
        if (d.requestId === "rec") {
          let prev = recording;
          recording = a.outputActive && !a.outputPaused;
          if (
            a.outputActive &&
            (!obsTake || a.outputDuration / 1000 < obsSec - 2)
          )
            obsTake = uid();
          if (!a.outputActive) obsTake = "";
          obsSec = a.outputDuration / 1000;
          obsAt = Date.now();
          if (prev !== recording && live) tick(Date.now());
          updateClock();
        }
      }
    } catch {
      disconnect();
      toast("Ошибка связи с OBS");
    }
  };
  ws.onclose = (e) => {
    if (ws !== obs) return;
    disconnect();
    toast(
      e.code === 4009
        ? "Проверь пароль OBS"
        : "OBS недоступен. Проверь WebSocket и порт 4455.",
    );
  };
  setTimeout(() => {
    if (ws === obs && !obsOnline) {
      disconnect();
      toast("OBS не ответил");
    }
  }, 9000);
}
function obsDialog() {
  if (obs) {
    disconnect();
    return;
  }
  modal(
    "Подключение OBS",
    "<p>В OBS Studio открой «Сервис → Настройки сервера WebSocket». Включи сервер с паролем на порту 4455. Приложение читает статус записи и имя текущей сцены с этого компьютера.</p>" +
      field("Пароль WebSocket", "password", "", 'type="password"') +
      "<small>Пароль используется при подключении и не сохраняется. Функция проверки кадра отдельно запрашивает разовый снимок по кнопке.</small>" +
      B("connect", "Подключить", "link", "primary"),
  );
}
function obsBox() {
  return (
    '<section class="box stack tight"><div class="between"><h3>OBS Studio</h3><span class="obs-status sub"></span></div><b id="obsScene"></b><small>Совпадение активной игры и записи не гарантирует, что OBS захватил нужное окно. Проверь предпросмотр в OBS.</small><button data-a="obs" id="obsBtn">' +
    (obs ? "Отключить" : "Подключить") +
    " OBS</button>" +
    B("obsPreview", "Проверить кадр", "eye", "mini") +
    "</section>"
  );
}
function sessionView(p) {
  let entry = live
    ? '<div class="wrap">' +
      B(
        "pause",
        live.paused ? "Продолжить" : "Пауза",
        live.paused ? "play" : "pause",
        "primary",
      ) +
      B("extend", "+5 мин", "plus", "mini") +
      B("stop", "Завершить", "stop") +
      B(
        "pip",
        '<span id="pipLabel">' +
          (pipWin ? "Закрыть мини-окно" : "Мини-окно") +
          "</span>",
        "expand",
      ) +
      "</div><small>Плавающее окно со сценами может попасть в запись при захвате всего экрана.</small>"
    : '<div class="wrap">' +
      [25, 50, 90]
        .map((t) => B("minutes:" + t, t + " мин", "", "mini"))
        .join("") +
      '<input style="width:82px" aria-label="Минуты" id="sessionMinutes" type="number" min="1" max="300" value="' +
      (p.pursuit?.minutes ?? db.minutes) +
      '"></div>' +
      B("start", "Начать сессию", "play", "primary");
  return (
    projectBar(p) +
    '<div class="cols"><div class="stack"><div class="box panel stack sessionBase">' +
    pursuitView(p) +
    '<div class="center stack sessionClock">' +
    lab(live ? '<span id="liveApp">Сессия</span>' : "Время на ролик") +
    '<div class="dial18"><div class="timer" id="timer"></div></div><div id="timerBar">' +
    bar(0) +
    "</div>" +
    entry +
    (!live
      ? "<small>" +
        (db.track
          ? "Во время сессии определяются активные программы. После 10 секунд без ввода время отмечается как простой."
          : "Учёт только по таймеру. Паузы исключаются.") +
        "</small>"
      : '<div class="wrap">' +
        pill('<b id="liveWork"></b> работы') +
        pill('<b id="liveWord"></b> слов') +
        pill('<b id="liveRec"></b> OBS') +
        pill('<b id="overlap"></b> OBS + игра') +
        "</div>") +
    '</div></div><div class="box stack"><div class="between"><h2>Метки для монтажа</h2>' +
    B("nav:cut", "Все метки", "next", "plain") +
    "</div><small>" +
    (live
      ? "Метка берёт таймкод записи OBS при подключении. Иначе используется таймер сессии."
      : "Запусти сессию. Если сочетание занято, останутся кнопки в студии.") +
    '</small><div id="markPad">' +
    markButtons() +
    '</div><div id="marks">' +
    marksList(p) +
    '</div></div></div><div class="stack">' +
    (live
      ? '<label class="box stack tight">С чего продолжить<input data-after="' +
        live.id +
        '" maxlength="160" placeholder="Например, вырезать паузу в первой сцене" value="' +
        esc(live.next) +
        '"></label>'
      : "") +
    obsBox() +
    (live
      ? '<div class="box stack"><h3>Активность</h3><div id="nowApps" class="stack"></div><div class="line"></div><div class="between"><b id="soundState">Микрофон выключен</b><time id="voiced"></time></div>' +
        B(
          "monitor",
          monitor ? "Выключить микрофон" : "Считать время речи",
          "mic",
        ) +
        "<small>Локальный детектор речи. Показывает примерное время разговора. Не сохраняет звук и не распознаёт слова. Может реагировать на голос из колонок.</small></div>"
      : "") +
    '<div class="box"><h3>Последние сессии</h3>' +
    logList(db.sessions.filter((x) => x.done).slice(-4)) +
    "</div></div></div>"
  );
}
setInterval(() => {
  if (live && !live.paused && (!db.track || Date.now() - focusAt > 5000))
    tick(Date.now());
  if (live || obs) updateClock();
}, 500);
