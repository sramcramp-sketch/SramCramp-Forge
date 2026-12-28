"""Exercise camera recording, keyed imports and transitions using a temporary profile."""
from pathlib import Path
import tempfile
import subprocess
import os
import json
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as d, sync_playwright() as pw:
    dev = Path(d) / 'dev'
    subprocess.run(['go', 'build', '-o', dev, '.'], cwd=root, check=True)
    proc = subprocess.Popen([dev], stdout=subprocess.PIPE,
                            env={**os.environ, 'XDG_CONFIG_HOME': d})
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),
        args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    try:
        p = browser.new_page(viewport={'width':1366,'height':768},accept_downloads=True)
        errors=[]
        p.on('pageerror',lambda e: (print(e.stack),errors.append(e.stack)))
        p.goto(proc.stdout.readline().decode().strip())
        p.wait_for_selector('nav')
        js=p.evaluate
        def until(expr):
            for _ in range(120):
                if js(expr):
                    return
                p.wait_for_timeout(120)
            raise AssertionError((expr,p.inner_text('#toast')))

        def click(action):
            p.locator(f'button[data-a="{action}"]:visible').first.click()

        import base64
        p.set_default_timeout(12000)
        click('nav:motion')
        click('mo_tab:6')
        click('dyn_run')
        until('ForgeObjects.has("skin")')
        click('dyn_record')
        box=p.locator('#moCanvas').bounding_box()
        def point(x,y):
            return box['x']+box['width']*x,box['y']+box['height']*y
        p.mouse.move(*point(.2,.52))
        p.mouse.down()
        for i in range(10):
            p.mouse.move(*point(.25+i/18,.51-i/45))
            p.wait_for_timeout(40)
        p.mouse.up()
        until('!rotationTake&&mo.rig.take.length>2')
        print('Recorded',js('mo.rig.take.length'),js('mo.rig.take.at(-1)'))
        assert js('mo.rig.take.at(-1)[1]>50&&mo.pose===7&&validDB(db)&&validMotion(mo)')
        click('dyn_clear')
        assert js('!mo.rig.take.length')
        click('dyn_undo')
        assert js('mo.rig.take.length>2')
        assert js('''()=>{
          const c=document.createElement('canvas'),g=c.getContext('2d');
          c.width=240;c.height=135;
          const render=(m,t)=>{g.clearRect(0,0,240,135);drawMotion(g,240,135,m,t,m.duration);return c.toDataURL()};
          const m={...mo,title:"",rig:newRig()};
          return [7,13,14,15,16,17,18,19].every(pose=>render({...m,pose},.05)!==render({...m,pose},.23));
        }''')
        for color in ['white','blue']:
            data=js('''color=>{
              const c=document.createElement("canvas"),g=c.getContext("2d");
              c.width=c.height=72;
              g.fillStyle=color;g.fillRect(0,0,72,72);
              g.fillStyle="orange";g.fillRect(25,6,22,60);
              g.fillStyle=color;g.fillRect(30,26,12,20);
              return c.toDataURL().split(",")[1];
            }''',color)
            p.set_input_files('#moFile',dict(name=color+'.png',mimeType='image/png',buffer=base64.b64decode(data)))
            p.wait_for_selector('#keyApply')
            assert js("""()=>{const g=$('#keyAfter').getContext('2d');return !g.getImageData(1,1,1,1).data[3]&&g.getImageData(36,36,1,1).data[3]===255}""")
            p.click('#keyApply')
            until('!!db.customArt?.[mo.obj]&&!$("#pop").open')
            print('Imported',color)
        item=js('mo.obj')
        click('mo_tab:6')
        click('dyn_top')
        assert js('mo.freeze===0&&mo.rig.turns>0&&mo.oy<30&&validDB(db)')
        click('dyn_pull')
        assert js('mo.hand')==item
        p.set_input_files('#moHandFile',dict(name='held.png',mimeType='image/png',buffer=base64.b64decode(data)))
        p.click('#keyApply')
        until('db.customArt?.[mo.hand]?.name==="held"&&!$("#pop").open')
        assert js('mo.obj==="skin"&&mo.pose===13')
        p.select_option('[data-mo="hand"]',item)
        p.select_option('[data-cx="rig.route"]','pullL')
        p.select_option('[data-cx="rig.style"]','reveal')
        assert js('mo.rig.route==="pullL"&&validMotion(mo)&&validDB(db)')
        until('!dirty')
        p.wait_for_timeout(500)
        p.reload()
        p.wait_for_selector('nav')
        click('nav:motion')
        assert js('mo.rig.route==="pullL" && mo.hand')==item
        click('mo_export')
        p.select_option('#moRes','640')
        p.select_option('#moRate','20')
        with p.expect_download(timeout=90000) as event:
            click('mo_out:MOV')
        mov=Path(d)/'runner.mov'
        event.value.save_as(mov)
        meta=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-of','json',mov]))['streams'][0]
        print('Clip',meta['codec_name'],meta['pix_fmt'],meta['duration'],meta['nb_frames'])
        assert meta['codec_name']=='qtrle' and meta['pix_fmt']=='argb'
        alpha=subprocess.check_output(['ffmpeg','-v','error','-i',mov,'-vf','alphaextract','-f','rawvideo','-pix_fmt','gray','-'])
        area=640*360
        assert max(alpha[:area])==0 and min(alpha[-area:])>=250
        assert 60<sum(alpha[24*area:25*area])/area<185
        click('mo_apply')
        until('!!ed?.ready')
        video=Path(d)/'test.webm'
        subprocess.run(['ffmpeg','-loglevel','error','-f','lavfi','-i','testsrc2=s=640x360:r=30:d=4','-c:v','libvpx','-speed','8','-threads','4',video],check=True)
        p.set_input_files('#videoFile',video)
        until('!!ed?.v&&ed.ready&&ed.v.readyState>=2')
        click('ed_zoom')
        click('ed_zoomPreset:3')
        until('!!ed?.ready')
        assert js('edLayer().ripple===72&&validDB(db)')
        assert js('''()=>{
            const c=document.createElement('canvas'),g=c.getContext('2d');
            c.width=320;c.height=180;
            g.drawImage(ed.v,0,0,320,180);
            const before=c.toDataURL();
            paintRipple(g,320,180,edLayers(),edLayer().at+.4);
            return before!==c.toDataURL();
        }''')
        click('ed_deselect')
        click('dyn_capture')
        until('page==="motion"&&!!mo.rig.back&&artPixels.has(mo.rig.back)')
        assert js('validDB(db)&&mo.pose===13&&!!db.stills[mo.rig.back]')
        print('Wave and frame capture OK')
        assert not errors,errors
    finally:
        browser.close()
        proc.terminate()
        proc.wait()
