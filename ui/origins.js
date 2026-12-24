"use strict";
function sampleOrigin(i) {
  const a = samples[i];
  return isMusic(i)
    ? "OpenGameArt · CC0"
    : a[7].length > 1
      ? "Wyzowl · микс"
      : a[3] === "extra.bin"
        ? "Wyzowl · оригинал"
        : "Wyzowl · обработка";
}
function originCard(i) {
  const a = samples[i],
    track = isMusic(i),
    src = track
      ? "https://github.com/zuujis-cc0/opengameart-music-19/tree/389cbc8ea7cba70b262c654936942c38392425e9"
      : "https://github.com/wyzowl/sfx-kit/tree/92780e7ab0cdfb557497a988089c47f46e8c7412";
  const note = track
    ? "Трек из коллекции OpenGameArt. В студии хранится версия Ogg Opus 48 кГц."
    : a[7].length > 1
      ? "Звуковая стилизация без речи. Каждый исходный эффект из SFX Kit можно скачать отдельно."
      : a[3] === "extra.bin"
        ? "Исходный FLAC из SFX Kit без изменений."
        : "Уровень громкости выровнен для монтажа. Ниже можно скачать исходный FLAC из SFX Kit.";
  modal(
    esc(a[0]),
    `<div class="between"><b>${sampleOrigin(i)}</b>${pill("CC0 1.0")}</div><p>${note}</p>
 <a href="${src}" target="_blank" rel="noopener noreferrer">${track ? "Архив OpenGameArt" : "SFX Kit by Wyzowl"} ↗</a>
 <input readonly value="${src}" aria-label="Ссылка на источник">
 ${track ? B("fxRaw:" + i, "Сохранить Ogg", "dl") : a[7].map((s, j) => B("fxRaw:" + i + "_" + j, esc(s) + ".flac", "dl", "mini")).join("")}
 ${B("fxExport:" + i, "Версия для монтажа · WAV", "dl", "primary")}`,
  );
}
async function rawSample(token) {
  const [i, j] = token.split("_").map(Number),
    a = samples[i];
  if (isMusic(i))
    return download(safeAsset(a[0]) + ".ogg", await sampleData(i), "audio/ogg");
  const k = a[7][j];
  let bytes;
  if (a[3] === "extra.bin") bytes = await sampleData(i);
  else {
    const [offset, size] = originalFLAC[k],
      r = await fetch("wyzowl.bin");
    if (!r.ok) throw Error("Не удалось открыть оригинал");
    bytes = (await r.arrayBuffer()).slice(offset, offset + size);
  }
  if (new TextDecoder().decode(bytes.slice(0, 4)) !== "fLaC")
    throw Error("Ошибка чтения FLAC");
  download(k + ".flac", bytes, "audio/flac");
}
