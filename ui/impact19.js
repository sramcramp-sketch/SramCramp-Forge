"use strict";
// Derive combat events from the current layers, including manual timing edits.
function hits19(f) {
  const b = f.fight18;
  if (!b?.attacker || b.role === "hold") return [];
  const n = b.role === "combo" ? 3 : 1;
  return Array.from({ length: n }, (_, i) => ({
    time: f.at + (f.duration * (i + 0.48)) / n,
    src: f,
    kind: b.role,
    left: b.left,
    damage:
      { duel: 1, counter: 1.3, uppercut: 1.6, combo: 0.68, finish: 2.4 }[
        b.role
      ] || 0,
  }));
}
function battleHUD19(g, w, h, f, list, t) {
  const o = f.design.overlay18;
  if (!o || !["health", "goals", "hearts"].includes(o.action)) return false;
  const fighters = list.filter(
    (l) => l.stage18 === f.stage18 && l.fight18 && !l.muted,
  );
  if (!fighters.length) return false;
  const left = o.side === "left";
  const active = t - f.at;
  g.save();
  g.scale(w / 1280, h / 720);
  const box = (x, y, b, d, c, r = 6) => {
    if (b <= 0) return;
    g.fillStyle = c;
    g.beginPath();
    g.roundRect(x, y, b, d, r);
    g.fill();
  };
  const text = (s, x, y, sz, c, max = 300, align = "left") => {
    g.fillStyle = c;
    g.textAlign = align;
    g.font = "800 " + sz + "px Man,Arial";
    g.textBaseline = "middle";
    g.fillText(s, x, y, max);
  };
  if (o.action === "goals") {
    const count = o.labels.length;
    if (!count || count > 6) {
      g.restore();
      return false;
    }
    const latest = o.labels.map((_, i) =>
      o.events
        .filter((v) => v.slot === i + 1 && v.at <= active)
        .sort((a, b) => a.at - b.at)
        .at(-1),
    );
    const done = latest.filter((ev) => ev && !ev.fail).length;
    const cols = Math.min(3, count),
      span = Math.min(310, 923 / cols),
      x0 = (1280 - span * cols - 160) / 2,
      y0 = count > 3 ? 587 : 636;
    g.translate(x0, y0);
    box(0, 0, span * cols + 160, count > 3 ? 118 : 65, "#081120ed", 14);
    text("ЦЕЛИ", 20, 21, 15, "#a4b8db");
    text(done + " / " + count, 19, 45, 22, "#66ffd4");
    box(109, 13, 2, 39, "#445574");
    o.labels.forEach((s, i) => {
      const ev = latest[i],
        u = ev ? ease18((active - ev.at) / Math.min(0.32, ev.duration)) : 0;
      const x = 139 + (i % cols) * span,
        y = 32 + Math.floor(i / cols) * 52,
        c = ev?.fail ? "#ff8499" : "#62ffcb";
      box(x, y - 13, 26, 26, ev ? c : "#41516b", 6);
      if (ev) {
        g.beginPath();
        g.strokeStyle = "#091424";
        g.lineWidth = 3.5;
        g.lineCap = "round";
        if (ev.fail) {
          g.moveTo(x + 7, y - 6);
          g.lineTo(x + 19, y + 6);
          g.moveTo(x + 7, y + 6);
          g.lineTo(x + 19, y - 6);
        } else {
          g.moveTo(x + 6, y);
          g.lineTo(x + 11, y + 5);
          g.lineTo(x + 20, y - 6);
        }
        g.stroke();
      }
      text(s, x + 39, y, 23, ev ? "#adbed3" : "#f3f6ff", span - 55);
      if (ev)
        box(
          x + 37,
          y - 1,
          (Math.min(span - 55, g.measureText(s).width) + 6) * u,
          3,
          c,
        );
    });
  } else {
    const { events, val, ghost } = health20(f, fighters, t);
    const c = left ? "#50f3d9" : "#ff5b73",
      x = left ? 30 : 762;
    const last = events.filter((e) => e.time <= t).at(-1);
    const flash = last ? 1 - ease18((t - last.time) / 0.31) : 0;
    g.translate(x, 21 + flash * 3);
    box(0, 0, 488, 84, "#081222ef", 11);
    box(0, 0, 6, 84, c, 3);
    text(o.label, 22, 28, 24, "#ffffff", 285);
    text(Math.round(val) + " / " + o.top + " HP", 465, 29, 21, c, 159, "right");
    const parts = o.action === "hearts" ? 10 : 20,
      dx = 446 / parts;
    for (let i = 0; i < parts; i++) {
      const x = 22 + dx * i;
      box(x, 52, dx - 3, 16, "#33415b", 2);
      if (o.action === "hearts") {
        text(
          "♥",
          x + 5,
          61,
          23,
          i < Math.round((val / o.top) * 10) ? c : "#61718b",
        );
        continue;
      }
      box(
        x,
        52,
        (dx - 3) * clamp((ghost / o.top) * parts - i, 0, 1),
        16,
        "#fff1c8",
        2,
      );
      box(x, 52, (dx - 3) * clamp((val / o.top) * parts - i, 0, 1), 16, c, 2);
    }
    if (flash) {
      g.globalAlpha *= flash;
      box(0, 0, 488, 84, "#fff5", 11);
    }
  }
  g.restore();
  return true;
}
// Offline, deterministic sound effects. No samples or network needed.
function audio19(ctx, f) {
  const list = [];
  for (const event of hits19(f)) {
    const k = event.kind,
      n = k === "finish" ? 0.55 : 0.31;
    const buf = ctx.createBuffer(
      1,
      Math.ceil(n * ctx.sampleRate),
      ctx.sampleRate,
    );
    const a = buf.getChannelData(0);
    let r = 411,
      low = 0;
    for (let i = 0; i < a.length; i++) {
      r = (Math.imul(r, 1664525) + 1013904223) >>> 0;
      const x = i / ctx.sampleRate,
        t = x - 0.108,
        noise = r / 2147483648 - 1;
      low += 0.11 * (noise - low);
      const swish =
        (low * 1.6 + noise * 0.09) * Math.exp(-((x - 0.075) ** 2) / 0.0016);
      let impact = 0;
      if (t >= 0) {
        if (k === "parry")
          impact =
            (0.45 * Math.sin(5150 * t) +
              0.21 * Math.sin(9810 * t) +
              0.15 * Math.sin(15475 * t)) *
            Math.exp(-14 * t);
        else if (event.damage)
          impact =
            0.68 *
              Math.sin(6.283 * (61 * t + 1.9 * (1 - Math.exp(-65 * t)))) *
              Math.exp(-(k === "finish" ? 8 : 19) * t) +
            0.67 * noise * Math.exp(-62 * t) +
            low * 0.44 * Math.exp(-24 * t);
      }
      a[i] = Math.tanh(swish + impact) * Math.min(1, (n - x) * 90);
    }
    list.push({
      buffer: buf,
      delay: Math.max(0, event.time - f.at - 0.108),
      volume: k === "finish" ? 78 : 56,
      fade: 0.008,
    });
  }
  return list;
}
let arenaCache19;
function arena19(g, w, h, t) {
  if (!arenaCache19) {
    const c = (arenaCache19 = document.createElement("canvas"));
    c.width = 640;
    c.height = 360;
    const a = c.getContext("2d");
    let seed = 44;
    const rnd = () =>
      (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
    const rect = (x, y, w, h, c) => {
      a.fillStyle = c;
      a.fillRect(Math.floor(x), Math.floor(y), Math.ceil(w), Math.ceil(h));
    };
    const sky = a.createLinearGradient(0, 0, 0, 264);
    ["#0c163b", "#283f80", "#7a67ab", "#fea179"].forEach((col, i) =>
      sky.addColorStop(i / 3, col),
    );
    rect(0, 0, 640, 360, sky);
    for (let i = 0; i < 185; i++)
      rect(rnd() * 640, rnd() * 164, 1 + rnd(), 1, "#e7f7ff88");
    const glow = (x, y, r, color) => {
      const grad = a.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, color);
      grad.addColorStop(1, "transparent");
      rect(x - r, y - r, 2 * r, 2 * r, grad);
    };
    glow(320, 86, 80, "#98bfff77");
    rect(300, 66, 40, 40, "#dbedff");
    rect(304, 70, 32, 32, "#b6d6ff");
    rect(308, 74, 26, 26, "#d1e6ff");
    for (let i = 0; i < 24; i++) {
      let x = rnd() * 640,
        y = 54 + rnd() * 141;
      rect(x, y, 14 + rnd() * 80, 4, "#ffc5de36");
      rect(x + 13, y - 4, 38, 5, "#fbd0e024");
    }
    for (let j = 0; j < 3; j++) {
      let height = 0;
      for (let x = 0; x < 640; x += 6) {
        height = height * 0.86 + (rnd() - 0.5) * 12;
        let y =
          176 +
          j * 28 +
          14 * Math.sin(x * 0.038 + j * 3) +
          height -
          (48 * Math.abs(x - 320)) / 320;
        rect(x, y, 6, 279 - y, ["#4a4b88", "#343c72", "#202852"][j]);
      }
    }
    for (let i = 0; i < 75; i++) {
      let x = rnd() * 640,
        y = 202 + rnd() * 50;
      rect(x, y, 4, 272 - y, "#1b2445");
      for (let j = 0; j < 6; j++)
        rect(x - 3 * j, y - 20 + j * 8, 6 + 6 * j, 10, "#1c2546");
    }
    function brick(x, y, d, b, lit) {
      rect(x, y, d, b, "#11192e");
      rect(x, y, d - 1, b - 2, lit ? "#40527a" : "#293755");
      rect(x, y, d - 1, 2, lit ? "#677da2" : "#445580");
      for (let n = 0; n < 10; n++)
        rect(
          x + rnd() * (d - 6),
          y + 2 + rnd() * (b - 6),
          5,
          3,
          rnd() > 0.5 ? "#FFFFFF0c" : "#0000001c",
        );
    }
    for (let i = 0; i < 21; i++) {
      brick(i * 32, 248, 32, 16, false);
      brick(i * 32 - 16, 232, 32, 16, false);
      if (i % 2 === 0) brick(i * 32, 216, 32, 16, true);
    }
    for (let x of [70, 570]) {
      for (let i = 0; i < 9; i++)
        brick(x - 20, 248 - i * 16, 40, 16, i % 3 === 0);
      brick(x - 27, 104, 54, 18, true);
      brick(x - 24, 92, 48, 13, false);
      rect(x - 12, 128, 24, 80, x < 320 ? "#178896" : "#b53763");
      rect(x - 9, 131, 18, 74, x < 320 ? "#135569" : "#7c234c");
      rect(x - 5, 144, 10, 10, "#ffe7a4");
      rect(x - 2, 64, 4, 28, "#251d34");
      rect(x - 6, 64, 12, 17, "#ff9952");
      rect(x - 3, 60, 6, 18, "#fff2bb");
      glow(x, 70, 46, "#ff9b458a");
    }
    rect(0, 264, 640, 96, "#172039");
    for (let j = 0, y = 264; y < 360; j++) {
      let d = 8 + j * 4,
        l = 40 + j * 16;
      for (let x = (-(j % 2) * l) / 2; x < 640; x += l)
        brick(x, y, l, d, j % 2 === 0);
      y += d;
    }
    const shade = a.createLinearGradient(0, 264, 0, 360);
    shade.addColorStop(0, "#0c152216");
    shade.addColorStop(1, "#070b1be8");
    rect(0, 264, 640, 96, shade);
  }
  g.save();
  g.imageSmoothingEnabled = false;
  g.drawImage(arenaCache19, 0, 0, w, h);
  for (let i = 0; i < 42; i++) {
    g.fillStyle = i % 2 ? "#ffc7839c" : "#a8feff80";
    g.fillRect(
      (((i * 97 + 12 * t) % 640) / 640) * w,
      ((((i * 37 - ((12 * t) % 170) + 170) % 170) + 100) / 360) * h,
      w / 560,
      w / 560,
    );
  }
  g.restore();
}

