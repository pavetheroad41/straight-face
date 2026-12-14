// Pure game logic: no DOM, no SDK. Driven by update(now, snapshot) every frame.
// snapshot: { pulse: number|null, happy: 0-100, blink: boolean }

export const DEFAULTS = {
  calibrateMs: 20_000,
  stareMaxMs: 30_000,
  straightMs: 45_000,
  promptEveryMs: 5_000,
  laughOn: 60, // HAPPY confidence that counts as a laugh
  laughOff: 40, // must drop below this before the next laugh counts
  maxStrikes: 3,
  coolMarginBpm: 8,
};

export function median(values) {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export function rank(total) {
  if (total >= 700) return 'Stone Cold';
  if (total >= 500) return 'Poker Pro';
  if (total >= 300) return 'Cracking Up';
  return 'Open Book';
}

export class Game {
  constructor(config = {}) {
    this.cfg = { ...DEFAULTS, ...config };
    this.phase = 'idle';
  }

  start(now) {
    Object.assign(this, {
      calibration: [],
      baseline: null,
      stareMs: 0,
      blinked: false,
      strikes: 0,
      survivedMs: 0,
      laughing: false,
      coolMs: 0,
      hotMs: 0,
      prompt: -1,
      lastNow: now,
    });
    this.#enter('calibrate', now);
  }

  elapsed(now) {
    return now - this.phaseStart;
  }

  remaining(now) {
    const total = { calibrate: this.cfg.calibrateMs, stare: this.cfg.stareMaxMs, straight: this.cfg.straightMs }[this.phase];
    return total ? Math.max(0, total - this.elapsed(now)) : 0;
  }

  update(now, s) {
    const events = [];
    const dt = now - this.lastNow;
    this.lastNow = now;
    const t = this.elapsed(now);

    if (this.phase === 'calibrate') {
      if (s.pulse != null) this.calibration.push(s.pulse);
      if (t >= this.cfg.calibrateMs) {
        this.baseline = median(this.calibration);
        this.#enter('stare', now, events);
      }
      return events;
    }

    if (this.phase === 'stare' || this.phase === 'straight') this.#trackCool(s.pulse, dt);

    if (this.phase === 'stare') {
      if (s.blink || t >= this.cfg.stareMaxMs) {
        this.stareMs = Math.min(t, this.cfg.stareMaxMs);
        this.blinked = !!s.blink;
        events.push({ type: this.blinked ? 'blinked' : 'stareWon' });
        this.#enter('straight', now, events);
      }
      return events;
    }

    if (this.phase === 'straight') {
      const prompt = Math.floor(t / this.cfg.promptEveryMs);
      if (prompt !== this.prompt) {
        this.prompt = prompt;
        events.push({ type: 'prompt', index: prompt });
      }
      if (!this.laughing && s.happy >= this.cfg.laughOn) {
        this.laughing = true;
        this.strikes++;
        events.push({ type: 'strike', strikes: this.strikes });
      } else if (this.laughing && s.happy < this.cfg.laughOff) {
        this.laughing = false;
      }
      if (this.strikes >= this.cfg.maxStrikes || t >= this.cfg.straightMs) {
        this.survivedMs = Math.min(t, this.cfg.straightMs);
        this.#enter('results', now, events);
      }
    }
    return events;
  }

  score() {
    const stare = Math.round((this.stareMs / 1000) * 10);
    const straight = Math.max(0, Math.round((this.survivedMs / 1000) * 5) - this.strikes * 25);
    const measured = this.coolMs + this.hotMs;
    const cool = this.baseline != null && measured > 0 ? Math.round((300 * this.coolMs) / measured) : null;
    const total = stare + straight + (cool ?? 0);
    return { stare, straight, cool, total, rank: rank(total) };
  }

  #trackCool(pulse, dt) {
    if (this.baseline == null || pulse == null) return;
    if (pulse <= this.baseline + this.cfg.coolMarginBpm) this.coolMs += dt;
    else this.hotMs += dt;
  }

  #enter(phase, now, events) {
    this.phase = phase;
    this.phaseStart = now;
    events?.push({ type: 'phase', phase });
  }
}
