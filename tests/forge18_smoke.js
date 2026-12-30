// Run with page.evaluate() in the local UI with Minecraft Java assets.
// No networked generation. Generate in-memory timeline rows only.
(async () => {
  const assert = (v, msg) => {
    if (!v) throw Error(msg);
  };
  const duel = readyFight19();
  const events = duel.flatMap(hits19);
  assert(
    events.length === 13 &&
      events.filter((e) => e.kind === "combo").length === 3,
    "impact markers",
  );
  assert(
    events.filter((e) => !e.left && e.damage).length === 2,
    "two hits against player",
  );
  assert(
    events.every(
      (e) =>
        !["parry", "dodge", "rush", "retreat"].includes(e.kind) || !e.damage,
    ),
    "guard and dodge",
  );
  for (let i = 0; i < 360; i++) {
    const active = duel.filter(
      (l) => i / 30 - l.at >= -1e-8 && i / 30 - l.at < l.duration - 1e-8,
    );
    assert(active.filter((l) => l.fight18).length === 2, "pair at " + i);
    assert(
      active.filter((l) => l.design.overlay18?.action === "health").length ===
        2,
      "health at " + i,
    );
    assert(
      active.some((l) => l.design.overlay18?.action === "goals"),
      "objectives at " + i,
    );
  }
  const plans = Object.keys(verbs17);
  assert(plans.length === 54, "actions");
  const row = (action, start = 0, duration = 1, actor = "skin") => ({
    actor,
    action,
    start,
    duration,
    slot: 2,
    caption: "",
    item: "",
    side: actor === "skin" ? "left" : "right",
  });
  const zombie = "van_mob_zombie",
    item = "van_diamond_pickaxe";
  const pick = [
    { ...row("bar", 0, 2.5), item },
    row("run", 0.3, 2, zombie),
    { ...row("take", 2.3, 0.7, zombie), item },
    { ...row("burst", 2.5, 0.4), item },
    row("shock", 2.5, 3.5),
    { ...row("run", 3, 1.2, zombie), item },
    { ...row("trip", 4.2, 0.7, zombie), item },
    { ...row("run", 4.9, 1.1, zombie), item },
  ];
  for (const action of plans) {
    const r = row(action);
    if (["check", "fail"].includes(action)) continue;
    const layers = compile17([r], "test", true);
    assert(layers.length && layers.every((f) => validMotion(f.design)), action);
  }
  const test = compile17(pick, "test", true),
    b = test.find((f) => f.design.hud);
  assert(b.design.hud.slots[1].stop === 2.5, "timing");
  assert(
    test.filter((l) => l.path18?.role === "out").length === 3,
    "shared path",
  );
  assert(
    test.find((l) => l.path18?.role === "react"),
    "reaction",
  );
  const fight = compile17(
    local18(
      "Драка. Список целей: Блок|Уворот|Победа. Зачеркни и заполни полосу",
    ).shots,
    "test",
    true,
  );
  for (const [list, d] of [
    [test, 6],
    [fight, 7.4],
  ]) {
    assert(
      list.every((l) => validMotion(l.design)),
      "validation",
    );
    for (let i = 0; i < Math.round(d * 60); i++)
      for (const id of ["skin", zombie]) {
        const active = list.filter(
          (l) =>
            l.design.obj === id && l.at <= i / 60 && i / 60 < l.at + l.duration,
        );
        assert(active.length === 1, id + " at " + i + " got " + active.length);
      }
    const copy = studioCopy(list);
    assert(
      copy[0].stage18 !== list[0].stage18 &&
        copy.every((l) => l.stage18 === copy[0].stage18),
      "copy link",
    );
  }
  assert(
    csv18("Time;Retention (%)\n0;98,6\n00:04;81", 6)[0][1] === 98.6,
    "CSV",
  );
  assert(
    csv18("duration ratio,retention ratio\n0,1\n0.5,0.7", 10)[1][0] === 5,
    "ratios",
  );
  assert(
    csv18("Время;Удержание (%)\n0;100\n00:05;82", 6)[1][1] === 82,
    "locale",
  );
  const c = document.createElement("canvas");
  c.width = 640;
  c.height = 360;
  const g = c.getContext("2d");
  await Promise.all(test.map((l) => ensureScene(l.design)));
  const render = ForgeObjects.render;
  let delta = 0;
  for (const slot of [1, 2, 5, 8, 9]) {
    const layers = compile17(
      pick.map((r) => ({ ...r, slot })),
      "test",
      true,
    );
    const bar = layers.find((l) => l.design.hud);
    bar.design.roll = 6;
    bar.design.size = 62;
    const target = slotTarget18(
      g,
      640,
      360,
      bar,
      bar.design.hud.slots[slot - 1],
      2.5,
    );
    const grab = layers.find((l) => l.path18?.role === "take");
    const old = g.drawImage;
    let state;
    try {
      ForgeObjects.render = (...args) => {
        state = args.at(-1);
        return render(...args);
      };
      g.drawImage = (img, x, y, w, h) => {
        if (!state?.palm) return;
        const dx = x + ((1 + state.palm.x) * w) / 2 - target.x,
          dy = y + ((1 - state.palm.y) * h) / 2 - target.y;
        delta = Math.max(delta, Math.hypot(dx, dy));
      };
      g.save();
      drawStage18(g, 640, 360, grab, layers, 2.5);
      g.restore();
      assert(state?.palm && delta < 0.01, "wrist " + slot);
    } finally {
      g.drawImage = old;
      ForgeObjects.render = render;
    }
  }
  return { actions: plans.length, frames: 804, delta };
})();
