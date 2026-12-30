"use strict";
// Plan rows keep stable keys so neighboring clips can share one physical contact.
function setupStage18(layers, rows) {
  const bar = layers.find((l) => l.design.hud?.kind === "bar");
  for (const row of rows) {
    const f = layers.find((l) => l.shot18 === row.key18);
    if (!f) continue;
    if (row.action === "trip" && !f.path18)
      f.path18 = { role: "trip", sign: row.side === "left" ? -1 : 1 };
    if (!bar || row.action !== "take" || !humanoid(row.actor)) continue;
    const same = layers.filter((l) => l.design.obj === row.actor && l.shot18);
    const j = same.indexOf(f),
      prev = same[j - 1],
      next = same[j + 1];
    const link = {
      key: row.key18,
      sign: row.side === "left" ? -1 : 1,
      slot: row.slot,
    };
    const slot = hudEvents(bar.design.hud).find((s) => s.pick18 === row.key18);
    if (!slot) continue;
    const attach = (l, role) => {
      l.path18 = { ...link, role };
      l.motion16.points = [];
    };
    attach(f, "take");
    for (const [l, role] of [
      [prev, "in"],
      [next, "out"],
    ]) {
      const r = rows.find((v) => v.key18 === l?.shot18);
      if (!l || !["run", "trip"].includes(r?.action)) continue;
      const gap =
        role === "in" ? f.at - l.at - l.duration : l.at - f.at - f.duration;
      if (Math.abs(gap) > 0.35) continue;
      attach(l, role);
      l.path18.trip = r.action === "trip";
      if (role === "out") {
        let last = l;
        for (const more of same.slice(j + 2)) {
          const beat = rows.find((v) => v.key18 === more.shot18);
          if (
            !beat ||
            !["run", "trip"].includes(beat.action) ||
            Math.abs(more.at - last.at - last.duration) > 0.15
          )
            break;
          attach(more, "out");
          more.path18.trip = beat.action === "trip";
          more.design.hand ||= last.design.hand;
          last = more;
        }
      }
    }
    for (const hero of layers.filter(
      (l) =>
        l.design.obj === "skin" &&
        l !== f &&
        rows.some((r) => r.key18 === l.shot18 && r.action === "shock"),
    )) {
      if (Math.abs(hero.at - slot.stop) > 1.3) continue;
      attach(hero, "react");
      const lastEnd = Math.max(
        0,
        ...layers
          .filter(
            (l) => l !== hero && l.design.obj === "skin" && l.at < hero.at,
          )
          .map((l) => l.at + l.duration),
      );
      const lead = Math.max(0, Math.min(hero.at - lastEnd, 2.5));
      hero.at = edRound(hero.at - lead);
      hero.duration = hero.design.duration = edRound(hero.duration + lead);
      hero.path18.lead = lead;
      hero.path18.side = hero.design.ox < 50 ? 1 : -1;
    }
  }
}
const ease18 = (v) => {
  v = clamp(v, 0, 1);
  return v * v * (3 - 2 * v);
};
function slotTarget18(g, w, h, bar, s, t) {
  const m = bar.design,
    b = m.hud,
    n = b.slots.length,
    i = s.index ?? b.slots.indexOf(s);
  const d = ((b.vertical ? h : w) * m.size) / 100 / (n + 0.1),
    delta = (i - (n - 1) / 2) * d;
  g.save();
  layerBegin(g, bar, t - bar.at, w, h);
  g.translate((w * m.ox) / 100, (h * m.oy) / 100);
  g.rotate((m.roll * Math.PI) / 180);
  const target = g
    .getTransform()
    .transformPoint(
      new DOMPoint(b.vertical ? 0 : delta, b.vertical ? delta : 0),
    );
  g.restore();
  return target;
}
function drawStage18(g, w, h, f, list, t) {
  const path = f.path18,
    m = f.design;
  if (f.fight18 || f.move18) return fightFrame18(g, w, h, f, t, list);
  if (!path || !humanoid(m.obj)) return false;
  const a = t - f.at,
    group = list.filter((l) => l.stage18 === f.stage18),
    bar = group.find((l) => l.design.hud?.kind === "bar");
  const slot =
    bar && hudEvents(bar.design.hud).find((s) => s.pick18 === path.key);
  const grab = group.find((l) => l.shot18 === path.key);
  if ((!slot || !grab) && path.role !== "trip") return false;
  const scale = Math.min(w / 1.26, h),
    target = slot
      ? slotTarget18(g, w, h, bar, slot, t)
      : new DOMPoint(0.5 * w, 0.85 * h);
  const hit = slot ? bar.at + slot.stop : f.at,
    dt = t - hit;
  const sign = path.sign;
  let image, x, y, side;
  layerBegin(g, f, a, w, h);
  const p = g.getTransform().inverse().transformPoint(target);
  if (path.role === "react") {
    if (!m.actor) return false;
    const r = a - path.lead,
      dir = path.side,
      step = ease18(r / 0.34),
      flinch = Math.sin(Math.PI * ease18(r / 0.44));
    const face = {
      ...castFrame(m, a),
      mood: r < 0 ? 0 : 2,
      energy: r < 0 ? 0 : 0.16 + 0.55 * flinch,
      force: 0,
      manual: 0,
      reactionTime: r,
      reactionSide: dir,
      posture: 0,
    };
    if (r < 0) {
      face.look = 0.48 * dir;
      face.expression = { ...face.expression, mode: "0", gaze: dir * 0.75 };
    } else face.expression = { ...face.expression, gaze: dir * 0.74 };
    side = scale * 0.63;
    x =
      w * (dir === 1 ? 0.147 : 0.853) -
      dir * scale * 0.054 * step +
      ((m.ox - (dir === 1 ? 26 : 74)) * w) / 100;
    y = h * 0.802 - side * 0.424 - (0.045 * flinch + 0.012 * step) * scale;
    image = ForgeObjects.render(
      villagerKey(m),
      a,
      0.44 * dir - 0.12 * step * dir,
      0,
      0,
      0,
      640,
      null,
      face,
    );
  } else {
    const incoming = path.role === "in",
      out = path.role === "out" || path.role === "trip";
    const takeAt = grab?.at ?? hit,
      takeEnd = takeAt + (grab?.duration || 0);
    const startBend = Math.min(takeAt, hit - 0.42),
      finish = Math.min(takeEnd, hit + 0.49);
    const bend =
      path.role === "trip"
        ? 0
        : ease18((t - startBend) / Math.max(0.05, hit - startBend)) *
          (1 - ease18(dt / Math.max(0.15, finish - hit)));
    const lift = ease18(dt / 0.38);
    const unit = ((scale * m.size) / 100) * 0.0265;
    side = (unit * 2) / 0.038;
    // Contact is computed from the same hip, shoulder and grip offsets as the mesh.
    const facing =
      p.x > w - 0.085 * w - unit * 13 && sign > 0
        ? -1
        : p.x < 0.085 * w + unit * 10 && sign < 0
          ? 1
          : sign;
    const yaw0 = -facing * 1.04;
    const contactX =
      -6 * Math.cos(yaw0) + (12 * Math.sin(1.8) + 0.7) * Math.sin(yaw0);
    const contactY = -4 + 12 * Math.cos(1.8) - 10 - 12 * (1 - Math.cos(0.49));
    const stopX = p.x - unit * contactX,
      ground = p.y + unit * contactY;
    const edge = w * (sign === 1 ? 0.865 : 0.135);
    const approach = incoming
      ? clamp(a / Math.max(0.08, startBend - f.at + 0.1), 0, 1)
      : 1;
    const sequence = group.filter(
      (v) => v.path18?.key === path.key && v.path18?.role === "out",
    );
    const leave =
      path.role === "out"
        ? clamp(
            (t - takeEnd) /
              Math.max(
                0.05,
                ...sequence.map((v) => v.at + v.duration - takeEnd),
              ),
            0,
            1,
          )
        : out
          ? clamp(a / f.duration, 0, 1)
          : 0;
    const trip =
      path.trip || path.role === "trip"
        ? Math.sin(Math.PI * ease18((a / f.duration - 0.08) / 0.8))
        : 0;
    const travel = incoming
      ? ease18(approach / 0.15) * (1 - ease18((approach - 0.77) / 0.23))
      : out
        ? ease18(leave / 0.16) * (1 - ease18((leave - 0.87) / 0.13))
        : 0;
    const runIn = 1 - (1 - approach) ** 1.35;
    x = stopX + (edge - stopX) * (incoming ? 1 - runIn : leave ** 1.25);
    if (path.role === "trip") x = w * (0.5 + sign * (leave - 0.5) * 0.54);
    y = ground;
    const turn =
      path.role === "trip"
        ? 1
        : ease18((dt - 0.18) / Math.max(0.45, takeEnd - hit + 0.08));
    const yaw = yaw0 * (1 - 2 * turn);
    const carry = !!m.hand && (out || dt >= -1e-6);
    const state = {
      bend,
      lift,
      carry,
      travel,
      stride: Math.abs(x - stopX) / Math.max(unit * 6, 1),
      stumble: trip,
    };
    const held = carry ? gripControl(m, 0) : null;
    image = ForgeObjects.render(
      villagerKey(m),
      a,
      yaw,
      0,
      0,
      0,
      side > 740 ? 1024 : 640,
      held,
      null,
      false,
      null,
      state,
    );
    if (image && state.palm) {
      // Resolve the final fraction of the reach in screen space, including user scale and rotation.
      const lock = ease18((bend - 0.82) / 0.18);
      x += (p.x - x - (state.palm.x * side) / 2) * lock;
      y += (p.y - y + (state.palm.y * side) / 2) * lock;
    }
  }
  if (!image) return false;
  g.drawImage(image, x - side / 2, y - side / 2, side, side);
  return true;
}

