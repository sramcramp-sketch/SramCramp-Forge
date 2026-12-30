"""Local worker for the selected media. Uses only fixed files in a private job folder."""
import sys
import os
import json
import math
import re
from pathlib import Path

os.environ["HF_HUB_OFFLINE"] = "1"
os.environ["HF_HUB_DISABLE_TELEMETRY"] = "1"


def emit(**obj):
    print(json.dumps(obj, ensure_ascii=False, allow_nan=False), flush=True)


def progress(n, message):
    emit(progress=round(n, 2), message=message)


def bounded(x, a, b):
    return min(b, max(a, x))


def open_source():
    return av.open("source.bin", options={"protocol_whitelist": "file", "format_whitelist":
        "mov,matroska,webm,avi,mpeg,mpegts,flv,asf,ogg"})


def origin(container):
    return (container.start_time or 0) / 1e6


def samples(start, end, rate=16000, stereo=False):
    """Fixed sample clock including silence, preserving offsets for VFR and AAC priming."""
    buf = np.zeros((2 if stereo else 1, round((end-start)*rate)), dtype=np.float32)
    with open_source() as c:
        if not c.streams.audio:
            return buf
        base = origin(c)
        stream = c.streams.audio[0]
        if start > 1:
            c.seek(int((base+start-.6)*1e6), backward=True)
        rs = av.AudioResampler(format="fltp", layout="stereo" if stereo else "mono", rate=rate)
        cursor = 0
        for frame in c.decode(stream):
            if frame.time is not None and frame.time-base > end+.1:
                break
            for af in rs.resample(frame):
                pos = round((af.time-base-start)*rate) if af.time is not None else cursor
                cursor = pos+af.samples
                lo, hi = max(0, pos), min(buf.shape[1], cursor)
                if hi > lo:
                    buf[:, lo:hi] = af.to_ndarray()[:, lo-pos:hi-pos]
    return buf


def visuals(duration):
    bins = max(1, math.ceil(duration*2))
    changes = np.zeros(bins)
    with open_source() as c:
        v = c.streams.video[0]
        v.thread_type = "AUTO"
        v.thread_count = 4
        if duration > 600:
            v.codec_context.skip_frame = "NONKEY"
        prev, threshold, checkpoint = None, 0, -1
        for frame in c.decode(v):
            if frame.time is None:
                continue
            t = max(0, frame.time-origin(c))
            if t < threshold:
                continue
            threshold = t+.22
            raw = frame.reformat(width=80, height=46, format="gray").to_ndarray().astype("float32")
            i = min(bins-1, int(2*t))
            if prev is not None:
                diff = np.abs(raw-prev)
                changes[i] = max(changes[i], float(np.mean(np.minimum(diff, 80))))
            prev = raw
            if int(t*25/duration) > checkpoint:
                checkpoint = int(t*25/duration)
                progress(min(26, 2+checkpoint), "Сравниваю кадры")
    return changes


def normalized(values):
    floor, ceiling = np.percentile(values, [15, 97])
    return np.clip((values-floor)/max(1e-6, ceiling-floor), 0, 1)


def transcript(model, audio, offset):
    segments, _ = model.transcribe(audio, language="ru", beam_size=3, word_timestamps=True,
            condition_on_previous_text=False, vad_filter=True, vad_parameters={"min_silence_duration_ms":500})
    for s in segments:
        if s.avg_logprob < -1.05 or s.no_speech_prob > .85 or s.compression_ratio > 2.6:
            continue
        for word in s.words or ():
            text = word.word.strip()
            if text and word.end > word.start:
                yield [round(offset+word.start, 3), round(offset+word.end, 3), text]


def captions(words):
    rows = []
    group = []
    for w in words:
        if group and (len(group)>=5 or sum(len(a[2])+1 for a in group)+len(w[2])>31 or
                w[1]-group[0][0]>2.5 or w[0]-group[-1][1]>.44 or re.search(r"[.!?]$", group[-1][2])):
            rows.append(group)
            group = []
        group.append(w)
    if group:
        rows.append(group)
    return [{"a":g[0][0],"b":g[-1][1],"text":" ".join(w[2] for w in g),"at":[w[0] for w in g]} for g in rows]


