"use strict";
// Original reaction loops. Preview, GIF export and movie overlays share a timeline.
const reactions = [
  ["ШОК", "Реакции", 1, "shock"],
  ["ХА-ХА", "Реакции", 3, "laugh"],
  ["GG", "Игры", 4, "cup"],
  ["F", "Игры", 0, "grave"],
  ["ЧТО?!", "Реакции", 2, "ask"],
  ["ПЛЮС ФРАГ", "Игры", 0, "target"],
  ["ЛАЙК", "Канал", 5, "heart"],
  ["ПОДПИШИСЬ", "Канал", 0, "bell"],
  ["ОШИБКА", "Мемы", 0, "cross"],
  ["+100 XP", "Игры", 3, "star"],
  ["ГЕНИЙ", "Мемы", 1, "smart"],
  ["ЗАГРУЗКА", "Мемы", 4, "bar"],
  ["МИНУС ХП", "Игры", 0, "heart"],
  ["ТОП-1", "Игры", 1, "cup"],
  ["НЕЕЕТ", "Реакции", 4, "cry"],
  ["БАЗА", "Мемы", 2, "check"],
  ["КРИНЖ", "Реакции", 5, "cringe"],
  ["РИП", "Игры", 2, "grave"],
  ["ПАУЗА", "Канал", 4, "pause"],
  ["ПОВТОР", "Канал", 1, "loop"],
  ["В ТОЧКУ", "Реакции", 3, "target"],
  ["СТОП", "Мемы", 0, "stop"],
  ["ЕЩЁ РАЗ", "Мемы", 3, "loop"],
  ["ХАЙП", "Канал", 5, "star"],
];
const samples = [
  [
    "Басовый удар",
    "Удары",
    1.301,
    "extra.bin",
    "",
    0.032,
    [
      17, 17, 19, 11, 12, 9, 9, 8, 9, 5, 7, 7, 5, 6, 5, 7, 4, 7, 4, 4, 3, 3, 2,
      3, 3, 4, 3, 3, 3, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 1, 1, 1, 0, 0, 0, 0,
      0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    ],
    ["boom-hit-medium"],
    0,
    64647,
  ],
  [
    "Резкий свист",
    "Переходы",
    0.252,
    "extra.bin",
    "",
    0.094,
    [
      0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 1, 1, 2, 1, 3, 3, 3, 4, 2, 5, 5, 6, 7,
      9, 8, 10, 13, 14, 26, 23, 24, 34, 22, 25, 31, 28, 27, 21, 19, 14, 12, 10,
      13, 12, 7, 8, 9, 4, 7, 5, 3, 5, 4, 3, 4, 5, 3, 1, 1, 2, 2, 1, 1, 2, 1, 1,
      2, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    ],
    ["whoosh-fast-medium"],
    64647,
    46667,
  ],
  [
    "Ачивка",
    "Игры",
    0.963,
    "extra.bin",
    "",
    0.114,
    [
      9, 9, 8, 7, 6, 6, 5, 4, 4, 3, 10, 10, 9, 8, 8, 8, 8, 7, 7, 6, 6, 5, 5, 5,
      4, 4, 3, 3, 3, 2, 2, 2, 2, 2, 2, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    ],
    ["notification-success-chime"],
    111314,
    39602,
  ],
  [
    "Ошибка",
    "Интерфейс",
    0.904,
    "extra.bin",
    "",
    0.131,
    [
      11, 9, 8, 8, 7, 6, 6, 6, 5, 5, 5, 4, 14, 13, 13, 12, 11, 9, 9, 8, 8, 7, 7,
      6, 6, 5, 5, 5, 4, 4, 4, 3, 3, 3, 3, 3, 2, 2, 2, 2, 2, 2, 1, 1, 1, 1, 1, 1,
      1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    ],
    ["notification-error-clear"],
    150916,
    29251,
  ],
  [
    "Монета",
    "Игры",
    0.681,
    "extra.bin",
    "",
    0.004,
    [
      18, 13, 8, 6, 5, 4, 4, 4, 3, 3, 3, 3, 3, 3, 2, 2, 2, 11, 7, 4, 4, 4, 4, 3,
      3, 3, 2, 2, 2, 8, 4, 2, 3, 3, 2, 2, 1, 4, 4, 3, 2, 1, 1, 1, 1, 2, 2, 1, 1,
      0, 0, 0, 1, 1, 1, 0, 0, 0, 1, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1, 0, 0, 1, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    ],
    ["money-coin-drop"],
    180167,
    49133,
  ],
  [
    "Клик",
    "Интерфейс",
    0.091,
    "extra.bin",
    "",
    0.003,
    [
      0, 0, 26, 22, 14, 14, 11, 7, 6, 4, 3, 2, 2, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      0, 0, 9, 13, 6, 5, 3, 2, 1, 1, 0, 0, 0, 0, 0, 0, 0,
    ],
    ["click-mouse-medium"],
    229300,
    14043,
  ],
  [
    "Глитч",
    "Переходы",
    0.648,
    "extra.bin",
    "",
    0.32,
    [
      5, 5, 5, 5, 6, 6, 5, 6, 6, 6, 6, 6, 5, 0, 5, 5, 5, 5, 7, 6, 7, 6, 0, 0, 7,
      6, 7, 7, 6, 5, 5, 6, 0, 0, 0, 5, 6, 6, 6, 6, 6, 8, 7, 8, 9, 8, 6, 6, 6, 6,
      5, 5, 5, 5, 5, 5, 5, 5, 6, 6, 6, 6, 5, 6, 6, 6, 6, 0, 0, 0, 5, 6, 6, 6, 0,
      5, 6, 6, 6, 6, 7, 6, 0, 0, 0, 0, 7, 7, 5, 1,
    ],
    ["digital-corrupt"],
    243343,
    60640,
  ],
  [
    "Стук",
    "Удары",
    0.318,
    "extra.bin",
    "",
    0.145,
    [
      8, 18, 14, 10, 9, 8, 6, 5, 4, 3, 2, 2, 1, 1, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 22, 19, 16, 14, 11, 9, 7,
      5, 4, 4, 3, 2, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    ],
    ["notification-failure-knock"],
    303983,
    17494,
  ],
  [
    "Пузырь",
    "Интерфейс",
    0.126,
    "extra.bin",
    "",
    0.004,
    [
      0, 2, 23, 22, 20, 18, 17, 16, 15, 14, 14, 13, 12, 11, 10, 10, 9, 9, 8, 8,
      7, 7, 6, 6, 5, 5, 5, 4, 4, 4, 4, 3, 3, 3, 3, 5, 6, 5, 5, 4, 3, 2, 2, 3, 4,
      4, 3, 1, 2, 2, 2, 1, 2, 1, 1, 1, 1, 1, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    ],
    ["pop-medium-bubble"],
    321477,
    13432,
  ],
  [
    "Поражение",
    "Игры",
    0.54,
    "extra.bin",
    "",
    0.024,
    [
      0, 4, 4, 11, 11, 11, 6, 9, 10, 9, 11, 11, 7, 5, 6, 9, 9, 7, 4, 7, 5, 7, 5,
      10, 6, 4, 4, 3, 7, 6, 7, 4, 5, 3, 5, 5, 6, 4, 4, 4, 5, 3, 3, 3, 3, 4, 4,
      5, 2, 3, 3, 3, 3, 1, 4, 4, 1, 3, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 1, 1,
      1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    ],
    ["notification-failure-deflate"],
    334909,
    46820,
  ],
  [
    "Перемотка",
    "Переходы",
    1.138,
    "extra.bin",
    "",
    0.659,
    [
      0, 0, 0, 1, 4, 5, 3, 2, 4, 8, 6, 4, 6, 12, 6, 4, 12, 9, 3, 15, 9, 5, 13,
      7, 6, 12, 6, 12, 14, 5, 10, 9, 11, 12, 9, 14, 6, 15, 11, 11, 14, 6, 16, 8,
      14, 14, 11, 15, 8, 16, 8, 13, 19, 9, 14, 5, 12, 8, 9, 15, 6, 16, 11, 7,
      11, 7, 8, 9, 4, 7, 10, 4, 5, 9, 5, 4, 8, 9, 3, 3, 9, 8, 2, 2, 2, 5, 5, 2,
      0, 0,
    ],
    ["move-spin"],
    381729,
    198881,
  ],
  [
    "Тяжёлый хлопок",
    "Удары",
    1.204,
    "extra.bin",
    "",
    0.003,
    [
      52, 24, 14, 13, 12, 10, 8, 11, 10, 7, 7, 7, 6, 5, 5, 5, 5, 4, 4, 4, 4, 3,
      3, 3, 3, 3, 2, 2, 2, 2, 2, 2, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0,
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    ],
    ["impact-deep-hard"],
    580610,
    37086,
  ],
  [
    "Новый уровень",
    "Игры",
    0.535,
    "extra.bin",
    "",
    0.149,
    [
      7, 6, 6, 5, 4, 4, 10, 10, 6, 8, 7, 6, 7, 8, 8, 7, 7, 6, 12, 9, 9, 8, 9, 7,
      13, 10, 10, 9, 7, 7, 9, 6, 9, 9, 8, 9, 5, 8, 5, 5, 4, 4, 5, 2, 3, 2, 3, 3,
      2, 2, 1, 2, 1, 2, 1, 1, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    ],
    ["notification-success-flourish"],
    617696,
    24818,
  ],
  [
    "Уведомление",
    "Интерфейс",
    0.607,
    "extra.bin",
    "",
    0.048,
    [
      0, 0, 0, 0, 0, 0, 2, 11, 9, 9, 9, 8, 7, 7, 7, 7, 7, 7, 6, 6, 5, 5, 5, 4,
      4, 4, 3, 3, 3, 3, 3, 2, 2, 2, 2, 2, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0,
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    ],
    ["notification-message-in-clear"],
    642514,
    22887,
  ],
  [
    "Сканер",
    "Игры",
    0.837,
    "extra.bin",
    "",
    0.399,
    [
      0, 1, 2, 3, 3, 3, 3, 4, 6, 8, 8, 8, 6, 6, 4, 3, 3, 3, 5, 7, 7, 8, 8, 7, 5,
      3, 4, 3, 4, 6, 7, 8, 9, 8, 7, 4, 4, 3, 4, 4, 6, 7, 9, 8, 7, 6, 5, 3, 3, 4,
      5, 7, 7, 8, 8, 7, 7, 4, 3, 3, 4, 5, 7, 7, 8, 8, 7, 6, 4, 4, 3, 4, 6, 6, 6,
      6, 5, 4, 3, 2, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0,
    ],
    ["digital-scan-clear"],
    665401,
    74869,
  ],
  [
    "Драматический спад",
    "Переходы",
    1.881,
    "extra.bin",
    "",
    0.01,
    [
      21, 19, 18, 18, 15, 16, 17, 14, 16, 10, 9, 12, 11, 12, 9, 8, 8, 8, 8, 7,
      6, 5, 6, 4, 3, 5, 4, 4, 3, 3, 3, 3, 2, 2, 2, 3, 2, 2, 2, 2, 2, 1, 2, 2, 1,
      1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    ],
    ["faller-2s-strong"],
    740270,
    264888,
  ],
  [
    "Таймер",
    "Интерфейс",
    1.102,
    "extra.bin",
    "",
    0.003,
    [
      15, 1, 6, 6, 6, 5, 5, 4, 6, 7, 7, 7, 6, 6, 6, 6, 6, 5, 5, 4, 3, 2, 2, 2,
      1, 1, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    ],
    ["time-timer"],
    1005158,
    41964,
  ],
  [
    "Разряд",
    "Удары",
    0.924,
    "extra.bin",
    "",
    0.126,
    [
      6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 5,
      1, 0, 0, 0, 0, 0, 0, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 6, 6, 6, 6, 6, 6,
      6, 6, 6, 6, 6, 6, 5, 1, 0, 0, 0, 0, 0, 0, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5,
      5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 1,
    ],
    ["digital-breach"],
    1047122,
    38400,
  ],
  [
    "Нарастание",
    "Переходы",
    2.195,
    "extra.bin",
    "",
    1.963,
    [
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1,
      1, 0, 1, 1, 1, 1, 2, 1, 2, 2, 2, 2, 2, 2, 2, 2, 3, 4, 3, 4, 4, 5, 4, 5, 6,
      5, 6, 6, 6, 6, 7, 9, 8, 8, 8, 8, 12, 10, 12, 12, 11, 12, 13, 13, 13, 14,
      13, 16, 19, 17, 17, 14, 19, 16, 20, 22, 16, 15, 7, 4, 2, 1, 0, 0, 0,
    ],
    ["riser-2s-strong"],
    1085522,
    319028,
  ],
  [
    "Телепорт",
    "Игры",
    1.209,
    "extra.bin",
    "",
    1.015,
    [
      0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 2, 3, 2, 3, 2, 2, 2, 2, 4, 3,
      3, 4, 4, 3, 3, 4, 4, 4, 5, 5, 3, 4, 5, 5, 6, 6, 4, 7, 8, 6, 7, 6, 7, 7, 8,
      6, 7, 7, 6, 7, 6, 8, 6, 8, 9, 8, 8, 9, 7, 8, 7, 10, 9, 12, 9, 9, 9, 9, 8,
      10, 14, 8, 6, 3, 2, 2, 1, 1, 1, 0, 0, 0, 0, 0, 0,
    ],
    ["appear-materialise"],
    1404550,
    184190,
  ],
  [
    "Щелчок затвора",
    "Интерфейс",
    0.11,
    "extra.bin",
    "",
    0.004,
    [
      0, 0, 18, 21, 18, 12, 10, 8, 5, 6, 5, 5, 3, 4, 3, 3, 1, 1, 2, 2, 1, 1, 1,
      1, 1, 1, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 9,
      14, 10, 9, 8, 6, 6, 5, 5, 4, 4, 3, 3, 2, 2, 2, 1, 1, 1, 1, 1, 1, 1, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    ],
    ["mechanical-shutter-light"],
    1588740,
    17128,
  ],
  [
    "Звон",
    "Удары",
    1.415,
    "extra.bin",
    "",
    0.124,
    [
      6, 6, 5, 5, 4, 4, 5, 7, 7, 6, 6, 7, 4, 3, 5, 5, 5, 4, 4, 5, 5, 4, 2, 1, 3,
      3, 4, 3, 2, 3, 3, 2, 2, 2, 2, 3, 3, 3, 2, 2, 2, 1, 2, 2, 2, 1, 1, 1, 1, 2,
      2, 2, 1, 0, 0, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    ],
    ["props-shop-bell"],
    1605868,
    61337,
  ],
  [
    "Басовый импульс",
    "Удары",
    0.683,
    "extra.bin",
    "",
    0.019,
    [
      15, 15, 15, 15, 15, 15, 15, 15, 14, 14, 14, 14, 13, 13, 13, 12, 12, 12,
      12, 11, 11, 11, 10, 10, 10, 10, 9, 9, 9, 9, 9, 8, 8, 8, 8, 7, 7, 7, 7, 6,
      6, 6, 6, 6, 5, 5, 5, 5, 5, 5, 4, 4, 4, 4, 4, 4, 4, 3, 3, 3, 3, 3, 3, 3, 3,
      2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0,
    ],
    ["bass-808-short"],
    1667205,
    25685,
  ],
  [
    "Смена сцены",
    "Переходы",
    0.542,
    "extra.bin",
    "",
    0.222,
    [
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 3, 3, 4,
      5, 6, 6, 11, 8, 10, 11, 11, 13, 11, 13, 18, 12, 16, 14, 12, 9, 13, 11, 10,
      9, 9, 7, 10, 6, 5, 6, 5, 4, 2, 4, 2, 2, 2, 2, 1, 1, 1, 1, 1, 1, 1, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    ],
    ["whoosh-medium-soft"],
    1692890,
    83586,
  ],
];
function drawReaction(g, i, time) {
  if (i >= 24) return graphic(g, i - 24, time);
  const [title, , ci, shape] = reactions[i],
    col = C[ci],
    dark = "#100f19",
    white = "#fffcf5",
    tau = Math.PI * 2;
  let u = (time / 1.6) % 1,
    phase = u * tau,
    s = Math.sin(phase),
    jump = Math.abs(s),
    wave = Math.sin(phase * 3);
  const rect = (x, y, w, h, c, r = 0) => {
    g.fillStyle = c;
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fill();
  };
  const circ = (x, y, r, c) => {
    g.fillStyle = c;
    g.beginPath();
    g.arc(x, y, r, 0, tau);
    g.fill();
  };
  const poly = (points, c, stroke = 0) => {
    g.beginPath();
    for (let j = 0; j < points.length; j += 2)
      g.lineTo(points[j], points[j + 1]);
    g.closePath();
    if (stroke) {
      g.lineJoin = "round";
      g.lineWidth = stroke;
      g.strokeStyle = dark;
      g.stroke();
    }
    g.fillStyle = c;
    g.fill();
  };
  const text = (t, x, y, size, c, max) => {
    g.font = "bold " + size + "px Os,Arial";
    g.fillStyle = c;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(t, x, y, max);
  };
  g.save();
  g.translate(200, 121);
  for (let j = 0; j < 14; j++) {
    let a = (j * tau) / 14 + phase * 0.06 * s,
      r = 79 + (j % 4) * 18 + 12 * Math.sin(phase * 2 + j);
    g.save();
    g.translate(Math.cos(a) * r * 1.14, Math.sin(a) * r * 0.72);
    g.rotate(a + phase);
    rect(-4, -4, j % 3 ? 7 : 15, 7, j % 2 ? white : col, 1);
    g.restore();
  }
  g.save();
  g.translate(0, -jump * 17);
  g.rotate(0.085 * s * (i % 2 ? 1 : -1));
  let k = 1 + 0.06 * wave;
  g.scale(k, k);
  if (["laugh", "ask", "shock", "smart", "cry", "cringe"].includes(shape)) {
    poly(
      [-74, -76, -38, -50, 38, -50, 74, -76, 70, 23, 41, 57, -41, 57, -70, 23],
      col,
      14,
    );
    poly([-58, -23, 58, -23, 54, 18, 33, 42, -33, 42, -54, 18], dark);
    for (let side of [-1, 1]) {
      g.save();
      g.scale(side, 1);
      if (shape === "laugh" || shape === "cringe")
        poly([14, 1, 38, -12, 44, 0, 38, -3, 14, 9], white);
      else if (shape === "smart")
        (rect(5, -16, 48, 29, white, 6),
          rect(11, -12, 36, 19, dark, 4),
          rect(19, -10, 6, 14, col));
      else {
        circ(29, -2, shape === "shock" ? 14 + wave * 3 : 11, white);
        circ(30 + s * 4, 0, 5, dark);
      }
      if (shape === "cry") rect(23, 8, 11, 45 + 12 * wave, "#79daff", 4);
      g.restore();
    }
    if (shape === "laugh") rect(-21, 14, 42, 12 + 8 * jump, white, 6);
    else if (shape === "cringe" || shape === "smart") rect(-15, 21, 30, 5, col);
    else circ(0, 22, 6 + 3 * wave, col);
    if (shape === "ask") text("?", 91, -49, 55, white, 50);
  } else if (shape === "cup") {
    for (let j of [-1, 1]) {
      circ(j * 44, -29, 33, dark);
      circ(j * 44, -29, 25, col);
      circ(j * 44, -29, 14, dark);
    }
    rect(-12, 10, 24, 46, dark);
    rect(-6, 10, 12, 42, col);
    rect(-41, 42, 82, 21, dark, 9);
    rect(-34, 47, 68, 10, col, 4);
    rect(-58, -69, 116, 104, dark, [12, 12, 52, 52]);
    rect(-51, -62, 102, 90, col, [6, 6, 47, 47]);
    text("1", 0, -24, 58, dark, 48);
  } else if (shape === "heart" || shape === "star") {
    let points = [];
    for (let j = 0; j < 100; j++) {
      let a = (tau * j) / 100;
      if (shape === "heart")
        points.push(
          4.5 * 16 * Math.sin(a) ** 3,
          -4 *
            (13 * Math.cos(a) -
              5 * Math.cos(a * 2) -
              2 * Math.cos(a * 3) -
              Math.cos(a * 4)) -
            9,
        );
      else if (j % 10 === 0) {
        let r = j % 20 === 0 ? 78 : 39;
        points.push(Math.sin(a) * r, -Math.cos(a) * r);
      }
    }
    poly(points, col, 15);
    rect(-33, -32, 17, 9, white, 3);
  } else if (shape === "bar") {
    rect(-133, -35, 266, 70, dark, 12);
    rect(-126, -28, 252, 56, white, 7);
    rect(-119, -21, 238, 42, dark, 4);
    for (let j = 0; j < Math.ceil(u * 10); j++)
      rect(-114 + j * 23, -16, 18, 32, col, 3);
  } else if (shape === "grave") {
    rect(-60, -65, 120, 128, dark, [60, 60, 8, 8]);
    rect(-52, -56, 104, 111, "#9292a4", [52, 52, 5, 5]);
    text("RIP", 0, 0, 49, dark, 86);
    rect(-78, 48, 156, 18, dark, 5);
    rect(-26, 38, 53, 6, col);
  } else if (shape === "target") {
    for (let j = 4; j > 0; j--) circ(0, 0, 16 * j, j % 2 ? col : dark);
    for (let j = 0; j < 4; j++) {
      rect(-4, 34 + jump * 10, 8, 31, white);
      g.rotate(Math.PI / 2);
    }
  } else if (shape === "bell") {
    g.rotate(0.25 * wave);
    circ(0, 40, 15, white);
    rect(-51, -59, 102, 100, col, [52, 52, 5, 5]);
    rect(-68, 21, 136, 23, col, 10);
    rect(-6, -71, 12, 20, col, 6);
    rect(-31, -31, 10, 33, white, 5);
  } else {
    circ(0, 0, 70, dark);
    circ(0, 0, 61, col);
    if (shape === "pause") {
      rect(-28, -28, 19, 56, dark, 4);
      rect(10, -28, 19, 56, dark, 4);
    } else if (shape === "stop") rect(-26, -26, 52, 52, dark, 4);
    else if (shape === "loop") {
      g.rotate(phase);
      g.beginPath();
      g.arc(0, 0, 31, 0, 4.9);
      g.strokeStyle = dark;
      g.lineWidth = 12;
      g.stroke();
      poly([0, -51, 32, -28, 0, -13], dark);
    } else if (shape === "check")
      poly([-43, 0, -31, -12, -12, 6, 28, -34, 41, -21, -12, 32], dark);
    else {
      g.rotate(0.785);
      rect(-42, -9, 84, 18, dark, 4);
      rect(-9, -42, 18, 84, dark, 4);
    }
  }
  g.restore();
  g.translate(0, 88 - jump * 5);
  g.rotate(-0.05 + 0.025 * wave);
  let w = Math.min(358, 98 + title.length * 31);
  rect(-w / 2 + 5, -30, w, 72, col, 13);
  rect(-w / 2, -38, w, 72, dark, 13);
  text(title, 0, -7, 54, white, w - 29);
  g.restore();
}
async function gifFile(i) {
  await document.fonts.load("bold 54px Os");
  let gif = forgeGIF.GIFEncoder(),
    c = document.createElement("canvas");
  c.width = 400;
  c.height = 280;
  let g = c.getContext("2d", { willReadFrequently: true });
  for (let j = 0; j < 20; j++) {
    g.clearRect(0, 0, 400, 280);
    drawReaction(g, i, j * 0.08);
    let pixels = g.getImageData(0, 0, 400, 280).data;
    let palette = forgeGIF.quantize(pixels, 64, {
      format: "rgba4444",
      oneBitAlpha: true,
    });
    let index = forgeGIF.applyPalette(pixels, palette, "rgba4444");
    gif.writeFrame(index, 400, 280, {
      palette,
      delay: 80,
      transparent: true,
      transparentIndex: palette.findIndex((p) => p[3] === 0),
      dispose: 2,
    });
    if (j % 4 === 0) await new Promise((r) => setTimeout(r, 0));
  }
  gif.finish();
  return new Blob([gif.bytes()], { type: "image/gif" });
}
function fxURL(f) {
  return "imports/" + f.key + (f.type === "gifs" ? ".gif" : ".sound");
}
function restoreFX() {
  for (const f of fxImports)
    if (f.url.startsWith("blob:")) URL.revokeObjectURL(f.url);
  fxImports = (db.fxFiles || []).map((f) => ({ ...f, url: fxURL(f) }));
}
let fxListen = 0,
  fxPlayerURL = "";
