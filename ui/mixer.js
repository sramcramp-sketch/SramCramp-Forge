"use strict";
let vadModule = null,
  mixRunning = false;
function meterBatch(m, x) {
  m.loud = x.rms > 0.018;
  m.values.push(Math.round(100 * x.peak));
  m.peak = Math.max(m.peak, x.peak);
  if (x.peak > 0.985) m.clipped += 0.1;
  m.speech = x.voice > 0.02;
  m.talk += x.voice;
  if (m.loud) m.enough += 0.1;
  m.elapsed += 0.1;
  if (live && !live.paused && x.voice > 0 && (!monitor || monitor === m))
    part().talk += x.voice;
  if (rec?.meter === m) {
    let d = (Date.now() - rec.t) / 1000;
    fill("#recClock", clock(d));
    drawWave($("#wave"), m.values.slice(-110));
    fill(
      "#level",
      (x.peak === 0 ? "−∞" : Math.round(20 * Math.log10(x.peak))) +
        " дБ · " +
        (m.speech ? "речь" : m.loud ? "звук" : "тихо"),
    );
    if (d >= 1200) stopTake();
  }
}
async function loadDetector(ctx, src, m) {
  if (!ctx.audioWorklet) throw Error();
  vadModule ??= await WebAssembly.compile(
    await (await fetch("libfvad.wasm")).arrayBuffer(),
  );
  await ctx.audioWorklet.addModule("detector.js");
  let node = new AudioWorkletNode(ctx, "forge-vad", {
    processorOptions: { module: vadModule },
  });
  m.node = node;
  m.vad = true;
  node.port.onmessage = (e) => meterBatch(m, e.data);
  src.connect(node);
  node.connect(ctx.destination);
  node.onprocessorerror = () => {
    m.vad = false;
    toast("Детектор речи недоступен. Проверь микрофон.");
  };
}
function encodeWav(samples, rate = 48000) {
  let b = new ArrayBuffer(44 + samples.length * 2),
    v = new DataView(b);
  const str = (i, s) =>
      [...s].forEach((ch, j) => v.setUint8(i + j, ch.charCodeAt(0))),
    u = (i, n) => v.setUint32(i, n, true),
    h = (i, n) => v.setUint16(i, n, true);
  str(0, "RIFF");
  u(4, b.byteLength - 8);
  str(8, "WAVEfmt ");
  u(16, 16);
  h(20, 1);
  h(22, 1);
  u(24, rate);
  u(28, rate * 2);
  h(32, 2);
  h(34, 16);
  str(36, "data");
  u(40, b.byteLength - 44);
  for (let i = 0; i < samples.length; i++)
    v.setInt16(44 + i * 2, clamp(samples[i], -1, 1) * 32767, true);
  return new Blob([b], { type: "audio/wav" });
}
async function decodeTake(ctx, t) {
  const r = await fetch(takeURL(t));
  if (!r.ok) throw Error("Missing take");
  const buffer = await ctx.decodeAudioData(await r.arrayBuffer());
  return buffer.getChannelData(0);
}
function speechInfo(samples) {
  const hop = 4800,
    info = [];
  let longest = 0,
    silence = 0,
    from = 0,
    where = 0;
  for (let start = 0; start + hop < samples.length; start += hop) {
    let energy = 0,
      peak = 0;
    for (let i = start; i < start + hop; i++) {
      let f = samples[i];
      energy += f * f;
      peak = Math.max(peak, Math.abs(f));
    }
    let rms = Math.sqrt(energy / hop),
      pitch = 0;
    if (rms > 0.009) {
      let best = 0;
      for (let lag = 18; lag <= 117; lag++) {
        let xy = 0,
          xx = 0,
          yy = 0;
        for (let j = start; j < start + hop - 6 * lag; j += 12) {
          let x = samples[j],
            y = samples[j + lag * 6];
          xy += x * y;
          xx += x * x;
          yy += y * y;
        }
        let corr = xy / Math.sqrt(xx * yy + 1e-10);
        if (corr > best + 0.014 && corr > 0.64) {
          best = corr;
          pitch = Math.round(8000 / lag);
        }
      }
    }
    info.push({ rms, peak, pitch });
    if (rms < 0.009) {
      if (!silence) from = start / 48000;
      silence += 0.1;
      if (silence > longest) {
        longest = silence;
        where = from;
      }
    } else silence = 0;
  }
  return { info, longest, where };
}
async function pitchReport(t) {
  let ctx = new AudioContext({ sampleRate: 48000 });
  try {
    let samples = await decodeTake(ctx, t),
      sec = samples.length / 48000;
    let { info, longest, where } = speechInfo(samples),
      pitches = info
        .filter((x) => x.pitch)
        .map((x) => x.pitch)
        .sort((a, b) => a - b);
    let low = pitches[Math.floor(pitches.length * 0.1)],
      high = pitches[Math.floor(pitches.length * 0.9)],
      hn = high - low;
    modal(
      "Подача · " + esc(t.title),
      '<canvas id="intonation" class="preview" width="1000" height="302"></canvas><div class="between"><small><span class="accent">●</span> Громкость</small><small><span class="green">●</span> Высота голоса</small><small>' +
        sec.toFixed(1) +
        ' с</small></div><audio id="reviewAudio" src="' +
        takeURL(t) +
        '" controls></audio><small>Нажми на график, чтобы перейти к этому месту дубля.</small>' +
        '<div class="note">' +
        lab("Где послушать") +
        (longest >= 0.6
          ? "Тихий участок · " +
            clock(where) +
            " — " +
            clock(where + longest) +
            ". Послушай, не потерялась ли мысль в паузе."
          : "Длинных тихих участков не найдено. Проверь, есть ли воздух перед главным словом.") +
        "</div>" +
        "<p>" +
        (pitches.length < 5
          ? "Устойчивого тона мало для оценки."
          : "Диапазон середины 80% оценок · " +
            low +
            "–" +
            high +
            " Гц. " +
            (hn < 32
              ? "Для сравнения прочитай ярче одно ключевое слово."
              : "Попробуй второй дубль с другой интонацией на финале.")) +
        " Высота приблизительная. Музыка и шум мешают измерению.</p>",
    );
    let c = $("#intonation"),
      g = c.getContext("2d"),
      n = info.length;
    g.lineWidth = 1;
    g.strokeStyle = "#282933";
    for (let i = 0; i < 10; i++) {
      g.beginPath();
      g.moveTo(i * 100, 0);
      g.lineTo(i * 100, 302);
      g.stroke();
    }
    g.fillStyle = "#ff455d88";
    for (let i = 0; i < n; i++) {
      let h = Math.min(248, Math.sqrt(info[i].rms) * 390);
      g.fillRect((i * 1000) / n, 286 - h, Math.max(1, (1000 / n) * 0.83), h);
    }
    g.lineWidth = 4;
    g.strokeStyle = "#56eac5";
    g.beginPath();
    let began = false;
    for (let i = 0; i < n; i++) {
      let pitch = info[i].pitch;
      if (!pitch) {
        began = false;
        continue;
      }
      let x = (i * 1000) / n,
        y = 244 - clamp((pitch - 62) / 330, 0, 1) * 224;
      if (!began) g.moveTo(x, y);
      else g.lineTo(x, y);
      began = true;
    }
    g.stroke();
    c.style.cursor = "crosshair";
    c.onclick = (e) => {
      let el = $("#reviewAudio");
      el.currentTime = (e.offsetX / c.clientWidth) * sec;
      el.play().catch(() => {});
    };
  } catch {
    toast("Не удалось открыть аудиофайл. Проверь дубль.");
  } finally {
    ctx.close();
  }
}
function masterDialog() {
  let p = current(),
    chosen = p.scenes
      .map((s) => p.takes.find((t) => t.scene === s.id && t.best))
      .filter(Boolean);
  if (!chosen.length)
    return toast("Выбери хотя бы один дубль кнопкой «В монтаж»");
  let gap = sum(p.scenes, (s) => s.seconds);
  modal(
    "Сборка озвучки",
    '<div class="big">' +
      chosen.length +
      " / " +
      p.scenes.length +
      ' сцен</div><small>Порядок берётся из сценария. Пропущенные сцены добавят только прописанные паузы. Видоизменённые после записи реплики отмечены ниже.</small><div class="stack tight">' +
      p.scenes
        .map((s, i) => {
          let t = chosen.find((x) => x.scene === s.id);
          return (
            '<div class="between"><b>' +
            pad(i + 1) +
            " · " +
            esc(s.title) +
            "</b><small>" +
            (t
              ? clock(t.sec) + (t.text !== s.text ? " · текст изменён" : "")
              : "без дубля") +
            " + " +
            s.seconds +
            " с</small></div>"
          );
        })
        .join("") +
      '</div><label class="row"><input type="checkbox" id="levelTakes" checked>Выровнять пики до −3 дБ, усиление до 12 дБ</label><small>Создаётся WAV, 48 кГц, моно. Длительность до 30 минут. Оригиналы останутся без изменений.</small><button class="primary" data-a="mix" id="mixButton">' +
      I("wave") +
      " Собрать WAV · " +
      clock(accepted(p) + gap) +
      "</button>",
  );
}
async function renderMaster() {
  if (mixRunning) return;
  let p = current(),
    level = $("#levelTakes").checked;
  let ctx = new AudioContext({ sampleRate: 48000 });
  mixRunning = true;
  try {
    let list = p.scenes.map((s) => ({
        take: p.takes.find((t) => t.scene === s.id && t.best),
        gap: s.seconds,
      })),
      length = sum(list, (x) => (x.take?.sec || 0) + x.gap);
    if (length > 1800) {
      toast("Выбрано больше 30 минут. Сократи паузы или число дублей.");
      return;
    }
    let parts = [],
      total = 0;
    for (let [i, x] of list.entries()) {
      fill("#mixButton", "Сцена " + (i + 1) + " из " + list.length);
      if (x.take) {
        let data = await decodeTake(ctx, x.take);
        if (level) {
          let peak = 0.0001;
          for (let v of data) peak = Math.max(peak, Math.abs(v));
          let gain = Math.min(3.981, 0.70795 / peak);
          for (let j = 0; j < data.length; j++)
            data[j] *= gain * Math.min(1, j / 192, (data.length - j) / 192);
        }
        parts.push(data);
        total += data.length;
      }
      let n = Math.round(num(x.gap) * 48000);
      if (n) {
        parts.push(n);
        total += n;
      }
    }
    let out = new Float32Array(total),
      pos = 0;
    for (let data of parts) {
      if (typeof data === "number") {
        pos += data;
        continue;
      }
      out.set(data, pos);
      pos += data.length;
    }
    download("SC-Voice-" + day() + ".wav", encodeWav(out));
    closePop();
    toast("Озвучка собрана · " + clock(total / 48000));
  } catch {
    toast("Не удалось собрать озвучку. Проверь выбранные файлы.");
  } finally {
    ctx.close();
    mixRunning = false;
    fill("#mixButton", "Собрать WAV");
  }
}
