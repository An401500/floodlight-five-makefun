// The football brains: every player who is not holding the human's controls gets
// their intent here — keepers track the ball, defenders step to the carrier, the
// carrier dribbles, passes under pressure and shoots when the goal is close.

import { GOAL_WIDTH, PASS_SPEED, PITCH } from './config.js';
import { allPlayers, opponentsOf } from './teams.js';
import { goalCentre, passTo, shootAt } from './world.js';

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function nearestOpponent(world, player) {
  const foes = opponentsOf(world.teams, player.team).players;
  let best = null;
  let bestDist = Infinity;
  for (const foe of foes) {
    const d = distance(player, foe);
    if (d < bestDist) {
      best = foe;
      bestDist = d;
    }
  }
  return { foe: best, dist: bestDist };
}

function moveIntent(player, tx, ty, sprint = false, slowNear = 6) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  if (d < slowNear) {
    player.intent = { x: 0, y: 0, sprint: false };
    return;
  }
  const scale = d < 30 ? d / 30 : 1;
  player.intent = { x: dx * scale, y: dy * scale, sprint };
}

function bestPassTarget(world, carrier) {
  const goal = goalCentre(carrier.team.attacks);
  let best = null;
  let bestScore = -Infinity;
  const squad = (carrier.team === world.teams.home.def ? world.teams.home : world.teams.away).players;
  for (const mate of squad) {
    if (mate === carrier || mate.role === 'keeper') continue;
    const { dist: pressure } = nearestOpponent(world, mate);
    const forward = (goal.x - mate.x) * carrier.team.attacks * -1; // distance still to run at the goal
    const openness = Math.min(pressure, 120);
    const score = openness - forward * 0.15 - distance(carrier, mate) * 0.12;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

function carrierDecides(world, carrier, dt) {
  carrier.aiCooldown = Math.max(0, (carrier.aiCooldown ?? 0) - dt);
  const goal = goalCentre(carrier.team.attacks);
  const toGoal = distance(carrier, goal);
  const { foe, dist: pressure } = nearestOpponent(world, carrier);
  // Dribble toward the goal, bending away from whoever is closest.
  let tx = goal.x;
  let ty = goal.y + (carrier.y < goal.y ? 26 : -26);
  if (foe && pressure < 90) {
    ty = carrier.y + (carrier.y < foe.y ? -70 : 70);
    tx = carrier.x + carrier.team.attacks * 120;
  }
  moveIntent(carrier, tx, ty, pressure < 70);
  if (carrier.aiCooldown > 0) return;
  if (toGoal < 215) {
    const corner = world.rng.range(0.25, 0.75);
    shootAt(world, carrier, { x: goal.x, y: goal.y + (corner - 0.5) * GOAL_WIDTH * 0.8 }, world.rng.range(0.55, 0.95));
    carrier.aiCooldown = 0.6;
  } else if (pressure < 58 || world.rng.chance(0.008)) {
    const target = bestPassTarget(world, carrier);
    if (target !== null) {
      const lead = { x: target.x + target.vx * 0.25, y: target.y + target.vy * 0.25 };
      passTo(world, carrier, lead, PASS_SPEED);
      carrier.aiCooldown = 0.5;
    }
  }
}

function keeperDecides(world, keeper, dt) {
  const ball = world.ball;
  const ownGoalX = keeper.team.attacks === 1 ? PITCH.x : PITCH.x + PITCH.width;
  const intoPitch = keeper.team.attacks === 1 ? 1 : -1;
  if (ball.owner === keeper) {
    keeper.intent = { x: 0, y: 0, sprint: false };
    keeper.aiCooldown = Math.max(0, (keeper.aiCooldown ?? 0) - dt);
    if (keeper.aiCooldown <= 0) {
      const squad = (keeper.team === world.teams.home.def ? world.teams.home : world.teams.away).players;
      const target = squad[world.rng.int(2, 4)];
      passTo(world, keeper, { x: target.x, y: target.y }, PASS_SPEED + 60);
      keeper.aiCooldown = 0.8;
    }
    return;
  }
  keeper.aiCooldown = 0.4; // a keeper who gathers the ball holds it a beat before punting
  const midY = PITCH.y + PITCH.height / 2;
  const ty = Math.min(midY + GOAL_WIDTH / 2 + 14, Math.max(midY - GOAL_WIDTH / 2 - 14, ball.y));
  const tx = ownGoalX + intoPitch * (ball.x === ownGoalX ? 12 : 14);
  moveIntent(keeper, tx, ty, false, 2);
}

export function decideIntents(world, dt, humanPlayer) {
  const ball = world.ball;
  const players = allPlayers(world.teams);
  // Who presses: the closest outfield player of the side without the ball.
  let presser = null;
  if (ball.owner !== null) {
    let bestDist = Infinity;
    for (const player of players) {
      if (player.team === ball.owner.team || player.role === 'keeper') continue;
      const d = distance(player, ball.owner);
      if (d < bestDist) {
        bestDist = d;
        presser = player;
      }
    }
  }
  // Who chases a loose ball: the closest of each side.
  const chasers = new Set();
  if (ball.owner === null && ball.z <= 3) {
    for (const team of [world.teams.home, world.teams.away]) {
      let best = null;
      let bestDist = Infinity;
      for (const player of team.players) {
        if (player.role === 'keeper') continue;
        const d = distance(player, ball);
        if (d < bestDist) {
          bestDist = d;
          best = player;
        }
      }
      if (best !== null) chasers.add(best);
    }
  }

  const centreX = PITCH.x + PITCH.width / 2;
  const centreY = PITCH.y + PITCH.height / 2;
  for (const player of players) {
    if (player === humanPlayer) continue;
    if (player.role === 'keeper') {
      keeperDecides(world, player, dt);
      continue;
    }
    if (ball.owner === player) {
      carrierDecides(world, player, dt);
      continue;
    }
    if (player === presser) {
      moveIntent(player, ball.owner.x, ball.owner.y, distance(player, ball.owner) > 60);
      continue;
    }
    if (chasers.has(player)) {
      moveIntent(player, ball.x + ball.vx * 0.12, ball.y + ball.vy * 0.12, distance(player, ball) > 90);
      continue;
    }
    // Hold the shape, slid toward the ball; the carrier's striker partner makes a run.
    let tx = player.home.x + (ball.x - centreX) * 0.32;
    let ty = player.home.y + (ball.y - centreY) * 0.22;
    if (ball.owner !== null && ball.owner.team === player.team && player.role === 'striker') {
      tx += player.team.attacks * 60;
      ty = ball.y + (player.home.y < centreY ? -34 : 34);
    }
    moveIntent(player, tx, ty, false);
  }
}

/** The outfield player of `teamDef` nearest the ball — who the human takes over. */
export function nearestOutfield(world, teamDef) {
  const squad = (teamDef === world.teams.home.def ? world.teams.home : world.teams.away).players;
  let best = null;
  let bestDist = Infinity;
  for (const player of squad) {
    if (player.role === 'keeper') continue;
    const d = distance(player, world.ball);
    if (d < bestDist) {
      bestDist = d;
      best = player;
    }
  }
  return best;
}
