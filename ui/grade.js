"use strict";
const gradeNames = ["Чёрно-белый", "Цель выполнена", "Провал", "Своя вспышка"];
const gradeColors = ["#000000", "#30ef88", "#ff2648", "#ffb433"];
function gradePicker() {
  modal(
    "Эффект на кадр",
    `<small>Начало · ${edStamp(playHead)}. Потяни за край слоя, чтобы выбрать длительность.</small>
    <div class="cxChoices">${gradeNames.map((name, i) => B("ed_grade:" + i, `<span style="color:${i ? gradeColors[i] : "#cad0de"}">●</span> ${name}`, "", "mini")).join("")}</div>`,
  );
}
function gradeControls(f, r) {
  return `<label>Эффект<select data-edit="mode">${gradeNames.map((v, i) => `<option value="${i}" ${i === f.mode ? "selected" : ""}>${v}</option>`).join("")}</select></label>
 ${f.mode === 3 ? `<label>Цвет вспышки<input data-edit="tint" type="color" value="${f.tint}"></label>` : ""}
 ${r("amount", "Сила, %", 0, 100)}
 ${f.mode ? "<small>Одна вспышка с плавным затуханием за длину слоя.</small>" : r("soft", "Плавный край, с", 0, Math.min(f.duration / 2, 4), 0.01)}
 <small>Эффект применяется ко всему кадру, включая титры.</small>`;
}
function flashFrame(g, mode, t, seconds, strength, tint, soft = 0) {
  if (t < 0 || t >= seconds) return;
  g.save();
  if (!mode) {
    // A neutral saturation source removes chroma without a CPU pixel readback.
    g.globalCompositeOperation = "saturation";
    g.globalAlpha =
      strength * (soft ? clamp(Math.min(t, seconds - t) / soft, 0, 1) : 1);
    g.fillStyle = "#808080";
  } else {
    const q = t / seconds;
    g.globalAlpha = strength * (1 - q) ** 2;
    g.fillStyle = mode === 3 ? tint : gradeColors[mode];
  }
  g.fillRect(0, 0, g.canvas.width, g.canvas.height);
  g.restore();
}
function renderGrades(g, list, t) {
  for (const f of list) {
    if (f.type === "grade" && !f.muted)
      flashFrame(
        g,
        f.mode,
        t - f.at,
        f.duration,
        f.amount / 100,
        f.tint,
        f.soft,
      );
  }
}
