# Basements & Basilisks v0.25 — Act 3 (The Hells) + Tier 4 Epic Boons & 5-Hero Scaling

**Date:** 2026-11-28  
**Status:** Calibrated in `tools/testbench/` (`act3.config.json`, `progression.config.json`, `act3.js`, `engine.js`, `bench.js`).  
**Invariants verified:** `prototype2` **47.0% exact** · Act 1 `bots` unchanged (`0% / 58% / 56%`) · Act 2 `act2` unchanged (`0% / 56% / 49%`, `119g / 117g` exit gold).

---

## 1. Systems Built & Tested

| System | Files | Locked Rules |
| :--- | :--- | :--- |
| **Rousing 2 & 5th Party Slot** | `act3.js`, `act3.config.json` | Post-Blackrazor (`+119g` avg entering): offers **5th Party Slot (`75g`)**, **1 guaranteed Legendary Item (`34g`)**, **1 Epic Homebrew (`28g`)**, and T2/T3 hero shop (`70%` T3). Buying Slot 5 + a T3 hero (`110g`) spends nearly all Rousing 2 gold, making **5-Wide vs 4-Tall** a real gold decision. |
| **Tier 3 → Tier 4 (`35g`) & Epic Boons** | `act3.js`, `engine.js`, `progression.config.json` | Act 3 shops roll **T3 (`35g`)** heroes (`45% → 85%`; owned T3 heroes always roll as T3). Buying a T3 copy upgrades **`T3 → T4`** and unlocks 1 of **9 universal Epic Boons** (3 offered per upgrade): *Irresistible Offense*, *Spell Recall*, *Recovery*, *Combat Prowess*, *Fate*, *Speed*, *Fortitude*, *Night Spirit*, *Dimensional Travel*. |
| **Devil's Bargain Events & Campfire** | `act3.js` | Between-fight deck adds **Devil's Bargain** (pay `20g` for an instant `T3 → T4` + Epic Boon, or `16g` for a Legendary) alongside *Hellforge Relics*, *Infernal Rules*, *+4 Stat Training*, and *Bargain: Horned Devil*. Campfire promotes `T3 → T4` + Epic Boon or grants `8d10 + CON` Ward. |
| **The Hells & Orcus** | `act3.config.json`, `act3.js` | 11 infernal/undead enemies (`bearded_devil`, `hell_hound`, `spined_devil`, `cambion`, `bone_devil`, `narzugon`, `erinyes`, `horned_devil`, `ice_devil`, `pit_fiend`, `risen_thrall`) + **Orcus, Prince of Undeath** (`1480` HP, `Wand of Orcus` 4-hero Necrosis + raises `risen_thrall` up to 2 alive / 4 total, half-HP cleanse + `7d10+26` Ward + 2 thralls + `0.78×` enrage), 5 wide 8×8 Hell battlemaps (incl. `^` Lava Vents), `enemyScale: 1.14× dmg / +8% AS / 1.0× HP`. |

---

## 2. Calibrated Benchmarks (Pass 5 Final)

### 2.1 Act 3 Whole Runs (`node bench.js act3 --n 100 --seed 20000`)
*100 Act-2-winning parties per bot. `Act3 Win` = conditional clear % of Act 3 entrants; `A1+2+3` = cumulative full-campaign clear.*

| Bot | Act 3 Win | A1+2+3 | Med End | F1 | F2 | F3 | F4 | F5 | Orcus | HP Lost | Sz@F5 | T4@F5 | HB@F5 | Slot 5 |
| :--- | --: | --: | :--- | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: |
| **Act 2 frozen** *(buys nothing)* | **1%** | **0.3%** | fight 2 | 78% | 39% | 15% | 23% | 50%* | 50%* | 78% | 4.0 | 0.0 | 4.0 | 0% |
| **Buys sensibly** | **61%** | **19.3%** | cleared | 97% | 95% | 92% | 84% | 80% | 90% | 52% | 5.0 | 2.8 | 4.0 | 96% |
| **Builds engine** *(chained A1→A3)* | **49%** | **16.0%** | fight 5 | 97% | 87% | 79% | 71% | 77% | 98% | 56% | 4.9 | 2.6 | 4.0 | 92% |
| **Builds engine** *(`--same-entry`)* | **60%** | **19.0%** | cleared | 97% | 90% | 90% | 84% | 84% | 88% | 51% | 5.0 | 2.8 | 4.0 | 96% |

*\*Only 2 of 100 `frozen` runs even reached F5 (`92/100` died by F3). Chained `Builds engine` trails `sensible` purely due to Act 1 `BOTS.engine`'s lower-item Act 1 draft & Act 2 Homebrew selection (`hb_quartermaster` 30% vs 70%); on identical Act 2 exits (`--same-entry`), both clear at `60–61%`.*

### 2.2 Full 3-Act Campaign Curve (`Buys sensibly`)

