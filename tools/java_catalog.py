"""Pack only selected geometry and referenced textures. Never run pack contents.
Usage: python tools/java_catalog.py /path/to/pack-cache
An optional local cache has one <slug>/art.zip per pinned Modrinth pack.
"""
from pathlib import Path
import collections, hashlib, io, json, re, struct, sys, urllib.request, zipfile

ROOT = Path(__file__).resolve().parents[1]
CACHE = Path(sys.argv[1]) if len(sys.argv)>1 else None
LOCK = json.loads((ROOT/'tools/java-packs.lock.json').read_text(encoding="utf-8"))
catalog, files = {}, {}
material = dict(wooden='Дерево', stone='Камень', golden='Золото', iron='Железо', diamond='Алмаз',
                copper='Медь', netherite='Незерит', emerald='Изумруд')
tool = dict(axe='Топор', hoe='Мотыга', pickaxe='Кирка', shovel='Лопата', sword='Меч', spear='Копьё')
blocks=dict(copper_block="Медный блок",diamond_block="Алмазный блок",emerald_block="Изумрудный блок",exposed_copper="Потемневшая медь",
            gold_block="Золотой блок",iron_block="Железный блок",lapis_block="Лазуритовый блок",netherite_block="Незеритовый блок",
            oxidized_copper="Окисленная медь",redstone_block="Редстоун",weathered_copper="Старая медь")
size = 1024*1024
payload = bytearray()

def read(slug):
    meta = LOCK[slug]
    path = CACHE/slug/'art.zip' if CACHE else None
    if path and path.is_file():
        data=path.read_bytes()
    else:
        req=urllib.request.Request(meta['url'], headers={'User-Agent':'SramCramp-Forge/1.3 (offline pack builder)'})
        with urllib.request.urlopen(req,timeout=90) as r:
            data=r.read(15*1024*1024)
    if hashlib.sha512(data).hexdigest()!=meta["sha512"]:
        raise ValueError(f"{slug} package hash does not match the published release")
    return zipfile.ZipFile(io.BytesIO(data))

def tex(z,path):
    blob=z.read(path)
    assert blob.startswith(b'\x89PNG\r\n\x1a\n')
    width,height=struct.unpack('>II',blob[16:24])
    assert width*height<5_000_000
    key=hashlib.sha256(blob).hexdigest()[:16]
    if key not in files:
        files[key]=[len(payload),len(blob)]
        payload.extend(blob)
    timing=0
    if path+".mcmeta" in z.namelist() and height%width==0:
        anim=json.loads(z.read(path+".mcmeta").decode('utf-8-sig'))['animation']
        timing=anim.get('frametime',1)/20
    return [key,timing]

def add(slug, key, title, group, path, skin=False, angles=None):
    if path.endswith('.png'):
        entry=dict(sprite=tex(archive,path))
    else:
        data=json.loads(archive.read(path).decode('utf-8-sig'))
        elements=data.get('elements')
        assert elements, (slug,key,path)
        maps={}
        for box in elements:
            for face in box['faces'].values():
                tag=face['texture']
                if tag=='#missing':continue
                if tag in maps:continue
                if skin:
                    maps[tag]=['skin',0]
                    continue
                loc=tag
                for _ in range(8):
                    if not loc.startswith('#'):break
                    loc=data['textures'][loc[1:]]
                domain,_,local=loc.partition(':')
                if not local:domain,local='minecraft',domain
                url='assets/'+domain+'/textures/'+local+'.png'
                maps[tag]=tex(archive,url)
        entry=dict(elements=elements,maps=maps)
    assert key not in catalog
    catalog[key]=dict(name=title,group=group,author=slug,path=path,skin=skin,angles=angles or [-20,8,0],**entry)