function saveStage18(layers, title = "") {
  const root = layers.find((l) => l.plan18) || layers[0],
    p = current(),
    saved = (p.studioScenes ??= []);
  if (!root) return;
  const auto = root.stage18 || root.id;
  const copy = structuredClone(layers),
    base = Math.min(...copy.map((f) => f.at));
  for (const f of copy) {
    f.at = edRound(f.at - base);
    f.file = "";
  }
  const scene = {
    name: title || root.plan18?.request || "Постановка",
    auto,
    layers: copy,
  };
  const i = saved.findIndex((s) => s.auto === auto);
  if (i >= 0) saved.splice(i, 1);
  saved.unshift(scene);
}
function savedScenes18(saved) {
  if (!saved.length) return "";
  return (
    '<div class="between"><h3>Готовые · ' +
    saved.length +
    '</h3><small>Постановки сохраняются автоматически</small></div><div class="saved18">' +
    saved
      .map(
        ({ name, layers, auto }, i) =>
          '<div class="between"><canvas width="224" height="126" data-saved18="' +
          i +
          '"></canvas><div><b title="' +
          esc(name) +
          '">' +
          esc(name) +
          "</b><small>" +
          edRound(Math.max(...layers.map((l) => l.at + l.duration))) +
          " с · " +
          layers.length +
          " слоёв" +
          (auto ? " · Авто" : "") +
          '</small></div><div class="tools">' +
          B("st_saved:" + i, "Вставить", "plus", "mini") +
          Q("st_forget:" + i, "trash", "Убрать из готовых") +
          "</div></div>",
      )
      .join("") +
    "</div><h3>Шаблоны Forge</h3>"
  );
}
function clean18(r) {
  return {
    actor: r.actor.replace(/^van_mob_/, ""),
    action: r.action,
    item: r.item.replace(/^van_/, ""),
    side: r.side,
    start: r.start,
    duration: r.duration,
    slot: r.slot,
    caption: r.caption,
  };
}
function normalize18(data) {
  if (
    !Array.isArray(data.shots) ||
    !data.shots.length
  )
    throw Error("Добавь хотя бы одно действие");
  return data.shots.map((r) => {
    const actor = id17(r.actor, true),
      item = id17(r.item);
    if (
      !actor ||
      (r.item && !item) ||
      !Object.hasOwn(verbs17, r.action) ||
      !["left", "right", "center"].includes(r.side) ||
      !(
        r.start >= 0 &&
        r.start <= 80 &&
        r.duration >= 0.3 &&
        r.duration <= 60 &&
        r.slot >= 1 &&
        r.slot <= 9
      )
    )
      throw Error(
        "Проверь действие, время или название предмета · " +
          String(r.item || r.actor),
      );
    return {
      ...clean18(r),
      actor,
      item,
      caption: String(r.caption || "").slice(0, 150),
      key18: uid(),
    };
  });
}
const describe18 = (r) =>
  edStamp(r.start) +
  "  ·  " +
  (r.actor === "skin" ? "Я" : vanilla[r.actor]?.name || "") +
  "  ·  " +
  verbs17[r.action] +
  (r.item ? " · " + (vanilla[r.item]?.name || "") : "") +
  (["bar", "take", "burst"].includes(r.action) ? "  #" + r.slot : "") +
  "  ·  " +
  { left: "слева", center: "центр", right: "справа" }[r.side] +
  "  ·  " +
  r.duration +
  " с " +
  r.caption;
