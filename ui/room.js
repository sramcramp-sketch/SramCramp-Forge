"use strict";
// Non-destructive overlay timeline, using original source seconds on every track.
let edSelected = -1,
  ed = null,
  edHistory = [],
  edFuture = [],
  edID = "",
  edScale = 1,
  edIn = 0,
  edOut = 0,
  edLastSource = "",
  edLastHead = 0;
const edKinds = {
  grade: ["Цвет", "#ff8a7a"],
  zoom: ["Камера", "#ffa656"],
  motion: ["3D и титры", "#c095ff"],
  gifs: ["GIF", "#5ac3ff"],
  sounds: ["Звук", "#60dfbc"],
};
const edMatches = (f) => !f.file || f.file === mediaName;
const edStamp = (t) =>
  clock(t) + "." + pad(Math.floor(Math.max(0, t) * 100) % 100);
const edRound = (n) => Math.round(n * 1000) / 1000;
const edLayers = () => (current().fx ??= []);
const edLayer = () => edLayers()[edSelected];
function edSnapshot() {
  return JSON.stringify([edLayers(), edSelected]);
}
function edCheckpoint() {
  if (edID !== current().id) {
    edID = current().id;
    edHistory = [];
    edFuture = [];
    studioGroup.clear();
  }
  let str = edSnapshot();
  if (last(edHistory) !== str) edHistory.push(str);
  if (edHistory.length > 45) edHistory.shift();
  edFuture = [];
}
function edUndo(redo) {
  const stack = redo ? edFuture : edHistory;
  if (!stack.length) return;
  (redo ? edHistory : edFuture).push(edSnapshot());
  [current().fx, edSelected] = JSON.parse(stack.pop());
  studioGroup.clear();
  edRebuild();
}
function edRebuild() {
  edPause();
  save(true);
  render();
}
function zoomState(layers, t) {
  let state = { scale: 1, x: 50, y: 50 };
  for (let f of layers) {
    if (f.type !== "zoom" || f.muted || !edMatches(f)) continue;
    const local = t - f.at;
    if (local < 0 || local >= f.duration) continue;
    const ease = (v) => {
      v = clamp(v, 0, 1);
      return f.curve === 1
        ? v
        : f.curve === 2
          ? moEase(v)
          : v * v * (3 - 2 * v);
    };
    const a = f.rise ? ease(local / f.rise) : 1,
      b = f.fall ? ease((f.duration - local) / f.fall) : 1;
    const q = f.pan ? ease(local / f.duration) : 0;
    state = {
      ripple: f.ripple || 0,
      progress: local / f.duration,
      waves: f.waves || 2,
      scale: 1 + (f.scale - 1) * Math.min(a, b),
      x: f.x + ((f.endX ?? f.x) - f.x) * q,
      y: f.y + ((f.endY ?? f.y) - f.y) * q,
    };
  }
  return state;
}
function edTransform(g, w, h, layers, t) {
  const z = zoomState(layers, t),
    s = z.scale;
  if (s <= 1) return;
  // Keep the focus near the centre, never expose empty edges.
  const off = (a, d) => -clamp(((a / 100) * s - 0.5) * d, 0, (s - 1) * d);
  g.translate(off(z.x, w), off(z.y, h));
  g.scale(s, s);
}
// Render only the annulus reached by the wave. A separate source prevents
// feedback between rings or between preview and export frames.
let rippleSource;
function paintRipple(g, w, h, layers, t) {
  const z = zoomState(layers, t);
  if (!z.ripple || z.progress <= 0) return;
  const s = z.scale;
  const focus = (a, d) =>
    a * 0.01 * s * d - clamp((a * 0.01 * s - 0.5) * d, 0, (s - 1) * d);
  const x = focus(z.x, w),
    y = focus(z.y, h);
  const D = Math.hypot(Math.max(x, w - x), Math.max(y, h - y)),
    band = D * 0.52;
  const front = (D + band) * z.progress;
  const source = (rippleSource ??= document.createElement("canvas"));
  if (source.width !== w || source.height !== h) {
    source.width = w;
    source.height = h;
  }
  const ctx = source.getContext("2d");
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(g.canvas, 0, 0);
  const rings = 12 * z.waves;
  for (let i = 0; i < rings; i++) {
    const r = front - (i * band) / rings;
    if (r <= 0) break;
    const inner = Math.max(0, r - band / rings);
    if (inner > D) continue;
    const u = (i + 0.5) / rings;
    const k =
      1 +
      z.ripple *
        0.0014 *
        Math.sin(u * Math.PI) ** 2 *
        (0.5 - 0.5 * Math.cos(u * 2 * Math.PI * z.waves));
    g.save();
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.moveTo(x + inner, y);
    g.arc(x, y, inner, 0, Math.PI * 2, true);
    g.clip("evenodd");
    g.translate(x, y);
    g.scale(k, k);
    g.drawImage(source, -x, -y);
    g.restore();
  }
}
function edPaint(state, t) {
  const { v, c, list } = state,
    g = c.getContext("2d"),
    w = c.width,
    h = c.height;
  g.save();
  g.clearRect(0,0,w,h);
  edTransform(g, w, h, edLayers(), t);
  if (v && v.readyState >= 2) g.drawImage(v, 0, 0, w, h);
  else if (!v && !edLayers().length && art.complete && art.naturalWidth) {
    let sc = Math.max(w / art.naturalWidth, h / art.naturalHeight);
    g.globalAlpha = 0.55;
    g.drawImage(
      art,
      (w - sc * art.naturalWidth) / 2,
      (h - sc * art.naturalHeight) / 2,
      sc * art.naturalWidth,
      sc * art.naturalHeight,
    );
    g.globalAlpha = 1;
  }
  g.restore();
  paintRipple(g, w, h, edLayers(), t);
  for (let f of list)
    if (f.origin) {
      const { origin } = f;
      Object.assign(f, origin);
      if (f.mine && f.buffer && !origin.trimmed) f.duration = f.buffer.duration;
    }
  paintFX(
    c,
    list.filter((f) => !f.muted),
    t,
  );
  if (
    !cutting &&
    !state.running &&
    edLayer()?.type === "zoom" &&
    edMatches(edLayer())
  ) {
    const f = edLayer(),
      r = w * 0.018,
      px = (w * f.x) / 100,
      py = (h * f.y) / 100;
    g.save();
    if (f.pan) {
      const x2 = (w * (f.endX ?? f.x)) / 100,
        y2 = (h * (f.endY ?? f.y)) / 100;
      g.beginPath();
      g.moveTo(px, py);
      g.lineTo(x2, y2);
      g.strokeStyle = "#ffcf73";
      g.lineWidth = 0.003 * w;
      g.setLineDash([6, 5]);
      g.stroke();
      g.setLineDash([]);
      g.beginPath();
      g.arc(x2, y2, r * 0.69, 0, Math.PI * 2);
      g.stroke();
    }
    g.strokeStyle = "#fff";
    g.shadowColor = "#000";
    g.shadowBlur = 6;
    g.lineWidth = w * 0.002;
    g.beginPath();
    g.arc(px, py, r, 0, Math.PI * 2);
    g.moveTo(px - r * 1.5, py);
    g.lineTo(px + r * 1.5, py);
    g.moveTo(px, py - r * 1.5);
    g.lineTo(px, py + r * 1.5);
    g.stroke();
    g.restore();
  }
}
function roomStop() {
  if (!ed || cutting) return;
  const state = ed;
  edPause();
  ed = null;
  freeFX(state.list);
  state.ctx.close().catch(() => {});
  state.v?.removeAttribute("src");
  state.v?.load();
}
function edPause() {
  if(ed)delete ed.until19;
  if (!ed) return;
  ed.running = false;
  ed.v?.pause();
  cancelAnimationFrame(ed.frame);
  ed.sources.forEach((node) => {
    try {
      node.stop();
    } catch {}
  });
  ed.sources = [];
  html('[data-a="ed_play"]', I("play"));
}
function edSeek(t, doPause = true) {
  if (!ed || cutting) return;
  if (doPause) edPause();
  playHead = clamp(num(t), 0, ed.duration);
  if (
    ed.v &&
    Number.isFinite(ed.v.duration) &&
    Math.abs(ed.v.currentTime - playHead) > 0.0005
  )
    ed.v.currentTime = playHead;
  edTick();
}
function edTick() {
  if (!ed) return;
  edPaint(ed, playHead);
  beat19();
  fill("#edTime", edStamp(playHead));
  fill("#edLength", clock(ed.duration));
  if ($("#edScrub")) $("#edScrub").value = playHead;
  if ($("#edNeedle"))
    $("#edNeedle").style.left = (100 * playHead) / ed.duration + "%";
  if (ed.running && $("#edRail")) {
    const rail = $("#edRail"),
      x = (playHead / ed.duration) * rail.scrollWidth;
    if (x > rail.scrollLeft + rail.clientWidth || x < rail.scrollLeft)
      rail.scrollLeft = x - rail.clientWidth * 0.1;
  }
}
async function edPlay() {
  if (!ed || ed.running) return edPause();
  const state = ed;
  if (!state.ready) return toast("Подготовка дорожек…");
  if (playHead >= state.duration - 0.04) edSeek(0);
  await state.ctx.resume();
  if (state.v) await state.v.play();
  if (ed !== state) return;
  state.running = true;
  const started = performance.now(),
    from = playHead;
  state.sources = soundFX(state.ctx, state.list, from, state.ctx.destination);
  html('[data-a="ed_play"]', I("pause"));
  const run = () => {
    if (!state.running || state !== ed) return;
    playHead = state.v
      ? state.v.currentTime
      : Math.min(state.duration, from + (performance.now() - started) / 1000);
    edTick();
    if(state.until19!=null&&playHead>=state.until19)return edPause();
    if(state.loop&&playHead>=(edOut||state.duration)-.015){edPause();edSeek(edIn);return edPlay()}
    if (playHead >= state.duration || state.v?.paused || state.v?.ended)
      return edPause();
    state.frame = requestAnimationFrame(run);
  };
  run();
}
function roomPage(p) {
  const yes = mediaURL && p.id === videoProject;
  if (edID !== p.id) {
    edID = p.id;
    edHistory = [];
    edFuture = [];
    studioGroup.clear();
    edSelected = (p.fx?.length || 0) - 1;
    edScale = 1;
  }
  if (edLastSource !== mediaURL) {
    edLastSource = mediaURL;
    edIn = 0;
    edOut = 0;
    edScale = 1;
  }
  return `<div class="between roomTop"><div class="tools">${B("nx_direct","Режиссёр","spark","mini primary")+(edLayers().some(f=>edMatches(f)&&f.plan18)?mini17("edit","Правки","pen"):"")+B("st_templates","Сцены","spark","mini on")}${B("video", yes ? "Сменить" : "Открыть видео", "folder", "mini " + (""))}<input hidden type="file" id="videoFile" accept="video/*,.mkv"><b title="${esc(yes ? mediaName : p.title)}">${esc(yes ? mediaName : p.title)}</b>${Q("nav:cut","flag","Разметка")}</div><div class="tools">${Q("ed_undo", "undo", "Назад · Ctrl Z")}${Q("ed_redo", "redo", "Повтор · Ctrl Y")}${B("st_save","Сохранить сцену","folder","mini")}${B("ed_range", "Границы", "clip", "mini")}${B("st_export","Вставка","dl","mini")}${B("ed_export", "Экспорт", "dl", "primary mini")}</div></div>
 ${studioShelf()}<section class="edGrid"><div class="edScreen">
 <div class="edPreview"><canvas id="edPreview" width="960" height="540"></canvas>${yes||edLayers().length?"":'<span class="edHint">Выбери сцену или перетащи сюда видео</span>'}${yes ? '<video id="edSource" playsinline preload="auto" hidden src="' + mediaURL + '"></video>' : ""}</div>
 <div class="row transport">${Q("ed_step:-1", "prev", "Назад на 1/30 с")}${Q("ed_play", "play", "Пробел")}${Q("ed_step:1", "next", "Вперёд на 1/30 с")}<b id="edTime">00:00.00</b><input type="range" min="0" max="60" step=".001" id="edScrub"><small id="edLength">00:00</small>${Q("ed_full", "expand", "Развернуть просмотр")}</div>
 <div id="edStatus" role="status">Подготовка дорожек…</div>
 </div><aside class="edSide" id="edInspector">${edInspector()}</aside></section>
 <div class="edBoard"><div class="between"><div class="tools">
 ${B("ed_zoom", "Зум", "target", "mini on")}${B("ed_color", "Цвет", "spark", "mini")}${B("ed_caption", "Текст", "pen", "mini")}${B("ed_model", "3D", "box", "mini")}${B("dyn_transition", "Бег", "play", "mini")}${B("ed_goal", "Полосы", "flag", "mini")}${B("nav:pictures", "Фото", "image", "mini")}${B("nav:gifs", "GIF", "image", "mini")}${B("nav:sounds", "Звук", "sound", "mini")}${B("ed_music", "Музыка", "wave", "mini")}${B("ed_fav", "Частые", "star", "mini ghost")}</div>
 <div class="tools">${B("ed_scale:-1", "−", "", "mini")}<small id="edScale">${edScale}×</small>${B("ed_scale:1", "+", "", "mini")}</div></div>
 <div id="bar19"></div>
 <div id="edRail"><div id="edRows"></div></div>
 <div class="between"><small>Ctrl · выбор нескольких   /   Shift · диапазон   /   Del · удалить   /   Ctrl+Z · вернуть</small><small id="edBounds"></small></div></div>`;
}
function edInspector() {
  const f = edLayer(),
    p = current();
  const q = (key, label, min, max, step = 0.01, val = f?.[key]) =>
    `<label>${label}<input type="number" step="${step}" min="${min}" max="${max}" data-edit="${key}" value="${edRound(num(val))}"></label>`;
  const r = (key, title, min, max, step = 1, val = f?.[key]) =>
    `<label class="mRange">${title}<output>${edRound(num(val))}</output><input type="range" data-edit="${key}" min="${min}" max="${max}" step="${step}" value="${num(val)}"></label>`;
  if (!f)
    return `<div class="stack"><div class="label">Исходная дорожка</div><h2>Кадр и звук</h2>${r("source", "Громкость видео, %", 0, 100, 1, p.sourceVolume ?? 100)}
 <p>Поставь курсор на нужный момент. Нажми «Зум» и укажи на кадре, что приблизить.</p>
 ${B("ed_zoom", "Приблизить кадр", "target", "primary")}${B("ed_caption", "Разделить главы титром", "pen")}${B("ed_goal", "Полосы и счётчики", "flag")}${B("ed_model", "Вставить 3D-модель", "box")}${B("dyn_capture", "Тянуть текущий кадр", "image")}</div>`;
  if(f.locked)return '<div class="stack"><b>'+esc(fxName(f))+'</b><p>Слой закреплён. Открой его для редактирования.</p>'+B("st_lock","Открыть слой","","mini on")+B("ed_deselect","Снять выделение","","mini")+'</div>';
  const zoom = f.type === "zoom",
    sound = f.type === "sounds";
  return `<div class="stack"><div class="between"><span class="label" style="color:${studioKind(f)[1]}">${f.design?.hud?"Слой · "+(edSelected+1):studioKind(f)[0]}</span>${Q("ed_deselect", "x", "К исходной дорожке")}</div>
 <h3>${esc(fxName(f))}</h3>
 ${f.stage18&&edLayers().some(l=>l.stage18===f.stage18&&l.plan18)?mini17("edit:"+f.stage18,"Правки сцены","spark"):""}
 ${!edMatches(f) ? `<small class="accent">Другой файл · ${esc(f.file)}</small>` : ""}
 ${studioLayerTools(f)}<div class="mPair">${q("at", "Старт, с", 0, 86400)}${q("duration", "Длина, с", 0.05, 86400)}</div>
 ${
   f.type === "grade"
     ? gradeControls(f, r)
     : zoom
       ? `${r("scale", "Приближение, ×", 1, 8, 0.05)}
 <div class="mPair">${q("rise", "Наезд, с", 0, 120, 0.05)}${q("fall", "Возврат, с", 0, 120, 0.05)}</div>
 <label>Движение<select data-edit="curve">${["Плавно", "Равномерно", "Резкий вход"].map((n, i) => `<option value="${i}" ${i === f.curve ? "selected" : ""}>${n}</option>`).join("")}</select></label>
 <div class="mPair">${q("x", "Фокус X, %", 0, 100, 0.1)}${q("y", "Фокус Y, %", 0, 100, 0.1)}</div>
 ${B("ed_pan", f.pan ? "Проезд камеры включён" : "Добавить проезд камеры", "arrow", "mini " + (f.pan ? "on" : ""))}
 ${f.pan ? `<div class="mPair">${q("endX", "Финиш X, %", 0, 100, 0.1)}${q("endY", "Финиш Y, %", 0, 100, 0.1)}</div><small>Shift + клик по кадру задаёт точку финиша.</small>` : ""}
 <small>Кликни в исходный кадр. Остаток времени — удержание. Возврат 0 даёт резкую склейку.</small><div class="tools">${B("ed_zoomPreset:0", "Удар", "", "mini")}${B("ed_zoomPreset:1", "Плавно", "", "mini")}${B("ed_zoomPreset:2", "Деталь", "", "mini")}${B("ed_zoomPreset:3", "Волна", "wave", "mini")}</div>
 ${r("ripple", "Сила волны, %", 0, 100)}${r("waves", "Число волн", 1, 5, 1, f.waves ?? 2)}`
       : sound
         ? `
 ${r("volume", "Громкость, %", 0, 100)}<div class="mPair">${q("offset", "Срез начала, с", 0, 3600, 0.05)}${q("fade", "Плавный край, с", 0, 120, 0.05)}</div>
 <div class="tools">${B("ed_loop", f.repeat ? "Зациклено" : "Зациклить", "loop", "mini " + (f.repeat ? "on" : ""))}${!f.mine && samples[f.i]?.[5] != null ? B("ed_beat", "Пик в курсор", "target", "mini") : ""}</div>${!f.mine && samples[f.i]?.[4] ? empty(esc(samples[f.i][4])) : ""}`
         : f.type === "motion"
           ? f.fight18?inspector19(f):f.design.hud?hudPanel(f.design):`${f.design.actor?performerSelect(f.design,'data-st="m.obj"')+villagePanel(f.design)+stFields(f.design,"m").select("performance","Действие",[[0,"Жесты по голосу"],...moPoses.map((n,i)=>[i+1,n])]):""}${f.design.photo?B("st_replace","Заменить картинку","image","mini"):""}<label>Быстрый текст<textarea data-quicktext maxlength="500" rows="2">${esc(f.design.title)}</textarea></label>${B("ed_design", "Изменить анимацию", "pen", "mini on")}<small>Потяни надпись или модель по кадру.</small>`
           : `${r("size", "Ширина, %", 2, 100)}${r("x", "Позиция X, %", 0, 100, 1, f.x ?? 50)}${r("y", "Позиция Y, %", 0, 100)}<small>Положение меняется мышью на кадре.</small>`
 }
 ${["gifs","motion"].includes(f.type)?animationPanel(f):""}<div class="tools">${B("ed_here", "В курсор", "clock", "mini")}${B("ed_preview", "Смотреть", "play", "mini")}</div>
 <div class="tools">${Q("ed_copy", "copy", "Дублировать слой")}${B("ed_mute", f.muted ? "Вернуть" : "Скрыть", "eye", "mini ghost")}${Q("ed_del", "trash", "Удалить слой")}</div></div>`;
}
function edDrawRows() {
  if (!ed) return;
  const duration = ed.duration,
    steps = Math.max(6, Math.floor(8 * edScale));
  bar19();
  const bars = lanes19().map(lane => '<div class="edRow">'+lane.map(({f,i})=>{
    const left=clamp(100*f.at/duration,0,99.8),width=clamp(100*f.duration/duration,.2,100-left);
    const [label,color,tip]=layerInfo19(f);
    return `<button class="edSegment ${studioGroup.has(f)?"stLayerGroup":""} ${edSelected===i?"picked":""} ${f.muted||!edMatches(f)?"edMuted":""}" data-layer="${i}" style="left:${left}%;width:${width}%;--ink:${color}" title="${esc(tip)} · ${edStamp(f.at)}"><span>${f.locked?"▣ ":""}${esc(label)}</span>${studioTicks(f)}${(f.design?.track?.nodes||[]).map(c=>`<em class="cueTick" style="left:${100*cueStart(f.design,c)/f.duration}%" title="${esc(c.text)}"></em>`).join("")}${f.locked?"":'<strong class="x19" title="Удалить этот фрагмент">×</strong>'}<i></i></button>`;
   }).join("")+'</div>').join("");
  $("#edRows").style.width = 100 * edScale + "%";
  html(
    "#edRows",
    `<div class="edRuler">${Array.from({ length: steps }, (_, i) => `<span>${duration / steps < 1 ? ((i * duration) / steps).toFixed(2) : clock((i * duration) / steps)}</span>`).join("")}</div><div class="edBase">${esc(mediaName || "Фон предпросмотра")} · ${current().sourceVolume ?? 100}%</div>${bars || '<div class="edRow"><small>Добавь зум, титры, GIF или звук</small></div>'}<i id="edNeedle" style="left:${(100 * playHead) / duration}%"></i>`,
  );
  fill("#edBounds", edStamp(edIn) + " — " + edStamp(edOut || duration));
}
function edUpdatePanel() {
  html("#edInspector", edInspector());
  edDrawRows();
  edTick();
}
function edRetime(){
 if(ed.v)return;
 ed.duration=Math.max(1,...edLayers().map(l=>l.at+l.duration));
 playHead=Math.min(playHead,ed.duration);$("#edScrub").max=ed.duration;
 if(edOut>ed.duration)edOut=0;
}
function edSetField(el) {
  const f = edLayer(),
    key = el.dataset.edit,
    val =
      key === "tint"
        ? el.value
        : el.tagName === "SELECT"
          ? +el.value
          : clamp(num(el.value), +el.min, +el.max);
  if (key === "source") {
    current().sourceVolume = val;
    if (ed.mainGain) ed.mainGain.gain.value = val / 100;
  } else if (key && f) {
    f[key] = val;
    if(key==="at"||key==="duration")edRetime();
    if (key === "duration") {
      f.trimmed = true;
      if (f.type === "motion" && !f.design.hold && !f.design.track)
        f.design.duration = clamp(val, 0.2, 90);
    }
  } else if (el.hasAttribute("data-quicktext") && f) {
    f.design.title = el.value;
  }
  if (el.previousElementSibling?.tagName === "OUTPUT")
    el.previousElementSibling.textContent = val;
  edDrawRows();
  edTick();
  save();
}
function edWire() {
  const panel = $("#edInspector");
  panel.onfocusin = (e) => {
    if (e.target.matches("input,textarea,select")) {
      edPause();
      edCheckpoint();
    }
  };
  panel.oninput = (e) => {
    if(e.target.id==="action19")return;
    if(studioInput(e,false))return;
    if (e.target.value !== "" || e.target.tagName === "TEXTAREA")
      edSetField(e.target);
  };
  panel.onchange = (e) => {
    if(e.target.id==="action19")return change19(e.target.value);
    if(studioInput(e,true))return;
    edSetField(e.target);
    if (e.target.dataset.edit === "mode") {
      edUpdatePanel();
      return;
    }
    if (e.target.type === "number" && e.target.dataset.edit && edLayer())
      e.target.value = edLayer()[e.target.dataset.edit];
  };
  const rows = $("#edRows");
  rows.onpointerdown = (e) => {
    if (cutting || e.button !== 0) return;
    edPause();
    const segment = e.target.closest("[data-layer]"),
      r = rows.getBoundingClientRect();
    const time = (evt) =>
      edRound(clamp((evt.clientX - r.left) / r.width, 0, 1) * ed.duration);
    if (!segment) {
      if (e.target.closest(".edBase")) {
        edSelected = -1;studioGroup.clear();
        edUpdatePanel();
      }
      edSeek(time(e));
      rows.setPointerCapture(e.pointerId);
      rows.onpointermove = (v) => edSeek(time(v));
      rows.onlostpointercapture = () => (rows.onpointermove = null);
      return;
    }
    const i = +segment.dataset.layer;
    if(e.target.closest(".x19")&&!e.shiftKey&&!e.ctrlKey&&!e.metaKey){e.preventDefault();e.stopPropagation();remove19([edLayers()[i]]);return}
    if(!select19(i,e))return;
    studioSlot=studioTab=0;studioEvent=-1;
    let f = edLayer(),
      original = f.at,
      len = f.duration,
      resizing = e.target.tagName === "I";
    const linked=edLayers().filter(l=>!l.locked&&l!==f&&((f.bundle&&l.bundle===f.bundle)||studioGroup.has(l))).map(l=>[l,l.at]);
    const snaps=edLayers().filter(l=>l!==f&&!linked.some(([v])=>v===l)).flatMap(l=>[l.at,l.at+l.duration]);
    edCheckpoint();
    edSeek(f.at + Math.min(f.duration * 0.45, 0.8));
    html("#edInspector", edInspector());
    rows.setPointerCapture(e.pointerId);
    rows.onpointermove = (v) => {
      let delta = edRound(((v.clientX - e.clientX) / r.width) * ed.duration);
      if (f.locked)return;
      if (Math.abs(v.clientX - e.clientX) < 2) return;
      if(!v.altKey){
        const edge=original+delta+(resizing?len:0),near=snaps.find(n=>Math.abs(n-edge)<ed.duration*7/r.width);
        if(near!=null)delta=near-original-(resizing?len:0)
      }
      if (resizing) {
        f.duration = edRound(
          clamp(len + delta, 0.05, ed.v?Math.max(0.05, ed.duration - original):86400),
        );
        f.trimmed = true;
      } else
        f.at = edRound(
          clamp(original + delta, 0, Math.max(0, ed.duration - 0.05)),
        );
      if(!resizing)for(const [l,at] of linked)l.at=edRound(Math.max(0,at+f.at-original));
      edSeek(f.at + Math.min(0.5, f.duration / 2));
      edDrawRows();
    };
    rows.onlostpointercapture = () => {
      rows.onpointermove = null;
      if (resizing && f.type==="motion"&&!f.design.hold&&!f.design.track)f.design.duration=clamp(f.duration,.2,90);
      edRetime();
      save();
      edUpdatePanel();
    };
  };
  const canvas = ed.c;
  canvas.onpointerdown = (e) => {
    const f = edLayer();
    if (!f || f.locked || f.type === "grade" || f.type === "sounds" || cutting) return;
    edPause();
    edCheckpoint();
    let b = canvas.getBoundingClientRect(),
      x = f.x ?? 50,
      y = f.y ?? 50;
    const point = (v) => [
      clamp(((v.clientX - b.left) * 100) / b.width, 0, 100),
      clamp(((v.clientY - b.top) * 100) / b.height, 0, 100),
    ];
    const [a, d] = point(e),
      txt =
        f.design && !f.design.hud &&
        ((!f.design.obj &&
          !f.design.photo &&
          !f.design.gif &&
          !f.design.track) ||
          (f.design.title &&
            Math.abs(d - f.design.ty) < Math.max(9, f.design.fontSize * 0.85)));
    const keys = txt
      ? ["tx", "ty"]
      : (f.design?.photo || f.design?.gif) && !f.design.obj
        ? ["px", "py"]
        : ["ox", "oy"];
    const moveGoal =
      f.design?.track?.route &&
      goalGrab(f.design, a, d, canvas.width, canvas.height);
    const movingTrack =
      f.design?.track &&
      !txt &&
      Math.abs(d - f.design.track.y) < f.design.track.size;
    const sceneTime = Math.min(f.duration, Math.max(0, playHead - f.at));
    const motionStart = f.design?.keys?.length
      ? tween(f.design, sceneTime)
      : null;
    if (f.design) {
      if (motionStart) Object.assign(f.design, keyValues(motionStart));
      x = f.design[keys[0]];
      y = f.design[keys[1]];
    }
    const origX = f.design?.track?.x,
      origY = f.design?.track?.y;
    canvas.setPointerCapture(e.pointerId);
    let move = (v) => {
      const [mx, my] = point(v);
      if (f.type === "zoom") {
        if (e.shiftKey) {
          f.pan = true;
          f.endX = edRound(mx);
          f.endY = edRound(my);
        } else {
          f.x = edRound(mx);
          f.y = edRound(my);
        }
      } else if (moveGoal) moveGoal(mx, my);
      else if (movingTrack) {
        const b = f.design.track;
        b.x = clamp(origX + mx - a, 0, 100);
        b.y = clamp(origY + my - d, 0, 100);
      } else if (f.design) {
        f.design[keys[0]] = Math.round(clamp(x + mx - a, 0, 100));
        f.design[keys[1]] = Math.round(clamp(y + my - d, 0, 100));
        if (motionStart) {
          const t = +Math.min(f.design.duration, sceneTime).toFixed(3);
          const spare = f.design.keys.filter((p) => Math.abs(p.t - t) > 0.009);
          if (spare.length < 80)
            f.design.keys = [...spare, { t, ...keyValues(f.design) }].sort(
              (a, b) => a.t - b.t,
            );
        }
      } else {
        f.x = Math.round(
          clamp(x + (mx - a) / Math.max(0.05, 1 - f.size / 100), 0, 100),
        );
        f.y = Math.round(
          clamp(
            y +
              (my - d) /
                Math.max(0.05, 1 - ((f.size / 100) * 0.7 * b.width) / b.height),
            0,
            100,
          ),
        );
      }
      edTick();
    };
    if (f.type === "zoom") {
      edSeek(f.at);
      move(e);
    }
    canvas.onpointermove = move;
    canvas.onlostpointercapture = () => {
      canvas.onpointermove = null;
      edUpdatePanel();
      save();
    };
  };
  canvas.ondragover = (e) => e.preventDefault();
  canvas.ondrop = (e) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (cutting || !file?.type.startsWith("video/")) return;
    resetFilm();
    source21=file;
    mediaName = file.name;
    mediaURL = URL.createObjectURL(file);
    videoProject = current().id;
    render();
  };
  $("#edScrub").oninput = (e) => edSeek(+e.target.value);
}
async function roomBind() {
  const v = $("#edSource"),
    c = $("#edPreview"),
    ctx = new AudioContext(),
    p = current();
  const state = (ed = {
    ctx,
    c,
    v,
    ready: false,
    sources: [],
    list: [],
    running: false,
    duration: Math.max(edLayers().length?1:10, ...edLayers().map((f) => f.at + f.duration)),
  });
  edWire();
  studioBind();
  try {
    if (v) {
      v.onerror = () => {
        if (ed === state && v.hasAttribute("src"))
          fill("#edStatus", "Кодек не поддерживается. Открой MP4 или WebM.");
      };
      if (v.readyState < 1)
        await new Promise((resolve, reject) => {
          v.addEventListener("loadedmetadata", resolve, { once: true });
          v.addEventListener(
            "error",
            () => reject(Error("Не удалось открыть видео")),
            { once: true },
          );
        });
      if (ed !== state) return;
      if (!Number.isFinite(v.duration))
        throw Error(
          "Нет хронометража. Выбери видео с сохранённой длительностью.",
        );
      state.duration = v.duration;
      const ratio = Math.min(1, 1280 / Math.max(v.videoWidth, v.videoHeight));
      c.width = Math.round(v.videoWidth * ratio);
      c.height = Math.round(v.videoHeight * ratio);
      state.mainGain = ctx.createGain();
      state.mainGain.gain.value = (p.sourceVolume ?? 100) / 100;
      ctx.createMediaElementSource(v).connect(state.mainGain);
      state.mainGain.connect(ctx.destination);
      v.onseeked = v.onloadeddata = () => {
        if (state === ed && !state.running && !cutting) edTick();
      };
    }
    if (edIn >= state.duration) edIn = 0;
    if (edOut > state.duration) edOut = 0;
    $("#edScrub").max = state.duration;
    edSeek(playHead);
    edDrawRows();
    let list = await prepareFX(ctx, -Infinity, Infinity);
    if (ed !== state) {
      freeFX(list);
      return;
    }
    state.list = list;
    for (let f of list)
      if ((f.mine || f.i < 24) && f.buffer && !f.origin.trimmed)
        f.origin.duration = edRound(f.buffer.duration);
    state.ready = true;
    if(pendingSeek18?.id===current().id){const t=pendingSeek18.t;pendingSeek18=null;edSeek(t)}
    edUpdatePanel();
    fill(
      "#edStatus",
      v
        ? ""
        : "",
    );
  } catch (e) {
    if (ed === state) fill("#edStatus", e.message);
  }
}
function edNewDesign(text) {
  moProject = current().id;
  moEditing = null;
  mo = {
    ...moDefaults,
    ...(text
      ? {
          obj: "",
          title: "ГЛАВА 01",
          ty: 48,
          style: 3,
          entry: 7,
          font: 1,
          fontSize: 14,
        }
      : {}),
  };
  moPane = text ? 0 : 1;
  moTime = 0.9;
  nav("motion");
}
async function roomAction(k, x) {
  if (!ed || cutting) return;
  if(edLayer()?.locked&&["ed_here","ed_design"].includes(k))return;
  if (!["ed_play", "ed_scale", "ed_full", "ed_folder"].includes(k)) edPause();
  let f = edLayer(),
    p = current(),
    arr = edLayers();
  switch (k) {
    case "ed_play":
      return edPlay();
    case "ed_step":
      return edSeek(playHead + Number(x) / 30);
    case "ed_scale":
      edScale = clamp(edScale * (Number(x) > 0 ? 2 : 0.5), 1, 64);
      edDrawRows();
      fill("#edScale", edScale + "×");
      $("#edRail").scrollLeft =
        ($("#edRail").scrollWidth * playHead) / ed.duration -
        $("#edRail").clientWidth * 0.45;
      return;
    case "ed_full":
      return document.fullscreenElement
        ? document.exitFullscreen()
        : $(".edScreen").requestFullscreen();
    case "ed_undo":
      return edUndo(false);
    case "ed_redo":
      return edUndo(true);
    case "ed_deselect":
      edSelected = -1;studioGroup.clear();
      return edUpdatePanel();
    case "ed_goal":
      return startGoals();
    case "ed_model":
      return edNewDesign(false);
    case "ed_caption":
      return edNewDesign(true);
    case "ed_music":
      fxTab = "sounds";
      fxMode = "Музыка";
      fxSearch = "";
      return nav("sounds");
    case "ed_design":
      if(f.design.overlay18)return revise18(f.stage18);
      if(f.design.world){worldEditing17=f;p.world17=structuredClone(f.design.world);return nav("world17")}
      if(f.design.info17)return infoDialog17(f.design.info17.kind,f);
      if (f.design.actor) {
        castInit(f.design, f);
        return nav("actor");
      }
      if (f.design.track?.route) return startGoals(f);
      moEditing = f;
      mo = structuredClone(f.design);
      if (!mo.hold && !mo.track) mo.duration = clamp(f.duration, 0.2, 90);
      moProject = p.id;
      moPane = mo.rig ? 6 : mo.track ? 4 : 0;
      moTime = mo.duration * 0.45;
      return nav("motion");
    case "ed_color":
      return gradePicker();
    case "ed_grade": {
      const mode = +x;
      closePop();
      edCheckpoint();
      const at = Math.min(playHead, Math.max(0, ed.duration - 0.05));
      const duration = edRound(Math.min(mode ? 0.48 : 2, ed.duration - at));
      edSelected =
        arr.push({
          type: "grade",
          mode,
          amount: mode ? 42 : 100,
          soft: 0,
          tint: gradeColors[3],
          i: 0,
          file: mediaName,
          at,
          duration,
          volume: 0,
          y: 50,
          size: 100,
        }) - 1;
      playHead = at + duration * (mode ? 0.08 : 0.5);
      projectAction();
      return edRebuild();
    }
    case "ed_zoom":
      edCheckpoint();
      edSelected =
        arr.push({
          type: "zoom",
          file: mediaName,
          i: 0,
          volume: 0,
          at: edRound(playHead),
          duration: 1.75,
          scale: 1.8,
          rise: 0.32,
          fall: 0.38,
          x: 50,
          y: 50,
          size: 100,
          curve: 0,
        }) - 1;
      projectAction();
      edRebuild();
      return;
    case "ed_pan":
      edCheckpoint();
      f.pan = !f.pan;
      f.endX ??= f.x < 50 ? 75 : 25;
      f.endY ??= f.y;
      edUpdatePanel();
      edTick();
      save();
      return;
    case "ed_zoomPreset":
      edCheckpoint();
      Object.assign(
        f,
        [
          {
            scale: 2.4,
            ripple: 0,
            rise: 0.07,
            fall: 0.18,
            duration: 0.55,
            curve: 2,
          },
          {
            scale: 1.55,
            ripple: 0,
            rise: 1.4,
            fall: 1.3,
            duration: 4,
            curve: 0,
          },
          {
            scale: 3,
            ripple: 0,
            rise: 0.4,
            fall: 0.35,
            duration: 3.5,
            curve: 0,
          },
          {
            scale: 1.75,
            rise: 0.24,
            fall: 0.4,
            duration: 1.1,
            curve: 2,
            ripple: 72,
            waves: 2,
          },
        ][+x],
      );
      edSeek(f.at + f.duration / 2);
      edUpdatePanel();
      save();
      return;
    case "ed_swap19":
      if(f?.fight18)return change19(f.fight18.role,true);
      return;
    case "ed_replay19":
      if(!f||!ed.ready)return;
      edSeek(Math.max(0,f.at-.16));
      ed.until19=f.at+f.duration+.16;
      return edPlay();
    case "ed_clear":
      studioGroup.clear();edSelected=-1;return edUpdatePanel();
    case "ed_del":
      return remove19(selection19());
    case "ed_copy":
      edCheckpoint();
      edSelected =
        arr.push({
          ...structuredClone(f),id:uid(),plan18:undefined,stage18:undefined,shot18:undefined,
          at: edRound(
            Math.max(0, Math.min(ed.duration - 0.05, f.at + f.duration)),
          ),
        }) - 1;
      return edRebuild();
    case "ed_mute":
      edCheckpoint();
      f.muted = !f.muted;
      return edRebuild();
    case "ed_here":
      edCheckpoint();
      f.at = edRound(playHead);
      f.file = mediaName;
      return edRebuild();
    case "ed_preview":
      edSeek(Math.max(0, f.at - 0.3));
      return edPlay();
    case "ed_loop":
      edCheckpoint();
      f.repeat = !f.repeat;
      edUpdatePanel();
      save();
      return;
    case "ed_beat":
      edCheckpoint();
      f.at = edRound(Math.max(0, playHead - samples[f.i][5] + num(f.offset)));
      edUpdatePanel();
      save();
      return;
    case "ed_fav": {
      const list = [
        ...new Set([
          ...(db.fxFav || []),
          ...Object.keys(db.fxUses || {}).sort(
            (a, b) => db.fxUses[b] - db.fxUses[a],
          ),
        ]),
      ]
        .filter((s) => /^(sounds|gifs)-\d+$/.test(s))
        .slice(0, 35);
      return modal(
        "Избранное и частые",
        `<div class="wrap">${
          list
            .map((k) => {
              const [type, i] = k.split("-");
              return B(
                "ed_quick:" + k,
                esc((type === "sounds" ? samples : reactions)[i]?.[0]),
                type === "sounds" ? "sound" : "image",
                "mini",
              );
            })
            .join("") ||
          empty("Пока пусто. Отметь вставки звёздочкой в каталоге.")
        }</div>`,
      );
    }
    case "ed_quick": {
      const [type, i] = x.split("-"),
        sound = type === "sounds";
      closePop();
      edCheckpoint();
      edSelected =
        arr.push({
          type,
          i: +i,
          file: mediaName,
          at: edRound(playHead),
          duration: sound ? samples[i][2] : 1.6,
          x: 50,
          y: 55,
          size: 45,
          volume: isMusic(+i) ? 17 : 60,
        }) - 1;
      projectAction();
      return edRebuild();
    }
    case "ed_range":
      edPause();
      return modal(
        "Границы экспорта",
        field("От, с", "edA", edIn, 'type="number" step=".001" min="0"') +
          B("ed_from", "Взять текущий кадр", "clock", "mini ghost") +
          field(
            "До, с",
            "edB",
            edRound(edOut || ed.duration),
            'type="number" step=".001" min="0"',
          ) +
          B("ed_to", "Взять текущий кадр", "clock", "mini ghost") +
          '<div class="wrap">' +
          B("ed_all", "Весь ролик", "clip") +
          B("ed_set", "Применить", "check", "primary") +
          "</div>",
      );
    case "ed_from":
    case "ed_to":
      $(k === "ed_from" ? "#edA" : "#edB").value = edRound(playHead);
      return;
    case "ed_set":
    case "ed_all": {
      const a = k === "ed_all" ? 0 : clamp(+$("#edA").value, 0, ed.duration),
        b =
          k === "ed_all"
            ? ed.duration
            : clamp(+$("#edB").value, 0, ed.duration);
      if (b - a < 0.25) throw Error("Нужен фрагмент от 0,25 секунды");
      edIn = a;
      edOut = b;
      edSeek(a);
      edDrawRows();
      closePop();
      return;
    }
    case "ed_folder":
      return fetch("movie?op=folder", { method: "POST" });
    case "ed_export":
      if(!ed.v) return studioExportDialog();
      if (!ed.ready)
        throw Error("Слои ещё не готовы. Проверь сообщение под кадром.");
      edPause();
      const mp4 = MediaRecorder.isTypeSupported(
        "video/mp4;codecs=avc1.42E028,mp4a.40.2",
      );
      return modal(
        "Экспорт ролика",
        `<div class="between"><b>${edStamp(edIn)} — ${edStamp(edOut || ed.duration)}</b>${B("ed_range", "Изменить", "clip", "mini")}</div>
 <div class="mPair"><label>Контейнер<select id="edFormat">${mp4 ? "<option>MP4</option>" : ""}<option>WebM</option></select></label><label>Длинная сторона<select id="edSize"><option value="1920">До 1920</option><option value="1280">До 1280</option><option value="960">До 960</option></select></label></div>
 <small>30 к/с · исходные пропорции. Экспорт идёт в реальном времени. Оставь окно открытым на ${clock((edOut || ed.duration) - edIn)}. ${pc.desktop ? "Видео сохранится в папке Exports студии." : ""}</small>
 ${B("ed_render", "Начать экспорт", "dl", "primary")}`,
      );
    case "ed_render":
      return renderMovie();
  }
}
async function renderMovie() {
  const state = ed,
    { v, c, ctx, mainGain, list } = ed,
    from = edIn,
    to = edOut || state.duration,
    format = $("#edFormat").value.toLowerCase(),
    max = +$("#edSize").value;
  const ratio = Math.min(1, max / Math.max(v.videoWidth, v.videoHeight)),
    dest = ctx.createMediaStreamDestination(),
    original = [c.width, c.height],
    position = playHead;
  const mimeType =
    format === "mp4"
      ? "video/mp4;codecs=avc1.42E028,mp4a.40.2"
      : "video/webm;codecs=vp8,opus";
  let writer,
    cam,
    id = "",
    chain = Promise.resolve(),
    writeError = null,
    count = 0,
    stopped = false,
    abort = false,
    failed,
    parts = [],
    saved = "",
    native = !!pc.desktop;
  const post = async (op, n = 0, body) => {
    const response = await fetch(
      `movie?op=${op}&format=${format}&id=${id}&n=${n}`,
      { method: "POST", body },
    );
    if (!response.ok) throw Error("Ошибка записи. Проверь свободное место.");
    return response.text();
  };
  edPause();
  closePop();
  cutting = true;
  $("#body").inert = true;
  $("#side").inert = true;
  const notice = document.createElement("section");
  notice.className = "renderProgress";
  notice.innerHTML =
    '<b>Подготовка видео…</b><progress max="1" value="0"></progress><button type="button">Отмена</button>';
  document.body.append(notice);
  notice.querySelector("button").onclick = () => (abort = true);
  try {
    await ctx.resume();
    await document.fonts.ready;
    if (native) id = await post("begin");
    c.width = Math.floor((v.videoWidth * ratio) / 2) * 2;
    c.height = Math.floor((v.videoHeight * ratio) / 2) * 2;
    v.currentTime = from;
    if (v.seeking)
      await new Promise((ok, fail) => {
        v.addEventListener("seeked", ok, { once: true });
        v.addEventListener("error", fail, { once: true });
      });
    edPaint(state, from);
    mainGain.disconnect();
    mainGain.connect(dest);
    cam = c.captureStream(30);
    cam.addTrack(dest.stream.getAudioTracks()[0]);
    writer = new MediaRecorder(cam, {
      mimeType,
      videoBitsPerSecond: c.width * c.height > 1e6 ? 9000000 : 5000000,
      audioBitsPerSecond: 192000,
    });
    const done = new Promise((resolve) => {
      writer.ondataavailable = (evt) => {
        if (!evt.data.size) return;
        if (native) {
          const n = count++;
          chain = chain
            .then(() => (writeError ? null : post("part", n, evt.data)))
            .catch((e) => (writeError = e));
        } else parts.push(evt.data);
      };
      writer.onstop = () => {
        stopped = true;
        resolve();
      };
      writer.onerror = (evt) => {
        failed = evt.error || Error("Ошибка видеокодека");
      };
    });
    writer.start(1000);
    await v.play();
    state.sources = soundFX(ctx, list, v.currentTime, dest);
    const start = performance.now();
    while (!abort && !failed && !writeError && !document.hidden && !stopped) {
      const t = v.currentTime;
      edPaint(state, t);
      const q = clamp((t - from) / (to - from), 0, 1);
      notice.querySelector("b").textContent =
        `Экспорт · ${Math.round(q * 100)}% · ${clock(t - from)} / ${clock(to - from)}`;
      notice.querySelector("progress").value = q;
      if (
        t >= to - 0.018 ||
        v.ended ||
        v.paused ||
        performance.now() - start > 1000 * (to - from + 8)
      )
        break;
      await new Promise((resolve) => {
        let done = false;
        const finish = () => {
          if (!done) {
            done = true;
            resolve();
          }
        };
        requestAnimationFrame(finish);
        setTimeout(finish, 180);
      });
    }
    edPause();
    if (writer.state !== "inactive") writer.stop();
    await done;
    await chain;
    if (failed || writeError) throw failed || writeError;
    if (abort) throw Error("Экспорт отменён");
    if (v.currentTime < to - 0.12 || !(native ? count : parts.length))
      throw Error("Экспорт прерван. Оставь окно видимым до завершения.");
    if (native) {
      saved = await post("finish", count);
      id = "";
    } else
      download(
        "Forge-" + safeAsset(mediaName.replace(/\.[^.]+$/, "")) + "." + format,
        new Blob(parts, { type: "video/" + format }),
      );
    current().clipExports = num(current().clipExports) + 1;
    projectAction();
    award();
    save(true);
  } catch (e) {
    abort = true;
    toast(e.message || "Не удалось сохранить видео. Попробуй WebM.");
  } finally {
    if (writer?.state === "recording") writer.stop();
    edPause();
    cam?.getTracks().forEach((track) => track.stop());
    mainGain.disconnect();
    mainGain.connect(ctx.destination);
    await chain;
    if (id) await post("cancel").catch(() => {});
    [c.width, c.height] = original;
    cutting = false;
    $("#body").inert = false;
    $("#side").inert = false;
    notice.remove();
    edSeek(position);
  }
  if (!abort) {
    if (saved)
      modal(
        "Видео сохранено",
        "<b>" +
          esc(saved) +
          "</b>" +
          B("ed_folder", "Показать в папке", "folder", "primary"),
      );
    else toast("Видео готово");
  }
}
document.addEventListener("keydown", (e) => {
  if (
    page !== "room" ||
    !ed ||
    cutting ||
    $("#pop").open ||
    e.target.closest("input,textarea,select") ||
    e.altKey
  )
    return;
  const key = e.ctrlKey
    ? {
        KeyZ: e.shiftKey ? "ed_redo" : "ed_undo",
        KeyY: "ed_redo",
        KeyD: "ed_copy",
      }[e.code]
    : {
        Space: "ed_play",
        Delete: "ed_del",
        Backspace: "ed_del",
        Escape: "ed_clear",
        KeyZ: "ed_zoom",
        ArrowLeft: "ed_step:-1",
        ArrowRight: "ed_step:1",
      }[e.code];
  if (!key) return;
  e.preventDefault();
  if (!edLayer() && ["ed_copy", "ed_del"].includes(key)) return;
  roomAction(...key.split(":")).catch((e) => toast(e.message));
});
