# Модели и предметы

Оригинальные GLB из voxel и дополнительные иконки pixel взяты из [@netforge/asset-library-files 0.2.0](https://www.npmjs.com/package/@netforge/asset-library-files/v/0.2.0) по CC0. Авторы, включая Quaternius и Kenney, указаны в NOTICE. В modelsN.bin последовательно записаны неизменённые байты GLB. Для каждого ключа в ui/models.js указаны номер файла, начальное смещение и длина соответствующей модели.

[Pixel Perfection от XSSheep и участники VoxeLibre](https://github.com/VoxeLibre/VoxeLibre/tree/4492ce6ff8d856daa4567abe2ea689f4e7a39842/textures) · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). Файлы текстур исходных предметов и блоков перенесены в ui/models.js как PNG в base64 без изменения. Имя ключа совпадает с исходным именем файла без расширения. См. voxelibre.md. Рендер Forge придаёт пиксельным предметам толщину и разворачивает текстуру блока на кубе. Производные изображения этих текстур распространяются на тех же условиях.

[Spiked mace от Lorc](https://game-icons.net/1x1/lorc/spiked-mace.html) · [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). У SVG удалён фоновый прямоугольник, при рендере применяется пиксельная сетка. Текстуры сообщества не являются официальной графикой Mojang.

## Фоны и статичные изображения

В приложении есть панорамы [Moonless Golf](https://polyhaven.com/a/moonless_golf) и [Dikhololo Sunset](https://polyhaven.com/a/dikhololo_sunset) от Poly Haven. Обе доступны по [CC0](https://polyhaven.com/license). Для локальной работы исходные панорамы Tonemapped JPG перекодированы в WebP 3072×1536. Их движение и переходы задаются в ui/plates.js. Другие четыре фона создаются средствами Canvas. В ui/pictures.js встроены все 58 PNG набора pixel из Netforge, CC0. В ui/thumbs.js включены миниатюры, отрисованные с помощью tools/thumbnails.py. Лицензия каждой миниатюры соответствует исходному материалу выше.