let fxFrame,
  fxAudio,
  fxPlaying,
  fxSearch = "",
  fxMode = "Все",
  fxTab = "",
  fxImports = [],
  fxPreview;
const fxBank = () => (page === "sounds" ? samples : reactions);
const fxKey = (i) => page + "-" + i;
function fxStop() {
  cancelAnimationFrame(fxFrame);
  cancelAnimationFrame(fxPreview);
  fxListen++;
  if (fxPlaying) {
    fxPlaying.pause();
    fxPlaying.removeAttribute("src");
    fxPlaying.load();
    fxPlaying = null;
  }
  if (fxPlayerURL) URL.revokeObjectURL(fxPlayerURL);
  fxPlayerURL = "";
  html("#fxPlayer", "");
  for (const b of $$(".fxArt.playing")) b.classList.remove("playing");
}
function fxName(f) {
  if(f.design?.overlay18)return verbs17[f.design.overlay18.action];
  if(f.design?.world)return "3D · "+f.design.world.build.name;if(f.design?.info17)return f.design.info17.name;
  if(f.design?.hud)return hudNames[f.design.hud.kind];
  if(f.design?.actor){
 const m=f.design,name=moRow(m.obj)[0],job=isResident(m)&&villageJobs.find(([id])=>id===m.profession)?.[1];
 return job? (m.obj==="van_mob_zombie_villager"?"Зомби · ":"")+job:name
 }
  if (f.type === "grade") return gradeNames[f.mode];
  if (f.type === "zoom") return (f.ripple ? "Волна ×" : "Зум ×") + f.scale;
  if (f.type === "motion")
    return (
      f.design.title ||
      (f.design.track?.digits
        ? f.design.track.layout === "count"
          ? "Счётчик"
          : "Полоса"
        : "") ||
      flatLabel(f.design.photo) ||
      (f.design.sky && sceneSkies[f.design.sky]) ||
      moRow(f.design.obj)?.[0] ||
      "Анимация"
    );
  return f.mine
    ? fxImports.find((a) => a.key === f.mine)?.name || "Повтори импорт"
    : (f.type === "sounds" ? samples : reactions)[f.i][0];
}
function catalogPage() {
  if (fxTab !== page) {
    fxTab = page;
    fxSearch = "";
    fxMode = page === "sounds" ? "События" : "Все";
  }
  let bank = fxBank(),
    sound = page === "sounds";
  return (
    projectBar(current()) +
    `<div class="between"><div><h2>${sound ? "Звуковые эффекты" : "Реакции Forge"}</h2><small>${bank.length}${sound ? "" : " + " + quickLibrary().length + " сцен 3D"} ${sound ? "аудиофайла · WAV" : "анимации · прозрачный GIF"} · доступны без сети</small></div>
 <div class="tools"><input type="search" placeholder="Поиск по названию" id="fxSearch" value="${esc(fxSearch)}">${B("fxImport", "Свой файл", "plus", "mini")}<input hidden type="file" id="fxFile" accept="${sound ? "audio/*" : "image/gif"}"></div></div>
 <div class="wrap">${(sound ? ["Подборка", "Избранное", "События", "Оригиналы", "Музыка", "Частые", "Классика", "Все", ...new Set(soundBank.map((a) => a[1]))] : ["Все", "Избранное", "Сцены 3D", "Частые", ...new Set(bank.map((a) => a[1]))]).map((t, j) => B("fxMode:" + t, t, j === 1 ? "star" : "", "mini " + (t === fxMode ? "on" : ""))).join("")}</div>
 <div class="between"><small>${sound ? "Моаи и Я гуль — миксы без речи · нажми на источник для скачивания оригинала" : "Во вкладке «Сцены 3D» выбери динамик для вставки вместе со звуком"}</small><div class="tools">${sound ? B("fxStop", "Стоп", "stop", "mini") : ""}${B("fxPack", "Сохранить подборку ZIP", "dl", "mini")}${B("nav:room", "Таймлайн", "clip", "mini on")}</div></div>${sound ? '<div id="fxPlayer"></div>' : ""}<div id="fxGrid" class="fxGrid"></div><small>Свои файлы сохраняются в папке Forge на этом ПК. При добавлении вставки укажи секунду от начала исходного видео.</small>`
  );
}
function fxCards() {
  let bank = fxBank(),
    sound = page === "sounds",
    uses = db.fxUses || {},
    fav = db.fxFav || [];
  const quick = !sound && fxMode === "Сцены 3D";
  if ($('[data-a="fxPack"]')) $('[data-a="fxPack"]').hidden = quick;
  if (quick) {
    html("#fxGrid", quickShelf());
    quickBind();
    return;
  }
  let ids = bank
    .map((a, i) => i)
    .filter(
      (i) =>
        (fxMode === "Все" ||
          (fxMode === "Подборка" && i >= 24 && i < 24 + soundBank.length) ||
          (fxMode === "Оригиналы" && bank[i][3] === "extra.bin") ||
          (fxMode === "Классика" && i < 24) ||
          (fxMode === "Музыка" && isMusic(i)) ||
          (fxMode === "Частые" && uses[fxKey(i)]) ||
          (fxMode === "Избранное" && fav.includes(fxKey(i))) ||
          bank[i][1] === fxMode) &&
        bank[i][0].toLowerCase().includes(fxSearch.toLowerCase()),
    );
  if (fxMode === "Частые") ids.sort((a, b) => uses[fxKey(b)] - uses[fxKey(a)]);
  let mine = fxImports
    .filter(
      (f) =>
        f.type === page &&
        ["Все", "Подборка"].includes(fxMode) &&
        f.name.toLowerCase().includes(fxSearch.toLowerCase()),
    )
    .map(
      (f) =>
        `<div class="box stack tight">${sound ? '<audio controls src="' + f.url + '"></audio>' : '<img class="fxArt" src="' + f.url + '" alt="">'}<b>${esc(f.name)}</b>${B("fxMine:" + f.key, "В монтаж", "plus", "mini")}</div>`,
    )
    .join("");
  html(
    "#fxGrid",
    mine +
      ids
        .map(
          (
            i,
          ) => `<article class="box fxCard" style="--ink:${C[sound ? i % 6 : bank[i][2]]}">
 <div class="between"><small>${bank[i][1]} · ${sound ? bank[i][2] : "1,6"} с</small>${B("fxFav:" + i, "", "star", "mini ghost " + (fav.includes(fxKey(i)) ? "gold" : ""), "Избранное")}</div>
 <button class="fxArt" data-a="fxPlay:${i}" aria-label="Предпросмотр ${esc(bank[i][0])}"><canvas data-fx="${i}" width="400" height="${sound ? 120 : 280}"></canvas>${sound ? I("play") : ""}</button>
 <div class="between"><b>${bank[i][0]}</b><small>${uses[fxKey(i)] ? "× " + uses[fxKey(i)] : ""}</small></div>
 ${sound ? B("fxOrigin:" + i, sampleOrigin(i), "", "mini ghost", "Источник и скачивание") : ""}${sound && bank[i][4] ? `<small>${bank[i][4]}</small>` : ""}<div class="tools">${B("fxAdd:" + i, "В монтаж", "plus", "mini grow")}${Q("fxExport:" + i, "dl", "Скачать " + (sound ? "WAV" : "GIF"))}</div></article>`,
        )
        .join("") ||
      empty("Пока ничего. Добавляй в избранное звёздочкой или измени фильтр."),
  );
  for (let c of $$("canvas[data-fx]")) {
    let i = +c.dataset.fx,
      g = c.getContext("2d");
    if (sound) {
      g.fillStyle = C[i % 6];
      for (let j = 0; j < 90; j++) {
        let v = Math.min(58, Math.max(1, bank[i][6]?.[j] ?? 1));
        g.fillRect(4 + j * 4.4, 60 - v, 3, 2 * v);
      }
    } else drawReaction(g, i, 0.18);
  }
}
function fxBind() {
  fxStop();
  fxCards();
  $("#fxSearch").oninput = (e) => {
    fxSearch = e.target.value;
    fxCards();
  };
  $("#fxFile").onchange = async (e) => {
    let file = e.target.files[0];
    if (!file) return;
    if (file.size > 15 * 1048576) return toast("Выбери файл до 15 МБ");
    let type = page,
      key = uid(),
      url = URL.createObjectURL(file);
    try {
      if (type === "gifs") {
        let img = new Image();
        img.src = url;
        await img.decode();
      } else {
        let ctx = new AudioContext();
        try {
          await ctx.decodeAudioData(await file.arrayBuffer());
        } finally {
          ctx.close();
        }
      }
      let info = { type, key, name: file.name };
      let response = await fetch(fxURL(info), { method: "POST", body: file });
      if (!response.ok) throw Error();
      db.fxFiles ??= [];
      db.fxFiles.push(info);
      save(true);
      fxImports.push({ ...info, url, file });
      fxSearch = "";
      fxMode = "Все";
      render();
    } catch {
      URL.revokeObjectURL(url);
      toast("Не удалось прочитать файл");
    }
  };
  if (page === "gifs") {
    let last = 0;
    function step(t) {
      if (page !== "gifs") return;
      if (!document.hidden && db.motion && t - last > 62) {
        last = t;
        for (let c of $$("canvas[data-fx]")) {
          let b = c.getBoundingClientRect();
          if (b.bottom < 0 || b.top > innerHeight) continue;
          let g = c.getContext("2d");
          g.clearRect(0, 0, 400, 280);
          drawReaction(g, +c.dataset.fx, t / 1000);
        }
      }
      fxFrame = requestAnimationFrame(step);
    }
    fxFrame = requestAnimationFrame(step);
  }
}
const isMusic = (i) => samples[i]?.[3]?.startsWith("music/");
let extraAudio;
async function sampleData(i) {
  const a = samples[i];
  if (a[3] === "extra.bin") {
    if (!extraAudio) {
      let r = await fetch("extra.bin");
      if (!r.ok) throw Error("Банк аудио недоступен");
      extraAudio = await r.arrayBuffer();
    }
    return extraAudio.slice(a[8], a[8] + a[9]);
  }
  let r = await fetch(a[3]);
  if (!r.ok) throw Error("Файл звука недоступен");
  return r.arrayBuffer();
}
async function sampleBuffer(ctx, i) {
  return ctx.decodeAudioData(await sampleData(i));
}
async function fxAction(k, x) {
  let i = +x,
    p = current(),
    key = fxKey(i),
    audio = page === "sounds";
  switch (k) {
    case "fxOrigin":
      return originCard(i);
    case "fxRaw":
      return rawSample(x);
    case "fxPack":
      return fxPack(audio);
    case "fxStop":
      return fxStop();
    case "fxMode":
      fxMode = x;
      return render();
    case "fxFav":
      db.fxFav ??= [];
      db.fxFav = db.fxFav.includes(key)
        ? db.fxFav.filter((a) => a !== key)
        : [...db.fxFav, key];
      save();
      return fxCards();
    case "fxImport":
      return $("#fxFile").click();
    case "fxPlay":
      if (!audio) {
        let u = URL.createObjectURL(await gifFile(i));
        modal(reactions[i][0], '<img class="fxArt" src="' + u + '" alt="GIF">');
        $("#pop").addEventListener("close", () => URL.revokeObjectURL(u), {
          once: true,
        });
        return;
      }
      fxStop();
      const token = fxListen,
        bytes = await sampleData(i);
      if (page !== "sounds" || token !== fxListen) return;
      fxPlayerURL = URL.createObjectURL(
        new Blob([bytes], { type: isMusic(i) ? "audio/ogg" : "audio/flac" }),
      );
      html(
        "#fxPlayer",
        `<b>${esc(samples[i][0])}</b><audio controls preload="auto" src="${fxPlayerURL}"></audio>${B("fxAdd:" + i, "В монтаж", "plus", "mini")}${Q("fxStop", "x", "Закрыть")}`,
      );
      fxPlaying = $("#fxPlayer audio");
      $('[data-a="fxPlay:' + i + '"]')?.classList.add("playing");
      await fxPlaying.play();
      break;
    case "fxExport":
      download(
        "Forge-" + fxBank()[i][0] + (audio ? ".wav" : ".gif"),
        audio ? await soundFile(i) : await gifFile(i),
      );
      break;
    case "fxMine":
    case "fxAdd": {
      let f = {
        type: page,
        i: k === "fxAdd" ? i : 0,
        mine: k === "fxMine" ? x : "",
        at: videoProject === p.id ? +playHead.toFixed(2) : 0,
        size: 60,
        y: 64,
        duration: 1.6,
        volume: 60,
        file: videoProject === p.id ? mediaName : "",
      };
      p.fx ??= [];
      if (audio && !f.mine) {
        f.duration = samples[i][2];
        if (isMusic(i)) {
          f.volume = 17;
          f.fade = 1.5;
        }
      }
      f.x = 50;
      edCheckpoint();
      p.fx.push(f);
      edSelected = p.fx.length - 1;
      projectAction(p);
      if (!f.mine) {
        db.fxUses ??= {};
        db.fxUses[key] = num(db.fxUses[key]) + 1;
      }
      save(true);
      nav(mediaURL && videoProject === p.id ? "room" : "cut");
      $("#fxBox")?.scrollIntoView({ block: "center" });
      return;
    }
    case "fxRemove":
      p.fx.splice(i, 1);
      save();
      return fxMount();
    case "fxHere":
      p.fx[i].at = +($("#film")?.currentTime || 0).toFixed(2);
      p.fx[i].file = mediaName;
      save();
      return fxMount();
    case "fxDemo":
      return fxDemo();
  }
  if (k === "fxExport") {
    db.fxUses ??= {};
    db.fxUses[key] = num(db.fxUses[key]) + 1;
    save();
    fxCards();
  }
}
function fxMount() {
  let p = current();
  if (!$("#fxBox"))
    $("main .cols .stack").insertAdjacentHTML(
      "beforeend",
      '<section id="fxBox" class="box stack"></section>',
    );
  html(
    "#fxBox",
    `<div class="between"><h2>Вставки в клип</h2><div class="tools">${B("nav:room", "Таймлайн и зум", "clip", "mini on")}${B("nav:motion", "3D", "spark", "mini")}${B("nav:gifs", "GIF", "image", "mini")}${B("nav:sounds", "Звук", "sound", "mini")}</div></div><small>В вертикальном WebM время вставки отсчитывается от начала исходника. Кнопка с часами привяжет её к текущему кадру и файлу.</small>` +
      (p.fx || [])
        .map((f, i) => {
          const entry = (id, t, max) =>
            `<label>${t}<input type="number" step="0.1" min="0" max="${max}" data-index="${i}" data-opt="${id}" value="${num(f[id])}"></label>`;
          return `<div class="fxLine"><div class="between"><b>${esc(fxName(f))}</b><div class="tools">${Q("fxHere:" + i, "clock", "Поставить на текущий кадр")}${Q("fxRemove:" + i, "trash", "Убрать")}</div></div><small>${esc(f.file || "Для любого исходника")}</small><div class="fxParams">${entry("at", "Старт, с", 86400)}${f.type === "gifs" ? entry("duration", "Длина, с", 60) + entry("size", "Ширина, %", 100) + entry("y", "Высота Y, %", 100) : f.type === "sounds" ? entry("volume", "Громкость, %", 100) : entry("duration", "Длина, с", 120)}</div></div>`;
        })
        .join("") +
      ($("#film")
        ? B("fxDemo", "Проверить вставки", "play", "mini") +
          '<canvas id="fxCheck" width="360" height="640" hidden></canvas>'
        : ""),
  );
  $$("#fxBox [data-opt]").forEach(
    (x) =>
      (x.onchange = () => {
        x.value = clamp(num(x.value), 0, +x.max);
        p.fx[+x.dataset.index][x.dataset.opt] = +x.value;
        save();
      }),
  );
}
async function decodeLoop(file) {
  let d = new ImageDecoder({
      data: await file.arrayBuffer(),
      type: "image/gif",
    }),
    frames = [],
    ms = 0;
  try {
    await d.tracks.ready;
    let n = d.tracks.selectedTrack.frameCount;
    if (n > 300) throw Error("Слишком много кадров");
    for (let i = 0; i < n; i++) {
      let { image } = await d.decode({ frameIndex: i });
      if (image.displayWidth * image.displayHeight * n > 64000000) {
        image.close();
        throw Error("Слишком большая GIF");
      }
      ms += Math.max(20, (image.duration || 100000) / 1000);
      frames.push({ image, ms });
    }
    return { frames, ms };
  } catch (e) {
    frames.forEach((x) => x.image.close());
    throw e;
  } finally {
    d.close();
  }
}
async function prepareFX(ctx, a, b) {
  let list = [],
    decoded = new Map();
  try {
    for (let item of current().fx || []) {
      if ((item.file && item.file !== mediaName) || item.at >= b) continue;
      if (item.muted) continue;
      let f = { ...item, origin: item },
        source = fxImports.find((z) => z.key === f.mine),
        file = source?.file;
      if (source && !file) {
        let r = await fetch(source.url);
        if (r.ok) source.file = file = await r.blob();
      }
      if (f.mine && !file) throw Error("Добавь свой файл заново");
      if (f.type === "zoom" || f.type === "grade") {
        list.push(f);
        continue;
      } else if (f.type === "motion") {
        await ensureScene(f.design);
        if (effectEvents(f.design).length)
          f.hits = await eventAudio(ctx, f.design, decoded);
        if(f.fight18?.attacker && f.sound19) f.hits=[...(f.hits||[]),...audio19(ctx,f)];
      } else if (f.type === "gifs") {
        if (f.at + f.duration <= a) continue;
        if (file) f.loop = await decodeLoop(file);
      } else {
        const key = f.mine || f.i;
        if (!decoded.has(key))
          decoded.set(
            key,
            file
              ? await ctx.decodeAudioData(await file.arrayBuffer())
              : await sampleBuffer(ctx, f.i),
          );
        f.buffer = decoded.get(key);
        if ((f.mine && !f.trimmed) || (!f.mine && f.i < 24 && !f.trimmed))
          f.duration = f.buffer.duration;
      }
      list.push(f);
    }
    return list;
  } catch (e) {
    freeFX(list);
    throw e;
  }
}
function freeFX(list) {
  for (let f of list || []) f.loop?.frames.forEach((z) => z.image.close());
}
function paintFX(c, list, t) {
  let g = c.getContext("2d");
  const arenas19=new Set();
  for (let f of list) {
    let at = t - f.at;
    if (f.type === "motion" && at >= -1e-8 && at < f.duration-1e-8) {
      if(f.arena19 && f.fight18 && !arenas19.has(f.stage18)){
       arenas19.add(f.stage18);arena19(g,c.width,c.height,t);
      }
      if(f.stage18 && f.design.overlay18 && battleHUD19(g,c.width,c.height,f,list,t))continue;
      g.save();
      if(f.stage18 && drawStage18(g,c.width,c.height,f,list,t)){g.restore();continue}
      layerBegin(g,f,at,c.width,c.height);
      const hand=humanoid(f.design.obj)?handCue(list,t,f):null;
      drawMotion(g,c.width,c.height,hand?actorWithItem(f.design,hand,t):f.design,at,f.duration);
      g.restore();
      continue;
    }
    if (f.type !== "gifs" || at < 0 || at >= f.duration) continue;
    let img = f.loop?.frames.find((z) => z.ms > (at * 1000) % f.loop.ms)?.image;
    let w = (c.width * f.size) / 100,
      h = Math.min(
        c.height,
        w * (img ? img.displayHeight / img.displayWidth : 0.7),
      );
    let y = ((c.height - h) * f.y) / 100;
    g.save();
    layerBegin(g,f,at,c.width,c.height);
    g.translate(((c.width - w) * (f.x ?? 50)) / 100, y);
    if (img) g.drawImage(img, 0, 0, w, h);
    else {
      g.scale(w / 400, h / 280);
      drawReaction(g, f.i, at);
    }
    g.restore();
  }
  renderGrades(g, list, t);
}
let stopDemo = false;
async function fxDemo() {
  let range = bounds();
  if (!range || cutting) return;
  stopDemo = false;
  let [v, a, b] = range,
    c = $("#fxCheck"),
    ctx = new AudioContext(),
    list;
  cutting = true;
  try {
    b = Math.min(b, a + 60);
    stopAt = Infinity;
    await ctx.resume();
    list = await prepareFX(ctx, a, b);
    v.pause();
    v.currentTime = a;
    v.playbackRate = 1;
    await v.play();
    soundFX(ctx, list, a, ctx.destination);
    c.hidden = false;
    c.insertAdjacentHTML(
      "beforebegin",
      '<button id="fxHalt" type="button">Остановить просмотр</button>',
    );
    $("#fxHalt").onclick = () => {
      stopDemo = true;
    };
    c.scrollIntoView({ block: "center" });
    while (!stopDemo && !v.paused && v.currentTime < b && !document.hidden) {
      crop(c, v, $("#pan").value / 100);
      paintFX(c, list, v.currentTime);
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
  } catch (e) {
    toast(e.message);
  } finally {
    $("#fxHalt")?.remove();
    v.pause();
    freeFX(list);
    ctx.close();
    cutting = false;
  }
}
