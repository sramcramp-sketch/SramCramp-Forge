"use strict";
const vault = {
  source: "java",
  group: "Все",
  q: "",
  pick: "personal_totem",
  fx: null,
  pose: null,
  light: 0,
  limit: 64,
  text: "",
  paused: false,
  spin: false,
  focus: false,
  faces: false,
};
const vaultLead = [
  "personal_totem",
  "personal_warden_totem",
  "personal_warden",
  "personal_diamond_sword",
  "personal_diamond_pickaxe",
  "personal_mace",
  "personal_dragon",
  "personal_wither",
  "mc_plush",
  "mc_angel",
  "mc_devil",
  "mc_doll",
  "mc_mini",
  "mc_axolotl",
  "mc_duck",
  "personal_diamond_sword",
  "personal_enchanted_sword",
  "mc2_diamond_spear",
  "mc_wind",
  "mc_violet",
  "mc0_diamond_pickaxe",
  "mc1_emerald_sword",
  "mc_diamond_block",
  "mc7_iron_sword",
];
const mcPublic = () => Object.keys(javaObjects);
const vaultOrdered = () => [
  ...new Set([
    ...vaultLead.filter((k) => mcInfo(k)),
    ...Object.keys(mcPersonal),
    ...mcPublic(),
  ]),
];
function vaultKeys(source) {
  const all = vaultOrdered(),
    other = [
      ...Object.keys(emblems),
      ...Object.keys(models3D).filter((k) => !emblems[k]),
    ],
    custom = Object.keys(db.customArt || {});
  switch (source) {
    case "vanilla": return Object.keys(vanilla);
    case "java":
      return [...Object.keys(vanilla), ...all];
    case "personal":
      return Object.keys(mcPersonal);
    case "packs":
      return mcPublic();
    case "legacy":
      return other;
    case "boss":
      return other.filter((k) => moRow(k)[1] === "Боссы");
    case "favs":
      return (db.artFav || []).filter(
        (k) => mcInfo(k) || models3D[k] || db.customArt?.[k],
      );
    case "mine":
      return custom;
    case "all":
      return [
        ...Object.keys(vanilla),
        ...Object.keys(emblems),
        ...all,
        ...other.filter((k) => !emblems[k]),
        ...custom,
        ...Object.keys(mcCustom),
      ];
    default:
      return Object.keys(mcCustom).filter(
        (k) => mcCustom[k].imported === source,
      );
  }
}
function vaultSelect(source) {
  const opts = [
    ["java", "Minecraft"],
    ["vanilla","Ваниль · "+gameVersion],
    ["packs", "Java · модели авторов"],
    ["personal", "Мои скриншоты"],
    ...packNames,
    ["boss", "Боссы · Forge"],
    ["legacy", "Forge · классика"],
    ["mine", "Мои PNG и GLB"],
    ["favs", "Избранное"],
    ["all", "Вся библиотека"],
  ];
  return opts
    .map(([s, t]) => {
      const n = vaultKeys(s).length;
      return n || s === source || s === "favs"
        ? `<option value="${esc(s)}" ${s === source ? "selected" : ""}>${esc(t)} · ${n}</option>`
        : "";
    })
    .join("");
}
function vaultThumb(k) {
  const a = mcInfo(k);
  if (a?.skin && !mcSkin()) return I("people");
  let thumb = mcThumb(k) || modelThumbs[k] || db.customArt?.[k]?.preview;
  return thumb
    ? `<img draggable="false" alt="" class="${a?.vanilla || a?.personal || a?.imported ? "crisp" : ""}" loading="lazy" src="${esc(thumb)}">`
    : I("box");
}
function vaultType(k) {
  const a = mcInfo(k);
  if (a?.cube) return "3D";
  if (a?.personal) return a.resolution;
  if (a?.elements) return "3D";
  if (a) return a.group === "Блоки" ? "Куб" : "PNG";
  return typeof models3D[k]?.[2] === "number" ||
    db.customArt?.[k]?.kind === "glb"
    ? "GLB"
    : "Пиксели";
}
function vaultList() {
  const q = vault.q.toLowerCase().replaceAll("ё", "е").trim().split(/\s+/);
  let list = vaultKeys(vault.source);
  return list.filter((k) => {
    const [name, group] = moRow(k),
      a = mcInfo(k);
    const string = [
      k,
      name,
      group,
      a?.path,a?.english,a?.keywords,a?.id?.replaceAll("_"," "),
      a?.pack,
      a?.personal ? "ваниль vanilla" : "",
      mcSource(k)?.author,
      k === "mc_plush" ? "скин" : "",
    ]
      .join(" ")
      .toLowerCase()
      .replaceAll("ё", "е");
    return (
      (vault.group === "Все" || vault.group === group) &&
      q.every((w) => string.includes(w)) &&
      (!vault.faces || a?.cube || a?.elements || vaultType(k) === "GLB")
    );
  });
}
function vaultFilters() {
  const keys = vaultKeys(vault.source),
    groups = [...new Set(keys.map((k) => moRow(k)[1]))];
  return ["Все", ...groups]
    .map((g) =>
      B(
        "va_cat:" + g,
        g +
          " <span>" +
          (g === "Все"
            ? keys.length
            : keys.filter((k) => moRow(k)[1] === g).length) +
          "</span>",
        "",
        "mini " + (vault.group === g ? "on" : "ghost"),
      ),
    )
    .join("");
}
function vaultCards() {
  const keys = vaultList(),
    n = keys.length;
  return (
    (keys
      .slice(0, vault.limit)
      .map((k, j) => {
        const row = moRow(k),
          a = mcInfo(k);
        return `<button type="button" class="vaultCard ${vault.pick === k ? "picked" : ""}" data-a="va_pick:${k}" data-k="${k}" title="${esc(row[0] + " · " + mcSource(k).author)}" style="--vc:${palettes[defaultMove(k)]};--delay:${Math.min(j, 10) * 17}ms"><span class="vStamp">${vaultType(k)}</span>${db.artFav?.includes(k) ? '<span class="vStar">★</span>' : ""}<span class="vThumb">${vaultThumb(k)}</span><b>${esc(row[0])}</b><small>${esc(a?.skin ? "Твой скин" : a?.imported ? a.pack : mcSource(k).author)}</small></button>`;
      })
      .join("") ||
      `<div class="vNull">${I("search")}<h2>Пока пусто</h2>${B("va_reset", "Сбросить фильтры", "undo", "mini")}</div>`) +
    (n > vault.limit
      ? B(
          "va_more",
          "Ещё " + Math.min(64, n - vault.limit) + " из " + (n - vault.limit),
          "down",
          "vMore",
        )
      : "")
  );
}
function vaultDesign() {
  const m = actionPreset(
    vault.pick,
    vault.fx ?? defaultMove(vault.pick),
    vault.text,
  );
  if (vault.pose) Object.assign(m, vault.pose);
  m.ratio = vault.text ? 0 : 1;
  return m;
}
function vaultHero() {
  const k = vault.pick,
    a = mcInfo(k),
    src = mcSource(k),
    m = vaultDesign(),
    fav = db.artFav?.includes(k);
  return `<div class="vFrame bg${vault.light}" style="--vlight:${m.fxColor}">
 <div class="vOrbit"></div><div class="vTop">${pill(vaultType(k) + (a?.elements ? " · " + a.elements.length + " эл." : ""))}<div class="row">${Q("va_light", "image", "Сменить подложку")}${Q("va_expand", "expand", "Развернуть просмотр")}${B("va_star", "", "star", fav ? "ghost square gold" : "ghost square", "В избранное")}</div></div>
 <canvas id="vCanvas" width="720" height="720"></canvas><div class="vTransport">${Q("va_play", vault.paused ? "play" : "pause", "Воспроизведение")}${Q("va_again", "loop", "Повторить эффект")}${B("va_spin", "360°", "", vault.spin ? "mini on" : "mini ghost", "Автовращение")}<small>Тяни для поворота</small>${Q("va_pose", "undo", "Сбросить ракурс")}</div><div id="vMessage"></div>
 </div>
 <div class="vInfo"><div class="between"><div><h2>${esc(moRow(k)[0])}</h2><small>${esc(src.author + " · " + src.license)}</small></div>${Q("va_source", "link", "Открыть источник и лицензию")}</div>
 <div class="vControls"><label>Анимация<select id="vBurst">${moves.map((v, i) => `<option value="${i}" ${m.burst === i ? "selected" : ""}>${v}</option>`).join("")}</select></label>
 <label>Подпись<input id="vText" maxlength="160" placeholder="Например, ЦЕЛЬ" value="${esc(vault.text)}"></label></div>
 <div class="vActions">${humanoid(k)?B("va_cast","В персонажа","people","mini on"):""}${B("va_edit", "В редактор", "pen", "primary")}${B("va_add", "На таймлайн", "plus", "")}${Q("va_png", "dl", "Скачать PNG без фона")}</div></div>`;
}
function vaultPage() {
  if (
    !vaultKeys("all").includes(vault.pick) ||
    (mcInfo(vault.pick)?.skin && !mcSkin())
  )
    vault.pick = mcPersonal.personal_diamond_sword
      ? "personal_diamond_sword"
      : "mc_angel";
  return `<div class="vaultHead"><div class="vSearch">${I("search")}<input type="search" id="vFind" placeholder="Алмазная кирка, diamond_pickaxe…" value="${esc(vault.q)}"></div>
 <select id="vCollection" aria-label="Коллекция">${vaultSelect(vault.source)}</select>
 ${B("va_geometry", "Только 3D", "box", "mini " + (vault.faces ? "on" : "ghost"))}${B("va_favorite", "", "star", "square " + (vault.source === "favs" ? "gold" : "ghost"), "Избранное")}${B("va_import", "Открыть JAR / ZIP", "folder", "mini")}</div>
 <section class="vaultSpace ${vault.focus ? "vf" : ""}">
 <div class="vBrowse"><div class="vChips">${vaultFilters()}</div>
 <div class="vBoard">${vaultCards()}</div><div class="vBottom"><span id="vCount">${vaultList().length} в подборке</span>${B("va_notice", "Лицензии паков", "dl", "mini ghost")}${B("va_help", "Импорт текстур", "book", "mini ghost")}</div></div>
 <div class="vShow">${vaultHero()}</div></section><input type="file" id="vFile" hidden accept=".jar,.zip">`;
}
let vaultTimer = 0,
  vaultGeneration = 0,
  vTime = 0;
