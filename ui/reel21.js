"use strict";
let source21 = null,
  token21 = "";
const post21 = (op, body, signal) =>
  fetch("video21?op=" + op + "&id=" + encodeURIComponent(token21), {
    method: "POST",
    headers: { "X-Forge-Video": "local" },
    body,
    signal,
  });
function clearJob21() {
  if (token21) post21("clear", "").catch(() => {});
  token21 = "";
}
async function run21(op, data, signal, notify) {
  if (!token21) {
    notify(0, "Готовлю временную копию на этом ПК");
    const res = await post21("load", source21, signal);
    if (!res.ok) throw Error(await res.text());
    token21 = await res.text();
  }
  const response = await post21(op, JSON.stringify(data), signal);
  if (!response.ok) {
    if (response.status === 404) token21 = "";
    throw Error(await response.text());
  }
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let line = "",
    result;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    const lines = (line + value).split("\n");
    line = lines.pop();
    for (const s of lines.filter(Boolean)) {
      const r = JSON.parse(s);
      if (r.error) throw Error(r.error);
      if (r.result) result = r.result;
      else notify(r.progress, r.message);
    }
  }
  if (!result) throw Error("Обработка прервана");
  return result;
}

const stamp21 = (t) =>
  String(Math.floor(t / 60)).padStart(2, "0") +
  ":" +
  String(Math.floor(t % 60)).padStart(2, "0") +
  "." +
  String(Math.floor(t * 10) % 10);
