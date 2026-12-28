"""Exercise both themes and the existing session engine in a separate profile."""
from pathlib import Path
import tempfile
import os
import subprocess
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as d, sync_playwright() as pw:
    dev = Path(d) / 'dev'
    subprocess.run(['go', 'build', '-o', dev, '.'], cwd=root, check=True)
    proc = subprocess.Popen([dev], stdout=subprocess.PIPE,
                            env={**os.environ, 'XDG_CONFIG_HOME': d})
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),
                                 args=['--no-sandbox','--disable-webgl','--disable-gpu'])
    try:
        page = browser.new_page(viewport={'width':1366,'height':768})
        errors = []
        page.on('pageerror', lambda e: errors.append(e.stack))
        page.goto(proc.stdout.readline().decode().strip())
        page.wait_for_selector('nav')
        js = page.evaluate

        def click(action):
            page.locator(f'button[data-a="{action}"]:visible').first.click()

        def restored():
            for _ in range(100):
                if js('!dirty'):
                    break
                page.wait_for_timeout(100)
            assert js('!dirty')
            page.wait_for_timeout(350)
            page.reload()
            page.wait_for_selector('nav')

        assert js('document.body.classList.contains("nocturne")')
        assert js('document.querySelector(".brand b").offsetHeight < 38')
        js("nav('settings')")
        page.fill('#defTime','43')
        click('look:classic')
        assert page.input_value('#defTime') == '43'
        restored()
        assert js('db.theme==="classic"&&!document.body.classList.contains("nocturne")')
        js("nav('settings')")
        click('look:nocturne')
        js("nav('session')")
        page.fill('#aim','Собрать <черновик>')
        click('minutes:25')
        click('pursue:2')
        assert page.input_value('#sessionMinutes')=='25'
        click('start')
        click('pause')
        assert js('live.paused && live.mode===2 && live.goal===1500')
        before=js('remaining()')
        click('extend')
        assert js('remaining()')==before+300000
        click('pause')
        page.fill('main [data-after]','Проверить переход')
        click('stop')
        assert page.input_value('#pop [data-after]')=='Проверить переход'
        assert 'Собрать <черновик>' in page.inner_text('#pop')
        page.fill('#pop [data-after]','Смонтировать финал')
        page.locator('#pop [data-a=close]').last.click()
        restored()
        js("nav('session')")
        click('resumePlan')
        assert page.input_value('#aim')=='Смонтировать финал'
        assert js('db.theme==="nocturne"&&validDB(db)&&last(db.sessions).pausedSeconds>0')
        js("nav('calendar');planDay=plus(weekOf(day())[0],7);render()")
        click('planEdit')
        click('planMark:rest')
        page.locator('[data-a^="planSwap:"]').first.click()
        assert js('weeklyCounts(planDay).rest===2&&!onPlan(planDay)')
        for theme in ['classic','nocturne']:
            js("nav('settings')")
            click('look:'+theme)
            for view in js('Object.keys(tabs)'):
                js('k=>nav(k)',view)
                assert js('document.querySelector("main").children.length>0'),view
                assert js('document.body.classList.contains("nocturne")')==(theme=='nocturne')
        assert not errors,errors
        print("Saved themes, views, sessions, pause, next step and swapped rest day OK")
    finally:
        browser.close()
        proc.terminate()
        proc.wait()
