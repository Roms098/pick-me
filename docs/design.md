# ROTWARD - design

Zombie hide-and-survive game for browser and Android (Google Play).

**Why:** the owner likes Gorehide (dark top-down pixel RPG) and the Unfallen trailer (outdoor zombie survival, long shadows, warm light), and wants a game in that spirit.
Names, art and sound here are original; nothing is taken from either game.

**The game:** stay alive. Food and water run down; search houses for more. A day lasts four and a half minutes. Each night brings a horde and then hunters, more of them every time, so go indoors and board the door. Dawn restocks about half of what you searched. To win outright, find a battery, fuel, keys and a wheel, fix the red truck, survive 30 seconds while it warms up, and drive off either end of the main road. Longest stay and fastest escape are saved per difficulty.

**The land** (`generateWorld` in `logic.js`): six places side by side on one 262 by 137 grid, joined by a main road and link roads. The four truck parts lie in four different places, one of them yours. The truck always fits all the way to both exits.

**One city:** the six places are districts of one metropolis (Rust, Mast, Green, Frost, Neon, Water). Every run starts in the Rust District. `merge` in `game.js` paves, adds streets, the sky train and the markets after the land is made, so a seed still gives the same land.

**High-rises** (`highrise` in `logic.js`, `spire` and `walls` in `world.js`): ruined towers take the place of trees in every district. You go in by the door or a hole in the wall; the stairs are slow to search, hold better finds, and sometimes wake someone. They open up when you are inside or behind them. The map's edge is lined with tall fronts on the two far sides and low roofs on the two near ones, so nothing stands in front of the camera.

**Places** (`MAPS`): one generator, six sets of numbers. `Rotward.solo` still plays a single place; the menu backdrop and the rule tests use it. Town: two streets, four houses. Woods: cabins, dense trees, a pond. Farm: open fields of tall grass, a pond. Snow: always snowing, so steps are loud. City: ten buildings and the most dead. Lake: three ponds and cabins, little food.

**Rules**
- Zombies hunt by sight and sound. Running is loud, crouching is silent, the torch makes you easier to see.
- Beds, wardrobes, bushes, tents, dumpsters and wrecks hide you, unless something saw you get in. Hold your breath while one searches nearby.
- Walker: slow. Runner: fast. Listener: blind, superb hearing. Butcher: telegraphed slam (red floor).
- Pipe costs stamina; from behind on an unaware zombie it kills. Pistol is strong, scarce and very loud.
- The bag holds 14 things, 24 with a hiking pack; bullets and worn things are free. What does not fit stays on the ground. Time stops while it is open.
- Gear lies in houses and turns up in searches: hats, coats, shoes, a pack, a bat, a machete. The first of a kind goes on by itself and shows on the 3D character (`GEAR` in `game.js`, `dressed` in `world.js`).
- Bottles lure. Bandages heal. Fridges and sinks are the best source of food and water. Layout changes every run.
- Food lasts about five minutes and water about four. At zero you lose health; above half you slowly heal.
- A plank boards a door for about ten seconds against one walker. Boards stop you too. Wandering zombies leave them alone; hunting ones pound through.

**Deeper survival**
- Blows can open a wound that bleeds until bandaged. Bites can start a fever that kills at 100% unless pills bring it down. Leather halves both chances or better.
- You tire over about six minutes. Sleep in a bed; time runs ten times faster and anything close wakes you.
- Fighting, sneaking, building and running each improve with use, to level 5.
- Cloth, nails, scrap, petrol and planks make bandages, a spear, a spiked bat and fire bottles. Weapons wear out and break; scrap mends them.
- Taps run dry after the third night. Ponds and bottles remain.
- The truck burns petrol, takes damage, makes noise, runs the dead over and carries anyone following you.
- Only the dead near you are simulated. Each place keeps a count, so clearing one thins it until later nights refill it.
- One life is saved at a time, as the seed plus what changed. Death and escape clear it.

