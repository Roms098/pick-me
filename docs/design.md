# ROTWARD - design

Zombie hide-and-survive game for browser and Android (Google Play).

**Why:** the owner likes Gorehide (dark top-down pixel RPG) and the Unfallen trailer (outdoor zombie survival, long shadows, warm light), and wants a game in that spirit.
Names, art and sound here are original; nothing is taken from either game.

**The Town:** search six-block Hollow Creek for a battery, fuel, keys and a wheel, fix the red car, survive 30 seconds while it warms up, drive away. The sun sets over about three minutes. Crouching in tall grass hides you; roofs lift off when you walk in.

**The Ward:** wake in a ruined hospital, find 5 fuses, restore power, get out through the ambulance bay.
Every fuse wakes another zombie. Restoring power wakes everything, including the Butcher.

**Rules**
- Zombies hunt by sight and sound. Running is loud, crouching is silent, the torch makes you easier to see.
- Lockers, beds, wardrobes, bushes, tents, dumpsters and wrecks hide you, unless something saw you get in. Hold your breath while one searches nearby.
- Walker: slow. Runner: fast. Listener: blind, superb hearing. Butcher: telegraphed slam (red floor).
- Pipe costs stamina; from behind on an unaware zombie it kills. Pistol is strong, scarce and very loud.
- Bottles lure. Bandages heal. Cabinets hold supplies. Layout changes every run; best time is saved per difficulty.

**Approach chosen:** real-time canvas 2D with no runtime dependencies, wrapped in a small offline Android WebView app.
Turn-based (closer to Gorehide) was rejected because being hunted in real time suits hiding better.
First-person 3D was rejected once the owner's recording showed the top-down style.

**Non-goals for v1:** accounts, ads, purchases, network, multiplayer, RPG levelling.
