"use strict";
// Unit coordinates on a virtual 1000 × 560 frame. All motion is seekable.
const scapes = [
  ["Аметистовая пещера", "#0e0a20", "#502573", "#d496ff"],
  ["Лавовый разлом", "#170e18", "#902224", "#ffb33a"],
  ["Туманные вершины", "#142942", "#639caf", "#fff2c9"],
  ["Сосновый бор", "#09252f", "#32937c", "#d9ffd2"],
  ["Орбита", "#080c25", "#293d8c", "#a1cffb"],
  ["Затмение", "#1a0b27", "#84314e", "#ffad73"],
  ["Киберсетка", "#0d0a2b", "#52318c", "#f882ff"],
  ["Глубокий океан", "#02192c", "#086289", "#61f1fc"],
];
function landscape(g, w, h, t, i) {
  const [, dark, mid, ink] = scapes[i],
    tau = 2 * Math.PI;
  const seed = (n) => Math.sin(381 * n + 17) ** 2;
  const disk = (x, y, r, c) => {
    g.fillStyle = c;
    g.beginPath();
    g.arc(x, y, r, 0, tau);
    g.fill();
  };
  const poly = (c, ...pts) => {
    g.fillStyle = c;
    g.beginPath();
    for (const [x, y] of pts) g.lineTo(x, y);
    g.closePath();
    g.fill();
  };
  g.save();
  g.scale(w / 1000, h / 560);
  const grad = g.createLinearGradient(0, 0, 0, 560);
  grad.addColorStop(0, dark);
  grad.addColorStop(0.58, mid);
  grad.addColorStop(1, dark);
  g.fillStyle = grad;
  g.fillRect(0, 0, 1000, 560);
  if (i < 2) {
    for (const mirror of [0, 1]) {
      g.save();
      if (mirror) {
        g.translate(0, 560);
        g.scale(1, -1);
      }
      for (let j = 0; j < 39; j++) {
        const x = j * 31 - 90 + Math.sin(t * 0.38) * 28,
          l = 25 + seed(j + mirror * 65) * 128,
          a = x + seed(j * 11) * 48;
        poly(
          dark,
          [x - 42, 0],
          [x, l * 0.61],
          [a, l],
          [x + 36, l * 0.63],
          [x + 53, 0],
        );
        poly(
          i === 1 ? ink + "a0" : ink + "68",
          [x, l * 0.61],
          [a, l],
          [x + 14, l * 0.62],
          [x + 11, 0],
        );
        poly(mid, [x + 14, l * 0.62], [a, l], [x + 34, l * 0.52]);
      }
      g.restore();
    }
  } else if (i < 4) {
    g.save();
    g.translate(746, 174);
    g.scale(((h / w) * 1000) / 560, 1);
    disk(0, 0, 115, ink + "17");
    disk(0, 0, 85, ink + "38");
    disk(0, 0, 69, ink);
    g.restore();
    for (let j = 0; j < 5; j++) {
      const points = [[0, 560]],
        shift = t * (j + 1) * 0.18;
      for (let k = -1; k <= 86; k++) {
        const x = (k - (shift % 1)) * 12,
          n = k + Math.floor(shift);
        const y =
          275 +
          56 * j +
          Math.sin(n * 0.13 + j) * 45 +
          Math.cos(n * 0.27 - j) * 21 +
          seed(n + j) * 12;
        points.push([x, y]);
        if (i === 3 && j >= 2) {
          const l = 20 + j * seed(n) * 13;
          poly(dark + "bb", [x - 14, y + 4], [x, y - l], [x + 14, y + 4]);
        }
      }
      poly(dark + (j === 4 ? "ff" : "77"), ...points, [1000, 560]);
    }
  } else if (i < 6) {
    g.save();
    g.translate(i === 4 ? 760 : 500, 250 + Math.sin(t * 0.24) * 15);
    g.scale(((h / w) * 1000) / 560, 1);
    for (let j = 14; j >= 1; j--) disk(0, 0, 149 + j * j * 0.75, ink + "08");
    disk(0, 0, 153, ink);
    const ball = g.createRadialGradient(-82, -121, 1, 0, 0, 152);
    ball.addColorStop(0, i === 4 ? ink : mid);
    ball.addColorStop(0.55, i === 4 ? mid : dark);
    ball.addColorStop(1, dark);
    disk(i === 4 ? 3 : 7, 3, 150, ball);
    if (i === 4) {
      g.rotate(-0.29);
      for (let r = 192; r < 266; r += 4) {
        g.strokeStyle = ink + (r % 3 ? "77" : "26");
        g.lineWidth = 2;
        g.beginPath();
        g.ellipse(0, 0, r, r * 0.18, 0, -0.8, Math.PI + 0.8);
        g.stroke();
      }
    } else disk(-151 + Math.cos(t * 0.56) * 22, -50, 12, "#fff4d2");
    g.restore();
  } else if (i === 6) {
    g.strokeStyle = ink + "76";
    g.lineWidth = 1.6;
    g.beginPath();
    for (let j = -16; j <= 16; j++) {
      g.moveTo(500 + j * 16, 310);
      g.lineTo(500 + j * 126, 560);
    }
    for (let j = 0; j < 12; j++) {
      const y = 310 + 250 * (((j + t * 1.25) % 12) / 12) ** 2;
      g.moveTo(0, y);
      g.lineTo(1000, y);
    }
    g.stroke();
    for (let j = 0; j < 27; j++) {
      const y = 312 - seed(j) * 130,
        x = j * 40;
      g.fillStyle = dark;
      g.fillRect(x, y, 38, 313 - y);
      g.fillStyle = ink + "70";
      g.fillRect(x + 5, y + 7, 4, 19);
    }
  } else {
    for (let j = 0; j < 20; j++) {
      const x = j * 61 + Math.sin(t * 0.36 + j) * 41;
      poly(ink + "0d", [x, 0], [x + 50, 0], [x - 200, 530], [x - 230, 440]);
    }
    for (let j = 0; j < 35; j++) {
      g.beginPath();
      g.strokeStyle = ink + "63";
      g.lineWidth = 1;
      g.arc(
        seed(j) * 1000 + 12 * Math.sin(t + j),
        560 - ((seed(j * 7) * 560 + t * 29) % 560),
        2 + seed(j + 8) * 9,
        0,
        tau,
      );
      g.stroke();
    }
  }
  g.fillStyle = ink;
  for (let j = 0; j < 85; j++) {
    const s = 1 + 3 * seed(j + 11),
      y = (seed(j) * 560 + t * (i === 1 ? 66 : 7)) % 560;
    g.fillRect((seed(j * 11) * 1000 + t * 6) % 1000, 560 - y, s, s);
  }
  g.restore();
}
