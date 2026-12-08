// The three screenshot scenes behind ?shot=start|play|end&seed=N. Each one builds a
// real match and stages it by hand — the play scene is a shot already in flight, the
// end scene is the whistle just blown — then the game renders that one true frame.

import { GOAL_WIDTH, PITCH } from './config.js';
import { makeMatch, STATE_FULLTIME, STATE_PLAY, STATE_TITLE } from './match.js';
import { makeRandom } from './random.js';
import { burstConfetti } from './render.js';

function stageStart(match) {
  match.state = STATE_TITLE;
  match.crowdHeat = 0.55;
}

function stagePlay(match) {
  const { world } = match;
  const midY = PITCH.y + PITCH.height / 2;
  match.state = STATE_PLAY;
  match.clock = 83; // 01:23 on the scoreboard clock
  world.teams.home.score = 2;
  world.teams.away.score = 1;
  match.crowdHeat = 0.85;

  const home = world.teams.home.players;
  const away = world.teams.away.players;
  const striker = home[4];
  const mid = home[3];
  const winger = home[2];
  // The striker has just let fly from the edge of the box, right side.
  striker.x = PITCH.x + PITCH.width * 0.76;
  striker.y = midY - 44;
  striker.face = 1;
  mid.x = PITCH.x + PITCH.width * 0.58;
  mid.y = midY + 30;
  winger.x = PITCH.x + PITCH.width * 0.66;
  winger.y = midY - 128;
  home[1].x = PITCH.x + PITCH.width * 0.4;
  home[1].y = midY - 70;
  // Two Tides defenders closing in, one sliding across the shot's lane.
  away[1].x = PITCH.x + PITCH.width * 0.83;
  away[1].y = midY - 6;
  away[2].x = PITCH.x + PITCH.width * 0.87;
  away[2].y = midY - 92;
  away[3].x = PITCH.x + PITCH.width * 0.7;
  away[3].y = midY + 66;
  away[4].x = PITCH.x + PITCH.width * 0.93;
  away[4].y = midY + 96;
  // Their keeper is mid-dive toward the top corner the ball is heading for.
  const keeper = away[0];
  keeper.x = PITCH.x + PITCH.width - 13;
  keeper.y = midY - GOAL_WIDTH / 2 + 16;

  const ball = world.ball;
  ball.owner = null;
  ball.x = striker.x + 30;
  ball.y = striker.y - 8;
  ball.vx = 585;
  ball.vy = -88;
  ball.z = 21;
  ball.vz = 130;
  ball.lastTouch = striker;
  match.controlled = striker;
  match.charge = 0;
}

function stageEnd(match) {
  const { world } = match;
  match.state = STATE_FULLTIME;
  match.clock = 180;
  world.teams.home.score = 3;
  world.teams.away.score = 2;
  match.crowdHeat = 1;
  match.lastScorer = world.teams.home.def;
  for (const player of world.teams.home.players) player.celebrate = 2;
  const rng = makeRandom(99);
  burstConfetti(rng, 130);
  const ball = world.ball;
  ball.owner = null;
  ball.x = PITCH.x + PITCH.width * 0.54;
  ball.y = PITCH.y + PITCH.height * 0.44;
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
}

export function buildShotScene(name, seed) {
  const match = makeMatch(seed);
  if (name === 'play') stagePlay(match);
  else if (name === 'end') stageEnd(match);
  else stageStart(match);
  return match;
}
