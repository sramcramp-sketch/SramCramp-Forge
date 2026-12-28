"use strict";
// QuickTime Animation (qtrle), independent 32-bit ARGB frames. No local encoder install.
// Store only compressed frame blobs, with one chunk and an stsz entry per sample.
class AlphaMovie {
  constructor(width, height, fps) {
    this.w = width;
    this.h = height;
    this.fps = fps;
    this.frames = [];
    this.bytes = 0;
    this.work = new Uint8Array(width * height * 5 + height * 4 + 32);
  }
  add(ctx) {
    const w = this.w,
      h = this.h,
      rgba = ctx.getImageData(0, 0, w, h).data;
    const px = new Uint32Array(rgba.buffer, rgba.byteOffset, w * h);
    const target = this.work;
    let out = 6;
    function pixel(j) {
      const b = j * 4;
      target[out++] = rgba[b + 3];
      target[out++] = rgba[b];
      target[out++] = rgba[b + 1];
      target[out++] = rgba[b + 2];
    }
    for (let y = 0; y < h; y++) {
      target[out++] = 1;
      let j = y * w,
        end = j + w;
      while (j < end) {
        let k = j + 1,
          limit = Math.min(end, j + 127);
        while (k < limit && px[k] === px[j]) k++;
        if (k - j >= 3) {
          target[out++] = 256 - (k - j);
          pixel(j);
          j = k;
        } else {
          let start = j;
          do {
            j++;
          } while (
            j < limit &&
            !(j + 2 < end && px[j] === px[j + 1] && px[j] === px[j + 2])
          );
          target[out++] = j - start;
          for (let i = start; i < j; i++) pixel(i);
        }
      }
      target[out++] = 255;
    }
    new DataView(target.buffer).setUint32(0, out);
    this.bytes += out;
    if (this.bytes > 520 * 1024 * 1024)
      throw Error(
        "MOV больше 520 МБ. Уменьши длину вставки или выбери 960 пикселей.",
      );
    this.frames.push(new Blob([target.subarray(0, out)]));
  }
  finish(pcm = null) {
    const raw = (...n) => Uint8Array.of(...n),
      zero = (n) => new Uint8Array(n),
      txt = (s) => new TextEncoder().encode(s),
      u16 = (n) => raw(n >>> 8, n),
      u32 = (n) => raw(n >>> 24, n >>> 16, n >>> 8, n),
      cat = (...chunks) => {
        const a = zero(chunks.reduce((n, x) => n + x.length, 0));
        let pos = 0;
        for (let x of chunks) {
          a.set(x, pos);
          pos += x.length;
        }
        return a;
      },
      atom = (name, ...data) => {
        let b = cat(txt(name), ...data);
        return cat(u32(4 + b.length), b);
      },
      full = (name, flags, ...b) => atom(name, u32(flags), ...b);
    const w = this.w,
      h = this.h,
      count = this.frames.length;
    if (!count) throw Error("Нет кадров");
    const matrix = cat(
      u32(65536),
      zero(12),
      u32(65536),
      zero(12),
      u32(0x40000000),
    );
    const ftyp = atom("ftyp", txt("qt  "), u32(512), txt("qt  "));
    const time = cat(zero(8), u32(this.fps), u32(count));
    const mvhd = full(
      "mvhd",
      0,
      time,
      u32(65536),
      u16(256),
      zero(10),
      matrix,
      zero(24),
      u32(pcm ? 3 : 2),
    );
    const tkhd = full(
      "tkhd",
      7,
      zero(8),
      u32(1),
      zero(4),
      u32(count),
      zero(16),
      matrix,
      u32(w << 16),
      u32(h << 16),
    );
    const mdhd = full("mdhd", 0, time, zero(4));
    const handler = full(
      "hdlr",
      0,
      txt("mhlrvide"),
      zero(12),
      raw(5),
      txt("Video"),
    );
    const vmhd = full("vmhd", 1, zero(8));
    const dinf = atom("dinf", full("dref", 0, u32(1), full("url ", 1)));
    const desc = atom(
      "rle ",
      zero(6),
      u16(1),
      zero(4),
      txt("appl"),
      zero(4),
      u32(1024),
      u16(w),
      u16(h),
      u32(72 << 16),
      u32(72 << 16),
      zero(4),
      u16(1),
      raw(9),
      txt("Animation"),
      zero(22),
      u16(32),
      u16(65535),
    );
    const stsd = full("stsd", 0, u32(1), desc);
    const stts = full("stts", 0, u32(1), u32(count), u32(1));
    const stsc = full("stsc", 0, u32(1), u32(1), u32(count), u32(1));
    const stsz = full(
      "stsz",
      0,
      u32(0),
      u32(count),
      ...this.frames.map((f) => u32(f.size)),
    );
    const stco = full("stco", 0, u32(1), u32(ftyp.length + 8));
    const stbl = atom("stbl", stsd, stts, stsc, stsz, stco);
    const minf = atom("minf", vmhd, dinf, stbl);
    const mdia = atom("mdia", mdhd, handler, minf);
    // Optional interleaved stereo PCM, 48 kHz, one chunk after the ARGB frames.
    const extra = [];
    if (pcm) {
      const samples = pcm.length / 4;
      const audioHeader = full(
        "tkhd",
        7,
        zero(8),
        u32(2),
        zero(4),
        u32(count),
        zero(12),
        u16(256),
        zero(2),
        matrix,
        zero(8),
      );
      const audioTime = full(
        "mdhd",
        0,
        zero(8),
        u32(48000),
        u32(samples),
        zero(4),
      );
      const soundHandler = full(
        "hdlr",
        0,
        txt("mhlrsoun"),
        zero(12),
        raw(5),
        txt("Voice"),
      );
      const sample = atom(
        "sowt",
        zero(6),
        u16(1),
        zero(8),
        u16(2),
        u16(16),
        zero(4),
        u32(48000 * 65536),
      );
      const table = atom(
        "stbl",
        full("stsd", 0, u32(1), sample),
        full("stts", 0, u32(1), u32(samples), u32(1)),
        full("stsc", 0, u32(1), u32(1), u32(samples), u32(1)),
        full("stsz", 0, u32(4), u32(samples)),
        full("stco", 0, u32(1), u32(ftyp.length + 8 + this.bytes)),
      );
      const info = atom("minf", full("smhd", 0, zero(4)), dinf, table);
      extra.push(
        atom("trak", audioHeader, atom("mdia", audioTime, soundHandler, info)),
      );
    }
    const moov = atom("moov", mvhd, atom("trak", tkhd, mdia), ...extra);
    return new Blob(
      [
        ftyp,
        u32(this.bytes + 8 + (pcm?.length || 0)),
        txt("mdat"),
        ...this.frames,
        pcm || zero(0),
        moov,
      ],
      { type: "video/quicktime" },
    );
  }
}