function readyFight19() {
  const plan = {
    shots: [
      {
        actor: "skin",
        action: "health",
        item: "",
        side: "left",
        start: 0,
        duration: 12,
        slot: 1,
        caption: "Герой|100|72|100",
      },
      {
        actor: "zombie",
        action: "health",
        item: "",
        side: "right",
        start: 0,
        duration: 12,
        slot: 2,
        caption: "Зомби|100|0|100",
      },
      {
        actor: "skin",
        action: "goals",
        item: "",
        side: "center",
        start: 0,
        duration: 12,
        slot: 1,
        caption: "Блок|Уклонение|Победа",
      },
      {
        actor: "skin",
        action: "rush",
        item: "diamond_sword",
        side: "left",
        start: 0,
        duration: 0.8,
        slot: 1,
        caption: "",
      },
      {
        actor: "zombie",
        action: "parry",
        item: "iron_sword",
        side: "right",
        start: 0.8,
        duration: 1,
        slot: 1,
        caption: "",
      },
      {
        actor: "skin",
        action: "check",
        item: "",
        side: "center",
        start: 1.8,
        duration: 0.5,
        slot: 1,
        caption: "",
      },
      {
        actor: "skin",
        action: "counter",
        item: "diamond_sword",
        side: "left",
        start: 1.8,
        duration: 0.9,
        slot: 1,
        caption: "",
      },
      {
        actor: "zombie",
        action: "dodge",
        item: "iron_sword",
        side: "right",
        start: 2.7,
        duration: 1,
        slot: 1,
        caption: "",
      },
      {
        actor: "skin",
        action: "check",
        item: "",
        side: "center",
        start: 3.7,
        duration: 0.5,
        slot: 2,
        caption: "",
      },
      {
        actor: "skin",
        action: "duel",
        item: "diamond_sword",
        side: "left",
        start: 3.7,
        duration: 0.9,
        slot: 1,
        caption: "",
      },
      {
        actor: "zombie",
        action: "duel",
        item: "iron_sword",
        side: "right",
        start: 4.6,
        duration: 1,
        slot: 1,
        caption: "",
      },
      {
        actor: "skin",
        action: "retreat",
        item: "diamond_sword",
        side: "left",
        start: 5.6,
        duration: 0.8,
        slot: 1,
        caption: "",
      },
      {
        actor: "zombie",
        action: "uppercut",
        item: "iron_sword",
        side: "right",
        start: 6.4,
        duration: 1,
        slot: 1,
        caption: "",
      },
      {
        actor: "skin",
        action: "combo",
        item: "diamond_sword",
        side: "left",
        start: 7.4,
        duration: 1.8,
        slot: 1,
        caption: "",
      },
      {
        actor: "zombie",
        action: "rush",
        item: "iron_sword",
        side: "right",
        start: 9.2,
        duration: 0.8,
        slot: 1,
        caption: "",
      },
      {
        actor: "skin",
        action: "finish",
        item: "diamond_sword",
        side: "left",
        start: 10,
        duration: 1.3,
        slot: 1,
        caption: "",
      },
      {
        actor: "skin",
        action: "check",
        item: "",
        side: "center",
        start: 11.3,
        duration: 0.7,
        slot: 3,
        caption: "",
      },
    ],
    notes:
      "11 непрерывных боевых действий. Герой пропускает два удара и сохраняет 72 HP. Зомби побеждён на 11,3 с. Последние 0,7 с — неподвижный финал. Всего 17 действий.",
  };
  if (!id17("zombie", true) || !id17("diamond_sword") || !id17("iron_sword"))
    throw Error("Для ночной дуэли нужны ресурсы Minecraft Java");
  const layers = compile17(
    normalize18(plan),
    "Сделай зрелищный 12-секундный бой. Мой скин слева с алмазным мечом против зомби справа с железным мечом. Придумай сам интересную последовательность из 9–12 непрерывных боевых действий с 0 до 11.3 с без разрывов, оба по очереди атакуют. Пусть герой заблокирует выпад зомби (parry), увернётся (dodge), пропустит один или два настоящих удара, затем выполнит комбо и добьёт зомби (finish). Оставь финал до 12 с без дополнительных движений. Две постоянные полосы health на всё время от нуля до 12 секунд, герой и зомби по 100 HP в начале, укажи остаток в конце. Таблица из трёх коротких целей (блок, уклонение, победа) на все 12 с и три check в моменты достижения целей. Без других слоёв, до 20 действий в сумме. Подписи по-русски.",
    true,
  );
  for (const l of layers)
    if (l.fight18)
      Object.assign(l, { arena19: true, focus19: true, sound19: true });
  return layers;
}

