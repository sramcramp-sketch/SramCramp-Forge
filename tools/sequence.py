"""Forge 2 output clock: integer frames at 30 fps, 1600 stereo samples per frame."""
import json, os, re, sys, math, runpy
from pathlib import Path
from fractions import Fraction

mode, folder, dest = sys.argv[1:]
def send(**obj):
    print(json.dumps(obj, ensure_ascii=False, allow_nan=False), flush=True)

def media(key):
    if not re.fullmatch(r'[0-9a-f]{64}\.(?:mp4|mov|webm|mkv|m4v|mp3|wav|aac|ogg|flac|m4a|opus|png|jpg|jpeg|webp)',key):
        raise ValueError('Некорректный источник')
    p = Path(folder)/key
    if not p.is_file():
        raise ValueError('Источник не найден. Повтори импорт')
    return str(p)

def open_source():
    return av.open(media(active), options={'protocol_whitelist':'file','format_whitelist':
        'mov,matroska,webm,avi,mpeg,mpegts,flv,asf,ogg,mp3,wav,aac,flac'})

def num(obj,key,low,high,default=0):
    x=float(obj.get(key,default))
    if not math.isfinite(x) or not low<=x<=high:
        raise ValueError('Проверь значение '+key)
    return x

def read_audio(key,start,n,speed=1):
    global active
    active=key
    buf=samples(start,start+n*speed/48000,48000,True)
    if n==buf.shape[1]:
        return buf
    x=np.arange(n)*speed
    return np.stack([np.interp(x,np.arange(len(y)),y) for y in buf]).astype('float32')