function revise18(id) {
  const all = edLayers().filter((l) => l.plan18 && edMatches(l));
  const root =
    all.find((f) => f.stage18 === (id || edLayer()?.stage18)) || all.at(-1);
  if (!root) return toast("Сначала вставь сцену из режиссёра");
  const original = root.plan18,
    old = edLayers().filter((l) => l.stage18 === root.stage18);
  const base = Math.min(...old.map((l) => l.at)),
    before = structuredClone(old);
  before.forEach((l) => (l.at = edRound(l.at - base)));
  const duration = Math.max(...before.map((l) => l.at + l.duration));
  const history = original.history || [],
    project = current();
  const draft = (project.fixDraft18 ??= {});
  modal(
    "Второй дубль",
    '<section id="rev18" class="stack"><select id="target18">' +
      values17(
        all.map((f) => [
          f.stage18,
          edStamp(f.at) + "  ·  " + f.plan18.request.slice(0, 88),
        ]),
        root.stage18,
      ) +
      '</select><details open><summary>Исходное описание</summary><p class="quote18">' +
      esc(original.request) +
      "</p></details>" +
      (history.length
        ? "<details><summary>История правок · " +
          history.length +
          "</summary>" +
          history
            .map(
              (v, i) =>
                '<div class="between"><p>' +
                esc(v.message) +
                '</p><button class="mini" data-old="' +
                i +
                '">Вернуть до правки</button></div>',
            )
            .join("") +
          "</details>"
        : "") +
      '<textarea id="fix18" maxlength="1600" rows="2" placeholder="Например, пусть зомби споткнётся на выходе. До кражи всё оставь.">' +
      esc(draft[root.stage18] || "") +
      '</textarea><div class="tools"><label>Сохранить до, с <input type="number" step=".1" value="0" min="0" max="' +
      duration +
      '" id="until18"></label><label><input type="checkbox" checked id="pos18"> Позиции</label><label><input type="checkbox" checked id="face18"> Мимика</label><label><input type="checkbox" id="items18"> Предметы</label><label><input type="checkbox" id="time18"> Время</label></div>' +
      '<div class="tools"><button id="ask18" class="primary">Исправить через Codex</button><button id="add18">Добавить локально</button><button id="repeat18">Повторить сцену</button></div><small>Codex получит описание, текущий план и текст правки по нажатию. Локально можно дописать действия в конец. Заблокированные слои сохраняются.</small><div id="report18" role="status"></div><div id="compare18"></div></section>',
  );
  const fix = $("#fix18"),
    report = $("#report18"),
    view = $("#compare18"),
    ask = $("#ask18");
  let ticket = 0;
  const reset = () => {
    ticket++;
    view.replaceChildren();
    report.textContent = "";
  };
  $("#target18").onchange = (e) => revise18(e.target.value);
  for (const el of $$("#rev18 input")) el.oninput = reset;
  fix.oninput = () => {
    draft[root.stage18] = fix.value;
    save();
    reset();
  };
  $("#repeat18").onclick = () => insert17(studioCopy(before));
  function propose(rows, message, restoring = false, notes = "") {
    reset();
    const limit = +$("#until18").value;
    const changes = [],
      unused = new Set(original.rows);
    const same = (a, b) =>
      JSON.stringify(clean18(a)) === JSON.stringify(clean18(b));
    for (const r of rows) {
      const a =
        [...unused].find((b) => same(r, b)) ||
        [...unused].find(
          (b) =>
            b.action === r.action && b.actor === r.actor && b.start === r.start,
        ) ||
        [...unused].find((b) => b.actor === r.actor && b.start === r.start) ||
        [...unused].find((b) => b.action === r.action && b.actor === r.actor);
      if (!a) continue;
      unused.delete(a);
      r.key18 = a.key18;
      if (!restoring) {
        if (
          a.start < limit ||
          old.some((l) => l.locked && l.shot18 === a.key18)
        )
          Object.assign(r, a);
        if ($("#pos18").checked) r.side = a.side;
        if ($("#time18").checked) {
          r.start = a.start;
          r.duration = a.duration;
        }
        if ($("#items18").checked) {
          r.item = a.item;
          r.slot = a.slot;
        }
      }
    }
    if (!restoring) {
      rows = rows.filter(
        (r) =>
          r.start >= limit ||
          original.rows.some((a) => a.key18 === r.key18 && a.start < limit),
      );
      for (const a of unused)
        if (
          a.start < limit ||
          old.some((f) => f.locked && f.shot18 === a.key18)
        )
          rows.push(structuredClone(a));
    }
    rows.sort((a, b) => a.start - b.start);
    if (!rows.length) throw Error("План пуст");
    for (const a of original.rows) {
      const b = rows.find((r) => r.key18 === a.key18);
      if (!b || !same(a, b)) changes.push("− " + describe18(a));
    }
    for (const b of rows) {
      const a = original.rows.find((r) => r.key18 === b.key18);
      if (!a || !same(a, b)) changes.push("+ " + describe18(b));
    }
    if (!changes.length) {
      report.textContent =
        "План совпадает с текущим. Проверь ограничения или уточни правку.";
      return;
    }
    const after = compile17(rows, original.request, true);
    const preset = before.find((f) => f.fight18);
    if (preset)
      for (const l of after.filter((f) => f.fight18))
        for (const k of ["focus19", "arena19", "sound19"]) l[k] = !!preset[k];
    if (!after.length)
      throw Error("Зачёркивание требует слоя со списком целей");
    const next = after[0].plan18;
    next.history = [...history, { message, rows: original.rows }].slice(-30);
    for (const l of after) {
      const oldLayer = before.find((f) =>
        l.shot18
          ? f.shot18 === l.shot18
          : f.design.hud?.kind === "bar" && l.design.hud?.kind === "bar",
      );
      if (!oldLayer) continue;
      const a = oldLayer.design,
        b = l.design;
      const prev = original.rows.find((x) => x.key18 === l.shot18),
        now = rows.find((x) => x.key18 === l.shot18);
      if (
        oldLayer.locked ||
        (prev &&
          now &&
          !b.overlay18 &&
          !l.fight18 &&
          same(prev, now) &&
          oldLayer.path18?.role === l.path18?.role &&
          oldLayer.path18?.key === l.path18?.key &&
          !restoring)
      ) {
        const copy = structuredClone(oldLayer);
        delete copy.plan18;
        Object.assign(l, copy);
      } else {
        l.id = oldLayer.id;
        if (!restoring && $("#pos18").checked && prev?.action === now?.action) {
          for (const k of ["ox", "oy", "size", "roll", "yaw", "tilt"])
            b[k] = a[k];
          l.motion16 = structuredClone(oldLayer.motion16);
        }
        if (
          !restoring &&
          $("#face18").checked &&
          a.actor &&
          b.actor &&
          a.obj === b.obj &&
          prev?.action === now?.action
        ) {
          b.actor = structuredClone(a.actor);
        }
        if (!restoring && b.hud?.kind === "bar") {
          const slots = structuredClone(a.hud.slots),
            events = structuredClone(a.hud.events);
          const affected = new Set();
          for (const r of [...original.rows, ...rows]) {
            if (!["bar", "burst", "take"].includes(r.action)) continue;
            if (
              !original.rows.some((v) => same(v, r)) ||
              !rows.some((v) => same(v, r))
            )
              affected.add(r.slot - 1);
          }
          for (const i of affected) slots[i] = b.hud.slots[i];
          b.hud = {
            ...a.hud,
            slots,
            events: [
              ...events.filter((v) => !affected.has(v.index)),
              ...b.hud.events.filter((v) => affected.has(v.index)),
            ],
          };
        }
      }
    }
    after.forEach((l) => {
      l.stage18 = root.stage18;
      delete l.plan18;
    });
    after[0].plan18 = next;
    report.textContent = notes;
    view.innerHTML =
      '<div class="pair18"><div><small>Было</small><canvas width="640" height="360"></canvas></div><div><small>Станет</small><canvas width="640" height="360"></canvas></div></div><div class="row"><button id="go18" class="mini">Проиграть</button><input id="seekDiff18" class="grow" type="range" min="0" step=".01"><output id="dt18"></output></div><div class="diff18">' +
      changes
        .map(
          (d) =>
            '<div class="' +
            (d.startsWith("+") ? "plus18" : "minus18") +
            '">' +
            esc(d) +
            "</div>",
        )
        .join("") +
      '</div><div class="tools"><button id="apply18" class="primary" disabled>Применить правку</button><button id="cancel18">Оставить как было</button></div>';
    $("#cancel18").onclick = reset;
    const apply = $("#apply18"),
      canvases = $$("#compare18 canvas"),
      slider = $("#seekDiff18"),
      timer = $("#dt18"),
      go = $("#go18");
    const length = Math.max(duration, ...after.map((l) => l.at + l.duration));
    slider.max = length;
    slider.value = Math.min(
      length,
      Math.max(
        0,
        rows.find((r) => !original.rows.some((a) => same(a, r)))?.start || 0,
      ) + 0.38,
    );
    const paint = () => {
      timer.textContent = edStamp(+slider.value);
      canvases.forEach((c, i) => {
        c.getContext("2d").clearRect(0, 0, c.width, c.height);
        paintFX(c, i ? after : before, +slider.value);
      });
    };
    let running = false,
      last = 0;
    function step(t) {
      if (!running || !slider.isConnected) return;
      if (last) slider.value = (+slider.value + (t - last) / 1000) % length;
      last = t;
      paint();
      requestAnimationFrame(step);
    }
    go.onclick = () => {
      running = !running;
      go.textContent = running ? "Пауза" : "Проиграть";
      last = 0;
      if (running) requestAnimationFrame(step);
    };
    slider.oninput = paint;
    Promise.all([...before, ...after].map((l) => ensureScene(l.design)))
      .then(() => {
        if (slider.isConnected) {
          paint();
          apply.disabled = false;
          view.scrollIntoView({ block: "nearest" });
        }
      })
      .catch((e) => (report.textContent = e.message));
    apply.onclick = () => {
      if (project !== current() || !edLayers().includes(root)) return;
      edCheckpoint();
      const list = edLayers(),
        idx = list.indexOf(old[0]);
      for (const f of old) list.splice(list.indexOf(f), 1);
      saveStage18(after);
      for (const f of after) f.at = edRound(base + f.at);
      list.splice(idx, 0, ...after);
      delete draft[root.stage18];
      edSelected = idx;
      playHead = base + +slider.value;
      save(true);
      closePop();
      nav("room");
    };
  }
  for (const b of $$("#rev18 [data-old]"))
    b.onclick = () =>
      propose(
        structuredClone(history[+b.dataset.old].rows),
        "Возврат к версии " + (+b.dataset.old + 1),
        true,
      );
  $("#add18").onclick = () => {
    try {
      const p = parse17(fix.value);
      if (!p.shots.length) throw Error("Опиши действие, например «я прыгаю»");
      const extra = normalize18(p);
      extra.forEach((r) => (r.start = edRound(r.start + duration)));
      propose(
        [...structuredClone(original.rows), ...extra],
        fix.value,
        false,
        p.notes,
      );
    } catch (e) {
      report.textContent = e.message;
    }
  };
  ask.onclick = async () => {
    if (!fix.value.trim()) return fix.focus();
    reset();
    let revision = ticket;
    ask.disabled = true;
    report.textContent = "Codex готовит новый дубль…";
    const text = JSON.stringify({
      revision: fix.value,
      keepBefore: +$("#until18").value,
      original: original.request,
      shots: original.rows.map(clean18),
    });
    try {
      const res = await fetch("director17", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Forge-Director": "plan",
        },
        body: JSON.stringify({ text }),
      });
      if (!res.ok)
        throw Error(
          "Codex не вернул план. Проверь вход и лимиты. Исходная сцена сохранена.",
        );
      const data = await res.json();
      if (revision === ticket && fix.isConnected)
        propose(normalize18(data), fix.value, false, data.notes);
    } catch (e) {
      if (revision === ticket) report.textContent = e.message;
    } finally {
      ask.disabled = false;
    }
  };
}

const fight18 =
  "duel combo parry dodge finish rush counter uppercut retreat taunt".split(
    " ",
  );
const graphics18 =
  "progress goals check fail health xp score grid flash label hearts".split(
    " ",
  );
const moves18 =
  "stagger fall rise hold exit look nod point cry celebrate sit lie fly aim".split(
    " ",
  );
