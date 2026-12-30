"use strict";
const ForgeTwo = (() => {
  const keys = ["sequence2", "chat2"],
    inStudio = () => keys.includes(page),
    copy = structuredClone;
  const tm = (t) =>
    [Math.floor(t / 60), Math.floor(t % 60)].map(pad).join(":") +
    "." +
    pad(Math.floor(t * 30 + 0.00001) % 30);
  const fname = (m) => m?.name || "Нет файла",
    url = (id) => "media2/" + id;
  const act = (id, text = "", icon = "", cls = "", title = "") =>
    `<button type="button" class="${cls}" data-two="${esc(id)}" title="${esc(title || text)}" aria-label="${esc(title || text)}">${icon ? I(icon) : ""}${esc(text)}</button>`;
  const mini = (key, icon, tip) => act(key, "", icon, "fIcon", tip);
  const pick = (data, value, options) =>
    `<select aria-label="${data}" ${data}>${Object.entries(options)
      .map(
        ([v, t]) =>
          `<option value="${esc(v)}" ${String(value) === v ? "selected" : ""}>${esc(t)}</option>`,
      )
      .join("")}</select>`;
  const formats = { wide: "16:9", vertical: "9:16", square: "1:1" },
    looks = {
      normal: "Оригинал",
      mono: "Чёрно-белый",
      warm: "Тепло",
      cool: "Холод",
      contrast: "Контраст",
    };
  const groups = [
    ["Студия", ["home", "projects", "calendar", "session"]],
    ["Производство", ["sequence2", "chat2", "room", "voice"]],
    ["Подготовка", ["ideas", "script", "lines", "series18"]],
    ["Графика", ["world17", "actor", "goals", "motion", "shelf17", "cut"]],
    ["Медиатека", ["vault", "sounds", "pictures", "gifs"]],
    ["Выпуск", ["cover", "brand", "release"]],
    ["Аналитика", ["stats", "retention18", "activity", "rewards", "profile"]],
  ];
  function navigation() {
    document.body.classList.toggle("thinSide", !!db.thinSide);
    const link = (k) =>
      B(
        "nav:" + k,
        `<span>${tabs[k][0]}</span>`,
        tabs[k][1],
        page === k ? "on" : "",
        tabs[k][0],
      );
    const pin = (db.shortcuts || [])
      .filter((k) => Object.hasOwn(tabs, k))
      .slice(0, 5);
    return (
      groups
        .map(([n, list], i) => {
          const entries = list.map(link).join("");
          if (i === 0)
            return (
              entries +
              (pin.length
                ? '<div class="navtitle">Избранное</div>' +
                  pin.map(link).join("")
                : "")
            );
          if (i === 1) return '<div class="navtitle">' + n + "</div>" + entries;
          return `<details ${db.thinSide || list.includes(page) ? "open" : ""}><summary>${I(tabs[list[0]][1])}${n}</summary>${entries}</details>`;
        })
        .join("") +
      '<div class="navEnd">' +
      link("settings") +
      "</div>"
    );
  }
  function top() {
    return `<button id="fQueue" data-a="forge_queue" title="Очередь рендера" ${queue.length ? "" : "hidden"}>${I("dl")}<span>${queue.length}</span></button><button class="fProject" data-a="desk_map" title="Выбрать проект">${I("folder")}<span>${esc(current().title)}</span>${I("down")}</button>`;
  }
  function home(p) {
    const m = p.forge2,
      n = m?.edit.clips.length || 0;
    return `<div class="fHome">
 <section class="fBanner ${db.deskActor || db.theme === "classic" ? "fActor" : ""}"><div class="fLead">
 <div>${I("folder")} ${p.published ? "Опубликовано" : "В работе"}<i></i>${p.goal} мин<i></i>${progress(p)}% готово</div>
 <h2>${esc(p.title)}</h2>
 <p>${esc(p.focus || p.concept?.slice(0, 145) || "Начни со сценария или перенеси запись в монтажную.")}</p>
 <div class="fLaunch">${B("nav:sequence2", n ? "Продолжить монтаж" : "Открыть монтажную", "play", "primary")}${B("nav:chat2", "ИИ-режиссёр", "spark")}${Q("edit", "pen", "Параметры ролика")}${Q("desk_art", "image", "Сменить фон")}</div></div>
 <button class="dCharacter" data-a="desk_skin"><canvas id="deskActor" width="640" height="640"></canvas></button></section>
 <div class="fToday">${deskDay()}</div>
 <div class="fPath"><div class="between"><h2>Путь выпуска</h2>${B("nav:projects", "Все ролики", "folder", "ghost mini")}</div><div>${steps.map((s, i) => B("nav:" + (i === 4 ? "sequence2" : screens[i]), `<i>${p.done[i] ? I("check") : pad(i + 1)}</i><span>${s}</span>`, "", p.done[i] ? "passed" : i === p.done.findIndex((v) => !v) ? "nextStep" : "")).join("")}</div></div>
 <section class="fProduction"><div class="between"><h2>Материалы проекта</h2>${B("nav:sequence2", "Импорт", "plus", "mini")}</div>
 ${[
   ["script", "Сценарий", count(p) + " слов · " + tm(lengthOf(p))],
   ["voice", "Записи голоса", p.takes.length + " дубл."],
   ["room", "Студия сцен", (p.fx?.length || 0) + " слоёв"],
   ["sequence2", "Монтажная", n + " клип. · " + tm(m ? total(m.edit) : 0)],
   ["chat2", "Диалог с режиссёром", (m?.chat.length || 0) + " сообщ."],
 ]
   .map(([k, t, d]) =>
     B(
       "nav:" + k,
       "<strong>" + t + "</strong><span>" + d + "</span>" + I("next"),
       tabs[k][1],
     ),
   )
   .join("")}</section>
 <div class="stack">${deskGoalPlan(p)}${deskCampaign(p)}<section class="box stack"><div class="between"><h2>Активность на ПК</h2>${Q("nav:activity", "graph", "Отчёт")}</div><div id="deskPC">${pcIndicator()}</div></section>${xpBadge()}</div>
 <section class="fInsert"><div class="between"><h2>Вставки для монтажа</h2><div class="tools">${B("nav:vault", "Коллекция", "box", "ghost mini")}${Q("desk_scroll:-1", "prev", "Назад")}${Q("desk_scroll:1", "next", "Вперёд")}</div></div><div class="dRoll">${deskRoll()}</div></section>
 <div class="stack">${stepsView(p)}</div></div>`;
  }
  const blank = () => ({
    clips: [],
    audio: [],
    titles: [],
    captions: {},
    subs: true,
    format: "wide",
    fit: false,
    hd: false,
  });
  const model = (p) =>
    (p.forge2 ??= {
      edit: blank(),
      media: [],
      chat: [],
      versions: [],
      markers: [],
    });
  const fresh = () => ({
    pos: 0,
    tab: "bin",
    sel: 0,
    track: "clips",
    zoom: 1,
    undo: [],
    redo: [],
    filter: "",
    draft: "",
    scope: "all",
    density: 12,
    depth: "quick",
    script: false,
    hideChat: false,
    auto: false,
    autonomous: false,
    interval: 2,
    budget: 0,
    autoExport: false,
  });
  const states = new WeakMap();
  let state,
    project,
    doc,
    edit,
    mount,
    raf,
    playing = false,
    controller,
    source,
    preview,
    sounds = [];
  const frames = (c) =>
      Math.max(1, Math.round((c.freeze || (c.b - c.a) / c.speed) * 30)),
    len = (c) => frames(c) / 30;
  const base = (i, e = edit) => sum(e.clips.slice(0, i), frames) / 30,
    total = (e = edit) => base(e.clips.length, e);
  const find = (id) => doc.media.find((m) => m.id === id);
  const chosen = () => edit[state.track][state.sel],
    start = (c, i) => c.at ?? base(i);
  const running = () => mount?.isConnected;
  function editSnapshot() {
    return {
      edit: copy(edit),
      markers: copy(doc.markers),
      track: state.track,
      sel: state.sel,
      pos: state.pos,
    };
  }
  function change(cb) {
    stop();
    state.undo.push(editSnapshot());
    if (state.undo.length > 35) state.undo.shift();
    state.redo = [];
    cb();
    doc.edit = edit;
    save();
    refresh();
  }
  function undo(redo = false) {
    stop();
    const a = redo ? state.redo : state.undo,
      b = redo ? state.undo : state.redo;
    if (!a.length) return;
    b.push(editSnapshot());
    const v = a.pop();
    doc.edit = edit = v.edit;
    if (v.markers) doc.markers = v.markers;
    Object.assign(state, { pos: v.pos, sel: v.sel, track: v.track });
    save();
    refresh();
  }
  function locate(t) {
    let f = Math.max(0, Math.floor(t * 30 + 0.00001));
    for (let i = 0; i < edit.clips.length; i++) {
      const c = edit.clips[i];
      if (f < frames(c) || i === edit.clips.length - 1)
        return [c, Math.min(f, frames(c) - 1) / 30, i];
      f -= frames(c);
    }
    return [];
  }
  function select(track, i, inspect = true) {
    state.sel = i;
    state.track = track;
    const c = chosen();
    if (!c) return;
    if (inspect) state.tab = "props";
    state.pos = start(c, i);
    refresh();
  }
  function initial(m) {
    const c = { src: m.id, a: 0, b: m.duration, volume: 1, fade: 0 };
    return m.kind === "audio"
      ? { ...c, at: state?.pos || 0, duck: false }
      : { ...c, zoom: 1, x: 0.5, speed: 1, freeze: 0, look: "normal" };
  }
  function insert(m) {
    const k = m.kind === "audio" ? "audio" : "clips";
    change(() => {
      const i = edit[k].push(initial(m)) - 1;
      state.sel = i;
      state.track = k;
      state.pos = start(chosen(), i);
    });
  }
  function view(p) {
    project = p;
    doc = model(p);
    edit = doc.edit;
    if (!states.has(p)) states.set(p, fresh());
    state = states.get(p);
    return `<section id="forge2" class="${page === "chat2" ? "fDirector" : ""}">
 <div class="fHead"><div>${act("add", "Импорт", "plus", "primary")}<input hidden multiple type="file" id="fFiles" accept="video/*,audio/*,image/png,image/jpeg,image/webp,.mkv">${mini("undo", "undo", "Отменить · Ctrl Z")}${mini("redo", "redo", "Вернуть · Ctrl Y")}${act("versions", "Версии", "clock")}${mini("mark", "flag", "Метка · M")}</div>
 <div>${pick('data-pref="format"', edit.format, formats)}${pick('data-pref="fit"', String(edit.fit), { false: "Заполнить", true: "Вписать" })}${pick('data-pref="hd"', String(edit.hd), { false: "720p", true: "1080p" })}${act("render", "Экспорт MP4", "dl", "primary")}${mini("more", "menu", "Другие действия")}</div></div>
 <div class="fBody">
 <section class="fLeft"><div class="fTabs"></div><div class="fLibrary"></div></section>
 <section class="fPlayer">
 <div class="fStage"><video id="fVideo" playsinline preload="auto"></video><img id="fStill" hidden><div id="fOverlay"><b></b><span></span></div>
 <div class="fEmpty">${I("clip")}<h2>Добавь запись</h2><p>Перетащи видео, фото или звук сюда</p>${act("add", "Выбрать файлы", "folder")}${B("nav:room", "Создать сцену", "box", "ghost")}</div></div>
 <div class="fControls"><span id="fTime"></span>${mini("prev", "prev", "Кадр назад")}${mini("play", "play", "Смотреть · Пробел")}${mini("next", "next", "Кадр вперёд")}<span id="fEnd"></span>${mini("full", "expand", "На весь экран")}${mini("chat", "spark", "Показать или скрыть чат")}</div>
 </section>
 <aside class="fChat"><div class="fChatHead">${I("spark")}<b>ИИ-режиссёр</b>${Q("nav:" + (page === "chat2" ? "sequence2" : "chat2"), page === "chat2" ? "clip" : "expand", page === "chat2" ? "В монтажную" : "Развернуть чат")}${mini("clear", "trash", "Очистить чат")}</div>
 <div class="fMessages"></div><div class="fCompose">
 <div class="fContext">${pick('id="fScope"', state.scope, { all: "Видео и фото", one: "Текущий клип", text: "Без кадров" })}${pick('id="fDensity"', state.density, { 6: "6 кадров", 12: "12 кадров", 24: "24 кадра", 48: "48 кадров", 0: "По всей длине" })}</div>
 <div class="fContext"><select id="fDepth" title="Анализ на компьютере"><option value="quick">По интервалам</option><option value="motion">По движению и звуку</option><option value="speech">С распознаванием речи</option></select><label title="Приложить сценарий проекта"><input id="fScript" type="checkbox" ${state.script ? "checked" : ""}> Сценарий</label></div>
 <textarea id="fAsk" rows="2" maxlength="30000" placeholder="Что сделать с роликом?">${esc(state.draft)}</textarea>
 <div class="fSend"><label><input id="fAuto" type="checkbox" ${state.auto ? "checked" : ""}> Применять сразу</label>${act("directorSetup", "Режим", "gear", "d21Mode", "Настроить автономный режим")}${mini("send", "arrow", "Отправить · Ctrl Enter")}</div>
 <small><b id="d21Estimate"></b>В Codex уйдут запрос, история, монтаж, выбранные кадры, субтитры и отмеченный сценарий.</small>
 </div></aside></div>
 <div class="fBottom"><div class="fTools">${act("split", "Разрезать", "clip", "", "B")}${mini("duplicate", "copy", "Дубликат · Ctrl D")}${mini("freeze", "pause", "Стоп-кадр на 2 секунды")}${mini("left", "prev", "Сдвинуть влево")}${mini("right", "next", "Сдвинуть вправо")}${mini("delete", "trash", "Удалить · Delete")}${act("title", "Текст", "pen")}${act("scan", "Моменты", "bolt")}${act("speech", "Речь", "mic")}<div class="grow"></div>${mini("fit", "grid", "Вместить монтаж")}<input aria-label="Масштаб" id="fZoom" type="range" min="1" max="25" step=".25" value="${state.zoom}"></div>
 <div class="fScroll"><div class="fTracks"></div></div></div>
 <div class="fStatus"><span id="fInfo"></span><progress hidden max="100"></progress>${act("cancel", "Отмена", "x")}${B("folder", "Папка данных", "folder", "ghost mini")}</div>
 </section>`;
  }
  function info(text, pct) {
    if (!running()) return;
    $("#fInfo").title = text;
    fill("#fInfo", text);
    if ($("#fThinking")) fill("#fThinking span", text);
    const bar = $(".fStatus progress");
    bar.hidden = pct == null;
    if (pct != null) bar.value = pct;
  }
  function refresh() {
    if (!running()) return;
    stop();
    state.pos = clamp(state.pos, 0, total());
    state.sel = clamp(state.sel, 0, Math.max(0, edit[state.track].length - 1));
    mount.classList.toggle("fNoChat", state.hideChat && page !== "chat2");
    for (const el of $$("#forge2 [data-pref]"))
      el.value = String(edit[el.dataset.pref]);
    for (const k of ["undo", "redo"])
      $('button[data-two="' + k + '"]').disabled = !state[k].length;
    $(".fStage").style.setProperty(
      "--ratio",
      { wide: "16/9", vertical: "9/16", square: "1/1" }[edit.format],
    );
    $("#fVideo").style.objectFit = $("#fStill").style.objectFit = edit.fit
      ? "contain"
      : "cover";
    $(".fEmpty").hidden = !!edit.clips.length;
    fill("#fEnd", tm(total()));
    library();
    timeline();
    seek(state.pos);
    estimate21();
    messages();
    if (!controller && !queue.length)
      info(
        doc.notice ||
          "30 кадр/с   ·   " +
            edit.clips.length +
            " клип.   ·   " +
            doc.media.length +
            " в медиатеке",
      );
  }

  function library() {
    html(
      ".fTabs",
      [
        ["bin", "Файлы"],
        ["props", "Свойства"],
        ["words", "Речь"],
      ]
        .map(([k, t]) => act("tab:" + k, t, "", state.tab === k ? "fOn" : ""))
        .join(""),
    );
    const r = $(".fLibrary"),
      c = chosen(),
      media = find(c?.src),
      m = find(locate(state.pos)[0]?.src);
    if (state.tab === "bin") {
      r.innerHTML = `<input id="fFilter" type="search" placeholder="Поиск по файлам" value="${esc(state.filter)}"><div class="fFiles"></div>
 <div class="fBinEnd">${act("add", "Добавить файлы", "plus")}${act("takes", "Дубли озвучки", "mic")}${B("nav:room", "Студия сцен", "box", "ghost mini")}<small>Копии остаются в Forge\\Media2. Перетаскивай файлы на шкалу или нажми на название.</small></div>`;
      fileList();
      return;
    }
    if (state.tab === "words") {
      const rows = edit.captions[m?.id] || [];
      r.innerHTML = `<div class="fWords">${act("speech", "Распознать речь", "mic")}${act("caption", "Добавить фразу", "plus")}
 <label><input id="fSubs" type="checkbox" ${edit.subs ? "checked" : ""}> Субтитры в видео</label>
 ${act("srt", "Сохранить SRT", "dl")}${act("silence", "Убрать паузы", "wave")}<small>Фразы текущего исходника. Изменения видны во всех его клипах.</small>
 ${rows.map((x, i) => `<div><div class="between">${act("word:" + i, tm(x.a), "play")}${mini("delword:" + i, "trash", "Удалить фразу")}</div><textarea data-word="${i}" rows="2">${esc(x.text)}</textarea></div>`).join("")}</div>`;
      return;
    }
    if (!c) {
      r.innerHTML = "<small>Выбери фрагмент на таймлайне.</small>";
      return;
    }
    const input = (key, title, min, max, step = 0.01) =>
      `<label>${title}<input type="number" step="${step}" min="${min}" max="${max}" data-edit="${key}" value="${+c[key].toFixed(3)}"></label>`;
    r.innerHTML = `<div class="fProps"><b>${esc(media?.name || "Титр")}</b>
 ${"at" in c ? input("at", "Старт, с", 0, 21600) : ""}
 ${
   state.track === "titles"
     ? `<textarea data-edit="text" maxlength="240">${esc(c.text)}</textarea>${input("duration", "Длина, с", 0.1, 21600)}`
     : input("a", "Вход, с", 0, c.b - 0.05) +
       input(
         "b",
         "Выход, с",
         c.a + 0.05,
         media?.kind === "image" ? 3600 : media?.duration || 21600,
       ) +
       input("volume", "Громкость", 0, 1, 0.05) +
       input("fade", "Затухание, с", 0, 5, 0.1) +
       (state.track === "clips"
         ? input("speed", "Скорость", 0.25, 4, 0.25) +
           input("zoom", "Зум", 1, 3, 0.1) +
           input("x", "Фокус X", 0, 1, 0.05) +
           pick('data-edit="look"', c.look, looks) +
           (c.freeze ? input("freeze", "Замер, с", 0.1, 60) : "")
         : '<label>Приглушать под звук видео<input data-edit="duck" type="checkbox" ' +
           (c.duck ? "checked" : "") +
           "></label>")
 }
 ${c.why ? "<small>" + esc(c.why) + "</small>" : ""}${act("delete", "Удалить", "trash")}</div>`;
  }
  function fileList() {
    html(
      ".fFiles",
      doc.media
        .map((m, i) =>
          !m.name.toLowerCase().includes(state.filter.toLowerCase())
            ? ""
            : `<div class="fFile"><button data-two="insert:${i}" draggable="true" data-media="${i}" title="${esc(m.name)}">${m.thumb ? `<img src="${esc(m.thumb)}">` : I(m.kind === "audio" ? "wave" : "image")}<span>${esc(m.name)}<small>${tm(m.duration)} ${m.width ? " · " + m.width + "×" + m.height : ""}</small></span></button>${mini("unlist:" + i, "x", "Убрать из медиатеки проекта")}</div>`,
        )
        .join("") || "<small>Нет файлов</small>",
    );
  }
  function timeline() {
    const t = total(),
      div = $(".fTracks"),
      width = Math.max(1, $(".fScroll").clientWidth - 2) * state.zoom;
    div.style.width = width + "px";
    const pos = (a) => (100 * a) / (t || 1);
    const interval =
      [
        1 / 30,
        0.1,
        0.25,
        0.5,
        1,
        2,
        5,
        10,
        15,
        30,
        60,
        120,
        300,
        600,
        1800,
        3600,
      ].find((v) => (v * width) / Math.max(0.01, t) > 76) || 3600;
    div.innerHTML =
      `<div class="fRule">${Array.from({ length: Math.ceil(t / interval) }, (_, i) => `<span style="left:${pos(i * interval)}%">${tm(i * interval)}</span>`).join("")}${doc.markers.map((x, i) => (x.at <= t ? `<button data-two="jump:${i}" title="${esc(x.name)}" style="left:${pos(x.at)}%">${I("flag")}</button>` : "")).join("")}</div>` +
      ["titles", "clips", "audio"]
        .map((k, j) => {
          const rows = [];
          let lastEnd = 0;
          const items = edit[k]
            .map((c, i) => {
              const a = k === "clips" ? lastEnd : c.at,
                d =
                  k === "titles"
                    ? c.duration
                    : k === "audio"
                      ? c.b - c.a
                      : len(c);
              lastEnd = a + d;
              let level = rows.findIndex((x) => x <= a + 0.000001);
              if (level < 0) level = rows.length;
              rows[level] = a + d;
              const m = find(c.src),
                text = k === "titles" ? c.text : fname(m),
                sel = k === state.track && state.sel === i;
              const wave = m?.wave;
              return `<button class="fBar ${sel ? "fSelected" : ""}" data-two="select:${k}:${i}" data-index="${i}" draggable="${k === "clips"}" title="${esc(text)} · ${tm(d)}" style="left:${pos(a)}%;width:${pos(d)}%;top:${level * 33 + 2}px">${j === 1 && m?.thumb ? `<img src="${esc(m.thumb)}">` : ""}<span>${esc(text)}${c.speed && c.speed !== 1 ? " ×" + c.speed : ""}${c.freeze ? " ❙❙" : ""}</span>${wave?.length ? `<svg viewBox="0 0 100 24" preserveAspectRatio="none"><path d="${Array.from({ length: 100 }, (_, x) => "M" + x + " 24v-" + (wave[Math.floor(((c.a + ((c.b - c.a) * x) / 100) / m.duration) * wave.length)] * 0.22 || 0)).join("")}"/></svg>` : ""}</button>`;
            })
            .join("");
          return `<div class="fLane fLane${j}" style="height:${j === 1 ? 52 : Math.max(1, rows.length) * 33}px">${items || "<small>" + ["Текст", "Видео и изображения", "Звук"][j] + "</small>"}</div>`;
        })
        .join("") +
      '<div class="fCursor"></div>';
  }
  function stop() {
    playing = false;
    cancelAnimationFrame(raf);
    preview?.pause();
    sounds.forEach((a) => a.pause());
    sounds = [];
    if (running()) html('[data-two="play"]', I("play"));
  }
  function seek(t, play = false) {
    if (!running()) return;
    if (!play) stop();
    state.pos = clamp(t, 0, total());
    fill("#fTime", tm(state.pos));
    const cursor = $(".fCursor");
    cursor.style.left = (state.pos / (total() || 1)) * 100 + "%";
    const wrap = $(".fScroll");
    if (play && cursor.offsetLeft > wrap.scrollLeft + wrap.clientWidth)
      wrap.scrollLeft = cursor.offsetLeft - 30;
    const [c, rel, i] = locate(state.pos),
      m = find(c?.src),
      pic = $("#fStill");
    if (!m) {
      preview.pause();
      preview.hidden = pic.hidden = true;
      html("#fOverlay b", "");
      html("#fOverlay span", "");
      source = null;
      return;
    }
    const still = m.kind === "image",
      el = still ? pic : preview;
    const time = c.a + (c.freeze ? 0 : rel * c.speed);
    preview.hidden = still;
    pic.hidden = !still;
    if (source !== m.id) {
      preview.pause();
      el.src = url(m.id);
      source = m.id;
    }
    if (!still) {
      if (
        !play ||
        Math.abs(preview.currentTime - time) > 0.14 ||
        (preview.paused && play)
      )
        preview.currentTime = Math.max(0, Math.min(time, m.duration - 0.001));
      preview.volume =
        c.volume *
        Math.min(1, c.fade ? Math.min(rel, len(c) - rel) / c.fade : 1);
      preview.playbackRate = c.speed;
      preview.preservesPitch = false;
      if (play && !c.freeze && preview.paused) preview.play().catch(() => {});
      if (c.freeze) preview.pause();
    }
    const scale = 1 / c.zoom;
    el.style.objectPosition = c.x * 100 + "% 50%";
    el.style.transformOrigin = c.x * 100 + "% 50%";
    el.style.transform = "scale(" + 1 / scale + ")";
    el.style.opacity = c.fade
      ? clamp(Math.min(rel, len(c) - rel - 1 / 30) / c.fade, 0, 1)
      : 1;
    el.style.filter =
      {
        mono: "grayscale(1)",
        contrast: "contrast(1.35)",
        warm: "sepia(.26)",
        cool: "hue-rotate(15deg)",
      }[c.look] || "none";
    fill(
      "#fOverlay b",
      edit.titles
        .filter((x) => x.at <= t && t < x.at + x.duration)
        .map((x) => x.text)
        .join(" "),
    );
    fill(
      "#fOverlay span",
      edit.subs
        ? (edit.captions[m.id] || []).find((x) => x.a <= time && time < x.b)
            ?.text || ""
        : "",
    );
    if (play)
      edit.audio.forEach((s, j) => {
        const pos = t - s.at,
          d = s.b - s.a;
        if (pos < 0 || pos >= d) {
          sounds[j]?.pause();
          return;
        }
        const a = (sounds[j] ??= new Audio(url(s.src)));
        a.volume =
          s.volume *
          (s.duck && c.volume && !still && !c.freeze ? 0.35 : 1) *
          (s.fade ? Math.min(1, pos / s.fade, (d - pos) / s.fade) : 1);
        if (a.paused || Math.abs(a.currentTime - s.a - pos) > 0.18)
          a.currentTime = s.a + pos;
        if (a.paused) a.play().catch(() => {});
      });
  }
  function play() {
    if (playing) return stop();
    if (!total()) return;
    if (state.pos >= total()) state.pos = 0;
    const origin = performance.now() - state.pos * 1000;
    playing = true;
    html('[data-two="play"]', I("pause"));
    const step = () => {
      if (!playing) return;
      const t = (performance.now() - origin) / 1000;
      if (t >= total()) return seek(total());
      seek(t, true);
      raf = requestAnimationFrame(step);
    };
    step();
  }
  function once(el, event) {
    return new Promise((ok, fail) => {
      const ac = new AbortController(),
        timeout = setTimeout(() => end(false), 30000);
      function end(v) {
        clearTimeout(timeout);
        ac.abort();
        v
          ? ok()
          : fail(
              Error(
                "Не удалось открыть медиа. Проверь кодек или повтори импорт.",
              ),
            );
      }
      el.addEventListener(event, () => end(true), {
        signal: ac.signal,
        once: true,
      });
      el.addEventListener("error", () => end(false), {
        signal: ac.signal,
        once: true,
      });
    });
  }
  async function loadVideo(src) {
    const v = document.createElement("video");
    v.muted = true;
    v.preload = "auto";
    const p = once(v, "loadeddata");
    v.src = src;
    await p;
    return v;
  }
  async function frame(v, t) {
    if (Math.abs(v.currentTime - t) < 0.0001 && v.readyState >= 2) return;
    const p = once(v, "seeked");
    v.currentTime = t;
    await p;
  }
  async function request(path, data, signal) {
    const r = await fetch("forge2/" + path, {
      method: "POST",
      headers: { "X-Forge-2": "studio" },
      body: data instanceof Blob ? data : JSON.stringify(data),
      signal,
    });
    if (!r.ok) throw Error((await r.text()).slice(0, 350));
    return r;
  }
  async function ingest(file, p, signal, take = null) {
    const ext = file.name.split(".").pop().toLowerCase(),
      kind = take
        ? "audio"
        : /^(png|jpeg|jpg|webp)$/.test(ext)
          ? "image"
          : /^(mp3|wav|flac|ogg|opus|aac|m4a)$/.test(ext)
            ? "audio"
            : "video";
    const tmp = URL.createObjectURL(file);
    try {
      const m = { kind, name: file.name, duration: 5 };
      let v;
      if (kind === "image") {
        v = new Image();
        v.src = tmp;
        await v.decode();
      } else if (kind === "audio") {
        v = new Audio();
        const done = once(v, "loadedmetadata");
        v.src = tmp;
        await done;
      } else v = await loadVideo(tmp);
      if (kind !== "image")
        m.duration = Number.isFinite(v.duration) ? v.duration : take?.sec;
      if (take) m.wave = take.values;
      if (
        !Number.isFinite(m.duration) ||
        m.duration < 0.05 ||
        m.duration > 21600
      )
        throw Error("Нужна запись от 0,05 с до 6 часов");
      if (kind !== "audio") {
        if (kind === "video") await frame(v, Math.min(m.duration * 0.22, 3));
        m.width = v.videoWidth || v.naturalWidth;
        m.height = v.videoHeight || v.naturalHeight;
        const cv = document.createElement("canvas");
        cv.width = 148;
        cv.height = 84;
        cv.getContext("2d").drawImage(v, 0, 0, 148, 84);
        m.thumb = cv.toDataURL("image/jpeg", 0.72);
      }
      const r = await request(
        "import?ext=" + encodeURIComponent(ext),
        file,
        signal,
      );
      Object.assign(m, await r.json());
      const d = model(p),
        prev = d.media.find((x) => x.id === m.id);
      if (!prev) d.media.push(m);
      save(true);
      return prev || m;
    } finally {
      URL.revokeObjectURL(tmp);
    }
  }
  async function transfer(blob) {
    const p = current(),
      m = await ingest(
        new File(
          [blob],
          "Сцена " + new Date().toLocaleTimeString("ru") + ".mp4",
          { type: "video/mp4" },
        ),
        p,
      );
    const d = model(p);
    d.edit.clips.push(initial(m));
    const s = states.get(p);
    if (s) {
      s.pos = base(d.edit.clips.length - 1, d.edit);
      s.track = "clips";
      s.sel = d.edit.clips.length - 1;
      s.redo = [];
      s.undo = [];
    }
    save(true);
    toast("Сцена добавлена в конец монтажа");
  }

  async function job(label, fn) {
    if (controller) return toast("Уже выполняется задача");
    stop();
    const me = (controller = new AbortController()),
      d = doc;
    d.notice = "";
    mount.classList.add("fBusy");
    info(label, 0);
    for (const el of $$(".fContext input,.fContext select,#fAuto"))
      el.disabled = true;
    try {
      const result = await fn(me.signal);
      if (!me.signal.aborted && result) d.notice = result;
    } catch (e) {
      if (me.signal.aborted) d.notice = "Отменено";
      else {
        d.notice = e.message;
        toast(e.message);
      }
    } finally {
      if (controller === me) {
        controller = null;
        $("#fThinking")?.remove();
        $("#d21Progress")?.remove();
        for (const el of $$(".fContext input,.fContext select,#fAuto"))
          el.disabled = false;
        updateMode();
        mount.classList.remove("fBusy");
        info(d.notice || "Готово");
        save();
        if (queue.length) queueUI();
      }
    }
  }
  async function worker(op, cfg, signal, notify = info) {
    const r = await request(op, cfg, signal),
      reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
    let s = "",
      result;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      s += value;
      const lines = s.split("\n");
      s = lines.pop();
      for (const x of lines.filter(Boolean)) {
        const a = JSON.parse(x);
        if (a.error) throw Error(a.error);
        if (a.result) result = a.result;
        else notify(a.message, a.progress);
      }
    }
    if (!result) throw Error("Не получен результат");
    return result;
  }
  function files(list) {
    if (!list.length) return;
    job("Копирую в медиатеку", async (signal) => {
      const p = project;
      let n = 0,
        errors = [];
      for (const file of list) {
        signal.throwIfAborted();
        info(file.name, (100 * n) / list.length);
        try {
          const m = await ingest(file, p, signal);
          signal.throwIfAborted();
          insert(m);
          n++;
        } catch (e) {
          if (signal.aborted) throw e;
          errors.push(file.name + " · " + e.message);
        }
      }
      return (
        "Добавлено файлов · " +
        n +
        (errors.length ? "   " + errors.join("   ") : "")
      );
    });
  }
  const plans = [
    "Посмотри видео и смонтируй динамичный Shorts с самым интересным моментом в начале. Объясни выбор.",
    "Опиши, что происходит в кадре. Где лучше сделать склейки и почему?",
    "Сохрани сюжет, убери затянутые места, добавь титр и плавный выход.",
  ];
  function messages() {
    const pending = $("#fThinking");
    const el = $(".fMessages");
    el.innerHTML =
      doc.chat
        .map(
          (
            x,
            i,
          ) => `<div class="fMessage ${x.user ? "fUser" : ""}"><small>${x.user ? "Ты" : "Режиссёр"} ${esc(x.time || "")}</small><div>${esc(x.text)}</div>
 ${x.calls ? `<details class="d21Trace"><summary>Запросов · ${x.calls}　Кадров · ${x.seenFrames || 0}</summary>${(x.log || []).map((t) => "<small>" + esc(t) + "</small>").join("")}</details>` : ""}
 ${x.actions?.length ? `<details class="d21Trace"><summary>Команды · ${x.actions.length}</summary>${x.actions.map((a) => "<small>" + esc(descriptions21[a.op] || a.op) + " · " + esc(a.track) + " " + esc(a.index || "") + " " + esc(a.src || "") + " " + esc(a.text || a.a) + (a.b ? " — " + esc(a.b) : "") + "</small>").join("")}</details>` : ""}
 ${x.plan?.exports?.length ? act("applyExport:" + i, "Применить и экспортировать · " + x.plan.exports.length, "dl") : ""}
 ${x.plan ? `<details><summary>Предложение · ${x.plan.clips.length} клип.</summary>${x.plan.clips.map((c) => `<p>${esc(fname(find(c.src)))} · ${tm(c.a)} – ${tm(c.b)}<br>${esc(c.why)}</p>`).join("")}<small>Титры · ${x.plan.titles.length}  Звуки · ${x.plan.audio.length}</small></details>${act("apply:" + i, x.applied ? "Применить ещё раз" : "Применить монтаж", "check", "primary")}` : ""}
 ${x.script ? `<details><summary>Сценарий · ${x.script.length} сцен</summary>${x.script.map((s) => "<p><b>" + esc(s.title) + "</b><br>" + esc(s.text) + "<br>" + esc(s.shot) + "</p>").join("")}</details>${act("addscript:" + i, "Добавить в сценарий", "pen")}` : ""}
 ${x.shots ? `<details><summary>Постановка · ${x.shots.length} действий</summary>${x.shots.map((s) => "<p>" + esc(s.start) + " с · " + esc(s.actor) + " · " + esc(verbs17[s.action]) + "</p>").join("")}</details>${act("addscene:" + i, "В студию сцен", "box")}` : ""}
 ${x.user ? mini("reuse:" + i, "redo", "Повторить запрос") : mini("copy:" + i, "copy", "Копировать ответ")}</div>`,
        )
        .join("") ||
      `<div class="fIntro">${I("spark")}<h3>Что смонтируем?</h3><p>Могу пересмотреть момент, убрать паузы и подготовить несколько форматов. Для длинных задач включи автономный режим.</p>${["Собери Shorts", "Разбери видео", "Улучши монтаж"].map((t, i) => act("prompt:" + i, t, "arrow")).join("")}</div>`;
    if (pending && controller) el.append(pending);
    el.scrollTop = el.scrollHeight;
  }
  const alias = (m, i) =>
    ({ video: "V", audio: "A", image: "P" })[m.kind] + (i + 1);
  function planData(out, map) {
    const clean = (x, min, max) => {
      if (!Number.isFinite(x)) throw Error("Некорректное число в плане");
      return clamp(x, min, max);
    };
    const parse = (v, audio) => {
      const m = map.get(v.src);
      if (!m || (audio ? m.kind !== "audio" : m.kind === "audio"))
        throw Error("В плане есть неизвестный исходник");
      const limit = m.kind === "image" ? 3600 : m.duration;
      const c = {
        src: m.id,
        a: clean(v.a, 0, limit),
        b: clean(v.b, 0, limit),
        volume: clean(v.volume, 0, 1),
      };
      if (c.b - c.a < 0.049)
        throw Error("В плане есть пустой клип. Уточни границы");
      if (audio)
        return { ...c, at: clean(v.at, 0, 21600), fade: 0, duck: false };
      return {
        ...c,
        speed: clean(v.speed, 0.25, 4),
        zoom: clean(v.zoom, 1, 3),
        x: clean(v.x, 0, 1),
        fade: clean(v.fade, 0, 5),
        look: Object.hasOwn(looks, v.look) ? v.look : "normal",
        freeze: clean(v.freeze, 0, 60),
        why: String(v.why).slice(0, 350),
      };
    };
    return {
      clips: out.clips.map((v) => parse(v, false)),
      audio: out.audio.map((v) => parse(v, true)),
      titles: out.titles.map((v) => ({
        at: clean(v.at, 0, 21600),
        duration: clean(v.duration, 0.1, 21600),
        text: String(v.text).slice(0, 240),
      })),
      format: Object.hasOwn(formats, out.format) ? out.format : "keep",
    };
  }
  function remember(name) {
    doc.versions.unshift({
      name,
      edit: copy(edit),
      markers: copy(doc.markers),
      date: new Date().toLocaleString("ru"),
    });
    doc.versions.length = Math.min(8, doc.versions.length);
    save();
  }
  function apply(x, withExport = false) {
    const p = x.plan;
    if ([...p.clips, ...p.audio].some((c) => !find(c.src)))
      return toast("Верни исходники в медиатеку");
    if (p.complete && !valid({ ...doc, edit: p, markers: p.markers }))
      return toast("План недоступен");
    const estimate =
      JSON.stringify(db) + JSON.stringify(edit) + JSON.stringify(p);
    if (new TextEncoder().encode(estimate).length > 32 * 1024 * 1024)
      return toast("Недостаточно места в файле проекта");
    remember("До правки режиссёра");
    change(() => {
      for (const k of ["clips", "titles", "audio"])
        if (p.complete || p[k].length) edit[k] = copy(p[k]);
      if (p.complete) {
        doc.markers = copy(p.markers);
        edit.captions = copy(p.captions);
        edit.fit = p.fit;
        edit.hd = p.hd;
        edit.subs = p.subs;
      }
      if (p.format !== "keep") edit.format = p.format;
      x.applied = true;
      state.pos = 0;
      state.track = "clips";
      state.sel = 0;
    });
    if (withExport && p.exports?.length && edit.clips.length)
      for (const format of p.exports) queueRender(format);
    toast("Монтаж применён · Ctrl Z для отмены");
  }
  async function sheetsFor(list, signal) {
    const sheets = [];
    let n = 0;
    for (const { m, from, to, key, count, detail } of list) {
      signal.throwIfAborted();
      const img = m.kind === "image",
        v = img ? new Image() : await loadVideo(url(m.id));
      if (img) {
        v.src = url(m.id);
        await v.decode();
      }
      const w = v.videoWidth || v.naturalWidth,
        h = v.videoHeight || v.naturalHeight,
        ratio = Math.min(450 / w, 238 / h);
      const peaks =
        detail || state.density === 0 || state.depth === "quick"
          ? []
          : (m.peaks || [])
              .map((row) => row[0])
              .filter((t) => t >= from && t < to)
              .slice(0, Math.floor(count / 2));
      const rest = count - peaks.length;
      const times = peaks
        .concat(
          Array.from(
            { length: rest },
            (_, i) => from + ((to - from) * (i + 0.5)) / rest,
          ),
        )
        .sort((a, b) => a - b);
      for (let j = 0; j < count; j += 12) {
        const cv = document.createElement("canvas");
        cv.width = 3 * 456;
        cv.height = 268 * Math.ceil(Math.min(12, count - j) / 3);
        const g = cv.getContext("2d");
        g.fillStyle = "#0c1018";
        g.fillRect(0, 0, cv.width, cv.height);
        g.font = "bold 20px monospace";
        g.fillStyle = "white";
        for (let i = j; i < Math.min(j + 12, count); i++) {
          signal.throwIfAborted();
          const t = times[i];
          if (!img) await frame(v, t);
          const x = (i % 3) * 456,
            y = Math.floor((i - j) / 3) * 268;
          g.drawImage(
            v,
            x + 228 - (w * ratio) / 2,
            y + 119 - (h * ratio) / 2,
            w * ratio,
            h * ratio,
          );
          g.fillText(key + "   " + t.toFixed(2) + "s", x + 8, y + 261);
          info("Отбираю кадры · " + ++n);
        }
        sheets.push(cv.toDataURL("image/jpeg", 0.82).split(",")[1]);
      }
      v.removeAttribute("src");
      if (!img) v.load();
    }
    return sheets;
  }
  function directorSetup() {
    if (controller) return toast("Дождись завершения или останови задачу");
    modal(
      "Работа режиссёра",
      `<div class="d21Config">
    <label><input id="d21Auto" type="checkbox" ${state.autonomous ? "checked" : ""}> Автономный режим</label>
    <p>Режиссёр сможет рассматривать выбранные фрагменты подробнее, продолжать монтаж в несколько шагов и уточнять план до завершения задачи. Остановить можно крестиком в чате.</p>
    <label>Запросов Codex на задачу <input type="number" step="1" min="0" id="d21Budget" value="${state.budget}"></label>
    <small>0 снимает ограничение Forge на число шагов. Каждый проход расходует лимиты Codex. При повторении одинаковых команд задача остановится.</small>
    <label><input type="checkbox" id="d21Export" ${state.autoExport ? "checked" : ""}> Запускать запрошенный экспорт вместе с монтажом</label>
    <small>Для автоматического применения включи «Применять сразу» в чате. В остальных случаях можно проверить предложение и выбрать экспорт вручную.</small>
    <label>Интервал подробного просмотра, с <input type="number" id="d21Interval" min="0.034" step="any" value="${state.interval}"></label>
    <small>Выбери «По всей длине» вместо числа кадров. Для каждого интервала берётся один кадр. Чем меньше интервал, тем больше проходов. Передаются только выбранные кадры, текстовый контекст проекта и сообщения.</small>
    <button class="primary" id="d21Save">Сохранить</button></div>`,
    );
    $("#d21Save").onclick = () => {
      if (
        !["#d21Budget", "#d21Interval"].every(
          (id) => $(id).value !== "" && $(id).reportValidity(),
        )
      )
        return;
      state.autonomous = $("#d21Auto").checked;
      state.budget = +$("#d21Budget").value;
      state.autoExport = $("#d21Export").checked;
      state.interval = +$("#d21Interval").value;
      closePop();
      updateMode();
    };
  }
  function estimate21() {
    if (!running()) return;
    const c = locate(state.pos)[0];
    const rows = doc.media.filter(
      (m) =>
        m.kind !== "audio" &&
        (state.scope === "all" || (state.scope === "one" && m.id === c?.src)),
    );
    let frames = 0,
      sheets = 0;
    for (const m of rows) {
      const dur = state.scope === "one" ? c.b - c.a : m.duration;
      const n =
        m.kind === "image"
          ? 1
          : state.density || Math.max(1, Math.ceil(dur / state.interval));
      frames += n;
      sheets += Math.ceil(n / 12);
    }
    const parts = Math.ceil(sheets / 8);
    const needed = parts > 1 ? parts + 1 : 1;
    const text = frames
      ? frames + " кадр. · от " + needed + " запр."
      : "Без кадров";
    const btn = $('[data-two="send"]');
    btn.title = "Отправить · Ctrl Enter · " + text;
    fill("#d21Estimate", text + " · ");
  }
  function updateMode() {
    const btn = $('[data-two="directorSetup"]');
    btn.classList.toggle("d21Active", state.autonomous);
    btn.innerHTML =
      I("gear") +
      (state.autonomous ? "Авто · " + (state.budget || "∞") : "Режим");
    $("#fDensity").disabled = $("#fDepth").disabled = state.scope === "text";
    estimate21();
  }
  const descriptions21 = {
    speed: "Скорость",
    volume: "Громкость",
    hd: "Разрешение",
    fit: "Кадрирование",
    marker: "Метка",
    title: "Титр",
    append: "Вставка",
    look: "Цвет",
    zoom: "Масштаб",
    fade: "Затухание",
    duck: "Приглушение",
    pauses: "Убрать паузы",
    caption: "Реплика",
    subs: "Субтитры",
    delete: "Удалить",
    clear: "Очистить дорожку",
    split: "Разрез",
    trim: "Границы",
    move: "Перемещение",
    shift: "Сдвиг",
    reverse: "Обратный порядок",
    duplicate: "Дубликат",
    rename: "Текст",
    freeze: "Стоп-кадр",
    format: "Формат",
    export: "Экспорт",
  };
  function projectStamp() {
    return JSON.stringify([edit, doc.markers, doc.media.map((m) => m.id)]);
  }
  function send() {
    const text = $("#fAsk").value.trim();
    if (!text || controller) return;
    const map = new Map(doc.media.map((m, i) => [alias(m, i), m])),
      keys = new Map([...map].map(([key, m]) => [m.id, key]));
    const c = locate(state.pos)[0],
      scope = state.scope,
      auto = state.auto,
      autonomous = state.autonomous,
      budget = state.budget,
      depth = state.depth,
      script = state.script,
      autoExport = state.autoExport;
    const list = [...map]
      .filter(
        ([, m]) =>
          m.kind !== "audio" &&
          (scope === "all" || (scope === "one" && m.id === c?.src)),
      )
      .map(([key, m]) => {
        const from = scope === "one" ? c.a : 0,
          to = scope === "one" ? c.b : m.duration;
        return {
          key,
          m,
          from,
          to,
          count:
            m.kind === "image"
              ? 1
              : state.density ||
                Math.max(1, Math.ceil((to - from) / state.interval)),
        };
      });
    if (scope === "one" && !list.length)
      return toast("Выбери клип или режим без кадров");
    const groups = Director21.batches(list);
    const needed = groups.length > 1 ? groups.length + 1 : 1;
    if (needed > 1 && (!autonomous || (budget && needed > budget))) {
      return dialog(
        "Подробный просмотр",
        `<p>Для ${list.reduce((s, x) => s + x.count, 0)} кадров нужно минимум ${needed} запросов Codex. Можно увеличить интервал или выбрать автономный режим с подходящим бюджетом.</p>${act("directorSetup", "Настроить", "gear", "primary")}`,
      );
    }
    const p = project,
      d = doc,
      stamp = projectStamp(),
      cursor = state.pos;
    const draft = { edit: copy(edit), markers: copy(doc.markers), exports: [] };
    const history = doc.chat
      .slice(-16)
      .map((x) => [x.user ? "user" : "director", x.text.slice(0, 3200)]);
    const recentScript = script
      ? project.scenes.map(({ title, text, shot, sound }) => ({
          title,
          text,
          shot,
          sound,
        }))
      : [];
    const notes = [],
      log = [],
      actions = [],
      shots = [],
      scenes = [],
      consulted = new Set(),
      answers = [];
    const historyAdd = (t, user = false) => {
      const item = {
        user,
        text: t,
        time: new Date().toLocaleTimeString("ru", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };
      d.chat.push(item);
      return item;
    };
    const rewrite = ({ src, ...rest }) => ({ ...rest, src: keys.get(src) });
    function context(phase, range, feedback) {
      const e = draft.edit;
      const ctx = {
        phase,
        history,
        autonomous,
        playhead: cursor,
        format: e.format,
        hd: e.hd,
        fit: e.fit,
        subs: e.subs,
        clips: e.clips.map(rewrite),
        audio: e.audio.map(rewrite),
        titles: e.titles,
        markers: draft.markers,
        sources: [...map].map(([key, m]) => ({
          key,
          type: m.kind,
          duration: m.duration,
          peaks: m.peaks,
          captions: (e.captions[m.id] || []).map((x) => [x.a, x.b, x.text]),
        })),
        script: script ? recentScript : undefined,
        allowed: list.map(({ key, from, to }) => [key, from, to]),
        currentSamples: range.map(({ key, from, to, count }) => [
          key,
          from,
          to,
          count,
        ]),
        notes: notes.slice(-25),
        previousSteps: feedback.slice(-8),
        sceneActionsSoFar: shots.length,
        scriptScenesSoFar: scenes.length,
      };
      // Bound each turn, keep the complete local draft and label any abridged data.
      const size = () => new TextEncoder().encode(JSON.stringify(ctx)).length;
      if (size() > 385000) {
        ctx.abridged = true;
        for (const row of ctx.sources) {
          const ranges = range.filter((x) => x.key === row.key);
          if (ranges.length)
            row.captions = row.captions.filter(([a, b]) =>
              ranges.some((x) => x.from < b && x.to > a),
            );
          row.captions = row.captions.slice(
            0,
            Math.max(10, Math.floor(850 / map.size)),
          );
        }
        if (ctx.script)
          ctx.script = ctx.script
            .slice(0, 35)
            .map((s) => ({ ...s, text: s.text.slice(0, 800) }));
        ctx.history = history.slice(-6);
        if (size() > 400000) {
          ctx.clipCount = ctx.clips.length;
          ctx.clips = ctx.clips.map(({ src, a, b, speed }) => ({
            src,
            a,
            b,
            speed,
          }));
          ctx.titles = ctx.titles.slice(0, 100);
          ctx.markers = ctx.markers.slice(0, 80);
        }
      }
      return ctx;
    }
    $("#fAsk").value = state.draft = "";
    historyAdd(text, true);
    messages();
    save();
    const chat = $(".fMessages");
    chat.insertAdjacentHTML(
      "beforeend",
      '<div id="fThinking">' +
        I("spark") +
        "<span>Готовлю запрос</span>" +
        mini("cancel", "x", "Остановить запрос") +
        "</div>",
    );
    chat.scrollTop = chat.scrollHeight;
    let calls = 0,
      seenFrames = 0;
    job("Начинаю анализ", async (signal) => {
      const feedback = [],
        seen = new Set();
      const checkpoint = () => {
        signal.throwIfAborted();
        if (doc !== d || project !== p || !running())
          throw Error("Сменился проект");
      };
      function progress21(msg) {
        checkpoint();
        log.push(msg);
        info(msg);
        const area = $(".fMessages");
        if (!$("#d21Progress"))
          $("#fThinking")?.insertAdjacentHTML(
            "beforebegin",
            '<div id="d21Progress"></div>',
          );
        fill("#d21Progress", log.slice(-3).join("\n"));
        area.scrollTop = area.scrollHeight;
      }
      async function invoke(phase, ranges) {
        checkpoint();
        if (budget && calls >= budget)
          throw Error(
            "Достигнут заданный бюджет запросов. Измени его в меню «Режим».",
          );
        const sheets = await sheetsFor(ranges, signal);
        checkpoint();
        seenFrames += ranges.reduce((s, r) => s + r.count, 0);
        progress21(
          "Запрос " +
            ++calls +
            " · " +
            seenFrames +
            " кадр. · " +
            (phase === "survey" ? "разбор записи" : "работа над ответом"),
        );
        const r = await request(
          "director",
          { text, context: context(phase, ranges, feedback), sheets },
          signal,
        );
        const result = await r.json();
        checkpoint();
        return result;
      }
      try {
        if (depth !== "quick") {
          for (const { m, key } of list) {
            if (m.kind !== "video" || m.duration < 0.4) continue;
            if (!m.peaks) {
              progress21("Проверяю движение и звук · " + key);
              const res = await worker(
                "scan",
                { src: m.id, count: 10, seconds: 5, speech: false },
                signal,
              );
              checkpoint();
              m.wave = res.wave;
              m.peaks = res.clips.map((r) => [r.peak, r.why, r.score]);
            }
            if (depth === "speech" && !draft.edit.captions[m.id]?.length) {
              progress21("Распознаю речь · " + key);
              try {
                const res = await worker("speech", { src: m.id }, signal);
                checkpoint();
                if (res.captions.length)
                  draft.edit.captions[m.id] = res.captions;
                notes.push(key + " · " + res.captions.length + " фраз");
              } catch (e) {
                checkpoint();
                notes.push(key + " · " + e.message);
              }
            }
          }
          timeline();
          seek(state.pos);
          save();
        }
        let ranges = groups[0] || [];
        if (groups.length > 1) {
          for (let i = 0; i < groups.length; i++) {
            progress21("Просмотр части " + (i + 1) + " из " + groups.length);
            const summary = await invoke("survey", groups[i]);
            notes.push(
              "Часть " + (i + 1) + ": " + String(summary.reply).slice(0, 2000),
            );
            if (notes.length >= 25) {
              const digest = await invoke("survey", []);
              notes.splice(
                0,
                notes.length,
                "Сводка ранних частей: " + String(digest.reply).slice(0, 4000),
              );
            }
          }
          ranges = [];
        }
        let changed = false;
        while (true) {
          const out = await invoke("edit", ranges);
          const commands = out.commands || [],
            inspect = commands.filter((s) => s.op === "inspect");
          if (inspect.length) {
            if (!autonomous)
              throw Error("Для уточнения кадров включи автономный режим");
            const detail = Director21.refine(inspect, list);
            for (const q of detail) {
              const token = [
                q.key,
                q.from.toFixed(3),
                q.to.toFixed(3),
                q.count,
              ].join("|");
              if (consulted.has(token))
                throw Error("Остановлен повторный запрос тех же кадров");
              consulted.add(token);
            }
            feedback.push({ reason: out.reply, inspection: inspect });
            progress21(
              "Уточняю " +
                detail
                  .map((q) => q.key + " " + tm(q.from) + " – " + tm(q.to))
                  .join(", "),
            );
            const batches = Director21.batches(detail);
            while (batches.length > 1) {
              const piece = await invoke("survey", batches.shift());
              notes.push(String(piece.reply).slice(0, 1600));
            }
            ranges = batches[0];
            continue;
          }
          ranges = [];
          const plan = planData(out, map);
          const signature = JSON.stringify([
            plan,
            commands,
            out.script,
            out.shots,
          ]);
          if (seen.has(signature) && out.more)
            throw Error("Остановлен повтор шагов режиссёра");
          seen.add(signature);
          const before = JSON.stringify(draft);
          for (const k of ["clips", "titles", "audio"])
            if (plan[k].length) draft.edit[k] = plan[k];
          if (plan.format !== "keep") draft.edit.format = plan.format;
          Director21.run(draft, commands, map);
          const amended = before !== JSON.stringify(draft);
          changed ||= amended;
          if (out.shots?.length) {
            normalize18(out);
            for (const row of out.shots) shots.push(row);
          }
          for (const r of out.script || [])
            scenes.push(
              scene(
                ...["title", "text", "shot", "sound"].map((k) =>
                  String(r[k] || ""),
                ),
              ),
            );
          actions.push(...commands);
          const reply = String(out.reply || "");
          answers.push(reply);
          if (!out.more || !autonomous) break;
          if (!amended && !out.shots?.length && !out.script?.length)
            throw Error("Остановлен шаг без изменений");
          feedback.push({
            reply: reply.slice(0, 1200),
            commands: commands.slice(-40),
          });
          progress21(
            "Подготовлен шаг " +
              answers.length +
              " · " +
              commands.length +
              " команд",
          );
        }
        checkpoint();
        const item = {
          text: answers.join("\n\n"),
          calls,
          seenFrames,
          log,
          actions,
          time: new Date().toLocaleTimeString("ru", {
            hour: "2-digit",
            minute: "2-digit",
          }),
        };
        if (shots.length) {
          item.shots = shots;
          item.request = text;
        }
        if (scenes.length) item.script = scenes;
        if (changed) {
          item.plan = {
            ...draft.edit,
            complete: true,
            markers: draft.markers,
            exports: draft.exports,
          };
          if (!valid({ ...doc, edit: draft.edit, markers: draft.markers }))
            throw Error("Предложение не прошло проверку данных");
        }
        const bytes =
          new TextEncoder().encode(JSON.stringify(db)).length +
          new TextEncoder().encode(JSON.stringify(item)).length;
        if (bytes > 31 * 1024 * 1024)
          throw Error(
            "Недостаточно места в файле проекта. Сохрани резервную копию и сократи историю.",
          );
        d.chat.push(item);
        if (changed && auto && projectStamp() === stamp)
          apply(item, autoExport);
        else if (changed && auto)
          item.text +=
            "\nЗа время запроса монтаж изменился. Проверь предложение перед применением.";
        messages();
        save(true);
        return "Готово · запросов " + calls + " · кадров " + seenFrames;
      } catch (e) {
        const x = historyAdd(
          signal.aborted
            ? "Остановлено. Черновик не применён."
            : "Не удалось завершить задачу. " + e.message,
        );
        x.calls = calls;
        x.seenFrames = seenFrames;
        x.log = log;
        if (running() && d === doc) messages();
        save();
        throw e;
      }
    });
  }

  function dialog(title, content) {
    modal(title, content);
    $("#pop .stack").addEventListener("click", (e) => {
      const b = e.target.closest("[data-two]");
      if (!b) return;
      const id = b.dataset.two;
      if (id.startsWith("accept:")) {
        const val = $("#fValue").value.trim();
        closePop();
        return action(id, val);
      }
      closePop();
      action(id);
    });
  }
  function ask(k, title, value = "") {
    dialog(
      title,
      `<input id="fValue" value="${esc(value)}" maxlength="240">${act("accept:" + k, "Сохранить", "check", "primary")}`,
    );
    $("#fValue").focus();
  }
  function cut(freeze) {
    const [c, rel, i] = locate(state.pos);
    if (!c) return;
    if (c.freeze) return toast("Выбери обычный клип");
    if (!freeze && (rel < 0.05 || len(c) - rel < 0.05))
      return toast("Поставь курсор внутри клипа");
    const at = c.a + rel * c.speed;
    const parts = [];
    if (rel >= 0.025) parts.push({ ...c, b: at });
    if (freeze) parts.push({ ...c, a: Math.min(at, c.b - 0.05), freeze: 2 });
    if (len(c) - rel >= 0.025) parts.push({ ...c, a: at });
    change(() => {
      edit.clips.splice(i, 1, ...parts);
      state.track = "clips";
      state.sel = i + (rel >= 0.025 ? 1 : 0);
    });
  }
  function captionsOutput() {
    const rows = [];
    edit.clips.forEach((c, i) => {
      for (const r of edit.captions[c.src] || []) {
        const a = c.freeze ? 0 : Math.max(0, (r.a - c.a) / c.speed),
          b = c.freeze ? len(c) : Math.min(len(c), (r.b - c.a) / c.speed);
        if (b <= a || (c.freeze && !(r.a <= c.a && c.a < r.b))) continue;
        rows.push({ a: base(i) + a, b: base(i) + b, text: r.text });
      }
    });
    return rows;
  }
  function analyze(op) {
    const [c, _, idx] = locate(state.pos),
      m = find(c?.src);
    if (m?.kind !== "video") return toast("Поставь курсор на видео");
    const original = JSON.stringify(edit);
    job("Анализ на этом ПК", async (signal) => {
      const res = await worker(
        op,
        { src: m.id, count: 6, seconds: 6, speech: op === "speech" },
        signal,
      );
      if (op === "speech") {
        if (!res.captions.length) throw Error("Речь не найдена");
        change(() => {
          edit.captions[m.id] = res.captions;
          state.tab = "words";
          edit.subs = true;
        });
        return "Распознано фраз · " + res.captions.length;
      }
      m.wave = res.wave;
      m.peaks = res.clips.map((x) => [x.peak, x.why, x.score]);
      if (JSON.stringify(edit) !== original)
        throw Error("Монтаж изменён. Повтори анализ");
      const selected = res.clips.map((x) => ({
        ...initial(m),
        a: x.a,
        b: x.b,
        why: x.why,
      }));
      state.pending = { idx, selected, original };
      timeline();
      dialog(
        "Моменты исходной записи",
        `<p>Анализ движения и звука. Выбранный клип заменят фрагменты из всего файла.</p>${selected.map((x) => `<div>${tm(x.a)} — ${tm(x.b)} · ${esc(x.why)}</div>`).join("")}${act("moments", "Вставить вместо клипа", "check", "primary")}`,
      );
      return "Найдено фрагментов · " + selected.length;
    });
  }
  function action(id, value) {
    const [k, x, y] = id.split(":"),
      a = edit[state.track],
      i = state.sel,
      c = chosen(),
      [cur, rel, idx] = locate(state.pos),
      m = find(cur?.src);
    switch (k) {
      case "add":
        return $("#fFiles").click();
      case "insert":
        return insert(doc.media[+x]);
      case "takes":
        return dialog(
          "Дубли проекта",
          project.takes
            .map((t, j) =>
              act(
                "take:" + j,
                tm(t.sec) + " · " + (t.text || "Дубль " + (j + 1)).slice(0, 65),
                "mic",
              ),
            )
            .join("") +
            B("nav:voice", "Записать новый дубль", "mic", "primary"),
        );
      case "take":
        return job("Добавляю дубль", async (signal) => {
          const t = project.takes[+x],
            p = project;
          const res = await fetch(takeURL(t), { signal });
          if (!res.ok) throw Error("Запись недоступна");
          const m = await ingest(
            new File([await res.blob()], "Дубль " + (+x + 1) + ".webm", {
              type: "audio/webm",
            }),
            p,
            signal,
            t,
          );
          signal.throwIfAborted();
          insert(m);
          return "Дубль добавлен";
        });
      case "unlist": {
        const target = doc.media[+x];
        if ([...edit.clips, ...edit.audio].some((s) => s.src === target.id))
          return toast("Сначала убери клипы с этим файлом");
        doc.media.splice(+x, 1);
        save();
        library();
        return;
      }
      case "undo":
        return undo();
      case "redo":
        return undo(true);
      case "select":
        select(x, +y);
        if (page === "chat2") nav("sequence2");
        return;
      case "tab":
        state.tab = x;
        return library();
      case "play":
        return play();
      case "prev":
        return seek(state.pos - 1 / 30);
      case "next":
        return seek(state.pos + 1 / 30);
      case "fit":
        state.zoom = +($("#fZoom").value = 1);
        timeline();
        return seek(state.pos);
      case "split":
        return cut(false);
      case "freeze":
        return cut(true);
      case "delete":
        if (c)
          change(() => {
            a.splice(i, 1);
          });
        return;
      case "duplicate":
        if (c)
          change(() => {
            const v = copy(c);
            if ("at" in v) v.at += v.duration || v.b - v.a;
            a.splice(i + 1, 0, v);
            state.sel++;
          });
        return;
      case "left":
      case "right": {
        const to = i + (k === "left" ? -1 : 1);
        if (c && a[to])
          change(() => {
            a.splice(to, 0, a.splice(i, 1)[0]);
            state.sel = to;
            state.pos = start(chosen(), to);
          });
        return;
      }
      case "full":
        return document.fullscreenElement
          ? document.exitFullscreen()
          : $(".fPlayer")
              .requestFullscreen()
              .catch(() => toast("Полный экран недоступен"));
      case "chat":
        if (page === "chat2") return nav("sequence2");
        state.hideChat = !state.hideChat;
        return refresh();
      case "mark":
        return ask(k, "Метка в " + tm(state.pos));
      case "title":
        return ask(k, "Текст в кадре");
      case "caption":
        if (m) return ask(k, "Фраза в исходнике");
        return toast("Добавь видео");
      case "versions":
        return dialog(
          "Снимки монтажа",
          `${act("snapshot", "Сохранить версию", "plus", "primary")}<small>Хранятся последние 8 снимков монтажа и субтитров. Медиа и чат остаются общими.</small>${doc.versions.map((v, j) => act("restore:" + j, v.name + " · " + v.date, "undo")).join("")}`,
        );
      case "snapshot":
        return ask(k, "Название версии", "Монтаж " + (doc.versions.length + 1));
      case "accept":
        if (!value) return;
        switch (x) {
          case "snapshot":
            remember(value);
            return toast("Версия сохранена");
          case "mark":
            doc.markers.push({ name: value, at: state.pos });
            save();
            return refresh();
          case "title":
            return change(() => {
              edit.titles.push({ at: state.pos, duration: 3, text: value });
              state.track = "titles";
              state.sel = edit.titles.length - 1;
              state.tab = "props";
            });
          case "caption":
            return change(() => {
              const t = cur.a + (cur.freeze ? 0 : rel * cur.speed);
              const rows = (edit.captions[m.id] ??= []);
              rows.push({ a: t, b: Math.min(t + 2, m.duration), text: value });
              rows.sort((u, v) => u.a - v.a);
              edit.subs = true;
            });
        }
        return;
      case "restore":
        return change(() => {
          edit = copy(doc.versions[+x].edit);
          if (doc.versions[+x].markers)
            doc.markers = copy(doc.versions[+x].markers);
          state.pos = 0;
        });
      case "jump":
        return seek(doc.markers[+x].at);
      case "delmark":
        doc.markers.splice(+x, 1);
        save();
        return refresh();
      case "scan":
      case "speech":
        if (!controller) return analyze(k);
        return;
      case "moments": {
        const p = state.pending;
        if (!p || JSON.stringify(edit) !== p.original)
          return toast("Монтаж изменён");
        return change(() => {
          edit.clips.splice(p.idx, 1, ...p.selected);
          state.track = "clips";
          state.sel = p.idx;
          state.pos = base(p.idx);
        });
      }
      case "srt": {
        const rows = captionsOutput();
        if (!rows.length) return toast("Нет субтитров в границах монтажа");
        return download(
          "Forge.srt",
          srt21({ clips: [{ a: 0, b: total() }], captions: rows }),
        );
      }
      case "word": {
        const r = edit.captions[m.id][+x],
          j = edit.clips.findIndex(
            (f) => f.src === m.id && f.a < r.b && f.b > r.a,
          );
        if (j < 0) return toast("Фраза вне монтажа");
        const f = edit.clips[j];
        return seek(base(j) + Math.max(0, r.a - f.a) / f.speed);
      }
      case "delword":
        return change(() => edit.captions[m.id].splice(+x, 1));
      case "silence": {
        if (!cur || cur.freeze) return;
        const parts = [];
        for (const r of edit.captions[m.id] || []) {
          const lo = Math.max(cur.a, r.a - 0.14),
            hi = Math.min(cur.b, r.b + 0.18);
          if (hi - lo < 0.05) continue;
          if (parts.length && last(parts).b + 0.22 >= lo)
            last(parts).b = Math.max(last(parts).b, hi);
          else parts.push({ ...cur, a: lo, b: hi });
        }
        if (!parts.length) return toast("Сначала распознай речь");
        return change(() => {
          edit.clips.splice(idx, 1, ...parts);
          state.pos = base(idx);
          state.sel = idx;
          state.track = "clips";
        });
      }
      case "render":
        if (!edit.clips.length) return toast("Добавь видео или фото");
        return queueRender();
      case "abortjob":
        return abortJob(+x);
      case "cancel":
        return controller ? controller.abort() : queueDialog();
      case "directorSetup":
        return directorSetup();
      case "applyExport":
        return apply(doc.chat[+x], true);
      case "send":
        return send();
      case "prompt":
      case "reuse":
        $("#fAsk").value = state.draft =
          k === "prompt" ? plans[+x] : doc.chat[+x].text;
        $("#fAsk").focus();
        return;
      case "copy":
        return navigator.clipboard
          .writeText(doc.chat[+x].text)
          .then(() => toast("Скопировано"))
          .catch(() => toast("Выдели текст и нажми Ctrl C"));
      case "clear":
        if (!controller)
          dialog(
            "Удалить историю диалога?",
            act("clearYes", "Очистить чат", "trash"),
          );
        return;
      case "clearYes":
        doc.chat = [];
        doc.notice = "";
        messages();
        info("Диалог очищен");
        save();
        return;
      case "apply":
        return apply(doc.chat[+x]);
      case "addscript": {
        const scenes = doc.chat[+x].script;
        snapshot(project);
        project.scenes.push(
          ...scenes.map((s) => scene(s.title, s.text, s.shot, s.sound)),
        );
        activeScene = project.scenes.length - scenes.length;
        save(true);
        nav("script");
        return;
      }
      case "addscene": {
        const message = doc.chat[+x];
        try {
          compile17(normalize18(message), message.request);
        } catch (e) {
          toast(e.message);
        }
        return;
      }
      case "more":
        return dialog(
          "Инструменты монтажа",
          `${act("check", "Проверить компоненты", "gear")}${act("srt", "Выгрузить субтитры", "dl")}${act("json", "Скачать монтаж JSON", "dl")}${act("snapshot", "Сохранить версию", "copy")}${B("nav:room", "Открыть студию сцен", "box")}<small>Пробел — просмотр, B — разрез, M — метка, ← → — по кадрам, Ctrl D — дубликат, Delete — удалить. Перетаскивай видео на шкале для перестановки.</small>${doc.markers.map((v, j) => `<div class="between">${act("jump:" + j, tm(v.at) + " " + v.name, "flag")}${mini("delmark:" + j, "trash", "Удалить метку")}</div>`).join("")}`,
        );
      case "json":
        return download(
          "Forge-edit.json",
          JSON.stringify(
            { media: doc.media.map(({ id, name }) => ({ id, name })), edit },
            null,
            2,
          ),
        );
      case "check":
        return job("Проверяю модули", async (signal) => {
          const r = await worker("check", {}, signal),
            codex = await (await fetch("director17", { signal })).json();
          return (
            "PyAV " +
            r.av +
            " · faster-whisper " +
            (r.speech ? "установлен" : "отсутствует") +
            " · Codex " +
            (codex.ready ? "подключён" : "нужен вход")
          );
        });
    }
  }

  // Render jobs hold immutable edits and outlive navigation between tools.
  const queue = [];
  let observer;
  function queueUI() {
    const active = queue[0],
      b = $("#fQueue");
    if (b) {
      b.hidden = !active;
      b.querySelector("span").textContent =
        queue.length + " · " + Math.round(active?.percent || 0) + "%";
    }
    if (running() && !controller) {
      mount.classList.toggle("fBusy", !!active);
      if (active)
        info(
          "Экспорт · " + active.name + " · " + active.status,
          active.percent,
        );
      else info(doc.notice || "Готово");
    }
    if ($("#jobList"))
      html(
        "#jobList",
        queue
          .map(
            (v, i) =>
              `<div class="between"><b>${esc(v.name)}</b><small>${esc(v.status)} · ${Math.round(v.percent)}%</small>${act("abortjob:" + i, "Отменить", "x")}</div>`,
          )
          .join("") || "Все задачи завершены",
      );
  }
  function queueDialog() {
    dialog(
      "Очередь экспорта",
      '<div id="jobList" class="stack"></div><small>Можно свернуть Forge или сменить раздел. Для завершения оставь приложение запущенным.</small>',
    );
    queueUI();
  }
  async function runQueue() {
    const v = queue[0];
    if (!v || v.active) return;
    v.active = true;
    v.status = "Подготовка";
    queueUI();
    try {
      const res = await worker(
        "render",
        v.edit,
        v.ac.signal,
        (status, percent) => {
          v.status = status;
          v.percent = percent;
          queueUI();
        },
      );
      v.doc.exported = res.path;
      v.doc.notice = "Сохранено · " + res.path;
    } catch (e) {
      v.doc.notice = v.ac.signal.aborted ? "Экспорт отменён" : e.message;
    } finally {
      toast(v.doc.notice);
      queue.shift();
      queueUI();
      save(true);
      if (queue.length) runQueue();
    }
  }
  window.addEventListener("beforeunload", (e) => {
    if (queue.length || controller) {
      e.preventDefault();
      e.returnValue = "";
    }
  });
  function queueRender(format = edit.format) {
    if (!Object.hasOwn(formats, format))
      return toast("Неверный формат экспорта");
    queue.push({
      doc,
      edit: { ...copy(edit), format },
      name: project.title + " · " + formats[format],
      ac: new AbortController(),
      status: "Ожидает",
      percent: 0,
    });
    queueUI();
    runQueue();
  }
  function abortJob(i) {
    if (!queue[i]) return;
    if (i === 0) queue[0].ac.abort();
    else queue.splice(i, 1);
    queueUI();
  }
  function beginTrim(e) {
    if (e.button !== 0) return;
    const bar = e.target.closest(".fBar");
    if (!bar) return;
    const [, track, index] = bar.dataset.two.split(":"),
      i = Number(index),
      clip = edit[track][i];
    const rect = bar.getBoundingClientRect(),
      left = e.clientX - rect.left,
      right = rect.right - e.clientX;
    const side =
      rect.width > 24 && Math.min(left, right) < 9
        ? left < right
          ? "in"
          : "out"
        : "move";
    if (track === "clips" && (side === "move" || clip.freeze)) return;
    if (!total()) return;
    e.preventDefault();
    stop();
    const ref = copy(clip),
      rate = total() / $(".fTracks").getBoundingClientRect().width;
    let pending = null;
    bar.setPointerCapture(e.pointerId);
    bar.onpointermove = (move) => {
      const dx = move.clientX - e.clientX;
      if (Math.abs(dx) < 3 && !pending) return;
      const next = (pending = copy(ref)),
        dt = Math.round(dx * rate * 30) / 30;
      let offset = 0,
        delta = 0;
      if (side === "move") {
        next.at = clamp(ref.at + dt, 0, Math.max(0, total() - 1 / 30));
        offset = next.at - ref.at;
      } else if (track === "titles") {
        if (side === "in") {
          next.at = clamp(ref.at + dt, 0, ref.at + ref.duration - 0.1);
          next.duration = ref.duration + ref.at - next.at;
          offset = next.at - ref.at;
        } else next.duration = clamp(ref.duration + dt, 0.1, 21600);
        delta = next.duration - ref.duration;
      } else {
        const speed = ref.speed || 1,
          m = find(ref.src);
        if (side === "in") {
          next.a = clamp(
            ref.a + dt * speed,
            track === "audio" ? Math.max(0, ref.a - ref.at) : 0,
            ref.b - 0.05,
          );
          offset = (next.a - ref.a) / speed;
          if (track === "audio") next.at = Math.max(0, ref.at + offset);
          delta = -offset;
        } else {
          next.b = clamp(
            ref.b + dt * speed,
            ref.a + 0.05,
            m?.kind === "image" ? 3600 : m?.duration || ref.b,
          );
          delta = (next.b - ref.b) / speed;
        }
      }
      bar.style.transform = "translateX(" + offset / rate + "px)";
      bar.style.width = Math.max(3, rect.width + delta / rate) + "px";
      info(
        side === "move"
          ? "Старт · " + tm(next.at)
          : track === "titles"
            ? "Длина · " + tm(next.duration)
            : tm(next.a) + " — " + tm(next.b),
      );
    };
    bar.onpointerup = () => {
      bar.onpointermove = null;
      bar.onpointerup = null;
      if (!pending) return;
      change(() => {
        edit[track][i] = pending;
        state.track = track;
        state.sel = i;
        state.pos = start(pending, i);
      });
    };
    bar.onpointercancel = () => refresh();
  }

  function bind(p) {
    if (!inStudio()) {
      workspace(p);
      return;
    }
    mount = $("#forge2");
    $("#fDepth").value = state.depth;
    updateMode();
    preview = $("#fVideo");
    source = null;
    preview.onerror = () => {
      if (running()) info("Нет файла или кодека. Повтори импорт из оригинала.");
    };
    mount.onpointerdown = beginTrim;
    mount.onclick = (e) => {
      const b = e.target.closest("[data-two]");
      if (b) return action(b.dataset.two);
      if (e.target.closest(".fTracks")) {
        const r = $(".fTracks").getBoundingClientRect();
        return seek((total() * (e.clientX - r.left)) / r.width);
      }
      if (e.target.closest(".fStage") && edit.clips.length) play();
    };
    mount.oninput = (e) => {
      const el = e.target;
      if (el.id === "fFilter") {
        state.filter = el.value;
        fileList();
      }
      if (el.id === "fZoom") {
        state.zoom = +el.value;
        timeline();
        seek(state.pos);
      }
      if (el.id === "fAsk") state.draft = el.value;
    };
    mount.onchange = (e) => {
      const el = e.target,
        d = el.dataset;
      if (el.id === "fFiles") {
        files(Array.from(el.files));
        el.value = "";
        return;
      }
      if (el.id === "fDepth") state.depth = el.value;
      if (el.id === "fScript") state.script = el.checked;
      if (el.id === "fScope") {
        state.scope = el.value;
        $("#fDepth").disabled = $("#fDensity").disabled =
          state.scope === "text";
      }
      if (el.id === "fDensity") state.density = +el.value;
      if (["fScope", "fDensity"].includes(el.id)) estimate21();
      if (el.id === "fAuto") state.auto = el.checked;
      if (el.id === "fSubs") change(() => (edit.subs = el.checked));
      if (d.pref)
        change(
          () =>
            (edit[d.pref] =
              d.pref === "format" ? el.value : el.value === "true"),
        );
      if (d.word != null) {
        const m = find(locate(state.pos)[0]?.src);
        if (m)
          change(
            () => (edit.captions[m.id][+d.word].text = el.value.slice(0, 240)),
          );
      }
      if (d.edit && chosen())
        change(() => {
          const c = chosen();
          c[d.edit] =
            el.type === "number"
              ? clamp(+el.value, +el.min, +el.max)
              : el.type === "checkbox"
                ? el.checked
                : el.value;
          if (d.edit === "a" || d.edit === "at")
            state.pos = start(c, state.sel);
        });
    };
    mount.ondragover = (e) => {
      e.preventDefault();
    };
    mount.ondragstart = (e) => {
      const el = e.target.closest("[draggable=true]");
      if (!el) return;
      e.dataTransfer.setData(
        "application/forge",
        el.dataset.media != null
          ? "m" + el.dataset.media
          : "c" + el.dataset.index,
      );
    };
    mount.ondrop = (e) => {
      e.preventDefault();
      if (e.dataTransfer.files.length) return files([...e.dataTransfer.files]);
      const code = e.dataTransfer.getData("application/forge"),
        i = Number(code.slice(1));
      if (code.startsWith("m") && doc.media[i]) return insert(doc.media[i]);
      const j = Number(e.target.closest(".fLane1 [data-index]")?.dataset.index);
      if (code.startsWith("c") && edit.clips[i] && edit.clips[j] && i !== j)
        change(() => {
          edit.clips.splice(j, 0, edit.clips.splice(i, 1)[0]);
          state.track = "clips";
          state.sel = j;
          state.pos = base(j);
        });
    };
    observer = new ResizeObserver(() => {
      if (running()) {
        timeline();
        $(".fCursor").style.left = (100 * state.pos) / (total() || 1) + "%";
      }
    });
    observer.observe($(".fScroll"));
    refresh();
    if (queue.length) queueUI();
  }
  function workspace(p) {
    const main = $("main");
    if (page === "home" || full || immersive) return;
    const existing = main.querySelector(".rail18");
    existing?.remove();
    const group = groups.find(([, items]) => items.includes(page));
    if (page === "settings") {
      const list = [...main.querySelectorAll("h2,h3")].filter((el) =>
        el.closest(".box"),
      );
      const shelf = document.createElement("div");
      shelf.className = "rail18 fShelf";
      list.forEach((h) => {
        const b = document.createElement("button");
        b.className = "mini ghost";
        b.textContent = h.textContent;
        b.onclick = () =>
          h.closest(".box").scrollIntoView({
            block: "center",
            behavior: db.motion ? "smooth" : "auto",
          });
        shelf.append(b);
      });
      main.prepend(shelf);
      return;
    }
    if (!group || page === "room") return;
    const [, items] = group,
      wrap = document.createElement("div");
    wrap.className = "rail18 fShelf";
    wrap.innerHTML =
      items
        .map((k) =>
          B(
            "nav:" + k,
            tabs[k][0],
            tabs[k][1],
            k === page ? "on mini" : "ghost mini",
          ),
        )
        .join("") +
      '<span class="grow"></span>' +
      B("nav:chat2", "Обсудить с ИИ", "spark", "mini ghost");
    main.prepend(wrap);
    const selected = wrap.querySelector(".on");
    if (selected)
      wrap.scrollLeft = Math.max(0, selected.offsetLeft - wrap.offsetLeft - 30);
  }
  function leave() {
    if (!mount) return;
    stop();
    controller?.abort();
    controller = null;
    observer?.disconnect();
    mount = null;
    preview.removeAttribute("src");
    preview.load();
    preview = null;
  }
  document.addEventListener(
    "keydown",
    (e) => {
      if (!running() || $("#pop").open || e.altKey || e.isComposing) return;
      if (e.target.matches("input,textarea,select,[contenteditable]")) {
        if (e.target.id === "fAsk" && e.ctrlKey && e.key === "Enter") {
          e.preventDefault();
          send();
        }
        return;
      }
      const k = e.ctrlKey
        ? {
            KeyZ: e.shiftKey ? "redo" : "undo",
            KeyY: "redo",
            KeyD: "duplicate",
          }[e.code]
        : {
            KeyB: "split",
            Space: "play",
            ArrowLeft: "prev",
            ArrowRight: "next",
            Delete: "delete",
            KeyM: "mark",
          }[e.code];
      if (k) {
        e.preventDefault();
        e.stopImmediatePropagation();
        action(k);
      }
    },
    true,
  );
  function projectStrip(p) {
    const d = p.forge2;
    const imgs = d?.media.filter((m) => m.thumb).slice(0, 4) || [];
    return `<div class="fStrip">${imgs.map((m) => '<img alt="" src="' + esc(m.thumb) + '">').join("")}<b>${d ? tm(total(d.edit)) + " · " + d.media.length + " файл." : "Открыть проект"}</b></div>`;
  }
  function valid(d) {
    if (!d) return true;
    const key = (s) =>
      typeof s === "string" &&
      /^[a-f0-9]{64}\.(mp4|mov|webm|mkv|m4v|mp3|wav|aac|ogg|flac|m4a|opus|png|jpg|jpeg|webp)$/.test(
        s,
      );
    const all = (a, f) =>
      Array.isArray(a) && a.every((x) => x && typeof x === "object" && f(x));
    const finite = (...a) => a.every((v) => Number.isFinite(v) && v >= 0);
    const range = (c) =>
      key(c.src) &&
      finite(c.a, c.b, c.volume, c.fade) &&
      c.b > c.a &&
      c.volume <= 1;
    const tracks = (e) =>
      e &&
      all(
        e.clips,
        (c) =>
          range(c) &&
          finite(c.speed, c.zoom, c.x, c.freeze) &&
          c.speed >= 0.25 &&
          c.speed <= 4 &&
          c.zoom >= 1 &&
          Object.hasOwn(looks, c.look),
      ) &&
      all(e.audio, (c) => range(c) && finite(c.at)) &&
      all(
        e.titles,
        (t) => finite(t.at, t.duration) && typeof t.text === "string",
      );
    const sequence = (e) =>
      tracks(e) &&
      Object.hasOwn(formats, e.format) &&
      e.captions &&
      Object.entries(e.captions).every(
        ([k, v]) =>
          key(k) &&
          all(v, (row) => finite(row.a, row.b) && typeof row.text === "string"),
      );
    return (
      sequence(d.edit) &&
      all(
        d.media,
        (m) =>
          key(m.id) &&
          ["video", "audio", "image"].includes(m.kind) &&
          typeof m.name === "string" &&
          finite(m.duration) &&
          (!m.thumb ||
            /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(m.thumb)),
      ) &&
      all(d.versions, (v) => sequence(v.edit)) &&
      all(d.markers, (m) => finite(m.at)) &&
      all(
        d.chat,
        (x) =>
          typeof x.text === "string" &&
          (!x.plan ||
            (x.plan.complete
              ? sequence(x.plan) &&
                all(x.plan.markers, (m) => finite(m.at)) &&
                Array.isArray(x.plan.exports)
              : tracks(x.plan))) &&
          (!x.log || Array.isArray(x.log)) &&
          (!x.actions || all(x.actions, (a) => typeof a.op === "string")) &&
          (!x.shots || Array.isArray(x.shots)) &&
          (!x.script || Array.isArray(x.script)),
      )
    );
  }
  return {
    valid,
    queueDialog,
    projectStrip,
    home,
    navigation,
    top,
    view,
    bind,
    leave,
    transfer,
  };
})();