function end21(clips, index = clips.length) {
  return clips.slice(0, index).reduce((s, c) => s + Math.max(1,Math.round((c.b-c.a)*30)), 0)/30;
}
function edit21(state, ids, op, time) {
  const { clips } = state;
  if (op === "del") state.clips = clips.filter((c) => !ids.has(c.id));
  if (op === "split") {
    const i = clips.findIndex(
      (c, j) =>
        time >= end21(clips, j) + 0.15 && time <= end21(clips, j + 1) - 0.15,
    );
    if (i < 0) return false;
    const c = clips[i],
      at = +(c.a + time - end21(clips, i)).toFixed(3);
    clips.splice(i, 1, { ...c, b: at }, { ...c, a: at, id: uid() });
  }
  return true;
}
function srt21(plan) {
  const stamp = (t) => {
    const ms = Math.round(1000 * t);
    return (
      [
        Math.floor(ms / 3600000),
        Math.floor(ms / 60000) % 60,
        Math.floor(ms / 1000) % 60,
      ]
        .map((n) => String(n).padStart(2, "0"))
        .join(":") +
      "," +
      String(ms % 1000).padStart(3, "0")
    );
  };
  let result = "",
    n = 0;
  plan.clips.forEach((c, i) => {
    const base = end21(plan.clips, i);
    for (const s of plan.captions) {
      const a = Math.max(s.a, c.a),
        b = Math.min(s.b, c.b);
      if (a >= b || !s.text.trim()) continue;
      result +=
        ++n +
        "\n" +
        stamp(base + a - c.a) +
        " --> " +
        stamp(base + b - c.a) +
        "\n" +
        s.text.trim() +
        "\n\n";
    }
  });
  return result;
}
function openReel21() {
  if (!source21 || !ed?.v || cutting) return toast("Открой видео в студии");
  edPause();
  const project = current(),
    key = [source21.name, source21.size, source21.lastModified].join("|"),
    saved = project.montage21?.[key];
  modal(
    "Автошортс · видео",
    `<section id="reel21">
 <div class="top21"><b title="${esc(source21.name)}">${esc(source21.name)}</b>
 <label>Моментов <select id="count21">${[3, 5, 7, 10].map((n) => "<option " + (n === 5 ? "selected" : "") + ">" + n + "</option>").join("")}</select></label>
 <label>Длина <select id="size21">${[4, 7, 10, 15].map((n) => '<option value="' + n + '" ' + (n === 7 ? "selected" : "") + ">" + n + " с</option>").join("")}</select></label>
 <select id="style21" title="По каким признакам выбирать моменты"><option value="auto">Автовыбор</option><option value="action">Экшен</option><option value="voice">Реплики</option></select>
 <label><input id="speech21" type="checkbox" checked> Речь · RU</label>
 <button id="whole21" title="Открыть всю запись на шкале. Ctrl+Z вернёт предыдущую нарезку.">Весь файл</button>
 <button class="primary" id="scan21">${I("spark")} Анализировать</button></div>
 <div id="task21" hidden><span></span><progress max="100"></progress><button id="cancel21" class="mini">Отмена</button></div>
 <div id="notice21" role="status"></div>
 <div id="empty21">Выбери количество и длину моментов. Forge сравнит движение, громкость и речь на этом компьютере. Исходное видео сохранится без изменений.</div>
 <div id="desk21" hidden>
 <section class="layout21">
 <div class="monitor21"><video playsinline preload="auto" id="source21" hidden></video><canvas width="720" height="1280" id="screen21"></canvas></div>
 <div class="library21"><div class="between"><b>Моменты</b><small id="score21"></small></div><div id="list21"></div></div>
 <div class="detail21"><div class="between"><b>Фрагмент</b><small id="length21"></small></div><div id="fields21"></div>
 <div class="between"><label><input type="checkbox" id="subs21"> Субтитры</label><button class="mini" id="addSub21">+ Фраза</button><button class="mini" id="srt21">SRT</button></div>
 <div id="words21"></div>
 <div class="row"><select id="format21"><option value="crop">9:16 · Заполнить</option><option value="fit">9:16 · Весь кадр</option><option value="wide">16:9 · Широкий</option></select>
 <select id="color21"><option value="gold">Золото</option><option value="lime">Лайм</option><option value="cyan">Мята</option></select></div>
 <div class="between"><label><input id="line21" type="checkbox"> Прогресс</label><label><input id="hd21" type="checkbox"> 1080p</label></div>
 <button id="render21" class="primary">${I("dl")} Экспорт MP4</button></div>
 </section>
 <div class="tools21"><button id="play21">${I("play")}</button><b id="clock21"></b>
 <button title="Разрезать по курсору · B" id="split21">Разрезать · B</button><button id="undo21" title="Ctrl+Z">${I("undo")}</button><button id="redo21" title="Ctrl+Y">${I("redo")}</button>
 <button id="all21">Все</button><button id="del21">${I("trash")} Удалить</button>
 <small>Ctrl · выбор　Shift · диапазон　Del · убрать без зазора</small>
 <button id="zoomOut21">−</button><button id="zoomIn21">+</button></div>
 <div id="scroll21"><div id="timeline21"><div id="ruler21"></div><div id="clips21"></div><i id="head21"></i></div></div>
 <div class="between"><small>Потяни край для обрезки. Перетащи фрагмент для смены порядка.</small><small id="total21"></small></div>
 </div></section>`,
  );
  const box = $("#reel21"),
    video = $("#source21"),
    screen = $("#screen21"),
    ctx = screen.getContext("2d");
  let job = null,
    model = saved ? structuredClone(saved) : null,
    at = 0,
    index = 0,
    anchor = 0,
    selected = new Set(),
    zoom = 1,
    playing = false,
    raf = 0,
    undo = [],
    redo = [],
    locked = false;
  video.src = mediaURL;
  const note = (s) => {
    $("#notice21").textContent = s;
  };
  const clips = () => model?.clips || [],
    now = () => clips()[index],
    total = () => end21(clips());
  const persist = () => {
    (project.montage21 ??= {})[key] = model;
    save();
  };
  function checkpoint() {
    undo.push(structuredClone(model));
    if (undo.length > 35) undo.shift();
    redo = [];
    $("#undo21").disabled = false;
    $("#redo21").disabled = true;
  }
  function pause() {
    playing = false;
    video.pause();
    cancelAnimationFrame(raf);
    if (box.isConnected) $("#play21").innerHTML = I("play");
  }
  function stop() {
    job?.abort();
    pause();
    video.removeAttribute("src");
    video.load();
    document.removeEventListener("keydown", keyboard, true);
  }
  $("#pop").addEventListener("close", stop, { once: true });
  function status(n, s) {
    if (!box.isConnected) return;
    $("#task21 progress").value = n;
    $("#task21 span").textContent = Math.round(n) + "% · " + s;
  }
  async function execute(op) {
    if (locked) return;
    pause();
    locked = true;
    job = new AbortController();
    $("#desk21").inert = $(".top21").inert = true;
    $("#task21").hidden = false;
    note("");
    try {
      const cfg =
        op === "scan"
          ? {
              count: +$("#count21").value,
              seconds: +$("#size21").value,
              speech: $("#speech21").checked,
              style: $("#style21").value,
            }
          : model;
      const reply = await run21(op, cfg, job.signal, status);
      if (!box.isConnected || job.signal.aborted) return;
      if (op === "scan") {
        if (model) checkpoint();
        model = {
          ...reply,
          format: "crop",
          color: "gold",
          subs: true,
          progress: true,
          hd: false,
        };
        model.clips.forEach((c) => (c.id = uid()));
        persist();
        reset();
        note(reply.notice || "");
      } else {
        const r = await post21("file", "", job.signal);
        if (!r.ok) throw Error(await r.text());
        const blob = await r.blob();
        if (!blob.size) throw Error("Пустой результат");
        download("Forge-Highlights-" + Date.now() + ".mp4", blob);
        note(
          "Сохранено · " +
            reply.frames +
            " кадров · " +
            (blob.size / 1048576).toFixed(1) +
            " МБ",
        );
      }
    } catch (e) {
      if (box.isConnected)
        note(job.signal.aborted ? "Обработка отменена" : e.message);
    } finally {
      locked = false;
      job = null;
      if (box.isConnected) {
        $("#desk21").inert = $(".top21").inert = false;
        $("#task21").hidden = true;
      }
    }
  }
  $("#whole21").onclick = () => {
    if (locked) return;
    if (!ed.ready || !Number.isFinite(ed.v.duration))
      return note("Подожди загрузки видео");
    if (model) checkpoint();
    const length = ed.v.duration;
    model = {
      format: "wide",
      color: "gold",
      subs: true,
      progress: false,
      hd: false,
      wave: [0],
      captions: [],
      ...model,
      duration: length,
      clips: [
        {
          id: uid(),
          a: 0,
          b: length,
          peak: length / 2,
          score: "—",
          why: "Вся запись",
          x: 0.5,
          fx: false,
        },
      ],
    };
    persist();
    reset();
    note("Весь файл на шкале · B разделит по курсору. Экспорт до 5 минут.");
  };
  $("#cancel21").onclick = () => job?.abort();
  $("#scan21").onclick = () => execute("scan");
  $("#render21").onclick = () => execute("export");
  function reset() {
    pause();
    $("#empty21").hidden = true;
    $("#desk21").hidden = false;
    $("#scan21").textContent = "Пересобрать";
    $("#format21").value = model.format;
    $("#color21").value = model.color;
    for (const [id, k] of [
      ["hd21", "hd"],
      ["line21", "progress"],
      ["subs21", "subs"],
    ])
      $("#" + id).checked = model[k];
    at = 0;
    index = anchor = 0;
    selected = new Set(
      clips()
        .slice(0, 1)
        .map((c) => c.id),
    );
    redraw();
    seek(0);
  }
  function clipText(c) {
    return (
      model.captions
        .filter((s) => s.a < c.b && s.b > c.a && s.text)
        .map((s) => s.text)
        .join(" ") || c.why
    );
  }
  function draw() {
    if (!box.isConnected || !model) return;
    const w = model.format === "wide" ? 1280 : 720,
      h = model.format === "wide" ? 720 : 1280;
    if (screen.width !== w) {
      screen.width = w;
      screen.height = h;
    }
    const c = now();
    if (c && video.readyState < 2) return;
    ctx.fillStyle = "#101324";
    ctx.fillRect(0, 0, w, h);
    if (!c || !video.videoWidth) return;
    const t = video.currentTime,
      fit = model.format === "fit";
    const pulse = c.fx ? Math.max(0, 1 - Math.abs(t - c.peak) / 0.41) ** 2 : 0;
    const scale =
      (fit ? Math.min : Math.max)(w / video.videoWidth, h / video.videoHeight) *
      (1 + 0.125 * pulse);
    const dw = scale * video.videoWidth,
      dh = scale * video.videoHeight;
    if (fit) {
      ctx.globalAlpha = 0.32;
      ctx.filter = "blur(24px)";
      ctx.drawImage(video, -25, -25, w + 50, h + 50);
      ctx.globalAlpha = 1;
      ctx.filter = "none";
    }
    ctx.drawImage(video, (w - dw) * (fit ? 0.5 : c.x), (h - dh) / 2, dw, dh);
    ctx.fillStyle = "rgba(255,240,200," + pulse * 0.115 + ")";
    ctx.fillRect(0, 0, w, h);
    const row =
      model.subs &&
      model.captions.find((s) => t >= s.a && t < s.b + 0.04 && s.text.trim());
    const color = { gold: "#ffdc53", lime: "#dcff50", cyan: "#53ffe5" }[
      model.color
    ];
    if (row) {
      const words = row.text.trim().split(/\s+/),
        lines = [[]];
      const times =
        row.at?.length === words.length
          ? row.at
          : words.map((_, i) => row.a + (i * (row.b - row.a)) / words.length);
      const active = Math.max(0, times.filter((v) => v <= t).length - 1);
      ctx.font = "bold 49px Arial";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 8;
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#101225";
      words.forEach((word, n) => {
        let line = lines.at(-1);
        if (
          line.length &&
          ctx.measureText([...line.map((x) => x.word), word].join(" ")).width >
            w * 0.855
        ) {
          lines.push([]);
          line = lines.at(-1);
        }
        line.push({ word, n });
      });
      const base =
          2 *
          Math.floor(
            lines.findIndex((line) => line.some((z) => z.n === active)) / 2,
          ),
        visible = lines.slice(base, base + 2);
      visible.forEach((line, j) => {
        let x = Math.max(
          12,
          (w - ctx.measureText(line.map((v) => v.word).join(" ")).width) / 2,
        );
        const y =
          h * (w < h ? 0.749 : 0.81) + (j - (visible.length - 1) * 0.5) * 60;
        for (const { word, n } of line) {
          ctx.fillStyle = n === active ? color : "white";
          ctx.strokeText(word, x, y, w * 0.88);
          ctx.fillText(word, x, y, w * 0.88);
          x += ctx.measureText(word + " ").width;
        }
      });
    }
    if (model.progress) {
      ctx.fillStyle = color;
      ctx.fillRect(0, h - 6, (w * at) / total(), 6);
    }
  }
  video.onseeked = video.onloadeddata = draw;
  function cursor() {
    $("#clock21").textContent = stamp21(at) + " / " + stamp21(total());
    $("#render21").disabled = total() > 300.01 || !now();
    $("#render21").title =
      total() > 300.01 ? "Сократи нарезку до 5 минут" : "Сохранить видео";
    $("#head21").style.left = (100 * at) / (total() || 1) + "%";
    if (playing) {
      const rail = $("#scroll21"),
        x = (rail.scrollWidth * at) / total();
      if (x > rail.scrollLeft + rail.clientWidth || x < rail.scrollLeft)
        rail.scrollLeft = x - 75;
    }
  }
  function seek(t) {
    if (!clips().length) {
      at = 0;
      cursor();
      draw();
      return;
    }
    at = clamp(t, 0, total());
    let i = clips().findIndex((c, j) => at < end21(clips(), j + 1) - 0.00001);
    if (i < 0) i = clips().length - 1;
    if (i !== index) {
      index = i;
      anchor = i;
      selected = new Set([now().id]);
      detail();
      mark();
    }
    video.currentTime = Math.max(
      now().a,
      Math.min(now().b - 0.015, now().a + at - end21(clips(), index)),
    );
    cursor();
    draw();
  }
  async function play() {
    if (playing) return pause();
    if (!now() || locked) return;
    if (at >= total() - 0.03) seek(0);
    playing = true;
    $("#play21").innerHTML = I("pause");
    try {
      await video.play();
    } catch {
      pause();
      return;
    }
    function tick() {
      if (!playing || !box.isConnected || !now()) return pause();
      if (!video.seeking) {
        if (video.currentTime >= now().b - 0.014 || video.ended) {
          if (index === clips().length - 1) {
            at = total();
            cursor();
            draw();
            return pause();
          }
          seek(end21(clips(), index + 1));
          if (video.paused) video.play().catch(pause);
        } else {
          at = end21(clips(), index) + Math.max(0, video.currentTime - now().a);
          cursor();
          draw();
        }
      }
      raf = requestAnimationFrame(tick);
    }
    tick();
  }
  $("#play21").onclick = screen.onclick = play;

  function mark() {
    for (const node of box.querySelectorAll("[data-clip21]")) {
      const c = clips()[+node.dataset.clip21];
      node.classList.toggle("chosen21", !!c && selected.has(c.id));
      node.classList.toggle("focus21", +node.dataset.clip21 === index);
    }
    $("#del21").textContent = "Удалить · " + selected.size;
    $("#del21").disabled = !selected.size;
  }
  function choose(i, e = {}, time) {
    pause();
    const c = clips()[i];
    if (!c) return;
    if (e.shiftKey) {
      selected = new Set(
        clips()
          .slice(Math.min(i, anchor), Math.max(i, anchor) + 1)
          .map((l) => l.id),
      );
    } else if (e.ctrlKey || e.metaKey) {
      if (selected.has(c.id)) {
        selected.delete(c.id);
        mark();
        return;
      }
      selected.add(c.id);
      anchor = i;
    } else {
      selected = new Set([c.id]);
      anchor = i;
    }
    index = i;
    mark();
    detail();
    seek(
      time ??
        end21(clips(), i) +
          Math.max(0, Math.min(c.peak - c.a, c.b - c.a - 0.03)),
    );
  }
  function detail() {
    const c = now();
    $("#length21").textContent = c ? (c.b - c.a).toFixed(2) + " с" : "";
    $("#fields21").innerHTML = c
      ? `<div class="row"><label>Вход, с<input type="number" step=".05" min="0" data-point21="a" value="${c.a}"></label><label>Выход, с<input type="number" step=".05" data-point21="b" value="${c.b}"></label></div>
   <div class="row"><label><input id="pulse21" type="checkbox" ${c.fx ? "checked" : ""}> Акцент</label><label>Кадр<input type="range" min="0" max="1" step=".01" id="pos21" value="${c.x}"></label></div>`
      : "";
    $("#words21").innerHTML = c
      ? model.captions
          .map((r, j) =>
            r.b <= c.a || r.a >= c.b
              ? ""
              : `<div><button class="jump21" data-sub21="${j}">${stamp21(r.a)}</button><input data-text21="${j}" value="${esc(r.text)}" maxlength="95"><button data-drop21="${j}" title="Убрать фразу">×</button></div>`,
          )
          .join("")
      : "";
    if (!$("#words21").children.length)
      $("#words21").innerHTML = "<small>Нет фраз на этом участке</small>";
    $("#addSub21").disabled = !c;
    if (!c) return;
    $("#pos21").onpointerdown = () => checkpoint();
    $("#pos21").oninput = (e) => {
      c.x = +e.target.value;
      draw();
      persist();
    };
    $("#pulse21").onchange = (e) => {
      checkpoint();
      c.fx = e.target.checked;
      draw();
      persist();
    };
    for (const el of box.querySelectorAll("[data-point21]"))
      el.onchange = () => {
        if (el.value === "") return detail();
        checkpoint();
        trim(c, el.dataset.point21, +el.value);
        refresh(index);
      };
    for (const el of box.querySelectorAll("[data-text21]")) {
      el.onfocus = () => {
        pause();
        checkpoint();
      };
      el.oninput = () => {
        const r = model.captions[+el.dataset.text21];
        r.text = el.value;
        r.at = [];
        persist();
        draw();
      };
      el.onchange = () => {
        tracks();
        mark();
      };
    }
  }
  function trim(c, key, value) {
    c[key] = +clamp(
      value,
      key === "a" ? 0 : c.a + 0.15,
      key === "a" ? c.b - 0.15 : model.duration,
    ).toFixed(3);
    c.peak = clamp(c.peak, c.a + 0.05, c.b - 0.05);
  }
  function tracks() {
    $("#list21").innerHTML =
      clips()
        .map(
          (c, i) =>
            `<button data-clip21="${i}"><strong>${String(i + 1).padStart(2, "0")}</strong><span><b>${stamp21(c.a)} — ${stamp21(c.b)}</b><small>${esc(clipText(c))}</small></span><em title="${esc(c.why)} · относительная оценка">${c.score}</em></button>`,
        )
        .join("") ||
      "<small>Список пуст. Нажми Ctrl+Z, чтобы вернуть удаление.</small>";
    $("#timeline21").style.width = zoom * 100 + "%";
    const n = 8 * zoom;
    $("#ruler21").innerHTML = Array.from(
      { length: n },
      (_, i) => "<small>" + stamp21((total() * i) / n) + "</small>",
    ).join("");
    $("#clips21").innerHTML = clips()
      .map((c, i) => {
        const bars = Array.from({ length: 72 }, (_, k) => {
          const pos = (c.a + ((c.b - c.a) * k) / 72) / model.duration;
          return (
            '<i style="height:' +
            Math.max(5, model.wave[Math.floor(pos * model.wave.length)] || 0) +
            '%"></i>'
          );
        }).join("");
        return `<div data-clip21="${i}" title="${esc(clipText(c))}"><span data-edge21="a"></span><b>${String(i + 1).padStart(2, "0")} · ${stamp21(c.a)}</b><div class="wave21">${bars}</div><small>${esc(clipText(c))}</small><span data-edge21="b"></span></div>`;
      })
      .join("");
    widths();
    $("#total21").textContent =
      stamp21(model.duration) +
      " → " +
      stamp21(total()) +
      (total() > 300 ? " · экспорт до 5 мин" : "");
    $("#score21").textContent = clips().length + " · оценка / 100";
  }
  function widths() {
    [...$("#clips21").children].forEach(
      (el, i) => (el.style.flex = clips()[i].b - clips()[i].a + " 1 0%"),
    );
  }
  function redraw() {
    tracks();
    mark();
    detail();
    cursor();
    $("#undo21").disabled = !undo.length;
    $("#redo21").disabled = !redo.length;
    for (const id of ["play21", "split21", "render21", "all21", "srt21"])
      $("#" + id).disabled = !clips().length;
  }
  function refresh(i) {
    pause();
    index = anchor = clamp(i, 0, Math.max(0, clips().length - 1));
    selected = new Set(now() ? [now().id] : []);
    persist();
    redraw();
    seek(end21(clips(), index));
  }
  function change(op) {
    if (locked || !model) return;
    pause();
    if (op === "undo" || op === "redo") {
      const [from, to] = op === "undo" ? [undo, redo] : [redo, undo];
      if (!from.length) return;
      to.push(model);
      model = from.pop();
      persist();
      reset();
      return;
    }
    if (op === "all") {
      selected = new Set(clips().map((c) => c.id));
      mark();
      return;
    }
    if (op === "del" && !selected.size) return;
    const first = clips().findIndex((c) => selected.has(c.id));
    const before = structuredClone(model);
    if (!edit21(model, selected, op, at))
      return note("Оставь хотя бы 0,15 с с каждой стороны разреза");
    undo.push(before);
    if (undo.length > 35) undo.shift();
    redo = [];
    refresh(op === "del" ? first : index + 1);
    note(
      op === "del"
        ? "Фрагменты убраны без зазоров · Ctrl+Z вернёт их"
        : "Разрез по курсору",
    );
  }
  for (const op of ["del", "all", "undo", "redo", "split"])
    $("#" + op + "21").onclick = () => change(op);
  $("#list21").onclick = (e) => {
    const el = e.target.closest("[data-clip21]");
    if (el) choose(+el.dataset.clip21, e);
  };
  $("#words21").onclick = (e) => {
    const s = e.target.dataset;
    if (s.sub21 != null) {
      pause();
      seek(
        end21(clips(), index) +
          Math.max(0, model.captions[+s.sub21].a - now().a + 0.02),
      );
    }
    if (s.drop21 != null) {
      checkpoint();
      model.captions.splice(+s.drop21, 1);
      persist();
      redraw();
      draw();
    }
  };
  $("#addSub21").onclick = () => {
    if (!now()) return;
    pause();
    checkpoint();
    const a = clamp(video.currentTime, now().a, now().b - 0.12);
    const r = { a, b: Math.min(now().b, a + 1.6), text: "Новая фраза", at: [] };
    const old = model.captions.find((s) => s.a <= a && s.b > a);
    if (old) {
      r.b = old.b;
      old.b = a;
    }
    const next = model.captions.find((s) => s.a > a);
    if (next) r.b = Math.min(r.b, next.a);
    model.captions.push(r);
    model.captions.sort((x, y) => x.a - y.a);
    persist();
    redraw();
    draw();
    box
      .querySelector('[data-text21="' + model.captions.indexOf(r) + '"]')
      ?.select();
  };
  $("#srt21").onclick = () => {
    const text = srt21(model);
    if (text) download("Forge.srt", "\ufeff" + text);
    else note("Нет субтитров для сохранения");
  };
  for (const [key, id] of [
    ["format", "format21"],
    ["color", "color21"],
    ["subs", "subs21"],
    ["progress", "line21"],
    ["hd", "hd21"],
  ]) {
    $("#" + id).onchange = (e) => {
      checkpoint();
      model[key] =
        e.target.type === "checkbox" ? e.target.checked : e.target.value;
      persist();
      draw();
      $("#undo21").disabled = false;
      $("#redo21").disabled = true;
    };
  }
  const timeAt = (x) => {
    const r = $("#timeline21").getBoundingClientRect();
    return clamp(((x - r.left) / r.width) * total(), 0, total());
  };
  $("#ruler21").onpointerdown = (e) => {
    pause();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    seek(timeAt(e.clientX));
    el.onpointermove = (v) => seek(timeAt(v.clientX));
    el.onlostpointercapture = () => (el.onpointermove = null);
  };
  $("#clips21").onpointerdown = (e) => {
    const el = e.target.closest("[data-clip21]");
    if (!el || e.button !== 0) return;
    const i = +el.dataset.clip21,
      edge = e.target.dataset.edge21;
    const c = clips()[i],
      value = c[edge],
      factor = total() / $("#timeline21").getBoundingClientRect().width;
    pause();
    el.setPointerCapture(e.pointerId);
    let dragged = false,
      target = i;
    el.onpointermove = (v) => {
      if (
        !el.hasPointerCapture(e.pointerId) ||
        (!dragged && Math.abs(v.clientX - e.clientX) < 5)
      )
        return;
      if (!dragged && edge) checkpoint();
      dragged = true;
      if (edge) {
        trim(c, edge, value + (v.clientX - e.clientX) * factor);
        widths();
        el.querySelector("b").textContent = stamp21(c.a) + " — " + stamp21(c.b);
      } else {
        const hit = document
          .elementFromPoint(v.clientX, v.clientY)
          ?.closest("#clips21>[data-clip21]");
        if (hit) {
          target = +hit.dataset.clip21;
          for (const x of $("#clips21").children)
            x.classList.toggle("target21", x === hit);
        }
      }
    };
    el.onlostpointercapture = () => {
      el.onpointermove = el.onlostpointercapture = null;
      if (!dragged)
        return choose(
          i,
          e,
          clamp(
            timeAt(e.clientX),
            end21(clips(), i),
            end21(clips(), i + 1) - 0.002,
          ),
        );
      if (!edge && i !== target) {
        checkpoint();
        clips().splice(target, 0, ...clips().splice(i, 1));
      }
      refresh(target);
    };
  };
  $("#zoomIn21").onclick = () => {
    zoom = Math.min(8, zoom * 2);
    tracks();
    mark();
  };
  $("#zoomOut21").onclick = () => {
    zoom = Math.max(1, zoom / 2);
    tracks();
    mark();
  };
  function keyboard(e) {
    if (
      !box.isConnected ||
      locked ||
      !model ||
      e.target.closest("textarea,input,select")
    )
      return;
    const op =
      e.ctrlKey || e.metaKey
        ? { KeyZ: e.shiftKey ? "redo" : "undo", KeyY: "redo", KeyA: "all" }[
            e.code
          ]
        : {
            KeyB: "split",
            Delete: "del",
            Backspace: "del",
            Space: "play",
            ArrowLeft: "left",
            ArrowRight: "right",
          }[e.code];
    if (!op) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (op === "play") return play();
    if (op === "left" || op === "right") {
      pause();
      seek(at + (op === "right" ? 1 : -1) / 30);
      return;
    }
    change(op);
  }
  document.addEventListener("keydown", keyboard, true);
  if (model) reset();
}