def analyze(cfg):
    with open_source() as c:
        if not c.streams.video or not c.duration:
            raise ValueError("Видео без длительности")
        duration = c.duration/1e6
        if not .4 <= duration <= 6*3600:
            raise ValueError("Длина записи от 0,4 секунды до 6 часов")
        has_sound = bool(c.streams.audio)
    motion = visuals(duration)
    level = np.zeros(len(motion))
    for k in range(math.ceil(duration/60)):
        start = k*60
        if has_sound:
            a = samples(start, min(start+60, duration))[0]
            pad = np.pad(a,(0,(-len(a))%8000))
            rms = np.sqrt((pad.reshape(-1,8000)**2).mean(axis=1))
            level[120*k:120*k+len(rms)] = rms
        progress(27+17*min(1,(start+60)/duration),"Ищу всплески звука")
    loud = normalized(np.log1p(level*140))
    movement = normalized(motion)
    burst = normalized(np.maximum(0,level-np.roll(level,1)))
    energy = .42*movement+.36*loud+.22*burst
    words = []
    notice = ""
    if has_sound and cfg.get("speech",True):
        try:
            progress(45,"Загружаю локальное распознавание речи")
            from faster_whisper import WhisperModel
            model = WhisperModel("small",device="cpu",compute_type="int8",
                cpu_threads=min(os.cpu_count() or 2,6),local_files_only=True)
        except Exception:
            notice = "Whisper small недоступен. Можно добавить субтитры вручную."
            model = None
        if model and duration<=360:
            for w in transcript(model,samples(0,duration)[0],0):
                words.append(w)
                if len(words)%22==1:
                    progress(46+39*w[0]/duration,"Распознаю русскую речь")
    else:
        model = None
    speech = np.zeros(len(motion))
    reactions = np.zeros(len(motion))
    for t,b,text in words:
        speech[int(t*2):math.ceil(b*2)] = 1
        if re.search(r"смотр|жест|офиг|стой|спас|ого|выжил|капец|побед|жизн|опас|алмаз|[!?]",text,re.I):
            reactions[min(len(motion)-1,int(t*2))]=1
    count = int(bounded(int(cfg.get("count",5)),1,10))
    size = int(bounded(int(cfg.get("seconds",7)),3,16))
    def smooth(signal, width):
        width = min(len(signal),width)
        return np.convolve(signal,np.ones(width)/width,"same")
    style = cfg.get("style","auto")
    weights = {"voice": (.18,.45,.37,.65,.32), "action": (.68,.12,.20,.05,.06)}
    motion_w, loud_w, burst_w, speech_w, reaction_w = weights.get(style,(.42,.36,.22,.32,.19))
    signal = motion_w*movement+loud_w*loud+burst_w*burst
    rank = .35*signal+.65*smooth(signal,2*size)+speech_w*smooth(speech,size)+reaction_w*reactions
    cap = min(duration,size)
    candidates = []
    for i in np.argsort(-rank,kind="stable"):
        peak = min(duration-.02,float(i)*.5+.25)
        start = bounded(peak-.46*cap,0,duration-cap)
        end = start+cap
        if any(start<c["b"]+.35 and end>c["a"]-.35 for c in candidates):
            continue
        candidates.append({"a":start,"b":end,"peak":peak,"score":int(100*rank[i]/max(.001,rank.max())),
             "why":["Движение","Звук","Реакция","Речь"][int(np.argmax([movement[i],loud[i],burst[i],speech[i]+reactions[i]]))]})
        if len(candidates)>=count:
            break
    candidates.sort(key=lambda c:c["a"])
    if model and duration>360:
        for i,c in enumerate(candidates):
            progress(46+40*i/len(candidates),"Распознаю речь в выбранных моментах")
            a=max(0,c["a"]-1)
            words.extend(transcript(model,samples(a,min(duration,c["b"]+1))[0],a))
    words.sort()
    for i,c in enumerate(candidates):
        a,b = c["a"],c["b"]
        lo=candidates[i-1]["b"] if i else 0
        hi=candidates[i+1]["a"] if i+1<len(candidates) else duration
        around=[w for w in words if a-1<=w[1] and w[0]<=b+1]
        opening=[w[0] for j,w in enumerate(around) if abs(w[0]-a)<.98 and (j==0 or w[0]-around[j-1][1]>.25)]
        closing=[w[1] for j,w in enumerate(around) if abs(w[1]-b)<1 and (j==len(around)-1 or around[j+1][0]-w[1]>.25)]
        a=max(lo, min(opening,key=lambda v:abs(v-a))-.12 if opening else next((w[0]-.06 for w in around if w[0]<a<w[1]),a))
        b=min(hi, min(closing,key=lambda v:abs(v-b))+.14 if closing else next((w[1]+.08 for w in around if w[0]<b<w[1]),b))
        c.update(a=round(a,3),b=round(b,3),fx=True,x=.5)
    progress(94,"Собираю монтаж и субтитры")
    if not words and not notice:
        notice = "Речь не обнаружена" if cfg.get("speech",True) else "Распознавание отключено"
    emit(result={"duration":duration,"clips":candidates,"captions":captions(words),
        "notice":notice,"wave":[int(v*100) for v in smooth(energy,3)[::max(1,len(energy)//1600)]]})


def frame_stream(c, start, count):
    stream = c.streams.video[0]
    stream.thread_type = "AUTO"
    stream.thread_count = 4
    base = origin(c)
    c.seek(int((base+max(0,start-.1))*1e6),backward=True)
    decoded = iter(c.decode(stream))
    current = next(decoded, None)
    if current is None:
        raise ValueError("Кадр недоступен")
    nxt = next(decoded, None)
    for i in range(count):
        now = start+i/30
        while nxt is not None and (nxt.time is None or nxt.time-base <= now+.00001):
            current, nxt = nxt, next(decoded, None)
        yield current, now


def draw_subs(draw, font, row, t, w, h, color):
    words = row["text"].strip().split()
    if not words:
        return
    times = row.get("at", [])
    if len(times) != len(words):
        times = np.linspace(row["a"],row["b"],len(words),endpoint=False)
    active = max(0,sum(x<=t for x in times)-1)
    lines = [[]]
    for i,word in enumerate(words):
        trial = " ".join(x for _,x in lines[-1])+(" " if lines[-1] else "")+word
        if lines[-1] and font.getlength(trial)>w*.855:
            lines.append([])
        lines[-1].append((i,word))
    current = next(j for j,line in enumerate(lines) if any(i==active for i,_ in line))
    visible = lines[current//2*2:current//2*2+2]
    base = h*.749 if w<h else h*.81
    for j,line in enumerate(visible):
        text = " ".join(x for _,x in line)
        face=font
        if face.getlength(text)>w*.88:
            face=font.font_variant(size=max(9,int(face.size*w*.88/face.getlength(text))))
        x = (w-face.getlength(text))/2
        y = int(base+(j-(len(visible)-1)*.5)*font.size*1.22)
        for i,word in line:
            draw.text((int(x),y),word,font=face,anchor="lm",fill=color if i==active else "white",
                stroke_width=max(2,int(face.size*.088)),stroke_fill="#101225")
            x += face.getlength(word+" ")


def export(cfg):
    from PIL import Image, ImageDraw, ImageFont
    clips=cfg["clips"]
    if not 1<=len(clips)<=120:
        raise ValueError("Выбери от 1 до 120 фрагментов")
    with open_source() as c:
        duration=c.duration/1e6
        has_sound=bool(c.streams.audio)
    counts=[]
    for clip in clips:
        if not 0<=clip["a"]<clip["b"]<=duration+.03:
            raise ValueError("Неверные границы клипа")
        counts.append(max(1,math.floor((clip["b"]-clip["a"])*30+.5)))
    total=sum(counts)
    if total>9000:
        raise ValueError("Экспорт до 5 минут")
    w,h=(1080,1920) if cfg.get("hd") else (720,1280)
    if cfg.get("format")=="wide":
        w,h=h,w
    color={"lime":"#dcff50","gold":"#ffdc53","cyan":"#53ffe5"}.get(cfg.get("color"),"#ffdc53")
    font_file=Path(os.environ.get("WINDIR","C:/Windows"))/"Fonts/arialbd.ttf"
    font=ImageFont.truetype(str(font_file),round(min(w,h)*.068))
    from fractions import Fraction
    with av.open("result.mp4","w",options={"movflags":"+faststart"}) as out:
        video=out.add_stream("libx264",rate=30)
        video.width=w
        video.height=h
        video.pix_fmt="yuv420p"
        video.options={"crf":"18","preset":"veryfast","threads":"5"}
        if has_sound:
            sound=out.add_stream("aac",rate=48000)
            sound.layout="stereo"
            sound.bit_rate=160000
        index=0
        for num,(clip,count) in enumerate(zip(clips,counts)):
            a,b=clip["a"],clip["b"]
            active=[r for r in cfg.get("captions",[]) if cfg.get("subs") and r["a"]<b and r["b"]>a and r["text"].strip()]
            if has_sound:
                audio=samples(a,a+count/30,48000,True)
                fade=min(440,audio.shape[1]//2)
                audio[:,:fade]*=np.linspace(0,1,fade)
                audio[:,-fade:]*=np.linspace(1,0,fade)
            with open_source() as c:
                for i,(frame,t) in enumerate(frame_stream(c,a,count)):
                    impact=max(0,1-abs(t-clip["peak"])/.41)**2 if clip.get("fx") else 0
                    zoom=1+.125*impact
                    sw,sh=frame.width,frame.height
                    fit=cfg.get("format")=="fit"
                    scale=(min if fit else max)(w/sw,h/sh)*zoom
                    dw,dh=round(sw*scale),round(sh*scale)
                    if fit:
                        im=Image.new("RGB",(w,h),"#11152a")
                        bg=frame.reformat(width=30,height=50,format="rgb24").to_image()
                        bg=bg.resize((w,h),Image.Resampling.BILINEAR)
                        im=Image.blend(im,bg,.32)
                        im.paste(frame.reformat(width=dw,height=dh,format="rgb24").to_image(),((w-dw)//2,(h-dh)//2))
                    else:
                        px=bounded(clip.get("x",.5),0,1)
                        cw,ch=min(sw,round(w/scale)),min(sh,round(h/scale))
                        left=int((sw-cw)*px)
                        top=(sh-ch)//2
                        im=frame.to_image().crop((left,top,left+cw,top+ch)).resize((w,h),Image.Resampling.BILINEAR)
                    if impact>.1:
                        im=Image.blend(im,Image.new("RGB",(w,h),"#fff0c8"),.115*impact)
                    draw=ImageDraw.Draw(im)
                    if num and i<4 and clip.get("fx"):
                        im=Image.blend(im,Image.new("RGB",(w,h),"#82d8ff"),.17*(1-i/4))
                        draw=ImageDraw.Draw(im)
                    row=next((r for r in active if r["a"]<=t<r["b"]+.04),None)
                    if row:
                        draw_subs(draw,font,row,t,w,h,color)
                    if cfg.get("progress"):
                        draw.rectangle((0,h-6,round((index+1)*w/total),h),fill=color)
                    vf=av.VideoFrame.from_image(im)
                    vf.pts=index
                    vf.time_base=Fraction(1,30)
                    for packet in video.encode(vf):
                        out.mux(packet)
                    if has_sound:
                        af=av.AudioFrame.from_ndarray(np.ascontiguousarray(audio[:,i*1600:(i+1)*1600]),format="fltp",layout="stereo")
                        af.pts=index*1600
                        af.sample_rate=48000
                        af.time_base=Fraction(1,48000)
                        for packet in sound.encode(af):
                            out.mux(packet)
                    index+=1
                    if index%15==1:
                        progress(100*index/total,"Собираю MP4 · "+str(num+1)+" / "+str(len(clips)))
        for packet in video.encode(None):
            out.mux(packet)
        if has_sound:
            for packet in sound.encode(None):
                out.mux(packet)
    emit(result={"frames":index})


if __name__=="__main__":
    try:
        import numpy as np
        import av
        config=json.loads(Path("settings.json").read_bytes())
        if sys.argv[1]=="scan":
            analyze(config)
        elif sys.argv[1]=="export":
            export(config)
    except ImportError as exc:
        emit(error="Нужен пакет Python · "+str(exc.name))
        raise SystemExit(1)
    except Exception as exc:
        emit(error=str(exc)[:230])
        raise SystemExit(1)
