// Run with page.evaluate() after boot. All edits use an in-memory copy.
(() => {
  const check = (v, msg) => { if (!v) throw Error(msg); };
  const draft = structuredClone(db);
  const project = draft.projects.find(p => p.id === draft.active);
  const row = {actor:"skin", action:"talk", start:0, duration:1,
    side:"left", item:"", slot:1, caption:""};
  const layers = compile17([row, {...row, start:1.1}], "", true);
  project.fx = layers;
  const pause = layers.find(f => f.move18 === "hold" && f.duration === 0.1);
  check(pause && pause.design.duration === 0.1, "100 ms filler");
  const valid = () => validDB(JSON.parse(JSON.stringify(draft)));
  check(valid(), "round trip with short stage hold");
  check(!validMotion(pause.design), "standalone minimum still enforced");
  const stage = pause.stage18;
  delete pause.stage18;
  check(!valid(), "ordinary effect cannot bypass minimum");
  pause.stage18 = stage;
  for (const n of [0.015, 0.1, 0.165, 0.2, 90, 140, 0, -1, 0.014, 141]) {
    pause.duration = pause.design.duration = n;
    check(valid() === (n >= 0.015 && n <= 140), "stage duration " + n);
  }
  pause.duration = pause.design.duration = 0.1;
  pause.design.fg = "invalid";
  check(!valid(), "other checks remain active");
  return true;
})();
