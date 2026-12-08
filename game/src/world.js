// The simulation itself: players and the ball, possession, tackles, the keeper's
// saves, and the lines of the pitch. It knows nothing of the score or the clock —
// it moves bodies, moves the ball and reports what happened as events.

import {
  BALL_FRICTION,
  BALL_RADIUS,
  DRIBBLE_SPEED,
  GOAL_DEPTH,
  GOAL_WIDTH,
  KEEPER_SPEED,
  PITCH,
  PLAYER_RADIUS,
  POSSESSION_RANGE,
  SPRINT_SPEED,
  TACKLE_RANGE,
  WALK_SPEED,
} from './config.js';
import { makeRandom } from './random.js';
import { allPlayers, makeTeams } from './teams.js';

export function makeWorld(seed) {
  return {
    rng: makeRandom(seed),
    teams: makeTeams(),
    ball: { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2, vx: 0, vy: 0, z: 0, vz: 0, owner: null, lastTouch: null, pressTime: 0 },
    events: [],
  };
}

export function centreSpot() {
  return { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2 };
}

export function goalCentre(attacks) {
  // The goal a side attacks: the Embers (attacks = 1) shoot at the right-hand goal.
  return {
    x: attacks === 1 ? PITCH.x + PITCH.width : PITCH.x,
    y: PITCH.y + PITCH.height / 2,
  };
}

export function resetPositions(world, kickingTeamDef) {
  for (const player of allPlayers(world.teams)) {
    player.x = player.home.x;
    player.y = player.home.y;
    player.vx = 0;
    player.vy = 0;
    player.stamina = Math.min(1, player.stamina + 0.35);
    player.tackleCooldown = 0;
    player.kickCooldown = 0;
    player.intent = { x: 0, y: 0, sprint: false };
  }
  const c = centreSpot();
  world.ball.x = c.x;
  world.ball.y = c.y;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.z = 0;
  world.ball.vz = 0;
  world.ball.pressTime = 0;
  // Kickoff goes to the kicking side's midfielder, standing on the centre spot.
  const taker = world.teams[kickingTeamDef === world.teams.home.def ? 'home' : 'away'].players[3];
  taker.x = c.x - taker.team.attacks * 14;
  taker.y = c.y;
  world.ball.owner = taker;
  world.ball.lastTouch = taker;
}

export function giveBall(world, player) {
  world.ball.owner = player;
  world.ball.lastTouch = player;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.z = 0;
  world.ball.vz = 0;
  world.ball.pressTime = 0;
}

export function passTo(world, from, target, speed) {
  const ball = world.ball;
  const dx = target.x - ball.x;
  const dy = target.y - ball.y;
  const dist = Math.max(1, Math.hypot(dx, dy));
  ball.owner = null;
  ball.vx = (dx / dist) * speed;
  ball.vy = (dy / dist) * speed;
  ball.z = 0;
  ball.vz = 0;
  ball.lastTouch = from;
  from.kickCooldown = 0.3;
  return dist / speed;
}

export function shootAt(world, from, target, power) {
  const ball = world.ball;
  const dx = target.x - ball.x;
  const dy = target.y - ball.y;
  const dist = Math.max(1, Math.hypot(dx, dy));
  const speed = 380 + power * 380;
  ball.owner = null;
  ball.vx = (dx / dist) * speed;
  ball.vy = (dy / dist) * speed;
  // A struck ball rises: its height over the ground is what the renderer lifts by,
  // and while it is up only a keeper can reach it.
  ball.z = 2;
  ball.vz = 190 + power * 190;
  ball.lastTouch = from;
  from.kickCooldown = 0.35;
}

