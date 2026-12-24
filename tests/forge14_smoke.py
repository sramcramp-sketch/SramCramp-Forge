from playwright.sync_api import sync_playwright
from pathlib import Path
import tempfile,os,subprocess,json,datetime
today=str(datetime.date.today())
repo=Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as d,sync_playwright() as pw:
 dev=Path(d)/'dev'
 subprocess.run(['go','build','-o',str(dev),'.'],cwd=repo,check=True)
 os.chdir(d)
 subprocess.run(['ffmpeg','-loglevel','error','-f','lavfi','-i','color=c=0x304050:s=640x360:r=30:d=3','-c:v','libvpx','-speed','8','-threads','4','clip.webm'],check=True)
 folder=Path(d)/'SramCramp'/'Forge'
 folder.mkdir(parents=True)
 fake={'Apps':{'steam:123':dict(Name='Тест • Длинное название игры',Icon='',Steam='123'),'app:editor':dict(Name='Editor',Icon='',Steam='')},'Days':{today:{'steam:123':6280500,'app:editor':1800234}},'Badges':{'steam:123:WIN':dict(Game='steam:123',Code='WIN',Name='Вершина',Day=today,At=int(datetime.datetime.now().timestamp()))}}
 fake['Apps']['site:YouTube']=dict(Name='YouTube',Steam='',Icon='')
 fake['Days'][today]['site:YouTube']=1800000
 fake['Badges']['steam:123:WIN'].update(Percent=2.3,Description='Победить в финале',Icon='a'*40+'.png')
 (folder/'steam-icons').mkdir()
 (folder/'steam-icons'/('123-'+'a'*40+'.png')).write_bytes((repo/'ui/art.png').read_bytes())
 (folder/'activity.json').write_text(json.dumps(fake))
 backend=subprocess.Popen(['./dev'],stdout=subprocess.PIPE,env={**os.environ,'XDG_CONFIG_HOME':d})
 url=backend.stdout.readline().decode().strip()
 br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'])
 page=br.new_page(viewport={'width':1366,'height':768},accept_downloads=True)
 page.set_default_timeout(20000)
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
 try:
  page.goto(url);page.wait_for_selector('nav')
  until('!!pc.history.Apps["site:YouTube"]')
  go('activity');click('desk_pin')
  assert page.locator('.focusParts button').count()==4
  assert '2,3%' in page.inner_text('.rarity') and 'Победить в финале' in page.inner_text('.steamAward')
  until('document.querySelector(".badgeArt img")?.naturalWidth>0')
  click('pcFilter:sites');click('pcInfo:period_site%3AYouTube')
  page.select_option('#activityGroup','work')
  assert page.evaluate('focusType({id:"site:YouTube"})==="work"')
  click('pcSites:1');until("pc.prefs.Sites");click("pcSites:0")
  go('calendar')
  # A 1.3-style database with a past schedule, 30 worked days and three missed days.
  page.evaluate("""()=>{
    const monday=plus(weekOf(day())[0],-7);
    db.start=plus(monday,-30);db.days=[0,1,2,3,4,5,6];db.daily={};
    for(let d=db.start;d<day();d=plus(d,1))if(d<monday||d>plus(monday,2))ledger(d).edits=1;
    save(true);
  }""")
  until('!dirty');page.reload();page.wait_for_selector('nav')
  assert page.evaluate('cadence().miss===3 && !closeDays() && validDB(db)')
  go('calendar')
  for i,key in enumerate(['other','other','shield']):
   page.evaluate('i=>planAction("planPick",plus(db.start,30+i))',i)
   click('planReason')
   if i==2:assert page.locator('#rhReason option[value=other]').evaluate("option=>option.disabled")
   page.select_option('#rhReason',key)
   page.fill('#rhNote','Тест причины <...>')
   click('planExplain')
  assert page.evaluate('cadence().chain>=30 && !cadence().shield && cadence().protectedCount===3')
  page.evaluate('planAction("planMark","done")')
  assert page.evaluate('missedOn(planDay)&&!workedOn(planDay)')
  print("Protection and weekly limit OK")
  assert page.evaluate("""()=>{
    const d=plus(day(),-1);
    ledger(d).miss={kind:'self',note:''};
    if(cadence().chain!==0)return false;
    ledger(d).miss.kind='force';
    if(cadence().chain<30)return false;
    db.start=plus(day(),-90);closeDays();planDay=day();render();
    return true;
  }""")
  click('planHoliday');click('planHolidayOK')
  assert page.evaluate('dates(7,plus(day(),6)).every(inHoliday)&&!inHoliday(plus(day(),7))&&nextHoliday()>plus(day(),55)')
  page.evaluate("""()=>{
    const start=plus(weekOf(day())[0],14);
    for(let i=0;i<3;i++){planDay=plus(start,i);planAction("planMark","rest")}
  }""")
  assert page.evaluate('weeklyCounts(planDay).rest===2&&onPlan(planDay)')
  go('motion')
  for name in ['aegis','glide','harvest','piston']:
   click('mo_pick:'+name)
   until('ForgeObjects.has(mo.obj)')
   assert page.evaluate("""()=>{
     pausePose(.5);
     const shot=(t,yaw)=>ForgeObjects.render(mo.obj,t,yaw,.24,0,0,160).toDataURL();
     const poses=[-1.3,0,.7].map(a=>shot(.93,a));
     return poses.every(v=>v.length>600)&&new Set(poses).size===3&&shot(.23,0)!==poses[1];
   }""")
  print("All 4 rigs animated and visible")
  click('cx_presets');click('cx_use:0')
  click('mo_tab:2')
  page.fill('[data-cx=duration]','1.6');page.fill('[data-cx=hold]','1')
  click('mo_tab:5');click('cx_dust:2');click('cx_draw')
  b=page.locator('#moCanvas').bounding_box()
  page.mouse.move(b['x']+20,b['y']+100);page.mouse.down()
  page.mouse.move(b['x']+230,b['y']+180,steps=6);page.mouse.up()
  until('!drawing && mo.dust.path.length>3')
  click('mo_tab:4')
  subprocess.run(['ffmpeg','-loglevel','error','-f','lavfi','-i','testsrc=size=64x64:duration=1:rate=5','test.gif'],check=True)
  page.set_input_files('[data-upload="track.nodes.0.media"]','test.gif')
  until('!!customMedia.get(mo.track.nodes[0].media)?.loop')
  page.set_input_files('[data-upload="track.nodes.0.sound"]',str(repo/'ui/sfx/01.flac'))
  until('mo.track.nodes[0].sound.length===36')
  page.set_input_files('[data-upload="track.nodes.1.media"]',str(repo/'ui/art.png'))
  until('artPixels.has(mo.track.nodes[1].media)')
  assert page.evaluate("""()=>{
   pausePose(1.7);
   const cv=document.createElement('canvas');cv.width=640;cv.height=360;
   const g=cv.getContext('2d');
   function frame(t){g.clearRect(0,0,640,360);drawMotion(g,640,360,mo,t,sceneLength(mo));return cv.toDataURL()}
   return sceneLength(mo)===2.95&&frame(.4)!==frame(.9)&&frame(1.7)===frame(2.4)&&validMotion(mo);
  }""")
  click('mo_save');page.fill('#moName','Задачи и медиа');click('mo_commit')
  click('mo_apply');until('!!ed?.ready')
  assert page.evaluate('validDB(db)&&ed.list[0].hits[0].buffer.duration>0&&ed.list[0].duration===2.95')
  until('!dirty');page.reload();page.wait_for_selector("nav");go('room');until("ed?.ready")
  assert page.evaluate('cadence().miss>=3&&inHoliday(day())&&ed.list[0].design.dust.path.length>3&&db.motionLibrary[0].track.nodes.length===3')
  page.set_input_files('#videoFile','clip.webm');until('!!ed?.v&&ed.ready')
  for mode in [1,2,0]:
   page.evaluate('edSeek(0)')
   click('ed_color');click('ed_grade:'+str(mode));until('ed?.ready')
   assert page.evaluate('edLayer().type==="grade"&&validDB(db)')
  assert page.evaluate('''()=>{
    const c=document.createElement("canvas"),g=c.getContext("2d");
    const rgb=mode=>{
      g.fillStyle="#a53f4f";g.fillRect(0,0,10,10);
      renderGrades(g,[{type:"grade",at:.2,mode,amount:100,duration:.5,soft:0}],.2);
      return g.getImageData(0,0,1,1).data
    };
    const [a,b,c1]=rgb(0);
    return a===b&&b===c1&&rgb(1)[1]>200&&rgb(2)[0]===255;
  }''')
  click('ed_export');page.select_option('#edFormat',label='WebM')
  page.evaluate('pc.desktop=true');click('ed_render');until('!cutting')
  name=next((folder/'Exports').glob('*.webm'))
  duration=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','packet=pts_time','-select_streams','a','-of','csv=p=0',name]).strip().splitlines()[-1])
  print("Audio duration",duration)
  assert 2.4<duration<4.2
  frames=subprocess.check_output(['ffmpeg','-v','error','-i',name,'-vf','scale=64:36','-fps_mode','passthrough','-pix_fmt','rgb24','-f','rawvideo','-'])
  pcm=subprocess.check_output(['ffmpeg','-v','error','-i',name,'-vn','-f','s16le','-'])
  assert len(frames)>64*36*3*2 and len(set(pcm))>100
  print("Restored goal, GIF, image, particles, held frame and audio export OK",len(frames)//(64*36*3))
  until("!dirty");page.reload();page.wait_for_selector("nav")
  assert page.evaluate('edLayers().filter(a=>a.type==="grade").length===3&&db.shortcuts.includes("activity")&&db.activityGroups["site:YouTube"]==="work"')
  assert not errs,errs
 finally:
  br.close();backend.terminate();backend.wait()
