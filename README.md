# Monsoon Cup — 5-a-side soccer in the rain

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Johnleys1/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Johnleys1/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A complete 2D soccer game for the [make.fun "Make the best soccer game" bounty](https://make.fun/bounty/best-soccer-game-20261207-1600): night football in heavy rain under floodlights, 5 vs 5, played in a desktop browser from static files — no network, no install.

## How it plays

- **Tournament:** win the semi-final against Bandung Storm to reach the final against Surabaya Tide. A draw at full time goes to a penalty shootout — no drawn games.
- **Controls:** WASD / arrow keys to move, **J** pass, **K** shoot (aim with the movement keys), **L** switch player, **Shift** sprint. Sprint drains stamina, shown under the controlled player; it recovers when you stop sprinting. Menu buttons are clickable too.
- **AI opponents that pass:** the AI dribbles up the pitch, passes to a better-placed teammate when pressed or when a lane opens, presses in pairs when defending, and its keeper tracks the ball and dives on shots.
- **A real match:** scoreboard, match clock counting down, goal banners, a full-time whistle, and an end screen with match statistics (shots and possession per team). Press R to play again.
- **The rain:** falling rain, puddle glints and a glossy wet pitch under floodlights, with a crowd that jumps when a goal goes in. All sound (whistle, kicks, crowd) is synthesized with WebAudio — no audio files.

## Run it

Serve `game/` with any static server and open `index.html`, for example:

```sh
cd game && python3 -m http.server 8080
```

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored `vendor/makefun-game.ts` library:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots in `screenshots/` are real renders of this game's own code, taken in headless Chrome from the running game (`?shot=menu|play|penalty|champion` stages a scene through the game's own code).

## License

MIT — see [LICENSE](LICENSE).

---

<sub>Entered on [make.fun](https://make.fun/?ref=2vn3gr8z&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
