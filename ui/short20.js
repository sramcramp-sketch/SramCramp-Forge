"use strict";
// A short is an edit list on top of a scene. All time references stay in source seconds.
function shortSource20() {
  const available = ed.list.filter((l) => !l.muted && l.type === "motion");
  const active =
    available.find((l) => edLayer() === l.origin) ||
    available.find((l) => l.at <= playHead && l.at + l.duration > playHead) ||
    available[0];
  if (!active) throw Error("Вставь сцену или анимацию на таймлайн");
  const layers = available.filter((f) =>
    active.stage18 ? f.stage18 === active.stage18 : f.origin === active.origin,
  );
  const a = Math.min(...layers.map((f) => f.at)),
    b = Math.max(...layers.map((f) => f.at + f.duration));
  const actors = layers.filter((l) => l.fight18);
  const hits = actors.flatMap(hits19).sort((a, b) => a.time - b.time);
  const weights = {
    combo: 10,
    uppercut: 9,
    finish: 8,
    parry: 7,
    counter: 6,
    dodge: 5,
    duel: 4,
    rush: 3,
    retreat: 1,
    taunt: 1,
  };
  let marks = hits.map((hit) => ({
    ...hit,
    weight: weights[hit.kind] || 1,
    label: verbs17[hit.kind],
  }));
  if (!marks.length) {
    const plan = layers.find((l) => l.plan18)?.plan18;
    for (const r of plan?.rows || []) {
      if (
        [
          "goals",
          "health",
          "bar",
          "grid",
          "xp",
          "timer",
          "label",
          "score",
          "progress",
          "hearts",
        ].includes(r.action)
      )
        continue;
      const f = layers.find((l) => l.shot18 === r.key18);
      const time = f ? f.at + f.duration * 0.42 : a + r.start;
      if (time >= a && time < b)
        marks.push({
          time,
          weight:
            { burst: 10, take: 9, trip: 7, jump: 6, check: 5 }[r.action] || 1,
          label: verbs17[r.action],
        });
    }
  }
  if (!marks.length)
    marks = [
      {
        time: clamp(
          playHead > a && playHead < b ? playHead : (a + b) / 2,
          a,
          b,
        ),
        weight: 1,
        label: "Фрагмент",
      },
    ];
  marks.sort((x, y) => x.time - y.time);
  const key = active.stage18 || active.id || "current";
  return {
    a,
    b,
    layers,
    actors,
    hits,
    marks,
    key,
    battle: actors.length > 0,
    audio: expandAudio(layers).filter((l) => l.buffer && !l.muted),
  };
}
function cut20(src, opt) {
  const { a, b, marks } = src,
    clips = [];
  const best =
    marks[opt.mark] || [...marks].sort((x, y) => y.weight - x.weight)[0];
  let duration = 0;
  function add(start, end, speed, mode) {
    const from = Math.max(start, a),
      to = Math.min(end, b);
    if (to - from < 0.01) return;
    const length = (to - from) / speed;
    clips.push({ from, to, speed, mode, start: duration, length });
    duration += length;
  }
  if (opt.hook && b - a > 2.5)
    add(best.time - 0.47, best.time + 0.31, 0.7, "hook");
  if (opt.mode === "single") add(best.time - 1.6, best.time + 1.15, 1, "main");
  else if (opt.mode === "high") {
    // Preserve chronological order, merge overlapping clips and keep the outcome.
    const ranked = [...marks].sort((x, y) => y.weight - x.weight);
    const links = src.layers
      .filter((f) => f.design.overlay18?.action === "goals")
      .flatMap((f) => f.design.overlay18.events.map((e) => e.at + f.at));
    const top = src.battle
      ? ranked
          .filter((m, i) => ranked.findIndex((n) => n.src === m.src) === i)
          .slice(0, 3)
      : ranked.slice(0, 5);
    for (const time of links.slice(0, 4)) {
      const before = marks.filter((m) => m.time <= time).at(-1);
      if (before && !top.includes(before)) top.push(before);
    }
    const ranges = [...new Set([best, ...top])].map((m) =>
      m.src
        ? [m.src.at, m.src.at + m.src.duration]
        : [m.time - 0.53, m.time + 0.53],
    );
    ranges.push([b - 1.6, b]);
    const merged = [];
    for (const range of ranges.sort((x, y) => x[0] - y[0])) {
      const last = merged.at(-1);
      if (last && range[0] - last[1] < 0.29)
        last[1] = Math.max(last[1], range[1]);
      else merged.push(range);
    }
    for (const [x, y] of merged) add(x, y, 1, "main");
  } else add(a, b, 1, "main");
  if (opt.replay) {
    const target =
      opt.mark < 0 && opt.mode !== "single"
        ? marks.findLast((m) => m.kind === "finish") || best
        : best;
    add(target.time - 0.52, target.time + 0.82, opt.rate, "replay");
  }
  const audio = [];
  for (const clip of clips) {
    for (const effect of src.audio) {
      const offset = effect.offset || 0,
        stop =
          effect.at +
          Math.min(effect.duration, effect.buffer.duration - offset);
      const start = Math.max(clip.from, effect.at);
      if (stop <= start || start >= clip.to) continue;
      // Align impact transients even when the wind-up has been slowed down.
      const peak = src.battle ? Math.min(0.108, stop - start) : 0;
      const at = clip.start + (start - clip.from + peak) / clip.speed - peak;
      const length = Math.min(stop - start, clip.start + clip.length - at);
      if (length > 0.005)
        audio.push({
          ...effect,
          at,
          offset: offset + start - effect.at,
          duration: length,
          fade: 0.008,
        });
    }
  }
  return { clips, duration, best, audio };
}
function sample20(edit, t) {
  const clip =
    edit.clips.find((c) => t < c.start + c.length - 1e-8) || edit.clips.at(-1);
  const local = Math.max(0, t - clip.start);
  return {
    clip,
    local,
    time: Math.min(clip.to - 0.00001, clip.from + local * clip.speed),
  };
}
function renderer20(src, edit, opt) {
  const world = document.createElement("canvas");
  world.width = 1280;
  world.height = 720;
  const ctx = world.getContext("2d");
  const mask = document.createElement("canvas");
  mask.width = 160;
  mask.height = 90;
  const scan = mask.getContext("2d", { willReadFrequently: true });
  function bounds() {
    scan.clearRect(0, 0, 160, 90);
    scan.drawImage(world, 0, 0, 160, 90);
    const p = scan.getImageData(0, 0, 160, 90).data;
    let left = 160,
      right = 0,
      top = 90,
      bottom = 0;
    for (let i = 3; i < p.length; i += 4)
      if (p[i] > 45) {
        const n = i >> 2,
          x = n % 160,
          y = Math.floor(n / 160);
        left = Math.min(x, left);
        right = Math.max(x, right);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
    return right > left
      ? {
          left: left * 8,
          right: right * 8 + 8,
          top: top * 8,
          bottom: bottom * 8 + 8,
        }
      : null;
  }
  const layers = src.layers
    .filter(
      (l) =>
        !src.battle ||
        !["goals", "health", "hearts"].includes(l.design.overlay18?.action),
    )
    .map((l) => ({ ...l, arena19: false }));
  const hud = src.layers.filter((l) => l.design.overlay18);
  const amber = "#ffdf62",
    mint = "#5dffda",
    red = "#ff6684",
    ink = "#080e20";
  const labels = {
    parry: "БЛОК!",
    combo: "КОМБО",
    counter: "КОНТРАТАКА",
    dodge: "УВОРОТ!",
    uppercut: "ПОДБРОС",
    finish: "ФИНИШ",
    duel: "ВЫПАД",
    rush: "РЫВОК",
    retreat: "ОТХОД",
    taunt: "ВЫЗОВ",
  };
  return function render(c, t, cover = false) {
    const { clip, local, time } = sample20(edit, t);
    const g = c.getContext("2d"),
      tease = cover || clip.mode === "hook",
      slow = !cover && clip.mode === "replay";
    g.save();
    g.scale(c.width / 720, c.height / 1280);
    function box(x, y, w, h, color, r = 0) {
      if (w <= 0) return;
      g.fillStyle = color;
      g.beginPath();
      g.roundRect(x, y, w, h, r);
      g.fill();
    }
    function txt(
      s,
      x,
      y,
      size,
      color,
      width,
      align = "center",
      stroke = 0,
      tilt = 0,
    ) {
      g.save();
      g.translate(x, y);
      g.transform(1, 0, tilt, 1, 0, 0);
      g.font = "900 " + size + "px Man,Arial";
      g.textBaseline = "middle";
      g.textAlign = align;
      if (stroke) {
        g.lineJoin = "round";
        g.lineWidth = stroke;
        g.strokeStyle = ink;
        g.strokeText(s, 0, 3, width);
      }
      g.fillStyle = color;
      g.fillText(s, 0, 0, width);
      g.restore();
    }
    const down = src.actors.find(
      (l) => l.fight18.down && l.at <= time && time < l.at + l.duration,
    );
    const current = src.hits.find(
      (e) => e.src.at <= time && time < e.src.at + e.src.duration,
    );
    const closest = src.marks.reduce((p, n) =>
      Math.abs(n.time - time) < Math.abs(p.time - time) ? n : p,
    );
    const d = time - closest.time,
      impact = 1 - ease18(Math.abs(d - 0.045) / 0.22);
    const hero = tease || slow;
    const activeHUD = hud.filter(
      (l) => l.at <= time && time < l.at + l.duration,
    );
    const goal = activeHUD.find((l) => l.design.overlay18.action === "goals");
    const health = activeHUD.filter((l) =>
      ["health", "hearts"].includes(l.design.overlay18.action),
    );
    // Extend the arena above and below the action, with independent camera framing.
    const bg = g.createLinearGradient(0, 0, 0, 1280);
    bg.addColorStop(0, "#050919");
    bg.addColorStop(0.28, "#0c163b");
    bg.addColorStop(0.72, "#121832");
    bg.addColorStop(1, "#070b1a");
    box(0, 0, 720, 1280, bg);
    for (let i = 0; i < 105; i++)
      box(
        (i * i * 137.6 + i * 139 + t * 3) % 720,
        (i * 97.6 + i * i * 19.7) % 510,
        2 + (i % 3),
        2 + (i % 3),
        i % 3 ? "#dcecff54" : "#65fff685",
      );
    const arena = src.actors.some((l) => l.arena19);
    if (arena) {
      g.save();
      g.translate(-133, 351);
      arena19(g, 966, 543.375, time);
      g.restore();
      const mist = g.createLinearGradient(0, 351, 0, 894);
      mist.addColorStop(0, "#0c163b");
      mist.addColorStop(0.18, "#0c163b00");
      mist.addColorStop(0.74, "#12183200");
      mist.addColorStop(1, "#111730");
      box(0, 351, 720, 544, mist);
    }
    const accent = slow ? amber : mint;
    const pulse = src.battle ? impact : 0.2;
    if (src.battle && hero) {
      g.save();
      g.translate(360, 574);
      g.scale(1, 1.18);
      g.globalAlpha = 0.24 * pulse;
      for (let i = 0; i < 28; i++) {
        g.rotate(Math.PI / 14);
        box(278 + Math.sin(i * 17 + t * 4) * 60, 0, 138, 3 + (i % 3), accent);
      }
      g.restore();
    }
    ctx.clearRect(0, 0, 1280, 720);
    paintFX(world, layers, time);
    if (src.battle) {
      const action = current?.kind;
      const side = current?.left ? 1 : -1;
      const f = current?.src;
      const u = f ? clamp((time - f.at) / f.duration, 0, 1) : 0;
      const final = down
        ? 1
        : action === "finish"
          ? ease18((u - 0.39) / 0.44)
          : 0;
      const sweep =
        side *
        (action === "dodge" ? 94 : action === "retreat" ? -57 : 55) *
        Math.sin(Math.PI * u) ** 2;
      const off =
        (down ? (down.fight18.left ? -1 : 1) : side) * final * 89 +
        sweep * (1 - final);
      const wide = action === "dodge" || action === "retreat" ? 0.75 : 0.81;
      const zoom = hero
        ? 1.06 + 0.06 * ease18(local / 0.8)
        : wide + 0.048 * pulse;
      const limits = bounds(),
        lo = tease ? 255 : 361,
        hi = tease ? 893 : 863;
      const desired = zoom * (1 - final) + 0.653 * final;
      const scale = limits
        ? Math.min(
            desired,
            664 / (limits.right - limits.left),
            (hi - lo) / (limits.bottom - limits.top),
          )
        : desired;
      let cx = 360 - (640 + off) * scale,
        cy = (tease ? 836 : slow ? 801 : 795) - 580 * scale;
      if (limits) {
        cx = clamp(cx, 20 - limits.left * scale, 700 - limits.right * scale);
        cy = clamp(cy, lo - limits.top * scale, hi - limits.bottom * scale);
      }
      g.drawImage(world, cx, cy, 1280 * scale, 720 * scale);
    } else {
      const width = hero ? 720 : 700;
      g.drawImage(
        world,
        (720 - width) / 2,
        602 - (width * 9) / 32,
        width,
        (width * 9) / 16,
      );
    }
    // Independent phone-safe UI, so no shrinking the original landscape HUD.
    const tag = slow
      ? "ПОВТОР  /  ×" + String(opt.rate).replace(".", ",")
      : tease
        ? src.battle
          ? "СЕЙЧАС В БОЮ"
          : "СМОТРИ ДАЛЬШЕ"
        : opt.mode === "high"
          ? "ЛУЧШИЕ МОМЕНТЫ"
          : opt.mode === "single"
            ? "В ФОКУСЕ"
            : "ДУЭЛЬ";
    const tagText = !src.battle && tag === "ДУЭЛЬ" ? "СЦЕНА" : tag;
    g.save();
    g.translate(360, 87);
    g.transform(1, 0, -0.14, 1, 0, 0);
    const tw = tagText.length * 15 + 65;
    box(-tw / 2, -21, tw, 43, accent, 4);
    box(-tw / 2 - 14, -21, 8, 43, accent);
    box(tw / 2 + 6, -21, 8, 43, accent);
    txt(tagText, 0, 0, 23, ink, tw - 28);
    g.restore();
    const title = opt.title.trim() || "КТО ПОБЕДИТ?";
    let callout =
      tease || !src.battle || !opt.captions
        ? title
        : slow
          ? labels[closest.kind] || title
          : current
            ? labels[current.kind] || title
            : down
              ? "НОКАУТ!"
              : title;
    if (opt.captions && !tease && current?.kind === "combo") {
      const count = src.hits.filter(
        (e) => e.src === current.src && e.time <= time + 0.04,
      ).length;
      if (count) callout = "КОМБО ×" + count;
    }
    const fit = callout.length > 14 ? 65 : 82;
    const pop = tease ? ease18(local / 0.17) : pulse;
    g.save();
    g.translate(360, 184);
    g.scale(1 + 0.045 * pop, 1 + 0.045 * pop);
    txt(callout.toUpperCase(), 0, 6, fit, "#455698", 606, "center", 14, -0.095);
    txt(callout.toUpperCase(), 0, -1, fit, "white", 606, "center", 5, -0.095);
    g.restore();
    if (src.battle && !tease) {
      for (const f of health) {
        const o = f.design.overlay18,
          left = o.side === "left";
        const { val, ghost } = health20(f, src.actors, time);
        const color = left ? mint : red,
          x = left ? 42 : 387;
        const top = Math.max(1, o.top);
        txt(o.label.toUpperCase(), x, 282, 24, "#f8faff", 155, "left");
        txt(Math.round(val) + " HP", x + 285, 282, 27, color, 117, "right");
        box(x - 3, 307, 292, 30, ink, 4);
        for (let i = 0; i < 14; i++) {
          const pos = x + 2 + 20.25 * i;
          box(pos, 312, 17, 20, "#344463", 1);
          box(
            pos,
            312,
            17 * clamp((ghost / top) * 14 - i, 0, 1),
            20,
            "#fff4bf",
          );
          box(pos, 312, 17 * clamp((val / top) * 14 - i, 0, 1), 20, color);
        }
      }
      if (health.length === 2)
        txt("VS", 357, 312, 26, amber, 41, "center", 6, -0.13);
    }
    if (tease) {
      txt(
        src.battle ? "1 НА 1" : edit.best.label,
        360,
        956,
        56,
        amber,
        520,
        "center",
        8,
        -0.08,
      );
    } else if (src.battle && goal) {
      const o = goal.design.overlay18,
        elapsed = time - goal.at;
      const flags = o.labels.map((_, i) =>
        o.events
          .filter((v) => v.slot === i + 1 && v.at <= elapsed)
          .sort((a, b) => a.at - b.at)
          .at(-1),
      );
      const done = flags.filter((v) => v && !v.fail).length;
      const index = Math.max(
        0,
        Math.min(flags.length - 3, flags.findLastIndex(Boolean) - 1),
      );
      const x = 58;
      txt("ЦЕЛИ", x, 902, 26, "#b7c8ec", 140, "left");
      txt(done + " / " + flags.length, 608, 902, 28, mint, 130, "right");
      for (let i = index; i < Math.min(index + 3, o.labels.length); i++) {
        const y = 961 + (i - index) * 62,
          ev = flags[i],
          q = ev ? ease18((elapsed - ev.at) / 0.24) : 0;
        const color = ev?.fail ? red : mint;
        box(x, y - 20, 550, 2, "#394368");
        box(x + 1, y - 7, 29, 29, ev ? color : "#354361", 5);
        if (ev) txt(ev.fail ? "×" : "✓", x + 16, y + 7, 23, ink, 25);
        const s = o.labels[i];
        txt(s, x + 54, y + 7, 32, ev ? "#b6bed4" : "white", 455, "left");
        g.font = "900 32px Man,Arial";
        box(
          x + 50,
          y + 5,
          Math.min(461, g.measureText(s).width + 11) * q,
          4,
          color,
        );
      }
    } else {
      txt(
        src.battle ? opt.title : closest.label,
        360,
        956,
        40,
        "#e4f2ff",
        590,
        "center",
        5,
      );
    }
    if (cover) {
      g.restore();
      return;
    }
    const progress = clamp(t / edit.duration, 0, 1);
    box(58, 1160, 550, 6, "#334366", 3);
    box(58, 1160, 550 * progress, 6, accent, 3);
    for (const seg of edit.clips.slice(1))
      box(58 + (550 * seg.start) / edit.duration, 1156, 4, 14, "#dfe5ff");
    const flash = clip.start > 0 ? 1 - ease18(local / 0.112) : 0;
    if (flash) box(0, 0, 720, 1280, "rgba(154,212,255," + flash * 0.33 + ")");
    g.restore();
  };
}

function openShort20() {
  if (!ed?.ready || cutting) return toast("Дождись загрузки слоёв");
  edPause();
  let src;
  try {
    src = shortSource20();
  } catch (e) {
    return toast(e.message);
  }
  const project = current(),
    settings = project.short20 || {},
    prior = settings[src.key] || {};
  const opt = {
    mode: "high",
    title: src.battle ? "Кто победит?" : "Лучший момент",
    rate: 0.45,
    hook: true,
    replay: true,
    captions: true,
    sound: true,
    mark: -1,
    resolution: 720,
  };
  for (const k of ["hook", "replay", "captions", "sound"])
    if (typeof prior[k] === "boolean") opt[k] = prior[k];
  if (["high", "all", "single"].includes(prior.mode)) opt.mode = prior.mode;
  if (typeof prior.title === "string") opt.title = prior.title.slice(0, 38);
  if ([0.3, 0.45, 0.65, 1].includes(prior.rate)) opt.rate = prior.rate;
  if (prior.resolution === 1080) opt.resolution = 1080;
  if (Number.isInteger(prior.mark) && src.marks[prior.mark])
    opt.mark = prior.mark;
  const title = opt.title;
  modal(
    "Автошортс",
    `<section id="short20">
 <div class="screen20"><canvas width="720" height="1280" id="phone20"></canvas>
 <div class="player20"><button type="button" class="mini" id="play20" title="Пуск или пауза">${I("play")}</button>
 <input type="range" min="0" step=".001" value="0" id="seek20"><output id="time20"></output></div></div>
 <div class="options20">
 <div class="between"><b>Монтаж</b><small>9:16 · 30 кадр/с</small></div>
 <div id="modes20"><button data-mode20="high">Лучшее</button><button data-mode20="all">Целиком</button><button data-mode20="single">Фрагмент</button></div>
 <label>Заголовок<input id="title20" maxlength="38" value="${esc(title)}"></label>
 <label>Главный момент<select id="mark20"><option value="-1">Автовыбор</option>${src.marks.map((m, i) => '<option value="' + i + '">' + edStamp(m.time) + "  ·  " + esc(m.label) + "</option>").join("")}</select></label>
 <div class="checks20">
 <label><input id="hook20" type="checkbox">Тизер в начале</label>
 <label><input id="replay20" type="checkbox">Повтор</label>
 ${src.battle ? '<label><input id="captions20" type="checkbox">Названия приёмов</label>' : ""}
 <label><input id="sound20" type="checkbox">Звук сцены</label></div>
 <div class="fields20"><label>Скорость повтора<select id="rate20"><option value=".3">×0,3</option><option value=".45">×0,45</option><option value=".65">×0,65</option><option value="1">×1</option></select></label>
 <label>Видео<select id="resolution20"><option value="720">720 × 1280</option><option value="1080">1080 × 1920</option></select></label></div>
 <div class="between"><b id="info20"></b><small id="stats20"></small></div>
 <div id="strip20"></div>
 <small id="note20">В ролик попадёт выбранная сцена без исходного видео и других дорожек. Оригинал останется без изменений.</small>
 <div class="file20"><button class="primary" id="export20">${I("dl")} Экспорт MP4</button><button id="cover20" title="Сохранить текущий кадр с заголовком без шкалы и полос HP">${I("image")} Обложка PNG</button></div>
 <div id="processing20" hidden><progress max="1" value="0"></progress><button id="cancel20" class="mini">Отмена</button></div>
 </div></section>`,
  );
  const box = $("#short20"),
    c = $("#phone20"),
    seek = $("#seek20"),
    player = $("#play20"),
    output = $("#export20"),
    dialog = $("#pop");
  const audioContext = ed.ctx;
  let edit,
    render,
    frame = 0,
    nodes = [],
    playing = false,
    aborted = false,
    busy = false;
  const flags = ["hook", "replay", "captions", "sound"];
  for (const k of flags)
    if ($("#" + k + "20")) $("#" + k + "20").checked = opt[k];
  $("#rate20").value = String(opt.rate).replace(/^0\./, ".");
  $("#mark20").value = opt.mark;
  $("#resolution20").value = opt.resolution;
  $("#resolution20").onchange = (e) => {
    opt.resolution = +e.target.value;
    (project.short20 ??= {})[src.key] = { ...opt };
    save();
  };
  if (!src.audio.length) {
    $("#sound20").disabled = true;
    $("#sound20").checked = false;
    opt.sound = false;
  }
  if (src.b - src.a <= 2.5) {
    $("#hook20").disabled = true;
    $("#hook20").checked = false;
    opt.hook = false;
  }
  function stop() {
    playing = false;
    cancelAnimationFrame(frame);
    nodes.forEach((n) => {
      try {
        n.stop();
      } catch {}
    });
    nodes = [];
    player.innerHTML = I("play");
  }
  function show(t) {
    t = clamp(t, 0, edit.duration);
    seek.value = t;
    render(c, t);
    $("#time20").textContent = t.toFixed(1) + " / " + edit.duration.toFixed(1);
    const clip = sample20(edit, t).clip;
    for (const [i, b] of [...box.querySelectorAll("[data-seg20]")].entries())
      b.classList.toggle("live", edit.clips[i] === clip);
  }
  function update(store = true) {
    stop();
    edit = cut20(src, opt);
    if (!edit.clips.length) {
      output.disabled = true;
      return;
    }
    render = renderer20(src, edit, opt);
    seek.max = edit.duration;
    $("#rate20").disabled = !opt.replay;
    for (const b of box.querySelectorAll("[data-mode20]"))
      b.classList.toggle("on", b.dataset.mode20 === opt.mode);
    $("#info20").textContent = "Монтаж · " + edit.clips.length + " фрагм.";
    $("#stats20").textContent =
      (src.b - src.a).toFixed(1) + " с → " + edit.duration.toFixed(1) + " с";
    $("#strip20").innerHTML = edit.clips
      .map((clip, i) => {
        const label =
          clip.mode === "hook"
            ? "Тизер"
            : clip.mode === "replay"
              ? "Повтор"
              : String(i + (edit.clips[0].mode === "hook" ? 0 : 1)).padStart(
                  2,
                  "0",
                );
        return (
          '<button data-seg20="' +
          i +
          '" data-style20="' +
          clip.mode +
          '" title="' +
          label +
          " · " +
          edStamp(clip.from) +
          " · " +
          clip.length.toFixed(2) +
          ' с" style="flex:' +
          Math.max(1.25, clip.length) +
          '">' +
          label +
          "</button>"
        );
      })
      .join("");
    show(0);
    output.disabled =
      edit.duration > 90 ||
      !window.VideoEncoder ||
      (opt.sound && edit.audio.length && !window.AudioEncoder);
    $("#note20").textContent =
      edit.duration > 90
        ? "Лимит экспорта — 90 секунд. Выбери «Лучшее» или «Фрагмент»."
        : output.disabled
          ? "В этом WebView2 нет кодировщика MP4."
          : "В ролик попадёт выбранная сцена без исходного видео и других дорожек. Оригинал останется без изменений.";
    if (store) {
      (project.short20 ??= {})[src.key] = { ...opt };
      save();
    }
  }
  box.onclick = (e) => {
    const target = e.target.closest("button");
    if (!target || busy) return;
    if (target.dataset.mode20) {
      opt.mode = target.dataset.mode20;
      update();
    }
    if (target.dataset.seg20 != null) {
      stop();
      show(edit.clips[+target.dataset.seg20].start);
    }
  };
  $("#title20").oninput = (e) => {
    opt.title = e.target.value;
    update();
  };
  for (const k of flags)
    if ($("#" + k + "20"))
      $("#" + k + "20").onchange = (e) => {
        opt[k] = e.target.checked;
        update();
      };
  $("#mark20").onchange = (e) => {
    opt.mark = +e.target.value;
    update();
  };
  $("#rate20").onchange = (e) => {
    opt.rate = +e.target.value;
    update();
  };
  seek.oninput = () => {
    stop();
    show(+seek.value);
  };
  player.onclick = async () => {
    if (playing) return stop();
    if (busy) return;
    await audioContext.resume();
    if (!box.isConnected || busy || playing) return;
    const from = +seek.value >= edit.duration - 0.03 ? 0 : +seek.value;
    playing = true;
    player.innerHTML = I("pause");
    if (opt.sound)
      nodes = soundFX(audioContext, edit.audio, from, audioContext.destination);
    const start = performance.now();
    function draw() {
      if (!box.isConnected || !dialog.open || !playing) return stop();
      const t = from + (performance.now() - start) / 1000;
      show(t);
      if (t >= edit.duration) return stop();
      frame = requestAnimationFrame(draw);
    }
    draw();
  };
  c.onclick = () => player.click();
  function close() {
    aborted = true;
    stop();
  }
  dialog.addEventListener("close", close, { once: true });
  $("#cancel20").onclick = () => {
    aborted = true;
  };
  $("#cover20").onclick = async () => {
    if (busy || cutting) return;
    stop();
    const cover = document.createElement("canvas");
    cover.width = opt.resolution;
    cover.height = (opt.resolution * 16) / 9;
    render(cover, +seek.value, true);
    cover.toBlob((blob) => {
      if (blob && box.isConnected)
        download("Forge-Cover-" + Date.now() + ".png", blob);
    }, "image/png");
  };
  output.onclick = async () => {
    if (busy || cutting) return;
    stop();
    aborted = false;
    busy = cutting = true;
    const section = $("#processing20"),
      range = section.querySelector("progress");
    const width = opt.resolution;
    const movie = document.createElement("canvas");
    movie.width = width;
    movie.height = (width * 16) / 9;
    for (const el of box.querySelectorAll("input,select,button"))
      if (el.id !== "cancel20") {
        el.dataset.inactive20 = String(el.disabled);
        el.disabled = true;
      }
    output.parentElement.hidden = true;
    section.hidden = false;
    range.value = 0;
    let result = "Экспорт отменён";
    try {
      await document.fonts.ready;
      const file = await encodeStudioMP4(
        movie,
        (t) => {
          render(movie, t);
          if (box.isConnected && Math.round(t * 30) % 4 === 0)
            c.getContext("2d").drawImage(movie, 0, 0, c.width, c.height);
        },
        opt.sound ? edit.audio : [],
        0,
        Math.ceil(edit.duration * 30 - 1e-8),
        30,
        range,
        () => aborted || !box.isConnected,
      );
      if (file && !aborted && box.isConnected) {
        download("Forge-Short-" + Date.now() + ".mp4", file);
        result =
          "Готово · " +
          movie.width +
          " × " +
          movie.height +
          " · " +
          (file.size / 1048576).toFixed(1) +
          " МБ";
      }
    } catch (e) {
      result = "Ошибка экспорта · " + e.message;
    } finally {
      cutting = busy = false;
      for (const el of box.querySelectorAll("[data-inactive20]"))
        el.disabled = el.dataset.inactive20 === "true";
      output.parentElement.hidden = false;
      section.hidden = true;
      if (box.isConnected) {
        $("#note20").textContent = result;
        show(+seek.value);
      }
    }
  };
  update(false);
}
