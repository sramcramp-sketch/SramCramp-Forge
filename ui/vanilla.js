"use strict";
const vanilla = Object.create(null),
  legacyVanilla = Object.create(null);
const humanoidIDs = [
  "zombie",
  "husk",
  "drowned",
  "skeleton",
  "stray",
  "wither_skeleton",
  "bogged",
  "parched",
  "frostbite",
];
const villagers = [
  "villager",
  "zombie_villager",
  "pillager",
  "vindicator",
  "evoker",
  "illusioner",
  "witch",
];
const piglins = ["piglin", "zombified_piglin", "piglin_brute"];
humanoidIDs.push(...villagers, ...piglins, "enderman", "iron_golem", "warden");
function bodyParts(item) {
  const { id, elements } = item;
  // Mesh indices and joint origins in texture-pixel units, in head, trunk, feet and hands order.
  function rig(height, reach, parts, mouth = 4.08) {
    return {
      elements,
      parts,
      scale: 32 / height,
      center: height / 2,
      reach,
      folded: id.includes("villager") ? elements.slice(12) : null,
      mouth,
    };
  }
  if (villagers.includes(id))
    return rig(
      id === "witch" ? 44 : 34,
      10,
      [
        [
          id === "witch"
            ? [0, 1, 8, 9, 10, 11]
            : id.includes("villager")
              ? [0, 1, 8, 9]
              : [0, 1],
          0,
          24,
          0,
        ],
        [[2, 3], 0, 24, 0],
        [[4], -2, 12, 0],
        [[6], 2, 12, 0],
        [id.includes("villager") ? [5, 10] : [5], -6, 24, 0],
        [id.includes("villager") ? [7, 11] : [7], 6, 24, 0],
      ],
      5.8,
    );
  if (piglins.includes(id))
    return rig(
      32,
      10,
      [
        [[0, 1, 3, 6], 0, 24, 0],
        [[2], 0, 24, 0],
        [[4], -2, 12, 0],
        [[7], 2, 12, 0],
        [[5], -6, 24, 0],
        [[8], 6, 24, 0],
      ],
      5.8,
    );
  if (id === "iron_golem")
    return rig(39, 27, [
      [[0, 1], 0, 29, 1],
      [[2, 3], 0, 29, 0],
      [[5], -4, 16, 0],
      [[7], 4, 16, 0],
      [[4], -11, 32, 0],
      [[6], 11, 32, 0],
    ]);
  if (id === "warden")
    return rig(50, 24, [
      [[1, 4, 7], 0, 34, 0],
      [[0], 0, 34, 0],
      [[2], -5, 13, 0],
      [[5], 5, 13, 0],
      [[3], -13, 35, 0],
      [[6], 13, 35, 0],
    ]);
  if (id === "enderman")
    return rig(
      50,
      28,
      [
        [[0, 6], 0, 42, 0],
        [[1], 0, 42, 0],
        [[2], -2, 30, 0],
        [[4], 2, 30, 0],
        [[3], -5, 42, 0],
        [[5], 5, 42, 0],
      ],
      3.5,
    );
  return null;
}
const humanoid = (k) =>
  k === "skin" || humanoidIDs.some((id) => k === "van_mob_" + id);
const castOptions = () => [
  ["skin", "Мой скин"],
  ...Object.keys(vanilla)
    .filter(humanoid)
    .map((k) => [k, vanilla[k].name]),
];
function performerSelect(m, field) {
  return (
    '<select aria-label="Персонаж" ' +
    field +
    ">" +
    castOptions()
      .map(
        ([k, n]) =>
          '<option value="' +
          k +
          '" ' +
          (m.obj === k ? "selected" : "") +
          ">" +
          esc(n) +
          "</option>",
      )
      .join("") +
    "</select>"
  );
}
let gameVersion = "",
  gameHUD = "";
