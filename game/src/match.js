// The match itself: the whistle-to-whistle state machine around the simulation —
// title, kickoff, open play, a goal and its celebration, dead-ball restarts, the
// clock, and everything the human's keys and mouse do to their player.

import {
  DEAD_BALL_PAUSE,
  GOAL_CELEBRATION,
  GOAL_WIDTH,
  KICKOFF_FREEZE,
  MATCH_SECONDS,
  PASS_SPEED,
  PITCH,
} from './config.js';
import { decideIntents, nearestOutfield } from './ai.js';
import { allPlayers } from './teams.js';
import { giveBall, goalCentre, makeWorld, passTo, resetPositions, shootAt, stepWorld } from './world.js';

export const STATE_TITLE = 'title';
export const STATE_KICKOFF = 'kickoff';
export const STATE_PLAY = 'play';
export const STATE_GOAL = 'goal';
export const STATE_DEAD = 'deadball';
export const STATE_FULLTIME = 'fulltime';

export function makeMatch(seed) {
  const world = makeWorld(seed);
  resetPositions(world, world.teams.home.def);
  return {
    world,
    state: STATE_TITLE,
    stateTime: 0,
    clock: 0,
    paused: false,
    controlled: null,
    charge: 0,
    charging: false,
    tackleCooldown: 0,
    restart: null,
    lastScorer: null,
    crowdHeat: 0.25,
    fx: [],
  };
}

export function startMatch(match) {
  const { world } = match;
  world.teams.home.score = 0;
  world.teams.away.score = 0;
  match.clock = 0;
  match.lastScorer = null;
  resetPositions(world, world.teams.home.def);
  match.state = STATE_KICKOFF;
  match.stateTime = KICKOFF_FREEZE;
  match.fx.push('whistle');
}

function teamOf(world, def) {
  return def === world.teams.home.def ? world.teams.home : world.teams.away;
}

function pickControlled(match) {
  const { world } = match;
  const ball = world.ball;
  if (ball.owner !== null && ball.owner.team === world.teams.home.def) {
    match.controlled = ball.owner;
    return;
  }
  const nearest = nearestOutfield(world, world.teams.home.def);
  if (match.controlled === null || match.controlled.role === 'keeper' || match.controlled.team !== world.teams.home.def) {
    match.controlled = nearest;
    return;
  }
  // Keep the current player unless someone else is clearly closer to the ball.
  const current = Math.hypot(match.controlled.x - ball.x, match.controlled.y - ball.y);
  const challenger = Math.hypot(nearest.x - ball.x, nearest.y - ball.y);
  if (challenger < current * 0.62) match.controlled = nearest;
}

function aimPoint(match, input) {
  // The mouse aims where it points; without it, the attacked goal is the aim.
  if (input.mouse.x > 0 || input.mouse.y > 0) return { x: input.mouse.x, y: input.mouse.y };
  return goalCentre(match.world.teams.home.def.attacks);
}

