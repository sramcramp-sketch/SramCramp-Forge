"use strict";
// Plain data only. Coordinates relative to the frame, times relative to the animation.
function goalSettings() {
  return {
    layout: "both",
    look: "neon",
    route: [
      [11, 34],
      [42, 50],
      [85, 70],
    ],
    thickness: 1.75,
    shape: "round",
    labels: true,
    ghost: true,
    trail: true,
    flow: "smooth",
    digits: {
      now: 9,
      total: 29,
      from: 0,
      mode: "steps",
      font: "pixel",
      x: 78,
      y: 15,
      size: 10,
      ink: "#23ff39",
      slash: "#ffffff",
      end: "#ff182d",
      plate: true,
      unit: "/",
      start: 0,
      finish: 92,
    },
  };
}
function goalRecipe() {
  const m = goalDesign();
  Object.assign(m, {
    accent: "#ff4ca4",
    tx: 15,
    ty: 14,
    style: 8,
    duration: 4,
    hold: 1.5,
    exit: 0.3,
    freeze: 0,
  });
  Object.assign(m.track, goalSettings(), { size: 16, bg: "#140e24" });
  m.track.nodes.forEach((v, i) =>
    Object.assign(v, {
      pos: [6, 47, 91][i],
      at: [7, 43, 86][i],
      effect: ["bounce", "lift", "flip"][i],
      behavior: ["check", "check", "ride"][i],
      value: [1, 5, 9][i],
    }),
  );
  return m;
}
function isGoalData(b) {
  const n = (v, min = 0, max = 100) =>
      Number.isFinite(v) && v >= min && v <= max,
    col = (v) => typeof v === "string" && /^#[a-f0-9]{6}$/i.test(v),
    score = (v) => Number.isInteger(v) && n(v, 0, 999999);
  const a = b.digits;
  if (!a) return !b.route && !b.layout;
  if (
    b.more != null &&
    (!Array.isArray(b.more) ||
      b.more.length > 3 ||
      !b.more.every(
        (d, i) =>
          d &&
          Number.isInteger(d.slot) &&
          d.slot >= 1 &&
          d.slot <= 3 &&
          b.more.findIndex((v) => v.slot === d.slot) === i &&
          isGoalData({ ...b, digits: d, more: undefined }),
      ))
  )
    return false;
  if (
    a.slot !== undefined &&
    (!Number.isInteger(a.slot) || a.slot < 1 || a.slot > 3)
  )
    return false;
  if (
    (b.runner && !validMediaKey(b.runner)) ||
    (b.hiddenTitle != null && typeof b.hiddenTitle !== "string") ||
    (a.label != null && (typeof a.label !== "string" || a.label.length > 32))
  )
    return false;
  return (
    ["both", "line", "count"].includes(b.layout) &&
    ["neon", "glass", "retro", "gold"].includes(b.look) &&
    ["round", "square", "diamond", "free"].includes(b.shape) &&
    ["smooth", "linear", "step"].includes(b.flow) &&
    n(b.thickness, 0.3, 5) &&
    Array.isArray(b.route) &&
    n(b.route.length, 2, 128) &&
    b.route.every(
      (p) => Array.isArray(p) && p.length === 2 && p.every((v) => n(v)),
    ) &&
    [a.now, a.total, a.from].every(score) &&
    a.total >= 1 &&
    [a.ink, a.slash, a.end].every(col) &&
    n(a.x) &&
    n(a.y) &&
    n(a.size, 3, 28) &&
    ["pixel", "bold", "thin"].includes(a.font) &&
    ["fixed", "steps", "keys", "tween"].includes(a.mode) &&
    ["/", "из", ":", "%"].includes(a.unit) &&
    n(a.start) &&
    n(a.finish) &&
    b.nodes.every(
      (c) =>
        (c.cardTime == null || n(c.cardTime, 0.2, 10)) &&
        ["value1", "value2", "value3"].every(
          (k) => c[k] == null || score(c[k]),
        ) &&
        (!c.flow || ["linear", "step", "smooth"].includes(c.flow)) &&
        (!c.behavior ||
          ["plain", "card", "check", "ride"].includes(c.behavior)) &&
        (c.at == null || n(c.at)) &&
        (c.value == null || score(c.value)) &&
        (c.zoom == null || n(c.zoom, 30, 200)) &&
        (c.pop == null || n(c.pop, 0.05, 2)) &&
        (!c.color || col(c.color)) &&
        (!c.effect ||
          ["lift", "bounce", "flip", "spin", "fade", "stamp"].includes(
            c.effect,
          )),
    )
  );
}
const goalTime = (c) => c.at ?? c.pos;
const goalSorted = (b) =>
  b.nodes.slice().sort((a, b) => goalTime(a) - goalTime(b));
