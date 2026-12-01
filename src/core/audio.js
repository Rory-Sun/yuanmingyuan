/**
 * 环境声：全部用噪声现场合成，没有音频文件。
 *   遗址 —— 空旷的风声；盛世 —— 喷泉的水声（大水法全开时"声闻里许"）。
 * 浏览器要求先有用户操作才能出声，所以由"声音"按钮或"复原"按钮启动。
 */
export class Ambience {
  constructor() {
    this.ctx = null;
    this.on = false;
  }

  _noise(seconds, pink) {
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (pink) {
        b0 = 0.99765 * b0 + w * 0.099046;
        b1 = 0.963 * b1 + w * 0.2965164;
        b2 = 0.57 * b2 + w * 1.0526913;
        d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2;
      } else d[i] = w;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    return src;
  }

  start() {
    if (this.ctx) {
      this.ctx.resume();
      this.on = true;
      this.master.gain.setTargetAtTime(1, this.ctx.currentTime, 0.4);
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(ctx.destination);

    // 风：粉噪声 → 低通，音量与音色缓慢起伏
    const wind = this._noise(6, true);
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'lowpass';
    this.windFilter.frequency.value = 420;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    wind.connect(this.windFilter).connect(this.windGain).connect(this.master);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.09;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 180;
    lfo.connect(lfoGain).connect(this.windFilter.frequency);
    lfo.start();
    wind.start();

    // 水：白噪声 → 带通（哗哗的水花）+ 低频（水柱落池的轰鸣）
    const water = this._noise(4, false);
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 2400;
    band.Q.value = 0.5;
    this.waterGain = ctx.createGain();
    this.waterGain.gain.value = 0;
    water.connect(band).connect(this.waterGain).connect(this.master);
    const rumble = this._noise(5, true);
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 260;
    this.rumbleGain = ctx.createGain();
    this.rumbleGain.gain.value = 0;
    rumble.connect(low).connect(this.rumbleGain).connect(this.master);
    water.start();
    rumble.start();

    this.on = true;
    this.master.gain.setTargetAtTime(1, ctx.currentTime, 0.6);
  }

  stop() {
    if (!this.ctx) return;
    this.on = false;
    this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.25);
  }

  toggle() {
    if (this.on) this.stop();
    else this.start();
    return this.on;
  }

  // progress: 复原进度；flow: 喷泉开度
  update(progress, flow) {
    if (!this.ctx || !this.on) return;
    const t = this.ctx.currentTime;
    this.windGain.gain.setTargetAtTime(0.5 * (1 - progress * 0.8), t, 0.5);
    this.waterGain.gain.setTargetAtTime(0.16 * flow, t, 0.5);
    this.rumbleGain.gain.setTargetAtTime(0.5 * flow, t, 0.5);
  }
}
