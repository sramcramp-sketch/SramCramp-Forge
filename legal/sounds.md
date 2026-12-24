# Звуки

В Forge использованы эффекты [SFX Kit by Wyzowl](https://github.com/wyzowl/sfx-kit/tree/92780e7ab0cdfb557497a988089c47f46e8c7412), CC0 1.0. Источник FLAC — [@fastmotion/sfx 0.7.0](https://www.npmjs.com/package/@fastmotion/sfx/v/0.7.0). Подбор, нормализация и монтаж выполняются скриптом tools/pack_sounds.py. В конце каждой записи ui/soundbank.js перечислены исходные эффекты. «Моаи» и «Я гуль» — собственные звуковые стилизации без речевых или музыкальных фрагментов из чужих записей.

Для воспроизведения сборки банка в отдельном каталоге выполни npm pack @fastmotion/sfx@0.7.0 --ignore-scripts и распакуй tgz. Из корня проекта запусти python tools/pack_sounds.py /путь/к/package с установленными numpy и soundfile. Для обычной сборки EXE это не требуется.
