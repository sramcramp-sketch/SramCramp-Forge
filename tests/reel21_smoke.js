// Evaluate in the editor. Does not read the user's project or files.
(() => {
  const must = (v, message) => {
    if (!v) throw Error(message);
  };
  const data = {
    clips: [
      { id: "a", a: 3, b: 6, peak: 5 },
      { id: "b", a: 23, b: 28, peak: 25 },
    ],
    captions: [{ a: 23.1, b: 24.1, text: "Фраза" }],
  };
  must(end21(data.clips) === 8, "duration");
  must(!edit21(data, new Set(), "split", 0.05), "short fragment");
  must(edit21(data, new Set(), "split", 1), "split");
  must(data.clips[1].a === 4 && data.clips[0].b === 4, "source mapping");
  must(end21(data.clips) === 8, "duration after split");
  must(srt21(data).includes("00:00:03,100 --> 00:00:04,100"), "caption origin");
  edit21(data, new Set(["a", data.clips[1].id]), "del", 0);
  must(
    end21(data.clips) === 5 &&
      srt21(data).includes("00:00:00,100 --> 00:00:01,100"),
    "ripple",
  );
  const fractional = Array.from({length:31},(_,i)=>({a:i*2,b:i*2+1.04}));
  must(end21(fractional,30)===31,"30 fps accumulation");
  must(srt21({clips:fractional,captions:[{a:60,b:60.5,text:"Sample"}]}).includes("00:00:31,000"),"30 fps sync");
  return true;
})();