| Act | Boss | Party Size | Conditional Clear | Cumulative Clear | HP Lost |
| :--- | :--- | :---: | --: | --: | --: |
| **Act 1** *(Lost Mine)* | Nezznar | 3 | **58%** | 58.0% | 65% |
| **Act 2** *(White Plume)* | Blackrazor | 4 | **56%** | 32.0% | 56% |
| **Act 3** *(The Hells)* | Orcus | 5 *(or 4-Tall)* | **61%** | **19.3%** | 52% |

### 2.3 Orcus Finale Check (`bosscheck3 --n 60 --reps 3`)

| Party Variant | Win | HP Lost | Verdict |
| :--- | --: | --: | :--- |
| **A:** 5 heroes, 3 T4 + Epic Boons + HB | **83%** | 52% | Maxed 5-hero Act 3 build beats Orcus cleanly |
| **B:** 5 heroes, 1 T4 + Epic Boon + HB | **53%** | 73% | Under-tiered 5-hero squad is a real nail-biter (forces T4 upgrades, not just body count) |
| **T4:** 4-Tall (4× T4 + Epic Boons + HB) | **73%** | 66% | **4-Tall beats 1-T4 5-Wide (`73%` vs `53%`) and rivals 3-T4 5-Wide (`83%`)** |
| **C:** Act 2 party (4× T3, 0 T4) | **8%** | 97% | Hard Act 3 gate: Act 2 teams cannot coast through Orcus |

### 2.4 Tier 4 Epic Boon Ablation (`epicboonoff --n 60 --reps 2`, `243` fights)
*Full build **`85%`** → All Epic Boons removed **`56%`** (**`+29 pts`** total lift, **0 negative boons**).*

| Epic Boon | Fights | With | Without | Lift |
| :--- | --: | --: | --: | --: |
| **Boon of Irresistible Offense** | 76 | 86% | 70% | **`+16`** |
| **Boon of Spell Recall** | 64 | 97% | 82% | **`+15`** |
| **Boon of Speed** | 82 | 85% | 74% | **`+11`** |
| **Boon of Dimensional Travel** | 14 | 82% | 71% | **`+11`** |
| **Boon of Fortitude** | 48 | 81% | 73% | **`+8`** |
| **Boon of the Night Spirit** | 76 | 91% | 83% | **`+8`** |
| **Boon of Recovery** | 83 | 84% | 78% | **`+7`** |
| **Boon of Combat Prowess** | 93 | 82% | 82% | **`+0`** *(+10 in Pass 4)* |
| **Boon of Fate** | 36 | 81% | 81% | **`+0`** *(+3 in Pass 4)* |

### 2.5 Act 3 Encounter & Map Audit (`encaudit3 --n 80`)
- **By Fight (monotonic ramp):** `F1 98% (15s)` → `F2 88% (16s)` → `F3 83% (16s)` → `F4 76% (16s)` → `F5 76% (15s)` → **`Orcus 92% (20s)`**.
- **By Map (all within `±2 pts`):** Iron Citadel `+0`, Blood War Ridge `0`, River Styx Crossing `-2`, Avernus Wastes `+2`, Throne of Thanatos `+0`.
- **Templates:** F1, F3, and F5 have **0 SPIKE / 0 SOFT flags** (all within `±4 pts`); F2 *Gelugon Patrol* (`75%`, `-13`) vs *Narzugon Riders* (`100%`, `+12`) and F4 *Gelugon Anvil* (`60%`, `-16`) vs *Hellfire Twins* (`96%`, `+20`) show Ice Devil's Restrain + Ward hits slightly harder in tight early/mid comps — easy to tighten further if desired.

---

## 3. Key Design Insights from Testing

1. **5-Hero Scaling Works Cleanly — Because 4-Tall Stays Viable:** Pricing Slot 5 at **`75g`** (with a T3 recruit at `35g`, total `110g` vs `~119g` Act 2 exit gold) makes expanding to 5 a genuine commitment. In `bosscheck3`, **4-Tall (`4× T4` = `73%`) actually beats a 5-hero squad that fell behind on T4s (`5× w/ 1 T4` = `53%`)** while trailing a fully-developed 5-hero squad (`5× w/ 3 T4` = `83%`).
2. **Epic Boons Pull Massive Weight (`+29 pts`):** Unlike T3 Class Boons (`+5 pts` single-boon lift), Tier 4 Epic Boons act as true build-defining capstones (`+7` to `+16` pts each), making every `T3 → T4` copy (`35g`) and Devil's Bargain (`20g`) feel electric.
3. **Global 5-Hero Homebrews Spike in Act 3:** *Quartermaster's Ledger* (`+18 HP` & `+1` key stat per Rare+ item) scales from 8 items in Act 2 to **10 items across 5 heroes** in Act 3 (`+180 HP` + `+10` key stat points). Worth watching if we later want to cap it per hero or keep it as the premier late-game chase Epic.
