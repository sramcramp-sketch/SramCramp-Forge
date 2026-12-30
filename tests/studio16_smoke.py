"""Run with Playwright against an isolated test server. No data is saved."""
import os
import sys
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright


def check(page):
    page.wait_for_function("typeof db !== 'undefined' && !!db && !!current()")
    result = page.evaluate("""async () => {
      const checks = [];
      const ok = (flag, name) => {
        if (!flag) throw new Error(name);
        checks.push(name);
      };
      const clock = makeHUD('clock').hud;
      ok(timerString(clock, timerValue(clock,9.1))==='0:01','last second');
      ok(timerValue(clock,10.5)===0,'clock stops');
      clock.mode=3;clock.stops=[{t:2,v:6}];
      ok(timerValue(clock,1)===8,'manual timer keys');
      const bar=makeHUD('bar');
      ok(validMotion(bar),'default hotbar');
      ok(!validHUD({...bar.hud,slots:[]}), 'reject empty hotbar');
      const demo=templateLayers('all'), copy=studioCopy(demo);
      ok(copy[1].id!==demo[1].id,'new ids');
      ok(handCue(demo,1,demo[1])?.key===demo[2].design.hud.slots[0].key,'item in hand');
      const frame=document.createElement('canvas');
      frame.width=480; frame.height=270;
      const ctx=frame.getContext('2d');
      for(const [id] of studioCases){
        if(id==='impact19' && !vanilla.van_mob_zombie)continue;
        const layers=templateLayers(id);
        for(const f of layers){
          if(!validMotion(f.design))throw new Error('invalid design in '+id);
          await ensureScene(f.design);
        }
        ctx.clearRect(0,0,480,270);
        paintFX(frame,layers,2.1);
        ok(ctx.getImageData(0,0,480,270).data.some((x,i)=>i%4===3&&x>0),id);
      }
      if(vanilla.van_mob_villager){
        const [a,b]=templateLayers('village');
        ok(villagerKey(a.design)!==villagerKey(b.design),'different professions');
        ok(vanillaMatch('van_diamond_pickaxe','minecraft:diamond_pickaxe'),'item id');
        const m=a.design;
        await ensureScene(m);
        const drawVillager = design => {
          ctx.clearRect(0,0,480,270);
          drawMotion(ctx,480,270,design,1,6);
          return frame.toDataURL();
        };
        const folded=drawVillager(m);
        const open=drawVillager({...m,armMode:'free'});
        ok(folded!==open,'crossed arms');
        await ensureObj('van_diamond_pickaxe');
        const withPick={...m,hand:'van_diamond_pickaxe'};
        ok(drawVillager(withPick)===drawVillager({...withPick,armMode:'free'}),'release arms with item');
        ok(drawVillager(m)===folded,'reset pose after item');
        for(const obj of ['van_mob_villager','van_mob_zombie_villager']){
          if(!vanilla[obj])continue;
          for(const [profession]of villageJobs)
            await ensurePerformer({obj,profession,biome:'snow',rank:'diamond'});
          ok(true,obj+' outfits');
        }
      }
      return checks;
    }""")
    print("PASS", len(result), result)


if __name__ == "__main__":
    url = sys.argv[1]
    if urlparse(url).hostname not in ("localhost", "127.0.0.1"):
        sys.exit("Use a local development server")
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"),
                                     args=["--enable-unsafe-swiftshader"])
        p = browser.new_page()
        p.goto(url, wait_until="networkidle")
        check(p)
        browser.close()
