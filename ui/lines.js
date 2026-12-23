"use strict";
const lineTags = [
  "Начало",
  "Переход",
  "Шутка",
  "Реакция",
  "Мысль",
  "Финал",
  "Другое",
];
const boxOfLines = () => db.lines ?? (db.lines = []);
const isDue = (x) => !x.archived && (!x.next || x.next <= day());
let lineFilter = "all",
  lineQuery = "",
  kindFilter = "",
  lineEditID = "",
  initialText = "",
  lineSource = "",
  reviewQueue = [],
  reviewTarget = 0,
  reviewed = 0,
  remembered = 0,
  focusLine = null;
const repeatDelays = [1, 3, 7, 14, 30, 60];
function lineStats() {
  let list = boxOfLines().filter((x) => !x.archived);
  return {
    all: list.length,
    used: sum(list, (x) => x.uses.length),
    known: list.filter((x) => x.level >= 3).length,
    due: list.filter(isDue).length,
    fav: list.filter((x) => x.liked).length,
    unique: list.filter((x) => x.uses.length).length,
    days: new Set(list.flatMap((x) => x.reviews.map((e) => e.date))).size,
  };
}
function lineAchievements() {
  Object.assign(icons, {
    quote: "M4 13V6h6v7l-4 5H3l3-5H4zm11 0V6h6v7l-4 5h-3l3-5h-2Z",
    spark: "M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z",
  });
  Object.assign(units, {
    phrases: "сохранено реплик",
    learned: "выучено реплик",
    use: "разных реплик в сценариях",
    dayReview: "дней повторения",
  });
  pixel.push(
    [
      "000000000",
      "111101111",
      "133101331",
      "111101111",
      "001100011",
      "011000110",
      "110001100",
      "000000000",
    ],
    [
      "000010000",
      "000131000",
      "000131000",
      "011131110",
      "133333331",
      "011131110",
      "000131000",
      "000131000",
      "000010000",
    ],
    [
      "000100000",
      "000110000",
      "000131000",
      "001131100",
      "011313110",
      "113131311",
      "132131231",
      "112111211",
      "011111110",
    ],
  );
  trophies.push(
    ["Своя фраза", "Импровизатор", "phrases", 1, 12, 3],
    ["Запас слов", "Коллекционер", "phrases", 10, 12, 1],
    ["Свой почерк", "Диалогист", "use", 5, 13, 4],
    ["Память мира", "Хранитель фраз", "learned", 3, 14, 2],
    ["КСМ", "Мастер реплик", "learned", 10, 6, 5],
    ["Вслух", "Оратор", "dayReview", 7, 7, 1],
  );
}
function lineView() {
  let a = lineStats();
  return (
    '<div class="between"><div><h2>Словарь SramCramp</h2><small>Одна коллекция для всех роликов</small></div><div class="tools">' +
    B("lineExport", "Текст", "dl", "mini") +
    B("practice", "Повторить · " + a.due, "play") +
    B("newLine", "Новая реплика", "plus", "primary") +
    "</div></div>" +
    '<div class="stats">' +
    card("quote", "Сохранено", a.all, "Избранное · " + a.fav, C[4]) +
    card("pen", "Вставок", a.used, "Разных реплик · " + a.unique, C[2]) +
    card("spark", "Выучено", a.known, "Три удачных повтора", C[1]) +
    card(
      "clock",
      "На сегодня",
      a.due,
      "Дней повторения · " + a.days,
      C[3],
      "practice",
    ) +
    "</div>" +
    '<div class="box stack"><div class="row"><input id="lineSearch" type="search" value="' +
    esc(lineQuery) +
    '" placeholder="Поиск по тексту, подсказке или тегу" aria-label="Поиск реплик"><select id="lineKind" aria-label="Категория" style="max-width:35%;width:auto"><option value="">Все виды</option>' +
    lineTags
      .map(
        (t) =>
          "<option " +
          (t === kindFilter ? "selected" : "") +
          ">" +
          t +
          "</option>",
      )
      .join("") +
    '</select></div><div class="tools">' +
    [
      ["all", "Все"],
      ["fav", "Любимые"],
      ["due", "Повторить"],
      ["known", "Выучены"],
      ["used", "В сценариях"],
      ["archive", "Архив"],
    ]
      .map(([k, t]) =>
        B("lineFilter:" + k, t, "", lineFilter === k ? "mini on" : "mini"),
      )
      .join("") +
    '</div><div class="duo" id="lineCards">' +
    lineCards() +
    "</div></div>" +
    '<div class="note">' +
    lab("Как запоминать") +
    "Запиши фразу и ситуацию, в которой хочешь её сказать. Сначала увидишь только ситуацию. Произнеси реплику вслух и проверь себя. После удачного ответа она вернётся через 1, 3, 7, 14, 30 и затем 60 дней. Если забыл, повтори завтра.</div>"
  );
}
function findLines() {
  let q = lineQuery.toLowerCase().trim();
  return boxOfLines()
    .filter(
      (x) =>
        !!x.archived === (lineFilter === "archive") &&
        (!kindFilter || kindFilter === x.kind) &&
        (!q ||
          [x.text, x.cue, x.kind, x.tags]
            .join(" ")
            .toLowerCase()
            .includes(q)) &&
        (lineFilter === "all" ||
          lineFilter === "archive" ||
          (lineFilter === "known" && x.level >= 3) ||
          (lineFilter === "fav" && x.liked) ||
          (lineFilter === "due" && isDue(x)) ||
          (lineFilter === "used" && x.uses.length)),
    )
    .sort((a, b) => Number(b.liked) - Number(a.liked) || b.created - a.created);
}
function lineCards() {
  let a = findLines();
  if (!a.length)
    return (
      '<div class="center lineEmpty"><div class="lineIcon">' +
      I("quote") +
      "</div><h2>" +
      (boxOfLines().length
        ? "Совпадений нет"
        : "Как ты обычно начинаешь ролик?") +
      "</h2><p>" +
      (boxOfLines().length
        ? "Смени фильтры или сократи запрос."
        : "Сохрани свою первую фразу. Или выдели её прямо в сценарии и нажми на кавычки.") +
      "</p>" +
      B(
        boxOfLines().length ? "clearFilter" : "newLine",
        boxOfLines().length ? "Сбросить фильтры" : "Добавить реплику",
        boxOfLines().length ? "x" : "plus",
        "primary",
      ) +
      "</div>"
    );
  return a
    .map(
      (x) =>
        '<article class="phrase stack"><div class="between"><div class="tools">' +
        pill(esc(x.kind)) +
        (x.level >= 3 ? '<span class="green sub">Выучена</span>' : "") +
        '</div><div class="tools">' +
        B(
          "favLine:" + x.id,
          "",
          "star",
          "ghost square " + (x.liked ? "liked" : ""),
          "Избранное",
        ) +
        Q("editLine:" + x.id, "pen", "Изменить") +
        '</div></div><div class="lineText grow">' +
        esc(x.text) +
        "</div><small>" +
        esc(x.cue || "Без подсказки") +
        "</small>" +
        (x.tags
          ? '<div class="wrap">' +
            x.tags
              .split(",")
              .filter(Boolean)
              .map((t) => pill(esc(t.trim())))
              .join("") +
            "</div>"
          : "") +
        '<div class="between"><small>' +
        x.uses.length +
        " вставок · " +
        (isDue(x)
          ? "повторить сегодня"
          : x.next
            ? dateLabel(x.next)
            : "в архиве") +
        '</small><div class="tools">' +
        Q("copyLine:" + x.id, "copy", "Копировать") +
        (!x.archived
          ? B("insertLine:" + x.id, "В сцену", "plus", "mini")
          : "") +
        "</div></div>" +
        (x.uses.length
          ? '<details><summary class="sub">Где использована</summary>' +
            x.uses
              .slice()
              .reverse()
              .map((u) => {
                let p = projects().find((z) => z.id === u.project),
                  s = p?.scenes.find((z) => z.id === u.scene);
                return (
                  '<p class="sub">' +
                  dateLabel(u.date) +
                  " · " +
                  esc(p?.title) +
                  " / " +
                  esc(s?.title || "Сцена удалена") +
                  "</p>"
                );
              })
              .join("") +
            "</details>"
          : "") +
        "</article>",
    )
    .join("");
}
function lineEdit(x = null, source = null) {
  lineEditID = x?.id || "";
  lineSource = source?.id || x?.source || "";
  initialText = x?.text || source?.text || "";
  modal(
    x ? "Изменить реплику" : "Новая реплика",
    '<label>Фраза<textarea id="lineTxt" rows="4" maxlength="1600" placeholder="Моя фирменная фраза…">' +
      esc(initialText) +
      "</textarea></label>" +
      field(
        "Подсказка для повторения",
        "lineHint",
        x?.cue || source?.title || "",
        'maxlength="250" placeholder="В какой ситуации хочется это сказать?"',
      ) +
      '<div class="duo"><label>Вид<select id="lineTag">' +
      lineTags
        .map(
          (t) =>
            "<option " +
            (x?.kind === t ? "selected" : "") +
            ">" +
            t +
            "</option>",
        )
        .join("") +
      "</select></label>" +
      field(
        "Теги через запятую",
        "lineTags",
        x?.tags || "",
        'maxlength="180" placeholder="лес, хардкор"',
      ) +
      '</div><small id="lineWarn">' +
      (x
        ? "Изменения коснутся только словаря. Уже вставленные фразы останутся в сценариях."
        : "Сможешь вставить её в любой ролик.") +
      '</small><div class="between">' +
      (x
        ? B(
            "archiveLine:" + x.id,
            x.archived ? "Вернуть" : "В архив",
            "folder",
            "mini",
          )
        : "") +
      B("commitLine", "Сохранить", "check", "primary") +
      "</div>",
  );
  $("#lineTxt").focus();
}
function saveLine() {
  let text = $("#lineTxt").value.trim(),
    cue = $("#lineHint").value.trim(),
    kind = $("#lineTag").value,
    tags = $("#lineTags").value.trim();
  if (!text) return fill("#lineWarn", "Сначала напиши фразу");
  if (
    boxOfLines().some(
      (x) =>
        !x.archived &&
        x.id !== lineEditID &&
        x.text.toLowerCase() === text.toLowerCase(),
    )
  )
    return fill("#lineWarn", "Такая фраза уже есть в коллекции.");
  let x = boxOfLines().find((x) => x.id === lineEditID);
  if (!x) {
    x = { id: uid(), created: Date.now(), uses: [], reviews: [], liked: false };
    boxOfLines().unshift(x);
  }
  if (text !== x.text) {
    x.level = 0;
    x.next = day();
  }
  Object.assign(x, { text, cue, kind, tags, source: lineSource });
  closePop();
  save();
  award();
  if (page === "lines") {
    lineFilter = x.archived ? "archive" : "all";
    lineQuery = kindFilter = "";
    render();
  } else toast("Реплика в словаре");
}
function chooseLine(s) {
  if (!boxOfLines().some((x) => !x.archived)) return lineEdit();
  modal(
    "Вставить в «" + esc(s.title) + "»",
    '<input type="search" id="quickSearch" placeholder="Найди реплику" aria-label="Найди реплику"><div id="quickList" class="stack tight" style="max-height:52vh;overflow:auto"></div>',
  );
  $("#quickSearch").oninput = () => {
    let q = $("#quickSearch").value.trim().toLowerCase();
    html(
      "#quickList",
      boxOfLines()
        .filter(
          (x) =>
            !x.archived &&
            [x.text, x.tags, x.cue].join(" ").toLowerCase().includes(q),
        )
        .sort((x, y) => Number(y.liked) - Number(x.liked))
        .map((x) =>
          B(
            "pasteLine:" + x.id + ":" + s.id,
            esc(x.text),
            "quote",
            "mini phraseBtn",
          ),
        )
        .join("") || empty("Попробуй другое слово."),
    );
  };
  $("#quickSearch").oninput();
  $("#quickSearch").focus();
}
function placeLine(x, id) {
  let p = current(),
    s = p.scenes.find((z) => z.id === id);
  if (!s) return;
  let a = ledger();
  a.fromBook = num(a.fromBook) + words(x.text);
  changeWord(s, [s.text.trimEnd(), x.text].filter(Boolean).join("\n"));
  x.uses.push({ date: day(), project: p.id, scene: s.id });
  save(true);
  closePop();
  award();
  nav("script");
  let i = p.scenes.indexOf(s);
  $("#s" + i).scrollIntoView({ block: "center" });
  let el = $("#s" + i + " .text");
  el.focus({ preventScroll: true });
  el.setSelectionRange(el.value.length, el.value.length);
}
function practice() {
  reviewQueue = boxOfLines()
    .filter(isDue)
    .sort((a, b) => a.next.localeCompare(b.next) || a.level - b.level);
  if (!reviewQueue.length) {
    if (!boxOfLines().some((x) => !x.archived)) return lineEdit();
    modal(
      "На сегодня всё",
      empty(
        "Следующее повторение · " +
          dateLabel(
            boxOfLines()
              .filter((x) => !x.archived)
              .map((x) => x.next)
              .sort()[0],
          ),
      ) + B("close", "Закрыть", "check", "primary"),
    );
    return;
  }
  reviewTarget = reviewQueue.length;
  remembered = reviewed = 0;
  showReview();
}
function showReview() {
  if (!reviewQueue.length) {
    modal(
      "Повторение завершено",
      '<div class="big">' +
        remembered +
        " из " +
        reviewed +
        "</div><p>Столько раз ты вспомнил реплику без подсказки. Следующие карточки появятся по расписанию.</p>" +
        B("close", "Готово", "check", "primary"),
    );
    render();
    return;
  }
  focusLine = reviewQueue.shift();
  let x = focusLine;
  modal(
    "Вспомни фразу",
    bar((100 * reviewed) / reviewTarget) +
      '<div class="between">' +
      pill(esc(x.kind)) +
      "<small>" +
      (reviewed + 1) +
      " / " +
      reviewTarget +
      '</small></div><div class="phrase center"><p>Ситуация</p><h2>' +
      esc(x.cue || x.tags || "Произнеси фразу по первым буквам") +
      "</h2><p>" +
      esc(
        x.text
          .split(/\s+/)
          .slice(0, 20)
          .map((w) => w[0] + "…")
          .join(" "),
      ) +
      '</p></div><div class="stack" id="answer">' +
      B("answer", "Открыть ответ", "eye", "primary") +
      "</div>",
  );
}
function lineClick(a) {
  const [k, id, sceneID] = a.split(":"),
    x = boxOfLines().find((x) => x.id === id),
    s = current().scenes[+id];
  switch (k) {
    case "newLine":
      lineEdit();
      break;
    case "editLine":
      lineEdit(x);
      break;
    case "commitLine":
      saveLine();
      break;
    case "favLine":
      x.liked = !x.liked;
      save();
      render();
      break;
    case "lineFilter":
      lineFilter = id;
      render();
      break;
    case "clearFilter":
      lineFilter = "all";
      lineQuery = kindFilter = "";
      render();
      break;
    case "archiveLine":
      x.archived = !x.archived;
      closePop();
      save();
      render();
      break;
    case "captureLine": {
      let f = $("#s" + id + " .text"),
        text = f.value.substring(f.selectionStart, f.selectionEnd) || s.text;
      lineEdit(null, { ...s, text });
      break;
    }
    case "addLine":
      chooseLine(s);
      break;
    case "copyLine":
      navigator.clipboard
        .writeText(x.text)
        .then(() => toast("Реплика скопирована"))
        .catch(() => lineEdit(x));
      break;
    case "insertLine":
      modal(
        "В какую сцену?",
        "<b>" +
          esc(x.text) +
          "</b><small>" +
          esc(current().title) +
          "</small>" +
          current()
            .scenes.map((z) =>
              B(
                "pasteLine:" + x.id + ":" + z.id,
                esc(z.title),
                "plus",
                "phraseBtn",
              ),
            )
            .join(""),
      );
      break;
    case "pasteLine":
      placeLine(x, sceneID);
      break;
    case "practice":
      practice();
      break;
    case "answer":
      html(
        "#answer",
        '<div class="lineText">' +
          esc(focusLine.text) +
          '</div><div class="wrap">' +
          B("gradeLine:0", "Повторить завтра", "clock") +
          B("gradeLine:1", "Вспомнил", "check", "primary") +
          "</div>",
      );
      break;
    case "gradeLine": {
      let z = focusLine;
      if (!z) break;
      focusLine = null;
      let ok = id === "1";
      z.reviews.push({ date: day(), ok });
      let a = ledger();
      a.practice = num(a.practice) + 1;
      z.level = ok ? Math.min(z.level + 1, repeatDelays.length) : 0;
      z.next = plus(day(), repeatDelays[Math.max(0, z.level - 1)]);
      reviewed++;
      if (ok) remembered++;
      save();
      award();
      showReview();
      break;
    }
    case "lineExport":
      download(
        "SC-Реплики.txt",
        "\uFEFF" +
          boxOfLines()
            .filter((x) => !x.archived)
            .map(
              (x) =>
                "[" + x.kind + "] " + x.text + "\r\n" + x.cue + "\r\n" + x.tags,
            )
            .join("\r\n\r\n"),
      );
      break;
  }
}
document.addEventListener("input", (e) => {
  if (e.target.id === "lineSearch" || e.target.id === "lineKind") {
    lineQuery = $("#lineSearch").value;
    kindFilter = $("#lineKind").value;
    html("#lineCards", lineCards());
  }
});
lineAchievements();