// Timeline controls keep the original layer order for compositing and undo.
let compact19 = true;
function selection19() {
  const all = edLayers();
  if (studioGroup.has(edLayer())) return all.filter((l) => studioGroup.has(l));
  return edLayer() ? [edLayer()] : [];
}
function remove19(selected) {
  if (cutting || !ed) return;
  const ids = new Set(
    selected.filter((l) => !l.locked && edLayers().includes(l)),
  );
  if (!ids.size) return toast("Слой закреплён");
  const keep = edLayers().filter((l) => !ids.has(l));
  edPause();
  edCheckpoint();
  for (const f of ids)
    if (f.stage18 && f.plan18) {
      const next = keep.find((l) => l.stage18 === f.stage18);
      if (next && !next.plan18) next.plan18 = f.plan18;
    }
  current().fx = keep;
  studioGroup.clear();
  edSelected = -1;
  const top = $("#edRail").scrollTop,
    left = $("#edRail").scrollLeft;
  edRebuild();
  requestAnimationFrame(() => {
    const r = $("#edRail");
    if (r) {
      r.scrollTop = top;
      r.scrollLeft = left;
    }
  });
  toast(
    "Удалено слоёв · " +
      ids.size +
      "   ·   Ctrl+Z отменит" +
      (selected.length > ids.size ? "   ·   Закреплённые оставлены" : ""),
  );
}
function combat19() {
  const all = edLayers().filter((l) => edMatches(l) && l.fight18);
  const id =
    all.find((f) => f.stage18 === edLayer()?.stage18)?.stage18 ||
    all.find((f) => f.at <= playHead && f.at + f.duration > playHead)
      ?.stage18 ||
    all[0]?.stage18;
  return id ? all.filter((l) => l.stage18 === id) : [];
}
function bar19() {
  const group = combat19(),
    n = selection19().filter((f) => !f.locked).length;
  const button = (act, txt, tip, active = false, disable = false) =>
    '<button type="button" class="mini ' +
    (active ? "on" : "") +
    '" data-command19="' +
    act +
    '" title="' +
    tip +
    '" ' +
    (disable ? "disabled" : "") +
    ">" +
    txt +
    "</button>";
  const els = [
    button("short", "Автошортс ↗", "Вертикальный клип с повторами и звуком"),
    ...(ed.v && source21
      ? [button("film", "Найти моменты", "Проанализировать открытое видео")]
      : []),
    button(
      "compact",
      compact19 ? "По ролям" : "По слоям",
      "Объединить непересекающиеся фрагменты персонажа на одной дорожке",
      compact19,
    ),
  ];
  if (group.length) {
    els.push(
      button(
        "focus19",
        "Акценты",
        "Приближение камеры и звуки контакта",
        group.some((l) => l.focus19),
      ),
      button(
        "sound19",
        I("sound"),
        "Включить или выключить звуки ударов",
        group.some((l) => l.sound19),
      ),
      button(
        "arena19",
        "Арена",
        "Показать или скрыть ночную арену",
        group.some((l) => l.arena19),
      ),
    );
    els.push(
      button("prev", "‹", "Предыдущее действие"),
      '<span id="beat19">Удары</span>',
      button("next", "›", "Следующее действие"),
    );
  }
  els.push(
    '<span class="space19"></span>',
    button(
      "near",
      "В кадре",
      "Выделить видимые незакреплённые слои под курсором",
    ),
    button(
      "clear",
      "Снять",
      "Снять выделение · Esc",
      false,
      !selection19().length,
    ),
    button(
      "remove",
      I("trash") + " Удалить" + (n ? " · " + n : ""),
      "Удалить выделение · Del",
      false,
      !n,
    ),
  );
  const bar = $("#bar19");
  if (!bar) return;
  bar.innerHTML = els.join("");
  bar.onclick = (e) => {
    const k = e.target.closest("[data-command19]")?.dataset.command19;
    if (!k || cutting) return;
    if (
      k === "film" ||
      (k === "short" &&
        ed.v &&
        source21 &&
        !edLayers().some(
          (l) => edMatches(l) && !l.muted && l.type === "motion",
        ))
    )
      return openReel21();
    if (k === "short") return openShort20();
    if (k === "compact") {
      compact19 = !compact19;
      edDrawRows();
      return;
    }
    if (k === "remove") return remove19(selection19());
    if (k === "near" || k === "clear") {
      studioGroup.clear();
      edSelected = -1;
      if (k === "near")
        edLayers().forEach((l, i) => {
          if (
            edMatches(l) &&
            !l.locked &&
            !l.muted &&
            l.at <= playHead &&
            playHead < l.at + l.duration
          ) {
            studioGroup.add(l);
            edSelected = i;
          }
        });
      edUpdatePanel();
      return;
    }
    if (k === "prev" || k === "next") {
      const hits = group.flatMap(hits19).sort((a, b) => a.time - b.time);
      if (!hits.length) return;
      const hit =
        k === "next"
          ? hits.find((e) => e.time > playHead + 0.016) || hits[0]
          : hits.reverse().find((e) => e.time < playHead - 0.016) || hits[0];
      edSelected = edLayers().indexOf(hit.src);
      studioGroup.clear();
      edSeek(hit.time);
      edUpdatePanel();
      $("#edRows .picked")?.scrollIntoView({
        block: "nearest",
        inline: "nearest",
      });
      return;
    }
    if (group.some((l) => l.locked))
      return toast("В этой сцене есть закреплённые бойцы");
    const on = !group.some((l) => l[k]);
    edCheckpoint();
    for (const f of group) {
      f[k] = on;
      if (k === "focus19") f.sound19 = on;
    }
    edRebuild();
  };
  beat19();
}
function beat19() {
  const el = $("#beat19");
  if (!el) return;
  const hits = combat19()
    .flatMap(hits19)
    .sort((a, b) => a.time - b.time);
  const i = hits.filter((e) => e.time <= playHead + 0.001).length;
  el.textContent = "Действия " + i + " / " + hits.length;
}
function layerInfo19(f) {
  const b = f.fight18,
    o = f.design?.overlay18;
  if (b) {
    const action =
      b.role === "hold"
        ? b.down
          ? "Нокаут"
          : "Стойка"
        : b.attacker
          ? verbs17[b.role]
          : {
              parry: "Блок",
              dodge: "Уворот",
              retreat: "Стойка",
              rush: "Защита",
              finish: "Падение",
              uppercut: "Отлёт",
              taunt: "Стойка",
            }[b.role] || "Отдача";
    return [
      action,
      b.left ? "#56efd4" : "#ff798f",
      (b.left ? "Слева" : "Справа") + " · " + action + " · " + fxName(f),
    ];
  }
  if (o)
    return [
      o.action === "health" ? o.label + " · HP" : verbs17[o.action],
      o.action === "goals" ? "#ffc776" : "#a1a2fc",
      fxName(f),
    ];
  const [title, color] = studioKind(f);
  return [
    (title === fxName(f) ? "" : title + " · ") + fxName(f),
    color,
    fxName(f),
  ];
}
function lanes19() {
  const rows = [];
  edLayers().forEach((l, i) => {
    const key =
      compact19 && l.stage18 && l.design?.actor
        ? l.stage18 + "." + l.design.obj
        : null;
    let row =
      key &&
      rows.find(
        (r) =>
          r.key === key &&
          r.items.every(
            ({ f }) =>
              l.at >= f.at + f.duration - 1e-8 ||
              f.at >= l.at + l.duration - 1e-8,
          ),
      );
    if (!row) {
      row = { key, items: [] };
      rows.push(row);
    }
    row.items.push({ f: l, i });
  });
  return rows.map((r) => r.items.sort((a, b) => a.f.at - b.f.at));
}
function select19(i, e) {
  const all = edLayers(),
    layer = all[i],
    old = edLayer();
  if (e.shiftKey && old) {
    const order = lanes19()
        .flat()
        .map((x) => x.i),
      a = order.indexOf(edSelected),
      b = order.indexOf(i);
    if (!e.ctrlKey) studioGroup.clear();
    order
      .slice(Math.min(a, b), Math.max(a, b) + 1)
      .forEach((j) => studioGroup.add(all[j]));
  } else if (e.ctrlKey || e.metaKey) {
    if (old) studioGroup.add(old);
    if (studioGroup.has(layer)) {
      studioGroup.delete(layer);
      edSelected = all.indexOf([...studioGroup].at(-1));
      edUpdatePanel();
      return false;
    }
    studioGroup.add(layer);
  } else studioGroup.clear();
  edSelected = i;
  return true;
}

