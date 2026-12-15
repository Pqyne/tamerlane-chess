class SoundFX {
  constructor() {
    this.muted = false;
    this.ctx = null;
    this.sounds = {};
    if (typeof Audio !== 'undefined') {
      this.sounds = {
        move: new Audio('assets/sounds/Move.mp3'),
        capture: new Audio('assets/sounds/Capture.mp3'),
        gameover: new Audio('assets/sounds/GenericNotify.mp3')
      };
    }
  }

  ensureCtx() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  playFile(key, fallbackFn) {
    if (this.muted) return;
    const base = this.sounds[key];
    if (base) {
      try {
        const audio = base.cloneNode();
        audio.volume = 0.85;
        const p = audio.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => fallbackFn && fallbackFn());
        }
        return;
      } catch {
        // fallback below
      }
    }
    if (fallbackFn) fallbackFn();
  }

  playMove() {
    this.playFile('move');
  }

  playCapture() {
    this.playFile('capture');
  }

  playCheck() {
    if (this.muted) return;
    this.ensureCtx();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(587.33, now);
    osc.frequency.exponentialRampToValueAtTime(440, now + 0.14);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  playGameOver() {
    this.playFile('gameover');
  }
}

export const soundFX = new SoundFX();