def mix(clip,off,count,absolute,tracks):
    n=count*1600
    speed=clip['speed']
    if clip['still'] or clip['freeze'] or not clip['volume']:
        out=np.zeros((2,n),dtype='float32')
    else:
        out=read_audio(clip['src'],clip['a']+off*speed/30,n,speed)*clip['volume']
        fade=max(240,clip['fade']*48000)
        ix=off*1600+np.arange(n)
        out*=np.minimum(1,np.minimum(ix,clip['frames']*1600-ix)/fade)
    for t in tracks:
        start=round(t['at']*48000)
        length=round((t['b']-t['a'])*48000)
        pos=absolute*1600
        lo=max(0,start-pos)
        hi=min(n,start+length-pos)
        if hi<=lo or not t['volume']: continue
        rel=pos+lo-start
        buf=read_audio(t['src'],t['a']+rel/48000,hi-lo)
        ix=rel+np.arange(hi-lo)
        gain=np.minimum(1,np.minimum(ix,length-ix)/max(240,t['fade']*48000))
        if t.get('duck'):
            power=np.abs(out[:,lo:hi]).max(axis=0)
            win=2400
            env=np.pad(power,(0,-len(power)%win)).reshape(-1,win)
            loud=np.sqrt(np.mean(env**2,axis=1))
            level=np.where(loud>.045,.26,1)
            gain*=np.interp(np.arange(hi-lo),np.arange(len(level))*win+win//2,level)
        out[:,lo:hi]+=buf*(gain*t['volume'])
    return np.clip(out,-1,1)

def frames(clip):
    global active
    active=clip['src']
    if clip['still']:
        with Image.open(media(active),formats=['PNG','JPEG','WEBP']) as raw:
            img=ImageOps.exif_transpose(raw).convert('RGB')
        for _ in range(clip['frames']): yield img
        return
    with open_source() as c:
        v=c.streams.video[0]
        v.thread_type='AUTO'
        v.thread_count=4
        base=origin(c)
        if clip['a']>.2:c.seek(int((base+clip['a']-.15)*1e6),backward=True)
        it=iter(c.decode(v))
        f=next(it,None)
        if f is None: raise ValueError('Не удалось получить кадр')
        nxt=next(it,None)
        last=None
        for i in range(clip['frames']):
            t=clip['a']+(0 if clip['freeze'] else i*clip['speed']/30)
            while nxt and (nxt.time is None or nxt.time-base<=t+.00001):
                f,nxt=nxt,next(it,None)
            if last is not f:
                image=f.to_image()
                last=f
            yield image

def compose(image,c,i,w,h,fit):
    scale=(min if fit else max)(w/image.width,h/image.height)*c['zoom']
    dw,dh=round(image.width*scale),round(image.height*scale)
    left=round((w-dw)*c['x'])
    top=round((h-dh)*.5)
    im=image.transform((w,h),Image.Transform.AFFINE,(1/scale,0,-left/scale,0,1/scale,-top/scale),
                       resample=Image.Resampling.BILINEAR,fillcolor='#090b10')
    look=c.get('look')
    if look=='mono': im=ImageOps.grayscale(im).convert('RGB')
    if look=='contrast': im=ImageEnhance.Contrast(im).enhance(1.35)
    if look in ('warm','cool'): im=Image.blend(im,Image.new('RGB',(w,h),'#ff9233' if look=='warm' else '#338fff'),.14)
    if c['fade']:
        k=min(1,min(i,c['frames']-1-i)/(30*c['fade']))
        if k<1: im=ImageEnhance.Brightness(im).enhance(k)
    return im

def caption(im,row,font,y,color):
    d=ImageDraw.Draw(im)
    lines=['']
    for word in str(row.get('text',''))[:240].split():
        if d.textlength(lines[-1]+' '+word,font=font)>.91*im.width and lines[-1]: lines.append('')
        lines[-1]=(lines[-1]+' '+word).strip()
    for line in reversed(lines[:4]):
        d.text((im.width/2,y),line,fill=color,anchor='ms',font=font,stroke_width=max(2,font.size//14),stroke_fill='#0a0b10')
        y-=font.size*1.22

def export(cfg):
    clips=cfg['clips']
    tracks=cfg['audio']
    if not 1<=len(clips)<=2000 or len(tracks)>250:
        raise ValueError('Нужно от 1 до 2000 клипов и до 250 звуковых фрагментов')
    for c in clips+tracks:
        media(c['src'])
        c['a']=num(c,'a',0,21600)
        c['b']=num(c,'b',c['a']+.001,21601)
        c['volume']=num(c,'volume',0,1,1)
        c['fade']=num(c,'fade',0,5)
        c['at']=num(c,'at',0,21600)
    for c in clips:
        c['still']=c['src'].endswith(('.png','.webp','.jpg','.jpeg'))
        c['speed']=num(c,'speed',.25,4,1)
        c['freeze']=num(c,'freeze',0,60)
        c['zoom']=num(c,'zoom',1,3,1)
        c['x']=num(c,'x',0,1,.5)
        c['frames']=max(1,math.floor(30*(c['freeze'] or (c['b']-c['a'])/c['speed'])+.5))
    total=sum(c['frames'] for c in clips)
    if total>648000: raise ValueError('Максимум 6 часов результата')
    h=1080 if cfg.get('hd') else 720
    w=h*16//9
    if cfg.get('format')=='vertical': w,h=h,w
    if cfg.get('format')=='square': w=h
    font=ImageFont.truetype(str(Path(os.environ['WINDIR'])/'Fonts/arialbd.ttf'),round(min(w,h)*.055))
    idx=0
    with av.open(dest+'.part','w',format='mp4',options={'movflags':'+faststart'}) as out:
        vs=out.add_stream('libx264',rate=30)
        vs.width,vs.height,vs.pix_fmt=w,h,'yuv420p'
        vs.options={'crf':'18','preset':'veryfast','threads':'5'}
        sound=out.add_stream('aac',rate=48000)
        sound.layout='stereo'
        sound.bit_rate=192000
        for c in clips:
            for i,image in enumerate(frames(c)):
                if i%150==0:
                    audio=mix(c,i,min(150,c['frames']-i),idx,tracks)
                im=compose(image,c,i,w,h,cfg.get('fit'))
                t=idx/30
                if cfg.get('subs'):
                    src_time=c['a']+(0 if c['freeze'] else i*c['speed']/30)
                    row=next((x for x in cfg.get('captions',{}).get(c['src'],[]) if x['a']<=src_time<x['b']),None)
                    if row: caption(im,row,font,h*.88,'#ffffff')
                for row in cfg.get('titles',[]):
                    if row['at']<=t<row['at']+row['duration']:
                        caption(im,row,font,h*.27,'#ffe899')
                vf=av.VideoFrame.from_image(im)
                vf.pts=idx; vf.time_base=Fraction(1,30)
                for packet in vs.encode(vf): out.mux(packet)
                j=(i%150)*1600
                af=av.AudioFrame.from_ndarray(np.ascontiguousarray(audio[:,j:j+1600]),format='fltp',layout='stereo')
                af.pts=idx*1600;af.sample_rate=48000
                for packet in sound.encode(af): out.mux(packet)
                idx+=1
                if idx%15==1: progress(100*idx/total,f'Кадр {idx} из {total}')
        for stream in (vs,sound):
            for packet in stream.encode(None): out.mux(packet)
    os.replace(dest+'.part',dest)
    send(result={'frames':idx,'path':dest})

def full_speech():
    with open_source() as c:
        if not c.streams.audio: raise ValueError('У записи нет звука')
        duration=c.duration/1e6
    from faster_whisper import WhisperModel
    try:
        model=WhisperModel('small',device='cpu',compute_type='int8',cpu_threads=min(6,os.cpu_count() or 2),local_files_only=True)
    except Exception:
        raise ValueError('Нет локальной модели Whisper small. См. инструкцию по установке')
    words=[]
    for a in range(0,math.ceil(duration),90):
        progress(100*a/duration,'Распознаю речь')
        words.extend(transcript(model,samples(a,min(a+90,duration))[0],a))
    send(result={'captions':captions(words)})

try:
    import av
    import numpy as np
    from PIL import Image,ImageDraw,ImageFont,ImageEnhance,ImageOps
    lib=runpy.run_path('highlights.py')
    lib['samples'].__globals__.update(av=av,np=np,open_source=open_source)
    samples,origin,progress,transcript,captions=[lib[k] for k in ('samples','origin','progress','transcript','captions')]
    cfg=json.load(sys.stdin)
    if mode=='render': export(cfg)
    elif mode=='check':
        import importlib.util
        send(result={'av':av.__version__,'speech':bool(importlib.util.find_spec('faster_whisper'))})
    else:
        active=cfg['src']
        if mode=='scan': lib['analyze'](cfg)
        elif mode=='speech': full_speech()
except ImportError as e:
    send(error='Нужен пакет Python · '+str(e.name))
except Exception as e:
    send(error=str(e)[:300])
