class Detector extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.v = new WebAssembly.Instance(options.processorOptions.module).exports;
    this.id = this.v.fvad_new();
    this.v.fvad_set_mode(this.id, 2);
    this.n = sampleRate / 50;
    if (this.v.fvad_set_sample_rate(this.id, sampleRate) < 0)
      throw new Error("Unsupported rate");
    this.ptr = this.v.malloc(this.n * 2);
    this.pcm = new Int16Array(this.v.memory.buffer, this.ptr, this.n);
    this.i = 0;
    this.ms = 0;
    this.peak = 0;
    this.loud = 0;
    this.spoken = 0;
  }
  process(inputs) {
    let channel = inputs[0]?.[0];
    if (!channel) return true;
    for (let f of channel) {
      const x = Math.max(-1, Math.min(1, f));
      this.peak = Math.max(this.peak, Math.abs(x));
      this.loud += x * x;
      this.pcm[this.i++] = x * 32767;
      if (this.i === this.n) {
        let yes = this.v.fvad_process(this.id, this.ptr, this.n);
        if (yes === 1) this.spoken += 0.02;
        this.ms += 20;
        this.i = 0;
        if (this.ms === 100) {
          this.port.postMessage({
            peak: this.peak,
            rms: Math.sqrt(this.loud / (5 * this.n)),
            voice: this.spoken,
            at: currentTime,
          });
          this.ms = 0;
          this.peak = 0;
          this.spoken = 0;
          this.loud = 0;
        }
      }
    }
    return true;
  }
}
registerProcessor("forge-vad", Detector);
