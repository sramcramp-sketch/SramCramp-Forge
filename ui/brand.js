"use strict";
let stampTime = 0,
  stampIndex = 0,
  animationID = 0,
  playing = false,
  logoAsset = new Image();
logoAsset.src = "logo.svg";
const labelSets = [
  ["Автор", "SramCramp", "@SramCramp"],
  ["Глава", "Глава 01", "Шорох за спиной"],
  ["Вопрос", "А как у тебя?", "Что страшнее всего потерять?"],
  ["Правило", "Правило выпуска", "До заката — без брони"],
  ["Цитата", "SramCramp", "Выбери фразу из своей коллекции"],
];
function stampData() {
  let p = current();
  p.brand ??= {};
  let data = p.brand[stampIndex];
  if (!data) {
    let [kind, top, bottom] = labelSets[stampIndex];
    if (stampIndex === 1) bottom = p.scenes[0].title;
    if (stampIndex === 2) bottom = p.question || bottom;
    if (stampIndex === 4)
      bottom = boxOfLines().find((x) => !x.archived)?.text || bottom;
    data = p.brand[stampIndex] = {
      top,
      bottom,
      color: 0,
      side: 0,
      raven: true,
    };
  }
  return data;
}
function brandView(p) {
  let d = stampData(),
    quote = stampIndex === 4,
    phrases = boxOfLines().filter((x) => !x.archived);
  return (
    projectBar(p) +
    '<div class="cols"><div class="stack"><div class="box stack"><div class="between"><h2>Графика для видео</h2>' +
    pill("Full HD · 30 кадр/с") +
    '</div><div class="overlayMonitor"><canvas width="1920" height="1080" class="preview" id="stamp"></canvas></div><div class="row">' +
    Q("playStamp", "play", "Проиграть") +
    '<input type="range" min="0" max="119" value="48" id="scrub" aria-label="Кадр анимации"><time id="stampClock">1.60</time></div><div class="wrap">' +
    B("stampPng", "Прозрачный PNG", "image", "mini") +
    B("stampAnim", "Анимация для монтажа", "dl", "primary") +
    '</div><small id="exportStatus">Фон нужен только для просмотра. В ZIP будет 120 прозрачных кадров PNG на 4 секунды. В Resolve импортируй их как последовательность 30 кадров в секунду и положи поверх видео.</small></div></div><div class="box stack"><h2>Твоя плашка</h2><div class="tools">' +
    labelSets
      .map(([title], i) =>
        B("stampType:" + i, title, "", stampIndex === i ? "on mini" : "mini"),
      )
      .join("") +
    "</div>" +
    (quote && phrases.length
      ? '<label>Из словаря<select id="pickQuote"><option value="">Выбери реплику</option>' +
        phrases
          .map(
            (x) =>
              '<option value="' +
              x.id +
              '">' +
              esc(x.text.slice(0, 66)) +
              "</option>",
          )
          .join("") +
        "</select></label>"
      : "") +
    field("Верхняя строка", "brandTop", d.top, 'maxlength="55"') +
    '<label>Основной текст<textarea id="brandBottom" rows="3" maxlength="180">' +
    esc(d.bottom) +
    '</textarea></label><div class="wrap">' +
    C.map(
      (c, i) =>
        '<button data-a="stampColor:' +
        i +
        '" style="background:' +
        c +
        ';width:34px;height:34px;border-radius:50%" aria-label="Цвет ' +
        (i + 1) +
        '">' +
        (d.color === i ? I("check") : "") +
        "</button>",
    ).join("") +
    '</div><div class="tools">' +
    ["Слева", "По центру", "Справа"]
      .map((t, i) =>
        B("stampSide:" + i, t, "", d.side === i ? "on mini" : "mini"),
      )
      .join("") +
    '</div><div class="tools">' +
    B("stampIcon:1", "Ворон", "", "mini " + (d.raven ? "on" : "")) +
    B("stampIcon:0", "Старый знак", "", "mini " + (!d.raven ? "on" : "")) +
    "</div></div></div>" +
    '<div class="box duo"><div><video controls preload="metadata" playsinline poster="art.png" src="ident.mp4" id="ident"></video></div><div class="stack"><div class="label accent">SramCramp · 1,8 секунды · ранняя версия</div><h2>Фирменная перебивка</h2><p>Покажи конфликт в начале. Когда зрителю уже интересно, чем он закончится, поставь короткий знак канала перед первой главой.</p><div class="wrap"><a class="btn" href="ident.mp4" download="SramCramp.mp4">' +
    I("dl") +
    ' MP4 со звуком</a><a class="btn" href="ident.wav" download="SramCramp.wav">' +
    I("wave") +
    " Отдельный звук</a></div></div></div>"
  );
}
function rounded(g, x, y, w, h, r, c) {
  g.fillStyle = c;
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
}
function stampDraw(frame = 48, target = $("#stamp")) {
  if (!target) return;
  let d = stampData(),
    g = target.getContext("2d"),
    t = frame / 30;
  g.clearRect(0, 0, target.width, target.height);
  let k = clamp(Math.min(t / 0.54, (4 - t) / 0.43), 0, 1),
    v = 1 - (1 - k) ** 4;
  if (v < 0.002) return;
  let main = d.bottom.trim(),
    color = C[d.color],
    font = stampIndex === 0 ? 54 : 58;
  g.font = "bold " + font + "px Man";
  let line = "",
    lines = [];
  for (let word of main.split(/\s+/)) {
    if (
      line &&
      g.measureText(line + " " + word).width > 1040 &&
      lines.length < 2
    ) {
      lines.push(line);
      line = "";
    }
    line = (line + " " + word).trim();
  }
  lines.push(line);
  let longest = Math.max(...lines.map((x) => g.measureText(x).width), 350);
  let w = clamp(longest + 265, 680, 1420),
    h = 111 + lines.length * 70;
  let x = [98, (1920 - w) * 0.5, 1822 - w][d.side],
    y = 970 - h;
  g.save();
  g.translate(
    x + (1 - v) * (d.side === 0 ? -310 : d.side === 2 ? 310 : 0),
    y + (1 - v) * 70,
  );
  g.globalAlpha = v;
  g.shadowBlur = 42;
  g.shadowColor = "#08081277";
  g.shadowOffsetY = 10;
  rounded(g, 0, 0, w, h, 34, "rgba(11,12,19,.955)");
  g.shadowBlur = 0;
  g.shadowOffsetY = 0;
  g.save();
  g.beginPath();
  g.roundRect(0, 0, w, h, 34);
  g.clip();
  let gradient = g.createLinearGradient(0, 0, w, 0);
  gradient.addColorStop(0, color + "65");
  gradient.addColorStop(0.28, color + "11");
  gradient.addColorStop(1, "#15141c00");
  g.fillStyle = gradient;
  g.fillRect(0, 0, w, h);
  g.fillStyle = color;
  g.fillRect(0, 0, 12, h);
  g.fillRect(0, h - 4, w * v, 4);
  g.translate(99, h / 2);
  g.rotate((1 - v) * -0.72 + Math.sin(t * 4) * 0.03);
  g.scale(v, v);
  g.fillStyle = color;
  g.beginPath();
  if (d.raven) {
    g.drawImage(logoAsset, -58, -58, 116, 116);
  } else {
    g.moveTo(-54, -52);
    g.lineTo(-24, -26);
    g.lineTo(24, -26);
    g.lineTo(54, -52);
    g.lineTo(54, 16);
    g.lineTo(24, 49);
    g.lineTo(-24, 49);
    g.lineTo(-54, 16);
    g.closePath();
    g.fill();
    g.fillStyle = "#160f17";
    g.beginPath();
    g.moveTo(-38, -10);
    g.lineTo(38, -10);
    g.lineTo(38, 13);
    g.lineTo(14, 32);
    g.lineTo(-14, 32);
    g.lineTo(-38, 13);
    g.closePath();
    g.fill();
    let blink = Math.abs(t - 2.28) < 0.08 ? 0.15 : 1;
    for (let a of [-1, 1]) {
      g.save();
      g.translate(18 * a, 8);
      g.rotate(-a * 0.18);
      g.fillStyle = color;
      g.fillRect(-10, -6 * blink, 20, 12 * blink);
      g.restore();
    }
  }
  g.restore();
  let reveal = clamp(Math.min((t - 0.1) / 0.4, (4 - t) / 0.32), 0, 1);
  g.globalAlpha = reveal;
  g.translate(0, 18 * (1 - reveal));
  g.fillStyle = color;
  g.font = "bold 34px Man";
  g.fillText(d.top.toUpperCase(), 201, 57, w - 246);
  g.fillStyle = "#ffffff";
  g.font = "bold " + font + "px Man";
  lines.forEach((s, i) => g.fillText(s, 198, 130 + i * 70, w - 244));
  g.restore();
}
function runStamp() {
  cancelAnimationFrame(animationID);
  let canvas = $("#stamp");
  if (!canvas) return;
  let start = performance.now();
  playing = true;
  function tick(now) {
    if (!canvas.isConnected || !playing) return;
    let n = Math.floor((now - start) * 0.03);
    if (n >= 120) {
      n = 48;
      playing = false;
    }
    stampDraw(n);
    $("#scrub").value = n;
    fill("#stampClock", (n / 30).toFixed(2));
    if (playing) animationID = requestAnimationFrame(tick);
  }
  animationID = requestAnimationFrame(tick);
}
function brandEvents() {
  let d = stampData();
  playing = false;
  document.fonts.ready.then(() => {
    if ($("#stamp")) stampDraw();
  });
  $("#scrub").oninput = (e) => {
    playing = false;
    stampDraw(+e.target.value);
    fill("#stampClock", (+e.target.value / 30).toFixed(2));
  };
  function update() {
    playing = false;
    d.top = $("#brandTop").value;
    d.bottom = $("#brandBottom").value;
    stampDraw();
    $("#scrub").value = 48;
    fill("#stampClock", "1.60");
    save();
  }
  $("#brandTop").oninput = $("#brandBottom").oninput = update;
  if ($("#pickQuote"))
    $("#pickQuote").onchange = (e) => {
      let a = boxOfLines().find((x) => x.id === e.target.value);
      if (!a) return;
      $("#brandBottom").value = a.text.slice(0, 180);
      update();
    };
}
async function sequence() {
  if (cutting) return;
  cutting = true;
  playing = false;
  let arr = {},
    k = $("#stamp"),
    p = current(),
    before = $("#exportStatus").textContent;
  let controls = $$(
    "main input, main textarea, main button, main select,header button",
  );
  controls.forEach((x) => (x.disabled = true));
  try {
    for (let i = 0; i < 120; i++) {
      stampDraw(i, k);
      let blob = await new Promise((resolve) => k.toBlob(resolve, "image/png"));
      arr["SC_" + String(i + 1).padStart(4, "0") + ".png"] = new Uint8Array(
        await blob.arrayBuffer(),
      );
      fill(
        "#exportStatus",
        "Сохраняю прозрачные кадры · " + (i + 1) + " из 120",
      );
    }
    download(
      "SC-Overlay-30fps.zip",
      window.ForgeZip(arr, { level: 0 }),
      "application/zip",
    );
    toast("Плашка готова · 120 кадров");
  } catch {
    toast("Не удалось создать архив. Можно скачать PNG.");
  } finally {
    controls.forEach((x) => (x.disabled = false));
    fill("#exportStatus", before);
    cutting = false;
    stampDraw(48, k);
  }
}
function brandClick(k, i) {
  let d = stampData();
  if (k === "playStamp") {
    runStamp();
    return;
  }
  if (k === "stampAnim") return sequence();
  if (k === "stampPng") {
    playing = false;
    stampDraw(48);
    $("#stamp").toBlob((b) => {
      if (b) download("SC-overlay.png", b);
    });
    return;
  }
  if (k === "stampIcon") d.raven = !!i;
  if (k === "stampColor") d.color = i;
  if (k === "stampType") stampIndex = i;
  if (k === "stampSide") d.side = i;
  save();
  render();
}