for slug in LOCK:
    archive=read(slug)
    before=len(catalog)
    paths=[k for k in archive.namelist() if '/models/' in k and k.endswith('.json') and '/._' not in k]
    if slug in ['smith-works3d','3d-claissic-tools','the-spear-3d','bloomings-3d-swords','better3dswords']:
        label={'smith-works3d':'Кузница','3d-claissic-tools':'Изумруд','the-spear-3d':'Пика','bloomings-3d-swords':'Цветение','better3dswords':'PvP'}[slug]
        for path in sorted(paths):
            name=Path(path).stem
            if slug=='3d-claissic-tools' and (not name.startswith('emerald_') or not name.endswith('_hand') or name.endswith('_in_hand')):continue
            base,kind=name.split('_')[:2]
            if base not in material or kind not in tool:continue
            key=f"mc{list(LOCK).index(slug)}_{base}_{kind}"
            title=tool[kind]+' · '+material[base]
            if slug=='bloomings-3d-swords':title='Клинок · '+material[base]
            if slug=='better3dswords':title='PvP · '+material[base]
            category={'spear':'Копья','sword':'Мечи','pickaxe':'Кирки','axe':'Топоры'}.get(kind,'Инструменты')
            add(slug,key,title,category,path)
    elif slug=='pinklions-3d-resource-blocks':
        for path in sorted(paths):
            name=Path(path).stem
            add(slug,"mc_"+name,blocks[name],"Блоки",path,angles=[-30,22,0])
    elif slug=='evols-3d-totems-angels-or-demons':
        for tag,title in [('angel','Тотем ангела'),('devil','Тотем демона')]:
            add(slug,'mc_'+tag,title,'Тотемы',next(s for s in paths if s.endswith('/'+tag+'_totem.json')),angles=[-12,7,0])
    elif slug in ['custom-totem-3d','custom-totem-plushie','3d-totem-doll']:
        key,title={'custom-totem-3d':('mini','Мой мини-тотем'),'custom-totem-plushie':('plush','Плюшевый тотем'),'3d-totem-doll':('doll','Тотем-кукла')}[slug]
        add(slug,'mc_'+key,title,'Тотемы',next(p for p in paths if p.endswith('/skin.json')) if key=='mini' else paths[0],True,[12,6,0])
    elif slug in ['windswept-mace','purple-mace-3d']:
        tag,title=('wind','Вихревая булава') if slug=='windswept-mace' else ('violet','Булава туманности')
        add(slug,'mc_'+tag,title,'Булавы',paths[0])
    elif slug in ['cute-axolotl-totem','duck-totem']:
        tag,title=('duck','Тотем утки') if slug=='duck-totem' else ('axolotl','Тотем аксолотля')
        add(slug,'mc_'+tag,title,'Тотемы','assets/minecraft/textures/item/totem_of_undying.png')
    assert before<len(catalog),slug
    print(slug,len(catalog)-before)
for a in range(0,len(payload),size):
    (ROOT/f'ui/java-assets-{a//size}.bin').write_bytes(payload[a:a+size])
for key,entry in catalog.items():
    for box in entry.get('elements',[]):
        for k in list(box.keys()):
            if k not in ('rotation','from','to','faces','name'):box.pop(k)
doc='# Модели Minecraft Java из ресурс-паков сообщества\n\nРендерер Forge читает исходные элементы, грани и UV из JSON. Удалены поля, нужные только игровому клиенту. Текстуры без изменений упакованы по SHA-256. У трёх моделей кукол текстура берётся из личного скина пользователя. Торговая марка Minecraft принадлежит Mojang. Эта коллекция не является официальным продуктом Mojang или Microsoft.\n\n'
mit=[]
for slug,m in LOCK.items():
    doc+="## "+m['title']+"\n\n"
    doc+=f"[{m['author']} · Modrinth]({m['page']}) · [версия {m['version']}]({m['page']}/version/{m['version']}) · "+m['license']+"\n\n"
    doc+=', '.join(a['name'] for a in catalog.values() if a['author']==slug)+"\n\n"
    if m['license']=='MIT':mit.append('Copyright (c) '+m['copyright']+' '+m['author']+' · '+m['title'])
doc+='## Условия\n\n[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) и [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Указывай автора и ссылку для материалов под CC BY и CC BY-SA. Для производных работ CC BY-SA сохраняй лицензию. При включении материалов MIT сохрани следующие уведомления.\n\n'
doc+='\n\n'.join(mit)+'\n\n'+(ROOT/'ui/three-LICENSE.txt').read_text().split('authors\n',1)[1]
(ROOT/'ui/java-credits.txt').write_text(doc,encoding='utf-8')
def js(x):return json.dumps(x,separators=(',',':'),ensure_ascii=False)
meta={k:{i:v for i,v in m.items() if i not in ('url','sha512')} for k,m in LOCK.items()}
(ROOT/'ui/java-art.js').write_text('const javaArtists='+js(meta)+', javaTextures='+js(files)+', javaObjects='+js(catalog)+';\n',encoding='utf-8')
print(len(catalog),len(payload),collections.Counter(x['group'] for x in catalog.values()))

