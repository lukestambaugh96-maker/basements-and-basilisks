# Cast rework pass 2: frontliners and Rage (1 Dec 2026, proposal)

Bram, Juniper, Mother Laurel, Vela, Zark and Arthur from Luke's ideas of 1 Dec, then his follow-up the same evening (Bram's stats, Zark's swing, Juniper's Goodberry, and Rage for Falcorn, Pillar and Durn). Nothing is in the live config: run with `--preset cast2`. Rule each hero Approved, Rejected or with a note.

## House rules (Luke, 1 Dec)
- An ability does at most two things in its basic form. Paths can add a third.
- No Ward on a frontliner's ability unless Luke asks for it.
- One keyword per idea.

## Shared rules in this pass
- **Stagger (new keyword):** the foe can't act for a brief moment, and a cast it was charging is interrupted (it keeps part of the charge, like a Stun). No Stun immunity, no free crits. Payoffs read "Staggered or Stunned".
- **Burn stacks for everyone:** each application lasts its own 3 seconds and they add up. Each source is credited its own stacks.
- **Rage:** each barbarian Rages on their own trigger with their own boost; no stacks. Half damage is Zark's alone.

## The kits
**Bram, the Forge Cleric (tank)**
- Base stats: AC 17 → 20, CON 16 → 18.
- **Forge Aura:** every 2s, each foe next to Bram gains 1 Burn per tier.
- **Hammer of the Forge:** strike for 3d8/tier + 2×WIS and Stagger (0.75 / 1 / 1.25s). No heal.
- Paths: **Soul of the Forge** (+2 AC), **Tempered Hammer** (the hammer also hits and Staggers every foe next to the target).

**Juniper: the heavy-HP bear (tank)**
- **Goodberry (60 charge):** eat a Goodberry and throw one to the lowest-HP ally; each heals 2d6/tier + WIS.
- **Wild Shape:** after her 3rd Goodberry she becomes a bear: 8d10/tier + 3×CON bonus HP, and claws that hit harder (2d6) and 30% faster until the bear's HP runs out. Then she starts counting berries again.
- Paths: **Bramble Bear** (every 3rd claw hit Restrains 1s), **Quick Harvest** (bear after 2 berries).

**Mother Laurel: the melee cornerstone (tank)**
- **Glaive Sweep:** her attacks hit every foe next to her. **Smite:** every 3rd attack Smites for 1d8/tier Radiant and heals her for the damage.
- **Garden of Faith:** the 3×3 squares around her bloom for 4 / 5 / 6s; allies in them heal 1d8/tier + CHA every second.
- Paths: **Warden** (Smites Restrain 1.5s), **Bruiser** (+20% attack speed).

**Vela: the Necrosis tank**
- **Ki:** when a foe with Necrosis hits her, she gains 1 Ki (max 5). Each Ki gives 2/tier HP regen per second for the fight.
- **Hand of Harm:** strike for 1d8/tier + 2×WIS and Stagger (0.5 / 0.75 / 1s), then drain the foe 3 times: each drain deals 1d6/tier, heals her that much and applies Necrosis (4s).
- Paths: **Plague Mask** (her attacks apply Necrosis 2s), **Hand of Mercy** (each drain also heals the lowest-HP ally for half).

**Zark: Rage on cast (tank)**
- **Rage:** whenever Zark casts, he Rages for 3 / 3.5 / 4s and takes half damage.
- **Bear Roar:** one big 360° swing: hit every foe next to him for 2d8/tier + STR and Stagger them (0.5 / 0.75 / 1s). No heal, no channel.
- Weakness: a Stun or Stagger before the Roar interrupts it.
- Paths: **Bear Totem** (Rage lasts 2s longer), **Wolf Totem** (allies next to him attack 20% faster while he rages).

**Arthur: Alert (brawler)**
- **Alert:** +100% attack speed and +50% move speed for 3s at the start of every fight, and the burst again for 2s whenever he switches target. Evasion removed.
- **Sweeping Strike:** hit every foe next to him for 2d8/tier + 2×STR, and gain a 2d6/tier Ward per foe hit.
- Paths: **Tripping Sweep** (the sweep Staggers 0.75s), **Initiative** (start every fight with a full charge).

**Falcorn: Rage on a kill (attacker)**
- **Rage:** each kill makes him Rage for 5s: +40% damage and his charge fills twice as fast. No stacks. Falcon Dive keeps cast pass 1's 4d10/tier.

**Pillar: Rage when he would die (brawler)**
- **Rage:** the first time Pillar would die, he Rages instead: he stays at 1 HP behind a Ward of 30% of his max HP that drains quickly (20% of it per second), and while it lasts he attacks 40% faster and his Maul's splash reaches 2 squares. The old Rage stacks are gone; Quake is unchanged.

**Durn: Rage when his Ward breaks (tank)**
- **Rage:** when his Ward breaks, he Rages for 4s and his thorns double. The old Rage stacks and their Bleed pulse are gone.

**Board:** Garden of Faith draws as blooming squares; Forge Aura as a ring of embers around Bram; "Stagger", "Rage", "Garden of Faith" and "Bear Form" callouts.

## Tuning notes
- **Bram:** a Burn every second made his damage 8.2/s; every 2s gives 6.7. AC 19 + CON 18 brought his toughness 222 → 250; AC 20 gives 256 (band 280–340).
- **Juniper:** at 100 charge the bear took too long (win 25–29%). 60 charge with an 8d10 + 3×CON bear: 43%. A 12d10 bear at 60 charge was 48%; 1d6 berries 34%.
- **Zark:** the swing brings his damage to 4.1 (was 1.5 with no swing). He wins 50%, the highest here.
- **Falcorn:** a 25% damage, +50% charge Rage for 4s lost damage against cast pass 1's stacks (31%); 40% damage, double charge, 5s matches it (34%).
- **Pillar:** a 60% Ward made him 45% and very tough; 30% Ward draining 20%/s gives 41%.
- **Found and fixed:** Stagger first borrowed Stun's "melee hits always crit" rule (hidden math, removed); stacked Burn was credited to whoever applied last (now each source gets its own).

