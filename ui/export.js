"use strict";
function coverView(p) {
  return (
    projectBar(p) +
    '<div class="cols"><div class="stack"><div class="box stack"><div class="between"><h2>Обложка выпуска</h2>' +
    B("photo", "Свой кадр", "image", "mini") +
    '</div><input type="file" id="photoFile" accept="image/png,image/webp,image/jpeg" hidden><canvas class="preview" width="1920" height="1080" id="cover"></canvas><div class="between"><small>1920 × 1080 · JPG</small>' +
    B("jpg", "Скачать обложку", "dl", "primary") +
    '</div></div><div class="box stack"><h3>Как в ленте</h3><div class="row"><canvas width="320" height="180" style="border-radius:8px;width:min(42%,190px)" id="tiny"></canvas><div class="grow"><b id="feedTitle">' +
    esc(p.ytTitle || p.title) +
    '</b><br><small>SramCramp</small></div></div><small id="legible"></small></div></div><div class="box stack">' +
    field(
      "Надпись",
      "titleArt",
      p.titleArt,
      'maxlength="55" data-bind="titleArt"',
    ) +
    field(
      "Заголовок видео",
      "feedName",
      p.ytTitle || p.title,
      'maxlength="100" data-bind="ytTitle"',
    ) +
    '<label>Расположение<select id="position" data-bind="position">' +
    ["Слева", "Справа", "По центру"]
      .map(
        (x, i) =>
          '<option value="' +
          i +
          '" ' +
          (num(p.position) === i ? "selected" : "") +
          ">" +
          x +
          "</option>",
      )
      .join("") +
    '</select></label><div class="wrap">' +
    C.map(
      (c, i) =>
        '<button data-a="color:' +
        i +
        '" style="background:' +
        c +
        ';width:34px;height:34px;border-radius:50%" aria-label="Цвет ' +
        (i + 1) +
        '">' +
        (num(p.accent) === i ? I("check") : "") +
        "</button>",
    ).join("") +
    "</div>" +
    [
      ["scale", "Размер текста", 60, 135, 100],
      ["vertical", "Высота текста", 15, 85, 49],
      ["shift", "Сдвиг фона", 0, 100, 83],
      ["dark", "Затемнение", 0, 100, 64],
    ]
      .map(
        ([k, t, min, max, val]) =>
          "<label>" +
          t +
          '<input type="range" min="' +
          min +
          '" max="' +
          max +
          '" value="' +
          (p[k] ?? val) +
          '" data-bind="' +
          k +
          '"></label>',
      )
      .join("") +
    '<label class="row"><input type="checkbox" data-bind="stamp" ' +
    (p.stamp ? "checked" : "") +
    ">Подпись SramCramp</label>" +
    B("artReset", "Вернуть иллюстрацию", "image", "mini") +
    B("variant", "Сохранить вариант", "copy", "mini") +
    '<div class="stack tight">' +
    (p.variants || [])
      .map((a, i) =>
        B(
          "useVariant:" + i,
          "Вариант " + (i + 1) + " · " + esc(a.titleArt || "Без текста"),
          "prev",
          "mini",
        ),
      )
      .join("") +
    "</div><small>До трёх вариантов текста и стиля на текущем фоне.</small></div></div>"
  );
}
function loadCover() {
  const p = current();
  back = new Image();
  back.onload = paintCover;
  back.src = p.cover || "art.png";
  document.fonts.load("bold 100px Os").then(paintCover);
}
function paintCover() {
  let c = $("#cover");
  if (!c || !back?.naturalWidth) return;
  let p = current(),
    g = c.getContext("2d"),
    mode = num(p.position),
    shade = num(p.dark ?? 64) / 100,
    x = mode === 0 ? 108 : mode === 1 ? 1812 : 960;
  crop(c, back, (p.shift ?? 83) / 100);
  let grad = g.createLinearGradient(0, 0, 1920, 0);
  [0, 0.5, 1].forEach((t) =>
    grad.addColorStop(
      t,
      "rgba(6,5,12," +
        shade * (mode === 2 ? 0.75 : mode === 0 ? 1 - t : t) +
        ")",
    ),
  );
  g.fillStyle = grad;
  g.fillRect(0, 0, 1920, 1080);
  let txt = (p.titleArt || "").trim().toUpperCase(),
    lines = [],
    line = "",
    maxWidth = mode === 2 ? 1670 : 1110;
  let size = (220 * num(p.scale ?? 100)) / 100;
  g.font = "bold " + size + "px Os";
  for (let w of txt.split(/\s+/)) {
    let t = (line + " " + w).trim();
    if (line && g.measureText(t).width > maxWidth && lines.length < 2) {
      lines.push(line);
      line = w;
    } else line = t;
  }
  lines.push(line);
  size = Math.min(
    size,
    750 / lines.length,
    ...lines.map(
      (x) => (size * maxWidth) / Math.max(1, g.measureText(x).width),
    ),
  );
  let y = clamp(
    num(p.vertical ?? 49) * 10.8,
    lines.length * size * 0.5 + 80,
    1000 - lines.length * size * 0.5,
  );
  g.save();
  g.font = "bold " + size + "px Os";
  g.textAlign = ["left", "right", "center"][mode];
  g.textBaseline = "middle";
  g.lineJoin = "round";
  g.lineWidth = Math.max(9, size * 0.095);
  g.shadowColor = "#080509";
  g.shadowBlur = 22;
  g.shadowOffsetY = 14;
  lines.forEach((s, i) => {
    g.strokeStyle = "#130b13";
    g.fillStyle =
      lines.length > 1 && i === lines.length - 1 ? C[num(p.accent)] : "#fffaf3";
    let h = y + (i - (lines.length - 1) / 2) * size * 1.03;
    g.strokeText(s, x, h);
    g.fillText(s, x, h);
  });
  g.restore();
  if (p.stamp) {
    g.fillStyle = C[num(p.accent)];
    g.fillRect(92, 956, 12, 48);
    g.font = "bold 37px Man";
    g.fillStyle = "white";
    g.fillText("SRAMCRAMP", 124, 994);
  }
  $("#tiny").getContext("2d").drawImage(c, 0, 0, 320, 180);
  fill("#feedTitle", p.ytTitle || p.title);
  fill(
    "#legible",
    !txt
      ? "Попробуй кадр без текста. Сохраняется ли конфликт?"
      : size < 98
        ? "На телефоне буквы могут потеряться. Попробуй убрать пару слов."
        : txt.toLowerCase() === (p.ytTitle || p.title).trim().toLowerCase()
          ? "Текст повторяет заголовок. Попробуй оставить на кадре другой вопрос."
          : "Проверь, читаются ли главный объект и надпись за одну секунду.",
  );
}
function imageToProject(img) {
  let p = current(),
    c = document.createElement("canvas"),
    w = img.videoWidth || img.naturalWidth,
    h = img.videoHeight || img.naturalHeight;
  if (!w || !h) return toast("Кадр пока недоступен");
  let s = Math.min(1, 1920 / w, 1440 / h);
  c.width = w * s;
  c.height = h * s;
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  p.cover = c.toDataURL("image/jpeg", 0.91);
  save();
  nav("cover");
}
function csv(rows, name) {
  let row = (r) =>
    r
      .map((x) => {
        x = String(x ?? "");
        if (/^[=+@\-\t\r]/.test(x)) x = "'" + x;
        return '"' + x.replaceAll('"', '""') + '"';
      })
      .join(",");
  download(
    "SC-" + name + ".csv",
    "\uFEFF" + rows.map(row).join("\r\n"),
    "text/csv;charset=utf-8",
  );
}
function txt(p) {
  let t = 0;
  download(
    "SC-Scenario.txt",
    "\uFEFF" +
      [
        p.title,
        p.concept,
        "Задача: " + p.focus,
        ...p.scenes.map((s, i) => {
          let from = t;
          t += estimate(s);
          return [
            pad(i + 1) +
              " · " +
              clock(from) +
              " — " +
              clock(t) +
              " · " +
              s.title,
            s.text,
            "Кадр: " + s.shot,
            "Звук: " + s.sound,
            "Пауза: " + s.seconds + " с",
          ].join("\r\n");
        }),
        "Вопрос: " + p.question,
      ].join("\r\n\r\n"),
  );
}
function srt(p) {
  let output = [],
    offset = 0;
  const time = (x) => {
    let m = Math.round(x * 1000);
    return clock(m / 1000, true) + "," + String(m % 1000).padStart(3, "0");
  };
  for (let s of p.scenes) {
    let groups = [],
      line = "",
      elapsed = estimate(s) - num(s.seconds);
    for (let token of s.text.trim().split(/\s+/)) {
      if (line && (line.length + 1 + token.length > 62 || words(line) >= 10)) {
        groups.push(line);
        line = "";
      }
      line = (line + " " + token).trim();
    }
    if (line) groups.push(line);
    let w = Math.max(
        1,
        sum(groups, (x) => Math.max(1, words(x))),
      ),
      pos = offset;
    for (let a of groups) {
      let end = pos + (elapsed * Math.max(1, words(a))) / w;
      if (end > pos)
        output.push(
          output.length +
            1 +
            "\r\n" +
            time(pos) +
            " --> " +
            time(end) +
            "\r\n" +
            a,
        );
      pos = end;
    }
    offset += estimate(s);
  }
  if (!output.length) return toast("Напиши хотя бы одну реплику");
  download("SC-draft.srt", "\uFEFF" + output.join("\r\n\r\n") + "\r\n");
}
function edl(p, fps) {
  const tc = (f) => clock(f / fps, true) + ":" + pad(f % fps);
  let at = fps * 3600,
    items = ["TITLE: SRAMCRAMP FORGE", "FCM: NON-DROP FRAME", ""];
  p.cuts.slice(0, 999).forEach((x, i) => {
    let src = Math.round(x.start * fps),
      len = Math.max(1, Math.round(x.sec * fps));
    items.push(
      String(i + 1).padStart(3, "0") +
        "  AX       V     C        " +
        [tc(src), tc(src + len), tc(at), tc(at + len)].join(" "),
      "* FROM CLIP NAME: " + x.file.replace(/[\n\r]/g, " "),
      "",
    );
    at += len;
  });
  download("SC-" + fps + "fps.edl", items.join("\r\n"));
}
