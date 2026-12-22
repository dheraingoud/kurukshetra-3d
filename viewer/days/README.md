# 18 days: how to write a scene

**The film.** The 18 days stand along one continuous battlefield, left, right, left, right. One camera never cuts between days: it flies out of your scene and swoops into the next one while light and weather change. Each scene is a moving film shot, not a posed picture. The viewer must feel they are standing on that ground.

So every scene must
- be alive before the camera arrives (`seconds` stays 0 while it flies in, `dt` keeps running) and stay alive while it leaves;
- have a clear beat: tension, action, release, inside 12-18 s, with bodies that act: steps, turns, breath, weight shifts, reaching hands, heads that follow what happens. Ease everything; nothing snaps;
- start its `camera_path` low and close, as if a witness walked in from the front (+Z side), and end on a view it can be left from upward. Give shots foreground: a shield, a spear, dust, a wheel rim passing the lens. 3-6 keys, moving all the time;
- have speech: the script is fixed in `days/lines.js` (Sanskrit, with English captions). Your scene only gives the times: `cues: [2.5, 7]`, one per line of your day, in order, spaced so a line can finish (about 0.55 s per Sanskrit syllable group, at least 3 s apart). Act to the words: the speaker faces the listener, gestures, breathes;
- look different from every other scene: own weather, crowd cloth colours, ground props, chariot `tint`, distances, camera height. Never the same chariot, army or hero pose twice.

**Placement.** You build around the local origin exactly as described below, camera on the +Z side, armies behind at -Z. Your scene is then set down somewhere on the big field, turned any way. Therefore: positions you give or get (`hero.at`, `camera_path`, puffs, props) are always local to `stage.root`; convert world positions with `stage.local(vector)`; never touch `stage.scene`, `stage.sun`, `stage.sky`, `stage.ground`, `stage.camera` or `scene.fog`; for light use `stage.mood(name, changes, seconds)`, which can be called again during the scene and blends over that time. Keep everything within 45 m of the origin and leave x -6..6, z 8..30 free of solid things so the camera can enter.

One file per day: `days/scenes/dayNN.js` (two digits). Page: `http://localhost:5180/days.html#N`. Copy the shape of `day17.js`.

```js
export default { title, line, mood, length /* seconds, 12-18 */, async build(stage) {}, update(seconds, dt, stage) {} };
```

Scenes are rebuilt on every visit, so set all state inside `build`. Add your own objects to `stage.root` only (cleared between days).

Units are metres, Y up. Characters face +Z at `turn: 0`; their left is +X. Heroes are about 1.9 m tall.