## Test results (tier 1, `jobs`, 400 fights; live → proposal)

| Hero | Win | Dies | Fight EHP | Damage/s | Ability off costs |
|---|---|---|---|---|---|
| Bram | 36 → 35% | 91 → 94% | 304 → 256 LOW | 2.1 → 6.7 HIGH | 23 → 12 |
| Juniper | 33 → 43% | 94 → 83% | 240 → 338 | 3.4 → 2.2 LOW | 27 → 31 |
| Mother Laurel | 32 → 37% | 94 → 88% | 264 → 298 | 4.1 → 3.0 | 28 → 9 |
| Vela | 37 → 38% | 89 → 82% | 300 → 295 | 4.1 → 3.9 | 26 → 21 |
| Zark | 41 → 50% | 91 → 81% | 287 → 245* | 5.4 → 4.1 | 9 → 19 |
| Arthur | 36 → 33% | 92 → 95% | 256 → 223 | 5.5 → 6.3 | 20 → 29 |
| Falcorn | 35 → 34% | 74 → 76% | 191 → 191 | 5.2 → 5.2 | 21 → 20 |
| Pillar | 31 → 41% | 94 → 91% | 238 → 296 | 4.9 → 5.1 | 14 → 19 |
| Durn | 40 → 41% | 88 → 87% | 296 → 296 | 6.1 → 5.6 | 16 → 19 |

*The bench's toughness number ignores Rage's half damage.

**Whole runs** (300 per bot): sensible / engine 69 / 68% (seed 20000) and 62 / 67% (seed 21000), against live 69 / 68% and 60 / 63%. **Nezznar boss check** (full party A / B / C): 81 / 75 / 50% live → 82 / 79 / 49%.

## Paths (`paths`, party HP lost %, tier 2 with no path → path A / path B; regular fights, bosses in brackets)

| Hero | Path A | Path B | Read |
|---|---|---|---|
| Bram | Soul of the Forge 51 → 50 (18 → 17) | Tempered Hammer 51 → 49 (18 → 18) | both flat |
| Juniper | Bramble Bear 37 → 37 (11 → 11) | Quick Harvest 37 → 32 (11 → 9) | B works, A flat |
| Mother Laurel | Warden 53 → 52 (22 → 22) | Bruiser 53 → 52 (22 → 22) | both flat |
| Vela | Plague Mask 43 → 36 (14 → 9) | Hand of Mercy 43 → 43 (14 → 13) | A works, B flat |
| Zark | Bear Totem 64 → 62 (23 → 22) | Wolf Totem 64 → 63 (23 → 23) | both flat |
| Arthur | Tripping Sweep 22 → 21 (6 → 6) | Initiative 22 → 19 (6 → 7) | B small, A flat |
| Falcorn | Apex Predator 34 → 34 (10 → 9) | Gale Wings 34 → 33 (10 → 8) | small |
| Pillar | Unbreakable 59 → 56 (16 → 15) | Avalanche 59 → 56 (16 → 15) | small |
| Durn | Ironhide Spikes 66 → 54 (24 → 21) | Bloodied Chicken 66 → 56 (24 → 22) | both work |

Pillar's and Durn's paths still mention the old Rage stacks and need rewriting.

## Hooks (1 Dec evening, after the hook check)
- **Bram, Burn payoff too (Luke's design):** Forge Aura stays a plain passive. **Channel Divinity:** when Bram drops below 50% HP, he regenerates HP each second equal to the Burn on all enemies, for the rest of the fight. A restored Channel Divinity (Divine Intervention) fires again and adds a second layer; Miracle Hour triggers on it. Toughness 256 → 284 (inside the tank band), win 35 → 41%. (An earlier version, 2 HP per Burn stack on adjacent foes every 3s, gave 282 / 40%.)
- **Arthur, control payoff:** Action Surge's burst also fires when he hits a Staggered or Stunned foe. It fires only 13 times in 200 bench fights today, because few heroes in today's parties Stagger or Stun; it needs the control family (Zark, Bram, Pillar) beside him.
- **Falcorn, clean-up:** Falcon Dive goes for the lowest-HP foe in the back half instead of the farthest. Damage 5.1 → 5.3.
- **Pillar, healer payoff:** while he rages, healing he receives refills his Ward. Rarely matters in solo tests (needs a healer in the window).
- **Class keywords restored:** Gilthrax's feature is Action Surge (Dragon Breath) again, as Luke specified; Arthur's Alert is written as his Action Surge. Bram keeps Channel Divinity (above).

## Open points for Luke
- **Bram:** with Channel Divinity his toughness is 284 (inside the band); his damage is still above it (6.5 vs 3–5). His Channel Divinity is now his Burn payoff.
- **Zark (50%) and Juniper (43%)** now top the frontline. Fine while enemy damage is due to rise; trim if they stay on top after the encounter pass.
- **Paths:** most are flat or small. A rewrite pass is next.

## Reproduce
```
cd tools/testbench
node bench.js jobs bram juniper laurel vela zark arthur falcorn pillar durn --n 400 [--preset cast2]
node bench.js castoff --n 150 [--preset cast2]
node bench.js paths <hero> --n 200 --reps 2 --preset cast2
node bench.js bots bare sensible engine --n 300 --seed 20000 [--preset cast2]
node bench.js bosscheck --n 150 [--preset cast2]
```
