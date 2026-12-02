# Session recap: 30 Nov to 1 Dec 2026 (Luke + Claude)

What happened in this working session, the rules Luke set, what is live, what is waiting for his ruling, and what comes next. Read this before picking the work up.

## Baseline and order of work
- Baseline build: v0.25 on branch `feat/act2-act3-testbench` (`v025.html`). `main` is behind it.
- Order of work Luke agreed: **step 0 rules → cast rework → item rework → encounters.**
- Branches and PRs: `step0-rules` (**PR #8**) → `cast-pass1` (**PR #9**, stacked on #8). Merge #8 first, then #9. Everything below is on `cast-pass1`.

## How Luke works (standing rules)
- Approved changes go live. Reworks are proposals behind presets until he rules.
- His numbers are intent, not hard specs. Run the tests yourself and give him a review screen to rule on.
- Don't delete project files unless asked; log deletions in `claude/VERSIONS.md`.
- No dead items. Evasion stays rare (innate or buff). Hidden math is bad; universal rules and keywords are good.
- Keep kits clean and simple ("the simpler the better").
- **House rules for kits (1 Dec):** an ability does at most two things in its basic form (paths can add a third); no Ward on a frontliner's ability unless Luke asks; one keyword per idea.
- **Class features keep their class keyword** (Smite, Rage, Ki, Wild Shape, Channel Divinity, Action Surge, Sneak Attack, Pact, Favored Foe, Metamagic, Bardic Inspiration, Arcane Recovery). New ideas are expressed through the keyword. **Check with Luke before veering from a design principle.**
- **Hooks (1 Dec):** every hero should create a "YES!" moment in the shop, because something the player already has (team, items, homebrews, economy, run growth) makes them better. See `hook-audit.md`.

## Rules decided this session
- **Step 0 (PR #8):** casting pauses the attack timer; ability-size multiplier (small ×1, medium ×2, big ×3, nuke ×4) applied only to modifiers the card prints; frontline and support attack dice one size down (Vela exempt); item lever menu (on-hit dice, flat damage, key score, starting charge, charge rate, attack speed, HP, armour/resistance, regeneration; evasion rare, max 2 items).
- **Smite:** bonus Radiant damage added to a hit, never an attack of its own. Each hero's feature sets the amount; "next attack Smites" adds it to the next swing.
- **Damage targets (30 Nov):** tanks 3–5 damage/s, brawlers and attackers 5–6, casters 5.5–6.5 (supports unchanged). Enemy damage goes up in the encounter pass, then toughness targets get rechecked.
- **Stagger (new keyword, proposal):** brief can't-act that interrupts a cast; no Stun immunity; no free crits.
- **Burn stacks for everyone (proposal):** each application lasts its own 3s and they add up; damage credited per source.
- **Rage (proposal):** each barbarian has their own trigger and boost; no stacks. Half damage is Zark's alone.
- Psychic damage: Luke said to ignore it for now.

## Live (approved)
| Hero | What changed | Doc |
|---|---|---|
| Sir Dane | Compelled Duel: next 2 / 3 / 4 attacks on the dueled foe Smite; card text fixed | cast-pass1.md |
| Gilthrax | Action Surge (Dragon Breath): any Ward on him breaking breathes fire for half the Ward's size; Gilded Bulwark cast; paths Delicious Hoard (eat items for permanent stats + HP, 25% refund) / Gilded Scales | cast-pass1.md |
| Lady Maim (was Sister Victory) | Spin 1 / 1.5 / 2s hitting everything within 2 squares with weapon + Smite (1d4/tier + CON), heals half; Blood Tithe kept as is | cast-pass1.md |
| Leagues | Tentacle zone around his Hexed foe; tentacles slam a 2-square line on his attacks; paths Riptide Torrent / Grasping Tentacles; board tokens and animation | cast-pass1.md |
| Nettle | Fuse: Hexed foe explodes and the Hex jumps; her attacks on a Hexed foe add 1 Burn | cast-pass1.md |

## Waiting for Luke's ruling
- **Cast pass 2 (`--preset cast2`):** Bram (Forge Aura + Channel Divinity regen), Juniper (Goodberry → bear), Mother Laurel (Glaive Sweep + Garden of Faith), Vela (Necrosis Ki), Zark (Rage on cast, Bear Roar swing), Arthur (Action Surge burst, Sweeping Strike), and Rage for Falcorn, Pillar and Durn. Full kits, tuning and results in `cast-pass2.md`.
- **Cast pass 1 leftovers:** Kaska (pending review), Rico (paused; idea: Sneak Attack becomes the payoff for control).
- Older unruled cards: Act 1 encounters, Nezznar boss.

## Next steps
1. **Path rewrite.** Most cast-pass-2 paths test flat. Pitched replacements: Bram (Soul of the Forge: Burning foes deal 20% less damage to him; Tempered Hammer: hammer adds 3 Burn/tier), Juniper (Great Bear: bear has 50% more HP), Laurel (Sanctuary: allies in the Garden take 20% less damage; Martyr's Glaive: her Smite heals allies next to her), Vela (Grave Touch: foes with Necrosis deal 20% less damage), Zark (Bear Totem: Taunts foes next to him while raging; Wolf Totem: Roar reaches 2 squares), Arthur (Cleaving Sweep: sweep reaches 2 squares), Pillar and Durn (drop the old Rage-stack wording; Durn's Bloodied Chicken Rages below half HP).
2. **Damage dealers as payoffs** (hook audit): Rico as the control payoff first, then the self-contained attackers (Lorcan, Maxim, Naill, Suna, Corvin) and casters (Chuk, Cinder).
3. **Item pass** against the lever menu, with keyword items: charge rate (Juniper, Zark, Leagues, Nettle, Falcorn), Necrosis sources (Vela), Burn and Stagger payoffs.
4. **Encounter pass:** raise enemy damage, recheck toughness targets, whole runs and the Nezznar check.

## Bench additions this session (`tools/testbench/`)
- `node bench.js hoard --preset cast1`: Gilthrax investment test (frontliner swapped for Gilthrax, fed k items).
- `--starter <hero>`, `--t2 '{"hero":0}'`, `--feed none|stones|all` for whole runs (`bots`, `act2`, `act3`).
- Presets: `cast1.json` (Rico, Falcorn, Kaska leftovers), `cast2.json` (this pass).
- Engine: Stagger control, stacking Burn (flag `rules.statuses.burnStacks`), Rage damage cut / damage boost / charge boost, sprint (move speed), a one-time "would die" hook (`onLethal`), healing that refills a Ward during Pillar's Rage.
- The preview build for proposals is made from a copy with `cast1` and `cast2` merged and the proposal card texts patched in (see `cast-pass2.md`).

## Where things are
- Docs: `docs/v0.25/step0-rules.md`, `cast-pass1.md`, `cast-pass2.md`, `hook-audit.md`, `REVIEW-QUEUE.md`, `HANDOFF.md`.
- claude.ai (Luke's artifacts): review doc "B&B Cast Pass 1: Shortlist Rework" (cast pass 1 and 2 sections, approvals marked), sheet "B&B Hero Hook Audit". The Project "Basement & Basilisks" mirrors the docs under `claude/`.