function vanillaMatch(k, q) {
  const a = mcInfo(k),
    norm = (s) => s.toLowerCase().replaceAll("ё", "е").replaceAll("_", " ");
  const text = norm(
    [moRow(k)[0], k, a?.path, a?.english, a?.group, a?.keywords].join(" "),
  );
  return norm(q)
    .trim()
    .split(/\s+/)
    .every((w) => text.includes(w));
}
async function loadVanilla() {
  const p = await (await fetch("vanilla")).json();
  if (!p) return;
  gameVersion = p.Version;
  const clean = (s) => s?.replace(/^minecraft:/, ""),
    pair = (s) =>
      s && Object.hasOwn(p.Textures, s)
        ? ["vanilla/" + s, p.Textures[s]]
        : null;
  gameHUD = pair("gui/sprites/hud/hotbar")?.[0] || "";
  function findModel(node) {
    if (!node) return;
    if (Array.isArray(node)) return findModel(node[0]);
    if (typeof node.model === "string") return clean(node.model);
    return (
      clean(node.base) ||
      findModel(
        node.on_false ||
          node.fallback ||
          node.models ||
          node.entries ||
          node.apply ||
          node.cases ||
          node.model,
      )
    );
  }
  function resolve(path) {
    const layers = [],
      seen = new Set();
    while (path && p.Models[path] && !seen.has(path)) {
      seen.add(path);
      const m = p.Models[path];
      layers.unshift(m);
      path = clean(m.parent);
    }
    const def = Object.assign({}, ...layers),
      tex = Object.assign(
        Object.create(null),
        ...layers.map((m) => m.textures),
      );
    function lookup(s) {
      for (let i = 0; i < 16 && s?.startsWith("#"); i++) s = tex[s.slice(1)];
      return pair(clean(s));
    }
    if (def.elements?.length && def.elements.every(cubeOK)) {
      const maps = Object.create(null);
      for (const e of def.elements)
        for (const f of Object.values(e.faces)) {
          const sheet = lookup(f.texture);
          if (!sheet) return null;
          maps[f.texture] = sheet;
        }
      return { elements: def.elements, maps, angles: [-36, 26, 0] };
    }
    let sprite = lookup(tex.layer0) || lookup(tex.particle);
    if (sprite) return { sprite };
  }
  window.block17=(key)=>{
    const [id,params]=key.replace("]","").split("[");
    const state=Object.fromEntries((params||"").split(",").map(k=>k.split("="))),b=p.Blocks[id];
    const matches=o=>Object.entries(o||{}).every(([k,v])=>k==="OR"?v.some(matches):k==="AND"?v.every(matches):String(v).split("|").includes(state[k]));
    const variant=Object.entries(b?.variants||{}).find(([s])=>!s||matches(Object.fromEntries(s.split(",").map(t=>t.split("=")))))?.[1];
    let defs=(variant?[variant]:(b?.multipart||[]).filter(s=>matches(s.when)).map(s=>s.apply)).map(a=>Array.isArray(a)?a[0]:a).map(a=>({...resolve(clean(a.model)),x:a.x,y:a.y})).filter(a=>a.elements);
    if(!defs.length&&vanilla["van_"+id]?.elements)defs=[vanilla["van_"+id]];
    return defs.map(d=>({...d,sources:Object.fromEntries(Object.entries(d.maps).map(([k,[url,period]])=>[k,{url,period,tint:/grass_block_top|grass_block_side_overlay|leaves/.test(url)?0x8db952:null}]))}))
  }
  function register(id, obj, type = "item", override) {
    const label = [type, "block", "item"]
      .map((t) => t + ".minecraft." + id)
      .find((n) => p.En[n] || p.Ru?.[n]);
    const english = p.En[label] || id.replaceAll("_", " "),
      name = p.Ru?.[label] || english;
    const group =
      override ||
      (/_ore$|ancient_debris/.test(id)
        ? "Руды"
        : groupFor("minecraft:" + type + "/" + id));
    const key = "van_" + (type === "entity" ? "mob_" : "") + id;
    vanilla[key] = {
      vanilla: true,
      id,
      name,
      english,
      group,
      path: "minecraft:" + id,
      pack: "Minecraft " + gameVersion,
      angles: [0, 0, 0],
      ...obj,
    };
    if (obj.sprite) vanilla[key].thumb = obj.sprite[0];
  }
  const lead =
    "diamond_sword diamond_pickaxe diamond_axe diamond_shovel diamond_helmet diamond_chestplate diamond_leggings diamond_boots anvil enchanting_table bookshelf diamond_ore deepslate_diamond_ore diamond_block crafting_table oak_log grass_block iron_ore gold_ore netherite_sword bow crossbow golden_apple ender_pearl".split(
      " ",
    );
  for (const id of new Set([
    ...lead,
    ...Object.keys(p.Items),
    ...Object.keys(p.Blocks),
  ])) {
    const b = p.Blocks[id],
      item = p.Items[id],
      state = findModel(Object.values(b?.variants || {})[0] || b?.multipart);
    const model = findModel(item?.model);
    let obj =
      resolve(model) ||
      resolve("item/" + id) ||
      resolve("block/" + id) ||
      resolve(state);
    const sprite =
      pair("item/" + id) ||
      pair("block/" + id) ||
      pair("block/" + id + "_side") ||
      pair("block/" + id + "_top");
    if (!obj && sprite) obj = { sprite };
    if (!obj && b)
      for (const variant of Object.values(b.variants || {})) {
        obj = resolve(findModel(variant));
        if (obj) break;
      }
    if (id === "redstone_wire" && !obj)
      obj = { sprite: pair("block/redstone_dust_dot") };
    if (!obj) continue;
    register(id, obj, b ? "block" : "item");
  }
  vanillaEntities(pair, register);
  villageIndex(p);
  const aliases = {
    dragon: "mob_ender_dragon",
    skeleton_grunt: "mob_skeleton",
    forge_anvil: "anvil",
    diamondpick: "diamond_pickaxe",
    torch_on_floor: "torch",
    cobble: "cobblestone",
    stone_brick: "stone_bricks",
    wood: "oak_planks",
    tnt_side: "tnt",
    brick: "bricks",
    apple_golden: "golden_apple",
    arrow_inv: "arrow",
    rocket: "firework_rocket",
    vl_tridents_inv: "trident",
    furnace_front_active: "furnace",
    mossycobble: "mossy_cobblestone",
    tree: "oak_log",
    acacia_wood: "acacia_planks",
    lapis: "lapis_lazuli",
    coal_lump: "coal",
    clock_00: "clock",
    slime_green: "mob_slime",
    sword: "iron_sword",
    axe: "iron_axe",
  };
  for (const k of [...Object.keys(models3D), "forge_anvil"]) {
    if (/totem|skin/.test(k) || emblems[k]) continue;
    const old = k.replace(
      /^(default_(tool_)?|vl_tool_|mcl_(armor_inv|amethyst|core|buckets|bows|clock)_)/,
      "",
    );
    const id = (aliases[old] || old)
      .replace(
        /^(diamond|gold|steel|netherite|stone|wood)(sword|pick|axe|shovel|spear)$/,
        "$1_$2",
      )
      .replace(/_pick$/, "_pickaxe")
      .replace(/^steel_/, "iron_")
      .replace(/^gold_(?=sword|pickaxe|axe|spear)/, "golden_")
      .replace(/^wood_(?=sword|pickaxe)/, "wooden_");
    const target = vanilla["van_" + id] ? "van_" + id : "van_mob_" + id;
    if (vanilla[target]) legacyVanilla[k] = target;
  }
  if (vanilla.van_diamond_sword) {
    vault.pick = "van_diamond_sword";
    vault.source = "vanilla";
  }
  console.info(
    "Minecraft",
    p.Version,
    Object.keys(vanilla).length,
    "missing",
    Object.keys(p.Items)
      .filter((id) => !vanilla["van_" + id])
      .join(" "),
  );
}
// Construct UV boxes for local entity sheets. Geometry is separate from the user's textures.
function vanillaEntities(pair, register) {
  function model(id, texture, width, height, build, kind = "entity") {
    const sheet = pair("entity/" + texture);
    if (!sheet) return;
    const elements = [];
    function box(x, y, z, w, h, d, u, v, inflate = 0, rotation) {
      const uv = (a, b, c, e) => ({
        texture: "#body",
        uv: [
          (a * 16) / width,
          (b * 16) / height,
          (c * 16) / width,
          (e * 16) / height,
        ],
      });
      const faces = {
        south: uv(u + d, v + d, u + d + w, v + d + h),
        north: uv(u + 2 * d + w, v + d, u + 2 * d + 2 * w, v + d + h),
        west: uv(u, v + d, u + d, v + d + h),
        east: uv(u + d + w, v + d, u + 2 * d + w, v + d + h),
        up: uv(u + d, v, u + d + w, v + d),
        down: uv(u + d + w, v, u + d + 2 * w, v + d),
      };
      elements.push({
        from: [x - w / 2 - inflate, y - inflate, z - d / 2 - inflate],
        to: [x + w / 2 + inflate, y + h + inflate, z + d / 2 + inflate],
        faces,
        rotation,
      });
    }
    build(box);
    if (id === "witch")
      for (const i of [5, 7]) {
        const f = elements[i].faces;
        for (const side of Object.values(f))
          side.uv[3] = Math.min(34 / 8, side.uv[3]);
        f.down = f.south;
      }
    if (id === "warden")
      for (const i of [4, 7]) {
        const f = elements[i].faces;
        f.north = f.south;
      }
    if (id === "villager" || id === "zombie_villager") {
      const rim = { texture: "#body", uv: [7.75, 12, 11.75, 16] };
      elements[9].faces = { up: rim, down: rim };
      for (const i of [5, 7]) {
        const f = elements[i].faces;
        f.up = f.down = f.south;
        for (const side of Object.values(elements[i === 5 ? 10 : 11].faces))
          side.uv = [2, 2, 3, 3];
      }
    }
    const maps = { "#body": sheet };
    if (id === "mooshroom") {
      const mushroom = pair("block/red_mushroom");
      if (mushroom) {
        maps["#mushroom"] = mushroom;
        for (const [x, y, z] of [
          [-2, 21.5, 2],
          [2, 21.5, -4],
          [0, 21.5, 8],
        ]) {
          for (const angle of [45, -45]) {
            box(x, y, z, 8, 8, 0.01, 0, 0, 0, {
              origin: [x, y, z],
              axis: "y",
              angle,
            });
            const f = { texture: "#mushroom", uv: [0, 0, 16, 16] };
            elements.at(-1).faces = { south: f, north: f };
          }
        }
      }
    }
    if (id === "sheep") {
      const wool = pair("entity/sheep/sheep_wool");
      if (wool) {
        maps["#wool"] = wool;
        for (const e of elements.slice(6))
          for (const f of Object.values(e.faces)) f.texture = "#wool";
      } else elements.splice(6);
    }
    const overlay = {
      warden: ["bioluminescent_layer", "heart", "pulsating_spots_1"],
      enderman: ["eyes"],
      drowned: ["outer_layer"],
      frostbite: ["outer_layer"],
      stray: ["overlay"],
      bogged: ["overlay"],
    };
    const layers = (overlay[id] || [])
      .map((s) => pair("entity/" + texture + "_" + s)?.[0])
      .filter(Boolean);
    if (id === "slime") {
      maps["#shell"] = sheet;
      for (const f of Object.values(elements[0].faces)) f.texture = "#shell";
    }
    register(
      id,
      {
        elements,
        maps,
        layers,
        angles: id === "ender_dragon" ? [-40, 29, 0] : [-22, 9, 0],
      },
      kind,
      kind === "entity" ? "Мобы" : kind === "item" ? "Оружие" : "Блоки",
    );
  }
  for (const id of [...humanoidIDs.slice(0, 9), "enderman", "creeper"]) {
    const thin = /skeleton|stray|bogged|parched/.test(id),
      tall = id === "enderman",
      c = id === "creeper",
      h = c ? 6 : tall ? 30 : 12;
    model(
      id,
      (thin ? "skeleton" : tall || c ? id : "zombie") + "/" + id,
      64,
      thin || c || tall ? 32 : 64,
      (box) => {
        box(0, h + 12, 0, 8, 8, 8, 0, 0);
        box(0, h, 0, 8, 12, 4, tall ? 32 : 16, 16);
        for (const s of [-1, 1]) {
          if (c) {
            for (const z of [-4, 4]) box(s * 2, 0, z, 4, 6, 4, 0, 16);
            continue;
          }
          const w = tall || thin ? 2 : 4;
          box(s * 2, 0, 0, w, h, w, tall ? 56 : 0, tall ? 0 : 16);
          if (!thin && !tall)
            box(s * 6, h, 0, 4, 12, 4, 40, 16, 0, {
              origin: [s * 6, 22, 0],
              axis: "x",
              angle: -83,
            });
          else
            box(
              s * 5,
              12,
              0,
              2,
              tall ? 30 : 12,
              2,
              tall ? 56 : 40,
              tall ? 0 : 16,
            );
        }
        if (tall) box(0, h + 12, 0, 8, 8, 8, 0, 16, -0.05);
      },
    );
  }
  model("slime", "slime/slime", 64, 32, (b) => {
    b(0, 0, 0, 8, 8, 8, 0, 0);
    b(0, 1, 0, 6, 6, 6, 0, 16);
    for (let s of [-1, 1]) b(s * 2, 4, 2.5, 2, 2, 2, s < 0 ? 32 : 40, 0);
    b(0, 2, 3, 1, 1, 1, 32, 8);
  });
  model("ghast", "ghast/ghast", 64, 32, (b) => {
    b(0, 10, 0, 16, 16, 16, 0, 0);
    for (let i = 0; i < 9; i++) {
      let h = 7 + (i % 4);
      b((i % 3) * 5 - 5, 10 - h, Math.floor(i / 3) * 5 - 5, 2, h, 2, 0, 0);
    }
  });
  for (const id of ["spider", "cave_spider"])
    model(id, "spider/" + id, 64, 32, (b) => {
      b(0, 5, 7, 8, 8, 8, 32, 4);
      b(0, 5, 0, 6, 6, 6, 0, 0);
      b(0, 4, -7, 10, 8, 12, 0, 12);
      for (const s of [-1, 1])
        for (let i = 0; i < 4; i++)
          b(s * 9, 7, i - 1.5, 16, 2, 2, 18, 0, 0, {
            origin: [s * 1.5, 8, i - 1.5],
            y: -s * (i - 1.5) * 26,
            z: -s * 27,
          });
    });
  for (const id of ["chest", "trapped_chest", "ender_chest"])
    model(
      id,
      "chest/" +
        { chest: "normal", trapped_chest: "trapped", ender_chest: "ender" }[id],
      64,
      64,
      (b) => {
        b(0, 0, 0, 14, 10, 14, 0, 19);
        b(0, 10, 0, 14, 5, 14, 0, 0);
        b(0, 8, 7, 2, 4, 1, 0, 0);
      },
      "block",
    );
  const signs = [-1, 1],
    rot = (x, y, z, axis, angle) => ({ axis, angle, origin: [x, y, z] });
  model("blaze", "blaze/blaze", 64, 32, (b) => {
    b(0, 12, 0, 8, 8, 8, 0, 0);
    for (let i = 0; i < 12; i++) {
      const j = Math.floor(i / 4),
        r = 9 - j * 2,
        a = i * 1.57 + j * 0.7;
      b(
        r * Math.sin(a),
        12 - j * 6 + Math.cos(i),
        r * Math.cos(a),
        2,
        8,
        2,
        0,
        16,
      );
    }
  });
  model("magma_cube", "slime/magmacube", 64, 64, (b) => {
    for (let i = 0; i < 8; i++)
      b(0, i, 0, 8, 1, 8, (i % 2) * 32, Math.floor(i / 2) * 9);
    b(0, 2, 0, 4, 4, 4, 24, 40);
  });
  model("wither", "wither/wither", 64, 64, (b) => {
    b(0, 18, 0, 8, 8, 8, 0, 0);
    b(0, 15, 0, 20, 3, 3, 0, 16);
    for (const d of signs) b(d * 8, 18, 0, 6, 6, 6, 32, 0);
    b(0, 6, 0, 3, 10, 3, 0, 22);
    for (let i = 0; i < 3; i++) b(0, 8 + i * 3, 0, 11, 2, 2, 24, 22);
    b(0, 0, -1, 3, 7, 3, 12, 22, 0, rot(0, 7, 0, "x", 18));
  });
  model("warden", "warden/warden", 128, 128, (b) => {
    b(0, 13, 0, 18, 21, 11, 0, 0);
    b(0, 34, 0, 16, 16, 10, 0, 32);
    for (const s of signs) {
      b(s * 5, 0, 0, 6, 13, 6, 76, s < 0 ? 48 : 76);
      b(s * 13, 7, 0, 8, 28, 8, s < 0 ? 44 : 0, s < 0 ? 50 : 58);
      b(s * 12, 40, 0, 10, 10, 0.01, 58, s < 0 ? 6 : 38);
    }
  });
  model("ender_dragon", "enderdragon/dragon", 256, 256, (b) => {
    b(0, 10, 0, 24, 24, 64, 0, 0);
    b(0, 23, 55, 16, 16, 16, 112, 30);
    b(0, 23, 69, 12, 5, 16, 176, 44);
    b(0, 19, 69, 12, 4, 16, 176, 65);
    for (let j = 0; j < 4; j++)
      b(0, 17 + j * 1.3, 30 + 6 * j, 10, 10, 10, 192, 104);
    for (let j = 0; j < 10; j++)
      b(0, 14 + j * 0.7, -34 - 7 * j, 10, 10, 10, 192, 104);
    for (const s of signs) {
      b(s * 5, 38, 53, 2, 6, 4, 0, 0);
      for (const z of [-20, 20]) {
        b(s * 12, 0, z, 9, 22, 9, 112, 104);
        b(s * 12, 0, z + 4, 10, 5, 16, 112, 136);
      }
      b(s * 38, 28, 14, 56, 8, 8, 112, 88, 0, rot(s * 10, 30, 14, "z", s * 25));
      b(
        s * 38,
        30,
        -15,
        56,
        0.05,
        56,
        -56,
        88,
        0,
        rot(s * 10, 30, 14, "z", s * 25),
      );
      b(
        s * 88,
        52,
        14,
        56,
        4,
        4,
        112,
        136,
        0,
        rot(s * 60, 54, 14, "z", -s * 32),
      );
      b(
        s * 88,
        54,
        -15,
        56,
        0.05,
        56,
        -56,
        144,
        0,
        rot(s * 60, 54, 14, "z", -s * 32),
      );
    }
  });
  model("iron_golem", "iron_golem/iron_golem", 128, 128, (b) => {
    b(0, 29, 1, 8, 10, 8, 0, 0);
    b(0, 29, 6, 2, 4, 2, 24, 0);
    b(0, 18, 0, 18, 12, 11, 0, 40);
    b(0, 15, 0, 9, 5, 6, 0, 70);
    for (const s of signs) {
      b(s * 11, 2, 0, 4, 30, 6, 60, 21);
      b(s * 4, 0, 0, 6, 16, 5, 60, 0);
    }
  });
  model("snow_golem", "snow_golem/snow_golem", 64, 64, (b) => {
    b(0, 0, 0, 12, 12, 12, 0, 36);
    b(0, 10, 0, 10, 10, 10, 0, 16);
    b(0, 19, 0, 8, 8, 8, 0, 0);
    for (const s of signs)
      b(s * 10, 15, 0, 12, 2, 2, 32, 0, 0, rot(s * 5, 15, 0, "z", s * 20));
  });
  for (const id of villagers) {
    const vill = id.includes("villager");
    model(
      id,
      (vill || id === "witch" ? id : "illager") + "/" + id,
      64,
      id === "witch" ? 128 : 64,
      (b) => {
        b(0, 24, 0, 8, 10, 8, 0, 0);
        b(0, 23, 5, 2, 4, 2, 24, 0);
        b(0, 12, 0, 8, 12, 6, 16, 20);
        b(0, 6, 0, 8, 18, 6, 0, 38, 0.4);
        for (const s of signs) {
          b(s * 2, 0, 0, 4, 12, 4, 0, 22);
          b(
            s * 6,
            vill ? 16 : 12,
            0,
            4,
            vill ? 8 : 12,
            4,
            vill || id === "witch" ? 44 : 40,
            vill || id === "witch" ? 22 : 46,
          );
        }

        if (vill) {
          b(0, 24, 0, 8, 10, 8, 32, 0, 0.49);
          b(0, 31, 0, 16, 0.02, 16, 15, 48);
          for (const s of signs) b(s * 6, 12, 0, 4, 4, 4, 0, 0);
          for (const s of signs)
            b(
              s * 5.95,
              15.4,
              2.4,
              4,
              8,
              4,
              44,
              22,
              0,
              rot(s * 5.95, 19.4, 2.4, "x", -43),
            );
          b(0, 15, 4.4, 8, 4, 4, 40, 38, 0, rot(0, 17, 4.4, "x", -43));
        }
        if (id === "witch") {
          b(0, 33, 0, 10, 2, 10, 0, 64);
          b(0, 35, 0, 7, 4, 7, 0, 76);
          b(0, 39, 0, 4, 4, 4, 0, 87);
          b(0, 43, 0, 1, 2, 1, 0, 95);
        }
      },
    );
  }
  for (const id of piglins)
    model(id, "piglin/" + id, 64, 64, (b) => {
      b(0, 24, 0, 10, 8, 8, 0, 0);
      b(0, 25, 5, 4, 4, 2, 31, 1);
      b(0, 12, 0, 8, 12, 4, 16, 16);
      for (const s of signs) {
        b(s * 6, 27, 0, 1, 5, 4, 39, 6, 0, rot(s * 5, 32, 0, "z", s * 29));
        b(s * 2, 0, 0, 4, 12, 4, 0, 16);
        b(s * 6, 12, 0, 4, 12, 4, 40, 16);
      }
    });
  for (const id of ["squid", "glow_squid"])
    model(id, "squid/" + id, 64, 32, (b) => {
      b(0, 16, 0, 12, 16, 12, 0, 0);
      for (let i = 0; i < 8; i++) {
        const a = i * 0.785;
        b(5 * Math.cos(a), 0, 5 * Math.sin(a), 2, 18, 2, 48, 0);
      }
    });
  for (const id of ["guardian", "elder_guardian"])
    model(
      id,
      "guardian/" + (id === "guardian" ? id : "guardian_elder"),
      64,
      64,
      (b) => {
        b(0, 2, 0, 12, 12, 16, 0, 0);
        b(0, 7, 8, 2, 2, 1, 8, 0);
        for (const s of signs) {
          b(7 * s, 2, 0, 2, 12, 12, 0, 28);
          b(0, 7 * s + 7, 0, 12, 2, 12, 16, 40);
          for (const z of [-4, 4])
            b(8 * s, 5, z, 2, 9, 2, 0, 0, 0, rot(s * 8, 8, z, "z", s * 75));
        }
        b(0, 6, -11, 4, 4, 8, 40, 0);
        b(0, 6, -17, 3, 3, 7, 0, 54);
      },
    );
  for (const id of ["silverfish", "endermite"])
    model(id, id + "/" + id, 64, 32, (b) => {
      let z = 6;
      const parts =
        id === "silverfish"
          ? [
              [3, 2, 2, 0, 0],
              [4, 3, 2, 0, 4],
              [6, 4, 3, 0, 9],
              [3, 3, 3, 0, 16],
              [2, 2, 3, 0, 22],
              [2, 1, 2, 11, 0],
              [1, 1, 2, 13, 4],
            ]
          : [
              [4, 3, 2, 0, 0],
              [6, 4, 5, 0, 5],
              [3, 3, 1, 0, 14],
              [1, 2, 1, 0, 18],
            ];
      for (const [w, h, d, u, v] of parts) {
        b(0, 0, z - d / 2, w, h, d, u, v);
        z -= d;
      }
    });
  model("shulker", "shulker/shulker", 64, 64, (b) => {
    b(0, 0, 0, 16, 8, 16, 0, 28);
    b(0, 6, 0, 6, 6, 6, 0, 52);
    b(0, 11, 0, 16, 12, 16, 0, 0);
  });
  for (const id of ["allay", "vex"])
    model(id, (id === "vex" ? "illager/" : "allay/") + id, 32, 32, (b) => {
      b(0, 5, 0, 5, 5, 5, 0, 0);
      b(0, 2, 0, 3, 3, 2, 0, 10);
      b(0, 0.1, 0, 3, 4, 2, 0, 16, 0.15);
      for (const s of signs) {
        b(2 * s, 1, 0, 1, 4, 2, 23, 0);
        b(4 * s, 0, -1, 8, 5, 0.01, 16, 22, 0, rot(0, 4, 0, "y", s * 35));
      }
    });
  model("bat", "bat/bat", 32, 32, (b) => {
    b(0, 2, 0, 3, 5, 2, 0, 0);
    b(0, 6, 1, 4, 3, 4, 0, 5);
    for (const sign of signs) {
      b(sign * 1.5, 9, 1, 3, 4, 1, 0, 15);
      b(
        sign * 5,
        3,
        0,
        8,
        7,
        0.01,
        sign < 0 ? 12 : 20,
        8,
        0,
        rot(0, 6, 0, "z", sign * 14),
      );
      b(sign * 10, 5, 0, 6, 8, 0.01, sign < 0 ? 16 : 22, 0);
    }
  });
  model("bee", "bee/bee", 64, 64, (b) => {
    b(0, 3, 0, 7, 7, 10, 0, 0);
    for (const s of signs) {
      b(s * 2, 9, 4, 1, 3, 2, 2, 0);
      b(s * 5, 10, 0, 9, 0.01, 6, 0, 18, 0, rot(s * 1, 10, 0, "z", s * 23));
    }
    for (let i = -1; i <= 1; i++) b(0, 1, i * 3, 5, 2, 0.1, 26, 1);
  });
  for (const id of ["pig", "cow", "mooshroom", "sheep"]) {
    const cow = id === "cow" || id === "mooshroom",
      pig = id === "pig",
      sheep = id === "sheep",
      height = pig ? 6 : 12;
    const tex = cow
      ? id === "cow"
        ? "cow/cow_temperate"
        : "cow/mooshroom_red"
      : pig
        ? "pig/pig_temperate"
        : "sheep/sheep";
    model(id, tex, 64, sheep ? 32 : 64, (b) => {
      const pivot = height + (cow ? 4.7 : sheep ? 2.75 : 3.75);
      const angle = rot(0, pivot, 0, "x", -90);
      b(
        0,
        height + (pig ? 1 : 2),
        8,
        sheep ? 6 : 8,
        sheep ? 6 : 8,
        cow ? 6 : 8,
        0,
        0,
      );
      b(
        0,
        pivot - (cow ? 9 : 8),
        0,
        cow ? 12 : sheep ? 8 : 10,
        cow ? 18 : 16,
        cow ? 10 : sheep ? 6 : 8,
        cow ? 18 : 28,
        cow ? 4 : 8,
        0,
        angle,
      );
      if (pig) b(0, 8, 12.4, 4, 3, 1, 16, 16);
      for (const s of signs) {
        for (const z of [-5, 5])
          b((sheep ? 2 : 3) * s, 0, z, 4, height, 4, 0, 16);
        if (cow) b(4 * s, 21, 8, 1, 3, 1, 22, 0);
      }
      if (sheep) {
        b(0, 14, 7, 6, 6, 6, 0, 0, 0.6);
        b(0, pivot - 8, 0, 8, 16, 6, 28, 8, 1.65, angle);
        for (const s of signs)
          for (const z of [-5, 5]) b(2 * s, 6, z, 4, 6, 4, 0, 16, 0.48);
      }
    });
  }
  model("chicken", "chicken/chicken_temperate", 64, 32, (b) => {
    b(0, 8, 4, 4, 6, 3, 0, 0);
    b(0, 10, 6, 4, 2, 2, 14, 0);
    b(0, 8, 6, 2, 2, 2, 14, 4);
    b(0, 4, 0, 6, 8, 6, 0, 9, 0, rot(0, 8, 0, "x", -90));
    for (const s of signs) {
      b(2 * s, 0, 0, 3, 5, 3, 26, 0);
      b(3 * s, 5, 0, 1, 4, 6, 24, 13);
    }
  });
  for (const id of ["wolf", "fox", "cat", "ocelot"]) {
    const wolf = id === "wolf",
      cat = id === "cat" || id === "ocelot",
      fox = id === "fox";
    model(
      id,
      cat ? (id === "cat" ? "cat/cat_tabby" : "cat/ocelot") : id + "/" + id,
      fox ? 48 : 64,
      32,
      (b) => {
        const height = wolf ? 8 : 6;
        b(
          0,
          height,
          7,
          cat ? 5 : fox ? 8 : 6,
          cat ? 4 : 6,
          cat ? 5 : fox ? 6 : 4,
          fox ? 1 : 0,
          fox ? 5 : 0,
        );
        b(
          0,
          height + 1,
          10,
          cat ? 3 : 4,
          cat ? 2 : 3,
          cat ? 2 : 4,
          fox ? 6 : 0,
          fox ? 18 : cat ? 24 : 10,
        );
        const pivot = height + (cat ? 2.6 : fox ? 2.3 : 2.7),
          d = cat ? 16 : fox ? 11 : 9;
        b(
          0,
          pivot - d / 2,
          0,
          cat ? 4 : fox ? 8 : 6,
          d,
          cat ? 6 : fox ? 5 : 6,
          cat ? 20 : fox ? 24 : 18,
          fox ? 15 : cat ? 0 : 14,
          0,
          rot(0, pivot, 0, "x", -90),
        );
        if (wolf)
          b(0, pivot - 3, 3, 8, 6, 7, 21, 0, 0, rot(0, pivot, 3, "x", -90));
        for (const s of signs) {
          b(
            s * 2,
            height + (cat ? 4 : 6),
            7,
            2,
            2,
            1,
            cat ? 0 : fox ? 8 : 16,
            fox ? 1 : cat ? 10 : 14,
          );
          for (const z of [-4, 4])
            b(
              s * 2,
              0,
              z,
              2,
              height,
              2,
              fox ? 13 : 0,
              fox ? 24 : cat ? 13 : 18,
            );
        }
        b(
          0,
          height - 4,
          -6,
          cat ? 1 : fox ? 4 : 2,
          8,
          cat ? 1 : fox ? 5 : 2,
          fox ? 30 : cat ? 0 : 9,
          fox ? 0 : cat ? 15 : 18,
          0,
          rot(0, height + 4, -6, "x", 55),
        );
      },
    );
  }
  model(
    "shield",
    "shield/shield_base_nopattern",
    64,
    64,
    (b) => {
      b(0, 0, 0, 12, 22, 1, 0, 0);
      b(0, 8, -3, 2, 6, 6, 26, 0);
    },
    "item",
  );
  model(
    "trident",
    "trident/trident",
    32,
    32,
    (b) => {
      b(0, 0, 0, 1, 25, 1, 0, 0);
      b(0, 25, 0, 3, 2, 1, 4, 0);
      for (const s of [-1, 0, 1]) b(s * 1.5, 26, 0, 1, 4, 1, 4, 3);
    },
    "item",
  );
  for (const id of Object.keys(vanilla).filter((k) =>
    k.endsWith("shulker_box"),
  )) {
    const item = id.slice(4),
      dye = item.replace(/_?shulker_box$/, "");
    model(
      item,
      "shulker/shulker" + (dye ? "_" + dye : ""),
      64,
      64,
      (b) => {
        b(0, 0, 0, 16, 8, 16, 0, 28);
        b(0, 4, 0, 16, 12, 16, 0, 0);
      },
      "block",
    );
  }
}