function vaultBind() {
  $("#vFind").oninput = (e) => {
    vault.q = e.target.value;
    vault.limit = 64;
    vaultGrid();
  };
  $("#vCollection").onchange = (e) => vaultSource(e.target.value);
  $("#vFile").onchange = (e) =>
    mcImportArchive(e.target.files[0]).catch((e) => {
      closePop();
      toast(e.message);
    });
  $(".vBoard").ondblclick = (e) => {
    const k = e.target.closest("[data-k]")?.dataset.k;
    if (k && vault.pick === k)
      vaultAction("va_edit").catch((e) => toast(e.message));
  };
  vaultPreviews();
  vaultAnimate();
}
function vaultPreviews() {
  const cards = $$(".vBoard [data-k]");
  const obs = new IntersectionObserver(
    (entries) => {
      for (const item of entries) {
        if (!item.isIntersecting) continue;
        const target = item.target,
          k = target.dataset.k;
        obs.unobserve(target);
        if (!target.isConnected) continue;
        newPreview(k, 152)
          .then(() => {
            if (target.isConnected)
              target.querySelector(".vThumb").innerHTML = vaultThumb(k);
            if ((mcInfo(k)?.imported || mcInfo(k)?.vanilla) && vault.pick !== k) ForgeObjects.reset(k);
          })
          .catch(() => {});
      }
    },
    { root: $(".vBoard"), rootMargin: "70px" },
  );
  for (const card of cards) {
    const key = card.dataset.k,
      a = mcInfo(key);
    if (a && !mcThumb(key) && (!a.skin || mcSkin())) obs.observe(card);
  }
}
function vaultSource(s) {
  vault.source = s;
  vault.group = "Все";
  vault.q = "";
  vault.limit = 64;
  vault.faces = false;
  const keys = vaultList();
  if (!keys.includes(vault.pick) && keys.length) {
    vault.pick = keys.find((k) => !mcInfo(k)?.skin || mcSkin()) || keys[0];
    vault.fx = null;
    vault.pose = null;
  }
  render();
}
function vaultGrid(preserve = false) {
  let y = preserve ? $(".vBoard").scrollTop : 0;
  html(".vChips", vaultFilters());
  html(".vBoard", vaultCards());
  fill("#vCount", vaultList().length + " в подборке");
  $(".vBoard").scrollTop = y;
  vaultPreviews();
}
function vaultRefresh(reset = true) {
  if (reset) vTime = 0;
  html(".vShow", vaultHero());
  vaultAnimate();
}
async function vaultAnimate() {
  const c = $("#vCanvas"),
    g = c.getContext("2d"),
    token = ++vaultGeneration;
  cancelAnimationFrame(vaultTimer);
  $("#vBurst").onchange = (e) => {
    vault.fx = +e.target.value;
    vault.paused = false;
    vaultRefresh();
  };
  $("#vText").oninput = (e) => {
    vault.text = e.target.value;
    vTime = 0.95;
  };
  let m = vaultDesign();
  c.onpointerdown = (e) => {
    c.setPointerCapture(e.pointerId);
    let { yaw, tilt } = vaultDesign();
    vault.spin = false;
    $('[data-a="va_spin"]').classList.remove("on");
    c.onpointermove = (v) => {
      vault.pose = {
        yaw: ((yaw + (v.clientX - e.clientX) * 0.85 + 540) % 360) - 180,
        tilt: clamp(tilt + (v.clientY - e.clientY) * 0.65, -95, 95),
      };
    };
    c.onlostpointercapture = () => (c.onpointermove = null);
  };
  try {
    await ensureObj(vault.pick);
  } catch (e) {
    if (token === vaultGeneration) {
      fill("#vMessage", e.message);
      if (mcInfo(vault.pick)?.skin)
        $("#vMessage").insertAdjacentHTML(
          "beforeend",
          B("va_skin", "Выбрать скин", "folder", "mini"),
        );
    }
    return;
  }
  if (token !== vaultGeneration) return;
  let last = 0,
    start = performance.now(),
    saved = "";
  const step = (now) => {
    if (!c.isConnected || token !== vaultGeneration) return;
    vaultTimer = requestAnimationFrame(step);
    if (document.hidden || now - last < 32) return;
    last = now;
    if (!vault.paused && db.motion)
      vTime = (vTime + Math.min(0.1, (now - start) / 1000)) % m.duration;
    else if (!db.motion && !vTime) vTime = 1.35;
    start = now;
    let state = [
      vTime,
      vault.spin,
      vault.pose?.yaw,
      vault.pose?.tilt,
      vault.text,
    ].join();
    if (saved === state) return;
    saved = state;
    m = vaultDesign();
    if (vault.spin) {
      m.yaw += (vTime * 360) / m.duration;
      m.spin = 4;
      m.burst = 0;
      m.entry = 9;
      m.exit = 0;
    }
    const width = m.title ? 960 : 720,
      height = m.title ? 540 : 720;
    if (c.width !== width) {
      c.width = width;
      c.height = height;
    }
    g.clearRect(0, 0, width, height);
    drawMotion(g, width, height, m, vTime, m.duration);
  };
  step(start);
}
function openDesign(m, pane = 1) {
  mo = { ...m };
  moProject = current().id;
  moEditing = null;
  moGroup = "Все";
  moCatalog = mcInfo(m.obj)?.imported || "all";
  moSearch = "";
  moPane = pane;
  moTime = 0;
  moPlaying = true;
  moRemember();
  nav("motion");
}
async function vaultAction(k, x) {
  const id = vault.pick;
  switch (k) {
    case "va_import":
      $("#vFile").value = "";
      return $("#vFile").click();
    case "va_help":
      return modal(
        "Предметы твоей версии",
        `<p>Выбери ZIP ресурс-пака или клиентский JAR, который у тебя уже есть. В стандартном лаунчере папку версий можно открыть через Win + R.</p><input readonly value="%APPDATA%\\.minecraft\\versions"><small>В папке нужной версии выбери файл с расширением .jar. Forge читает PNG и поддерживаемые модели из assets. Код внутри архива не запускается. Не все лаунчеры хранят файлы в одном месте.</small>${B("va_browse", "Выбрать архив", "folder", "primary")}`,
      );
    case "va_browse":
      closePop();
      return vaultAction("va_import");
    case "va_skin":
      openDesign(actionPreset("skin"));
      return motionAction("mo_upload");
    case "va_notice":
      return download(
        "Forge-Java-Licenses.txt",
        await (await fetch("java-credits.txt")).blob(),
      );
    case "va_reset":
      return vaultSource("all");
    case "va_favorite":
      return vaultSource(vault.source === "favs" ? "java" : "favs");
    case "va_geometry":
      vault.faces = !vault.faces;
      vault.limit = 64;
      return render();
    case "va_cat":
      vault.group = x;
      vault.limit = 64;
      return vaultGrid();
    case "va_more":
      vault.limit += 64;
      return vaultGrid(true);
    case "va_pick":
      vault.pick = x;
      vault.pose = null;
      vault.fx = null;
      vault.paused = false;
      vault.spin = false;
      for (const el of $$(".vaultCard"))
        el.classList.toggle("picked", el.dataset.k === x);
      return vaultRefresh();
    case "va_star":
      db.artFav ??= [];
      db.artFav = db.artFav.includes(id)
        ? db.artFav.filter((q) => q !== id)
        : [...db.artFav, id];
      save();
      vaultGrid(true);
      return vaultRefresh(false);
    case "va_play":
      vault.paused = !vault.paused;
      return vaultRefresh(false);
    case "va_spin":
      vault.spin = !vault.spin;
      vault.paused = false;
      return vaultRefresh();
    case "va_again":
      vault.paused = false;
      return vaultRefresh();
    case "va_light":
      vault.light = (vault.light + 1) % 3;
      return vaultRefresh(false);
    case "va_expand":
      vault.focus = !vault.focus;
      $(".vaultSpace").classList.toggle("vf", vault.focus);
      return;
    case "va_pose":
      vault.pose = null;
      vault.spin = false;
      return vaultRefresh(false);
    case "va_cast":{const actor=castDesign();actor.obj=id;actor.actor.set=0;castInit(actor);return nav("actor")}
    case "va_edit":
      return openDesign(vaultDesign());
    case "va_add": {
      const m = vaultDesign();
      await ensureScene(m);
      mo = m;
      moProject = current().id;
      moEditing = null;
      return motionAction("mo_apply");
    }
    case "va_png": {
      const m = vaultDesign();
      await ensureObj(id);
      const c = document.createElement("canvas");
      c.width = c.height = 1280;
      m.title = "";
      m.size = 98;
      m.oy = 50;
      m.spin = 4;
      m.burst = 0;
      drawMotion(c.getContext("2d"), 1280, 1280, m, 1.35, m.duration);
      return download(
        "Forge-" + safeAsset(moRow(id)[0]) + ".png",
        await moBlob(c),
      );
    }
    case "va_source": {
      const info = mcSource(id),
        a = mcInfo(id);
      return modal(
        esc(moRow(id)[0]),
        `<h3>${esc(info.title)}</h3><span>${esc(info.author)} · ${esc(info.license)}</span>
 <p>${a?.cube ? "У куба три видимые грани сняты с твоего скриншота. Для противоположных сторон повторены те же грани." : a?.personal ? "Цвета пикселей взяты из твоего скриншота. Фон исключён, толщина видна при повороте." : a?.elements ? `Сетка из ${a.elements.length} элементов с координатами граней из исходного JSON. ${a.skin ? "На неё накладывается твой скин." : ""}` : a?.imported ? esc(a.path) : vaultType(id) === "GLB" ? "Объёмная модель в формате GLB." : "Пиксельное изображение с объёмными гранями."}</p>
 ${info.page ? `<a href="${esc(info.page)}" target="_blank" rel="noreferrer" class="btn">${I("link")} Страница автора</a>` : ""}${B("va_credit", "Сохранить подпись автора", "dl", "mini")}`,
      );
    }
    case "va_credit": {
      let info = mcSource(id);
      return download(
        "Forge-Credit.txt",
        [
          moRow(id)[0],
          info.title,
          info.author,
          info.license,
          info.page || "",
          mcInfo(id)?.elements
            ? "Rendered from Java Edition resource pack geometry by Forge."
            : "",
        ].join("\r\n"),
      );
    }
  }
}
