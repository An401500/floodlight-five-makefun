# FLOODLIGHT FIVE — Original 5-a-side Night Football

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/An401500/floodlight-five-makefun/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/An401500/floodlight-five-makefun/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**FLOODLIGHT FIVE** is an original five-a-side night football game: **Embers vs Tides**, under the floodlights, three minutes a match. You control the Embers against a pressing AI side — dribble, pass, and shoot your way through a full little football simulation that fits in a single static page.

The match plays like real football in miniature. The Tides press high and tackle: get caught dwelling on the ball and you will be robbed, so keep it moving. Your goalkeeper dives to make saves, and so does theirs. Dead balls are done properly — corners, goal kicks, and throw-ins all restart play the way they should. Score, and the scorer wheels away in celebration while the crowd noise swells. Every sound — kicks, whistles, tackles, the roar for a goal — is synthesized live with WebAudio; there are no audio files. In fact the game makes **zero network requests**: no libraries, no fonts, no assets, everything is drawn and computed locally in vanilla HTML, CSS, and JavaScript.

## How to play

The game is a static page — just serve the `game/` folder and open `game/index.html` in a browser. For example, from the repository root:

```sh
node serve.ts
```

or point any static file server at the `game/` directory. No build step, no dependencies, no sign-up.

## Controls

| Action | Keys |
| --- | --- |
| Move | WASD or Arrow keys |
| Pass | J or mouse click |
| Shoot | Hold Space, K, or the mouse button to charge power, release to shoot |
| Sprint | Shift |

First to the final whistle wins — matches last 3 minutes, and a golden-goal finish settles a draw.

---

An entry for the make.fun **best-soccer-game** bounty: https://make.fun/bounty/best-soccer-game-20261207-1600

MIT License.
