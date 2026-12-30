"use strict";
// Geometry and art sources are separate from draft designs. A layer holds only a stable key.
const mcFiles = new Map(),
  mcTex = new Map(),
  mcCustom = {},
  mcPersonal = {},
  mcPreview = new Map();
const craftAll = () => ({ ...vanilla, ...mcPersonal, ...mcCustom, ...javaObjects });
const mcInfo = (key) =>
  vanilla[key] || vanilla[legacyVanilla[key]] || (Object.hasOwn(javaObjects, key)
    ? javaObjects[key]
    : Object.hasOwn(mcPersonal, key)
      ? mcPersonal[key]
      : Object.hasOwn(mcCustom, key)
        ? mcCustom[key]
        : null);
const mcRow = (key) => {
  let entry = mcInfo(key);
  return entry && [entry.name, entry.group];
};
function personalPixels(csv) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 16;
  const g = canvas.getContext("2d"),
    im = g.createImageData(16, 16);
  csv.split(",").forEach((hex, j) => {
    if (!/^[a-f0-9]{6}$/i.test(hex)) return;
    let n = parseInt(hex, 16);
    im.data.set([n >> 16, (n >> 8) & 255, n & 255, 255], j * 4);
  });
  g.putImageData(im, 0, 0);
  return canvas.toDataURL();
}
async function mcLoad() {
  try { await loadVanilla() } catch(e){ console.warn("Minecraft", e) }
  try {
    const raw = await (await fetch("personal")).text();
    if (raw) {
      const data = JSON.parse(
        new TextDecoder().decode(
          Uint8Array.from(atob(raw), (c) => c.charCodeAt(0)),
        ),
      );
      for (let [
        key,
        [name, colors, group = "Мечи", resolution = "16 × 16", info = {}],
      ] of Object.entries(data))
        mcPersonal[key] = {
          name,
          group,
          resolution,
          ...info,
          src: colors.startsWith("data:image/")
            ? colors
            : personalPixels(colors),
          personal: true,
          angles: [0, 0, 0],
        };
    }
  } catch (e) {
    console.warn("Personal assets", e);
  }
  try {
    moSkin = await (await fetch("skin")).text();
    moSkinRead = true;
    if (typeof mcReloadPacks === "function") await mcReloadPacks();
  } catch (e) {
    console.warn("Optional catalog", e);
  }
}
const mcSkin = () =>
  db.ownSkin || (moSkin ? "data:image/webp;base64," + moSkin : "");
