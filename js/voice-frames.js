// Downsample the processed microphone for the fallback path only. Silent
// frames are discarded here so the room carries no continuous idle traffic.
class SpeechFrames extends AudioWorkletProcessor {
  constructor() {
    super();
    this.phase = 0;
    this.sum = 0;
    this.n = 0;
    this.index = 0;
    this.frame = new Int16Array(1280);
    this.peak = 0;
  }
  process(inputs) {
    const samples = inputs[0]?.[0];
    if (!samples) return true;
    for (const sample of samples) {
      this.sum += sample;
      this.n++;
      this.phase += 16000;
      if (this.phase < sampleRate) continue;
      this.phase -= sampleRate;
      const v = Math.round(
        Math.max(-1, Math.min(1, this.sum / this.n)) * 32767,
      );
      this.sum = this.n = 0;
      this.frame[this.index++] = v;
      this.peak = Math.max(this.peak, Math.abs(v));
      if (this.index === this.frame.length) {
        if (this.peak > 2) this.port.postMessage(this.frame);
        this.index = this.peak = 0;
      }
    }
    return true;
  }
}
registerProcessor("speech-frames", SpeechFrames);
