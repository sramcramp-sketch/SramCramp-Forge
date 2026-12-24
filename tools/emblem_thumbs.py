"""Capture the offline renderer's turntable stills using a local Chromium."""
import os, json, tempfile, subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as d,sync_playwright() as pw:
 dev=Path(d)/'dev'
 subprocess.run(['go','build','-o',str(dev),'.'],cwd=root,check=True)
 backend=subprocess.Popen([dev],stdout=subprocess.PIPE,env={**os.environ,'XDG_CONFIG_HOME':d})
 try:
  url=backend.stdout.readline().decode().strip()
  br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  p=br.new_page()
  p.on("pageerror",lambda e: print(e.stack))
  p.on("console",lambda m:print(m.text[:160]) if m.type=="error" else None)
  p.goto(url)
  results={}
  for k in p.evaluate("Object.keys(emblems)"):
   value=p.evaluate("""async k=>{
     let row=models3D[k];
     await ForgeObjects.ensure(k,row);
     const c=ForgeObjects.render(k,1.01,-.36,.25,0,0,128);
     const preview=c.toDataURL('image/webp',.94);
     ForgeObjects.reset(k);
     return preview
   }""",k)
   if len(value)<230:raise RuntimeError('Empty thumbnail '+k)
   results[k]=value
  (root/'ui'/'emblem-thumbs.js').write_text('Object.assign(modelThumbs,'+json.dumps(results)+');\n')
  print('Loaded',len(results))
 finally:backend.terminate()
