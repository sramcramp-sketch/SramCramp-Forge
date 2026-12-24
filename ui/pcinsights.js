"use strict";
function pcSpanLabel(d, id) {
  const a = pc.history.Windows?.[d]?.[id];
  if (!a) return "";
  const hh = (t) =>
    new Date(t).toLocaleTimeString("ru", {
      hour: "2-digit",
      minute: "2-digit",
    });
  return `<small title="Первая и последняя активность">${hh(a.First)} — ${hh(a.Last)}</small>`;
}
function pcOverTime(from, to, only = "") {
  const entries = Object.entries(pc.history.Days)
    .filter(([d]) => d >= from && d <= to)
    .sort((a, b) => a[0].localeCompare(b[0]));
  if (!entries.length) return "";
  if (from === to && !only) {
    const h = pc.history.Hours?.[from];
    return h?.length
      ? `<section class="pcTrend box"><div class="between"><b>По часам</b><small>Пик в ${pad(h.indexOf(Math.max(...h)))} ч</small></div>${hourBars(from)}</section>`
      : "";
  }
  let start = from || entries[0][0],
    end = to < day() ? to : day();
  const length = span(start, end) + 1;
  if (length <= 0) return "";
  let range = length <= 35 ? 1 : length <= 216 ? 7 : length <= 800 ? 31 : 366,
    buckets = new Map();
  const bin = (d) =>
    range === 1
      ? d
      : range === 7
        ? periodDates(d, 1)[0]
        : range === 31
          ? d.slice(0, 7) + "-01"
          : d.slice(0, 4) + "-01-01";
  for (
    let i = 0;
    i < Math.min(length, 40000);
    i += range < 31 ? 1 : range === 31 ? 23 : 300
  )
    buckets.set(bin(plus(start, i)), [0, 0]);
  if (!buckets.has(bin(end))) buckets.set(bin(end), [0, 0]);
  for (const [d, events] of entries) {
    if (!buckets.has(bin(d))) buckets.set(bin(d), [0, 0]);
    const b = buckets.get(bin(d));
    for (let [id, v] of Object.entries(events)) {
      if (only && only !== id) continue;
      b[pc.history.Apps[id]?.Steam ? 1 : 0] += v;
    }
  }
  let list = [...buckets].sort((a, b) => a[0].localeCompare(b[0]));
  const max = Math.max(1, ...list.map(([, v]) => v[0] + v[1]));
  let best = list.find(([d, v]) => v[0] + v[1] === max);
  const caption = (d) =>
    range <= 7
      ? dateLabel(d)
      : range === 31
        ? localDate(d, { month: "short", year: "2-digit" })
        : d.slice(0, 4);
  return `<section class="box pcTrend"><div class="between"><b>${range === 1 ? "По дням" : range === 7 ? "По неделям" : range === 31 ? "По месяцам" : "По годам"}</b> <small>${best ? "Максимум · " + caption(best[0]) + " · " + dur(max / 1000) : ""}</small></div>
 <div class="pcColumns">${list.map(([d, [apps, games]], i) => `<button type="button" class="pcCol" data-a="planOpen:${d < start ? start : d}" title="${caption(d)} · Steam ${dur(games / 1000)} · Программы ${dur(apps / 1000)}"><i style="height:${(games * 100) / max}%"></i><b style="height:${(apps * 100) / max}%"></b></button>`).join("")}</div><div class="between"><small>${caption(list[0][0])}</small><div class="row"><small class="green">● Steam</small><small style="color:#9db6ff">● Программы</small></div><small>${caption(last(list)[0])}</small></div></section>`;
}
function appDetails(key, range) {
  const [from, to] = range ? [range, range] : periodDates(pcAnchor, pcRange);
  const { rows, wins } = pcSummary(from, to),
    a = rows.find((x) => x.id === key) || pc.history.Apps[key];
  if (!a) return;
  const badges = wins.filter((t) => t.Game === key);
  const logs = Object.entries(pc.history.Days)
    .filter(([d, v]) => d >= from && d <= to && v[key])
    .sort((a, b) => b[0].localeCompare(a[0]));
  const best = logs.reduce((r, [, v]) => Math.max(r, v[key]), 0);
  modal(
    esc(a.Name),
    `<div class="between"><div class="row">${appSymbol(key)}<b>${a.Steam ? "Steam" : "Программа"}</b></div>${pill(clock((a.ms || 0) / 1000, true))}</div>
 <small>Активных дней · ${logs.length}　 Среднее · ${dur((a.ms || 0) / 1000 / Math.max(1, logs.length))}</small>
 ${groupPicker(a)}
 ${from !== to ? pcOverTime(from, to, key) : ""}
 <div class="appLogList">${logs.map(([d, v]) => `<button class="appLine" data-a="planOpen:${d}"><div class="between"><b>${dateLabel(d)} ${d.slice(0, 4)}</b>${pcSpanLabel(d, key)}<b>${dur(v[key] / 1000)}</b></div>${bar((v[key] * 100) / best, a.Steam ? C[3] : C[4])}</button>`).join("")}</div>
 ${badges.length ? `<h3>Достижения · ${badges.length}</h3><div class="appLogList">${pcBadges(badges)}</div>` : ""}`,
  );
}
