// FLOODLIGHT FIVE — every shared constant of the game lives here: the view, the pitch,
// the two clubs, the match length and the speeds the simulation runs at.

export const VIEW = { width: 960, height: 600 };

// The pitch rectangle inside the floodlit surround. Goals sit on its left and right edges.
export const PITCH = { x: 88, y: 104, width: 784, height: 424 };
export const GOAL_WIDTH = 118; // the mouth, along the goal line
export const GOAL_DEPTH = 20; // how far the net box reaches behind the line

export const PLAYER_RADIUS = 11;
export const BALL_RADIUS = 7;

export const MATCH_SECONDS = 180; // one three-minute match, then the whistle
export const KICKOFF_FREEZE = 0.9; // seconds of stillness after a kickoff is set
export const GOAL_CELEBRATION = 2.4; // seconds the crowd gets after a goal
export const DEAD_BALL_PAUSE = 0.8; // throw-ins, corners and goal kicks

export const WALK_SPEED = 148; // pixels a second, outfield player at a jog
export const SPRINT_SPEED = 218; // with the sprint key held and stamina to burn
export const KEEPER_SPEED = 196;
export const DRIBBLE_SPEED = 168; // the ball carrier is a touch slower than a free runner
export const BALL_FRICTION = 0.42; // of its speed the ball keeps after one second loose
export const PASS_SPEED = 430;
export const SHOT_MIN_SPEED = 380;
export const SHOT_MAX_SPEED = 760;
export const TACKLE_RANGE = 17;
export const POSSESSION_RANGE = 16;

export const HOME = {
  name: 'Embers',
  short: 'EMB',
  kit: '#f59e0b',
  kitDark: '#b45309',
  shorts: '#1f2937',
  skin: '#f2c79b',
  attacks: 1, // toward the right-hand goal
};

export const AWAY = {
  name: 'Tides',
  short: 'TID',
  kit: '#22d3ee',
  kitDark: '#0e7490',
  shorts: '#f8fafc',
  skin: '#8d5a3b',
  attacks: -1, // toward the left-hand goal
};

export const CROWD_BASE = '#141c2e';
export const FLOODLIGHT = 'rgba(255, 244, 214, 0.16)';
