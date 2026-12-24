"use strict";
const attentionGroups = {
  work: ["Работа", "#61d8bc"],
  games: ["Игры", "#af97ff"],
  watch: ["Потребление", "#ffa766"],
  misc: ["Прочее", "#8995ac"],
};
function focusType(a) {
  const override = db.activityGroups?.[a.id];
  if (override && Object.hasOwn(attentionGroups, override)) return override;
  if (a.Steam) return "games";
  const name = a.id.toLowerCase().replace(/^app:|^site:|\.exe$/g, "");
  if (
    /^(minecraft(-java|\.windows)?|robloxplayerbeta|fortniteclient-win64-shipping|valorant-win64-shipping|genshinimpact|osu!|league of legends)$/.test(
      name,
    )
  )
    return "games";
  if (
    /^(obs(32|64)?|resolve|fusion|capcut|adobe premiere pro|adobe media encoder|afterfx|audacity|photoshop|illustrator|blender|gimp.*|krita|code|cursor|studio64|idea64|winword|excel|powerpnt|notepad\+\+|sramcramp-forge.*|forge|youtube studio|chatgpt|claude|github|gitlab|figma|notion|trello|canva|google docs|google drive|google sheets|stack overflow)$/.test(
      name,
    )
  )
    return "work";
  if (
    /^(youtube|youtube music|twitch|netflix|tiktok|reddit|вконтакте|vk видео|rutube|кинопоиск|яндекс музыка|spotify|instagram|pinterest|x|vlc|mpc-hc64)$/.test(
      name,
    )
  )
    return "watch";
  return "misc";
}
function focusReport(rows, total) {
  const parts = Object.entries(attentionGroups).map(([k, [name, color]]) => {
    const time = sum(rows, (a) => (focusType(a) === k ? a.ms : 0));
    return { k, name, color, time, pct: total ? (time * 100) / total : 0 };
  });
  return `<section class="box stack tight focusReport"><div class="between"><h2>Экранное время</h2><b>${clock(total / 1000, true)}</b></div>
  <div class="focusBar">${parts.map((a) => `<i style="width:${a.pct}%;background:${a.color}"></i>`).join("")}</div>
  <div class="focusParts">${parts.map((a) => B("pcFilter:" + (pcFilter === a.k ? "all" : a.k), `<span style="color:${a.color}">● ${a.name}</span><b>${dur(a.time / 1000)}</b><small>${+a.pct.toFixed(1)}%</small>`, "", pcFilter === a.k ? "on" : "ghost")).join("")}</div>
  <small>Нажми категорию для фильтра. Чтобы изменить назначение, открой приложение или сайт в списке. Каждая секунда входит в одну категорию.</small></section>`;
}
function groupPicker(a) {
  if (!a.id) return "";
  return `<label>Категория за все периоды<select id="activityGroup" data-app="${esc(a.id)}">${[["", "Авто"], ...Object.entries(attentionGroups).map(([k, v]) => [k, v[0]])].map(([key, title]) => `<option value="${key}" ${key === (db.activityGroups?.[a.id] || "") ? "selected" : ""}>${title}</option>`).join("")}</select></label><small>Сейчас · ${attentionGroups[focusType(a)][0]}</small>`;
}
document.addEventListener("change", (e) => {
  if (e.target.id !== "activityGroup") return;
  const id = e.target.dataset.app,
    key = e.target.value;
  if (!Object.hasOwn(pc.history.Apps, id)) return;
  db.activityGroups ??= {};
  if (key) db.activityGroups[id] = key;
  else delete db.activityGroups[id];
  save(true);
  closePop();
  if (page === "activity") {
    pcFilter = "all";
    render();
  }
});
function achievementCard(b) {
  const id = b.Game.replace(/^steam:/, "");
  const img =
    /^\d+$/.test(id) && /^[a-f0-9]{40}\.(jpg|png)$/.test(b.Icon)
      ? `<img loading="lazy" src="badge-icon/${id}/${b.Icon}" alt="">`
      : "";
  const pct = Number.isFinite(b.Percent)
    ? (b.Percent > 0 && b.Percent < 0.1
        ? "<0,1"
        : b.Percent.toLocaleString("ru", { maximumFractionDigits: 1 })) + "%"
    : "—";
  return `<article class="steamAward"><div class="badgeArt">${I("cup")}${img}</div>
  <div><b>${esc(b.Name)}</b>${b.Description ? `<p>${esc(b.Description)}</p>` : ""}
  <small>${esc(pc.history.Apps[b.Game]?.Name)} · ${b.Day ? new Date(b.At * 1000).toLocaleString("ru", { dateStyle: "short", timeStyle: "short" }) : "Без даты"}</small></div>
  <div class="rarity" title="Доля игроков этой игры, получивших достижение"><b>${esc(pct)}</b><small>${pct === "—" ? "нет данных" : "игроков"}</small></div></article>`;
}
document.addEventListener(
  "error",
  (e) => {
    if (e.target.matches?.(".badgeArt img")) e.target.remove();
  },
  true,
);
