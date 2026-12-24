"use strict";
const trophies = [
  ["Знак автора", "Автор", "pub", 1, 0, 0],
  ["Голос мира", "Рассказчик", "take", 1, 1, 2],
  ["Первая сотня", "Сценарист", "word", 100, 2, 4],
  ["Охотник за кадром", "Ловец моментов", "mark", 3, 3, 1],
  ["Ритм", "Хранитель ритма", "best", 3, 4, 0],
  ["Второй взгляд", "Исследователь", "lesson", 1, 5, 3],
  ["Красная дорожка", "Режиссёр", "pub", 3, 6, 0],
  ["Чистый звук", "Голос канала", "audio", 300, 7, 5],
  ["Точная склейка", "Монтажёр", "cut", 180, 8, 4],
  ["Десятка", "Свой человек", "sub", 10, 9, 3],
  ["Костяк", "Капитан", "sub", 50, 10, 1],
  ["Кристалл", "Кумир", "sub", 100, 11, 2],
  ["Пять тысяч слов", "Летописец", "word", 5000, 2, 1],
  ["Неделя в огне", "Неугасимый", "best", 7, 4, 1],
  ["Первая смена", "Продюсер", "work", 5400, 5, 4],
  ["За кадром", "Оператор", "game", 600, 3, 3],
  ["Кузница", "Архитектор", "work", 36000, 10, 0],
  ["Пять финалов", "Шоураннер", "pub", 5, 9, 5],
  ["Созвездие", "Легенда", "sub", 1000, 6, 1],
  ["Свой мир", "Хозяин миров", "pub", 10, 0, 2],
];
const units = {
  pub: "выпусков",
  best: "дней подряд",
  take: "дублей",
  word: "добавлено слов",
  audio: "секунд удачных дублей",
  mark: "меток",
  sub: "подписчиков",
  cut: "секунд монтажа",
  lesson: "выводов после выпуска",
  work: "секунд работы",
  game: "секунд Minecraft с OBS",
};
function achievementValues() {
  let ps = projects().filter((x) => !x.archiveOnly),
    d = Object.values(db.daily);
  let l = lineStats();
  return {
    ...progressValues(ps),
    phrases: l.all,
    learned: l.known,
    use: l.unique,
    dayReview: l.days,
    pub: db.history.length + ps.filter((x) => x.published).length,
    best: cadence().best,
    take: sum(ps, (x) => x.takes.length),
    word: Math.max(
      0,
      sum(d, (x) => x.words),
    ),
    audio: sum(ps, accepted),
    mark: sum(ps, (x) => x.marks.length),
    sub: last(db.subs).n,
    cut: sum(ps, ready),
    lesson: ps.filter((x) => x.published && x.lesson.trim()).length,
    work: sum(d, (x) => x.work),
    game: sum(allParts(), (x) => x.overlap),
  };
}
function award(silent = false) {
  let values = achievementValues(),
    won = [];
  trophies.forEach(([title, role, key, goal], i) => {
    if (!db.unlocked[i] && values[key] >= goal) {
      db.unlocked[i] = day();
      won.push(i);
    }
  });
  if (won.length) {
    save();
    if (!silent) {
      unlockPulse(won);
      if (db.motion) sparks();
    }
  }
}
function sparks() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  for (let i = 0; i < 32; i++) {
    let n = document.createElement("i");
    n.style =
      "position:fixed;left:50%;bottom:42px;width:7px;height:7px;pointer-events:none;z-index:60;background:" +
      C[i % 6];
    document.body.append(n);
    let x = Math.random() * 650 - 325,
      y = 120 + Math.random() * 240;
    n.animate(
      [
        { transform: "translate(0,0)" },
        {
          transform: "translate(" + x * 0.7 + "px,-" + y + "px) rotate(140deg)",
          offset: 0.55,
        },
        { transform: "translate(" + x + "px,15px) rotate(330deg)", opacity: 0 },
      ],
      { duration: 900 + Math.random() * 600, easing: "ease-out" },
    ).onfinish = () => n.remove();
  }
}
const pixel = [
  [
    "100000001",
    "110000011",
    "111111111",
    "122222221",
    "123222321",
    "123222321",
    "122222221",
    "011111110",
  ],
  [
    "0011100",
    "0133310",
    "0133310",
    "0133310",
    "2133312",
    "2133312",
    "0211120",
    "0022200",
    "0002000",
    "0111110",
  ],
  [
    "000000011",
    "000000131",
    "000001310",
    "000013100",
    "000131000",
    "001310000",
    "013100000",
    "133000000",
    "100000000",
  ],
  [
    "011100000",
    "012110011",
    "001111121",
    "000111210",
    "001112100",
    "011211110",
    "112100111",
    "021000011",
    "110000000",
  ],
  [
    "000010000",
    "000011000",
    "000111000",
    "010111100",
    "011131110",
    "111133111",
    "111333311",
    "011333110",
    "001111100",
  ],
  [
    "000111000",
    "001222100",
    "011333110",
    "112111211",
    "121333121",
    "112111211",
    "011333110",
    "001222100",
    "000111000",
  ],
  [
    "100010001",
    "110111011",
    "111131111",
    "131111131",
    "111111111",
    "022222220",
    "011111110",
  ],
  [
    "000000000",
    "000010000",
    "001012100",
    "101312101",
    "131312131",
    "101312101",
    "001012100",
    "000010000",
    "000000000",
  ],
  [
    "011000110",
    "131101131",
    "011111110",
    "000212000",
    "000131000",
    "001101100",
    "012000210",
    "110000011",
  ],
  [
    "011000110",
    "133101111",
    "131111111",
    "111111111",
    "011111110",
    "001111100",
    "000111000",
    "000010000",
  ],
  [
    "001111100",
    "121333121",
    "121111121",
    "021111120",
    "001111100",
    "000111000",
    "000020000",
    "001111100",
    "011333110",
  ],
  [
    "001111100",
    "013333110",
    "133331112",
    "131111122",
    "011111120",
    "001112200",
    "000112000",
    "000020000",
  ],
];
function rgb(hex, k) {
  let n = parseInt(hex.slice(1), 16);
  return (
    "rgb(" +
    [16, 8, 0]
      .map((x) => clamp(Math.round(((n >> x) & 255) * k), 0, 255))
      .join(",") +
    ")"
  );
}
function geometry(which, color) {
  let map = pixel[which],
    blocks = [],
    inks = [null, color, "#38394c", "#ffead2"];
  for (let y = 0; y < map.length; y++)
    for (let x = 0; x < map[y].length; x++) {
      let k = Number(map[y][x]);
      if (!k) continue;
      let depth = which === 0 ? (k === 3 ? 4.6 : 4) : k === 3 ? 2.45 : 2;
      if (which === 0 && y < 2) depth = 1.5;
      blocks.push([
        x - (map[y].length - 1) / 2,
        (map.length - 1) / 2 - y,
        0,
        1.005,
        1.005,
        depth,
        inks[k],
        ((x + y) % 3) * 0.045,
      ]);
    }
  blocks.push(
    [0, -5.35, 0, 6, 0.34, 4, "#282936", 0],
    [0, -5.61, 0, 6.1, 0.18, 4.1, color, 0],
    [0, -5.92, 0, 7, 0.5, 4.7, "#242432", 0],
  );
  return blocks;
}
function model(canvas, idx, spin = false) {
  let def = trophies[idx],
    color = C[def[5]],
    shapes = geometry(def[4], color);
  if (
    spin &&
    window.Forge3D?.stage(
      canvas,
      def[4],
      color,
      shapes,
      db.motion && !matchMedia("(prefers-reduced-motion: reduce)").matches,
    )
  )
    return;
  let c = canvas.getContext("2d"),
    angle = -0.46,
    pitch = 0.2,
    drag = null,
    raf = 0,
    prior = 0;
  function draw(t = 0) {
    let w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    let d = Math.min(2, devicePixelRatio || 1);
    if (
      canvas.width !== Math.round(w * d) ||
      canvas.height !== Math.round(h * d)
    ) {
      canvas.width = Math.round(w * d);
      canvas.height = Math.round(h * d);
    }
    c.setTransform(d, 0, 0, d, w / 2, h * 0.46);
    c.clearRect(-w, -h, 2 * w, 2 * h);
    let u = Math.min(h / 13.5, w / 14),
      s = Math.sin(angle),
      k = Math.cos(angle),
      v = Math.sin(pitch),
      p = Math.cos(pitch),
      faces = [];
    let g = c.createRadialGradient(0, 0, 0, 0, 0, u * 6);
    g.addColorStop(0, color + "49");
    g.addColorStop(1, color + "00");
    c.fillStyle = g;
    c.fillRect(-w / 2, -h / 2, w, h);
    c.fillStyle = "#07070caa";
    c.beginPath();
    c.ellipse(0, 5.95 * u, u * 4, u * 0.73, 0, 0, 7);
    c.fill();
    for (let [x, y, z, dx, dy, dz, col, noise] of shapes) {
      let a = [];
      y += y > -5 ? Math.sin(t * 0.0016) * 0.18 : 0;
      for (let i = 0; i < 8; i++) {
        let X = x + dx * ((i & 1) - 0.5),
          Y = y + dy * (((i >> 1) & 1) - 0.5),
          Z = z + dz * (((i >> 2) & 1) - 0.5),
          xx = X * k + Z * s,
          zz = Z * k - X * s,
          yy = Y * p - zz * v,
          D = zz * p + Y * v;
        a.push([xx * u, -yy * u, D]);
      }
      let F = [
        [k > 0 ? [4, 5, 7, 6] : [0, 1, 3, 2], 0.7 + 0.33 * Math.abs(k)],
        [s > 0 ? [0, 2, 6, 4] : [1, 3, 7, 5], 0.52 + 0.31 * Math.abs(s)],
        [v > 0 ? [2, 3, 7, 6] : [0, 1, 5, 4], v > 0 ? 1.32 : 0.46],
      ];
      F.forEach(([ids, shade]) => {
        let q = ids.map((i) => a[i]);
        faces.push({
          q,
          z: sum(q, (i) => i[2]) / 4,
          col: rgb(col, shade + noise),
        });
      });
    }
    faces.sort((a, b) => a.z - b.z);
    for (let f of faces) {
      c.beginPath();
      f.q.forEach(([x, y]) => c.lineTo(x, y));
      c.closePath();
      c.fillStyle = f.col;
      c.fill();
      c.strokeStyle = "#0000001a";
      c.lineWidth = 0.55;
      c.stroke();
    }
  }
  function next(t) {
    if (!canvas.isConnected || canvas.closest("dialog:not([open])")) return;
    if (
      t - prior > 32 &&
      !document.hidden &&
      canvas.getBoundingClientRect().bottom >= 0 &&
      canvas.getBoundingClientRect().top < innerHeight
    ) {
      if (!drag) angle += Math.min(50, t - prior) * 0.00033;
      draw(t);
      prior = t;
    }
    raf = requestAnimationFrame(next);
  }
  canvas.onpointerdown = (e) => {
    drag = [e.clientX, e.clientY, angle, pitch];
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    if (drag) {
      angle = drag[2] + (e.clientX - drag[0]) * 0.018;
      pitch = clamp(drag[3] + (e.clientY - drag[1]) * 0.012, -0.68, 0.78);
      draw();
    }
  };
  canvas.onlostpointercapture = () => (drag = null);
  canvas.onkeydown = (e) => {
    if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
      angle += e.key === "ArrowRight" ? 0.2 : -0.2;
      draw();
      e.preventDefault();
    }
  };
  draw();
  if (
    spin &&
    db.motion &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    raf = requestAnimationFrame(next);
}
function gallery() {
  let av = achievementValues(),
    n = Object.keys(db.unlocked).length,
    chosen = trophies.findIndex((x) => x[1] === db.role);
  return (
    '<div class="cols showcase"><div class="box panel stack"><div class="row"><div class="avatar"></div><div><h2>SramCramp</h2><span class="accent">' +
    esc(db.role) +
    '</span></div></div><div class="big">' +
    n +
    " / " +
    trophies.length +
    " наград</div>" +
    bar((n * 100) / trophies.length) +
    '<div class="wrap">' +
    Object.keys(db.unlocked)
      .map((i) =>
        B("role:" + i, trophies[i][1], "", chosen == i ? "mini on" : "mini"),
      )
      .join("") +
    "</div>" +
    nextAward(av) +
    '<small>Выбери открытую роль. Нажми на награду, чтобы рассмотреть её и узнать условия.</small></div><div class="box center panel trophyStage"><canvas class="model" data-model="' +
    Math.max(0, chosen) +
    '" data-spin tabindex="0" aria-label="Вращать трофей стрелками"></canvas><h3>' +
    esc(db.role) +
    '</h3></div></div><div class="between"><h2>Коллекция</h2>' +
    pill("3D · " + trophies.length + " трофеев") +
    "</div>" +
    missionPanel(current()) +
    B("nav:rewards", "Цели и награды", "cup", "mini on") +
    trophyToolbar() +
    '<div class="gallery">' +
    trophies
      .map(([t, r, k, g], i) =>
        !showTrophy(i)
          ? ""
          : '<button data-a="trophy:' +
            i +
            '" class="award ' +
            (db.unlocked[i] ? "" : "lock") +
            '"><canvas class="model" data-model="' +
            i +
            '"></canvas>' +
            rankTag(i) +
            "<h3>" +
            t +
            "</h3><small>" +
            esc(r) +
            " · " +
            (db.unlocked[i] ? "открыто" : fmt(av[k]) + " / " + fmt(g)) +
            "</small>" +
            bar(
              db.unlocked[i] ? 100 : (av[k] * 100) / g,
              db.unlocked[i] ? C[trophies[i][5]] : "#737786",
            ) +
            "</button>",
      )
      .join("") +
    "</div>" +
    portfolio()
  );
}
function reward(i) {
  let [t, r, k, g] = trophies[i],
    v = achievementValues()[k];
  modal(
    t,
    rankTag(i) +
      '<canvas class="model" id="prize" tabindex="0" aria-label="Вращать трофей стрелками"></canvas><div class="center"><h2>' +
      r +
      "</h2><p>" +
      prizeGoal(i, achievementValues()) +
      "</p><small>Потяни мышью или используй стрелки</small></div>" +
      bar(db.unlocked[i] ? 100 : (v * 100) / g) +
      (db.unlocked[i]
        ? B("role:" + i, "Надеть роль", "cup", "primary")
        : empty("Роль откроется вместе с наградой.")) +
      prizeExtras(i),
  );
  model($("#prize"), i, true);
}
function nextAward(av) {
  let id = trophies.findIndex((x, i) => !db.unlocked[i] && i === 1);
  if (id < 0)
    id = trophies
      .map((x, i) => ({ i, val: av[x[2]] / x[3] }))
      .filter((x) => !db.unlocked[x.i])
      .sort((a, b) => b.val - a.val)[0]?.i;
  if (id === undefined) return "<h3>Вся коллекция открыта</h3>";
  const [title, role, k, g, , color] = trophies[id];
  return (
    '<div class="note">' +
    lab("Следующая награда") +
    '<div class="between"><b>' +
    title +
    "</b>" +
    B("trophy:" + id, "Посмотреть", "box", "mini") +
    "</div><small>" +
    units[k] +
    " · " +
    fmt(av[k]) +
    " / " +
    fmt(g) +
    "</small></div>"
  );
}

// Render a shelf of 100 trophies incrementally, including after resizing.
let prizeObserver;
function refreshTrophyShelf(first = false) {
  prizeObserver?.disconnect();
  if (page !== "profile") return;
  const hero = $(".trophyStage canvas");
  if (first && hero) model(hero, +hero.dataset.model, true);
  prizeObserver = new IntersectionObserver(
    (entries, observer) => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting || !target.isConnected) continue;
        observer.unobserve(target);
        model(target, +target.dataset.model);
      }
    },
    { rootMargin: "200px 0px" },
  );
  $$(".gallery canvas").forEach((c) => prizeObserver.observe(c));
}
