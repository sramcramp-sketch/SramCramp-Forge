"use strict";
const packNames = new Map();
function groupFor(key) {
  if (key.includes(":block/") || key.includes(":blocks/")) return "Блоки";
  const file = key.split("/").pop();
  for (let [word, group] of [
    ["totem", "Тотемы"],
    ["sword", "Мечи"],
    ["pickaxe", "Кирки"],
    ["axe", "Топоры"],
    ["spear", "Копья"],
    ["trident", "Копья"],
    ["mace", "Булавы"],
    ["bow", "Луки"],
    ["helmet", "Броня"],
    ["leggings", "Броня"],
    ["boots", "Броня"],
    ["chestplate", "Броня"],
    ["potion", "Зелья"],
  ])
    if (file.includes(word)) return group;
  return "Предметы";
}
function cubeOK(e) {
  const vec = (a, n) =>
    Array.isArray(a) &&
    a.length === n &&
    a.every((k) => Number.isFinite(k) && Math.abs(k) < 4096);
  if (
    !e ||
    !vec(e.from, 3) ||
    !vec(e.to, 3) ||
    !e.faces ||
    typeof e.faces !== "object"
  )
    return false;
  if (
    e.rotation &&
    (!vec(e.rotation.origin || [8, 8, 8], 3) ||
      !vec(
        ["angle", "x", "y", "z"].map((k) => e.rotation[k] ?? 0),
        4,
      ))
  )
    return false;
  const faces = Object.values(e.faces);
  return (
    faces.length > 0 &&
    faces.length <= 6 &&
    faces.every(
      (f) =>
        f &&
        typeof f.texture === "string" &&
        f.texture.length <= 220 &&
        (!f.uv || vec(f.uv, 4)) &&
        [0, 90, 180, 270].includes(f.rotation ?? 0),
    )
  );
}
async function mcReadPack(id) {
  if (!/^[a-f0-9]{24}$/.test(id) || packNames.has(id)) return;
  const prefix = "collection/" + id + "/",
    r = await fetch(prefix + "index.json");
  if (!r.ok) throw Error("Не удалось открыть коллекцию");
  const p = await r.json(),
    sheets = new Map(),
    adds = {},
    byKey = new Map();
  const asset = (s) => (s.includes(":") ? s : "minecraft:" + s);
  const title = (path) => {
    const [ns, rest] = path.split(":"),
      parts = rest.split("/"),
      file = parts.at(-1),
      type = parts[0].startsWith("block") ? "block" : "item";
    return (
      p.lang[type + "." + ns + "." + file] ||
      p.lang["block." + ns + "." + file] ||
      file.replaceAll("_", " ").replace(/^./, (s) => s.toUpperCase())
    );
  };
  const base = (path) => ({
    pack: p.name,
    imported: id,
    name: title(path),
    group: groupFor(path),
    path,
  });
  for (let [i, s] of p.sheets.entries()) {
    if (!/^[a-f0-9]{16}\.png$/.test(s.file)) continue;
    const src = prefix + s.file,
      pair = [src, s.period || 0],
      key = "local_" + id + "_" + i;
    sheets.set(s.path, pair);
    if (s.path.includes(":entity/")) continue;
    byKey.set(s.path, key);
    adds[key] = {
      ...base(s.path),
      sprite: pair,
      thumb: src,
      angles: groupFor(s.path) === "Блоки" ? [-32, 24, 0] : [0, 0, 0],
    };
  }
  let k = 0;
  for (const path of Object.keys(p.models).sort()) {
    const key = "local_" + id + "_m" + k++,
      chain = [],
      seen = new Set();
    let pos = path;
    while (pos && p.models[pos] && !seen.has(pos) && chain.length < 14) {
      seen.add(pos);
      const m = p.models[pos];
      chain.unshift(m);
      pos = m.parent && asset(m.parent);
    }
    const def = Object.assign(Object.create(null), ...chain);
    if (
      !Array.isArray(def.elements) ||
      !def.elements.length ||
      def.elements.length > 640 ||
      !def.elements.every(cubeOK)
    )
      continue;
    const tex = Object.assign(
        Object.create(null),
        ...chain.map((o) => o.textures),
      ),
      maps = Object.create(null);
    const lookup = (s) => {
      for (let j = 0; j < 20 && s?.startsWith("#"); j++) s = tex[s.slice(1)];
      return typeof s === "string" && sheets.get(asset(s));
    };
    let missing = false;
    for (const e of def.elements)
      for (const f of Object.values(e.faces)) {
        const pair = lookup(f.texture);
        if (pair) maps[f.texture] = pair;
        else missing = true;
      }
    if (missing || !Object.keys(maps).length || Object.keys(maps).length > 32)
      continue;
    adds[key] = { ...base(path), elements: def.elements, maps };
    if (byKey.has(path)) adds[byKey.get(path)].name += " · PNG";
  }
  if (!Object.keys(adds).length)
    throw Error("Нужны текстуры предметов, блоков или модель с геометрией");
  Object.assign(mcCustom, adds);
  packNames.set(id, p.name);
}
async function mcReloadPacks() {
  const ids = await (await fetch("collection")).json();
  for (const id of ids || [])
    try {
      await mcReadPack(id);
    } catch (e) {
      console.warn("Pack", e.message);
    }
}
async function mcImportArchive(f) {
  if (!f) return;
  if (f.size > 384 * 1024 * 1024) return toast("Лимит архива 384 МБ");
  modal(
    "Собираю коллекцию",
    `<p>${esc(f.name)}</p><progress></progress><small>Проверяю PNG, координаты граней и подписи. Всё остаётся на компьютере.</small>`,
  );
  const r = await fetch("collection?name=" + encodeURIComponent(f.name), {
      method: "POST",
      body: f,
    }),
    id = await r.text();
  if (!r.ok) throw Error(id);
  await mcReadPack(id);
  if ($("#pop progress")) closePop();
  const keys = Object.keys(mcCustom).filter((k) => mcCustom[k].imported === id);
  vault.source = id;
  vault.group = "Все";
  vault.q = "";
  vault.pick =
    keys.find((k) => /totem_of_undying/.test(mcInfo(k).path)) || keys[0];
  vault.pose = null;
  vault.fx = null;
  if (page === "vault") render();
  toast("Открыто объектов · " + keys.length);
}