function pair19(f) {
  if (!f?.stage18 || !f.fight18 || f.fight18.role === "hold") return [];
  return edLayers().filter(
    (l) =>
      l.stage18 === f.stage18 &&
      l.fight18?.key === f.fight18.key &&
      l.fight18.role !== "hold",
  );
}
function inspector19(f) {
  const pair = pair19(f),
    a = pair.find((l) => l.fight18.attacker);
  if (!a || pair.length !== 2) return "<small>Отдельный фрагмент боя</small>";
  const linked = pair.some((l) => l.locked);
  const choices = fight18
    .map(
      (k) =>
        '<option value="' +
        k +
        '" ' +
        (a.fight18.role === k ? "selected" : "") +
        ">" +
        verbs17[k] +
        "</option>",
    )
    .join("");
  return (
    '<section class="pair19"><label>Приём для пары<select id="action19" ' +
    (linked ? "disabled" : "") +
    ">" +
    choices +
    '</select></label><div class="between"><b>Атакует ' +
    esc(fxName(a)) +
    "</b>" +
    B("ed_swap19", "Поменять", "", "mini") +
    "</div>" +
    B("ed_replay19", "Посмотреть приём", "play", "mini on") +
    "</section>"
  );
}
function change19(role, swap = false) {
  const f = edLayer(),
    pair = pair19(f);
  const a = pair.find((l) => l.fight18.attacker !== swap);
  if (!a || pair.length !== 2 || !fight18.includes(role) || cutting) return;
  if (pair.some((l) => l.locked)) return toast("Один из бойцов закреплён");
  const stage = edLayers().filter((l) => l.stage18 === f.stage18);
  const tail = stage.filter(
    (l) => l.fight18?.key === f.fight18.key && l.fight18.role === "hold",
  );
  if (tail.some((l) => l.locked)) return toast("Закреплена конечная поза");
  const plan = stage.find((l) => l.plan18)?.plan18,
    row = plan?.rows.find((r) => r.key18 === f.fight18.key);
  edPause();
  edCheckpoint();
  if (row) {
    plan.history = [
      ...(plan.history || []),
      { message: "Приём · " + verbs17[role], rows: structuredClone(plan.rows) },
    ].slice(-30);
    Object.assign(row, {
      action: role,
      actor: a.design.obj,
      side: a.fight18.left ? "left" : "right",
      item: a.design.hand || "",
    });
  }
  for (const l of pair) {
    l.fight18.role = role;
    l.fight18.attacker = l === a;
    if (l === a) l.shot18 = l.fight18.key;
    else delete l.shot18;
  }
  for (const l of tail) {
    l.fight18.attacker = l.design.obj === a.design.obj;
    l.fight18.down = role === "finish" && !l.fight18.attacker;
  }
  playHead = a.at + a.duration * (role === "combo" ? 0.5 : 0.49);
  edRebuild();
}

function health20(f, fighters, t) {
  const o = f.design.overlay18,
    left = o.side === "left";
  const events = fighters
    .flatMap(hits19)
    .filter(
      (e) =>
        e.left !== left &&
        e.damage &&
        e.time >= f.at &&
        e.time < f.at + f.duration,
    )
    .sort((a, b) => a.time - b.time);
  const max = events.reduce((a, e) => a + e.damage, 0);
  const v = (lag, speed) =>
    max
      ? o.a +
        ((o.b - o.a) *
          events.reduce(
            (a, e) => a + e.damage * ease18((t - e.time - lag) / speed),
            0,
          )) /
          max
      : o.a;
  const val = v(0, 0.1),
    ghost = v(0.1, 0.45);
  return { events, val, ghost };
}
