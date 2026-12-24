"use strict";
// Reusable animation recipes. Only the object key and animation options enter the project.
function quickLibrary() {
  const personal = (k, fallback) =>
    mcInfo("personal_" + k) ? "personal_" + k : fallback;
  const rows = [
    ["Тотем бессмертия", personal("totem", "mc_angel"), 1, "", 53],
    ["Тотем тьмы", personal("warden_totem", "mc_devil"), 1, "", 33],
    ["Из глубин", personal("warden", "demon_blue"), 7, "", 39],
    ["Алмазный удар", mcDefaultSword(), 2, "", 52],
    ["Добыча", personal("diamond_pickaxe", "mc0_diamond_pickaxe"), 5, "", 59],
    ["Полёт копья", "mc2_diamond_spear", 3, "ЦЕЛЬ", 58],
    ["Тяжёлый удар", personal("mace", "mc_wind"), 4, "", 54],
    ["Прибытие дракона", personal("dragon", "dragon"), 12, "", 41],
    ["Иссушение", personal("wither", "ghost_skull"), 7, "", 25],
    ["Вторая фаза", personal("wither_ice", "wyvern"), 11, "ФАЗА II", 39],
    ["Зачарование", personal("magic_book", "mc7_golden_sword"), 6, "", 33],
    ["Золотой дроп", personal("gem3", "coin"), 9, "+1", 30],
    ["Добыт алмаз", personal("gem5", "mc_diamond_block"), 9, "", 33],
    ["Нашёл руду", personal("ore5", "mc_emerald_block"), 8, "", 33],
    [
      "Зачарованный меч",
      personal("enchanted_sword", "mc6_diamond_sword"),
      6,
      "",
      33,
    ],
    ["Последнее дерево", personal("tree", "tree_oak"), 8, "", 29],
    ["Вихрь", "mc_wind", 4, "", 39],
    ["Провал в пустоту", "mc_violet", 7, "", 43],
    ["Двойной взмах", "mc1_emerald_sword", 2, "КОМБО", 34],
    ["Утка спасает", "mc_duck", 9, "", 29],
    ["Храбрый аксолотль", "mc_axolotl", 1, "", 33],
    ["Чёрный ангел", "mc_devil", 7, "", 25],
    ["Второй шанс", "mc_angel", 1, "", 33],
    ["Клад", "chest", 11, "ЛУТ", 30],
    ["Потеря ХП", "demon", 4, "−1 ХП", 24],
    ["Удача", "mc_gold_block", 8, "ДЕНЬ 01", 33],
    ["Смерть босса", "ghost_skull", 11, "−1", 24],
    ["Алмазная броня", "aegis", 6, "MAX", 32],
    ["Элитры", "glide", 9, "ПОЛЁТ", 32],
    ["Урожай", "harvest", 8, "+64", 32],
    ["Автоферма", "piston", 10, "", 32],
    ["Взрыв", "mc_redstone_block", 4, "БАХ!", 41],
    ["Золотое копьё", "mc2_golden_spear", 3, "", 34],
    ["Проверка", "target", 10, "", 36],
    ["Топор", personal("diamond_axe", "mc1_emerald_axe"), 2, "", 34],
    ["Изумрудный обмен", personal("gem6", "mc_emerald_block"), 9, "СДЕЛКА", 30],
    ["Через портал", "wyvern", 7, "", 43],
    ["Дроп босса", "mc7_netherite_sword", 6, "", 33],
    ["Засада", "mushroom_king", 12, "", 31],
  ];
  if (mcSkin())
    rows.push(
      ["Мой тотем", "mc_plush", 1, "", 33],
      ["Кукла", "mc_doll", 9, "", 29],
      ["Мини-я", "mc_mini", 8, "", 31],
      ...[
        [2, "Держу текст", "ЦЕЛЬ"],
        [3, "Моя голова", ""],
        [1, "Иду через экран", ""],
        [7, "Пробежка", ""],
        [10, "Атака мечом", ""],
        [11, "Рука к лицу", ""],
        [8, "Указатель", "ГЛАВА 1"],
        [9, "Победа", ""],
        [4, "Привет", ""],
        [5, "Прыжок", ""],
        [6, "Кивок", ""],
        [12, "С мечом", ""],
        [0, "Ожидание", ""],
      ].map(([pose, name, title]) => [
        name,
        "skin",
        0,
        title,
        pose === 10 ? 34 : pose === 11 ? 24 : 31,
        pose,
      ]),
    );
  return rows.map(([name, id, n, title, sfx, pose]) => {
    const m = actionPreset(id, n, title);
    m.ratio = title ? 0 : 1;
    m.duration = 2;
    m.enter = 0.26;
    m.exit = 0.24;
    if (n === 7) m.spin = 4;
    if (id === "skin") {
      m.pose = pose;
      m.entry = pose === 1 || pose === 7 ? 9 : 0;
      m.freeze = 0;
      m.spin = 4;
      m.ty = 39;
      m.yaw = -8;
      m.size = 86;
      m.oy = 51;
      if (pose === 2) {
        m.yaw = 0;
        m.size = 92;
        m.fontSize = 11;
      }
      if (pose === 3) {
        m.size = 76;
        m.oy = 50;
        m.yaw = -18;
      }
      if (pose === 1 || pose === 7) {
        m.duration = pose === 1 ? 3.5 : 2;
        m.ratio = 0;
        m.size = 73;
        m.oy = 59;
      }
      if (pose === 8) {
        m.tx = 72;
        m.ox = 29;
        m.fontSize = 13;
      }
      if (pose === 10 || pose === 12) {
        m.hand = mcDefaultSword();
        m.ox = 55;
        m.size = 85;
        m.yaw = 9;
      }
    }
    return { name, m, sfx };
  });
}
let quickRows = [];
function quickShelf() {
  quickRows = quickLibrary();
  const q = fxSearch.trim().toLowerCase();
  return (
    quickRows
      .map(({ name, m }, i) => {
        if (
          ![name, moRow(m.obj)[0], m.title].join(" ").toLowerCase().includes(q)
        )
          return "";
        return `<article class="box quickPick" style="--vc:${m.fxColor}"><button data-a="quick_edit:${i}" class="quickMedia" data-q="${i}">${m.obj === "skin" ? `<span class="qActor">${I("people")}</span>` : vaultThumb(m.obj)}<canvas width="360" height="240"></canvas><span>${m.duration} с</span></button>
 <div class="between"><b>${esc(name)}</b>${Q("quick_edit:" + i, "pen", "Настроить текст и анимацию")}</div>
 <div class="tools">${B("quick_add:" + i, "В монтаж", "plus", "mini grow")}${B("quick_gif:" + i, "GIF", "", "mini")}${Q("quick_pair:" + i, "sound", "Добавить с эффектом «" + samples[quickRows[i].sfx][0] + "»")}</div></article>`;
      })
      .join("") || empty("Ничего не найдено")
  );
}
function quickBind() {
  const nodes = $$(".quickMedia");
  for (const node of nodes) {
    const { m } = quickRows[+node.dataset.q],
      c = node.querySelector("canvas"),
      g = c.getContext("2d");
    let active = false,
      handle = 0;
    function draw(t) {
      g.clearRect(0, 0, c.width, c.height);
      drawMotion(g, c.width, c.height, m, t, m.duration);
    }
    node.onpointerenter = async () => {
      active = true;
      try {
        await ensureScene(m);
      } catch {
        active = false;
        return;
      }
      if (!active || !node.isConnected) return;
      node.classList.add("running");
      const start = performance.now();
      function step(t) {
        if (!active || !node.isConnected) return;
        draw(((t - start) / 1000) % m.duration);
        handle = requestAnimationFrame(step);
      }
      if (db.motion) step(start);
      else draw(1);
    };
    node.onpointerleave = () => {
      active = false;
      cancelAnimationFrame(handle);
      node.classList.remove("running");
      if (m.obj === "skin" && ForgeObjects.has("skin")) draw(1.05);
    };
    if (m.obj === "skin" || !mcThumb(m.obj))
      ensureScene(m)
        .then(() => {
          if (node.isConnected && !active) draw(1.05);
        })
        .catch(() => {});
  }
}
async function quickAction(k, x) {
  const { m, sfx, name } = quickRows[+x] || {};
  if (!m) return;
  if (k === "quick_edit") return openDesign(m, 0);
  if (k === "quick_gif") {
    openDesign(m);
    await motionAction("mo_export");
    $("#moRes").value = "640";
    $("#moRate").value = "20";
    return moDownload("GIF");
  }
  await ensureScene(m);
  mo = { ...m };
  moProject = current().id;
  moEditing = null;
  await motionAction("mo_apply");
  if (k === "quick_pair") {
    const p = current(),
      layer = p.fx[edSelected],
      sound = samples[sfx];
    const attack =
      {
        1: 0.21,
        2: 0.37,
        3: 0.48,
        4: 0.48,
        5: 0.46,
        6: 0.16,
        7: 0.42,
        8: 0.51,
        9: 0.19,
        10: 0.22,
        11: 0.17,
        12: 0.49,
      }[m.burst] || 0.3;
    const anchor = layer.at + attack - (sound[5] || 0);
    p.fx.push({
      type: "sounds",
      i: sfx,
      mine: "",
      file: layer.file,
      at: Math.max(0, anchor),
      offset: Math.max(0, -anchor),
      size: 60,
      x: 50,
      y: 64,
      duration: Math.min(sound[2] + Math.min(0, anchor), m.duration + 0.2),
      volume: 52,
    });
    save(true);
    render();
    toast(name + " · " + sound[0]);
  }
}
