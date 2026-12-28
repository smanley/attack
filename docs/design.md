# Vector Attack design notes

[Play](https://smanley.github.io/attack/) · [Controls and scoring](../README.md) · [Engine and publishing](engineering.md)

## Cover is a tradeoff

Every wall buys time for the turret. A soldier who reaches intact cover crouches for roughly 0.7 to 1.9 seconds, then moves to an edge before advancing. The same wall also protects that soldier from gunfire. Blasting a hole exposes the current group and gives later attackers a shorter route. The player can watch that tradeoff play out over several waves because the field keeps its damage.

![The opening patrol beyond the three rows of intact walls](images/patrol.png)

The fixed camera keeps the whole field visible. The four narrow rear spans leave several lanes for the opening patrol. The three wider middle spans have an extra course of bricks. Their center block is the largest target for a demolition shot. Two front spans leave a clear lane above the gun for close defense. The barrel shortens when the player aims near the turret.

## A wave in play

1. Six soldiers wait behind the rear line until the first shot. Thirteen more enter from alternating sides during the first wave.
2. Look for exposed heads and crossing runners. A machine-gun kill scores 100. Ten hits anywhere on one brick remove it. Hits on different bricks accumulate separately.
3. A bomb can catch several soldiers behind cover for 200 points each. Aiming low can knock out supports, leaving the upper courses to tumble.
4. A bomb crate appears five seconds into the wave and a repair crate at eleven seconds. Let them descend for seven seconds to receive one bomb or repair up to 20 HP. If you are full, the crate waits up to seven seconds for you to spend a bomb or take damage. A direct hit on the parachute or crate destroys the delivery.
5. A breach takes 10 HP from the turret's initial 100. Zero ends the run. Clearing a wave refills the three bombs and gives a two-second break. Later waves add three soldiers each, with faster movement and more frequent arrivals up to a cap.

## Infantry in motion

![Five views of a wireframe soldier running, turning and crouching with a rifle](images/infantry.png)

Each soldier has 15 moving parts. The gold visor helps the player follow the head as the soldier turns and drops behind cover. The boots alternate between a planted stance and a lifted stride. The shoulders twist while the hands hold the rifle.

Machine-gun hits knock the soldier backward. The part nearest the shot takes an extra impulse, then the joints give way. Bombs separate all the parts immediately and send them flying away from the blast. The helmet, pack, rifle and armor can all bounce off bricks and land on the grid.

## Visual language

The wireframe mountains, striped sun and perspective grid carry forward the look of [Vector Siege](https://smanley.github.io/blocks/). Cyan edges show masonry, red outlines mark infantry, and mint identifies the turret and repairs. The sight turns red over exposed targets and displays STOP over supplies. A faceted canopy, crate symbol and stroke lettering distinguish pickup types even when the crate crosses a busy wall.

Small marks on a brick follow its face as it turns. Ground impacts last 30 seconds. Jagged, black-centered craters show where bombs landed. Soldier fragments tumble for about three seconds, long enough to read a kill while leaving the next group visible.

## Playing with two thumbs

<img src="images/touch.png" alt="Portrait layout with health in the header and Bomb and Fire on opposite sides of the gun" width="300">

The field works like a trackpad. A player can move the sight while keeping a thumb below the action, lift, then continue from another spot. The other thumb can hold Fire or press Bomb. A brief tap on the field takes a single direct shot. Nearby visible soldiers get a little aim assistance on empty ground, but a direct tap on masonry stays on that brick.

The health bar moves into the header to free both lower corners. The same wave stays active through rotation. Opening help or switching away pauses live play and releases the trigger.
