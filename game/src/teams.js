// The two clubs and their shapes. A team is five players: a keeper, two defenders,
// a midfielder and a striker, each with a home spot the shape is built around. Home
// spots are written for the Embers (attacking right) and mirrored for the Tides.

import { AWAY, HOME, PITCH } from './config.js';

export const ROLE_KEEPER = 'keeper';
export const ROLE_DEFENDER = 'defender';
export const ROLE_MIDFIELD = 'midfield';
export const ROLE_STRIKER = 'striker';

// Formation spots as fractions of the pitch, from a team's own goal (x = 0) toward the
// goal it attacks (x = 1). y runs down the pitch, 0 at the top touchline.
const FORMATION = [
  { role: ROLE_KEEPER, number: 1, x: 0.045, y: 0.5 },
  { role: ROLE_DEFENDER, number: 4, x: 0.24, y: 0.28 },
  { role: ROLE_DEFENDER, number: 5, x: 0.24, y: 0.72 },
  { role: ROLE_MIDFIELD, number: 8, x: 0.44, y: 0.5 },
  { role: ROLE_STRIKER, number: 9, x: 0.62, y: 0.5 },
];

function spotFor(def, attacks) {
  // A team's own half is the one its keeper guards: for the side attacking right that
  // is the left half, so its formation fractions run from the left edge.
  const fromOwnGoal = attacks === 1 ? def.x : 1 - def.x;
  return {
    x: PITCH.x + fromOwnGoal * PITCH.width,
    y: PITCH.y + def.y * PITCH.height,
  };
}

export function makePlayer(team, def, index) {
  const home = spotFor(def, team.attacks);
  return {
    team,
    index,
    role: def.role,
    number: def.number,
    home,
    x: home.x,
    y: home.y,
    vx: 0,
    vy: 0,
    face: team.attacks, // -1 faces left, 1 faces right
    stamina: 1,
    tackleCooldown: 0,
    kickCooldown: 0,
    celebrate: 0,
  };
}

export function makeTeam(def) {
  const players = FORMATION.map((spot, i) => makePlayer(def, spot, i));
  return { def, players, score: 0 };
}

export function makeTeams() {
  return { home: makeTeam(HOME), away: makeTeam(AWAY) };
}

export function allPlayers(teams) {
  return [...teams.home.players, ...teams.away.players];
}

export function opponentsOf(teams, teamDef) {
  return teamDef === teams.home.def ? teams.away : teams.home;
}
