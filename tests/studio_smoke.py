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
 br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'])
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

  go('calendar');click('planFull');page.fill('#planNote','Идея выпуска');page.fill('#planEntry','Озвучить интро');click('planAdd');click('planCheck:0');click('planMode:year')
  assert page.locator('.yearMonth').count()==12
  click('planFull');go('profile');assert page.locator('.award').count()==100
  click('planTier:Мифическая');assert page.locator('.award').count()==12
  go('rewards');assert page.locator('.prList .prLine').count()==100
  assert page.evaluate('''yearTrack("2024-01-01","2024-12-31",365,52)<365 && yearTrack("2024-01-01","2025-01-01",180,12)===365 && yearTrack("2024-01-01","2025-01-01",179,12)<365''')
  go('motion');until("ForgeObjects.has(mo.obj)");assert page.evaluate("Object.keys(models3D).length")==132
  click('mo_group:Боссы');click('mo_pick:dragon');until("ForgeObjects.has('dragon')")
  click('mo_export');save('mo_out:PNG','dragon.png')
  go('pictures');assert page.locator('.stillTile').count()==58
  click('pic_mode:Фоны');click('pic_sky:5');until("artPixels.has('sky5')")
  click('pic_browse');click('pic_edit:icon_knight');click('mo_apply');until("ed?.ready")
  go("pictures");page.set_input_files('#picFile',str(repo/'ui/art.png'));page.wait_for_selector('[data-a^="pic_edit:photo_"]')
  page.locator('[data-a^="pic_edit:photo_"]').first.click();click('mo_apply');until('ed?.ready')
  assert page.evaluate('validDB(db)')
  page.wait_for_timeout(500);page.reload();page.wait_for_selector('nav');go('room');until("ed?.ready")
  assert page.evaluate("ed.list[0].design.sky===5 && ed.list[1].design.photo.startsWith('photo_')")
  page.set_input_files('#videoFile','clip.webm');until('!!ed?.ready&&!!ed.v')
  click('ed_zoom');until('ed?.ready')
  assert page.evaluate('zoomState(edLayers(),.8).scale>1.5 && zoomState(edLayers(),2).scale===1')
  go('gifs');click('fxAdd:41');until('ed?.ready')
  go('sounds');click('fxAdd:53');until('ed?.ready')
  click('ed_music');click('fxAdd:44');until('ed?.ready')
  assert page.evaluate('ed.list.filter(f=>f.buffer).length===2')
  click('ed_export');page.select_option('#edFormat',label='WebM')
  page.evaluate('pc.desktop=true');click('ed_render');until('!cutting')
  name=next((folder/'Exports').glob('*.webm'))
  codecs=subprocess.check_output(['ffprobe','-v','error','-show_entries','stream=codec_name','-of','csv=p=0',name]).decode()
  assert 'vp8' in codecs and 'opus' in codecs
  print('Studio export OK',name.stat().st_size)
  assert not errs,errs
 finally:
  br.close();backend.terminate();backend.wait()
