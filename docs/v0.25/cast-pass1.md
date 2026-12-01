# Cast rework pass 1: Luke's shortlist (30 Nov 2026, proposal)

The eight heroes Luke flagged for unclear or overlapping kits: **Sir Dane, Gilthrax, Lady Maim, Leagues, Nettle, Rico, Falcorn, Kaska.** Each gets one clean loop, a subtype and named levers from the item lever menu. Directions come from the Kit Taxonomy's overlap fixes. Nothing is in the live config: run with `--preset cast1`. Rule each hero Approved, Rejected or with a note.

What each one fixes:
- **Taunt + Ward tanks:** Dane keeps the duel. Gilthrax loses the Taunt and turns broken Wards into fire. Maim trades Taunt and Ward for a self-healing spin.
- **Hex blasters:** Nettle's Hex becomes a fuse and Leagues' Hex becomes a tentacle zone.
- **Dodge duelists:** Rico drops Evasion and picks the fight instead.
- **Backline divers:** Falcorn chains kills and Kaska lands and endures.
- **No scaling hook:** Falcorn gets one (charge rate).
- **Ward/self-heal balance:** two Wards become self-heals (Maim, Rico) and Kaska heals herself instead of an ally.

## Sir Dane: the duel (Bulwark · Martial/Faith)
**Loop:** pick the deadliest foe, Ward up, and Smite it until the duel ends.
- **Smite:** Divine Smite deals +1d8/tier Radiant damage.
- **Compelled Duel (100 charge):** Taunt the deadliest foe within 3 squares for 2 / 3 / 4s and gain a 2d8 / 3d8 / 4d8 per tier + 2×CHA Ward. **Your next 2 / 3 / 4 attacks on that foe Smite** (was: the next attack).
- Paths unchanged (Duelist: dueled kills add Smite dice all run; Retribution).
- **Levers:** CHA (Ward), on-hit dice (every dueling swing carries them), HP/armour. Attack speed only delivers the fixed Smites sooner.