function movePlayer(world, player, dt) {
  const intent = player.intent ?? { x: 0, y: 0, sprint: false };
  let speed = player.role === 'keeper' ? KEEPER_SPEED : WALK_SPEED;
  if (world.ball.owner === player) speed = DRIBBLE_SPEED;
  else if (intent.sprint && player.stamina > 0.05) speed = SPRINT_SPEED;
  const mag = Math.hypot(intent.x, intent.y);
  const nx = mag > 0 ? intent.x / mag : 0;
  const ny = mag > 0 ? intent.y / mag : 0;
  player.vx = nx * speed * Math.min(1, mag);
  player.vy = ny * speed * Math.min(1, mag);
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  if (mag > 0.1) player.face = player.vx >= 0 ? 1 : -1;
  if (intent.sprint && mag > 0.1 && world.ball.owner !== player) {
    player.stamina = Math.max(0, player.stamina - dt * 0.22);
  } else {
    player.stamina = Math.min(1, player.stamina + dt * 0.07);
  }
  // Keepers stay near their own line; everyone stays on the pitch and out of the nets.
  if (player.role === 'keeper') {
    const ownGoalX = player.team.attacks === 1 ? PITCH.x : PITCH.x + PITCH.width;
    const intoPitch = player.team.attacks === 1 ? 1 : -1;
    const near = ownGoalX - 4 * intoPitch;
    const far = ownGoalX + 34 * intoPitch;
    player.x = Math.min(Math.max(near, far), Math.max(Math.min(near, far), player.x));
  } else {
    player.x = Math.min(PITCH.x + PITCH.width - PLAYER_RADIUS * 0.4, Math.max(PITCH.x + PLAYER_RADIUS * 0.4, player.x));
  }
  player.y = Math.min(PITCH.y + PITCH.height - PLAYER_RADIUS * 0.4, Math.max(PITCH.y + PLAYER_RADIUS * 0.4, player.y));
  player.tackleCooldown = Math.max(0, player.tackleCooldown - dt);
  player.kickCooldown = Math.max(0, player.kickCooldown - dt);
  player.celebrate = Math.max(0, player.celebrate - dt);
}

function separatePlayers(world) {
  const players = allPlayers(world.teams);
  for (let i = 0; i < players.length; i += 1) {
    for (let j = i + 1; j < players.length; j += 1) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const min = PLAYER_RADIUS * 1.7;
      if (dist > 0.01 && dist < min) {
        const push = ((min - dist) / 2) * 0.7;
        const ux = dx / dist;
        const uy = dy / dist;
        a.x -= ux * push;
        a.y -= uy * push;
        b.x += ux * push;
        b.y += uy * push;
      }
    }
  }
}

