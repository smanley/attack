# Vector Attack

**[Play Vector Attack](https://smanley.github.io/attack/)** · [Touch controls](https://smanley.github.io/attack/mobile/) · [Design notes](docs/design.md) · [Engine and publishing](docs/engineering.md)

Defend a fixed turret against waves of infantry on a neon grid. Smash a wall to expose the soldiers behind it, and the next wave can run straight through the gap.

[![A bomb breaks open the center wall as a supply crate drops on the left](docs/images/breach.png)](https://smanley.github.io/attack/)

## Play

The opening patrol starts beyond the back row of walls. Your first shot sets it in motion. Reinforcements enter from both sides at the rear. Soldiers duck behind the four back walls, three middle walls and two front walls, then rush the turret. Shoot them in the gaps or aim for an exposed helmet.

On a phone, the game selects touch controls automatically. The [mobile link](https://smanley.github.io/attack/mobile/) forces those controls on any device. Tap a target for a single shot. Drag anywhere on the field to move the sight without shooting. Lift your thumb and drag again to reach farther. Hold **Fire** with a second finger for continuous fire, or tap **Bomb** to blast the spot under the sight. You can rotate your screen during a wave.

| Action | Mouse | Keyboard |
| --- | --- | --- |
| Aim and fire | Hold and move | Arrow keys and Space |
| Drop a bomb | Right-click or click Bomb at the current aim | Q |
| Pause or resume | Pause or Resume | P (Escape also pauses) |
| Mute or unmute | Speaker button | M |
| How to play | Question mark | H or ? |

- Each soldier killed earns 100 points with the machine gun or 200 with a bomb. Each breach costs 10 of your 100 HP. At zero HP the run ends.
- Ten machine-gun hits on the same brick destroy it. Unsupported blocks can fall. Ground bullet holes and bomb craters fade over 30 seconds.
- Bombs fracture blocks near the impact, knock neighboring blocks loose and hit nearby soldiers behind cover. Aim low to take out supporting blocks. The resulting gaps and piles of rubble affect what you can hit.
- Let airdrops land to collect them automatically. A direct hit on the parachute or crate destroys the supplies. Gold gives one bomb and green repairs up to 20 HP. If you already have three bombs or 100 HP, the corresponding crate waits up to seven seconds after landing and delivers as soon as you have room. The wave ending clears unused crates.
- Clear the field to advance. Your bombs refill to three between waves. Turret damage, rubble and hits to surviving blocks carry over. Restart from the pause menu to reset the field.


## Run locally

Use Node.js 24 and npm. From the repository root, run the following commands.

```sh
npm ci
npm test
npm start
```

Open [the local game](http://127.0.0.1:4174/) or [the touch layout](http://127.0.0.1:4174/mobile/). Run `npm run build` after source changes and refresh the page.

For offline play, build once and open `dist/index.html` or `dist/mobile/index.html` directly. Each file includes the game, Rapier physics, fonts and dependency license notices. All gameplay runs in your browser. Reloading starts a new run.
