"""Goal studio end-to-end including an alpha MOV decoded by FFmpeg."""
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

        def change(key,value):
            p.select_option(f'[data-gl="{key}"]',value)

        def reload():
            until('!dirty')
            p.wait_for_timeout(400)
            p.reload()
            p.wait_for_selector('nav')

        click('nav:goals')
        until('ForgeObjects.has("glide")')
        assert js('validMotion(mo)&&validDB(db)&&goalCount(mo.track,1)===9')
        assert js('glRecipes.every((_,i)=>validMotion(glRecipe(i)))')
        assert js('validMotion(goalDesign())&&isGoalData(defaultTrack())')
        click('gl_pane:1')
        click('gl_path:4')
        click('gl_draw')
        box=p.locator('#moCanvas').bounding_box()
        def point(x,y):
            return box['x']+box['width']*x,box['y']+box['height']*y
        p.mouse.move(*point(.1,.36))
        p.mouse.down()
        for x,y in [(.28,.65),(.44,.45),(.62,.67),(.85,.51)]:
            p.mouse.move(*point(x,y),steps=7)
        p.mouse.up()
        until('mo.track.route.length>12&&!glGuides')
        assert js('mo.track.smooth&&validDB(db)')
        click('gl_undo')
        assert js('mo.track.route.length===4')
        click('gl_redo')
        assert js('mo.track.route.length>12')
        mark=p.locator('[data-cue="1"]').bounding_box()
        p.mouse.move(mark['x']+10,mark['y']+10)
        p.mouse.down()
        p.mouse.move(mark['x']+58,mark['y']+10,steps=4)
        p.mouse.up()
        until('glPane===0&&glNode===1')
        assert js('mo.track.nodes[1].at>43&&mo.track.nodes[1].pos===47')
        change('track.nodes.1.behavior','card')
        change('track.nodes.1.flow','step')
        p.fill('[data-gl="track.nodes.1.text"]','Победить босса')
        p.set_input_files('[data-upload="track.nodes.1.media"]',str(root/'ui/nocturne.webp'))
        until('mo.track.nodes[1].media.startsWith("photo_")')
        click('gl_pane:2')
        change('track.digits.mode','keys')
        click('gl_newDigit')
        p.fill('[data-gl="track.more.0.label"]','Дни')
        click('gl_newDigit')
        click('gl_newDigit')
        assert js('validDB(db)&&mo.track.more.length===3&&mo.track.more[0].label==="Дни"')
        assert js('''()=>{
            const b=mo.track,q=goalTime(b.nodes[1])/100;
            return goalCount(b,q-.01)===1&&goalCount(b,q+.001)===5&&goalCount(b,1)===9
        }''')
        click('gl_plan')
        click('gl_done:0')
        click('gl_commitPlan')
        click('mo_save')
        p.fill('#moName','Три этапа')
        click('mo_commit')
        click('nav:motion')
        assert js('!mo.track')
        reload()
        click('nav:goals')
        assert js('mo.track.nodes[0].done && mo.track.nodes[1].text==="Победить босса"&&mo.track.more.length===3')
        click('gl_node:1')
        click('mo_export')
        p.select_option('#moRes','640')
        p.select_option('#moRate','20')
        p.select_option('#glPiece','one')
        with p.expect_download(timeout=90000) as event:
            click('mo_out:MOV')
        mov=Path(d)/'goals.mov'
        event.value.save_as(mov)
        meta=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-of','json',mov]))['streams'][0]
        print('Clip',meta['codec_name'],meta['pix_fmt'],meta['duration'],meta['nb_frames'])
        assert meta['codec_name']=='qtrle' and meta['pix_fmt']=='argb' and int(meta['nb_frames'])==31
        alpha=subprocess.check_output(['ffmpeg','-v','error','-i',mov,'-vf','alphaextract','-f','rawvideo','-pix_fmt','gray','-'])
        assert min(alpha)==0 and max(alpha)==255
        click('mo_apply')
        until('!!ed?.ready')
        click('ed_design')
        assert js('page==="goals"&&!!moEditing')
        click('gl_node:0')
        p.fill('[data-gl="track.nodes.0.text"]','Итог')
        click('mo_apply')
        until('!!ed?.ready')
        assert js('edLayers().length===1&&edLayers()[0].design.track.nodes[0].text==="Итог"')
        click('ed_goal')
        click('gl_gallery')
        click('gl_use:9')
        assert js('mo.track.more.length===2&&validDB(db)')
        for w in [1440,1100,768,390]:
            p.set_viewport_size(dict(width=w,height=820))
            p.wait_for_timeout(250)
            extent=js('document.documentElement.scrollWidth')
            print('layout',w,extent)
            assert extent<=w+2
        assert not errors,errors
        print('Goal studio OK')
    finally:
        browser.close()
        proc.terminate()
        proc.wait()
