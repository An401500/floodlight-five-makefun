// FLOODLIGHT FIVE — the boot and the loop. One canvas, a fixed-step simulation, and
// the sounds the match asks for. With ?shot=start|play|end it renders a single staged
// frame instead, which is how the entry's screenshots are taken.

import { makeInput } from './input.js';
import { makeMatch, STATE_FULLTIME, STATE_TITLE, startMatch, updateMatch } from './match.js';
import { burstConfetti, drawScene } from './render.js';
import { buildShotScene } from './shots.js';
import { sound, unlockAudio } from './sound.js';
import { makeRandom } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') ?? '1') || 1;

if (shotName !== null) {
  document.body.classList.add('shot');
  const match = buildShotScene(shotName, seed);
  drawScene(ctx, match, 0.45, 1.35);
} else {
  const input = makeInput(canvas);
  let match = makeMatch((Date.now() % 100000) + 7);
  const confettiRng = makeRandom(4242);
  let last = performance.now();
  let accumulator = 0;
  const STEP = 1 / 60;

  const startIfReady = () => {
    if (match.state === STATE_TITLE || match.state === STATE_FULLTIME) {
      match = makeMatch((Date.now() % 100000) + 7);
      startMatch(match);
    }
  };
  window.addEventListener('keydown', (event) => {
    unlockAudio();
    if (event.code === 'Enter') startIfReady();
    if (event.code === 'KeyP' && match.state !== STATE_TITLE && match.state !== STATE_FULLTIME) {
      match.paused = !match.paused;
    }
  });
  canvas.addEventListener('mousedown', () => {
    unlockAudio();
    startIfReady();
  });

  const playFx = () => {
    for (const fx of match.fx) {
      if (fx === 'kick') sound.kick(0.6);
      else if (fx === 'whistle') sound.whistle(1);
      else if (fx === 'goal-home') {
        sound.cheer();
        burstConfetti(confettiRng, 110);
      } else if (fx === 'goal-away') {
        sound.groan();
        burstConfetti(confettiRng, 40);
      } else if (fx === 'save') sound.click();
      else if (fx === 'fulltime') {
        sound.whistle(3);
        if (match.world.teams.home.score > match.world.teams.away.score) {
          sound.cheer();
          burstConfetti(confettiRng, 130);
        }
      }
    }
    match.fx.length = 0;
  };

  const frame = (now) => {
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    accumulator += elapsed;
    while (accumulator >= STEP) {
      updateMatch(match, input, STEP);
      playFx();
      accumulator -= STEP;
    }
    input.endFrame();
    drawScene(ctx, match, elapsed, now / 1000);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
