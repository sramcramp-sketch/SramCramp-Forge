"use strict";
function pcPrefsView() {
  const prefs = pc.prefs || {},
    sw = (k, l, t) =>
      B(
        k + ":" + (t ? 0 : 1),
        l + " · " + (t ? "Вкл" : "Выкл"),
        t ? "check" : "pause",
        "mini " + (t ? "on" : ""),
      );
  return `<section class="box stack tight"><div class="between"><b>Запуск и учёт</b><div class="wrap">${pc.desktop ? sw("pcStartup", "При входе в Windows", prefs.Startup) : ""}${sw("pcSites", "Сайты", prefs.Sites)}${sw("pcLocal", "Достижения из Steam", prefs.SteamCache)}${sw("pcDetails", "Редкость и значки", prefs.SteamDetails)}</div></div>
 <small>Сайты определяются приблизительно по названию активного окна. Сохраняются только известный сервис и время. Например, YouTube Studio — работа, YouTube — потребление. Остальные вкладки остаются у браузера.</small>
 <small>Редкость и значки · Forge запрашивает у Steam доли игроков по AppID и картинки наград. Для дополнительных описаний подключи Steam Web API.</small>
 <small>${esc(pc.prefError || pc.cache || "Данные хранятся на этом ПК. Для локального чтения ключ не нужен.")}</small><div class="between"><small>${pc.desktop ? "При автозапуске Forge сворачивается. " : ""}Сохраняются название программы и время. Введённый текст и нажатия не записываются.</small>${prefs.SteamCache ? B("pcCache", pc.scanning ? "Обновление…" : "Считать сейчас", "down", "mini") : ""}</div></section>`;
}
samples.push(
  ...soundBank,
  ...musicBank.slice(0, 8),
  ...eventBank,
  ...musicBank.slice(8),
);
const stickerGroups = [
  ["Указатели", "СЮДА|ВОТ ОН|НЕ ТУДА|СМОТРИ|ЗДЕСЬ|ЭТО ЧТО?"],
  ["Монтаж", "ПОВТОР ×2|5 МИН СПУСТЯ|ОТМОТКА|КРУПНЫЙ ПЛАН|ЗА КАДРОМ|ПРОДОЛЖИМ"],
  ["Битва", "КРИТ!|КОМБО ×3|БЛОК!|+1 УРОН|ПОСЛЕДНИЙ ХП|НАКАУТ"],
  ["Статус", "1% ШАНСА|МИССИЯ|ПРОЙДЕНО|ЛУТ!|+1 УРОВЕНЬ|РЕКОРД"],
  ["Мемы", "БРУХ|МЫСЛИ 0%|ЧЕЛ…|КАК?!|ХОРОША|-100 IQ"],
  ["Сигнал", "REC|В ЭФИРЕ|НЕТ СЕТИ|ПИНГ 999|ОПАСНО|AFK"],
  ["Канал", "КОЛОКОЛЬЧИК|КОММЕНТ?|СПАСИБО|НОВОЕ ВИДЕО|СМОТРИ ДАЛЬШЕ|ЧАСТЬ 2"],
  ["Отсчёт", "3 · 2 · 1|ПОЕХАЛИ|ДЕНЬ 1|ФИНАЛ|ПОБЕДА|БОНУС"],
];
stickerGroups.forEach(([category, words], j) =>
  words
    .split("|")
    .forEach((w, i) => reactions.push([w, category, (i + j * 2) % 6])),
);
function graphic(g, i, t) {
  const [title, , ci] = reactions[i + 24],
    j = i % 6,
    kind = Math.floor(i / 6),
    col = C[ci],
    u = (t / 1.6) % 1,
    phase = u * Math.PI * 2;
  const sin = Math.sin(phase),
    beat = Math.abs(sin),
    dark = "#10111c";
  g.save();
  g.translate(200, 140);
  g.lineJoin = g.lineCap = "round";
  function line(points, color, width = 6, close = false) {
    g.beginPath();
    for (let n = 0; n < points.length; n += 2)
      g.lineTo(points[n], points[n + 1]);
    g.strokeStyle = g.fillStyle = color;
    g.lineWidth = width;
    close ? g.fill() : g.stroke();
  }
  function rect(x, y, w, h, fill, r = 10) {
    g.fillStyle = fill;
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fill();
  }
  function text(s, y, fs, color = "white", x = 0) {
    g.textBaseline = "middle";
    g.textAlign = "center";
    g.font = "bold " + fs + "px Os";
    g.fillStyle = color;
    g.strokeStyle = dark;
    g.lineWidth = 7;
    g.strokeText(s, x, y, 310);
    g.fillText(s, x, y, 310);
  }
  function rays(r, n) {
    for (let a = 0; a < n; a++) {
      g.save();
      g.rotate((Math.PI * 2 * a) / n + phase / n);
      line([0, r + 4, 0, r + 14 + (a % 3) * 6 * beat], a % 2 ? col : "#fff", 4);
      g.restore();
    }
  }
  let scale = 0.96 + 0.04 * Math.sin(phase * ((j % 3) + 1));
  g.scale(scale, scale);
  switch (kind) {
    case 0:
      g.rotate((j - 2.5) * 0.49);
      g.translate(0, sin * 12);
      for (let [color, s] of [
        [dark, 1.19],
        [col, 1],
      ]) {
        g.save();
        g.scale(s, s);
        line(
          [-32, 28, -32, -29, -68, -29, 0, -103, 68, -29, 32, -29, 32, 28],
          color,
          0,
          true,
        );
        g.restore();
      }
      g.translate(0, 55);
      g.rotate(-(j - 2.5) * 0.49);
      text(title, 0, 45);
      break;
    case 1:
      g.rotate(-0.08);
      rect(-176, -58, 352, 120, dark);
      rect(-169, -52, 338, 103, col);
      for (let a = -168; a <= 148; a += 24) {
        rect(a + u * 24, -45, 14, 9, dark, 1);
        rect(a + u * 24, 33, 14, 9, dark, 1);
      }
      rect(-169, -28, 338, 56, dark, 0);
      text(title, 0, 43);
      break;
    case 2:
      g.translate(sin * 6, Math.cos(phase * 7) * 4);
      g.rotate(-0.1 + sin * 0.06);
      for (let a = 0; a < 2; a++) {
        g.beginPath();
        for (let k = 0; k < 32; k++) {
          const angle = (Math.PI * k) / 16,
            r = (k % 2 ? 67 : 92 + 14 * Math.sin(k * 17 + phase)) - a * 10;
          g.lineTo(Math.cos(angle) * r * 1.63, Math.sin(angle) * r);
        }
        g.closePath();
        g.fillStyle = a ? col : dark;
        g.fill();
      }
      text(title, 0, 69);
      break;
    case 3:
      rect(-171, -57, 342, 114, dark);
      rect(-154, 20, 308, 20, "#35374a");
      for (let k = 0; k < 18; k++)
        if (k < Math.min(18, u * 24)) rect(-150 + k * 17, 23, 13, 14, col, 2);
      text(title, -20, 51);
      break;
    case 4:
      rect(-156, -79, 312, 147, dark, 42);
      line([-94, 51, -105, 101, -45, 58], dark, 0, true);
      for (let a = -1; a <= 1; a++)
        rect(a * 55 - 19, -43 + Math.sin(phase + a) * 8, 36, 26, col, 13);
      text(title, 30, 47);
      break;
    case 5:
      for (let a = 0; a < 4; a++) {
        g.save();
        g.scale(a % 2 ? 1 : -1, a > 1 ? 1 : -1);
        line([170, 45, 170, 84, 124, 84], "#fff", 7);
        g.restore();
      }
      g.globalAlpha = 0.4 + 0.6 * beat;
      rect(-158, -20, 40, 40, col, 20);
      g.globalAlpha = 1;
      text(title, 0, 55, col, 28);
      break;
    case 6:
      g.translate(0, -12 * beat);
      rays(83, 18);
      rect(-158, -42, 316, 92, dark, 46);
      rect(-150, -35, 300, 78, col, 39);
      text(title, 1, 42);
      g.translate(95 + sin * 8, 51 + 6 * sin);
      line([0, -19, 52, 10, 26, 15, 12, 39], "white", 0, true);
      break;
    case 7:
      rays(91, 16);
      g.beginPath();
      g.arc(0, 0, 76, -Math.PI / 2, phase - Math.PI / 2);
      g.strokeStyle = col;
      g.lineWidth = 14;
      g.stroke();
      text(
        j ? title : ["3", "2", "1", "СТАРТ"][Math.floor(u * 4)],
        0,
        j ? 60 : 76,
      );
      break;
  }
  g.restore();
}
async function soundFile(i) {
  fxAudio ??= new AudioContext({ sampleRate: 48000 });
  const audio = await sampleBuffer(fxAudio, i),
    n = audio.numberOfChannels,
    channels = Array.from({ length: n }, (_, k) => audio.getChannelData(k));
  const size = audio.length * n * 2,
    bytes = new ArrayBuffer(size + 44),
    view = new DataView(bytes);
  const str = (at, s) =>
    [...s].forEach((c, j) => view.setUint8(at + j, c.charCodeAt(0)));
  str(0, "RIFF");
  view.setUint32(4, size + 36, true);
  str(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, n, true);
  view.setUint32(24, audio.sampleRate, true);
  view.setUint32(28, audio.sampleRate * n * 2, true);
  view.setUint16(32, n * 2, true);
  view.setUint16(34, 16, true);
  str(36, "data");
  view.setUint32(40, size, true);
  for (let k = 0; k < audio.length; k++)
    for (let j = 0; j < n; j++)
      view.setInt16(
        44 + (k * n + j) * 2,
        clamp(channels[j][k], -1, 1) * 32767,
        true,
      );
  return new Blob([bytes], { type: "audio/wav" });
}
const safeAsset = (s) => s.replace(/[<>:"/\\|?*\x00-\x1f]/g, "-").slice(0, 70);
async function fxPack(audio) {
  const ids = $$("canvas[data-fx]").map((c) => +c.dataset.fx),
    bank = fxBank(),
    files = {};
  if (!ids.length) return toast("В подборке нет встроенных файлов");
  const btn = $('[data-a="fxPack"]');
  btn.disabled = true;
  try {
    for (const [j, i] of ids.entries()) {
      if (!btn.isConnected) return;
      btn.textContent = `Сборка · ${j + 1} / ${ids.length}`;
      let src = audio
          ? bank[i][3] === "extra.bin"
            ? "extra.flac"
            : bank[i][3]
          : null,
        b = src
          ? new Blob([await sampleData(i)])
          : audio
            ? await soundFile(i)
            : await gifFile(i);
      let name =
        safeAsset(bank[i][0]) +
        "." +
        (src ? src.split(".").pop() : audio ? "wav" : "gif");
      files[name] = new Uint8Array(await b.arrayBuffer());
    }
    download(
      "Forge-" + (audio ? "Audio" : "GIF") + ".zip",
      ForgeZip(files, { level: 0 }),
      "application/zip",
    );
  } finally {
    btn.disabled = false;
    btn.textContent = "Сохранить подборку ZIP";
  }
}
function soundFX(ctx, list, a, dest) {
  const nodes = [],
    start = ctx.currentTime;
  for (const f of expandAudio(list)) {
    if (!f.buffer || f.muted) continue;
    const len = Math.min(
        f.duration || f.buffer.duration,
        f.repeat ? Infinity : f.buffer.duration - (f.offset || 0),
      ),
      inside = Math.max(0, a - f.at),
      duration = len - inside;
    if (duration <= 0) continue;
    const src = ctx.createBufferSource(),
      gain = ctx.createGain(),
      v = f.volume / 100,
      t0 = start + Math.max(0, f.at - a),
      fade = Math.min(f.fade || 0, len / 2);
    src.buffer = f.buffer;
    src.loop = !!f.repeat;
    src.connect(gain);
    gain.connect(dest);
    gain.gain.setValueAtTime(
      fade ? v * Math.min(1, inside / fade, duration / fade) : v,
      t0,
    );
    if (fade && inside < fade)
      gain.gain.linearRampToValueAtTime(v, t0 + fade - inside);
    if (fade) {
      if (duration > fade) gain.gain.setValueAtTime(v, t0 + duration - fade);
      gain.gain.linearRampToValueAtTime(0, t0 + duration);
    }
    src.start(t0, ((f.offset || 0) + inside) % f.buffer.duration, duration);
    nodes.push(src);
  }
  return nodes;
}
