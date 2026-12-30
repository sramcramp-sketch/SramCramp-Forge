// Run via page.evaluate in a preview project with Night Duel selected.
(() => {
  const assert = (cond, message) => {
    if (!cond) throw Error(message);
  };
  const original = JSON.stringify(edLayers());
  const src = shortSource20();
  assert(src.marks.length === 13, "all combat events");
  const opt = { mode: "high", replay: true, rate: 0.45, hook: true, mark: -1 };
  const edit = cut20(src, opt);
  assert(edit.duration < 12 && edit.clips.length > 3, "highlights");
  assert(edit.best.kind === "combo", "best");
  assert(
    edit.audio.length > 0 &&
      edit.audio.every(
        (h) => h.at >= 0 && h.at + h.duration <= edit.duration + 0.001,
      ),
    "sync",
  );
  assert(edit.clips.at(-1).speed === 0.45, "replay");
  for (let i = 0; i < Math.ceil(edit.duration * 30); i++) {
    const { clip, time } = sample20(edit, i / 30);
    assert(time >= clip.from - 1e-8 && time < clip.to, "time mapping");
  }
  const canvas = document.createElement("canvas");
  canvas.width = 360;
  canvas.height = 640;
  const render = renderer20(src, edit, {
    ...opt,
    title: "Дуэль",
    captions: true,
  });
  for (const clip of edit.clips)
    render(canvas, clip.start + clip.length - 0.001);
  render(canvas, 0, true);
  const single = cut20(src, { ...opt, mode: "single", mark: 1, rate: 0.3 });
  assert(
    single.best.kind === "parry" &&
      single.clips.length === 3 &&
      single.clips.at(-1).speed === 0.3,
    "single",
  );
  const full = cut20(src, { ...opt, mode: "all", hook: false, replay: false });
  assert(full.duration === 12 && full.clips.length === 1, "full");
  assert(original === JSON.stringify(edLayers()), "source unchanged");
  return [edit.duration, edit.audio.length, full.duration, single.duration];
})();