| Call | What it does |
|---|---|
| `stage.mood(name, changes)` | morning, noon, sunset, dust, smoke, dusk, night, cosmic. `mood:` on the scene sets it for you |
| `stage.mood(name, changes, seconds)` in `update` | blends the light during the scene |
| `await stage.hero(name, {x,y,z,turn,clip,parent})` | names: arjuna, krishna, bhishma, karna, drona, and bhima, duryodhana, abhimanyu once `stage.has(name)` is true |
| `hero.play(clip, {fade,at,speed,once})` | archers: stand, ride, aim, shoot. krishna: hold, drive, urge, pull. `at` is a start time in seconds; shoot releases at 2.35 s |
| `hero.bend(bone, x, y, z)` | extra turn in radians about the hero's own axes (x: his left, y: up, z: his front), on top of the clip. Call each frame to animate. `hero.relax()` clears |
| bones | root hips spine chest neck head, clavicle/upperarm/forearm/hand/thigh/shin/foot with `_L` `_R`, fingers |
| `hero.show("bow", false)` | hides parts by name: bow, arrow, quiver_arrows |
| `hero.hold("hand_R", mesh)` | puts your object in a hand. `hero.at(bone)` gives a world position |
| `hero.element("lightning" / "water" / "fire" / "astra")` | arrow effect: Arjuna lightning, Bhishma water, Karna fire, Drona astra |
| `hero.root.rotation / position` | lay him down, lift him, turn him |
| `await stage.chariot({owner,x,z,turn,driver,horses})` | `owner`: arjuna, bhishma, drona, karna, duryodhana, ashwatthama, bhima, abhimanyu (own design, banner, horse colour, 4 horses) or pandava, kaurava (ordinary car, 2 horses). A charioteer is added by itself; for Arjuna pass `driver: "krishna"`. `.speed` m/s, `.turn` rad/s, `.archer` and `.seat` are sockets for `parent:`. Only Arjuna's car has the Hanuman flag |
| `stage.army({x,z,cols,rows,gap,turn,cloth,foe,flags,march,mode})` | soldiers with Arjuna's body; `mode` stand, march, fight (pairs, `foe` = second cloth). `.march`, `.cheer`, `.mode` can change live. 5 m from the camera is fine; under 400 men a scene |
| `stage.blast({at,size,kind})` | crash, arrow strike, burst: dust, fire, gold, green, lightning, water. One call = one blast |
| `hero.feel(kind, strength)` | face: calm, anger, fury, grief, awe, resolve, pain, joy, serene, fear. Speakers get one from the line's tone; give listeners theirs, and change it as the scene turns |
| `hero.element("wind" / "gold" / "green")` | Bhima's dusty wind, Krishna's golden glow, Ashwatthama's light green bow and arrow; `hero.power` 0..1 |
| `stage.focus(hero, from, to, {size,side})` | push in on face, bust or full figure between two seconds, then back to `camera_path`. Speech close-ups come by themselves from `cues`; `frames: [{size,side}]` steers them |
| `stage.follow(object3d)` | `camera_path` rides along with an object |
| weather in `mood` | `mood(name, { rain: 0..1, mist: 0..1, wind: 0..1, grass: 0..1, cloud: 0..1 })`; rain wets the ground, makes puddles, splashes and lightning |
| `stage.puffs({kind,at,spread,rate,size,alpha,wind})` | dust, smoke, fire, ember, gold. `.at` and `.rate` can change live |
| `stage.shots([{ t, move, join, on, to, ease, hand, roll, fov, ... }])` | the action camera; replaces `camera_path` for the whole scene. A shot lasts until the next `t`. `on` / `to`: hero, chariot or `[x, y, z]`. `join`: glide, whip, cut. `ease`: even, in, out, soft. `hand` 0..1 handheld shake. Any number may be a `[from, to]` pair |
| moves | `orbit` {angle, reach, rise} · `push` {angle, reach, vertigo: 0.9} · `crane` {angle, reach, rise} · `track` {offset: [side, up, ahead], look} · `wheel` and `hooves` {on: chariot} · `over` {on, to, side} over the shoulder · `duel` {on, to, flip} both in frame · `arrow` {on: flight} · `path` {from: [[..]], look: [[..]], on}. Angles are radians off the subject's face (`world: true`: off +Z) |
| `stage.arrow({ from, to, start, seconds, kind, arc })` | one glowing hero arrow in flight (lightning, water, fire, astra, green, plain); returns the flight for the `arrow` move. Start it at the bow's release (shoot clip: 2.35 s) and call `stage.blast` when it lands |
| `stage.slow(from, to, rate)` | slow motion between two scene seconds; never during a spoken line (the console warns). Hard blasts (size 1.2+) freeze a blink by themselves |
| `stage.camera_path([{t,from,look,fov,cut}])` | eased camera keys. `cut: true` jumps |
| `stage.each((dt, seconds) => {})` | per-frame job |

Rules
- Compose like the storyboard: heroes large in frame, faces lit and visible, text sits bottom left so keep that corner calm.
- Built-in heroes carry the picture. Your own props (wheel, mace, tent, arrows, discus) must look finished: bevelled or lathed shapes, wood or gold materials, no bare boxes near the camera. The chariot model's wheels are good to reuse.
- Weapons and bodies must not visibly pass through each other in the shots you frame.
- No gore. Dignified treatment of gods and of death.
- Repository rule: no comments in code except a file header of at most two lines. Small, plain code.
- Touch only your own scene files, plus a helper file you were told to own.

Testing: open your own browser tab. `show.paused = true`, `await show.go(N)`, then `show.seek(seconds)` steps forward to a moment and draws it; take a screenshot. Check at least three moments per scene. This PC has 7 GB of memory: keep one tab, leave it paused, close it when finished.
