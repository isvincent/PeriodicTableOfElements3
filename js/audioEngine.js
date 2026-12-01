// 基於 Tone.js 的互動化學實驗教室音訊引擎
// 負責合成：元素電子殼層音階和弦、本生燈火焰聲、磁力攪拌氣泡音、離心機馬達音、蓋革計數器脈衝聲、人物互動音與介面音效

export class ClassroomAudioEngine {
  constructor() {
    this.initialized = false;
    this.muted = false;
    this.geigerActive = false;
    this.geigerTimer = null;
    this.burnerSoundOn = false;
    this.stirrerSoundOn = false;
    this.centrifugeSoundOn = false;
  }

  async ensureStarted() {
    if (this.muted) return false;
    const Tone = window.Tone;
    if (!Tone) return false;

    if (!this.initialized) {
      await Tone.start();

      // 主輸出與空間殘響（教室空間感）
      this.masterVol = new Tone.Volume(-6).toDestination();
      this.reverb = new Tone.Reverb({ decay: 1.8, wet: 0.25 }).connect(this.masterVol);

      // 1. 元素晶體多聲部合成器（點擊週期表元素時依電子殼層演奏）
      this.elementSynth = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'triangle8' },
        envelope: { attack: 0.015, decay: 0.35, sustain: 0.15, release: 0.9 }
      }).connect(this.reverb);
      this.elementSynth.volume.value = -8;

      // 2. 輕巧懸停/介面點擊鐘聲合成器
      this.uiSynth = new Tone.Synth({
        oscillator: { type: 'sine' },
        envelope: { attack: 0.005, decay: 0.08, sustain: 0, release: 0.08 }
      }).connect(this.masterVol);
      this.uiSynth.volume.value = -16;

      // 3. 人物對話友善合成音
      this.voiceSynth = new Tone.FMSynth({
        harmonicity: 2.5,
        modulationIndex: 4,
        envelope: { attack: 0.01, decay: 0.14, sustain: 0.05, release: 0.2 }
      }).connect(this.reverb);
      this.voiceSynth.volume.value = -10;

      // 4. 本生燈火焰燃燒低通粉紅噪音
      this.flameFilter = new Tone.Filter(380, 'bandpass').connect(this.masterVol);
      this.flameNoise = new Tone.Noise('pink').connect(this.flameFilter);
      this.flameNoise.volume.value = -20;

      // 5. 磁力加熱攪拌器氣泡濾波器音效
      this.bubbleSynth = new Tone.MembraneSynth({
        pitchDecay: 0.03,
        octaves: 2,
        envelope: { attack: 0.002, decay: 0.09, sustain: 0, release: 0.05 }
      }).connect(this.reverb);
      this.bubbleSynth.volume.value = -18;

      // 6. 離心機運轉變頻振盪器
      this.centrifugeOsc = new Tone.Oscillator({
        frequency: 110,
        type: 'sawtooth'
      });
      this.centrifugeFilter = new Tone.Filter(320, 'lowpass').connect(this.masterVol);
      this.centrifugeOsc.connect(this.centrifugeFilter);
      this.centrifugeOsc.volume.value = -24;

      // 7. 蓋革計數器（放射性元素短促咔嗒脈衝）
      this.geigerNoise = new Tone.NoiseSynth({
        noise: { type: 'white' },
        envelope: { attack: 0.0005, decay: 0.008, sustain: 0, release: 0.004 }
      }).connect(this.masterVol);
      this.geigerNoise.volume.value = -10;

      this.initialized = true;
    } else if (Tone.context.state !== 'running') {
      await Tone.context.resume();
    }
    return true;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.initialized && this.masterVol) {
      this.masterVol.mute = this.muted;
    }
    if (this.muted) {
      this.stopContinuousSounds();
    }
    return this.muted;
  }

  stopContinuousSounds() {
    if (!this.initialized) return;
    try {
      if (this.burnerSoundOn) {
        this.flameNoise.stop();
        this.burnerSoundOn = false;
      }
      if (this.centrifugeSoundOn) {
        this.centrifugeOsc.stop();
        this.centrifugeSoundOn = false;
      }
    } catch (_) {
      // 忽略重複停止狀態
    }
  }

  // 依據元素原子序、族系與電子殼層演奏獨特的「化學元素聲紋」
  async playElementChord(element) {
    if (!(await this.ensureStarted())) return;
    const Tone = window.Tone;
    const scale = ['C', 'D', 'E', 'G', 'A', 'B'];
    const baseOctave = Math.min(6, Math.max(3, 7 - Math.floor(element.row / 2)));
    const rootNote = `${scale[element.z % scale.length]}${baseOctave}`;
    const thirdNote = `${scale[(element.z + 2) % scale.length]}${baseOctave}`;
    const fifthNote = `${scale[(element.z + 4) % scale.length]}${Math.min(6, baseOctave + 1)}`;

    const now = Tone.now();
    this.elementSynth.triggerAttackRelease(rootNote, '8n', now);
    this.elementSynth.triggerAttackRelease(thirdNote, '8n', now + 0.07);
    if (element.shells.length >= 3) {
      this.elementSynth.triggerAttackRelease(fifthNote, '4n', now + 0.14);
    }

    // 若為放射性元素，觸發蓋革計數音效模式
    this.setRadioactiveGeiger(element.radioactive);
  }

  async playHoverTick(z = 1) {
    if (!this.initialized || this.muted) return;
    const freq = 520 + (z % 24) * 22;
    this.uiSynth.triggerAttackRelease(freq, '32n');
  }

  async playCameraWhoosh() {
    if (!(await this.ensureStarted())) return;
    const Tone = window.Tone;
    const now = Tone.now();
    this.uiSynth.triggerAttackRelease('E5', '32n', now);
    this.uiSynth.triggerAttackRelease('A5', '16n', now + 0.06);
  }

  async playCharacterGreeting(pitchBase = 340) {
    if (!(await this.ensureStarted())) return;
    const Tone = window.Tone;
    const now = Tone.now();
    const intervals = [1, 1.25, 1.5, 1.33];
    intervals.forEach((mul, idx) => {
      this.voiceSynth.triggerAttackRelease(pitchBase * mul, '16n', now + idx * 0.09);
    });
  }

  async setBurnerActive(active, hasSpecialFlame = false) {
    if (!(await this.ensureStarted())) return;
    if (active && !this.burnerSoundOn) {
      this.flameFilter.frequency.value = hasSpecialFlame ? 620 : 380;
      this.flameNoise.start();
      this.burnerSoundOn = true;
    } else if (active && this.burnerSoundOn) {
      this.flameFilter.frequency.rampTo(hasSpecialFlame ? 640 : 380, 0.2);
    } else if (!active && this.burnerSoundOn) {
      this.flameNoise.stop();
      this.burnerSoundOn = false;
    }
  }

  async triggerBubbleBlip() {
    if (!this.initialized || this.muted) return;
    const freq = 180 + Math.random() * 260;
    this.bubbleSynth.triggerAttackRelease(freq, '32n');
  }

  async setCentrifugeActive(active) {
    if (!(await this.ensureStarted())) return;
    if (active && !this.centrifugeSoundOn) {
      this.centrifugeOsc.frequency.value = 95;
      this.centrifugeOsc.start();
      this.centrifugeOsc.frequency.rampTo(340, 1.5);
      this.centrifugeSoundOn = true;
    } else if (!active && this.centrifugeSoundOn) {
      this.centrifugeOsc.frequency.rampTo(80, 0.8);
      setTimeout(() => {
        if (!active && this.centrifugeSoundOn) {
          try { this.centrifugeOsc.stop(); } catch (_) {}
          this.centrifugeSoundOn = false;
        }
      }, 820);
    }
  }

  setRadioactiveGeiger(isRadioactive) {
    this.geigerActive = isRadioactive;
    if (this.geigerTimer) {
      clearInterval(this.geigerTimer);
      this.geigerTimer = null;
    }
    if (isRadioactive) {
      this.geigerTimer = setInterval(() => {
        if (!this.initialized || this.muted || !this.geigerActive) return;
        if (Math.random() < 0.72) {
          this.geigerNoise.triggerAttackRelease('64n');
        }
      }, 135);
    }
  }
}
