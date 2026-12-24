"""Build the offline edition from @fastmotion/sfx 0.7.0 (Wyzowl SFX Kit).
Usage: python tools/pack_sounds.py /path/to/extracted/package
Needs numpy and soundfile. Original FLAC files and metadata are CC0.
"""
import json
from pathlib import Path
import sys
import numpy as np
import soundfile as sf

root = Path(sys.argv[1])
index = json.loads((root / "sounds.json").read_text())
assert index['source']['commit']=='92780e7ab0cdfb557497a988089c47f46e8c7412'
clips = {s['id']: s for s in index['sounds']}
out = Path("ui/sfx")
out.mkdir(parents=True,exist_ok=True)
manifest = []
# The sync point is where a sound should line up with a cut or a visual punchline.
def pack(name, group, tip, sound, sync=None):
    if isinstance(sound,str):
        clip=clips[sound]
        sync=clip['sync']['at']
        stems=[(sound,0,1.0,1)]
    else:
        stems=sound
    result=np.zeros((0,2))
    for ident,offset,gain,rate in stems:
        a,sr=sf.read(root/clips[ident]['file'],always_2d=True)
        if a.shape[1]==1:a=np.tile(a,(1,2))
        if sr!=48000 or rate!=1:
            t=np.arange(0,len(a),sr*rate/48000)
            a=np.stack([np.interp(t,np.arange(len(a)),ch) for ch in a.T],axis=1)
        a*=gain/(np.max(np.abs(a)) or 1)
        start=round(offset*48000)
        if start+len(a)>len(result):
            result=np.pad(result,((0,start+len(a)-len(result)),(0,0)))
        result[start:start+len(a)]+=a
    result*=.78/np.max(np.abs(result))
    # Retain short peaks, tame extended loud effects.
    rms=np.sqrt(np.mean(result**2))
    result*=min(1,.125/rms)
    slug="sfx/%02d.flac"%len(manifest)
    sf.write("ui/"+slug,result,48000,subtype='PCM_16')
    envelope=[int(100*np.max(np.abs(p))) for p in np.array_split(result,90)]
    manifest.append([name,group,round(len(result)/48000,3),slug,tip,sync,envelope,[s[0] for s in stems]])

pack('Моаи','Мемы','Каменное лицо после абсурдной фразы',[
    ('boom-hit-strong',0,1,.75),('impact-heavy-hard',0,.6,.72),('bass-sub-drop-short',.018,.54,.78)],.055)
pack('Я гуль','Мемы','Мрачный бас и сбой перед серьёзным взглядом',[
    ('reverse-whoosh-short-strong',0,.55,.88),('digital-glitch-clear',.32,.42,.8),
    ('cinematic-metal-big',.41,.7,.69),('bass-808-medium',.4,1,.72)],.43)
pack('Неловкая пауза','Мемы','Одна капля в тишине','props-drip')
pack('Минус мораль','Мемы','Когда всё пошло не по плану','notification-failure-fall')
pack('Завис','Мемы','Резкий обрыв мысли','digital-power-down')
pack('Пружина','Мемы','Комичный отскок или падение','move-bounce')
pack('Касса','Реакции','Находка или удачная сделка','money-register')
pack('Овации','Реакции','Ироничный триумф','celebration-applause-small')
pack('Победа','Реакции','Короткие фанфары','notification-success-fanfare')
pack('Легендарный дроп','Реакции','Блеск редкой находки','shimmer-short-bright')
pack('Рывок камеры','Переходы','Резкая смена ракурса','whoosh-fast-hard')
pack('Зум на лицо','Переходы','Подчеркнуть деталь кадра','move-zoom-in')
pack('Перебой','Переходы','Сбой картинки','digital-glitch-clear')
pack('Стоп-кадр','Переходы','Момент для подписи','mechanical-shutter-heavy')
pack('Перед склейкой','Переходы','Втягивание перед переходом','reverse-whoosh-short-strong')
pack('Последняя жизнь','Напряжение','Глубокий удар для титра','cinematic-slam-big')
pack('Тикают часы','Напряжение','Ожидание решения','time-clock')
pack('Грохот','Напряжение','Дальний раскат перед опасностью','cinematic-thunder-big')
pack('Обратный отсчёт','Напряжение','Перед стартом испытания','time-countdown')
pack('Басовый провал','Напряжение','Неожиданный поворот','bass-sub-drop-short')
Path('ui/soundbank.js').write_text('const soundBank = '+json.dumps(manifest,ensure_ascii=False,indent=1)+';\n',encoding='utf-8')


# Save all unmodified stems as well, so the two composites can be unpacked in the UI.
parts={}
with Path("ui/wyzowl.bin").open("wb") as stream:
    for key in sorted({k for row in manifest for k in row[7]}):
        raw=(root/clips[key]["file"]).read_bytes()
        assert raw.startswith(b'fLaC')
        parts[key]=[stream.tell(),len(raw)]
        stream.write(raw)
Path('ui/audio-map.js').write_text('const originalFLAC = '+json.dumps(parts,indent=2)+';\n',encoding='utf-8')