function examples18(input) {
  const bar = document.createElement("div");
  bar.className = "tools ex18";
  const examples = [
    [
      "Кража",
      "Зомби подбегает справа, наклоняется, забирает алмазную кирку из второго слота и убегает вправо. Я в шоке слева.",
    ],
    [
      "Дуэль",
      "Драка с зомби. Я с алмазным мечом, зомби с железным. Сближение, блок, уворот, серия ударов и отбрасывание.",
    ],
    [
      "Испытание",
      "Список целей: Найти кирку | Победить зомби | Уцелеть. Зачеркни цели по очереди и заполни полосу прогресса.",
    ],
    [
      "Бой с целями",
      "Драка с зомби. Список целей: Блок | Уворот | Победа. Зачеркни цели по ходу боя и заполни полосу прогресса.",
    ],
  ];
  for (const [name, text] of examples) {
    const b = document.createElement("button");
    b.className = "mini";
    b.textContent = name;
    b.onclick = () => {
      input.value = text;
      input.dispatchEvent(new Event("input"));
      $("#nlocal").click();
    };
    bar.append(b);
  }
  if (edLayers().some((l) => l.plan18 && edMatches(l))) {
    const edit = document.createElement("button");
    edit.className = "mini on";
    edit.textContent = "Правки готовой сцены";
    edit.onclick = () => revise18();
    bar.append(edit);
  }
  input.before(bar);
}
function local18(text) {
  const raw = text.toLowerCase(),
    fight = /драк|дуэл|сражен|бой с/.test(raw);
  const goals = /список цел|таблиц[ау] цел|цели:/.test(raw),
    progress = /полос[уаы]|прогресс/.test(raw);
  if (!fight && !goals && !progress) return null;
  const shots = [],
    add = (
      action,
      start,
      duration,
      caption = "",
      slot = 1,
      actor = "skin",
      item = "",
    ) =>
      shots.push({
        action,
        start,
        duration,
        caption,
        slot,
        actor,
        item,
        side: actor === "skin" ? "left" : "right",
      });
  const enemy = /скелет/.test(raw) ? "van_mob_skeleton" : "van_mob_zombie";
  if (fight)
    ["rush", "parry", "dodge", "combo", "finish"].forEach((action, i) =>
      add(
        action,
        i * 1.35,
        1.35,
        "",
        1,
        [1, 2].includes(i) ? enemy : "skin",
        [1, 2].includes(i) ? "van_iron_sword" : "van_diamond_sword",
      ),
    );
  const end = fight ? 7.4 : 6;
  if (goals) {
    const caption = (
      text.match(/:\s*([^.\n]+)/)?.[1] || "Старт|Битва|Победа"
    ).replaceAll(",", "|");
    add("goals", 0, end, caption);
    const n = Math.min(8, caption.split("|").length);
    if (/зачерк|вычерк|выполн/.test(raw))
      for (let i = 0; i < n; i++)
        add(
          "check",
          fight && n === 3 ? [2.1, 3.35, 6.1][i] : (end * (i + 0.58)) / n,
          0.45,
          "",
          i + 1,
        );
  }
  if (progress) add("progress", 0, end, "Прогресс|0|100|100");
  return {
    shots,
    notes:
      "Локальный шаблон. Для точных реплик и времени используй Codex или поправь строки.",
  };
}
function specialLayer18(layers, r, rows, end) {
  const { action: k, start, duration, caption } = r;
  if (!graphics18.includes(k)) return false;
  if (k === "check" || k === "fail") return true;
  const [label, from, to, total] = caption.split("|");
  const number = (x, d) =>
    x?.trim() && Number.isFinite(+x) ? clamp(Math.round(+x), 0, 999999) : d;
  const top = Math.max(1, number(total, k === "hearts" ? 10 : 100)),
    a = number(from, k === "hearts" ? top : 0),
    b = number(to, top);
  let m;
  if (k === "grid") m = makeHUD("grid");
  else if (k === "progress" || k === "score") {
    m = goalRecipe();
    m.title = "";
    m.hold = 0;
    m.exit = 0;
    m.accent = "#54eac4";
    Object.assign(m.track, {
      layout: k === "progress" ? "both" : "count",
      route: [
        [12, 92],
        [76, 92],
      ],
      look: "glass",
      labels: false,
      thickness: 2,
      size: 7,
      nodes: [{ text: "", pos: 0, at: 0, media: "", sound: "" }],
    });
    Object.assign(m.track.digits, {
      from: a,
      now: b,
      total: top,
      x: 87,
      y: 91,
      size: 5,
      label: label.slice(0, 30),
      mode: "tween",
      font: "bold",
      ink: "#64ffd4",
      finish: 98,
    });
  } else {
    const events = rows
      .filter(
        (v) =>
          ["check", "fail"].includes(v.action) &&
          v.start >= start &&
          !rows.some(
            (z) =>
              z.action === "goals" && z.start > start && z.start <= v.start,
          ),
      )
      .map((v) => ({
        at: v.start - start,
        slot: v.slot,
        fail: v.action === "fail",
        duration: v.duration,
      }));
    const data = {
      stacked:
        k === "xp" &&
        rows.some(
          (z) =>
            ["health", "hearts"].includes(z.action) &&
            z.start < start + duration &&
            z.start + z.duration > start,
        ),
      action: k,
      label: label || verbs17[k],
      a,
      b,
      top,
      labels: caption
        .split("|")
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 9),
      events,
      side: r.side,
    };
    m = design17({ overlay18: data }, duration);
  }
  m.duration =
    k === "goals"
      ? Math.max(duration, ...m.overlay18.events.map((v) => v.at + 0.6))
      : duration;
  const f = studioLayer(m, start);
  f.shot18 = r.key18;
  layers.push(f);
  return true;
}
function drawOverlay18(g, w, h, o, t, duration) {
  const u = ease18(t / Math.max(0.15, duration * 0.93)),
    val = o.a + (o.b - o.a) * u;
  g.save();
  g.scale(w / 1000, h / 562);
  const box = (x, y, b, d, c, r = 9) => {
    g.fillStyle = c;
    g.beginPath();
    g.roundRect(x, y, b, d, r);
    g.fill();
  };
  const text = (s, x, y, sz, c, max = 300) => {
    g.font = "bold " + sz + "px Man";
    g.textBaseline = "middle";
    g.fillStyle = c;
    g.fillText(s, x, y, max);
  };
  const enter = ease18(t / 0.25);
  if (o.action === "flash") {
    g.globalAlpha *= Math.sin((Math.PI * t) / duration) * 0.78;
    box(0, 0, 1000, 562, "white", 0);
  } else {
    g.globalAlpha *= enter;
    g.translate((1 - enter) * -30, 0);
    if (o.action === "goals") {
      const labels = o.labels.length ? o.labels : ["Цель"],
        done = labels.filter((_, i) =>
          o.events.some((e) => e.slot === i + 1 && t >= e.at && !e.fail),
        ).length;

      g.translate(o.side === "right" ? 757 : 17, 14);
      g.scale(0.79, 0.79);
      box(0, 0, 280, 56 + labels.length * 35, "#101426ea", 14);
      text("ЦЕЛИ", 18, 24, 16, "#a4b4d7");
      text(done + " / " + labels.length, 216, 24, 16, "#62efcc", 53);
      labels.forEach((s, i) => {
        const e = o.events.filter((v) => v.slot === i + 1 && v.at <= t).at(-1),
          q = e ? ease18((t - e.at) / Math.min(0.6, e.duration)) : 0,
          y = 62 + i * 35,
          c = e?.fail ? "#ff7587" : "#62efcc";
        box(17, y - 10, 20, 20, q ? c : "#38415a", 5);
        if (q) text(e.fail ? "×" : "✓", 20, y, 15, "#101426");
        text(s, 48, y, 17, q ? "#a1aabc" : "#ffffff", 215);
        if (q)
          box(46, y - 1, (Math.min(215, g.measureText(s).width) + 4) * q, 3, c);
      });
    } else if (o.action === "label") {
      const x = o.side === "left" ? 25 : o.side === "right" ? 645 : 335;
      box(x, 34, 330, 56, "#171829ee");
      text(o.label, x + 16, 62, 21, "white");
    } else {
      g.translate(o.side === "left" ? 28 : 647, o.stacked ? 86 : 10);
      box(0, 0, 326, 68, "#101426ed");
      text(o.label, 14, 20, 16, "white", 193);
      text(Math.round(val) + " / " + o.top, 224, 20, 15, "white", 92);
      if (o.action === "hearts") {
        for (let i = 0; i < 10; i++)
          text(
            "♥",
            15 + i * 30,
            47,
            24,
            i < Math.round((val / o.top) * 10) ? "#ff506f" : "#42495e",
          );
      } else {
        box(14, 39, 298, 14, "#38415a");
        box(
          14,
          39,
          298 * clamp(val / o.top, 0, 1),
          14,
          o.action === "xp" ? "#aafa63" : "#ff5e7d",
        );
      }
    }
  }
  g.restore();
}
function finishStage18(layers, rows, end, scene) {
  const root = layers[0],
    head = root.plan18;
  const fighters = rows.filter((r) => fight18.includes(r.action));
  if (fighters.length) {
    const crew = [...new Set(fighters.map((r) => r.actor))];
    if (crew.length === 1)
      crew.push(crew[0] === "skin" ? "van_mob_zombie" : "skin");
    if (fighters[0].side === "right") crew.reverse();
    for (const actor of crew) {
      if (actor !== "skin" && !vanilla[actor]) continue;
      const left = crew.indexOf(actor) === 0;
      let prevHand = "";
      for (const r of fighters) {
        let f = layers.find(
          (l) => l.shot18 === r.key18 && l.design.obj === actor,
        );
        if (!f) {
          const m = humanoid(actor) ? castDesign() : design17({}, r.duration);
          Object.assign(m, {
            obj: actor,
            duration: r.duration,
            ox: left ? 26 : 74,
            oy: 53,
            size: 72,
          });
          if (m.actor) Object.assign(m.actor, { posture: 0, set: 0 });
          f = studioLayer(m, r.start);
          f.stage18 = scene;
          layers.push(f);
        }
        const weapon =
          fighters.find((b) => b.actor === actor && b.item)?.item || "";
        if (f.design.actor) {
          f.design.hand = f.design.hand || prevHand || weapon;
          prevHand = f.design.hand;
        }
        f.fight18 = {
          key: r.key18,
          role: r.action,
          left,
          attacker: actor === r.actor,
        };
      }
    }
  }
  for (const f of layers) {
    const row = rows.find((r) => r.key18 === f.shot18);
    if (row && moves18.includes(row.action)) f.move18 = row.action;
  }
  // Fill only empty intervals for a character. A scripted exit cancels its hold.
  const actors = new Set(
    layers.filter((l) => l.design.actor).map((l) => l.design.obj),
  );
  for (const actor of actors) {
    const seq = layers
      .filter((l) => l.design.obj === actor)
      .sort((a, b) => a.at - b.at);
    let cursor = 0,
      last = null;
    for (const f of [...seq, { at: end }]) {
      if (f.at - cursor > 0.015 && last?.move18 !== "exit") {
        const anchor = last || f;
        const m = structuredClone(anchor.design);
        m.duration = edRound(f.at - cursor);
        m.performance = 1;
        if (!last) {
          m.hand = "";
          if (anchor.path18?.role === "in")
            m.ox = anchor.path18.sign === 1 ? 86.5 : 13.5;
        }
        if (anchor.path18?.role === "out")
          m.ox = anchor.path18.sign === 1 ? 86 : 14;
        const quiet = studioLayer(m, edRound(cursor));
        quiet.stage18 = scene;
        quiet.move18 = last?.move18 === "fall" ? "lie" : "hold";
        if (anchor.fight18)
          quiet.fight18 = {
            ...anchor.fight18,
            role: "hold",
            down: last?.fight18?.role === "finish" && !last.fight18.attacker,
          };
        layers.push(quiet);
      }
      if (f.duration) {
        cursor = Math.max(cursor, f.at + f.duration);
        last = f;
      }
    }
  }
  layers.sort((a, b) => order(a) - order(b));
  function order(l) {
    return l.design.hud?.kind === "grid"
      ? -2
      : l.design.hud?.kind === "bar"
        ? -1
        : l.design.actor
          ? 0
          : 1;
  }
  delete root.plan18;
  layers[0].plan18 = head;
}

