import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game, median, rank } from '../src/game.js';

const calm = { pulse: 70, happy: 0, blink: false };

function startedGame(config) {
  const g = new Game({ calibrateMs: 1000, stareMaxMs: 1000, straightMs: 1000, promptEveryMs: 250, ...config });
  g.start(0);
  return g;
}

test('median handles odd, even and empty input', () => {
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([1, 2, 3, 4]), 2.5);
  assert.equal(median([]), null);
});

test('calibration sets the resting pulse baseline', () => {
  const g = startedGame();
  g.update(500, { ...calm, pulse: 68 });
  g.update(900, { ...calm, pulse: 72 });
  const events = g.update(1000, { ...calm, pulse: 70 });
  assert.equal(g.baseline, 70);
  assert.deepEqual(events, [{ type: 'phase', phase: 'stare' }]);
});

test('no pulse during calibration disables the cool score', () => {
  const g = startedGame();
  g.update(1000, { ...calm, pulse: null });
  g.update(2000, { ...calm, pulse: null });
  g.update(3000, { ...calm, pulse: null });
  assert.equal(g.phase, 'results');
  assert.equal(g.score().cool, null);
});

test('a blink ends the staring contest early', () => {
  const g = startedGame();
  g.update(1000, calm);
  const events = g.update(1400, { ...calm, blink: true });
  assert.equal(g.phase, 'straight');
  assert.equal(g.stareMs, 400);
  assert.ok(events.some((e) => e.type === 'blinked'));
});

test('a held laugh counts once; three laughs end the round', () => {
  const g = startedGame({ straightMs: 60_000 });
  g.update(1000, calm);
  g.update(2000, calm); // stare round ends at its time limit
  assert.equal(g.phase, 'straight');

  g.update(2100, { ...calm, happy: 90 });
  g.update(2200, { ...calm, happy: 90 });
  assert.equal(g.strikes, 1);

  g.update(2300, calm);
  g.update(2400, { ...calm, happy: 90 });
  g.update(2500, calm);
  g.update(2600, { ...calm, happy: 90 });
  assert.equal(g.strikes, 3);
  assert.equal(g.phase, 'results');
  assert.equal(g.survivedMs, 600);
});

test('pulse above resting + margin counts as hot time', () => {
  const g = startedGame({ coolMarginBpm: 8 });
  g.update(1000, calm); // baseline 70
  g.update(1500, { ...calm, pulse: 75 }); // cool
  g.update(2000, { ...calm, pulse: 90 }); // hot (stare ends here)
  assert.equal(g.coolMs, 500);
  assert.equal(g.hotMs, 500);
});

test('a perfect run scores the maximum', () => {
  const g = new Game();
  g.start(0);
  g.update(20_000, calm);
  g.update(50_000, calm);
  g.update(95_000, calm);
  const s = g.score();
  assert.deepEqual(s, { stare: 300, straight: 225, cool: 300, total: 825, rank: 'Stone Cold' });
});

test('rank thresholds', () => {
  assert.equal(rank(0), 'Open Book');
  assert.equal(rank(300), 'Cracking Up');
  assert.equal(rank(500), 'Poker Pro');
});