**Home**
- Seven things to build, one tile each (`BUILD` in `game.js`): plank wall, gate, storage box, campfire, garden bed, rain barrel, bedroll. Taking one apart gives back half.
- The dead walk round what you built if there is a way, and break through if not. A wall holds one walker for about 18 seconds. Gates open only for the living. A broken box spills what it held.
- Old masts give two panels each to a machete, once, and loudly. Scrap can be cut into nails.
- Garden: potatoes and onions ripen in about a day and a half while the soil is wet, and hardly at all when dry. Rain waters it. Not in snow.
- Fishing: hold a rod beside a pond, pull when the float goes under. Five a day per pond.
- Fires cook and boil. Pond water and raw fish can bring a fever. A fire burns planks and goes out.
- Farming, fishing and cooking are skills like the others.

**Who you are**
- You are a robot that starts as scrap. Head, body, arms and feet can each be swapped for one of 50 parts in three tiers (`LIST` in `robot.js`), and six systems upgrade with scrap, chips and cores.
- Corin, a technomancer in a dark coat and ochre scarf, is your partner. Patch-7, a medic robot, sits switched off by the first fire; once woken it mends your hull, seals leaks and treats viruses.

**Markets** (`MARKET` in `robot.js`)
- One stall by the fire in each district. Each makes one kind of part: cheap to buy there, poor to sell there, and nearly twice the price anywhere else. Buying and selling in one place never makes money.
- Five parts on the shelf, new at dawn. Old-world parts turn up mostly in the Neon District.
- Old-world things from the ruins sell everywhere; each district wants one kind and pays half as much again.

**Torch:** held out in the left hand, so the beam starts at the hand.
- One of eight jobs, and strengths paid for with weaknesses. Points can never go below zero.

**Deeper survival**
- Wounds sit on leg, arm, chest or head. A leg slows you and makes you limp, an arm weakens blows, chest and head spoil breath and aim. A bandage binds the worst one.
- The power fails for good on the second, third or fourth night, set by the seed. House lights die and food spoils at dawn. A generator, fed with petrol, gives light, heat and a cold store, and noise.
- Some wrecks can be repaired with scrap and driven. They have a boot for storage. Only the red truck can leave the land. A parked car blocks its tiles until someone drives it off, and never hides the red truck's own prompt.
- Seeded lists are shuffled by our own code, never by the browser's sort, which can change its order of questions once warm and give another land for the same seed.

**Approach chosen:** real-time canvas 2D with no runtime dependencies, wrapped in a small offline Android WebView app.
Turn-based (closer to Gorehide) was rejected because being hunted in real time suits hiding better.
First-person 3D was rejected once the owner's recording showed the top-down style.

**Non-goals for v1:** accounts, ads, purchases, network, multiplayer.

## The 3D view

- Ground is painted in squares of 16 by 16 tiles near the camera, a few milliseconds per frame, and dropped when far away.
- `www/js/world.js` only draws. Rules, paths, sight and sound stay on the 2D grid in `logic.js` and `game.js`, so bots can test them without a screen.
- The look: real shapes and scanned surfaces, drawn small and enlarged so the pixels stay, like the Unfallen trailer. Shapes come from `models.js`, pictures from `surfaces.js`, both made by `tools/assets`.
- One grid tile is one 3D unit. The picture is rendered small and enlarged. The camera is turned 0.6 rad, and movement input is turned to match.
- A house's roof and upper walls vanish when you are inside but still cast shadows. Trees and walls dissolve where they would cover you.
- People share one 14-joint skeleton (the right wrist has its own, and carries whatever is held), posed in code. Feet are placed first and the hips and knees solved from real leg lengths, with stride length taken from the distance actually moved, so planted feet do not slide. Hips shift, tilt and turn over the standing leg, shoulders and arms counter them a beat late, and the body leans into starts, stops and corners.
- Shadows cost as much as the rest of the picture, so they take turns: the sun on one frame, the lamps on the next. By day the lamps and torch are left out altogether.
- Detail drops by itself when frames take longer than 23 ms: smaller shadows, then no torch shadows, then thinner grass, with fewer pixels along the way. The level reached is remembered for the next visit.
- Weather comes from the seed: clear, rain (hides footsteps) or snow (crunches).
- Scavengers: three people search houses. They fight one zombie, flee from more, follow if asked, and rise again if killed. Anyone near the truck when you leave is saved.
- Each evening a horde walks a road from one end to the other.
- Stamina: about 12 seconds of running, about 4 seconds of rest to refill. Touch needs a push well past the ring, so walking never drains it.
