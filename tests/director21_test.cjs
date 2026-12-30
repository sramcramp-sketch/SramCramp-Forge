// Run from the repository root with node tests/director21_test.cjs
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  vm = require("node:vm");
const core = vm.runInNewContext(
  fs.readFileSync("ui/director21.js", "utf8") + "\nDirector21",
  { structuredClone },
);
const source = { id: "test.mp4", duration: 20, kind: "video" },
  map = new Map([["V1", source]]);
const clip = {
  src: source.id,
  a: 0,
  b: 6,
  volume: 1,
  speed: 1,
  zoom: 1,
  x: 0.5,
  freeze: 0,
  look: "normal",
  fade: 0,
};
const initial = {
  edit: { clips: [clip], audio: [], titles: [], captions: {} },
  markers: [],
  exports: [],
};
const op = (op, a = 0, b = 0, index = 0, text = "", track = "clips") => ({
  op,
  track,
  a,
  b,
  index,
  src: "V1",
  text,
});
const plan = core.run(
  structuredClone(initial),
  [
    op("split", 2, 0, 1),
    op("volume", 0.3),
    op("speed", 2, 0, 2),
    op("caption", 0, 1, 0, "Начало"),
    op("marker", 1, 0, 0, "Контакт"),
    op("title", 0, 2, 0, "Титр"),
    op("format", 0, 0, 0, "vertical"),
    op("export", 0, 0, 0, "square"),
    op("export", 0, 0, 0, "wide"),
    op("hd", 1),
    op("fit", 1),
  ],
  map,
);
assert.equal(plan.edit.clips[0].b, 2);
assert.equal(plan.edit.clips[1].speed, 2);
assert.equal(plan.edit.clips[1].volume, 0.3);
assert.equal(plan.edit.format, "vertical");
assert.equal(plan.edit.captions[source.id][0].text, "Начало");
assert.equal(plan.markers.length, 1);
assert.equal(plan.exports.length, 2);
assert.equal(initial.edit.clips.length, 1);
core.run(
  plan,
  [op("clear", 0, 0, 0, "", "titles"), op("pauses", 0, 0, 1)],
  map,
);
assert.equal(plan.edit.titles.length, 0);
assert.equal(plan.edit.clips[0].b, 1.18);
assert.throws(() => core.run(structuredClone(plan), [op("speed", 9)], map));
assert.throws(() => core.run(structuredClone(plan), [op("other")], map));
const rows = Array.from({ length: 11 }, (_, i) => ({
  key: "V" + (i + 1),
  m: source,
  from: 1,
  to: 16,
  count: 213,
}));
const batches = core.batches(rows);
assert.ok(batches.length > 11);
for (const batch of batches)
  assert.ok(batch.reduce((n, r) => n + Math.ceil(r.count / 12), 0) <= 8);
for (const item of rows) {
  const ranges = batches.flat().filter((x) => x.key === item.key);
  assert.equal(
    ranges.reduce((n, r) => n + r.count, 0),
    213,
  );
  assert.equal(ranges[0].from, 1);
  assert.equal(ranges.at(-1).to, 16);
  for (let i = 1; i < ranges.length; i++)
    assert.equal(ranges[i - 1].to, ranges[i].from);
}
assert.throws(() => core.refine([op("inspect", 0, 2, 8)], rows));
assert.equal(core.refine([op("inspect", 2, 4, 8)], rows)[0].count, 8);
console.log(
  "Director · track commands, multi-export, source scope, 2343 sampled frames OK",
);
