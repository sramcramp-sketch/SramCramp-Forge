"use strict";
let pc = { history: { Apps: {}, Days: {}, Badges: {} } },
  pcRange = 0,
  pcAnchor = day(),
  pcFilter = "all",
  pcSeq = 0;
const pcPeriods = ["День", "Неделя", "Месяц", "Полгода", "Год", "Всё время"];
function periodDates(d, i) {
  const date = new Date(d + "T12:00:00"),
    y = date.getFullYear(),
    m = date.getMonth();
  const month = (n) => day(new Date(y, n, 1, 12));
  const week = plus(d, -((date.getDay() + 6) % 7)),
    half = m < 6 ? 0 : 6;
  return [
    [d, d],
    [week, plus(week, 6)],
    [month(m), plus(month(m + 1), -1)],
    [month(half), plus(month(half + 6), -1)],
    [month(0), plus(month(12), -1)],
    ["", day()],
  ][i];
}
function appSymbol(id) {
  const app = pc.history.Apps[id] || {},
    name = esc(app.Name || "Программа");
  return /^data:image\/png;base64,[a-zA-Z0-9+\/=]+$/.test(app.Icon)
    ? `<img class="pcIcon" src="${app.Icon}" alt="" title="${name}">`
    : `<span class="pcIcon" title="${name}" style="--ink:${C[(app.Name || "A").charCodeAt(0) % 6]}">${esc((app.Name || "?").slice(0, 2).toUpperCase())}</span>`;
}
function pcSummary(from, to) {
  let { Apps, Days, Badges } = pc.history,
    groups = new Map();
  for (let [d, entries] of Object.entries(Days))
    if (d >= from && d <= to)
      for (let [id, ms] of Object.entries(entries))
        groups.set(id, (groups.get(id) || 0) + ms);
  const rows = Array.from(groups, ([id, ms]) => ({ id, ms, ...Apps[id] })).sort(
    (a, b) => b.ms - a.ms,
  );
  const wins = Object.values(Badges)
    .filter((b) => b.Day >= from && b.Day <= to)
    .sort((a, b) => b.At - a.At);
  return {
    rows,
    wins,
    total: sum(rows, (r) => r.ms),
    games: sum(rows, (r) => (r.Steam ? r.ms : 0)),
  };
}
function pcList(rows, total, single = "") {
  return (
    rows
      .map(
        (a) =>
          `<button type="button" class="pcRow pcClick" data-a="pcInfo:${single || "period"}_${encodeURIComponent(a.id)}">${appSymbol(a.id)}<div class="grow"><div class="between"><b>${esc(a.Name)} <small style="color:${attentionGroups[focusType(a)][1]}">${attentionGroups[focusType(a)][0]}</small></b><b>${clock(a.ms / 1000, true)}</b></div>${single ? pcSpanLabel(single, a.id) : ""}${bar((a.ms * 100) / total, a.Steam ? C[3] : C[4])}</div></button>`,
      )
      .join("") || empty("Нет активного времени за этот период.")
  );
}
function pcBadges(wins) {
  return (
    wins.map(achievementCard).join("") ||
    empty(
      pc.connected
        ? "За период нет загруженных достижений."
        : "В кэше Steam пока нет достижений за этот период.",
    )
  );
}
function pcDay(d) {
  const { rows, wins, total } = pcSummary(d, d);
  return `<div class="between"><h3>Активность на ПК</h3>${pill(clock(total / 1000, true))}</div>${pcList(rows, total, d)}${wins.length ? "<h3>Достижения Steam</h3>" + pcBadges(wins) : ""}`;
}
function pcDateMark(d) {
  let entries = Object.entries(pc.history.Days[d] || {}).sort(
    (a, b) => b[1] - a[1],
  );
  let game = entries.find((x) => pc.history.Apps[x[0]]?.Steam),
    win = Object.values(pc.history.Badges).find((x) => x.Day === d);
  let id = game?.[0] || win?.Game || entries[0]?.[0];
  return (
    (id ? appSymbol(id) : "") +
    (db.daily[d]?.note ? '<i class="noteDot"></i>' : "")
  );
}
function pcStats(ds) {
  let { rows, total, wins } = pcSummary(ds[0], last(ds));
  return `<section class="box stack tight"><div class="between"><h2>Активность на ПК</h2>${B("nav:activity", "Подробнее", "arrow", "mini")}</div><small>${clock(total / 1000, true)} · достижений Steam ${wins.length} · отдельно от сессий</small>${pcList(rows.slice(0, 5), total)}</section>`;
}
function pcReport() {
  let [from, to] = periodDates(pcAnchor, pcRange),
    { rows, total, wins, games } = pcSummary(from, to);
  let label = from
    ? new Date(from + "T12:00:00").toLocaleDateString("ru", {
        day: "numeric",
        month: "long",
        year: "numeric",
      }) + (from !== to ? " — " + dateLabel(to) : "")
    : "За всё время";
  let filtered = rows.filter(
    (a) =>
      pcFilter === "all" ||
      (pcFilter === "steam"
        ? !!a.Steam
        : pcFilter === "apps"
          ? !a.Steam
          : pcFilter === "sites"
            ? a.id.startsWith("site:")
            : focusType(a) === pcFilter),
  );
  return `<div class="between"><div class="wrap">${pcRange < 5 ? Q("pcShift:-1", "prev", "Предыдущий период") : ""}<h3>${label}</h3>${to < day() ? Q("pcShift:1", "next", "Следующий период") : ""}</div>${pcRange < 5 ? B("pcToday", "Сегодня", "cal", "ghost mini") : ""}</div>
 ${focusReport(rows, total)}
 ${pcOverTime(from, to)}<div class="cols"><div class="stack"><div class="box stack tight"><div class="between"><h2>Время по окнам</h2>${Q("pcCSV", "dl", "Экспортировать CSV")}</div>
 <div class="wrap">${[
   ["all", "Все"],
   ["steam", "Steam"],
   ["sites", "Сайты"],
   ["apps", "Программы"],
 ]
   .map(([key, title]) =>
     B("pcFilter:" + key, title, "", "mini " + (key === pcFilter ? "on" : "")),
   )
   .join("")}</div>
 ${pcList(filtered, total)}</div>
 <div class="box stack tight"><div class="between"><h2>Достижения Steam</h2>${pill(wins.length)}</div><small>${pc.prefs?.SteamDetails ? esc(pc.loadingDetails ? "Обновляю данные Steam…" : pc.detailsStatus || "Процент указан для всех игроков этой игры") : "Включи «Редкость и значки» для загрузки данных Steam."}</small>${pc.prefs?.SteamDetails ? B("pcRarity", "Обновить редкость", "down", "mini ghost") : ""}<div class="winList">${pcBadges(wins)}</div></div></div>
 <div class="stack">${cal()}<small>Выбери дату для заметки и подробной статистики. Значок показывает игру с наибольшим временем, при её отсутствии — приложение. Точка отмечает заметку.</small></div></div>`;
}
function pcIndicator() {
  let mode = pc.enabled
    ? pc.paused
      ? "На паузе"
      : "Учёт включён"
    : "Учёт выключен";
  return `<i class="dot ${pc.enabled && !pc.paused ? "green" : ""}"></i> ${mode}`;
}
function pcControls() {
  return `<section class="box pcHead"><div class="between"><div><div class="label">${pcIndicator()}</div><h2>${pc.enabled && !pc.paused ? esc(pc.history.Apps[pc.current]?.Name || "Ожидаю ввод") : "Экранное время"}</h2></div><div class="wrap">${pc.enabled && !pc.paused ? B("pcMode:pause", "Пауза", "pause") : B("pcMode:on", pc.paused ? "Продолжить" : "Включить учёт", "play", "primary")}${pc.enabled ? B("pcMode:off", "Остановить", "stop") : ""}${B("pcSteam", pc.connected ? "Steam подключён" : "Steam Web API", "pad")}</div></div>
 <small>Только активное окно. Через 10 секунд без ввода счёт останавливается. Можно свернуть Forge. После выхода учёт остановится до следующего запуска.</small>
 <div class="between"><small>Найдено в библиотеках Steam · ${pc.games || 0} ${esc(pc.syncing ? " · Обновляю достижения…" : pc.status ? " · " + pc.status : "")}</small>${pc.connected ? B("pcSync", "Обновить", "down", "mini ghost") : ""}</div>${pc.blocked || pc.error ? '<p class="accent">Ошибка файла activity.json. Проверь папку данных. История может не сохраниться.</p>' : ""}</section>`;
}
function activityPage() {
  return `<div id="pcControls">${pcControls()}</div><div id="pcPrefs">${pcPrefsView()}</div><div class="wrap">${pcPeriods.map((t, i) => B("pcRange:" + i, t, "", pcRange === i ? "on" : "")).join("")}</div><div id="pcReport" class="stack">${pcReport()}</div>`;
}
async function refreshPC() {
  const seq = ++pcSeq;
  try {
    let r = await fetch("activity");
    if (!r.ok) throw Error();
    let data = await r.json();
    if (seq !== pcSeq) return;
    pc = data;
    if (!db) return;
    html("#pcLive", pcIndicator());
    if ($("#pcPrefs") && !document.activeElement?.closest("#pcPrefs"))
      html("#pcPrefs", pcPrefsView());
    if (
      $("#planGrid") &&
      !dragJob &&
      !document.activeElement?.closest("#planGrid")
    )
      html("#planGrid", planGrid());
    if ($("#dayLog") && !document.activeElement?.closest("#dayLog"))
      html("#dayLog", hourBars(planDay) + pcDay(planDay));
    if (page === "activity" && !$("#pop").open) {
      if (!document.activeElement?.closest("#pcControls"))
        html("#pcControls", pcControls());
      if (
        !document.activeElement?.closest("#pcReport") &&
        !$(".winList")?.scrollTop
      )
        html("#pcReport", pcReport());
    }
    if (page === "home" || page === "stats") {
      if ($("#deskPC")) {
        const today = pcSummary(day(), day());
        html(
          "#deskPC",
          today.rows.length
            ? pcList(today.rows.slice(0, 3), today.total, day())
            : pcIndicator(),
        );
      }
      $$(".cal button[data-a]").forEach((x) => htmlMark(x));
      if ($("#pcStats")) html("#pcStats", pcStats(dates(statsPeriod)));
    }
  } catch {
    if (page === "activity") toast("Статистика ПК недоступна");
  }
}
function htmlMark(x) {
  let z = x.querySelector(".pcMark");
  if (z) z.innerHTML = pcDateMark(x.dataset.a.slice(4));
}
async function pcPost(path, body) {
  let r = await fetch(path, { method: "POST", body: JSON.stringify(body) });
  if (!r.ok)
    throw Error(
      r.status === 422
        ? "Достижения уже привязаны к другому SteamID."
        : r.status === 409
          ? "Дождись завершения синхронизации или проверь файл данных."
          : "Проверь SteamID64 и ключ API.",
    );
  await refreshPC();
  if (page === "activity") render();
}
function pcAction(k, x) {
  let [start, end] = periodDates(pcAnchor, pcRange);
  switch (k) {
    case "pcInfo": {
      const split = x.indexOf("_"),
        scope = x.substring(0, split),
        key = decodeURIComponent(x.slice(split + 1));
      return appDetails(key, scope === "period" ? "" : scope);
    }
    case "pcSites":
    case "pcDetails":
      return pcPost(
        "preferences?option=" +
          (k === "pcSites" ? "sites" : "details") +
          "&enabled=" +
          x,
        {},
      )
        .then(() => {
          if (page === "settings") render();
        })
        .catch((e) => toast(e.message));
    case "pcRarity":
      return pcPost("steam-details", {}).catch((e) => toast(e.message));
    case "pcStartup":
    case "pcLocal":
    case "pcCache":
      return pcPost(
        k === "pcCache"
          ? "steam-cache"
          : "preferences?option=" +
              (k === "pcLocal" ? "steam" : "startup") +
              "&enabled=" +
              x,
        {},
      )
        .then(() => {
          if (page === "settings") render();
        })
        .catch((e) => toast(e.message));
    case "pcMode":
      return pcPost("activity?mode=" + x, {}).catch((e) => toast(e.message));
    case "pcRange":
      pcRange = +x;
      pcAnchor = day();
      calendarMonth = pcAnchor.slice(0, 7) + "-01";
      break;
    case "pcToday":
      pcAnchor = day();
      calendarMonth = pcAnchor.slice(0, 7) + "-01";
      break;
    case "pcShift":
      pcAnchor = plus(+x === 1 ? end : start, +x);
      calendarMonth = pcAnchor.slice(0, 7) + "-01";
      break;
    case "pcFilter":
      pcFilter = x;
      break;
    case "pcCSV": {
      let { rows, wins } = pcSummary(start, end);
      return csv(
        [
          [
            "Начало",
            "Конец",
            "Программа",
            "AppID",
            "Секунды",
            "Достижение",
            "Дата",
          ],
          ...rows.map((a) => [
            start,
            end,
            a.Name,
            a.Steam,
            a.ms / 1000,
            "",
            "",
          ]),
          ...wins.map((b) => [
            start,
            end,
            pc.history.Apps[b.Game]?.Name,
            b.Game.slice(6),
            "",
            b.Name,
            b.Day,
          ]),
        ],
        "Activity",
      );
    }
    case "pcSteam":
      return modal(
        "Достижения Steam",
        `<p>Автоматический импорт читает доступные локальные достижения без ключа. При дополнительном подключении Web API Forge отправит в Steam твой SteamID64, ключ и AppID замеченных игр.</p><small>Обновление каждые 5 минут при активном учёте и по кнопке. Ключ хранится в памяти до отключения или выхода. Даты и названия наград остаются на ПК.</small>${field("SteamID64", "steamId", pc.history.Account || pc.localID, 'maxlength="17" inputmode="numeric"')}${field("Личный Steam Web API Key", "steamKey", "", 'type="password" maxlength="32"')}<a class="plain" target="_blank" rel="noreferrer" href="https://steamcommunity.com/dev/apikey">Получить ключ в Steam ↗</a><small id="steamMessage">${esc(pc.status)}</small><div class="wrap">${B("pcConnect", "Подключить и обновить", "check", "primary")}${pc.connected ? B("pcDisconnect", "Отключить", "x") : ""}</div>`,
      );
    case "pcSync":
      return pcPost("steam", {}).catch((e) => toast(e.message));
    case "pcConnect":
    case "pcDisconnect":
      return pcPost("steam", {
        ID: $("#steamId").value.trim(),
        Key: $("#steamKey").value.trim(),
        Disconnect: k === "pcDisconnect",
      })
        .then(closePop)
        .catch((e) => fill("#steamMessage", e.message));
  }
  render();
}
window.finishForge = async () => {
  if (!db) return window.forgeWindowClose();
  if (rec || cutting || mixRunning || busyAudio) {
    toast("Заверши запись или экспорт перед закрытием");
    return;
  }
  if (live) {
    live.done = true;
    live.stopped = Date.now();
    live = null;
    dirty = true;
  }
  if (dirty || busy) {
    clearTimeout(delay);
    await flush();
    while (busy) await new Promise((r) => setTimeout(r, 40));
    if (dirty || broken) {
      toast("Не удалось сохранить. Сделай резервную копию.");
      return;
    }
  }
  window.forgeWindowClose();
};
setInterval(() => {
  if (
    document.visibilityState === "visible" &&
    (pc.enabled || pc.syncing || page === "activity")
  )
    refreshPC();
}, 4000);
window.addEventListener("focus", () => {
  if (db) refreshPC();
});
