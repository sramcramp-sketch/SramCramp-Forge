"use strict";
let mediaURL = "",
  mediaName = "",
  videoProject = "",
  original = null,
  art = new Image(),
  back = null,
  bgSrc = "",
  busyAudio = false,
  cutting = false,
  prompting = false,
  promptAt = 0,
  promptFrame,
  preflight = null;
art.src = "art.png";
async function openMic() {
  const ctx = new AudioContext({ sampleRate: 48000 });
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        autoGainControl: false,
        noiseSuppression: true,
      },
    });
    await ctx.resume();
    const src = ctx.createMediaStreamSource(stream),
      an = ctx.createAnalyser();
    src.connect(an);
    an.fftSize = 2048;
    let waveform = new Float32Array(an.fftSize),
      m = {
        stream,
        ctx,
        an,
        values: [],
        peak: 0,
        clipped: 0,
        loud: false,
        enough: 0,
        elapsed: 0,
      };
    m.talk = 0;
    m.vad = false;
    try {
      await loadDetector(ctx, src, m);
      return m;
    } catch (e) {
      console.warn("Detector unavailable", e.message);
    }
    let prev = performance.now();
    m.timer = setInterval(() => {
      let t = performance.now(),
        dt = Math.min(0.25, (t - prev) / 1000);
      prev = t;
      an.getFloatTimeDomainData(waveform);
      let mx = 0,
        avg = 0;
      for (let x of waveform) {
        avg += x * x;
        mx = Math.max(mx, Math.abs(x));
      }
      let rms = Math.sqrt(avg / waveform.length);
      m.loud = rms > 0.018;
      m.values.push(Math.round(100 * mx));
      m.peak = Math.max(m.peak, mx);
      if (mx >= 0.985) m.clipped += dt;
      if (m.loud) m.enough += dt;
      m.elapsed += dt;

      if (rec?.meter === m) {
        let d = (Date.now() - rec.t) / 1000;
        fill("#recClock", clock(d));
        drawWave($("#wave"), m.values.slice(-110));
        fill(
          "#level",
          mx === 0 ? "−∞ dB" : Math.round(20 * Math.log10(mx)) + " dB",
        );
        if (d >= 1200) stopTake();
      }
    }, 70);
    return m;
  } catch (e) {
    if (stream) stream.getTracks().forEach((x) => x.stop());
    ctx.close();
    throw e;
  }
}
function endMic(m) {
  if (m.node) {
    m.node.port.onmessage = null;
    m.node.disconnect();
  }
  clearInterval(m.timer);
  m.stream.getTracks().forEach((x) => x.stop());
  m.ctx.close().catch(() => {});
}
function stopMonitor() {
  if (monitor) {
    endMic(monitor);
    monitor = null;
  }
}
async function meterToggle() {
  if (!live || live.paused) return toast("Сначала запусти сессию");
  if (busyAudio || rec) return toast("Сейчас используется микрофон");
  if (monitor) {
    stopMonitor();
    render();
    return;
  }
  busyAudio = true;
  try {
    let m = await openMic();
    if (!live || live.paused) endMic(m);
    else {
      monitor = m;
      render();
    }
  } catch {
    toast("Микрофон недоступен. Проверь разрешение в Windows и браузере.");
  } finally {
    busyAudio = false;
  }
}
function drawWave(c, values) {
  if (!c) return;
  let w = (c.width = Math.max(300, c.clientWidth * 2)),
    h = (c.height = 124),
    g = c.getContext("2d"),
    n = Math.min(175, Math.floor(w / 6)),
    step = w / n;
  for (let i = 0; i < n; i++) {
    let level = Math.min(
      1,
      Math.max(
        0,
        ...values.slice(
          Math.floor((i * values.length) / n),
          Math.floor(((i + 1) * values.length) / n),
        ),
      ) / 100,
    );
    let v = Math.max(3, Math.sqrt(level) * h * 0.9);
    g.fillStyle =
      level > 0.96 ? "#ffbf6a" : level > 0.025 ? "#ff4258" : "#474855";
    g.fillRect(i * step, (h - v) / 2, step * 0.6, v);
  }
}
let fallbackAudio = {};
function takeURL(t) {
  return fallbackAudio[t.id] || "voice/" + t.id + ".webm";
}
async function take() {
  if (rec) return stopTake();
  if (busyAudio) return;
  stopMonitor();
  busyAudio = true;
  let m;
  try {
    const actor = page === "actor" ? mo : null;
    if (actor) {
      stopAudition();
      moPlaying = false;
    }
    let p = current(),
      s = p.scenes[activeScene];
    m = await openMic();
    if (
      (actor ? page !== "actor" || actor !== mo : page !== "voice") ||
      p !== current() ||
      p.scenes[activeScene] !== s
    ) {
      endMic(m);
      return;
    }
    let recorder = new MediaRecorder(m.stream, {
        mimeType: "audio/webm;codecs=opus",
        audioBitsPerSecond: 160000,
      }),
      chunks = [];
    let a = { p, s, t: Date.now(), meter: m, recorder, actor };
    recorder.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data);
    };
    recorder.onstop = async () => {
      clearTimeout(a.limit);
      busyAudio = true;
      let sec = (Date.now() - a.t) / 1000;
      rec = null;
      endMic(m);
      if (sec < 0.42 || !chunks.length) {
        toast("Слишком короткий дубль");
        busyAudio = false;
        render();
        return;
      }
      let id = uid(),
        blob = new Blob(chunks, { type: "audio/webm" }),
        failed = false;
      try {
        let r = await fetch("voice/" + id + ".webm", {
          method: "POST",
          body: blob,
        });
        if (!r.ok) throw Error();
      } catch {
        fallbackAudio[id] = URL.createObjectURL(blob);
        failed = true;
      }
      let values = [];
      for (let i = 0; i < 130; i++)
        values.push(
          Math.max(
            0,
            ...m.values.slice(
              Math.floor((i * m.values.length) / 130),
              Math.floor(((i + 1) * m.values.length) / 130),
            ),
          ),
        );
      const t = {
        id,
        sec,
        time: a.t,
        scene: s.id,
        title: actor ? "Персонаж · " + s.title : s.title,
        text: actor ? actor.actor.caption : s.text,
        peak: m.peak,
        clip: m.clipped,
        speech: m.vad ? m.talk : null,
        audible: m.enough,
        best: false,
        values,
        missing: failed,
      };
      p.takes.push(t);
      ledger().voice += sec;
      save(true);
      if (actor && mo === actor && page === "actor" && !failed) {
        try {
          await castVoice("mic_" + id, t.title + " · " + local(t.time));
        } catch (e) {
          toast(e.message);
        }
      }
      busyAudio = false;
      award();
      render();
      toast(
        failed
          ? "Не удалось сохранить. Скачай дубль до закрытия."
          : "Дубль сохранён · " + clock(sec),
      );
    };
    recorder.start(500);
    rec = a;
    if (actor)
      a.limit = setTimeout(() => {
        if (rec === a) stopTake();
      }, 89800);
    m.stream.getTracks()[0].onended = () => {
      if (rec === a) stopTake();
    };
    render();
  } catch (e) {
    if (m) endMic(m);
    rec = null;
    toast("Проверь доступ к микрофону и поддержку WebM в Edge или Chrome.");
  } finally {
    busyAudio = false;
  }
}
function stopTake() {
  if (rec && rec.recorder.state === "recording") {
    rec.recorder.stop();
    fill("#recButton", "Сохраняю…");
  }
}
function grade(t) {
  let notes = [];
  if (t.peak > 0.98)
    notes.push(
      "Пик у предела. Отодвинь микрофон и послушай громкие согласные.",
    );
  else if (t.peak < 0.08)
    notes.push("Низкий пик. Попробуй сесть ближе и переслушай.");
  else notes.push("Пик ниже предела. Проверь на слух окончания слов.");
  if (t.audible / t.sec < 0.3)
    notes.push("Много тихих участков. Проверь, что слышен голос.");
  let rate = Math.round((words(t.text) * 60) / t.sec);
  if (rate > 180)
    notes.push(
      "Если прочитан весь текст, попробуй дать больше воздуха последней фразе.",
    );
  return notes.join(" ");
}
function takeCard(t) {
  return (
    '<div class="box stack tight"><div class="between"><div><b>' +
    esc(t.title) +
    "</b> " +
    (t.best ? pill("★ Выбран") : "") +
    "<br><small>" +
    dateLabel(day(t.time)) +
    " · " +
    local(t.time) +
    " · " +
    t.sec.toFixed(1) +
    " с · " +
    (t.peak ? Math.round(20 * Math.log10(t.peak)) : "−∞") +
    ' дБ</small></div><div class="tools">' +
    B(
      "best:" + t.id,
      t.best ? "Снять выбор" : "В монтаж",
      "star",
      t.best ? "mini on" : "mini",
    ) +
    '<a class="btn mini" href="' +
    takeURL(t) +
    '" download="SC-' +
    t.time +
    '.webm" title="Скачать WebM">' +
    I("dl") +
    " WebM</a>" +
    B("wav:" + t.id, "WAV", "", "mini") +
    B("cast_take:" + t.id, "В персонажа", "people", "mini") +
    B("pitch:" + t.id, "Подача", "wave", "mini") +
    "</div></div>" +
    (t.missing && !fallbackAudio[t.id]
      ? empty("Дубль не найден на этом устройстве.")
      : '<canvas data-wave="' +
        t.id +
        '" style="width:100%;height:44px"></canvas><audio controls preload="metadata" src="' +
        takeURL(t) +
        '"></audio>') +
    "<small>" +
    (t.speech != null
      ? "Похоже на речь · " + t.speech.toFixed(1) + " с. "
      : "") +
    grade(t) +
    "</small>" +
    (t.text
      ? "<details><summary>Текст дубля · " +
        Math.round((words(t.text) * 60) / t.sec) +
        " слов/мин, если прочитан целиком</summary><p>" +
        esc(t.text) +
        "</p></details>"
      : "") +
    "</div>"
  );
}
function voiceView(p) {
  activeScene = clamp(activeScene, 0, p.scenes.length - 1);
  let s = p.scenes[activeScene];
  let here = p.takes.filter((t) => t.scene === s.id),
    rest = p.takes.filter((t) => t.scene !== s.id);
  return (
    projectBar(p) +
    '<div class="cols"><div class="stack"><div class="box panel stack"><div class="between">' +
    lab("Суфлёр · " + pad(activeScene + 1)) +
    '<div class="tools">' +
    B(
      "scroll",
      prompting ? "Пауза" : "Прокрутка",
      prompting ? "pause" : "play",
      "mini",
    ) +
    Q("cueSize", "expand", "Размер текста") +
    '</div></div><select id="voiceScene" ' +
    (rec ? "disabled" : "") +
    ">" +
    p.scenes
      .map(
        (x, i) =>
          '<option value="' +
          i +
          '" ' +
          (i === activeScene ? "selected" : "") +
          ">" +
          pad(i + 1) +
          " · " +
          esc(x.title) +
          "</option>",
      )
      .join("") +
    '</select><div id="prompter" tabindex="0" style="max-height:34vh;overflow:auto;white-space:pre-wrap;font-weight:700;font-size:' +
    (db.large ? 34 : 25) +
    'px;line-height:1.55;padding:6px 6px 6px 0">' +
    esc(s.text || "Добавь реплику в сценарии или запиши импровизацию.") +
    "</div><small>" +
    esc(s.sound || "Скажи фразу одному зрителю, затем сделай паузу.") +
    '</small><canvas id="wave" style="width:100%;height:62px;background:#0d0e1377;border-radius:10px"></canvas><div class="between"><time class="big" id="recClock">00:00</time><small id="level">' +
    clock(estimate(s)) +
    ' по плану</small><button class="primary" data-a="take" id="recButton">' +
    I(rec ? "stop" : "mic") +
    (rec ? "Стоп" : "Записать дубль") +
    '</button></div><small>Микрофон включается по кнопке. До 20 минут за дубль. Можно забрать звук в WAV для монтажа.</small></div><div class="between"><h2>Дубли сцены</h2>' +
    pill(here.length + " шт.") +
    "</div>" +
    here.slice().reverse().map(takeCard).join("") +
    (!here.length
      ? empty(
          "Прочитай первый вариант спокойно, второй — как будто делишься секретом. Сравни и оставь один.",
        )
      : "") +
    '</div><div class="stack"><div class="box stack"><h2>Голос выпуска</h2>' +
    p.scenes
      .map(
        (x, i) =>
          '<button data-a="cue:' +
          i +
          '" class="between ' +
          (i === activeScene ? "on" : "ghost") +
          '"><span>' +
          esc(x.title) +
          '</span><span class="right">' +
          (p.takes.some((t) => t.scene === x.id && t.best)
            ? I("check")
            : clock(estimate(x))) +
          "</span></button>",
      )
      .join("") +
    '<div class="line"></div><div class="between">Отобрано<b>' +
    clock(accepted(p)) +
    "</b></div>" +
    B("master", "Собрать озвучку", "wave", "mini") +
    '</div><div class="note">' +
    lab("Режиссёрская задача") +
    esc(p.focus) +
    "</div></div></div>" +
    (rest.length
      ? '<details class="box"><summary>Дубли других сцен · ' +
        rest.length +
        '</summary><div class="stack">' +
        rest.slice().reverse().map(takeCard).join("") +
        "</div></details>"
      : "")
  );
}
function promptScroll() {
  let el = $("#prompter");
  if (!el) return;
  if (prompting) {
    cancelAnimationFrame(promptFrame);
    prompting = false;
    html('[data-a="scroll"]', I("play") + "Прокрутка");
    return;
  }
  if (el.scrollHeight <= el.clientHeight + 1)
    return toast("Весь текст уже помещается в суфлёре");
  prompting = true;
  html('[data-a="scroll"]', I("pause") + "Пауза");
  let y = el.scrollTop;
  if (y >= el.scrollHeight - el.clientHeight - 2) y = 0;
  let started = performance.now(),
    speed =
      el.scrollHeight / Math.max(2, estimate(current().scenes[activeScene]));
  function run(now) {
    if (!prompting || !el.isConnected) return;
    el.scrollTop = y + ((now - started) * speed) / 1000;
    if (el.scrollTop >= el.scrollHeight - el.clientHeight - 1) {
      promptScroll();
      return;
    }
    promptFrame = requestAnimationFrame(run);
  }
  promptFrame = requestAnimationFrame(run);
}
async function wav(t) {
  let ctx = new AudioContext({ sampleRate: 48000 });
  try {
    download("SC-" + t.time + ".wav", encodeWav(await decodeTake(ctx, t)));
  } catch {
    toast("Не удалось декодировать дубль");
  } finally {
    ctx.close();
  }
}
function fileList(p) {
  return p.files.length
    ? p.files
        .slice()
        .reverse()
        .map(
          (f) =>
            '<div class="entry"><div class="grow">' +
            esc(f.name) +
            "<br><small>" +
            esc(f.path) +
            " · " +
            local(f.start) +
            " · " +
            (f.finish ? "размер стабилен" : "замечен рост файла") +
            "</small></div>" +
            pill((f.size / 1048576).toFixed(1) + " МБ") +
            "</div>",
        )
        .join("")
    : empty(
        "Можно указать папку записи в настройках. В сессии студия заметит рост новых видеофайлов.",
      );
}
function videoView(p) {
  let yes = mediaURL && p.id === videoProject;
  return (
    projectBar(p) +
    '<div class="between"><b>Монтаж и разметка</b>' +
    B("nav:room", "Таймлайн и зум", "target", "primary mini") +
    "</div>" +
    '<div class="cols"><div class="stack"><div class="box stack"><div class="between"><h2>Просмотр материала</h2>' +
    B("video", "Открыть файл", "folder", "mini") +
    '</div><input hidden type="file" id="videoFile" accept="video/*,.mkv">' +
    (yes
      ? '<video id="film" playsinline controls src="' +
        mediaURL +
        '"></video><div id="visualStrip"></div><div class="between"><small id="sourceName">' +
        esc(mediaName) +
        "</small>" +
        B("frame", "Кадр на обложку", "image", "mini") +
        '</div><div class="duo">' +
        field("Вход, секунды", "inSec", 0, 'type="number" step=".1" min="0"') +
        field(
          "Выход, секунды",
          "outSec",
          0,
          'type="number" step=".1" min="0"',
        ) +
        '</div><div class="duo">' +
        B("in", "Поставить вход", "prev", "mini") +
        B("out", "Поставить выход", "next", "mini") +
        '</div><label>Подпись фрагмента<input id="cutName" placeholder="Например, первый шорох"></label><div class="wrap">' +
        B("addCut", "В монтажный лист", "plus", "primary") +
        B("manualMark", "Метка", "flag") +
        B("selects", "Собрать по меткам", "bolt") +
        '</div><details><summary>Сделать вертикальный клип 9∶16</summary><div class="stack"><canvas class="preview" id="vertical" style="height:280px" width="720" height="1280"></canvas><label>Центр кадра<input type="range" min="0" max="100" value="50" id="pan"></label>' +
        B("short", "Экспорт WebM", "dl") +
        "<small>Выдели до 60 секунд. Экспорт идёт в реальном времени. Оставь окно активным. Будет использована звуковая дорожка плеера, если она доступна.</small></div></details>"
      : '<div class="center" style="padding:34px 15px;border:1px dashed #464752;border-radius:14px"><p>' +
        I("clip") +
        "</p><h3>Разбери запись по меткам</h3><p>Открой локальное видео. Если MKV не воспроизводится, в OBS выбери «Файл → Ремультиплексировать записи» и открой MP4.</p>" +
        B("video", "Выбрать видео", "play", "primary") +
        "</div>") +
    '</div><div class="box stack tight"><div class="between"><h2>Монтажный лист</h2>' +
    pill(clock(ready(p)) + " / " + clock(p.goal * 60)) +
    "</div>" +
    bar((100 * ready(p)) / (60 * p.goal)) +
    p.cuts
      .map(
        (x, i) =>
          '<div class="entry"><span class="num">' +
          pad(i + 1) +
          '</span><div class="grow"><b>' +
          esc(x.name) +
          "</b><br><small>" +
          esc(x.file) +
          " · " +
          clock(x.start) +
          " — " +
          clock(x.start + x.sec) +
          "</small></div>" +
          Q("cutUp:" + i, "up", "Выше") +
          Q("cutPlay:" + i, "play", "Посмотреть") +
          Q("cutDel:" + i, "trash", "Убрать") +
          "</div>",
      )
      .join("") +
    (!p.cuts.length
      ? empty(
          "Здесь будут выбранные фрагменты в порядке монтажа. Добавляй их из разных записей.",
        )
      : "") +
    '<div class="wrap">' +
    B("cutsCSV", "Таблица CSV", "dl", "mini") +
    B("edl", "EDL для DaVinci", "dl", "mini") +
    '</div><small>Сумма отрезков — черновой хронометраж, без учёта переходов. Исходники остаются на диске.</small></div></div><div class="stack"><div class="box stack tight"><div class="between"><h2>Метки</h2>' +
    B("marksCSV", "CSV", "dl", "mini") +
    '</div><small>Нажми время, чтобы перейти к этому моменту открытого файла. Сверь дубль и источник времени.</small><div id="marks">' +
    marksList(p) +
    '</div></div><div class="box"><h3>Файлы из папки записи</h3><div id="files">' +
    fileList(p) +
    "</div></div></div></div>"
  );
}
function crop(canvas, media, ratio = 0.5) {
  const g = canvas.getContext("2d"),
    W = media.videoWidth || media.naturalWidth,
    H = media.videoHeight || media.naturalHeight;
  if (!W || !H) return;
  g.save();
  if (media.videoWidth)
    edTransform(
      g,
      canvas.width,
      canvas.height,
      current().fx || [],
      media.currentTime,
    );
  const scale = Math.max(canvas.width / W, canvas.height / H);
  g.drawImage(
    media,
    (canvas.width - W * scale) * ratio,
    (canvas.height - H * scale) * 0.5,
    W * scale,
    H * scale,
  );
  g.restore();
  if (media.videoWidth)
    paintRipple(
      g,
      canvas.width,
      canvas.height,
      current().fx || [],
      media.currentTime,
    );
}
let stopAt = Infinity,
  playHead = 0;