## Gilthrax: the dragon's hoard (Bulwark · Martial) — Luke's design, 30 Nov
**Loop:** Ward up with treasure. Every Ward on him that breaks comes back out as fire, and the hoard either stays on him (Scales) or goes into him (Hoard). With enough investment he's a raid boss.
- **Dragon Breath (class feature, replaces Action Surge):** whenever **any** Ward on Gilthrax breaks, his own or an ally's, he breathes fire in a 2-square cone at his nearest foe for **half that Ward's size** as magic damage. Tying it to Ward size stops tiny Wards from spamming full breaths and makes him the payoff for Ward supports.
- **Gilded Bulwark (100):** a 1d6 / 1d8 / 2d8 per tier + 2×CON Ward, +5 per item held (+5 more per Rare or better). No Taunt.
- **Delicious Hoard (path A, replaces Dragon's Retort):** in the shop, Gilthrax can eat an item he holds. It's destroyed; he keeps its ability scores for the run and gains max HP (Uncommon +6, Rare +12, Epic +18), and you get 25% of its price back. The card shows a running "Hoard: ..." line. Eating shrinks his Bulwark, so every item is a choice.
- **Gilded Scales (path B):** unchanged, +2 AC and +1 SR per item held.
- **Levers:** CON (Ward, so breath, plus HP), items held, Ward supports, and on Hoard, every meal.
- **Board:** gold fire cone with a "Dragon Breath" callout; an Eat button on his item slots in the shop.
- **Tests:**
  - Bare: tier 1 win 27 → 32%, damage 2.3 → 4.8/s (above the frontline 2–3 target; his damage comes off his Wards). No-items fights: 54%, level with Bram (54) and Dane (50).
  - Investment (`node bench.js hoard --preset cast1`: real fights from fight 3 on, the frontliner swapped for Gilthrax): bosses, Hoard with 3 CON-stone meals at tier 2 cuts his deaths 38 → 7% and wins 86 → 95%; tier 3 with 6 meals he never dies and party HP lost halves (51 → 27%); 9 meals, 23%.
  - Feeding choices (whole runs starting Gilthrax on Hoard, `--starter gilthrax --t2 '{"gilthrax":0}' --feed none|stones|all`; sensible / engine): never eat 75 / 92%, eat stones 79 / 91%, eat everything 70 / 88%. Eating good items costs you. Bots eat about 1 item per Act 1 run: the raid boss arrives in Acts 2–3.
  - Ability off: drop 27.

## Lady Maim (formerly Sister Victory): the conqueror's spin (Heavy · Martial/Faith) — Luke's design, 30 Nov
**Loop:** spin into the crowd, Smite everything the flail touches, heal off the damage, and grow from every kill in her aura.
- **Smite (class feature):** Her Smite adds **1d4/tier + CON Radiant** (+1 per 15 harvested HP) to a hit. Conquering Presence's hits Smite; anything that says "your next attack Smites" adds it to her next swing. Her normal swings don't Smite.
- **Conquest Aura:** unchanged (2 squares; +6 max HP per kill inside it, all run).
- **Conquering Presence (100):** Spin your flail for **1 / 1.5 / 2s**. Every foe within 2 squares (the aura's reach) is hit once per spin, including foes who walk in; **each hit deals her weapon damage + Smite and heals her half the damage dealt.** She doesn't attack, move or cast during the spin. Replaces Taunt, pulse and Ward.
- Paths unchanged. Aura of Dominion (constant Slow/Weaken) becomes her control option.
- **Levers:** CON (Smite damage, so healing, plus HP), harvested HP, on-hit dice and flat damage (every spin hit is a weapon hit).
- **Tested variants:** 2/3/4s spin with 1d6 Smite: win 28%, deaths 97% (locked in too long). 1/1.5/2s with 1d6: 34%, but CON only bought HP (+4 at +3). 1/1.5/2s with 1d6 + CON: 47%, too strong. **Chosen: 1/1.5/2s with 1d4 + CON.**
- Overlap to watch: Mother Laurel also heals off her damage (half, to herself and adjacent allies). Maim heals only herself and needs a crowd; Laurel heals the formation from a single strike.

## Leagues: the tentacle zone (Marksman · Magic) — Luke's design, 30 Nov
**Loop:** Hex a foe, raise spectral tentacles around it, and every attack on it makes them slam through it into whatever stands behind.
- **Pact:** Spectral tentacles hold squares next to his Hexed foe (up to 4; they last the fight, can't be targeted, and block the square). Leagues attacks Hexed foes first, and **each attack makes every tentacle next to the target slam a 2-square line through it for 1d4/tier + 2×CHA** magic damage. When his Hexed foe dies, the Hex moves to the foe nearest the most tentacles. (Replaces the tentacle lash and its Slow.)
- **Abyssal Surge (100):** Hex a foe in range (his current Hexed foe if it's in reach) and **raise 1 / 2 / 3 tentacles** in empty squares next to it, choosing squares whose slam line runs into another foe. At 4 tentacles the oldest moves. No damage of its own: his power is the build-up.
- **Board:** each tentacle has a token in its square (a swaying teal tentacle over a dark pool), rises with a splash when summoned, and whips through its line on a slam.
- **Levers:** CHA (slam size, printed as 2×CHA) and attack speed (slam count), with charge rate filling the zone faster.
- **Paths (approved 30 Nov, built):** **Riptide Torrent:** slams shove the foe in the second square 1 square further, crowding foes together. **Grasping Tentacles:** start each fight with Hex and 1 tentacle on the nearest foe; slams Slow every foe they hit 30% for 1s. Path test (`paths leagues`, 45 fights): both paths sit level with tier 2 without a path on wins (44 / 44 vs 43.5, near the ceiling). Grasping loses the least party HP (about 16-17 vs 18-19). Riptide is a board-shape path, not a numbers path: a longer slam line and a whirlpool pull were also tried and landed within noise of the plain shove, so the simple version stays.
- **Tuning:** a 1d4 + CHA slam (once) made him weaker (win 32%) and CHA a weak lever (+6 at +3 vs +15 for attack speed); he also spent 63% of his attacks on foes that weren't Hexed until he was set to focus them. 1d6 + CHA matched today's numbers but CHA still lagged. **Chosen: 1d4 + 2×CHA**, which brings CHA and attack speed level.

## Nettle: the fuse (Marksman · Magic, over time)
**Loop:** Hex one foe, burn it down, and when it dies the curse explodes and jumps.
- **Pact:** When a Hexed foe dies, it **explodes for 2d6/tier + CHA** magic damage to adjacent foes, Burns them (2/tier), and **Hex jumps to the nearest foe** (was: Nettle gains a Ward; this was path A). The +1d4 on attacks against Hexed foes is gone.
- **Hex Blast (100):** Hex the target, blast it for 3d6/tier + 2×CHA magic damage, and Burn it (0 / 2 / 4+ per tier). The card now prints the CHA it already added.
- **Hellfire Pact (A):** explosions reach 2 squares and Hex every foe they hit. **Fiend's Favor (B):** each Hex jump gives +30% attack speed for 4s and +20 charge.
- **Levers:** charge rate (more fuses lit), CHA.

## Rico: pick the fight (Slayer · Martial)
**Loop:** shove one foe away from its friends, follow it in, and win the one-on-one.
- **Sneak Attack:** every 2.5s, a strike on a foe no other hero is fighting, **or on the foe Rico is dueling**, deals +2d6/tier + DEX.
- **Fancy Footwork (100):** **Shove your target 1 square away from its nearest ally and step in after it**, Taunt it for 1.5 / 2.5 / 3.5s, trigger Sneak Attack, and **heal 2d6/tier + 2×CHA** (was: a Ward and +20% Evasion).
- **Master Duelist (A):** unchanged. **Panache (B):** Footwork steals 3 AC from the dueled foe for 4s, and **killing it restores 40 charge** (was: charge when he evades).
- **Levers:** DEX (Sneak Attack), on-hit dice, attack speed.

## Falcorn: chain the dive (Reaper · Martial)
**Loop:** dive the backline, and every kill reloads the next dive.
- **Rage:** **each kill grants +2 Rage (+2 Falcon Dive damage each) and restores 40 charge** (was: Rage also from attacks, +1 attack damage per stack).
- **Falcon Dive (100):** Soar untargetable (0.8s), then slam the farthest foe for **4d10/tier** + 2×STR (+2 per Rage) (was 3d8). High splashes half to adjacent foes and Stuns them 1s.
- Paths unchanged (Apex Predator, Gale Wings).
- **Levers:** charge rate and starting charge (his missing hook), STR.

## Kaska: land and endure (Slayer · Martial)
**Loop:** pounce on the farthest foe and fight it out in Moon Beast form, healing herself with every hit.
- **Wild Shape:** In Moon Beast form, Kaska gains +25% attack speed and **her hits heal Kaska 1d4/tier** (was: the lowest-HP ally).
- **Moon Pounce (180):** On Mid/High, leap to the farthest foe, strike for 5d8/tier + 3×STR, and enter Moon Beast form with **4d10/tier + 3×CON bonus HP** (was: also heal an ally and Restrain).
- Panther / Dire Bear: unchanged, except heal-on-hit heals Kaska. Role becomes Damage (no longer Support).
- **Levers:** CON and HP (form HP), attack speed (heal on hit), STR.

**Smite rule (Luke, 30 Nov):** Smite is bonus Radiant damage added to a hit, never an attack of its own. Each hero's Smite feature sets the amount; whatever calls for a Smite (Dane's dueling swings, Maim's spin hits, "your next attack Smites") adds it to that hit.

## Test results (tier 1, `jobs`, 200 fights per hero; old → proposal)

| Hero | Win | Dies | Ally dies | Fight EHP | Damage/s | Casts / 30s | Value / cast |
|---|---|---|---|---|---|---|---|
| Sir Dane | 37 → 36% | 93 → 92% | 68 → 68% | 328 → 335 | 3.4 → 3.3 | 4.6 → 4.9 | 20 → 20 |
| Gilthrax (breath) | 27 → 32% | 97 → 95% | 78 → 79% | 283 → 282 | 2.3 → 4.8 | 3.5 → 3.4 | 13 → 13 |
| Lady Maim (spin) | 35 → **42%** | 93 → **89%** | 70 → 67% | 297 → 278 | 3.8 → 6.2 | 4.4 → 3.7 | (spin hits count as attacks in the bench) |
| Leagues (tentacles) | 37 → 40% | 75 → 72% | 80 → 78% | 166 → 166 | 5.1 → 5.6 (tier 3: 10.2 → 8.1) | 2.3 → 2.2 | (slams count as attacks in the bench) |
| Nettle | 34 → 32% | 77 → 81% | 82 → 82% | 189 → 172 | 5.2 → 5.5 | 2.2 → 2.1 | 10 → 11 |
| Rico | 27 → 25% | 98 → 98% | 78 → 80% | 218 → 212 | 4.3 → 4.3 | 1.5 → 1.4 | 21 → 17 |
| Falcorn (4d10 dive) | 32 → 30% | 77 → 78% | 78 → 79% | 191 → 191 | 5.0 → 5.2 | 1.4 → 2.0 | 24 → 24 |
| Kaska | 31 → 30% | 91 → 92% | 77 → 78% | 210 → 208 | 3.9 → 3.9 | 0.6 → 0.5 | 53 → 49 |

Win changes under about 3 points are noise. Every hero stays inside their job's targets.

**What the levers are worth** (`buffs`, items removed, win % points added for +3 key score / +3 CON / +30% attack speed; old → proposal):

| Hero | Key +3 | CON +3 | Speed +30% | Read |
|---|---|---|---|---|
| Sir Dane | +4 → **+9** | +8 → +11 | +2 → +6 | CHA now pays (Ward) |
| Lady Maim (spin) | +3 → **+10** | +3 → **+10** | +3 → +5 | CON is her stat (Smite, so healing, and HP) |
| Kaska | −2 → +5 | +0 → **+16** | +0 → **+21** | form HP and heal-on-hit: clear levers |
| Falcorn | +2 → +5 | +4 → +4 | +12 → +13 | (charge rate isn't in this test; kills now refund charge) |
| Gilthrax | +11 → +11 | +11 → +11 | +2 → +5 | CON feeds Ward, breath and HP |
| Leagues (tentacles) | +11 → +7 | — | +11 → +13 | CHA and attack speed now pull level |
| Nettle | +9 → +7 | +0 → +0 | +5 → +3 | |
| Rico | +0 → +2 | +7 → +2 | +6 → +4 | |

Per-cell noise is about ±3 points.

**Ability-off test** (win points lost with the hero's ability off, old → proposal): Dane 36 → 32, Gilthrax 29 → 27, Maim 19 → 17, Leagues 18 → 23 (the tentacles carry the kit), Nettle 14 → 16, Falcorn 19 → 16, **Kaska 3 → 11** (her cast now carries the kit), Rico 11 → 7 (his cast sets up the duel; Sneak Attack does the work).

**Whole runs** (300 per bot, seed 20000): never buys / sensible / engine **0 / 66 / 66% → 0 / 66 / 68%.**

**Nezznar boss check** (A / B / C, average of 3 seeds): 79 / 74 / 36% → 76 / 70 / 34%. One hero at a time, Sir Dane costs about 2 points and the others 0–1.

## Open points for Luke
- **Leagues and Nettle** lean on charge rate, which no item gives yet (the lever menu allows it). The item pass needs a charge-rate item at every rarity.
- **Rico** still casts rarely (1.4 per 30s). He's an attack-charged brawler with a 100-charge ability, and the cast is now his setup. A smaller ability (60 charge) would make the duel more frequent; it's a one-number change if you want it.
- **Damage targets raised (Luke, 30 Nov):** tanks 2–3 → **3–5** damage/s (Gilthrax's 4.8 is now on target); brawlers and attackers 4–5 → **5–6**; casters 4.5–5.5 → **5.5–6.5**. Still flagged high: Lady Maim 6.2 and Durn 6.1. Now flagged low: Bram 2.1, Kaska 3.9, Rico 4.3, Naill 4.5, Lumen 4.3, and the casters Cinder, Gains, Orlo and Chuk (4.6–4.9). Enemy damage goes up next, so the fight-EHP targets get rechecked in the encounter pass.

## Reproduce
```
cd tools/testbench
node bench.js jobs dane gilthrax lady_malice leagues nettle rico falcorn kaska --n 200 [--preset cast1]
node bench.js buffs dane gilthrax lady_malice leagues nettle rico falcorn kaska --only stat,as --n 100 [--preset cast1]
node bench.js castoff --n 100 [--preset cast1]
node bench.js bots bare sensible engine --n 300 --seed 20000 [--preset cast1]
node bench.js bosscheck --n 150 [--seed 30000] [--preset cast1]
node bench.js hoard --n 40 --reps 2 --preset cast1
```
Try a hero in the game: open `v025.html#offer=leagues,bram,dane` to get those three in the opening pick.
