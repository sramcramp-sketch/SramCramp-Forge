"use strict";
function validDB(x) {
  const uuid = (s) =>
    typeof s === "string" &&
    /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(s);
  const clean = (s) => typeof s === "string" && !/[<>"'\\]/.test(s);
  const nonneg = (n) => typeof n === "number" && Number.isFinite(n) && n >= 0;
  const dt = (s) =>
    typeof s === "string" &&
    /^\d{4}-\d\d-\d\d$/.test(s) &&
    Number.isFinite(Date.parse(s));
  const list = (a, fn) => Array.isArray(a) && a.every(fn);
  const sc = (s) =>
    s &&
    uuid(s.id) &&
    typeof s.title === "string" &&
    typeof s.shot === "string" &&
    typeof s.text === "string" &&
    typeof s.sound === "string" &&
    nonneg(s.seconds);
  const sessions = (s) =>
    uuid(s.id) &&
    nonneg(s.start) &&
    nonneg(s.elapsed) &&
    (s.mode == null ||
      (Number.isInteger(s.mode) && s.mode >= 0 && s.mode < pursuits.length)) &&
    [s.aim, s.next].every((t) => t == null || typeof t === "string") &&
    Array.isArray(s.parts) &&
    s.parts.every(
      (y) =>
        uuid(y.id) &&
        y.apps &&
        Object.keys(y.apps).every(
          (k) => Object.hasOwn(appNames, k) && nonneg(y.apps[k]),
        ),
    ) &&
    Array.isArray(s.timeline) &&
    s.timeline.every(
      (z) =>
        uuid(z.id) &&
        Object.hasOwn(appNames, z.kind) &&
        nonneg(z.from) &&
        nonneg(z.to),
    );
  function project(p) {
    if (!ForgeTwo.valid(p.forge2)) return false;
    if (
      p.goalDraft &&
      (!validMotion(p.goalDraft) || !p.goalDraft.track?.digits)
    )
      return false;
    if (p.pursuit != null) {
      const { mode, aim, minutes } = p.pursuit;
      if (
        typeof p.pursuit !== "object" ||
        Array.isArray(p.pursuit) ||
        (aim != null && typeof aim !== "string") ||
        (mode != null &&
          (!Number.isInteger(mode) || mode < 0 || mode >= pursuits.length)) ||
        (minutes != null && (!nonneg(minutes) || minutes > 300))
      )
        return false;
    }
    if (
      p.fx &&
      !list(
        p.fx,
        (f) =>
          ["sounds", "gifs", "motion", "zoom", "grade"].includes(f.type) &&
          (f.type !== "grade" ||
            ([0, 1, 2, 3].includes(f.mode) &&
              nonneg(f.amount) &&
              f.amount <= 100 &&
              nonneg(f.soft) &&
              /^#[0-9a-f]{6}$/i.test(f.tint))) &&
          Number.isInteger(f.i) &&
          f.i >= 0 &&
          (f.type !== "zoom" ||
            ([f.x, f.rise, f.fall, f.scale].every(nonneg) &&
              [f.endX, f.endY].every(
                (q) => q == null || (nonneg(q) && q <= 100),
              ) &&
              (f.ripple == null || (nonneg(f.ripple) && f.ripple <= 100)) &&
              (f.waves == null ||
                (Number.isInteger(f.waves) && f.waves >= 1 && f.waves <= 5)) &&
              f.scale >= 1 &&
              f.scale <= 8)) &&
          (f.x == null || (nonneg(f.x) && f.x <= 100)) &&
          f.i < (f.type === "sounds" ? samples.length : reactions.length) &&
          (f.type !== "motion" || validMotion(f.design, uuid(f.stage18))) &&
          typeof f.file === "string" &&
          (!f.mine || uuid(f.mine)) &&
          [f.duration, f.at, f.y, f.size, f.volume].every(nonneg) &&
          f.volume <= 100 &&
          f.size <= 100 &&
          f.y <= 100,
      )
    )
      return false;
    if (
      !uuid(p.id) ||
      (p.deadline && !dt(p.deadline)) ||
      (p.sourceVolume != null &&
        (!nonneg(p.sourceVolume) || p.sourceVolume > 100)) ||
      !dt(p.start) ||
      typeof p.title !== "string" ||
      !nonneg(p.goal) ||
      !p.scenes?.length ||
      !list(p.scenes, sc) ||
      p.done?.length !== 7 ||
      !list(p.done, (v) => typeof v === "boolean") ||
      typeof p.stats !== "object" ||
      !p.stats ||
      typeof p.lesson !== "string"
    )
      return false;
    if (
      !list(
        p.takes,
        (t) =>
          uuid(t.id) &&
          uuid(t.scene) &&
          nonneg(t.sec) &&
          Array.isArray(t.values) &&
          typeof t.text === "string",
      ) ||
      !list(
        p.marks,
        (m) => uuid(m.id) && nonneg(m.sec) && nonneg(m.kind) && m.kind < 4,
      ) ||
      !list(
        p.cuts,
        (e) => nonneg(e.sec) && nonneg(e.start) && typeof e.file === "string",
      ) ||
      !Array.isArray(p.files)
    )
      return false;
    if (p.cover && !/^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(p.cover))
      return false;
    if (
      p.versions &&
      !list(p.versions, (z) => Array.isArray(z.scenes) && z.scenes.every(sc))
    )
      return false;
    if (p.published && !dt(p.published)) return false;
    if (
      p.brand &&
      !Object.values(p.brand).every(
        (v) =>
          v &&
          typeof v.top === "string" &&
          typeof v.bottom === "string" &&
          nonneg(v.color) &&
          v.color < 6,
      )
    )
      return false;
    for (let a of [p, ...(p.variants || [])])
      for (let n of [
        "scale",
        "dark",
        "shift",
        "vertical",
        "accent",
        "position",
      ])
        if (a[n] != null && !Number.isFinite(+a[n])) return false;
    return true;
  }
  try {
    if (
      x?.fxFiles &&
      !list(
        x.fxFiles,
        (f) =>
          uuid(f.key) &&
          typeof f.name === "string" &&
          ["gifs", "sounds"].includes(f.type),
      )
    )
      return false;
    if (
      x?.customArt &&
      !Object.entries(x.customArt).every(
        ([k, v]) =>
          uuid(k) &&
          typeof v.name === "string" &&
          ["picture", "glb"].includes(v.kind) &&
          ["model/gltf-binary", "image/png", "image/webp"].includes(v.mime) &&
          /^data:image\/(webp|png)\x3bbase64,[a-zA-Z0-9+/=]+$/.test(v.preview),
      )
    )
      return false;
    if (
      x?.ownSkin &&
      !/^data:image\/(webp|png)\x3bbase64,[a-zA-Z0-9+/=]+$/.test(x.ownSkin)
    )
      return false;
    if (x?.artFav && !list(x.artFav, (s) => typeof s === "string"))
      return false;
    if (
      x?.stills &&
      !Object.entries(x.stills).every(
        ([k, v]) =>
          k.startsWith("photo_") &&
          uuid(k.slice(6)) &&
          typeof v.name === "string" &&
          ["image/png", "image/webp", "image/jpeg"].includes(v.mime),
      )
    )
      return false;
    if (
      x?.picFav &&
      !list(x.picFav, (k) => typeof k === "string" && /^[a-z0-9_-]+$/i.test(k))
    )
      return false;
    if (x?.fxFav && !list(x.fxFav, (s) => typeof s === "string")) return false;
    if (x?.fxUses && !Object.values(x.fxUses).every(nonneg)) return false;
    if (
      (x?.activityGroups != null &&
        (typeof x.activityGroups !== "object" ||
          !Object.values(x.activityGroups).every((k) =>
            Object.hasOwn(attentionGroups, k),
          ))) ||
      (x?.shortcuts != null &&
        !list(
          x.shortcuts,
          (k) => typeof k === "string" && Object.hasOwn(tabs, k),
        )) ||
      (x?.navOpen != null && typeof x.navOpen !== "object") ||
      x?.version !== 1 ||
      !dt(x.start) ||
      !uuid(x.active) ||
      !x.projects?.length ||
      !list(x.projects, project) ||
      !x.projects.some((p) => p.id === x.active)
    )
      return false;
    if (
      !list(x.history, (a) =>
        /^https:\/\/www\.youtube\.com\/watch\?v=[\w-]+$/.test(a.url),
      ) ||
      !list(x.sessions, sessions) ||
      !x.subs?.length ||
      !list(x.subs, (s) => dt(s.date) && nonneg(s.n))
    )
      return false;
    if (
      x.lines &&
      !list(
        x.lines,
        (l) =>
          uuid(l.id) &&
          typeof l.text === "string" &&
          dt(l.next) &&
          Array.isArray(l.uses) &&
          Array.isArray(l.reviews),
      )
    )
      return false;
    if (
      !nonneg(x.wpm) ||
      !nonneg(x.minutes) ||
      !nonneg(x.goal) ||
      x.minutes > 300 ||
      x.wpm < 1 ||
      !clean(x.role) ||
      !list(x.days, (n) => nonneg(n) && n < 7)
    )
      return false;
    if (
      x.schedules &&
      !list(
        x.schedules,
        (j) => dt(j.from) && list(j.days, (n) => nonneg(n) && n <= 6),
      )
    )
      return false;
    if (
      !x.daily ||
      (x.prizePins != null &&
        (!Array.isArray(x.prizePins) ||
          x.prizePins.length > 3 ||
          !x.prizePins.every((i) => Number.isInteger(i) && !!trophies[i]))) ||
      (x.selfRewards != null &&
        (typeof x.selfRewards !== "object" ||
          !Object.values(x.selfRewards).every(
            (s) => typeof s === "string" && s.length <= 90,
          ))) ||
      !x.unlocked ||
      !Object.keys(x.daily).every(dt) ||
      !Object.values(x.daily).every(
        (a) =>
          a &&
          (!a.miss ||
            (Object.hasOwn(breakLabels, a.miss.kind) &&
              typeof a.miss.note === "string" &&
              a.miss.note.length <= 800)) &&
          (!a.holiday || dt(a.holiday)) &&
          (!a.note || typeof a.note === "string") &&
          (!a.tasks ||
            list(
              a.tasks,
              (t) => typeof t.name === "string" && typeof t.done === "boolean",
            )) &&
          (!a.projectIDs || list(a.projectIDs, uuid)),
      ) ||
      (x.motionLibrary && !list(x.motionLibrary, validMotion)) ||
      !Object.keys(x.unlocked).every((k) => /^\d+$/.test(k) && !!trophies[+k])
    )
      return false;
    return true;
  } catch {
    return false;
  }
}
function backupRestore() {
  modal(
    "Вернуться к предыдущему сохранению?",
    empty(
      "Сначала покажу, сколько роликов есть в резервной копии. Аудиофайлы останутся на компьютере.",
    ) + B("loadOld", "Проверить копию", "folder", "primary"),
  );
}
async function loadOld() {
  try {
    let r = await fetch("restore");
    if (!r.ok) throw Error();
    let x = await r.json();
    if (!validDB(x)) throw Error();
    dbImport = x;
    modal(
      "Вернуть предыдущую копию?",
      empty(
        "Роликов · " +
          x.projects.length +
          " · Активный выпуск «" +
          esc(x.projects.find((p) => p.id === x.active).title) +
          "». Перед заменой текущие данные сохранятся отдельным файлом.",
      ) + B("replaceDb", "Вернуть копию", "prev", "primary"),
    );
  } catch {
    modal(
      "Копия недоступна",
      empty(
        "Предыдущее сохранение ещё не появилось либо файл повреждён. Текущие данные не менялись.",
      ),
    );
  }
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden && db && dirty) save(true);
});
window.addEventListener("blur", () => {
  if (db && dirty) save(true);
});