async function mcTexture(tag) {
  if (tag === "skin") {
    const data = mcSkin();
    if (!data) throw Error("Для этого тотема выбери свой скин 64×64");
    return data;
  }
  if (tag.startsWith("vanilla/") || tag.startsWith("collection/")) return tag;
  if (mcTex.has(tag)) return mcTex.get(tag);
  const [offset, length] = javaTextures[tag],
    chunks = [];
  const chunk = 1 << 20;
  for (let a = offset; a < offset + length;) {
    const i = Math.floor(a / chunk),
      p = a % chunk,
      part = Math.min(length + offset - a, chunk - p);
    if (!mcFiles.has(i))
      mcFiles.set(
        i,
        fetch("java-assets-" + i + ".bin").then(async (r) => {
          if (!r.ok) throw Error("Пакет моделей недоступен");
          return r.arrayBuffer();
        }),
      );
    chunks.push(new Uint8Array(await mcFiles.get(i), p, part));
    a += part;
  }
  const url = URL.createObjectURL(new Blob(chunks, { type: "image/png" }));
  mcTex.set(tag, url);
  return url;
}
async function mcEnsure(key) {
  const item = mcInfo(key);
  if (!item) throw Error("Загрузи нужный ресурс-пак");
  let node;
  if(humanoid(legacyVanilla[key]||key)){
   const custom=bodyParts(item);
   node={rig:custom?"custom":/zombie|husk|drowned|frostbite/.test(item.id)?"zombie":"skeleton",skin:isResident({obj:key})?await villageSheet({obj:key}):await performerTexture(item),custom};
  } else if (item.cube) {
    const sides = ["east", "west", "up", "down", "south", "north"];
    const textures = ["#right", "#right", "#top", "#top", "#left", "#left"];
    const faces = Object.fromEntries(
      sides.map((s, i) => [s, { texture: textures[i] }]),
    );
    const sources = Object.fromEntries(
      ["#top", "#left", "#right"].map((k, i) => [k, { url: item.cube[i] }]),
    );
    node = {
      elements: [{ from: [0, 0, 0], to: [16, 16, 16], faces }],
      sources,
    };
  } else if (item.elements) {
    const sources = {};
    await Promise.all(
      Object.entries(item.maps).map(async ([name, [tag, period]]) => {
        sources[name] = {
          url: await mcTexture(tag),
          period,translucent:name==="#shell",
          tint:item.vanilla&&/grass_block_top|grass_block_side_overlay|leaves|grass_bottom|grass_top|short_grass|fern|vine/.test(tag)?0x8db952:null,
          glow: item.group === "Булавы" && !!period,
        };
      }),
    );
    node = {
      elements: item.elements, mob:key.startsWith("van_mob_")?item.id:"",
      sources,
      front:
        item.front ??
        (key === "mc_mini" || key === "mc_doll" || key === "mc_plush"
          ? 180
          : key.startsWith("mc7_")
            ? 90
            : 0),
    };
  } else {
    const uri = item.src || (await mcTexture(item.sprite[0]));
    node = {
      src: uri,
      block: item.group === "Блоки" && !item.vanilla,
      period: item.sprite?.[1] || 0,
    };
  }
  return ForgeObjects.ensure(key, [item.name, item.group, node]);
}
function mcResetSkin() {
  for (let [key, a] of Object.entries(javaObjects))
    if (a.skin) {
      ForgeObjects.reset(key);
      mcPreview.delete(key);
    }
}
function craftResetPose(m) {
  const row = mcInfo(m.obj);
  if (!row) return;
  [m.yaw, m.tilt, m.roll] = row.angles || [-14, 6, 0];
  if (row.elements && ["Мечи", "Копья"].includes(row.group)) m.roll = -32;
  if (row.group === "Кирки" || row.group === "Топоры") m.roll = -35;
  if (row.personal) {
    m.yaw = row.cube ? -45 : 0;
    m.tilt = row.cube ? 26 : 0;
    m.roll = 0;
  }
}
function mcThumb(key) {
  const a = mcInfo(key);
  if (!a) return (typeof modelThumbs !== "undefined" && modelThumbs[key]) || "";
  return (
    mcPreview.get(key) ||
    a.thumb ||
    (!a.vanilla && typeof mcThumbs !== "undefined" && mcThumbs[key]) ||
    a.src ||
    ""
  );
}
async function newPreview(key, size = 160, time = 0.22) {
  const a = mcInfo(key);
  await ensureObj(key);
  const d = { obj: key };
  craftResetPose(d);
  const image = ForgeObjects.render(
    key,
    time,
    (d.yaw * Math.PI) / 180,
    (d.tilt * Math.PI) / 180,
    (d.roll * Math.PI) / 180,
    0,
    size,
  );
  if (!image) throw Error("Не удалось получить миниатюру");
  const uri = image.toDataURL("image/webp", 0.96);
  mcPreview.set(key, uri);
  return uri;
}
function mcSource(key) {
  if (Object.hasOwn(emblems, key))
    return {
      author: "SramCramp Forge",
      title: emblems[key][0],
      license: "Модель Forge",
    };
  const a = mcInfo(key);
  if (a) {
    if(a.vanilla) return {author:"Minecraft "+gameVersion, title:a.name, license:"Локальный клиент"};
    if (a.personal)
      return {
        author: "Личный материал",
        title: "Твой снимок экрана · " + a.resolution,
        license: "Локально",
      };
    if (a.imported)
      return { author: "Твой файл", title: a.pack, license: "Локально" };
    return javaArtists[a.author];
  }
  if (key === "skin")
    return {
      author: "Твой скин",
      title: "Личная развёртка 64×64",
      license: "Локально",
    };
  if (db.customArt?.[key])
    return {
      author: "Твой файл",
      title: db.customArt[key].name,
      license: "Локально",
    };
  if (key === "mace")
    return {
      author: "Lorc",
      title: "Spiked mace",
      license: "CC BY 3.0",
      page: "https://game-icons.net/1x1/lorc/spiked-mace.html",
    };
  if (
    typeof models3D[key]?.[2] === "number" ||
    [
      "shield",
      "staff",
      "spear",
      "potion_red",
      "potion_blue",
      "flame_sword",
    ].includes(key)
  )
    return {
      author: "Netforge",
      title: "Quaternius, Kenney и другие",
      license: "CC0-1.0",
      page: "https://www.npmjs.com/package/@netforge/asset-library-files/v/0.2.0",
    };
  return {
    title: "VoxeLibre · Pixel Perfection",
    author: "XSSheep и сообщество",
    license: "CC BY-SA 3.0",
    page: "https://github.com/VoxeLibre/VoxeLibre/tree/4492ce6ff8d856daa4567abe2ea689f4e7a39842/textures",
  };
}