function goalProgress(b, q) {
  let x = 0,
    y = 0;
  for (const c of [...goalSorted(b), { at: 100, pos: 100 }]) {
    const next = goalTime(c) / 100;
    if (q < next) {
      const u = clamp((q - x) / (next - x), 0, 1);
      const flow = c.flow || b.flow;
      return (
        y +
        (c.pos / 100 - y) *
          (flow === "step" ? 0 : flow === "smooth" ? u * u * (3 - 2 * u) : u)
      );
    }
    x = next;
    y = c.pos / 100;
  }
  return 1;
}
const scoreKey = (a) => "value" + (a.slot || "");
function goalCount(b, q, a = b.digits) {
  if (a.mode === "fixed") return a.now;
  if (a.mode === "tween")
    return Math.round(
      a.from +
        (a.now - a.from) *
          clamp(
            (q * 100 - a.start) / Math.max(0.001, a.finish - a.start),
            0,
            1,
          ),
    );
  let value = a.from,
    prev = 0;
  for (const [i, c] of goalSorted(b).entries()) {
    const next = goalTime(c),
      target =
        c[scoreKey(a)] ??
        Math.round(a.from + ((a.now - a.from) * (i + 1)) / b.nodes.length);
    if (q * 100 + 0.00001 < next) {
      const u = clamp((100 * q - prev) / (next - prev), 0, 1),
        flow = c.flow || b.flow;
      if (a.mode === "keys" && flow !== "step")
        return Math.round(
          value +
            (target - value) * (flow === "smooth" ? u * u * (3 - 2 * u) : u),
        );
      break;
    }
    value = target;
    prev = next;
  }
  return value;
}
// A five by seven grid keeps all exported digits independent of installed fonts.
const goalGlyphs = [
  [14, 17, 19, 21, 25, 17, 14],
  [4, 12, 4, 4, 4, 4, 14],
  [14, 17, 1, 6, 8, 16, 31],
  [30, 1, 1, 14, 1, 1, 30],
  [2, 6, 10, 18, 31, 2, 2],
  [31, 16, 30, 1, 1, 17, 14],
  [6, 8, 16, 30, 17, 17, 14],
  [31, 1, 2, 4, 8, 8, 8],
  [14, 17, 17, 14, 17, 17, 14],
  [14, 17, 17, 15, 1, 2, 12],
];
const goalMarks = {
  "/": [1, 2, 2, 4, 8, 8, 16],
  ":": [0, 4, 4, 0, 4, 4, 0],
  "%": [17, 2, 2, 4, 8, 8, 17],
  и: [17, 17, 19, 21, 25, 17, 17],
  з: [14, 17, 1, 6, 1, 17, 14],
};
function goalReadout(g, w, h, b, q, a = b.digits) {
  const now = goalCount(b, q, a);
  const spans =
    a.unit === "%"
      ? [
          [Math.round((now * 100) / a.total) + "", a.ink],
          ["%", a.slash],
        ]
      : [
          [String(now), a.ink],
          [a.unit, a.slash],
          [String(a.total), a.end],
        ];
  const pixel = a.font === "pixel",
    fs = (Math.min(w, h) * a.size) / 100;
  g.save();
  g.font = "bold " + fs + "px " + (a.font === "thin" ? "Os" : "Man");
  const length = spans.reduce(
    (s, [v]) =>
      s +
      (pixel ? (v.length * 6 * fs) / 7 : g.measureText(v).width + fs * 0.08),
    0,
  );
  const fit = Math.min(1, (w * 0.94) / (length + fs * 0.8)),
    ww = fit * (length + fs * 0.74),
    hh = fit * fs * 1.52;
  const x = clamp((w * a.x) / 100, ww / 2, w - ww / 2),
    y = clamp((h * a.y) / 100, hh / 2, h - hh / 2);
  g.translate(x, y);
  g.scale(fit, fit);
  if (a.plate) {
    g.fillStyle = b.bg + "df";
    g.strokeStyle = "#ffffff30";
    g.lineWidth = fs * 0.023;
    g.beginPath();
    g.roundRect(-ww / fit / 2, -hh / fit / 2, ww / fit, hh / fit, fs * 0.18);
    g.fill();
    g.stroke();
  }
  if (a.label) {
    g.font = "bold " + fs * 0.44 + "px Man";
    g.textBaseline = "middle";
    g.textAlign = "center";
    g.lineWidth = fs * 0.12;
    g.lineJoin = "round";
    g.strokeStyle = "#10091e";
    g.fillStyle = "#fff";
    const yy = y < fs * fit * 1.5 ? fs * 1.12 : -fs * 1.12;
    g.strokeText(a.label, 0, yy, length);
    g.fillText(a.label, 0, yy, length);
    g.font = "bold " + fs + "px " + (a.font === "thin" ? "Os" : "Man");
  }
  let left = -length / 2;
  g.textAlign = "left";
  g.textBaseline = "middle";
  for (const [text, ink] of spans) {
    g.fillStyle = ink;
    if (pixel) {
      const u = fs / 7;
      for (const v of text) {
        const map = goalMarks[v] || goalGlyphs[+v];
        for (const [off, color] of [
          [0.42, "#08050ce0"],
          [0, ink],
        ]) {
          g.fillStyle = color;
          map.forEach((row, i) => {
            for (let j = 0; j < 5; j++)
              if (row & (16 >> j))
                g.fillRect(
                  left + (j + off * 0.65) * u,
                  (i - 3.5 + off) * u,
                  u + 0.32,
                  u + 0.32,
                );
          });
        }
        left += 6 * u;
      }
    } else {
      g.strokeStyle = "#100c1e";
      g.lineWidth = fs * 0.09;
      g.lineJoin = "round";
      g.strokeText(text, left, 0);
      g.fillText(text, left, 0);
      left += g.measureText(text).width + fs * 0.08;
    }
  }
  g.restore();
  return { x, y, ww, hh };
}
// Distance along the polyline is measured in frame pixels, including portrait formats.
function goalRoute(b, w, h) {
  let points = b.route.map(([x, y]) => [(x * w) / 100, (y * h) / 100]);
  // Corner cutting keeps a freehand stroke inside its bounds and preserves endpoints.
  if (b.smooth)
    for (let pass = 0; pass < 3; pass++) {
      const out = [points[0]];
      for (let j = 1; j < points.length; j++) {
        const [x, y] = points[j - 1],
          [u, v] = points[j];
        out.push(
          [0.75 * x + 0.25 * u, 0.75 * y + 0.25 * v],
          [0.25 * x + 0.75 * u, 0.25 * y + 0.75 * v],
        );
      }
      out.push(points.at(-1));
      points = out;
    }
  let total = 0;
  const marks = points.map(([x, y], i) => {
    if (i) total += Math.hypot(x - points[i - 1][0], y - points[i - 1][1]);
    return total;
  });
  function point(t) {
    const l = clamp(t, 0, 1) * total;
    const j = marks.findIndex((v, i) => i > 0 && v >= l);
    if (j < 1) return points.at(-1);
    const a = points[j - 1],
      z = points[j],
      s = (l - marks[j - 1]) / Math.max(1e-8, marks[j] - marks[j - 1]);
    return [a[0] + (z[0] - a[0]) * s, a[1] + (z[1] - a[1]) * s];
  }
  function stroke(g, t, ink, width) {
    g.strokeStyle = ink;
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(...points[0]);
    for (let i = 1; i < points.length && marks[i] < t * total; i++)
      g.lineTo(...points[i]);
    g.lineTo(...point(t));
    g.stroke();
  }
  return { points, marks, total, point, stroke };
}
function drawGoalNode(g, b, m, c, x, y, r, t, w, h) {
  const age = t - cueStart(m, c),
    ink = c.color || m.accent,
    style = b.look,
    retro = style === "retro";
  r *= (c.zoom ?? 100) / 100;
  g.save();
  g.translate(x, y);
  if (age < 0) {
    if (b.ghost && c.behavior === "check") {
      const icon = frameAt(c.media, 0);
      g.fillStyle = b.bg + "bf";
      g.beginPath();
      g.arc(0, 0, r * 0.78, 0, Math.PI * 2);
      g.fill();
      if (icon) {
        g.filter = "grayscale(1) brightness(.46)";
        centerImage(g, icon, 0, 0, r * 1.42);
        g.filter = "none";
      }
    } else if (b.ghost) {
      g.beginPath();
      g.arc(0, 0, r * 0.26, 0, Math.PI * 2);
      g.fillStyle = b.bg;
      g.fill();
      g.lineWidth = r * 0.066;
      g.strokeStyle = "#d6cfe5";
      g.stroke();
      g.fillStyle = "#ede4ff";
      g.beginPath();
      g.arc(0, 0, r * 0.074, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
    return;
  }
  const u = clamp(
      age /
        Math.max(0.001, Math.min(c.pop ?? 0.34, m.duration - cueStart(m, c))),
      0,
      1,
    ),
    p = moEase(u);
  g.globalAlpha *= Math.min(1, u * 7);
  if (c.effect === "fade") g.globalAlpha *= p;
  else if (c.effect === "lift") g.translate(0, r * 1.5 * (1 - p));
  else if (c.effect === "flip") g.scale(0.03 + 0.97 * p, 1);
  else if (c.effect === "spin") {
    g.rotate((p - 1) * Math.PI * 1.6);
    g.scale(p, p);
  } else {
    const k =
      c.effect === "stamp"
        ? 1 + (1 - p) * 1.3
        : p + 0.16 * Math.sin(u * Math.PI);
    g.scale(k, k);
  }
  const shape = (d) => {
    g.beginPath();
    if (b.shape === "diamond") {
      g.moveTo(0, -d * 1.18);
      g.lineTo(d * 1.18, 0);
      g.lineTo(0, d * 1.18);
      g.lineTo(-d * 1.18, 0);
      g.closePath();
    } else if (b.shape === "square" || retro)
      g.roundRect(-d, -d, 2 * d, 2 * d, retro ? 0 : r * 0.27);
    else g.arc(0, 0, d, 0, Math.PI * 2);
  };
  if (style === "neon") {
    g.shadowBlur = r * 0.5;
    g.shadowColor = ink + "9a";
  }
  if (b.shape !== "free") {
    shape(r);
    g.fillStyle = b.bg;
    g.fill();
    g.shadowBlur = 0;
    g.strokeStyle = ink;
    g.lineWidth = r * 0.087;
    g.stroke();
    shape(r * 0.88);
    g.strokeStyle = "#ffffff31";
    g.lineWidth = r * 0.022;
    g.stroke();
  }
  g.save();
  if (b.shape !== "free") {
    shape(0.93 * r);
    g.clip();
  }
  const img = frameAt(c.media, age);
  if (img) centerImage(g, img, 0, 0, r * (b.shape === "free" ? 2.1 : 1.8));
  else {
    g.fillStyle = m.fg;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = "bold " + r + "px Os";
    g.fillText(b.nodes.indexOf(c) + 1, 0, 0);
  }
  g.restore();
  g.shadowBlur = 0;
  if (c.behavior === "check" && age >= 0.27) {
    g.save();
    g.translate(0.74 * r, -0.68 * r);
    g.fillStyle = "#62ffb5";
    g.beginPath();
    g.arc(0, 0, r * 0.35, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = b.bg;
    g.lineWidth = 0.09 * r;
    g.beginPath();
    g.moveTo(-0.16 * r, 0);
    g.lineTo(-0.04 * r, 0.12 * r);
    g.lineTo(0.18 * r, -0.11 * r);
    g.stroke();
    g.restore();
  }
  if (b.labels && c.text) {
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = "bold " + Math.max(7, 0.48 * r) + "px Man";
    const bw = Math.min(4.3 * r, g.measureText(c.text).width + 0.64 * r);
    const yy = y + 2.18 * r > h ? -1.57 * r : 1.57 * r,
      xx = clamp(x, bw / 2, w - bw / 2) - x;
    g.fillStyle = b.bg + "ee";
    g.beginPath();
    g.roundRect(xx - bw / 2, yy - 0.4 * r, bw, 0.8 * r, retro ? 0 : 0.18 * r);
    g.fill();
    g.fillStyle = m.fg;
    g.fillText(c.text, xx, yy, bw - 0.37 * r);
  }
  g.restore();
}
function renderGoal(g, w, h, m, t) {
  const b = m.track,
    q = clamp(t / m.duration, 0, 1),
    unit = Math.min(w, h);
  g.save();
  g.globalAlpha *= moEase(t / 0.24);
  if (b.layout !== "count") {
    const path = goalRoute(b, w, h),
      r = (unit * b.size) / 200,
      l = (unit * b.thickness) / 100,
      prog = goalProgress(b, q);
    g.lineCap = b.look === "retro" ? "square" : "round";
    g.lineJoin = "round";
    path.stroke(g, 1, b.bg + "eb", l * 1.86);
    path.stroke(g, 1, "#ffffff30", l * 0.74);
    const grad = g.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, m.accent);
    grad.addColorStop(
      0.85,
      b.look === "gold" ? "#ffe68b" : b.look === "neon" ? "#af7bff" : m.accent,
    );
    if (b.look === "neon") {
      g.shadowColor = m.accent;
      g.shadowBlur = l * 1.7;
    }
    path.stroke(g, prog, grad, l);
    g.shadowBlur = 0;
    path.stroke(g, prog, "#ffffff50", l * 0.17);
    if (b.trail) {
      for (let i = 0; i < 18; i++) {
        const a = (i / 18 + t * 1.6) % 1,
          [x, y] = path.point(prog - a * 0.1);
        g.fillStyle = i % 2 ? m.accent : "#ffffff";
        g.beginPath();
        g.arc(
          x + Math.sin(i * 9) * a * l * 2,
          y + Math.cos(i * 13) * a * l * 2,
          l * 0.23 * (1 - a),
          0,
          Math.PI * 2,
        );
        g.fill();
      }
      g.beginPath();
      g.arc(...path.point(prog), l * 0.68, 0, Math.PI * 2);
      g.fillStyle = "#fff";
      g.fill();
    }
    for (const c of b.nodes)
      drawGoalNode(g, b, m, c, ...path.point(c.pos / 100), r, t, w, h);
    const ahead = goalSorted(b).find((c) => goalTime(c) > 100 * q);
    const runner =
      b.runner || (ahead?.behavior === "ride" ? ahead.media : null);
    if (runner) {
      const [x, y] = path.point(prog);
      centerImage(
        g,
        frameAt(runner, t),
        x,
        clamp(y - r * 1.46, r, h - r),
        r * 1.72,
        Math.sin(t * 7) * 0.09,
      );
    }
    for (const c of b.nodes)
      if (c.behavior === "card") {
        const age = t - cueStart(m, c),
          end = Math.min(c.cardTime || 1.35, m.duration - cueStart(m, c)),
          k = moEase(Math.min(age / 0.22, (end - age) / 0.26));
        if (k <= 0) continue;
        const [x, y] = path.point(c.pos / 100),
          s = unit * 0.37;
        g.save();
        g.translate(x + (w / 2 - x) * k, y + (h / 2 - y) * k);
        g.scale(k, k);
        g.fillStyle = b.bg + "f8";
        g.shadowBlur = unit * 0.045;
        g.shadowColor = "#0009";
        g.strokeStyle = c.color || m.accent;
        g.lineWidth = s * 0.024;
        g.beginPath();
        g.roundRect(-s * 0.94, -s * 0.75, s * 1.88, s * 1.5, s * 0.14);
        g.fill();
        g.stroke();
        g.shadowBlur = 0;
        centerImage(g, frameAt(c.media, age), 0, -s * 0.12, s * 1.05);
        g.font = "bold " + s * 0.16 + "px Man";
        g.textAlign = "center";
        g.fillStyle = m.fg;
        g.fillText(c.text, 0, s * 0.58, s * 1.7);
        g.restore();
      }
  }
  if (b.layout !== "line")
    for (const a of [b.digits, ...(b.more || [])])
      goalReadout(g, w, h, b, q, a);
  g.restore();
}
