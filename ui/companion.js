"use strict";
let pipWin = null,
  pipScene = 0,
  pipCurrent = "",
  shotRequest = null;
function shotDialog() {
  if (!obsOnline || !obsScene) return toast("Сначала подключи OBS");
  let source = obsScene;
  modal(
    "Что видит OBS",
    "<p>По нажатию получишь один кадр активной сцены «" +
      esc(source) +
      '» через локальное подключение. Проверь, что игра видна и её не перекрывает другое окно.</p><div id="obsPicture"></div>' +
      B("getShot", "Показать текущий кадр", "eye", "primary") +
      "<small>Кадр остаётся в этом окне до закрытия. Он не отправляется в интернет и не входит в архив.</small>",
  );
}
function getShot() {
  if (!obsOnline || !obs || !obsScene || obs.readyState !== 1)
    return fill("#obsPicture", "OBS недоступен");
  let id = uid();
  shotRequest = id;
  fill("#obsPicture", "Получаю изображение…");
  obs.send(
    JSON.stringify({
      op: 6,
      d: {
        requestType: "GetSourceScreenshot",
        requestId: id,
        requestData: {
          sourceName: obsScene,
          imageFormat: "png",
          imageWidth: 800,
        },
      },
    }),
  );
  setTimeout(() => {
    if (shotRequest === id) {
      shotRequest = null;
      fill("#obsPicture", "Нет ответа. Открой предпросмотр в OBS.");
    }
  }, 6000);
}
function receiveFrame(d) {
  if (
    !shotRequest ||
    d.requestId !== shotRequest ||
    !$("#obsPicture") ||
    !$("#pop").open
  )
    return;
  shotRequest = null;
  const picture = d.responseData?.imageData;
  if (!picture?.startsWith("data:image/png;base64,"))
    return fill(
      "#obsPicture",
      "Снимок недоступен для текущей сцены. Проверь предпросмотр в OBS.",
    );
  const img = document.createElement("img");
  img.className = "preview";
  img.alt = "Разовый кадр OBS";
  img.src = picture;
  $("#obsPicture").replaceChildren(img);
  html('[data-a="getShot"]', I("eye") + " Обновить кадр");
}
async function smallWindow() {
  if (!live) return toast("Запусти сессию");
  if (pipWin && !pipWin.closed) {
    pipWin.close();
    return;
  }
  try {
    if (!window.documentPictureInPicture) throw Error();
    let w = (pipWin = await documentPictureInPicture.requestWindow({
      width: 400,
      height: 375,
    }));
    pipScene = activeScene;
    pipCurrent = db.active;
    const style = w.document.createElement("link");
    style.rel = "stylesheet";
    style.href = new URL("style.css", location.href).href;
    w.document.head.append(style);
    w.document.title = "SramCramp · Forge";
    w.document.body.className = "miniPanel";
    w.addEventListener("pagehide", () => {
      pipWin = null;
      fill("#pipLabel", "Мини-окно");
    });
    w.document.body.addEventListener("click", (e) => {
      let cmd = e.target.closest("button")?.dataset.a;
      if (!cmd) return;
      if (cmd === "miniNext" || cmd === "miniPrev") {
        pipScene = clamp(
          pipScene + (cmd === "miniNext" ? 1 : -1),
          0,
          current().scenes.length - 1,
        );
        drawPip();
      }
      if (cmd === "miniDone") {
        current().scenes[pipScene].ok = !current().scenes[pipScene].ok;
        save();
        drawPip();
        if (page === "script") {
          let el = $("#s" + pipScene + ' [data-field="ok"]');
          if (el) el.checked = current().scenes[pipScene].ok;
          outline();
        }
      }
      if (cmd === "miniPause") {
        pause();
        drawPip();
      }
      if (cmd.startsWith("hit:")) {
        if (!live || live.paused) return;
        mark(+cmd.slice(4));
        let btn = e.target.closest("button");
        btn.classList.add("on");
        setTimeout(() => btn.classList.remove("on"), 500);
      }
    });
    drawPip();
    fill("#pipLabel", "Закрыть мини-окно");
  } catch {
    toast(
      "Мини-окно требует поддержки «Картинки в картинке» в Edge или Chrome.",
    );
  }
}
function drawPip() {
  if (!pipWin || pipWin.closed || !live) return;
  let p = current();
  pipScene = clamp(pipScene, 0, p.scenes.length - 1);
  let x = p.scenes[pipScene];
  pipWin.document.body.innerHTML =
    '<div class="stack tight"><div class="between"><b class="big" id="pipTimer"></b><small id="pipObs"></small>' +
    Q("miniPause", live.paused ? "play" : "pause", "Пауза или продолжение") +
    '</div><div class="between"><span class="num">СЦЕНА ' +
    pad(pipScene + 1) +
    " / " +
    pad(p.scenes.length) +
    '</span><div class="tools">' +
    Q("miniPrev", "prev", "Назад") +
    B("miniDone", "Готово", "check", x.ok ? "on mini" : "mini") +
    Q("miniNext", "next", "Дальше") +
    '</div></div><div class="miniText"><b>' +
    esc(x.title) +
    "</b><p>" +
    esc(x.shot || x.text || "Импровизация") +
    "</p><small>" +
    esc(x.sound) +
    '</small></div><div class="duo">' +
    markerTitles.map((t, i) => B("hit:" + i, t, "flag", "mini")).join("") +
    "</div></div>";
  pipTime();
}
function pipTime() {
  if (!pipWin || pipWin.closed) return;
  if (!live) {
    pipWin.close();
    return;
  }
  if (db.active !== pipCurrent) {
    pipCurrent = db.active;
    pipScene = 0;
    drawPip();
    return;
  }
  let t = pipWin.document.querySelector("#pipTimer"),
    o = pipWin.document.querySelector("#pipObs");
  if (t) t.textContent = clock(Math.ceil(remaining() / 1000));
  if (o) {
    o.textContent = live.paused
      ? "Пауза"
      : !obsOnline
        ? "Нет связи с OBS"
        : recording
          ? "● REC " + clock(obsSec)
          : "OBS не пишет";
    o.style.color = recording ? "#ff5368" : "#d0ced7";
  }
}
