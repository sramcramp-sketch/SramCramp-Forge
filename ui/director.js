"use strict";
let readingMode = "scenes",
  dragID = null,
  librarySort = 0;
function studioTabs(p) {
  return (
    (projects().length > 1
      ? '<div class="projectTabs" role="group" aria-label="Быстрая смена сценария">' +
        projects()
          .map((x) =>
            B(
              "open:" + x.id,
              "<span>" + esc(x.title) + "</span>",
              x.published ? "check" : "book",
              "tab " + (p.id === x.id ? "current" : ""),
            ),
          )
          .join("") +
        Q("new", "plus", "Добавить ролик") +
        "</div>"
      : "") +
    '<div class="between"><div class="tools">' +
    [
      ["scenes", "Сцены", "clip"],
      ["paper", "Текст", "book"],
      ["map", "Раскадровка", "image"],
    ]
      .map(([k, t, i]) =>
        B("view:" + k, t, i, readingMode === k ? "mini on" : "mini ghost"),
      )
      .join("") +
    '</div><div class="tools">' +
    B("read30", "Первые 30 секунд", "timer", "mini") +
    B("analysis", "Разбор текста", "spark", "mini") +
    "</div></div>"
  );
}
function inspectScript(p) {
  let all = p.scenes.map((x) => x.text.trim()).join(" "),
    items = all
      .split(/[!?.…\n]+/)
      .map((x) => x.trim())
      .filter(Boolean),
    long = items.filter((x) => words(x) >= 22),
    unseen = p.scenes.filter((s) => !s.shot.trim() && s.text.trim()),
    emptyText = p.scenes.filter((s) => !s.text.trim() && !s.shot.trim()),
    runs = p.scenes.filter(
      (s) => estimate(s) - num(s.seconds) > 40 && !s.seconds,
    );
  let echo = new Map();
  for (let token of all.toLowerCase().match(/[\p{L}]{5,}/gu) || [])
    echo.set(token, 1 + (echo.get(token) || 0));
  let repeated = Array.from(echo)
    .filter((x) => x[1] >= 3)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);
  const block = (t, m) =>
    '<div class="stack tight"><h3>' +
    t +
    '</h3><div class="muted">' +
    m +
    "</div></div>";
  modal(
    "Разбор сценария",
    block(
      "Темп и длина",
      fmt(count(p)) +
        " слов · " +
        clock(lengthOf(p)) +
        " с паузами по заданному темпу. " +
        (lengthOf(p) > p.goal * 60
          ? "Сверх плана " + clock(lengthOf(p) - p.goal * 60) + "."
          : "До плана " +
            clock(p.goal * 60 - lengthOf(p)) +
            ". Заполни время необходимыми кадрами."),
    ) +
      block(
        "Длинные фразы",
        long.length
          ? long
              .slice(0, 3)
              .map((x) => "«" + esc(x) + "»")
              .join("<br>") +
              "<p>В каждой не менее 22 слов. Прочитай вслух и попробуй разбить на две мысли.</p>"
          : "Пока нет фраз длиннее 21 слова.",
      ) +
      block(
        "Что видит зритель",
        unseen.length
          ? "Без подсказки для кадра · " +
              unseen.map((x) => esc(x.title)).join(", ") +
              "."
          : "Сцен с репликой без указания кадра нет.",
      ) +
      (emptyText.length
        ? block("Пустые сцены", emptyText.map((x) => esc(x.title)).join(", "))
        : "") +
      (runs.length
        ? block(
            "Больше 40 секунд без паузы",
            runs.map((x) => esc(x.title)).join(", ") +
              ". Найди момент для реакции или чистого звука игры.",
          )
        : "") +
      (repeated.length
        ? block(
            "Повторяющиеся слова",
            repeated.map(([k, n]) => pill(esc(k) + " × " + n)).join(" "),
          )
        : "") +
      "<small>Локальная проверка текста по простым правилам. Художественные повторы можно оставить.</small>" +
      B("read30", "Просмотреть вступление", "timer", "primary"),
  );
}
function coldOpen(p) {
  let cursor = 0,
    out = [],
    speak = 0,
    pauseTotal = 0;
  for (let s of p.scenes) {
    if (cursor >= 30) break;
    let duration = estimate(s),
      n = words(s.text),
      secs = Math.min(30 - cursor, Math.max(0, duration - s.seconds)),
      silent = Math.min(s.seconds, 30 - cursor - secs);
    if (!duration) continue;
    let part =
      n && secs < duration - s.seconds
        ? s.text
            .split(/\s+/)
            .slice(0, Math.ceil((secs * db.wpm) / 60))
            .join(" ") + "…"
        : s.text;
    out.push(
      '<div class="phrase stack tight"><div class="between"><b>' +
        esc(s.title) +
        '</b><span class="num">' +
        clock(cursor) +
        " – " +
        clock(cursor + secs + silent) +
        '</span></div><div class="lineText">' +
        esc(part) +
        "</div><small>" +
        I("image") +
        " " +
        esc(s.shot || "Запланируй первый кадр") +
        "</small>" +
        (silent ? '<div class="green">Пауза · ' + silent + " с</div>" : "") +
        "</div>",
    );
    cursor += duration;
    speak += secs;
    pauseTotal += silent;
  }
  modal(
    "Первые 30 секунд",
    '<div class="wrap">' +
      pill("Голос · " + speak + " с") +
      pill("Паузы · " + pauseTotal + " с") +
      "</div>" +
      bar((100 * (speak + pauseTotal)) / 30) +
      out.join("") +
      '<div class="note">' +
      lab("Проверка зрителя") +
      "Если выключить звук, понятно ли по первому кадру, что поставлено на кон? А если оставить только звук, слышно ли, что волнует именно тебя?</div><small>Хронометраж рассчитан по темпу речи. Сцены без текста учитываются по длительности пауз.</small>" +
      B("close", "К тексту", "pen", "primary"),
  );
}
function board(p) {
  let t = 0;
  return (
    '<div class="storyboard">' +
    p.scenes
      .map((s, i) => {
        let from = t;
        t += estimate(s);
        return (
          '<article class="scene board" data-index="' +
          i +
          '" draggable="true"><div class="between"><span class="num">SC ' +
          pad(i + 1) +
          "</span>" +
          pill(clock(from) + " – " + clock(t)) +
          "</div><h3>" +
          esc(s.title) +
          '</h3><div class="framing">' +
          I("image") +
          "<div>" +
          esc(s.shot || "Добавь описание кадра") +
          '</div></div><div class="sub">' +
          esc(s.text.slice(0, 155)) +
          (s.text.length > 155 ? "…" : "") +
          '</div><div class="row">' +
          Q("up:" + i, "prev", "Сдвинуть влево") +
          B("sceneEdit:" + i, "Править", "pen", "mini grow") +
          Q("down:" + i, "next", "Сдвинуть вправо") +
          "</div></article>"
        );
      })
      .join("") +
    "</div>" +
    B("scene", "Добавить сцену", "plus", "primary")
  );
}
function editorPage(p) {
  const bar = projectBar(p) + studioTabs(p);
  return (
    bar +
    (readingMode === "map"
      ? board(p)
      : '<div class="' +
        (readingMode === "paper" ? "paper " : "") +
        'editor">' +
        scriptView(p).split('<div class="editor">')[1])
  );
}
function bindBoard() {
  for (let card of $$(".board")) {
    card.ondragstart = (e) => {
      dragID = +card.dataset.index;
      e.dataTransfer.setData("text/plain", String(dragID));
      card.classList.add("lift");
    };
    card.ondragend = () => {
      dragID = null;
      card.classList.remove("lift");
    };
    card.ondragover = (e) => {
      if (dragID !== null) {
        e.preventDefault();
        card.classList.add("over");
      }
    };
    card.ondragleave = () => card.classList.remove("over");
    card.ondrop = (e) => {
      e.preventDefault();
      if (dragID === null) return;
      let p = current(),
        to = +card.dataset.index;
      if (to !== dragID) {
        let scene = p.scenes.splice(dragID, 1)[0];
        p.scenes.splice(to, 0, scene);
        save();
        render();
      } else card.classList.remove("over");
      dragID = null;
    };
  }
}
function palette() {
  if ($("#pop").open || rec || cutting) return;
  modal(
    "Быстрый переход",
    '<input id="palette" type="search" aria-label="Найти вкладку, ролик, сцену или реплику" placeholder="Ролик, сцена или реплика…"><div class="stack tight" id="matches"></div>',
  );
  const el = $("#palette");
  el.oninput = () => {
    let q = el.value.trim().toLowerCase(),
      out = [];
    for (const k of [...new Set(deskPast.slice().reverse())]
      .filter((k) => k !== page)
      .slice(0, 4))
      out.push(["nav:" + k, tabs[k][0], tabs[k][1], "Недавно"]);
    for (let [k, [t, i]] of Object.entries(tabs))
      if (!out.some((x) => x[0] === "nav:" + k))
        out.push(["nav:" + k, t, i, "Раздел"]);
    for (let p of projects()) {
      out.push(["open:" + p.id, p.title, "folder", "Сценарий"]);
      if (q.length > 1)
        for (let [s, x] of p.scenes.entries()) {
          let label = x.title + " " + x.text + " " + x.shot;
          if (label.toLowerCase().includes(q))
            out.push(["locate:" + p.id + ":" + s, label, "pen", p.title]);
        }
    }
    if (q.length > 1)
      for (let x of boxOfLines().filter((x) => !x.archived))
        out.push(["insertLine:" + x.id, x.text, "quote", "Реплика"]);
    html(
      "#matches",
      out
        .filter((x) => x[1].toLowerCase().includes(q))
        .slice(0, 12)
        .map(([a, t, i, k]) =>
          B(
            a,
            '<span class="grow">' +
              esc(t.slice(0, 90)) +
              "</span><small>" +
              esc(k.slice(0, 25)) +
              "</small>",
            i,
            "ghost phraseBtn",
          ),
        )
        .join("") || empty("Совпадений нет"),
    );
  };
  el.oninput();
  el.focus();
  el.onkeydown = (e) => {
    const items = $$("#matches button");
    if (["ArrowDown", "ArrowUp"].includes(e.key) && items.length) {
      e.preventDefault();
      const last = items.findIndex((b) => b.classList.contains("on"));
      items.forEach((b) => b.classList.remove("on"));
      const target =
        items[
          (last +
            (e.key === "ArrowUp" ? (last < 0 ? 0 : -1) : 1) +
            items.length) %
            items.length
        ];
      target.classList.add("on");
      target.scrollIntoView({ block: "nearest" });
    }
    if (e.key === "Enter") ($("#matches button.on") || items[0])?.click();
  };
}
document.addEventListener("keydown", (e) => {
  if (e.ctrlKey && e.code === "KeyK") {
    e.preventDefault();
    palette();
  }
});
function directorClick(a) {
  const [k, id, s] = a.split(":"),
    p = current();
  switch (k) {
    case "search":
      return palette();
    case "view":
      readingMode = id;
      render();
      return;
    case "analysis":
      return inspectScript(p);
    case "read30":
      return coldOpen(p);
    case "sceneEdit":
      readingMode = "scenes";
      render();
      runClick("jump:" + id);
      return;
    case "locate":
      readingMode = "scenes";
      switchTo(id, "script");
      runClick("jump:" + s);
      return;
  }
}
function floatEmbers() {
  let hero = $(".hero");
  if (
    !hero ||
    !db.motion ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    return;
  let layer = document.createElement("div");
  layer.className = "embers";
  layer.setAttribute("aria-hidden", "true");
  for (let i = 0; i < 18; i++) {
    let n = document.createElement("span");
    n.style.cssText =
      "left:" +
      (38 + Math.random() * 61) +
      "%;top:" +
      (30 + Math.random() * 70) +
      "%;width:" +
      (0.9 + Math.random() * 2.9) +
      "px;animation-duration:" +
      (3 + Math.random() * 5) +
      "s;animation-delay:-" +
      Math.random() * 6 +
      "s";
    layer.append(n);
  }
  hero.append(layer);
}