function fightFrame18(g, w, h, f, t, list) {
  const a = t - f.at,
    u = a / f.duration,
    m = f.design,
    b = f.fight18;
  const mood = { cry: 6, celebrate: 7, point: 3 }[f.move18];
  let x = (m.ox / 100) * w,
    y = h * 0.49,
    pose = 0,
    roll = 0,
    yaw = (x < w / 2 ? 1 : -1) * 0.52,
    side = (Math.min(h, w / 1.26) * m.size) / 100;
  const actor = m.actor;
  let face = actor
    ? {
        ...castFrame(m, a),
        mood: mood ?? 0,
        posture: { lie: 7, sit: 1, fly: 5 }[f.move18] || 0,
        force: 0.25,
        manual: 0,
      }
    : null;
  const held = m.hand ? gripControl(m, u) : null;
  let state = null,
    flash = 0,
    hitX = 0;
  layerBegin(g, f, a, w, h);
  if (b) {
    const sign = b.left ? 1 : -1,
      att = b.attacker,
      k = b.role;
    const beats = k === "combo" ? 3 : 1,
      v = (u * beats) % 1;
    const wind = ease18(v / 0.32) * (1 - ease18((v - 0.32) / 0.16)),
      hit = ease18((v - 0.28) / 0.18) * (1 - ease18((v - 0.53) / 0.36)),
      react = ease18((v - 0.44) / 0.13) * (1 - ease18((v - 0.6) / 0.33));
    const impact = Math.sin(Math.PI * ease18((v - 0.39) / 0.27));
    if (f.focus19 && k !== "hold") {
      const punch = k === "finish" ? 1.5 : k === "combo" ? 0.6 : 1;
      const zoom =
        1 + punch * 0.095 * ease18(u / 0.42) * (1 - ease18((u - 0.59) / 0.41));
      const kick = ["dodge", "retreat", "taunt"].includes(k)
        ? 0
        : impact * punch;
      g.translate(
        w * 0.5 + w * 0.006 * kick * Math.sin(91 * v),
        h * 0.55 + h * 0.007 * kick * Math.cos(62 * v),
      );
      g.scale(zoom, zoom);
      g.translate(-w * 0.5, -h * 0.55);
    }
    const dodge = k === "dodge",
      block = k === "parry",
      idle = k === "hold";
    const knock =
      !att && k === "finish" ? ease18((u - 0.42) / 0.55) : b.down ? 1 : 0;
    const move =
      k === "retreat"
        ? -0.09 * Math.sin(u * Math.PI)
        : idle
          ? 0
          : att
            ? (k === "rush" ? 0.14 : k === "taunt" ? 0 : 0.115) * hit -
              0.032 * wind
            : -(dodge ? 0.115 * hit : block ? 0.024 * react : 0.046 * react);
    x = w * (0.5 - sign * (0.166 - move + knock * 0.145));
    y =
      h *
      (0.535 +
        knock * 0.155 -
        (k === "uppercut" && !att
          ? 0.068 * react
          : 0.013 * Math.sin(u * 6) ** 2));
    yaw = sign * 1.04;
    roll =
      sign *
      (knock * 1.53 +
        (att
          ? 0.12 * wind - 0.15 * hit
          : (k === "uppercut" ? 0.41 : 0.17) * react));
    state = {
      strike18: true,
      att,
      block,
      dodge,
      hit: idle ? 0 : hit,
      wind: idle ? 0 : wind,
      react: idle ? 0 : react,
      knock,
      impact,
      taunt: k === "taunt",
      upper: k === "uppercut",
      counter: k === "counter",
      sign,
    };
    if (held) held.size = 72;
    if (face) {
      face.mood = att ? 1 : react > 0.55 ? 2 : 0;
      face.expression = expression17();
      face.face = m.obj === "skin";
    }
    if (!att && !idle && !dodge && !["taunt", "retreat", "rush"].includes(k)) {
      flash = impact;
      hitX = x + sign * side * 0.17;
    }
  } else {
    const k = f.move18,
      e = ease18(u);
    if (k === "exit") {
      x += Math.sign(x - w / 2 || 1) * w * e;
      pose = 7;
      yaw = Math.sign(x - w / 2 || 1) * 1.1;
    }
    if (k === "aim") pose = 19;
    if (k === "stagger") roll = 0.35 * Math.sin(9 * u) * (1 - u);
    if (k === "look") yaw += Math.sin(u * 6.28);
    if (k === "fall" || k === "rise" || k === "lie") {
      const p = k === "rise" ? 1 - e : k === "fall" ? e : 1;
      roll = p * 1.54;
      y += p * h * 0.19;
    }
    if (face) {
      if (k === "lie") face.posture = 0;
      if (k === "cry") {
        face.face = true;
        face.expression = expression17();
      }
    }
  }
  if (b && f.arena19) {
    g.save();
    g.fillStyle = "#06091e80";
    g.beginPath();
    g.ellipse(x, h * 0.807, side * 0.26, h * 0.029, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  const image = ForgeObjects.render(
    villagerKey(m),
    t,
    yaw,
    f.move18 === "nod" ? 0.26 * Math.sin(12 * u) : 0,
    roll,
    pose,
    640,
    held,
    b || pose ? null : face,
    false,
    face,
    state,
  );
  if (!image) return false;
  g.drawImage(image, x - side / 2, y - side / 2, side, side);
  if (flash > 0) {
    if (f.focus19 && !["parry", "rush"].includes(b.role)) {
      g.save();
      g.globalAlpha *= flash * 0.19;
      g.globalCompositeOperation = "screen";
      g.drawImage(image, x - side / 2, y - side / 2, side, side);
      g.restore();
    }
    g.save();
    g.translate(hitX, y - 0.12 * side);
    g.globalAlpha *= flash;
    for (let i = 0; i < 11; i++) {
      g.rotate((Math.PI * 2) / 11);
      g.fillStyle =
        b.role === "parry" ? "#93ebff" : i % 2 ? "#fff1c4" : "#ff9840";
      g.fillRect(
        side * (0.03 + 0.09 * flash),
        -side * 0.007,
        side * (0.04 + 0.06 * (i % 3)),
        side * 0.014,
      );
    }
    g.restore();
  }
  return true;
}

let pendingSeek18 = null;
function openTime18(id, t) {
  if (rec || cutting) return toast("Закончи запись или экспорт");
  if (!projects().some((p) => p.id === id))
    return toast("Выпуск больше не доступен");
  pendingSeek18 = { id, t };
  switchTo(id, "room");
  if (t > Math.max(1, ...edLayers().map((f) => f.at + f.duration)) && !mediaURL)
    toast("Для этого таймкода открой исходное видео");
}
const episode18 = (id) => projects().find((p) => p.id === id);
const kinds18 = [
  "Событие",
  "Персонаж",
  "Правило",
  "Обещание",
  "Локация",
  "Предмет",
];
const series18 = () => (db.series18 ??= []);
const selected18 = () =>
  series18().find((s) => s.id === db.seriesPick18) || series18()[0];
function seriesPage18() {
  const s = selected18();
  return (
    '<div class="hero18"><div><div class="label">Мир и хронология</div><h2>' +
    (s ? esc(s.name) : "Собери историю сериала") +
    "</h2><p>" +
    (s
      ? "Выпуски · " + s.episodes.length + "　 Записи · " + s.cards.length
      : "Свяжи выпуски, отмечай события и возвращайся к важным кадрам.") +
    '</p></div><div class="tools">' +
    (s
      ? '<select id="serial18">' +
        values17(
          series18().map((v) => [v.id, v.name]),
          s.id,
        ) +
        '</select><button id="manage18">Выпуски</button>'
      : "") +
    '<button id="create18" class="primary">+ Сериал</button></div></div>' +
    (!s
      ? '<div class="box stack"><h2>Начни с текущего ролика</h2><p>' +
        esc(current().title) +
        "</p><small>Порядок выпусков можно поменять позже. Карточка хранит кадр, время и изменения с выбранного выпуска.</small></div>"
      : '<div class="series18"><aside class="box stack"><h3>Выпуски</h3><button data-ep="" class="on">Все выпуски</button>' +
        s.episodes
          .map(
            (id, i) =>
              '<button data-ep="' +
              esc(id) +
              '"><span>' +
              pad(i + 1) +
              "</span>" +
              esc(episode18(id)?.title || "Удалён") +
              "</button>",
          )
          .join("") +
        '<h3>По категориям</h3><select id="kind18">' +
        values17([["", "Все категории"], ...kinds18.map((k) => [k, k])], "") +
        '</select></aside><div class="stack"><div class="tools"><input type="search" class="grow" id="search18" placeholder="Поиск по истории, героям и правилам"><button id="newFact18" class="primary">+ Карточка</button></div><div id="facts18" class="stack"></div></div></div>')
  );
}
function bindSeries18() {
  const s = selected18();
  let ep = "";
  function manage(editing) {
    const a = editing
      ? s
      : { name: "", episodes: [current().id], cards: [], id: uid() };
    const order = [
      ...new Set([...a.episodes, ...projects().map((p) => p.id)]),
    ].filter(episode18);
    modal(
      "Состав сериала",
      '<section class="stack"><label>Название<input id="sname18" maxlength="75" value="' +
        esc(a.name) +
        '" placeholder="Хардкор без страха"></label><small>Выбери ролики и расставь по порядку</small><div class="stack" id="eps18">' +
        order
          .map(
            (id) =>
              '<div class="between"><label><input type="checkbox" value="' +
              esc(id) +
              '" ' +
              (a.episodes.includes(id) ? "checked" : "") +
              "> " +
              esc(episode18(id).title) +
              '</label><button class="mini" title="Переместить вверх">↑</button></div>',
          )
          .join("") +
        '</div><button id="saveSerial18" class="primary">Сохранить</button>' +
        (editing
          ? '<button id="deleteSerial18">Удалить только сериал</button>'
          : "") +
        "</section>",
    );
    for (const b of $$("#eps18 button"))
      b.onclick = () => {
        let el = b.parentElement;
        el.previousElementSibling?.before(el);
      };
    if (editing)
      $("#deleteSerial18").onclick = () => {
        if (confirm("Удалить сериал и его карточки? Сами ролики останутся.")) {
          series18().splice(series18().indexOf(a), 1);
          save();
          closePop();
          render();
        }
      };
    $("#saveSerial18").onclick = () => {
      const episodes = $$("#eps18 input:checked").map((c) => c.value),
        name = $("#sname18").value.trim();
      if (!episodes.length || !name)
        return toast("Дай название и выбери выпуск");
      if (a.cards.some((c) => !episodes.includes(c.id)))
        return toast("Сначала перенеси карточки исключаемого выпуска");
      Object.assign(a, { name, episodes });
      if (!editing) series18().push(a);
      db.seriesPick18 = a.id;
      save(true);
      closePop();
      render();
    };
  }
  $("#create18").onclick = () => manage(false);
  if (!s) return;
  $("#serial18").onchange = (e) => {
    db.seriesPick18 = e.target.value;
    save();
    render();
  };
  $("#manage18").onclick = () => manage(true);
  function draw() {
    const query = $("#search18").value.trim().toLowerCase(),
      kind = $("#kind18").value;
    const sorted = s.cards
      .filter(
        (c) =>
          (!kind || kind === c.kind) &&
          (!ep || ep === c.id) &&
          [c.name, c.note, c.kind].join(" ").toLowerCase().includes(query),
      )
      .sort(
        (a, b) =>
          s.episodes.indexOf(a.id) - s.episodes.indexOf(b.id) ||
          a.time - b.time,
      );
    html(
      "#facts18",
      sorted
        .map(
          (c) =>
            '<div class="box fact18">' +
            (c.photo?.startsWith("data:image/")
              ? '<img src="' + esc(c.photo) + '">'
              : '<div class="symbol18">' +
                I(
                  ["clock", "people", "flag", "check", "box", "spark"][
                    kinds18.indexOf(c.kind)
                  ],
                ) +
                "</div>") +
            '<div class="stack"><small>' +
            esc(c.kind) +
            " · Выпуск " +
            (1 + s.episodes.indexOf(c.id)) +
            " · " +
            esc(episode18(c.id)?.title || "Недоступен") +
            "</small><h3>" +
            esc(c.name) +
            "</h3><p>" +
            esc(c.note) +
            '</p><div class="tools"><button class="mini on" data-open="' +
            esc(c.key) +
            '">▶ ' +
            edStamp(c.time) +
            '</button><button class="mini" data-change="' +
            esc(c.key) +
            '">Изменить</button>' +
            (c.kind === "Обещание"
              ? '<button data-promise="' +
                esc(c.key) +
                '" class="mini">' +
                (c.done ? "✓ Выполнено" : "Закрыть обещание") +
                "</button>"
              : "") +
            "</div></div></div>",
        )
        .join("") ||
        '<div class="box"><h3>Пока нет записей</h3><p>Добавь правило, обещание зрителям или первое событие.</p></div>',
    );
    for (const el of $$("#facts18 button"))
      el.onclick = () => {
        const c = s.cards.find(
          (b) =>
            b.key ===
            (el.dataset.change || el.dataset.open || el.dataset.promise),
        );
        if (el.dataset.change) editCard(c);
        else if (el.dataset.open) openTime18(c.id, c.time);
        else {
          c.done = !c.done;
          save();
          draw();
        }
      };
  }
  function editCard(c) {
    const v = c || {
      id:
        ep ||
        (s.episodes.includes(current().id) ? current().id : s.episodes[0]),
      kind: kinds18[0],
      name: "",
      note: "",
      time: 0,
      key: uid(),
    };
    let photo = v.photo || "";
    modal(
      "Запись в истории",
      '<section class="stack"><select id="cid18">' +
        values17(
          s.episodes.map((id) => [id, episode18(id)?.title || "Удалён"]),
          v.id,
        ) +
        '</select><div class="mPair"><select id="ctype18">' +
        values17(
          kinds18.map((k) => [k, k]),
          v.kind,
        ) +
        '</select><label>Таймкод, с<input id="ct18" type="number" step=".01" min="0" value="' +
        v.time +
        '"></label></div><input maxlength="90" id="cname18" placeholder="Что произошло?" value="' +
        esc(v.name) +
        '"><textarea id="cnote18" rows="4" maxlength="3000" placeholder="Что изменилось с этого выпуска?">' +
        esc(v.note) +
        '</textarea><label>Кадр из серии<input id="cimage18" type="file" accept="image/*"></label><div class="tools"><button id="saveCard18" class="primary">Сохранить</button>' +
        (c ? '<button id="delCard18">Удалить запись</button>' : "") +
        "</div></section>",
    );
    $("#cimage18").onchange = async (e) => {
      const btn = $("#saveCard18");
      btn.disabled = true;
      try {
        const img = await createImageBitmap(e.target.files[0]);
        const a = document.createElement("canvas");
        a.width = 480;
        a.height = 270;
        const d = Math.min(480 / img.width, 270 / img.height);
        a.getContext("2d").drawImage(
          img,
          (480 - img.width * d) / 2,
          (270 - img.height * d) / 2,
          img.width * d,
          img.height * d,
        );
        photo = a.toDataURL("image/webp", 0.82);
        img.close();
      } catch {
        toast("Не удалось открыть кадр");
      } finally {
        btn.disabled = false;
      }
    };
    if (c)
      $("#delCard18").onclick = () => {
        if (confirm("Удалить запись?")) {
          s.cards.splice(s.cards.indexOf(c), 1);
          closePop();
          save();
          render();
        }
      };
    $("#saveCard18").onclick = () => {
      const name = $("#cname18").value.trim();
      if (!name) return toast("Заполни название");
      Object.assign(v, {
        name,
        id: $("#cid18").value,
        kind: $("#ctype18").value,
        time: Math.max(0, +$("#ct18").value),
        note: $("#cnote18").value,
        photo,
      });
      if (!c) s.cards.push(v);
      save(true);
      closePop();
      render();
    };
  }
  $("#newFact18").onclick = () => editCard();
  $("#kind18").onchange = $("#search18").oninput = draw;
  for (const el of $$("[data-ep]"))
    el.onclick = () => {
      ep = el.dataset.ep;
      for (const b of $$("[data-ep]")) b.classList.toggle("on", b === el);
      draw();
    };
  draw();
}

function seconds18(v) {
  const parts = String(v).replace(",", ".").trim().split(":");
  if (
    parts.length > 3 ||
    parts.some((s) => !s.trim() || !Number.isFinite(+s) || +s < 0)
  )
    return NaN;
  return parts.reduce((s, n) => 60 * s + Number(n), 0);
}
function csv18(raw, duration) {
  const lines = raw
    .replace(/^\uFEFF/, "")
    .trim()
    .split(/\r?\n/)
    .filter(Boolean);
  if (lines.length > 50001 || lines.length < 2)
    throw Error("Нужны хотя бы две точки, максимум 50 000");
  const sep = ["\t", ";", ","].find((c) => lines[0].includes(c));
  if (!sep)
    throw Error("Раздели столбцы запятой, точкой с запятой или табуляцией");
  const cells = (line) => {
    let q = false,
      a = [""];
    for (const ch of line) {
      if (ch === '"') q = !q;
      else if (ch === sep && !q) a.push("");
      else a[a.length - 1] += ch;
    }
    return a.map((v) => v.trim());
  };
  const head = cells(lines[0]),
    has = !Number.isFinite(seconds18(head[0].replace("%", "")));
  let ti = 0,
    vi = 1;
  if (has) {
    const j = head.findIndex((s) =>
        /time|seconds?|duration|position|врем|секунд|длит|момент|позици/i.test(
          s,
        ),
      ),
      k = head.findIndex((s) =>
        /retention|audience|удерж|зрител|просмотр/i.test(s),
      );
    ti = j >= 0 ? j : 0;
    vi = k >= 0 && k !== ti ? k : ti === 0 ? 1 : 0;
    lines.shift();
  }
  const pct = /%|percent|процент/i.test(head[ti]),
    ratio = /ratio|доля/i.test(head[ti]),
    fraction = /ratio|доля/i.test(head[vi]);
  const pts = new Map();
  for (const [i, l] of lines.entries()) {
    const r = cells(l),
      s = r[ti] || "",
      v = r[vi] || "";
    let t = seconds18(s.replace("%", "")),
      n = Number(v.replace(",", ".").replace("%", ""));
    if (!v || !Number.isFinite(t) || !Number.isFinite(n) || n < 0)
      throw Error(
        "Неверное время или удержание в строке " + (i + 1 + Number(has)),
      );
    if (pct || ratio || s.includes("%"))
      t = (t * duration) / (ratio && !s.includes("%") ? 1 : 100);
    if (fraction && !v.includes("%")) n *= 100;
    if (t > duration + 0.5 || n > 500)
      throw Error("Проверь длительность и значения отчёта. Максимум 500%.");
    pts.set(edRound(t), edRound(n));
  }
  if (pts.size < 2) throw Error("Нужны две разные отметки времени");
  return [...pts].sort((a, b) => a[0] - b[0]);
}
const reports18 = () => (current().retention18 ??= []);
const report18 = () =>
  reports18().find((x) => x.id === current().report18) || reports18()[0];
const marks18 = () =>
  edLayers()
    .filter((l) => edMatches(l) && !l.muted)
    .map((l) => ({ name: fxName(l), start: l.at, end: l.at + l.duration }));
function retentionPage18() {
  const a = report18(),
    list = reports18();
  return (
    projectBar(current()) +
    '<div class="hero18"><div><div class="label">Аналитика монтажа</div><h2>Где зрители уходят</h2><p>Импортируй отчёт по времени или доле длительности. Клик по графику выбирает момент.</p></div><div class="tools">' +
    (a
      ? '<select id="reportPick18">' +
        values17(
          list.map((x) => [x.id, x.name]),
          a.id,
        ) +
        "</select>"
      : "") +
    '<button class="primary" id="importCurve18">+ Импорт CSV</button></div></div>' +
    (!a
      ? '<div class="box stack"><h2>Добавь первый отчёт</h2><p>Для привязки к монтажу укажи длительность опубликованной версии. Сохраним слои и их таймкоды на момент импорта.</p><div class="tools"><button id="sample18">Скачать пример CSV</button></div></div>'
      : '<div class="retGrid18"><div class="box stack"><div class="between"><div><div class="label">Удержание · ' +
        edStamp(a.duration) +
        '</div><h2 id="point18"></h2></div><select id="compareCurve18">' +
        values17(
          [
            ["", "Без сравнения"],
            ...list.filter((v) => v !== a).map((v) => [v.id, v.name]),
          ],
          "",
        ) +
        '</select></div><canvas id="curve18" width="1140" height="452"></canvas><small id="legend18">Сравнение по доле длины видео. Вертикальные линии обозначают начало слоёв.</small><input type="range" min="0" max="' +
        a.duration +
        '" step=".01" id="cur18"><div id="related18"></div><div class="tools"><button class="primary" id="goto18">В монтаж · за 3 с до точки</button><button id="removeReport18">Удалить отчёт</button></div></div><aside class="box stack"><h3>Самые резкие спады</h3><div id="drops18"></div><h3>Заметка к моменту</h3><textarea rows="3" maxlength="800" placeholder="Что попробуешь в следующем выпуске?" id="note18"></textarea><button id="addNote18">Сохранить заметку</button><div id="notes18"></div></aside></div>')
  );
}
const demoCSV18 =
  "Время;Удержание (%)\n0;100\n1;98\n2;95\n3;81\n4;86\n5;79\n6;73";
function bindRetention18() {
  const a = report18(),
    p = current(),
    marks = marks18(),
    filmEnd = Math.max(0, ...marks.map((m) => m.end));
  $("#importCurve18").onclick = () => {
    modal(
      "Удержание · импорт",
      '<section class="stack"><input id="rname18" maxlength="75" placeholder="Название версии" value="' +
        esc(p.title + " · " + (reports18().length + 1)) +
        '"><label>Длительность выпуска, с или чч:мм:сс<input id="rdur18" value="' +
        (filmEnd || "") +
        '"></label><input id="rfile18" type="file" accept=".csv,.tsv,.txt"><textarea id="rtext18" rows="7" placeholder="Время,Удержание (%)&#10;0,100&#10;00:05,83"></textarea><small>Два столбца. Доли от 0 до 1 обозначай в заголовке словом ratio. Поддерживаются проценты выше 100.</small><p id="rerr18"></p><button class="primary" id="rok18">Построить график</button></section>',
    );
    $("#rfile18").onchange = async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      if (f.size > 4000000) return toast("Файл больше 4 МБ");
      $("#rtext18").value = await f.text();
    };
    $("#rok18").onclick = () => {
      try {
        const duration = seconds18($("#rdur18").value);
        if (!(duration > 0 && duration < 86400))
          throw Error("Укажи длительность до суток");
        const points = csv18($("#rtext18").value, duration);
        if (
          filmEnd > duration + 0.5 &&
          !confirm("Монтаж длиннее отчёта. Сохранить привязку к этой версии?")
        )
          return;
        const rec = {
          name: $("#rname18").value || "Отчёт",
          id: uid(),
          duration,
          points,
          marks,
          notes: [],
        };
        reports18().unshift(rec);
        p.report18 = rec.id;
        save(true);
        closePop();
        render();
      } catch (e) {
        fill("#rerr18", e.message);
      }
    };
  };
  if (!a) {
    $("#sample18").onclick = () =>
      download(
        "Пример.csv",
        new Blob(["\ufeff" + demoCSV18], { type: "text/csv" }),
      );
    return;
  }
  $("#reportPick18").onchange = (e) => {
    p.report18 = e.target.value;
    save();
    render();
  };
  $("#removeReport18").onclick = () => {
    if (confirm("Удалить отчёт и заметки к нему?")) {
      reports18().splice(reports18().indexOf(a), 1);
      save();
      render();
    }
  };
  const c = $("#curve18"),
    g = c.getContext("2d"),
    range = $("#cur18"),
    other = $("#compareCurve18");
  const jumps = a.points
    .slice(1)
    .map(([time, v], i) => ({ time, drop: edRound(a.points[i][1] - v) }))
    .filter((d) => d.drop > 0)
    .sort((a, b) => b.drop - a.drop)
    .slice(0, 5);
  html(
    "#drops18",
    jumps
      .map(
        (v) =>
          '<button class="between" data-rtime="' +
          v.time +
          '">' +
          edStamp(v.time) +
          "<b>−" +
          v.drop +
          " п. п.</b></button>",
      )
      .join("") || "Спадов нет",
  );
  const nearest = (b, t) =>
    b.points.reduce((m, v) =>
      Math.abs(v[0] - t) < Math.abs(t - m[0]) ? v : m,
    );
  function draw() {
    const t = +range.value,
      b = reports18().find((v) => v.id === other.value),
      [at, v] = nearest(a, t),
      max =
        Math.ceil(
          Math.max(
            100,
            ...a.points.map((r) => r[1]),
            ...(b?.points || []).map((r) => r[1]),
          ) / 20,
        ) * 20;
    const X = (q) => 86 + 1025 * q,
      Y = (v) => 382 - (342 * v) / max;
    g.clearRect(0, 0, c.width, c.height);
    g.font = "19px Man";
    for (let i = 0; i <= 4; i++) {
      const y = Y((i * max) / 4);
      g.fillStyle = "#a4b2cf";
      g.fillText((i * max) / 4 + "%", 8, y + 6);
      g.fillText(clock((i * a.duration) / 4), X(i / 4) - 28, 425);
      g.fillStyle = "#ffffff16";
      g.fillRect(86, y, 1025, 2);
    }
    for (const m of a.marks)
      if (m.start < a.duration) {
        g.fillStyle = "#fdb36955";
        g.fillRect(X(m.start / a.duration), 35, 2, 350);
      }
    for (const q of [b, a])
      if (q) {
        g.beginPath();
        for (const [time, n] of q.points) g.lineTo(X(time / q.duration), Y(n));
        g.strokeStyle = q === a ? "#64f0d7" : "#bb9afe";
        g.lineWidth = 5;
        g.stroke();
        if (q === a) {
          g.lineTo(X(q.points.at(-1)[0] / q.duration), 382);
          g.lineTo(X(q.points[0][0] / q.duration), 382);
          g.closePath();
          const grad = g.createLinearGradient(0, 35, 0, 390);
          grad.addColorStop(0, "#43efce48");
          grad.addColorStop(1, "#43efce00");
          g.fillStyle = grad;
          g.fill();
        }
      }
    g.fillStyle = "#fff";
    g.fillRect(X(t / a.duration), 32, 2, 360);
    g.beginPath();
    g.arc(X(at / a.duration), Y(v), 9, 0, Math.PI * 2);
    g.fill();
    fill(
      "#point18",
      edStamp(at) +
        " · " +
        v +
        "%" +
        (b ? "  /  " + nearest(b, (t * b.duration) / a.duration)[1] + "%" : ""),
    );
    const layers = a.marks.filter((l) => l.start <= t && l.end > t);
    fill(
      "#related18",
      edStamp(t) +
        " · " +
        (layers.length
          ? layers.map((l) => l.name).join(" • ")
          : "Без активных слоёв") +
        (JSON.stringify(marks) !== JSON.stringify(a.marks)
          ? " · Текущий монтаж изменился"
          : ""),
    );
  }
  const go = (t) => {
    range.value = t;
    draw();
  };
  function notes() {
    html(
      "#notes18",
      a.notes
        .map(
          (v, i) =>
            '<div class="between"><button class="mini" data-rtime="' +
            v.t +
            '">' +
            edStamp(v.t) +
            " · " +
            esc(v.note) +
            '</button><button data-unote="' +
            i +
            '">×</button></div>',
        )
        .join(""),
    );
    for (const b of $$("[data-rtime]")) b.onclick = () => go(b.dataset.rtime);
    for (const b of $$("[data-unote]"))
      b.onclick = () => {
        a.notes.splice(+b.dataset.unote, 1);
        save();
        notes();
      };
  }
  range.oninput = other.onchange = draw;
  c.onclick = (e) =>
    go(
      clamp(((e.offsetX / c.clientWidth) * 1140 - 86) / 1025, 0, 1) *
        a.duration,
    );
  $("#goto18").onclick = () => openTime18(p.id, Math.max(0, +range.value - 3));
  $("#addNote18").onclick = () => {
    let note = $("#note18").value.trim();
    if (!note) return;
    a.notes.push({ t: +range.value, note });
    $("#note18").value = "";
    save();
    notes();
  };
  notes();
  go(jumps[0]?.time || 0);
}

const values18 = [
  ["", "По разделам"],
  ["#ffaf72", "Янтарь"],
  ["#7cead1", "Лагуна"],
  ["#a4baff", "Север"],
  ["#ff85b8", "Сакура"],
  ["#c5a4ff", "Аметист"],
];
function polish18() {
  if (page === "settings") {
    const looks = $(".looks")?.parentElement;
    if (looks) {
      const el = document.createElement("div");
      el.className = "tools accent18";
      el.innerHTML =
        "<b>Цвет рабочего пространства</b>" +
        values18
          .map(
            ([color, name]) =>
              '<button class="mini" data-tint="' +
              color +
              '" aria-pressed="' +
              ((db.shade18 || "") === color) +
              '"><span style="background:' +
              (color || "linear-gradient(120deg,#ff80c8,#92cbff,#59eec0)") +
              '"></span>' +
              name +
              "</button>",
          )
          .join("");
      looks.append(el);
      for (const b of el.querySelectorAll("button"))
        b.onclick = () => {
          db.shade18 = b.dataset.tint;
          save();
          render();
        };
    }
  }

  const section = navSections.find(([, items]) => items.includes(page));
  if (
    section &&
    section[0] &&
    !["room", "session", "retention18", "world17"].includes(page) &&
    !full
  ) {
    const rail = document.createElement("div");
    rail.className = "rail18";
    rail.innerHTML = section[1]
      .map((k) =>
        B(
          "nav:" + k,
          tabs[k][0],
          tabs[k][1],
          "mini " + (page === k ? "on" : "ghost"),
        ),
      )
      .join("");
    $("main").prepend(rail);
    if (rail.scrollWidth > rail.clientWidth)
      rail.scrollLeft = Math.max(
        0,
        rail.querySelector(".on").offsetLeft - rail.offsetLeft - 30,
      );
  }
  if (page === "calendar") {
    const days = Array.from({ length: 7 }, (_, i) => plus(planDay, i - 6));
    const bars = days.map((d) => num(db.daily[d]?.work));
    const summary = document.createElement("div");
    summary.className = "week18";
    summary.innerHTML =
      "<div><small>За 7 дней</small><b>" +
      dur(bars.reduce((a, b) => a + b, 0)) +
      "</b></div>" +
      days
        .map(
          (d, i) =>
            '<button data-a="planPick:' +
            d +
            '" title="' +
            dateLabel(d) +
            " · " +
            dur(bars[i]) +
            '"><i style="height:' +
            Math.max(3, (27 * bars[i]) / Math.max(...bars, 1)) +
            'px"></i></button>',
        )
        .join("");
    $(".planHeader").firstElementChild.after(summary);
  }
  if (page === "home") {
    const area = $(".dStart");
    if (area)
      area.insertAdjacentHTML(
        "beforeend",
        B("nav:series18", "Штаб сериала", "folder", "mini ghost"),
      );
  }
  if (page === "session") {
    const area = $(".sessionBase")?.closest(".cols")?.lastElementChild;
    if (area) {
      const q = document.createElement("section");
      q.className = "box stack daily18";
      const list = dates(7, day()),
        values = list.map((d) => Math.round(num(db.daily[d]?.work) / 60));
      q.innerHTML =
        '<div class="between"><h3>Фокус за неделю</h3>' +
        Q("nav:calendar", "cal", "Календарь") +
        '</div><div class="bars18">' +
        list
          .map(
            (d, i) =>
              '<button data-a="planOpen:' +
              d +
              '" title="' +
              dateLabel(d) +
              '"><b>' +
              values[i] +
              '</b><i style="height:' +
              Math.max(3, (54 * values[i]) / Math.max(40, ...values)) +
              'px"></i><small>' +
              d.slice(-2) +
              "</small></button>",
          )
          .join("") +
        "</div><small>Минуты работы · выбери день для подробностей</small>";
      area.append(q);
    }
  }
}
function previewSaved18(saved) {
  const box = document.querySelector(".saved18");
  if (!box) return;
  const render = () => {
    const rect = box.getBoundingClientRect();
    for (const canvas of box.querySelectorAll(
      "canvas[data-saved18]:not([data-painted])",
    )) {
      const area = canvas.getBoundingClientRect();
      if (area.top > rect.bottom + 70) break;
      if (area.bottom < rect.top - 70) continue;
      canvas.dataset.painted = "1";
      const layers = structuredClone(
        saved[+canvas.dataset.saved18].layers.filter(
          (f) => f.type === "motion",
        ),
      );
      if (!layers.length) {
        canvas.hidden = true;
        continue;
      }
      (async () => {
        try {
          const bar = layers.find((l) => l.design.hud?.kind === "bar");
          const hit = bar && hudEvents(bar.design.hud).find((s) => s.pick18);
          const end = Math.max(...layers.map((l) => l.at + l.duration));
          const t = hit
            ? Math.min(end - 0.01, bar.at + hit.stop + 0.12)
            : end * 0.62;
          for (const l of layers) {
            if (!canvas.isConnected) return;
            if (l.at <= t && t < l.at + l.duration) await ensureScene(l.design);
          }
          if (canvas.isConnected) paintFX(canvas, layers, t);
        } catch {
          canvas.hidden = true;
        }
      })();
    }
  };
  box.addEventListener("scroll", render, { passive: true });
  requestAnimationFrame(render);
}
