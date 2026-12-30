"use strict";
// Java NBT, Sponge v2/v3 and Litematica. Read only data, never commands.
async function readBuild(file) {
  if (file.size > 32 * 1024 * 1024) throw Error("Архив больше 32 МБ");
  let raw = new Uint8Array(await file.arrayBuffer());
  if (raw[0] === 31 || raw[0] === 120) {
    const stream = file
      .stream()
      .pipeThrough(new DecompressionStream(raw[0] === 31 ? "gzip" : "deflate"));
    let chunks = [],
      size = 0;
    for await (const chunk of stream) {
      size += chunk.length;
      if (size > 64 * 1024 * 1024) throw Error("Слишком большой объём NBT");
      chunks.push(chunk);
    }
    raw = new Uint8Array(await new Blob(chunks).arrayBuffer());
  }
  const v = new DataView(raw.buffer),
    utf = new TextDecoder();
  let i = 0,
    budget = 3000000;
  const read = (name, n) => {
      i += n;
      return v["get" + name](i - n);
    },
    byte = () => read("Uint8", 1),
    int = () => read("Int32", 4),
    str = () => {
      let n = read("Uint16", 2);
      i += n;
      return utf.decode(raw.subarray(i - n, i));
    };
  function tag(t, d = 0) {
    if (--budget < 0 || d > 64) throw Error("Слишком сложная структура");
    switch (t) {
      case 1:
        return read("Int8", 1);
      case 2:
        return read("Int16", 2);
      case 3:
        return int();
      case 4:
        return read("BigUint64", 8);
      case 5:
        return read("Float32", 4);
      case 6:
        return read("Float64", 8);
      case 8:
        return str();
      case 10: {
        let o = Object.create(null),
          k;
        while ((k = byte())) {
          let name = str();
          o[name] = tag(k, d + 1);
        }
        return o;
      }
      case 7:
      case 9:
      case 11:
      case 12: {
        const typ = t === 9 ? byte() : t === 11 ? 3 : 4,
          n = int();
        if (n < 0 || n > raw.length || (t !== 7 && n > budget))
          throw Error("Некорректная длина NBT");
        if (t === 7) {
          i += n;
          return raw.subarray(i - n, i);
        }
        return Array.from({ length: n }, () => tag(typ, d + 1));
      }
      default:
        throw Error("Неподдерживаемый тег NBT");
    }
  }
  if (byte() !== 10)
    throw Error("Нужна структура Java NBT, Sponge или Litematica");
  str();
  const root = tag(10),
    s = root.Schematic || root,
    blocks = new Map();
  let total = 0;
  function add(x, y, z, state) {
    if (!state) throw Error("Повреждена палитра");
    const id =
      typeof state === "string"
        ? state
        : state.Name +
          "[" +
          Object.entries(state.Properties || {})
            .map(([k, v]) => k + "=" + v)
            .join(",") +
          "]";
    if (!/^[\w.:\-\/]+(\[[\w=,.\-:]*\])?$/.test(id))
      throw Error("Неверное имя блока");
    if (/^(minecraft:)?(air|cave_air|void_air|structure_void)(\[|$)/.test(id))
      return;
    if (![x, y, z].every(Number.isInteger))
      throw Error("Некорректные координаты");
    blocks.set([x, y, z].join(","), [
      x,
      y,
      z,
      id.replace(/^minecraft:/, "").replace(/\[\]$/, ""),
    ]);
    if (blocks.size > 50000)
      throw Error("Выдели фрагмент до 50 000 непустых блоков");
  }
  function grid(w, h, l, fn) {
    total += w * h * l;
    if (
      !Number.isSafeInteger(total) ||
      total > 4000000 ||
      Math.min(w, h, l) < 1
    )
      throw Error("Слишком большая область");
    for (let j = 0; j < w * h * l; j++)
      fn(j, j % w, Math.floor(j / w / l), Math.floor(j / w) % l);
  }
  if (Array.isArray(s.blocks)) {
    const pal = s.palette || s.palettes?.[0];
    for (const b of s.blocks) add(...b.pos, pal[b.state]);
  } else if (s.Regions) {
    for (const r of Object.values(s.Regions)) {
      const p = r.BlockStatePalette,
        siz = r.Size,
        origin = r.Position,
        bits = BigInt(Math.max(2, Math.ceil(Math.log2(p.length)))),
        mask = (1n << bits) - 1n;
      const xyz = ["x", "y", "z"],
        off = xyz.map((k) => origin[k] + Math.min(0, siz[k] + 1));
      grid(...xyz.map((k) => Math.abs(siz[k])), (j, x, y, z) => {
        let bit = BigInt(j) * bits,
          a = Number(bit / 64n),
          b = bit % 64n;
        let index = Number(
          ((r.BlockStates[a] >> b) |
            ((r.BlockStates[a + 1] || 0n) << (64n - b))) &
            mask,
        );
        add(x + off[0], y + off[1], z + off[2], p[index]);
      });
    }
  } else {
    const data = s.Blocks?.Data || s.BlockData,
      pal = s.Blocks?.Palette || s.Palette;
    if (!pal || !data)
      throw Error("Поддерживаются Java .nbt, .schem v2/v3 и .litematic");
    const list = new Map(Object.entries(pal).map(([k, n]) => [n, k]));
    let pos = 0;
    grid(s.Width, s.Height, s.Length, (_, x, y, z) => {
      let n = 0,
        a,
        shift = 0;
      do {
        if (pos >= data.length || shift > 28) throw Error("Ошибка индекса");
        a = data[pos++];
        n |= (a & 127) << shift;
        shift += 7;
      } while (a & 128);
      add(x, y, z, list.get(n));
    });
  }
  if (!blocks.size) throw Error("В структуре нет блоков");
  const rows = [...blocks.values()],
    min = [0, 1, 2].map((k) => Math.min(...rows.map((r) => r[k]))),
    dims = min.map((n, k) => Math.max(...rows.map((r) => r[k])) - n + 1);
  if (Math.max(...dims) > 4096)
    throw Error("Слишком большой разброс координат");
  const palette = [...new Set(rows.map((r) => r[3]))],
    ids = new Map(palette.map((k, i) => [k, i]));
  if (palette.length > 2048) throw Error("Палитра больше 2048 состояний");
  return {
    name: file.name,
    dims,
    palette,
    rows: rows.map(([x, y, z, id]) => [
      x - min[0] - (dims[0] - 1) / 2,
      y - min[1],
      z - min[2] - (dims[2] - 1) / 2,
      ids.get(id),
    ]),
  };
}