function stepBall(world, dt) {
  const ball = world.ball;
  const events = world.events;
  if (ball.owner !== null) {
    const owner = ball.owner;
    // The ball rides just ahead of its owner, where their run is taking them.
    const ahead = PLAYER_RADIUS + BALL_RADIUS + 2;
    const mag = Math.hypot(owner.vx, owner.vy);
    const ux = mag > 4 ? owner.vx / mag : owner.face;
    const uy = mag > 4 ? owner.vy / mag : 0;
    ball.x = owner.x + ux * ahead;
    ball.y = owner.y + uy * ahead;
    ball.z = 0;
    ball.vz = 0;
    // Pressure: an opponent staying close for a beat wins the ball loose.
    let pressed = false;
    for (const other of allPlayers(world.teams)) {
      if (other.team === owner.team || other.role === 'keeper') continue;
      if (Math.hypot(other.x - owner.x, other.y - owner.y) < TACKLE_RANGE + 6 && other.tackleCooldown <= 0) pressed = true;
    }
    ball.pressTime = pressed ? ball.pressTime + dt : Math.max(0, ball.pressTime - dt * 2);
    if (ball.pressTime > 0.42) {
      ball.owner = null;
      ball.pressTime = 0;
      ball.vx = owner.face * 60 + world.rng.range(-30, 30);
      ball.vy = world.rng.range(-50, 50);
      events.push({ type: 'dispossessed', player: owner });
    }
    return;
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.z > 0 || ball.vz > 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 900 * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = ball.vz < -140 ? -ball.vz * 0.35 : 0;
    }
  }
  const keep = Math.pow(BALL_FRICTION, dt);
  ball.vx *= keep;
  ball.vy *= keep;

  // A keeper's save: a ball flying at their goal, close enough to reach, is parried.
  if (ball.z > 3) {
    for (const team of [world.teams.home, world.teams.away]) {
      const keeper = team.players[0];
      // The keeper guards the goal on their own side: the side attacking right keeps
      // the left-hand goal, so a ball flying left is the one coming at them.
      const towardThem = (keeper.team.attacks === 1 && ball.vx < -120) || (keeper.team.attacks === -1 && ball.vx > 120);
      if (!towardThem) continue;
      if (Math.hypot(keeper.x - ball.x, keeper.y - ball.y) < 30) {
        ball.vx = -ball.vx * 0.35 + world.rng.range(-40, 40);
        ball.vy = ball.vy * -0.4 + world.rng.range(-90, 90);
        ball.z = 0;
        ball.vz = 0;
        ball.lastTouch = keeper;
        events.push({ type: 'save', keeper });
      }
    }
  }

  // Possession: the first player to reach a grounded loose ball takes it.
  if (ball.z <= 3 && Math.hypot(ball.vx, ball.vy) < 320) {
    let best = null;
    let bestDist = POSSESSION_RANGE + 6;
    for (const player of allPlayers(world.teams)) {
      if (player.kickCooldown > 0) continue;
      const d = Math.hypot(player.x - ball.x, player.y - ball.y);
      if (d < bestDist) {
        best = player;
        bestDist = d;
      }
    }
    if (best !== null) {
      ball.owner = best;
      ball.lastTouch = best;
      ball.vx = 0;
      ball.vy = 0;
      events.push({ type: 'possession', player: best });
    }
  }

  // The lines. Goals first, then the rest of the boundary.
  const midY = PITCH.y + PITCH.height / 2;
  const inMouth = Math.abs(ball.y - midY) < GOAL_WIDTH / 2;
  if (ball.x < PITCH.x - GOAL_DEPTH || ball.x > PITCH.x + PITCH.width + GOAL_DEPTH) {
    ball.vx = 0;
    ball.vy = 0;
  }
  if (ball.x < PITCH.x && inMouth && ball.crossed !== 'left') {
    ball.crossed = 'left';
    events.push({ type: 'goal', scoringTeam: world.teams.away.def });
  } else if (ball.x > PITCH.x + PITCH.width && inMouth && ball.crossed !== 'right') {
    ball.crossed = 'right';
    events.push({ type: 'goal', scoringTeam: world.teams.home.def });
  } else if ((ball.x < PITCH.x && !inMouth) || (ball.x > PITCH.x + PITCH.width && !inMouth)) {
    const leftSide = ball.x < PITCH.x;
    const defending = leftSide ? world.teams.home : world.teams.away;
    const attacking = leftSide ? world.teams.away : world.teams.home;
    const byDefender = ball.lastTouch !== null && ball.lastTouch.team === defending.def;
    events.push({
      type: byDefender ? 'corner' : 'goalkick',
      team: (byDefender ? attacking : defending).def,
      x: leftSide ? PITCH.x : PITCH.x + PITCH.width,
      y: ball.y < midY ? PITCH.y + 14 : PITCH.y + PITCH.height - 14,
    });
    ball.x = leftSide ? PITCH.x + 2 : PITCH.x + PITCH.width - 2;
    ball.vx = 0;
    ball.vy = 0;
  }
  if (ball.y < PITCH.y || ball.y > PITCH.y + PITCH.height) {
    const topSide = ball.y < PITCH.y;
    const other = ball.lastTouch !== null && ball.lastTouch.team === world.teams.home.def ? world.teams.away : world.teams.home;
    events.push({
      type: 'throwin',
      team: other.def,
      x: Math.min(PITCH.x + PITCH.width - 8, Math.max(PITCH.x + 8, ball.x)),
      y: topSide ? PITCH.y + 4 : PITCH.y + PITCH.height - 4,
    });
    ball.y = topSide ? PITCH.y + 2 : PITCH.y + PITCH.height - 2;
    ball.vx = 0;
    ball.vy = 0;
  }
}

export function stepWorld(world, dt) {
  world.events.length = 0;
  for (const player of allPlayers(world.teams)) movePlayer(world, player, dt);
  separatePlayers(world);
  stepBall(world, dt);
  if (world.ball.x > PITCH.x && world.ball.x < PITCH.x + PITCH.width) world.ball.crossed = null;
  return world.events;
}
