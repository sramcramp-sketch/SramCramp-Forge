"""Exercise actor speech in an isolated profile using Chromium test microphone."""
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
        args=['--no-sandbox','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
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

        p.set_default_timeout(30000)
        click("nav:actor")
        until('ForgeObjects.has("skin")')
        assert js('validMotion(mo)&&!mo.actor.face&&castRecipes.every((_,j)=>{const copy=structuredClone(mo);castRecipe(j);let ok=validMotion(mo);mo=copy;return ok})')
        click('take')
        until('!!rec')
        p.wait_for_timeout(1230)
        click('take')
        until('!rec&&!busyAudio&&mo.actor.voice.startsWith("mic_")')
        print('Mic',js('[mo.duration,mo.actor.levels.length,current().takes.length]'))
        click('cast_face')
        click('cast_presets')
        click('cast_recipe:4')
        until('ForgeObjects.has("forge_anvil")')
        assert js('mo.actor.face&&validDB(db)&&mo.actor.marks.length===2')
        js('pausePose(mo.duration*.37)')
        click('cast_mark')
        click('cast_panel:1')
        click('cast_gesture:1')
        assert js('mo.actor.marks[1].manual===100')
        click('cast_undo')
        assert js('mo.actor.marks[1].manual===0')
        click('cast_redo')
        click('cast_panel:2')
        click('cast_cam:90')
        p.locator('[data-mo="size"]').fill('79')
        assert js('mo.size===79')
        click('cast_panel:5')
        p.locator('[data-mo="gain"]').fill('90')
        assert js('mo.gain===90&&validMotion(mo)')
        click('cast_panel:3')
        click('cast_set:0')
        wav=Path(d)/'noise.wav'
        subprocess.run(['ffmpeg','-loglevel','error','-f','lavfi','-i','anoisesrc=d=0.5:r=48000:amplitude=0.25','-af','adelay=300,apad=pad_dur=0.4',wav],check=True)
        p.set_input_files('#castFile',wav)
        until('mo.actor.label==="noise.wav"')
        assert js('mo.actor.levels[3]===0&&mo.actor.levels[18]>70&&validMotion(mo)')
        print('Amplitude',js('[mo.duration,mo.actor.levels.length]'))
        click('mo_again')
        until('!!auditionNodes.length')
        until('!moPlaying')
        click('mo_save')
        p.fill('#moName','Речь героя')
        click('mo_commit')
        until('!dirty')
        p.wait_for_timeout(500)
        p.reload()
        p.wait_for_selector('nav')
        click('nav:actor')
        until('ForgeObjects.has("skin")')
        assert js('mo.actor.label==="noise.wav"&&validDB(db)&&mo.actor.marks.length===3')
        click('mo_export')
        p.select_option('#moRes','640')
        p.select_option('#moRate','20')
        with p.expect_download(timeout=90000) as event:
            click('mo_out:MOV')
        mov=Path(d)/'voice.mov'
        event.value.save_as(mov)
        streams=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-of','json',mov]))['streams']
        print('Movie',[(s['codec_name'],s['duration']) for s in streams])
        assert streams[0]['pix_fmt']=='argb' and streams[1]['codec_name']=='pcm_s16le'
        assert streams[0]['duration']==streams[1]['duration']
        pcm=subprocess.check_output(['ffmpeg','-v','error','-i',mov,'-ac','1','-f','s16le','-'])
        assert not any(pcm[:22000]) and len(set(pcm[39000:49000]))>90 and not any(pcm[-18000:])
        click('mo_apply')
        until('!!ed?.ready')
        assert js('edLayer().design.actor.marks.length===3&&ed.list.some(f=>f.hits?.length)')
        click('ed_design')
        assert js('page==="actor"&&!!moEditing')
        click('cast_panel:3')
        click('cast_set:4')
        click('mo_apply')
        until('!!ed?.ready')
        assert js('edLayers().length===1&&edLayer().design.actor.set===4')
        click('desk_map')
        click('desk_go:voice')
        p.locator('[data-a^="cast_take:"]').first.click()
        until('page==="actor"&&mo.actor.voice.startsWith("mic_")')
        for w in [1440,1024,768,390]:
            p.set_viewport_size(dict(width=w,height=820))
            p.wait_for_timeout(200)
            print('Width',w,js("document.documentElement.scrollWidth"))
            assert js("document.documentElement.scrollWidth")<=w+2
        assert not errors,errors
        print("Actor OK")
    finally:
        browser.close()
        proc.terminate()
        proc.wait()