function hookVideo() {
  let v = $("#film");
  if (!v) return;
  stopAt = Infinity;
  v.onloadedmetadata = () => {
    if (!Number.isFinite(v.duration)) {
      fill("#sourceName", "У файла нет доступного хронометража. Выбери MP4.");
      return;
    }
    v.currentTime = Math.min(playHead, v.duration);
    $("#outSec").value = v.duration.toFixed(2);
    fill("#sourceName", mediaName + " · " + clock(v.duration));
  };
  v.onerror = () =>
    fill(
      "#sourceName",
      "Кодек не поддерживается. Используй H.264 + AAC в MP4.",
    );
  v.onseeked = v.onloadeddata = () => {
    if (v.readyState >= 2) crop($("#vertical"), v, $("#pan").value / 100);
  };
  v.ontimeupdate = () => {
    playHead = v.currentTime;
    if (v.currentTime >= stopAt) {
      v.pause();
      stopAt = Infinity;
    }
    if (!cutting && v.readyState >= 2)
      crop($("#vertical"), v, $("#pan").value / 100);
  };
}
function bounds() {
  let v = $("#film"),
    a = Math.max(0, num($("#inSec").value)),
    b = Math.min(v.duration, num($("#outSec").value));
  if (!Number.isFinite(b) || b <= a) {
    toast("Выход должен быть позже входа");
    return null;
  }
  return [v, a, b];
}
async function shortVideo() {
  if (cutting) return;
  let x = bounds();
  if (!x) return;
  let [v, a, b] = x;
  if (b - a > 60.01 || b - a < 0.5) return toast("Выбери от 0,5 до 60 секунд");
  let canvas = $("#vertical"),
    chunks = [],
    r,
    frame,
    stream,
    cam,
    ctx = new AudioContext(),
    list;
  const btn = $('[data-a="short"]');
  cutting = true;
  stopAt = Infinity;
  try {
    await ctx.resume();
    list = await prepareFX(ctx, a, b);
    v.pause();
    v.currentTime = a;
    v.playbackRate = 1;
    if (v.seeking)
      await new Promise((resolve) =>
        v.addEventListener("seeked", resolve, { once: true }),
      );
    crop(canvas, v, $("#pan").value / 100);
    paintFX(canvas, list, a);
    cam = canvas.captureStream(30);
    await v.play();
    stream = v.captureStream();
    let track = stream.getAudioTracks()[0];
    let dest = ctx.createMediaStreamDestination();
    if (track) ctx.createMediaStreamSource(stream).connect(dest);
    if (list.some((f) => f.buffer || f.hits?.length) || track) {
      track = dest.stream.getAudioTracks()[0];
      cam.addTrack(track);
    }
    soundFX(ctx, list, v.currentTime, dest);
    r = new MediaRecorder(cam, {
      mimeType: "video/webm;codecs=vp8" + (track ? ",opus" : ""),
      videoBitsPerSecond: 6000000,
    });
    const done = new Promise((resolve, reject) => {
      r.ondataavailable = (e) => chunks.push(e.data);
      r.onstop = resolve;
      r.onerror = reject;
    });
    r.start(500);
    btn.disabled = true;
    let then = Date.now();
    function paint() {
      if (!cutting) return;
      crop(canvas, v, $("#pan").value / 100);
      paintFX(canvas, list, v.currentTime);
      btn.textContent =
        "Экспорт · " +
        Math.round(clamp((v.currentTime - a) / (b - a), 0, 1) * 100) +
        "%";
      if (
        v.currentTime >= b - 0.02 ||
        v.ended ||
        v.paused ||
        Date.now() - then > (b - a + 6) * 1000
      ) {
        if (r.state === "recording") r.stop();
        return;
      }
      frame = requestAnimationFrame(paint);
    }
    paint();
    await done;
    v.pause();
    if (v.currentTime < b - 0.25 || !chunks.length) throw Error();
    download(
      "SC-Short-" + Date.now() + ".webm",
      new Blob(chunks, { type: "video/webm" }),
    );
    current().clipExports = num(current().clipExports) + 1;
    projectAction();
    save(true);
    award();
    toast(track ? "Клип готов" : "Клип готов без звука");
  } catch {
    toast("Экспорт прерван. Проверь формат записи и длину фрагмента.");
  } finally {
    freeFX(list);
    ctx.close();
    v.pause();
    if (r?.state === "recording") r.stop();
    cam?.getTracks().forEach((t) => t.stop());
    stream?.getTracks().forEach((t) => t.stop());
    cancelAnimationFrame(frame);
    cutting = false;
    btn.disabled = false;
    btn.textContent = "Экспорт WebM";
  }
}
