"use strict";
let markSource = null,
  selectPlan = [],
  posterURL = "";
function selectModal() {
  const p = current(),
    v = $("#film");
  if (!v || !Number.isFinite(v.duration))
    return toast("Сначала открой видео с доступным хронометражем");
  if (!p.marks.length)
    return toast("Поставь метку во время сессии или при просмотре");
  v.pause();
  let groups = new Map();
  for (let m of p.marks) {
    if (!groups.has(m.take)) groups.set(m.take, []);
    groups.get(m.take).push(m);
  }
  let groupList = Array.from(groups.entries()).reverse();
  markSource = groupList[0][0];
  modal(
    "Собрать по меткам",
    '<p>Для каждого сильного момента оставим подводку и реакцию. Пересекающиеся отрезки одного файла объединим. Метки «Переснять» пропустим.</p><label>Группа меток<select id="takeFilter">' +
      groupList
        .map(
          ([id, list], i) =>
            '<option value="' +
            i +
            '">' +
            esc(list[0].source) +
            " · " +
            dateLabel(day(list[0].time)) +
            " " +
            local(list[0].time) +
            " · " +
            list.length +
            " шт.</option>",
        )
        .join("") +
      "</select></label><small>Проверь, что выбрана группа именно для файла «" +
      esc(mediaName) +
      '».</small><div class="duo">' +
      field("До события, с", "lead", 8, 'type="number" min="0" max="120"') +
      field("После, с", "tail", 5, 'type="number" min="0" max="120"') +
      "</div>" +
      field("Поправка таймкода, с", "offset", 0, 'type="number" step=".1"') +
      '<div id="selectPlan" class="stack tight"></div>' +
      B("commitPlan", "В монтажный лист", "plus", "primary"),
  );
  function compute() {
    let key = groupList[$("#takeFilter").selectedIndex][0],
      list = groups.get(key),
      a = clamp(num($("#lead").value), 0, 120),
      b = clamp(num($("#tail").value), 0, 120),
      q = num($("#offset").value);
    selectPlan = [];
    let missed = 0;
    for (let m of list.slice().sort((x, y) => x.sec - y.sec)) {
      if (m.kind === 2 || m.sec + q < 0 || m.sec + q > v.duration) {
        missed++;
        continue;
      }
      let start = Math.max(m.sec + q - a, 0),
        end = Math.min(v.duration, m.sec + q + b),
        prev = last(selectPlan);
      if (end <= start) continue;
      if (prev && prev.end >= start) {
        prev.end = end;
        prev.name += " · " + m.name;
      } else selectPlan.push({ start, end, name: m.name, file: mediaName });
    }
    selectPlan = selectPlan.filter(
      (x) =>
        !p.cuts.some(
          (y) =>
            y.file === x.file &&
            Math.abs(y.start - x.start) < 0.03 &&
            Math.abs(y.sec - (x.end - x.start)) < 0.03,
        ),
    );
    html(
      "#selectPlan",
      "<small>Новых отрезков · " +
        selectPlan.length +
        " · " +
        clock(sum(selectPlan, (x) => x.end - x.start)) +
        " · пропущено меток " +
        missed +
        "</small>" +
        selectPlan
          .slice(0, 8)
          .map(
            (x) =>
              '<div class="between"><b>' +
              esc(x.name) +
              "</b><time>" +
              clock(x.start) +
              " — " +
              clock(x.end) +
              "</time></div>",
          )
          .join(""),
    );
    $('[data-a="commitPlan"]').disabled = !selectPlan.length;
  }
  $$("#pop input,#pop select").forEach((x) => (x.oninput = compute));
  compute();
}
function applySelects() {
  let p = current();
  p.cuts.push(
    ...selectPlan.map((x) => ({
      file: x.file,
      name: x.name,
      start: x.start,
      sec: x.end - x.start,
    })),
  );
  selectPlan = [];
  save(true);
  closePop();
  award();
  render();
}
function visualTimeline(v, p) {
  let box = $("#visualStrip");
  if (!box || !Number.isFinite(v.duration)) return;
  html(
    "#visualStrip",
    '<div class="stripTrack">' +
      p.cuts
        .filter((x) => x.file === mediaName)
        .map(
          (x) =>
            '<i style="left:' +
            clamp((x.start / v.duration) * 100, 0, 100) +
            "%;width:" +
            clamp((x.sec / v.duration) * 100, 0, 100) +
            '%"></i>',
        )
        .join("") +
      p.marks
        .filter((x) => x.sec <= v.duration)
        .map(
          (x) =>
            '<button data-a="seek:' +
            x.id +
            '" title="' +
            esc(x.name) +
            " · " +
            clock(x.sec) +
            '" style="background:' +
            C[x.kind] +
            ";left:" +
            clamp((x.sec / v.duration) * 100, 0, 100) +
            '%"></button>',
        )
        .join("") +
      '<span id="playline"></span></div><div class="between"><small>00:00</small><small>Метки всех дублей · выделенные отрезки</small><small>' +
      clock(v.duration) +
      "</small></div>",
  );
  $(".stripTrack").onclick = (e) => {
    if (e.target.tagName === "BUTTON") return;
    let b = e.currentTarget.getBoundingClientRect();
    v.currentTime = clamp((e.clientX - b.left) / b.width, 0, 1) * v.duration;
  };
}
function selectReady() {
  let el = $("#film");
  if (!el) return;
  let p = current();
  el.addEventListener("loadedmetadata", () => visualTimeline(el, p));
  el.addEventListener("timeupdate", () => {
    let h = $("#playline");
    if (h)
      h.style.left = clamp((100 * el.currentTime) / el.duration, 0, 100) + "%";
  });
}
