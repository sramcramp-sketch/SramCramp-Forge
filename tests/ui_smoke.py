from playwright.sync_api import sync_playwright
from pathlib import Path
import tempfile,os,subprocess,json,datetime
today=str(datetime.date.today())
repo=Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as d,sync_playwright() as pw:
 dev=Path(d)/'dev'
 subprocess.run(['go','build','-o',str(dev),'.'],cwd=repo,check=True)
 os.chdir(d)
 subprocess.run(['ffmpeg','-loglevel','error','-f','lavfi','-i','color=c=0x304050:s=720x1280:r=30:d=3','-c:v','libvpx','-speed','8','-threads','4','clip.webm'],check=True)
 folder=Path(d)/'SramCramp'/'Forge'
 folder.mkdir(parents=True)
 fake={'Apps':{'steam:123':dict(Name='Тест • Длинное название игры',Icon='',Steam='123'),'app:editor':dict(Name='Editor',Icon='',Steam='')},'Days':{today:{'steam:123':6280500,'app:editor':1800234}},'Badges':{'steam:123:WIN':dict(Game='steam:123',Code='WIN',Name='Вершина',Day=today,At=int(datetime.datetime.now().timestamp()))}}
 (folder/'activity.json').write_text(json.dumps(fake))
 backend=subprocess.Popen(['./dev'],stdout=subprocess.PIPE,env={**os.environ,'XDG_CONFIG_HOME':d})
 url=backend.stdout.readline().decode().strip()
 br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox','--disable-gpu','--disable-webgl','--autoplay-policy=no-user-gesture-required'])
 page=br.new_page(viewport={'width':1366,'height':768},accept_downloads=True)
 page.set_default_timeout(6000)
 errs=[]
 page.on('pageerror',lambda e: (print('error',e.stack),errs.append(e.stack)))
 page.on('console',lambda msg:print('console',msg.text[:180]) if msg.type=='error' else None)
 def until(expr):
  for j in range(90):
   if page.evaluate(expr):return
   page.wait_for_timeout(100)
  raise AssertionError(expr)
 def button(a):return page.locator('button[data-a="'+a+'"]').first
 def click(a):button(a).click()
 def go(s):
  btn=page.locator('nav [data-a="nav:'+s+'"]')
  if not btn.is_visible():btn.locator("..").locator("summary").click()
  btn.click()
 def snap(s):
  page.wait_for_timeout(350)
  page.screenshot(path=s+'.png')
 def save(a,name):
  with page.expect_download(timeout=15000) as f:click(a)
  f.value.save_as(name)
  print('download',name,Path(name).stat().st_size)
 try:
  page.goto(url);until('!!window.document.querySelector("nav")&&pc.history.Apps["steam:123"]!==undefined')
  go('activity');snap('pc')
  assert 'Вершина' in page.inner_text('main')
  for i in [1,2,3,4,5,0]:click('pcRange:'+str(i))
  click('pcMode:on');click('pcMode:pause');click('pcMode:off')
  click('pcSteam');page.fill('#steamId','123');click('pcConnect');page.wait_for_selector('#steamMessage:text("Проверь")');click('close')
  click('day:'+today);page.fill('#dayNote','Тест заметки <#>');click('noteDay:'+today)
  go('stats');click('day:'+today);assert page.input_value('#dayNote')=='Тест заметки <#>';click('close')
  go('gifs');snap('gifs');click('fxFav:0');click('fxMode:Избранное');assert page.locator('.fxCard').count()==1
  save('fxExport:0','export.gif');click('fxAdd:0')
  go('sounds');snap('sounds');click('fxMode:Оригиналы');assert page.locator('.fxCard').count()==32
  click('fxMode:Подборка');click('fxOrigin:24');save('fxRaw:24_0','stem.flac');assert Path('stem.flac').read_bytes()[:4]==b'fLaC'
  click('close');click('fxPlay:24');save('fxExport:24','export.wav');click('fxAdd:24')
  page.set_input_files('#videoFile','clip.webm')
  until('document.querySelector("#film")?.readyState>=2')
  page.locator('summary').filter(has_text='вертикальный').click()
  page.fill('#outSec','2.50')
  save('short','output.webm')
  page.wait_for_timeout(200)
  assert page.evaluate('validDB(db)')
  page.reload();page.wait_for_selector('nav');go('cut');assert page.locator('.fxLine').count()==2
  print('reopen ok')
  go('gifs');page.set_input_files('#fxFile','export.gif');page.wait_for_selector('[data-a^="fxMine"]')
  page.locator('[data-a^="fxMine"]').first.click()
  page.set_input_files('#videoFile','clip.webm');until('document.querySelector("#film")?.readyState>=2')
  click('fxDemo');page.wait_for_selector('#fxCheck:visible');snap('preview')
  until('!cutting');print('import completed')
  page.reload();page.wait_for_selector('nav');go('gifs')
  page.wait_for_selector('[data-a^="fxMine"]')
  print("reloaded GIF width",page.locator('img.fxArt').first.evaluate('c=>c.naturalWidth'))
  go('cut')
  page.set_input_files('#videoFile','clip.webm');until('document.querySelector("#film")?.readyState>=2')
  click('fxDemo');page.wait_for_selector('#fxCheck:visible');page.locator('#fxHalt').click();until('!cutting')
  assert page.evaluate('validDB(db)')
  print("saved user GIF restored")
  go("settings")
  with page.expect_download() as dl:page.locator('[href="archive"]').click()
  dl.value.save_as('backup.zip')
  import zipfile
  with zipfile.ZipFile('backup.zip') as archive:
   assert 'activity.json' not in archive.namelist()
   assert any(k.startswith("imports/") for k in archive.namelist())
   assert not archive.testzip()
  for size in [1024,760,1920]:
   page.set_viewport_size(dict(width=size,height=800))
   for name in ['activity','gifs','sounds','stats']:
    page.evaluate('k=>nav(k)',name)
    width=page.evaluate('document.documentElement.scrollWidth')
    assert width<=size,(size,name,width)
  print('all errors',errs)
  assert not errs
 finally:
  print('last',page.locator('#toast').inner_text())
  snap('last')
  br.close();backend.terminate();backend.wait()