const villageJobs = [],
  villageSources = new Set();
const villageBiomes = [
  ["plains", "Равнины"],
  ["desert", "Пустыня"],
  ["jungle", "Джунгли"],
  ["savanna", "Саванна"],
  ["snow", "Снега"],
  ["swamp", "Болото"],
  ["taiga", "Тайга"],
];
const villageRanks = [
  ["stone", "Новичок"],
  ["iron", "Подмастерье"],
  ["gold", "Ремесленник"],
  ["emerald", "Эксперт"],
  ["diamond", "Мастер"],
];
const isResident = (m) =>
  ["van_mob_villager", "van_mob_zombie_villager"].includes(m.obj);
function villageIndex(p) {
  const names = [
    "none",
    ...Object.keys(p.Textures)
      .filter((k) => k.startsWith("entity/villager/profession/"))
      .map((k) => k.split("/")[3])
      .sort(),
  ];
  for (const k of Object.keys(p.Textures))
    if (/^entity\/(zombie_)?villager\//.test(k)) villageSources.add(k);
  villageJobs.length = 0;
  for (const id of names) {
    const t = "entity.minecraft.villager." + id;
    villageJobs.push([id, p.Ru?.[t] || p.En[t] || id]);
  }
  for (const v of ["van_mob_villager", "van_mob_zombie_villager"])
    if (vanilla[v])
      vanilla[v].keywords = villageJobs
        .flatMap(([k, n]) => [k, n, p.En["entity.minecraft.villager." + k]])
        .join(" ");
}
function villageValues(m) {
  const pick = (ls, key) => ls.find(([k]) => k === key)?.[0] || ls[0]?.[0];
  const profession = pick(villageJobs, m.profession);
  return {
    profession,
    armMode: m.armMode || "free",
    biome: pick(villageBiomes, m.biome),
    rank: ["nitwit", "none"].includes(profession)
      ? ""
      : pick(villageRanks, m.rank),
  };
}
function villagePanel(m, cast = false) {
  if (!isResident(m)) return "";
  const state = villageValues(m),
    { select } = stFields(state, "m");
  const html =
    select("profession", "Профессия", villageJobs) +
    stPair(
      select("biome", "Биом", villageBiomes),
      state.rank ? select("rank", "Уровень", villageRanks) : "",
    ) +
    select("armMode", "Без предмета", [
      ["free", "Жестикулировать"],
      ["folded", "Сложить руки"],
    ]);
  return cast ? html.replaceAll('data-st="m.', 'data-resident="') : html;
}
function villagerKey(m) {
  if (!isResident(m)) return m.obj;
  const { profession, biome, rank } = villageValues(m);
  return profession === "none" && biome === "plains"
    ? m.obj
    : [m.obj, profession, biome, rank].join("_");
}
async function villageSheet(m) {
  const item = vanilla[m.obj],
    { profession, biome, rank } = villageValues(m);
  const root = "entity/" + item.id + "/";
  const layers = [
    item.id,
    "type/" + biome,
    "profession/" + profession,
    "profession_level/" + rank,
  ];
  const c = document.createElement("canvas"),
    g = c.getContext("2d");
  c.width = c.height = 64;
  g.imageSmoothingEnabled = false;
  const images = await Promise.all(
    layers.map(async (name) => {
      if (!villageSources.has(root + name)) return null;
      const img = new Image();
      img.src = "vanilla/" + root + name;
      await img.decode();
      return img;
    }),
  );
  for (const [i, img] of images.entries()) {
    if (!img) continue;
    if (
      i === 2 &&
      [
        "farmer",
        "fisherman",
        "fletcher",
        "librarian",
        "shepherd",
        "butcher",
        "armorer",
      ].includes(profession)
    )
      g.clearRect(32, 0, 32, 19);
    g.drawImage(img, 0, 0, 64, 64);
  }
  return c.toDataURL();
}
async function ensurePerformer(m) {
  const key = villagerKey(m);
  if (m.obj === key || !vanilla[m.obj]) return ensureObj(m.obj);
  if (ForgeObjects.has(key)) return ForgeObjects.ensure(key);
  const item = vanilla[m.obj];
  return ForgeObjects.ensure(key, [
    item.name,
    item.group,
    { rig: "custom", skin: await villageSheet(m), custom: bodyParts(item) },
  ]);
}

function itemFilter(mode) {
  return (
    '<input type="search" data-item-filter="' +
    mode +
    '" placeholder="' +
    (mode === "hand" ? "Поиск предмета для руки" : "Поиск падающего предмета") +
    '">'
  );
}
document.addEventListener(
  "input",
  (e) => {
    const field = e.target.dataset.itemFilter;
    if (!field) return;
    const list = e.target.nextElementSibling?.querySelector("select");
    if (!list) return;
    const q = e.target.value;
    let count = 0;
    for (const option of list.options) {
      const match = !option.value || vanillaMatch(option.value, q);
      option.hidden = !match;
      if (match && option.value) count++;
    }
    list.options[0].textContent = !q
      ? "Пусто"
      : count
        ? "Найдено · " + count
        : "Нет совпадений";
    e.stopPropagation();
  },
  true,
);

async function performerTexture(item) {
  const base = item.maps["#body"][0];
  if (!item.layers?.length) return base;
  const c = document.createElement("canvas"),
    g = c.getContext("2d");
  for (const [i, url] of [base, ...item.layers].entries()) {
    const img = new Image();
    img.src = url;
    await img.decode();
    if (i === 0) {
      c.width = img.width;
      c.height = img.height;
    }
    g.drawImage(img, 0, 0);
  }
  return c.toDataURL();
}
let motionCatalogObserver;
function motionPreviews() {
  motionCatalogObserver?.disconnect();
  const root = $(".moTiles");
  if (!root) return;
  const obs = (motionCatalogObserver = new IntersectionObserver(
    (entries) => {
      for (const en of entries)
        if (en.isIntersecting) {
          const target = en.target,
            k = target.dataset.a.slice(8);
          obs.unobserve(target);
          if (!target.isConnected || !vanilla[k] || mcThumb(k)) continue;
          newPreview(k, 152)
            .then(() => {
              if (target.isConnected && mcThumb(k)) {
                const img = new Image();
                img.src = mcThumb(k);
                img.alt = "";
                target.firstElementChild.replaceWith(img);
              }
            })
            .catch(() => {});
        }
    },
    { root, rootMargin: "80px" },
  ));
  for (const card of root.querySelectorAll(".assetTile")) obs.observe(card);
}