function humanPass(match, input) {
  const { world } = match;
  const me = match.controlled;
  const aim = aimPoint(match, input);
  let best = null;
  let bestScore = -Infinity;
  for (const mate of world.teams.home.players) {
    if (mate === me || mate.role === 'keeper') continue;
    const dx = mate.x - me.x;
    const dy = mate.y - me.y;
    const dist = Math.hypot(dx, dy);
    const ax = aim.x - me.x;
    const ay = aim.y - me.y;
    const align = (dx * ax + dy * ay) / Math.max(1, dist * Math.hypot(ax, ay));
    const score = align * 2 - dist * 0.0012;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  if (best !== null) {
    passTo(world, me, { x: best.x + best.vx * 0.22, y: best.y + best.vy * 0.22 }, PASS_SPEED);
    match.fx.push('kick');
  }
}

function humanShoot(match, input, power) {
  const { world } = match;
  const me = match.controlled;
  const goal = goalCentre(world.teams.home.def.attacks);
  let target;
  if (input.mouse.x > 0 || input.mouse.y > 0) {
    target = { x: goal.x, y: Math.min(goal.y + GOAL_WIDTH / 2 - 8, Math.max(goal.y - GOAL_WIDTH / 2 + 8, input.mouse.y)) };
  } else {
    target = { x: goal.x, y: goal.y + input.moveY() * GOAL_WIDTH * 0.32 };
  }
  shootAt(world, me, target, 0.25 + power * 0.75);
  match.fx.push('kick');
}

function humanControl(match, input, dt) {
  const { world } = match;
  const me = match.controlled;
  if (me === null) return;
  me.intent = { x: input.moveX(), y: input.moveY(), sprint: input.sprinting() };
  match.tackleCooldown = Math.max(0, match.tackleCooldown - dt);
  const hasBall = world.ball.owner === me;

  const mouseHeld = input.mouse.down;
  const shootHeld = input.keys.has('Space') || input.keys.has('KeyK') || mouseHeld;
  if (hasBall && shootHeld) {
    match.charging = true;
    match.charge = Math.min(1, match.charge + dt / 0.65);
  } else if (hasBall && match.charging) {
    // A tap is a pass along the aim; a real hold is a shot.
    if (match.charge < 0.18) humanPass(match, input);
    else humanShoot(match, input, match.charge);
    match.charging = false;
    match.charge = 0;
  } else {
    match.charging = false;
    match.charge = 0;
  }

  if (hasBall && (input.takePress('KeyJ') || input.takePress('KeyZ'))) humanPass(match, input);

  // A lunge: the action key, close to the carrier, with the cooldown ready.
  if (!hasBall && (input.takePress('KeyJ') || input.takePress('KeyK') || input.takePress('Space'))) {
    const carrier = world.ball.owner;
    if (carrier !== null && carrier.team !== me.team && match.tackleCooldown <= 0) {
      if (Math.hypot(carrier.x - me.x, carrier.y - me.y) < 30) {
        giveBall(world, me);
        carrier.kickCooldown = 0.5;
        match.fx.push('kick');
      }
      match.tackleCooldown = 0.8;
    }
  }
}

function walkToShape(match) {
  const { world } = match;
  for (const player of allPlayers(world.teams)) {
    const dx = player.home.x - player.x;
    const dy = player.home.y - player.y;
    player.intent = Math.hypot(dx, dy) < 8 ? { x: 0, y: 0, sprint: false } : { x: dx, y: dy, sprint: false };
  }
}

function beginRestart(match) {
  const { world } = match;
  const restart = match.restart;
  if (restart === null) return;
  const team = teamOf(world, restart.team);
  if (restart.type === 'goalkick') {
    const keeper = team.players[0];
    world.ball.x = keeper.x;
    world.ball.y = keeper.y;
    giveBall(world, keeper);
  } else {
    world.ball.x = restart.x;
    world.ball.y = restart.y;
    world.ball.vx = 0;
    world.ball.vy = 0;
    let best = null;
    let bestDist = Infinity;
    for (const player of team.players) {
      if (player.role === 'keeper') continue;
      const d = Math.hypot(player.x - restart.x, player.y - restart.y);
      if (d < bestDist) {
        bestDist = d;
        best = player;
      }
    }
    if (best !== null) {
      best.x = restart.x - best.team.attacks * 6;
      best.y = restart.y;
      giveBall(world, best);
    }
  }
  match.restart = null;
  match.state = STATE_PLAY;
}

function handleEvents(match) {
  const { world } = match;
  for (const event of world.events) {
    if (event.type === 'goal') {
      const scoring = teamOf(world, event.scoringTeam);
      scoring.score += 1;
      match.lastScorer = event.scoringTeam;
      match.state = STATE_GOAL;
      match.stateTime = GOAL_CELEBRATION;
      match.crowdHeat = 1;
      for (const player of scoring.players) player.celebrate = GOAL_CELEBRATION;
      match.fx.push(event.scoringTeam === world.teams.home.def ? 'goal-home' : 'goal-away');
    } else if (event.type === 'save') {
      match.crowdHeat = Math.min(1, match.crowdHeat + 0.35);
      match.fx.push('save');
    } else if (event.type === 'throwin' || event.type === 'corner' || event.type === 'goalkick') {
      if (match.state === STATE_PLAY) {
        match.state = STATE_DEAD;
        match.stateTime = DEAD_BALL_PAUSE;
        match.restart = event;
      }
    }
  }
}

export function updateMatch(match, input, dt) {
  const { world } = match;
  match.crowdHeat = Math.max(0.22, match.crowdHeat - dt * 0.12);
  if (match.paused) return;

  if (match.state === STATE_TITLE || match.state === STATE_FULLTIME) {
    walkToShape(match);
    stepWorld(world, dt);
    world.ball.owner = null; // the ball rests on the centre spot behind the panels
    const c = { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2 };
    world.ball.x = c.x;
    world.ball.y = c.y;
    return;
  }

  if (match.state === STATE_KICKOFF || match.state === STATE_GOAL || match.state === STATE_DEAD) {
    match.stateTime -= dt;
    walkToShape(match);
    if (world.ball.owner !== null) world.ball.owner.intent = { x: 0, y: 0, sprint: false };
    stepWorld(world, dt);
    if (match.stateTime > 0) return;
    if (match.state === STATE_KICKOFF) {
      match.state = STATE_PLAY;
    } else if (match.state === STATE_GOAL) {
      // The side that conceded kicks off.
      const conceding = match.lastScorer === world.teams.home.def ? world.teams.away.def : world.teams.home.def;
      resetPositions(world, conceding);
      match.state = STATE_KICKOFF;
      match.stateTime = KICKOFF_FREEZE;
      match.fx.push('whistle');
    } else if (match.state === STATE_DEAD) {
      beginRestart(match);
    }
    return;
  }

  // Open play.
  match.clock += dt;
  if (match.clock >= MATCH_SECONDS) {
    match.state = STATE_FULLTIME;
    match.fx.push('fulltime');
    return;
  }
  pickControlled(match);
  decideIntents(world, dt, match.controlled);
  humanControl(match, input, dt);
  const wasOwned = world.ball.owner !== null;
  stepWorld(world, dt);
  if (wasOwned && world.ball.owner === null && Math.hypot(world.ball.vx, world.ball.vy) > 330) match.fx.push('kick');
  handleEvents(match);
}
