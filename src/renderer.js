import { SmartSpectraErrorCode } from '@smartspectra/node-sdk/renderer';
import { Game } from './game.js';
import { PROMPTS } from './prompts.js';
import { createKeyboardSource } from './signals/keyboard.js';
import { createCameraSource } from './signals/camera.js';

/* global __API_KEY__ */
const API_KEY = __API_KEY__;

const $ = (id) => document.getElementById(id);

const PHASES = {
  calibrate: ['Get comfortable', 'Sit still and relax. We are measuring your resting pulse.'],
  stare: ['Staring contest', "Don't blink! Hold it for 30 seconds to max this round."],
  straight: ['Keep a straight face', "Read the screen. Don't laugh. Three laughs and you're out."],
};

const ERRORS = {
  [SmartSpectraErrorCode.kAuthenticationFailed]: 'The API key was rejected. Check SMARTSPECTRA_API_KEY in .env.',
  [SmartSpectraErrorCode.kCreditExhausted]: 'Your Presage account is out of credits.',
  [SmartSpectraErrorCode.kMetricNotAuthorized]: 'Your API key is not enabled for pulse, blink or expression metrics.',
  [SmartSpectraErrorCode.kInputUnavailable]: 'The camera is unavailable. Close other apps using it and try again.',
};

let source = null;
let game = null;
let raf = 0;
let promptOrder = [];

function show(screen) {
  for (const id of ['intro', 'play', 'results']) $(id).classList.toggle('hidden', id !== screen);
}

if (!API_KEY) {
  $('play-camera').disabled = true;
  $('intro-note').textContent =
    'No API key found. Add SMARTSPECTRA_API_KEY to .env and restart, or practice with the keyboard.';
}

$('play-camera').onclick = () => play('camera');
$('play-keyboard').onclick = () => play('keyboard');
$('quit').onclick = () => end(false);
$('again').onclick = () => show('intro');

async function play(mode) {
  $('intro-note').textContent = '';
  show('play');
  $('keys').classList.toggle('hidden', mode !== 'keyboard');
  $('video').classList.toggle('hidden', mode !== 'camera');
  $('prompt').classList.add('hidden');

  source =
    mode === 'camera'
      ? createCameraSource({ apiKey: API_KEY, telemetry: $('telemetry').checked, video: $('video'), onError })
      : createKeyboardSource();

  try {
    await source.start();
  } catch (err) {
    onError({ code: err.code, message: err.message });
    return;
  }

  promptOrder = shuffle(PROMPTS.map((_, i) => i));
  game = new Game();
  game.start(performance.now());
  setPhase('calibrate');
  raf = requestAnimationFrame(loop);
}

function loop() {
  if (!source) return;
  const now = performance.now();
  const snap = source.read();
  const events = game.update(now, snap);
  render(events, now, snap);
  if (game.phase === 'results') end(true);
  else raf = requestAnimationFrame(loop);
}

function render(events, now, snap) {
  for (const e of events) {
    if (e.type === 'phase' && PHASES[e.phase]) setPhase(e.phase);
    if (e.type === 'prompt') showPrompt(promptOrder[e.index % promptOrder.length]);
    if (e.type === 'strike') flash('LAUGH!');
    if (e.type === 'blinked') flash('BLINK!');
  }

  const duration = { calibrate: game.cfg.calibrateMs, stare: game.cfg.stareMaxMs, straight: game.cfg.straightMs }[game.phase];
  if (duration) $('timer-bar').style.width = `${(100 * game.remaining(now)) / duration}%`;

  const hot = game.baseline != null && snap.pulse != null && snap.pulse > game.baseline + game.cfg.coolMarginBpm;
  $('pulse').textContent = snap.pulse != null ? `${Math.round(snap.pulse)} bpm` : 'measuring…';
  $('pulse').classList.toggle('hot', hot);
  $('baseline').textContent = game.baseline != null ? `${Math.round(game.baseline)} bpm` : '–';
  $('strikes').textContent = `${game.strikes} / ${game.cfg.maxStrikes}`;
  $('hint').textContent = snap.face ? snap.hint : 'Face the camera';
}

function setPhase(phase) {
  const [title, help] = PHASES[phase];
  $('phase-title').textContent = title;
  $('phase-help').textContent = help;
  if (phase !== 'straight') $('prompt').classList.add('hidden');
}

function showPrompt(i) {
  $('prompt-emoji').textContent = PROMPTS[i].emoji;
  $('prompt-text').textContent = PROMPTS[i].text;
  const el = $('prompt');
  el.classList.remove('hidden', 'pop');
  void el.offsetWidth; // restart the animation
  el.classList.add('pop');
}

function flash(text) {
  const el = $('flash');
  el.textContent = text;
  el.classList.remove('on');
  void el.offsetWidth;
  el.classList.add('on');
}

async function end(finished) {
  cancelAnimationFrame(raf);
  const s = source;
  source = null;
  await s?.stop().catch(() => {});
  if (!finished) return show('intro');

  const r = game.score();
  $('rank').textContent = r.rank;
  $('r-stare').textContent = `${(game.stareMs / 1000).toFixed(1)}s ${game.blinked ? '' : '(never blinked!)'}`;
  $('r-stare-pts').textContent = r.stare;
  $('r-straight').textContent = `${(game.survivedMs / 1000).toFixed(0)}s, ${game.strikes} laugh${game.strikes === 1 ? '' : 's'}`;
  $('r-straight-pts').textContent = r.straight;
  $('r-cool').textContent =
    r.cool == null ? 'Pulse not available' : `Stayed near resting pulse ${Math.round(r.cool / 3)}% of the time`;
  $('r-cool-pts').textContent = r.cool ?? 0;
  $('r-total').textContent = r.total;
  show('results');
}

function onError({ code, message }) {
  console.error('SmartSpectra error', code, message);
  end(false);
  $('intro-note').textContent = ERRORS[code] ?? `Something went wrong: ${message}`;
}

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
