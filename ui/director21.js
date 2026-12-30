"use strict";
// This layer is independent of the UI. A proposal is executed on a private copy.
// Commands address tracks in their current order. No commands can access files.
const Director21 = (() => {
  const clone = structuredClone;
  const duration = (c) =>
    Math.max(1, Math.round((c.freeze || (c.b - c.a) / c.speed) * 30)) / 30;
  const fail = (m) => {
    throw Error(m);
  };
  function number(x, l, h) {
    if (typeof x !== "number" || !Number.isFinite(x) || x < l || x > h)
      fail("Число вне диапазона " + l + "…" + h);
    return x;
  }
  function split(c, t) {
    if (t < 1 / 30 || t > duration(c) - 1 / 30 + 0.00001)
      fail("Разрез за границами клипа");
    if (c.freeze)
      return [
        { ...c, freeze: t },
        { ...c, freeze: duration(c) - t },
      ];
    const edge = c.a + t * c.speed;
    return [
      { ...c, b: edge },
      { ...c, a: edge },
    ];
  }
  function trimPauses(c, captions) {
    if (c.freeze) return [c];
    const list = [];
    for (const row of captions || []) {
      const a = Math.max(c.a, row.a - 0.14),
        b = Math.min(c.b, row.b + 0.18);
      if (b - a < 0.05) continue;
      if (list.length && list.at(-1).b + 0.22 >= a)
        list.at(-1).b = Math.max(list.at(-1).b, b);
      else list.push({ ...c, a, b });
    }
    if (!list.length) fail("Для удаления пауз нужна расшифровка клипа");
    return list;
  }
  function run(draft, steps, media) {
    const e = draft.edit;
    for (const cmd of steps) {
      const { op, track, index, src, a, b, text } = cmd;
      const source = media.get(src);
      const v = String(text || "").trim();
      const needSource = () => source || fail("Неизвестный источник " + src);
      const short = () => v.slice(0, 240) || fail("Нет текста");
      const bool = () => !!number(a, 0, 1);
      if (op === "marker") {
        draft.markers.push({ name: short(), at: number(a, 0, 21600) });
        continue;
      }
      if (op === "caption") {
        const m = needSource();
        number(a, 0, m.duration);
        number(b, a + 0.001, m.duration);
        const rows = (e.captions[m.id] ??= []);
        const row = { a, b, text: short() };
        if (index > 0) {
          if (!rows[index - 1]) fail("Неизвестная реплика");
          rows[index - 1] = row;
        } else rows.push(row);
        rows.sort((a, b) => a.a - b.a);
        e.subs = true;
        continue;
      }
      if (op === "format") {
        if (!["wide", "vertical", "square"].includes(v))
          fail("Неизвестный формат");
        e.format = v;
        continue;
      }
      if (["hd", "fit", "subs"].includes(op)) {
        e[op] = bool();
        continue;
      }
      if (op === "export") {
        if (v && !["wide", "vertical", "square"].includes(v))
          fail("Неверный формат экспорта");
        const fmt = v || e.format;
        if (!draft.exports.includes(fmt)) draft.exports.push(fmt);
        continue;
      }
      if (op === "title") {
        e.titles.push({
          at: number(a, 0, 21600),
          duration: number(b, 0.05, 21600),
          text: short(),
        });
        continue;
      }
      if (op === "append") {
        const m = needSource();
        number(a, 0, m.kind === "image" ? 3600 : m.duration);
        number(b, a + 0.049, m.kind === "image" ? 3600 : m.duration);
        const item = { src: m.id, a, b, volume: 1, fade: 0 };
        if (m.kind === "audio") e.audio.push({ ...item, at: 0, duck: false });
        else
          e.clips.push({
            ...item,
            zoom: 1,
            speed: 1,
            freeze: 0,
            x: 0.5,
            look: "normal",
            why: v.slice(0, 240),
          });
        continue;
      }
      const rows =
        track === "markers"
          ? draft.markers
          : track === "captions"
            ? (e.captions[needSource().id] ??= [])
            : ["audio", "titles", "clips"].includes(track)
              ? e[track]
              : null;
      if (!rows) fail("Укажи дорожку");
      if (op === "clear") {
        rows.length = 0;
        continue;
      }
      if (op === "reverse" && track === "clips") {
        rows.reverse();
        continue;
      }
      if (!Number.isInteger(index) || index < 0 || index > rows.length)
        fail("Неизвестный номер элемента");
      if (
        index === 0 &&
        ![
          "speed",
          "volume",
          "zoom",
          "look",
          "fade",
          "duck",
          "pauses",
          "shift",
        ].includes(op)
      )
        fail("Нужен номер элемента");
      if (!rows.length) fail("Дорожка пуста");
      const indexes = index ? [index - 1] : rows.map((_, i) => i).reverse();
      for (const i of indexes) {
        const c = rows[i],
          video = track === "clips",
          sound = track === "audio",
          timed = "at" in c;
        if (op === "delete") rows.splice(i, 1);
        else if (op === "duplicate") rows.splice(i + 1, 0, clone(c));
        else if (op === "move" && video && Number.isInteger(a))
          rows.splice(number(a, 1, rows.length) - 1, 0, rows.splice(i, 1)[0]);
        else if (op === "move" && timed) c.at = number(a, 0, 21600);
        else if (op === "shift" && timed) c.at = number(c.at + a, 0, 21600);
        else if (op === "trim" && (video || sound)) {
          const m = [...media.values()].find((m) => m.id === c.src);
          if (!m) fail("Нет файла");
          const max = m.kind === "image" ? 3600 : m.duration;
          c.a = number(a, 0, max);
          c.b = number(b, a + 0.049, max);
        } else if (op === "split" && video)
          rows.splice(i, 1, ...split(c, Math.round(a * 30) / 30));
        else if (op === "speed" && video) c.speed = number(a, 0.25, 4);
        else if (op === "volume" && (video || sound))
          c.volume = number(a, 0, 1);
        else if (op === "fade" && (video || sound)) c.fade = number(a, 0, 5);
        else if (op === "duck" && sound) c.duck = bool();
        else if (op === "freeze" && video) c.freeze = number(a, 0, 60);
        else if (op === "zoom" && video) {
          c.zoom = number(a, 1, 3);
          c.x = number(b, 0, 1);
        } else if (
          op === "look" &&
          video &&
          ["normal", "mono", "warm", "cool", "contrast"].includes(v)
        )
          c.look = v;
        else if (op === "pauses" && video)
          rows.splice(i, 1, ...trimPauses(c, e.captions[c.src]));
        else if (op === "rename" && ("text" in c || "name" in c))
          c["text" in c ? "text" : "name"] = short();
        else fail("Несовместимая операция " + op + " · " + track);
      }
    }
    if (e.clips.reduce((n, c) => n + Math.round(duration(c) * 30), 0) > 648000)
      fail("Длина результата превышает 6 часов");
    if (e.clips.length > 2000 || e.audio.length > 250)
      fail("План превышает возможности экспорта. Раздели выпуск на части.");
    return draft;
  }
  // Cover the requested interval in bounded sheets. Counts are per range, not per file.
  function batches(list) {
    let group = [],
      slots = 0;
    const batches = [];
    function flush() {
      if (group.length) batches.push(group);
      group = [];
      slots = 0;
    }
    for (const row of list) {
      let used = 0;
      while (used < row.count) {
        const n = Math.min(row.count - used, (8 - slots) * 12);
        const t = (i) => row.from + ((row.to - row.from) * i) / row.count;
        group.push({ ...row, from: t(used), to: t(used + n), count: n });
        slots += Math.ceil(n / 12);
        used += n;
        if (slots >= 8) flush();
      }
    }
    flush();
    return batches;
  }
  function refine(commands, allowed) {
    return commands.map(({ src, a, b, index }) => {
      const range = allowed.find(
        (row) => row.key === src && row.m.kind === "video",
      );
      if (!range) fail("Режиссёр запросил кадры вне выбранных источников");
      number(a, range.from, range.to);
      number(b, a + 0.001, range.to);
      return {
        ...range,
        from: a,
        to: b,
        count: index ? number(index, 1, 96) : 12,
        detail: true,
      };
    });
  }
  return { run, batches, refine };
})();
