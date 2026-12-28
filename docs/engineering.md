# Engine and publishing

[Design notes](design.md) · [Build and controls](../README.md)

## One field, two coordinate systems

[game.js](../src/game.js) tracks feet and aim on a 1200 × 800 plane with the origin at the top center. Larger ground Y values bring actors closer to the gun. An infantry route consists of an approach, a possible wait, a flank and a pass. The runner checks the masonry at its chosen hiding spot. Removing cover during the wait releases the runner early.

[masonry.js](../src/masonry.js) creates 178 dynamic bricks and a fixed ground collider in Rapier 3D. To place a wall, the engine converts its screen baseline into world depth. At each physics update it rotates and projects the vertices of moving bodies, discards back faces and caches the remaining polygons. Resting bricks reuse those polygons. The physics world can skip steps once all stones sleep and the last temporary fragment expires.

[view.js](../src/view.js) sorts the scene by depth and paints it back to front. The gun resolves the shot immediately using the same projected faces and depth ordering. The foremost brick can intercept a shot aimed at a runner. Loose rubble still intercepts bullets even when it is too low to count as a hiding spot.

Bullet marks store a face index and two local coordinates. The tenth hit removes the body and wakes its neighbors. Bombs use a projected radius for infantry and a world-space impulse for masonry. A direct blast can split a full brick into four smaller bodies. Neighboring stones receive a weaker impulse with distance. Gravity, friction and impact determine where they settle.

## Animated infantry and impacts

[infantry.js](../src/infantry.js) builds the soldier from faceted meshes. The running pose follows the route in world space. Each knee bends to connect the hip and ankle, and the shoulders carry the rifle through the turn. [infantry-view.js](../src/infantry-view.js) projects the vertices using the same camera as the walls. It emphasizes edges between visible and hidden faces so distant runners retain a clear silhouette.

The game keeps a forgiving hit box around each runner. At the instant of a hit, [breakup.js](../src/breakup.js) copies the current pose into 15 dynamic bodies in the masonry world. Each body uses a convex hull of its own mesh. A bullet adds an impulse to the nearest projected part. Fourteen ball joints briefly hold the rig together before releasing in sequence. A bomb skips the joints and spreads the pieces immediately. Detached parts collide with masonry and ground, pass through one another and disappear after about three seconds.

## Frame and input

[main.js](../src/main.js) accumulates elapsed time and advances the simulation in 1/120-second steps. It caps the incoming frame interval at 100 ms. Events drive [sound](../src/sound.js), tracers, sparks and [vector lettering](../src/lettering.js). The [sky and grid](../src/landscape.js) only need repainting on initialization or resize. The animated canvas has a 1.25-million-pixel budget in touch mode.

[touch.js](../src/touch.js) tracks separate pointer IDs for steering and sustained fire. A drag of five CSS pixels cancels the tap gesture. A tap on empty ground can select a visible target center within 17 CSS pixels. The Bomb button handles pointer-down so a second finger can use it even when the browser suppresses a click. The touch and desktop layouts share a simulation.

## Verification

Run `npm ci`, `npm test` and `npm run build` with Node.js 24. The [simulation tests](../tests/game.test.js) exercise cover, physics, scoring, wave timing, supplies and breaches. The [touch tests](../tests/touch.test.js) check targeting, simultaneous input and cancellation.

Before publishing, check both entry points in a browser.

- Shoot one exposed soldier and check for 100 points. Hit a support with a bomb and watch the wall settle.
- Drag without firing, hold Fire while steering, then release. Tap Bomb while steering and check that exactly one bomb is spent.
- On a phone, pinch and double-tap on the field and in Help. The game should stay at 1×. Rotate to landscape and check that you can still scroll through Help.
- Rotate during play. Pause, resume, then restart. Check that the HUD fits, the trigger releases and the opening patrol returns.

## GitHub Pages

The source lives on `main`. The `gh-pages` branch serves two standalone files from its root and `mobile/`. The main entry point detects a coarse primary pointer. The mobile entry point forces touch controls. [build.mjs](../build.mjs) embeds the scripts, styles, fonts, Rapier WebAssembly and dependency notices. No application server or external asset host is required.

To publish an update from a clean checkout, push the tested source to `main`, then run the following in a POSIX shell from the repository root with write access to the remote.

```sh
set -e
npm ci
npm test
npm run build
git fetch origin gh-pages
site=$(mktemp -d)
git worktree add --detach "$site" origin/gh-pages
cp dist/index.html "$site/index.html"
cp dist/mobile/index.html "$site/mobile/index.html"
git -C "$site" add index.html mobile/index.html
if ! git -C "$site" diff --cached --quiet; then
  git -C "$site" commit -m "Publish Vector Attack from $(git rev-parse --short HEAD)"
  git -C "$site" push origin HEAD:gh-pages
fi
git worktree remove "$site"
```

Leave the branch's `.nojekyll` file in place. After the Pages deployment completes, check [the game](https://smanley.github.io/attack/) and [the touch layout](https://smanley.github.io/attack/mobile/) in a signed-out browser.
