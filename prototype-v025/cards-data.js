'use strict';
// Player-facing tabletop card copy, Multiclass trigger descriptions, and keyword/stat glossary.
// Every trigger, stack, and number matches tools/testbench/config/*.config.json, engine.js, and behaviour.js.

const HERO_CARDS = {
  arthur: {
    tagline: "Rushdown Attacker",
    feature: "Action Surge (Alert): +100% attack speed and +50% move speed for 3s at fight start, and for 2s whenever Arthur switches target or hits a Staggered or Stunned foe.",
    abilityName: "Sweeping Strike",
    ability: "Strike every adjacent foe for 2d8/tier + 2×STR physical damage and gain a 2d6/tier Ward per foe hit.",
    paths: [
      { name: "Cleaving Sweep", text: "Sweeping Strike reaches 2 squares and Staggers all foes hit for 0.75s." },
      { name: "Initiative", text: "Start every fight with full ability charge." },
    ],
  },
  bram: {
    tagline: "Burning Aura",
    feature: "Forge Aura: Every 4s, adjacent foes gain 1/tier Burn. Channel Divinity (1/fight): Below 50% HP, Bram regenerates HP each second equal to the Burn on all enemies for the rest of the fight.",
    abilityName: "Forge Hammer",
    ability: "Smash your target for 4d8/tier + 2×WIS physical damage and Stagger them for 0.75 / 1 / 1.25s.",
    paths: [
      { name: "Soul of the Forge", text: "Burning foes deal 20% less damage to Bram." },
      { name: "Tempered Hammer", text: "Forge Hammer cleaves adjacent foes and adds 3/tier Burn to each foe hit." },
    ],
  },
  faelan: {
    tagline: "Arcane Warder",
    feature: 'Arcane Recovery: Each time a Ward Faelan cast absorbs a hit, Faelan gains +10 charge (up to 3 times per Shield).',
    abilityName: 'Shield',
    ability: 'Grant the lowest-HP ally a Ward of 2d10 / 3d10 / 4d10 per tier + 2×INT.',
    paths: [
      { name: 'Projected Ward', text: 'Casting Shield also grants a second ally a Ward for 40% of the Shield value.' },
      { name: 'Shared Recovery', text: 'Each Arcane Recovery trigger also grants +20 charge to your highest-damage ally.' },
    ],
  },
  wallaby: {
    tagline: "Backstab Skirmisher",
    feature: "Sneak Attack: When an ally is attacking Wallaby’s target, throw a bonus dagger dealing +1d6/tier damage (1.5s cooldown).",
    abilityName: "Dagger Toss",
    ability: "Throw 1 / 2 / 3 daggers (1d4/tier + DEX each) at foes within 3 squares and trigger Sneak Attack.",
    paths: [
      { name: "Cutthroat", text: "Sneak Attack deals +1d8/tier on a 1.5s cooldown. Killing a foe refunds 60 charge (1s cooldown)." },
      { name: "Pickpocket", text: "Killing any foe drops +2 gold (max 6g/fight) and adds +1d4/tier to Sneak Attack." },
    ],
  },
  dane: {
    tagline: "Riposte Duelist",
    feature: 'Smite: Divine Smite deals +1d8/tier Radiant damage on hit.',
    abilityName: 'Compelled Duel',
    ability: 'Taunt the deadliest foe within 3 squares for 2 / 3 / 4s and gain a 2d8 / 3d8 / 4d8 per tier + 2×CHA Ward. Your next 2 / 3 / 4 attacks on that foe Smite.',
    paths: [
      { name: 'Duelist', text: 'Each dueled foe that dies permanently adds +1d8 to Divine Smite for the rest of the run (max +5d8).' },
      { name: 'Retribution', text: 'When his dueled foe hits Dane, his next attack Smites.' },
    ],
  },
  lorcan: {
    tagline: "Marked Volley",
    feature: "Favored Foe: Basic attacks apply Hunter’s Mark and deal +1d4/tier extra physical damage to any Marked foe (ally Marks count).",
    abilityName: "Twin Shot",
    ability: "For 3 / 4 / 5s, every Longbow attack fires a second arrow at your target and a bonus arrow at another Marked foe in range.",
    paths: [
      { name: "Colossus Slayer", text: "Favored Foe upgrades to +2d6/tier against Marked foes above 50% HP." },
      { name: "Horde Breaker", text: "Twin Shot hits up to 2 extra foes; Marked kills jump Mark, cleave adjacent foes, and grant +30% attack speed (3s)." },
    ],
  },
  juniper: {
    tagline: "Wild Shape Tank",
    feature: "Wild Shape: After her 3rd Goodberry, Juniper becomes a Bear with 8d10/tier + 3×CON bonus HP, 2d6 claws, and +30% attack speed until depleted.",
    abilityName: "Goodberry",
    ability: "Eat a Goodberry and toss one to the lowest-HP ally, healing each for 2d6/tier + WIS.",
    paths: [
      { name: "Great Bear", text: "Bear Form gains +50% more bonus HP." },
      { name: "Quick Harvest", text: "Transform into Bear Form after every 2nd Goodberry." },
    ],
  },
  rosalind: {
    tagline: "Inspiration & Shred",
    feature: "Bardic Inspiration: Grants 1 / 1 / 2 allies a 1d10/tier Inspiration die and Advantage on their next ability roll.",
    abilityName: "Dissonant Whispers",
    ability: "Deal 1d6/tier + 2×CHA magic damage, shred -3 SR (3s), Slow 30% (High Stuns 1s), and inspire allies.",
    paths: [
      { name: "Cutting Words", text: "Dissonant Whispers hits 2 foes. When an ally spends Inspiration, strike their attacker for 1d8/tier magic damage and Slow 35% (2s)." },
      { name: "Heroism", text: "Inspired allies also gain a 2d8/tier + CHA Ward and +20 ability charge." },
    ],
  },
  zark: {
    tagline: "Raging Cleaver",
    feature: "Rage: Whenever Zark casts, he Rages for 3 / 3.5 / 4s and takes half damage.",
    abilityName: "Bear Roar",
    ability: "Swing in a full circle, hitting every adjacent foe for 2d8/tier + 2×STR physical damage and Staggering them for 0.5 / 0.75 / 1s.",
    paths: [
      { name: "Bear Totem", text: "Rage lasts +2s longer, Taunts adjacent foes, and heals Zark for 15% max HP on cast." },
      { name: "Wolf Totem", text: "Bear Roar reaches 2 squares and grants all allies +25% attack speed while Zark Rages." },
    ],
  },
  naill: {
    tagline: "Ki Combo Duelist",
    feature: "Ki: Gain +1 Ki on every basic attack (max 5). Each Ki grants +4% attack speed; at 5 Ki, Flurry of Blows gains +1 strike and Stuns for 1s.",
    abilityName: "Flurry of Blows",
    ability: "Unleash rapid Unarmed Strikes against your target (+1 strike and 1s Stun at 5 Ki).",
    paths: [
      { name: "Stunning Strike", text: "At 5 Ki, Flurry of Blows Stuns for 1.5s and restores +25 charge." },
      { name: "Combo Flow", text: "At 5 Ki, Flurry gains +1 strike, grants 25% damage reduction (3s), and dashes to the next foe on kill." },
    ],
  },
  nettle: {
    tagline: "Hex & Burn Caster",
    feature: 'Pact: Nettle\u2019s attacks on a Hexed foe add 1 Burn (Burn stacks). When a Hexed foe dies, it explodes for 2d6/tier + CHA magic damage to adjacent foes, Burns them (2/tier), and Hex jumps to the nearest foe.',
    abilityName: 'Hex Blast',
    ability: 'Hex the target, blast it for 3d6/tier + 2×CHA magic damage, and Burn it (0 / 2 / 4+ per tier).',
    paths: [
      { name: 'Hellfire Pact', text: 'Explosions reach 2 squares and Hex every foe they hit.' },
      { name: "Fiend's Favor", text: 'Each Hex jump gives Nettle +30% attack speed for 4s and +20 charge.' },
    ],
  },

  pillar: {
    tagline: "Unmovable Wall",
    feature: "Rage: The first time Pillar would die, he stays at 1 HP behind a draining Ward (30% max HP; healing refills it), attacking 40% faster with 2-square Maul splash.",
    abilityName: "Earthshaker Quake",
    ability: "Smash all adjacent foes for 8d6/tier physical damage and Stun them for 1 / 1.5 / 2s.",
    paths: [
      { name: "Unbreakable", text: "+3 AC, and Last-Stand Rage Ward increases to 45% max HP." },
      { name: "Avalanche", text: "Earthshaker Quake reaches 2 squares and fires automatically when Pillar enters Rage." },
    ],
  },
  laurel: {
    tagline: "Healing Paladin",
    feature: "Glaive Sweep: Attacks hit every adjacent foe. Smite: Every 3rd attack Smites for +1d8/tier Radiant and heals Laurel for the damage.",
    abilityName: "Garden of Faith",
    ability: "Bloom the 3×3 squares around Laurel for 4 / 5 / 6s; allies inside heal 1d8/tier + 2×CHA every second.",
    paths: [
      { name: "Sanctuary", text: "Allies inside Garden of Faith take 20% less damage." },
      { name: "Martyr’s Glaive", text: "Smite triggers every 2nd attack and heals all adjacent allies for 100% of Smite damage dealt." },
    ],
  },
  lumen: {
    tagline: "Radiant Beam Healer",
    feature: "Pact: Sacred Beam applies Hex on hit (deals Radiant damage). Damaging a Hexed foe heals the lowest-HP ally for 2d6/tier + CHA (3s cooldown).",
    abilityName: "Celestial Beam",
    ability: "Fire a Radiant beam in a line, applying Hex and dealing 3d8/tier + 2×CHA Radiant damage to every enemy hit.",
    paths: [
      { name: "Searing Light", text: "Celestial Beam gains +2 dice for each extra enemy hit; Sacred Beam deals +1d6 Radiant to Hexed foes." },
      { name: "Healing Light", text: "Pact heals 2 allies for 2d8/tier + CHA on a 2s cooldown." },
    ],
  },
  jamison: {
    tagline: "Peaceful Healer",
    feature: 'Channel Divinity (1/fight): The first time an ally drops below 35% HP, equalize HP % across all allies and grant everyone a 1d6/tier Ward.',
    abilityName: 'Emboldening Bond',
    ability: 'Bond Jamison with 1 / 2 / 2 allies for 6s and heal the lowest bonded ally for 2d6/tier + 2×CHA. Heals, Wards, and attack speed buffs on a bonded ally share 50% to other bonded allies.',
    paths: [
      { name: 'Balm of Peace', text: 'Bond sharing increases to 100%, and casting also heals Jamison for 1d8/tier.' },
      { name: 'Protective Bond', text: 'Hits of 10+ damage on a bonded ally grant them a 1d6/tier Ward (3s cooldown). Every 3rd cast restores Channel Divinity.' },
    ],
  },
  zoe: {
    tagline: "Runic Enchanter",
    feature: 'Action Surge: Whenever Zoe casts Rummage, she immediately takes an extra weapon attack.',
    abilityName: 'Rummage',
    ability: 'Supply 1 / 1 / 2 allies with a Potion (heal), Spare Shield (Ward), or Whetstone (bonus attack dice), adding +1 die per item that ally holds.',
    paths: [
      { name: 'Rune Knight', text: 'Casting Rummage grants Zoe a 2d6/tier Ward and adds +1d6/tier physical damage to her attacks for 4s.' },
      { name: 'Quartermaster', text: 'Supplies +1 extra ally per cast and restores +15 charge to every supplied ally.' },
    ],
  },
  gilthrax: {
    tagline: "Gold-Fed Dragon",
    feature: 'Action Surge: Whenever a Ward on Gilthrax breaks, he breathes fire in a 2-square cone at his nearest foe, dealing half that Ward\u2019s size as magic damage.',
    abilityName: 'Gilded Bulwark',
    ability: 'Gain a 1d6 / 1d8 / 2d8 per tier + 2×CON Ward, +5 per item held (+5 more per Rare/Epic item).',
    paths: [
      { name: 'Delicious Hoard', text: 'Once per shop visit, Gilthrax can eat 1 equipped item. It\u2019s destroyed; he permanently keeps its ability scores plus bonus Max HP (Uncommon +6, Rare +12, Epic +18, Legendary +24), and refunds 25% gold.' },
      { name: 'Gilded Scales', text: 'Gain +2 AC and +1 SR for every item Gilthrax holds.' },
    ],
  },
  velith: {
    tagline: "Venom Assassin",
    feature: "Sneak Attack: Starts in Stealth. Attacks apply 1 Poison and trigger a bonus strike (+1d4/tier + 1 Poison, 2.5s cd) against any Poisoned foe or from Stealth.",
    abilityName: "Shadow Ambush",
    ability: "On Mid/High, leap behind the lowest-HP foe, Crit, apply Poison (double on High), and trigger Sneak Attack.",
    paths: [
      { name: "Assassin", text: "Sneak Attack executes non-boss enemies below 30% HP." },
      { name: "Poisoner", text: "Sneak Attack spreads 4 Poison to all enemies adjacent to the target." },
    ],
  },
  cinder: {
    tagline: "Twin-Cast Pyromancer",
    feature: "Metamagic: Each Fire Bolt grants +1 Sorcery Point (max 4). Casting at 4 SP spends all 4 to cast twice.",
    abilityName: "Scorching Ray",
    ability: "Fire 2 / 3 / 4 rays dealing 2d6/tier + 2×CHA magic damage each (+1d6/tier bonus damage against Burning foes).",
    paths: [
      { name: "Scorched Earth", text: "Rays splash 1d4/tier to adjacent foes and ignite burning ground tiles (1d4/s for 2s)." },
      { name: "Living Flame", text: "Fire Bolt becomes 1d6/tier + CHA. Casting grants 1 / 1 / 2 Flame stacks (+20% attack speed each)." },
    ],
  },
  gains: {
    tagline: "Gilded Nuker",
    feature: "Arcane Recovery: Whenever gold drops in combat, Gains recovers +30 charge.",
    abilityName: "Gilded Beam",
    ability: "Blast the highest-HP enemy for 10d8/tier + 3×INT magic damage, drop +1 gold on hit, and gild the target (+1 gold on death).",
    paths: [
      { name: "Compound Interest", text: "Gilded Beam gains +3d8 damage, plus +2d8 for every 10 gold you hold (max +8d8 bonus)." },
      { name: "Liquid Assets", text: "Beam drops +2 gold on hit, gilded kills drop +2 gold, and every gold drop grants +25 charge to all allies (+15 extra to Gains)." },
    ],
  },
  corvin: {
    tagline: "Shadow Ambusher",
    feature: "Favored Foe: Basic attacks against any Hunter’s Marked foe strike twice and Slow them by 20% for 1s (ally Marks count).",
    abilityName: "Twin Volley",
    ability: "Apply Hunter’s Mark and strike the target rapidly (2 / 3 / 4 hits).",
    paths: [
      { name: "Stalker’s Flurry", text: "Every basic attack against a Marked foe triggers an extra strike." },
      { name: "First Strike", text: "First cast grants all allies +15 charge; killing any Marked foe restores +25 charge." },
    ],
  },
  saint: {
    tagline: "Mirror Decoys",
    feature: "Channel Divinity (1/fight): The first time an ally drops below 35% HP, grant them Stealth (2s). Mirror Double HP scales +5% per WIS mod.",
    abilityName: "Invoke Mirror Double",
    ability: "Summon a Taunting Mirror Double of your frontmost wounded ally (45% HP + 5%/WIS, lasts 2 / 2.5 / 3s).",
    paths: [
      { name: "Invoke Duplicity", text: "Doubles last +1.5s, cast a Low copy of the ally’s ability, and Channel Divinity also summons a Double." },
      { name: "Cloak of Shadows", text: "When a Double expires, grant the ally Stealth (2s) and restore +25 charge to Saint." },
    ],
  },
  kaska: {
    tagline: "Pouncing Beast",
    feature: "Wild Shape: Moon Beast grants 3d10/tier + 2×CON bonus HP, +25% attack speed, heals Kaska 1d4/tier on hit, and howls on entry (+20% ally attack speed for 4s).",
    abilityName: "Moon Pounce",
    ability: "On Mid/High, leap to the farthest foe, strike for 3d8/tier + 2×STR, and enter Moon Beast form.",
    paths: [
      { name: "Panther", text: "Start every fight in Panther form (3d10/tier + CON bonus HP, +40% attack speed, 1d10 attacks, 1d6/tier self-heal on hit)." },
      { name: "Dire Bear", text: "Start every fight in Dire Bear form (5d10/tier + CON bonus HP, +3 AC, 2d6 attacks, 1d4/tier cleave, Taunt adjacent foes 2s)." },
    ],
  },
  toot: {
    tagline: "Coin Summoner",
    feature: 'Bardic Inspiration: Grants an ally a 1d6/tier Inspiration die and 3d6/tier + CHA Ward, healing Coin Soldiers for 1d8/tier and granting them +25% attack speed (3s). Surviving Coins drop +1 gold each.',
    abilityName: 'Animate Gold',
    ability: 'Summon 1 / 1 / 2 Coin Soldiers (max 3 alive; 30% HP, +2 AC, 1d4/tier attacks) and inspire an ally.',
    paths: [
      { name: 'Mint Condition', text: 'Start every fight with 1 Coin Soldier, max alive rises to 5, and Coin Soldiers attack 35% faster.' },
      { name: 'Golden Wall', text: 'Coin Soldiers gain +4 AC, Taunt adjacent foes (1.5s) on spawn, and explode for 2d6/tier magic damage on death.' },
    ],
  },
  father_gorr: {
    tagline: "Spectral War Priest",
    feature: "Channel Divinity (1/fight): When a foe drops below 50% HP, empower your next strike & Spiritual Weapon to Crit and ignore defenses. Spiritual Weapon strikes the farthest foe for 1d4 Radiant on attack.",
    abilityName: "War Priest’s Command",
    ability: "Strike your foe for 2d8/tier + 2×STR physical damage and command Spiritual Weapon to blast the farthest foe twice for 2d6/tier Radiant each.",
    paths: [
      { name: "Crusader’s Mantle", text: "Spiritual Weapon strikes splash 1d6/tier Radiant damage to all foes adjacent to the target." },
      { name: "War God’s Blessing", text: "Channel Divinity refreshes once per fight and grants all allies guaranteed Crit on their next strike plus +15 charge." },
    ],
  },
  morel: {
    tagline: "Spore Pod Summoner",
    feature: "Wild Shape: Symbiotic Entity grants 2d6/tier + CON bonus HP and speeds up Mushroom Pods by 25%. Pods pulse faster with Charge Rate and scale Poison with WIS.",
    abilityName: "Symbiotic Bloom",
    ability: "Enter Symbiotic Entity, deal 1d6/tier magic damage, and sprout 1 / 1 / 2 Mushroom Pods (max 3) that pulse Poison.",
    paths: [
      { name: "Spore Detonation", text: "Pods detonate on replacement or death, dealing 1d6/tier magic damage and applying Poison to adjacent foes." },
      { name: "Mycelial Network", text: "Every Mushroom Pod pulse also heals allies within 2 squares for 2d6/tier HP." },
    ],
  },
  tova: {
    tagline: "Falcon Striker",
    feature: "Favored Foe: Starts combat with a Falcon (45% HP, 15 AC, 20% Evasion). Every 3rd attack against a Hunter's Marked foe commands the Falcon to dive for 3d6/tier + WIS physical damage.",
    abilityName: "Falconer's Call",
    ability: "Apply Hunter's Mark to the farthest foe, heal or resummon your Falcon (60 / 80 / 100% HP), and command an immediate Falcon dive.",
    paths: [
      { name: 'Twin Hunt', text: 'Falcon gains +40% HP and +25% Evasion, dives every 2nd Marked attack, and deals +1d6/tier bonus dive damage.' },
      { name: 'Golden Talons', text: 'Falcon attacks 30% faster; every 3rd Marked strike or Marked kill drops +1 gold (max 3/fight) and grants Tova +30% attack speed (4s).' },
    ],
  },
  bellin: {
    tagline: "Undead Summoner",
    feature: 'Arcane Recovery: Starts with a Flesh Homunculus (45% HP, 14 AC). Whenever an enemy dies, Bellin recovers +35 charge and grafts +25% max HP, 35% heal, and +1d6/tier bonus strike damage onto the Homunculus.',
    abilityName: 'Death Knell',
    ability: 'Toll the bell for 3d6/tier magic damage (4d6/tier vs wounded foes; +1 die on High), apply Reverberate (8s), and revive a fallen Homunculus at 50% HP.',
    paths: [
      { name: 'Ossuary Abomination', text: 'Homunculus starts with 1 graft, deals +20% bonus damage chunks, and cleaves adjacent foes at 2+ grafts.' },
      { name: 'Soul Echo', text: 'Death Knell applies Reverberate to all foes and Necrosis (6s); Reverberating foes explode for 3d6/tier magic damage on death.' },
    ],
  },
  thia: {
    tagline: "Acorn Bombardier",
    feature: 'Wild Shape: Flaming Squirrel grants 2d8/tier + WIS bonus HP and +35% attack speed. Flaming Acorn basic attacks splash 1d4 magic damage and 1 Burn.',
    abilityName: 'Pinecone Barrage',
    ability: 'Enter or refresh Flaming Squirrel (+1d8/tier form HP) and lob 1 / 2 / 2 explosive pinecones dealing 2d4/tier magic damage + 2 Burn in an area.',
    paths: [
      { name: 'Nutty Barrage', text: 'Start every fight in Flaming Squirrel form; every 3rd attack hurls a bonus pinecone dealing 2d6/tier magic damage and 3 Burn.' },
      { name: 'Cauterizing Flame', text: 'Pinecone Barrage also heals the lowest-HP ally for 2d6/tier and restores +1d8/tier bonus form HP.' },
    ],
  },
  orlo: {
    tagline: "Endless Missiles",
    feature: "Arcane Recovery: Arcane Spark never misses. Each Magic Missile fired restores +3 charge (up to +15 per cast) and adds +1 damage per 2 INT mod.",
    abilityName: "Magic Missile",
    ability: "Fire 2 / 2 / 3 guaranteed-hit missiles dealing 1d4/tier + half INT magic damage each; every cast permanently adds +1 missile.",
    paths: [
      { name: "Seeking Barrage", text: "Start with +1 bonus missile, each hit shreds -2 SR (max -8, 4s), and hitting evasive foes restores +10 extra charge." },
      { name: "Arcane Warhead", text: "Every 3rd cast launches a massive warhead dealing 10d8/tier magic damage in a 1-square blast radius." },
    ],
  },
  leagues: {
    tagline: "Kraken Tentacles",
    feature: 'Pact: Spectral tentacles hold squares next to his Hexed foe (up to 4; they last the fight and block the square). Leagues attacks Hexed foes first, and each attack makes every tentacle next to the target slam a 2-square line through it for 1d4/tier + 2×CHA magic damage. When his Hexed foe dies, the Hex moves to the foe nearest the most tentacles.',
    abilityName: 'Abyssal Surge',
    ability: 'Hex a foe in range and raise 1 / 2 / 3 spectral tentacles in empty squares next to it.',
    paths: [
      { name: 'Riptide Torrent', text: 'Slams shove the foe in the second square 1 square further, crowding foes together.' },
      { name: 'Grasping Tentacles', text: 'Start each fight with Hex and 1 tentacle on the nearest foe. Slams Slow every foe they hit 30% for 1s.' },
    ],
  },

  ylowyn: {
    tagline: "Evasion & Spores",
    feature: "Metamagic: Starts with 2 Sorcery Points (max 4), gaining +1 when an ally evades or a foe rolls Low/Fizzle. At 4 SP, empowers your top caster ally with Twincast.",
    abilityName: "Flumphry’s Spores",
    ability: "Grant the frontmost wounded ally +25% Evasion (3 / 4 / 5s) and impose Disadvantage on their attacker (2.5s).",
    paths: [
      { name: "Telepathic Bond", text: "Start at 4 SP (refund 1 SP on Twincast); triggering Twincast grants both Ylowyn and the ally +40 charge and 2d6/tier Ward." },
      { name: "Protective Spores", text: "Grants the party +15% Evasion (3s), imposes Disadvantage on 2 foes (2.5s), and heals allies for 2d6/tier when they evade." },
    ],
  },
  chuk: {
    tagline: "Wild Magic Surge",
    feature: "Metamagic: Starts with 1 Sorcery Point (max 4), gaining +1 on casts and whenever any ally rolls High or Crits. At 4 SP, forces a Natural 20 Wild Surge.",
    abilityName: "Wild Surge",
    ability: "Unleash 5d8/tier + 3×CHA magic damage with chaotic band effects: Low weakens 30% + 2d6/tier splash; Mid splashes 3d6/tier; High strikes 2 extra foes and grants allies +25 charge.",
    paths: [
      { name: "Controlled Chaos", text: "Start with 3 SP; Wild Surge never Fizzles or rolls Low, and 4-SP surges grant the party Advantage and +20 charge." },
      { name: "Spell Bombardment", text: "High rolls bounce a 3d8/tier chaotic bolt to another foe and refund 2 Sorcery Points." },
    ],
  },
  durn: {
    tagline: "Spiked Brawler",
    feature: "Rage: Spiked armor reflects AC/8 thorns to melee attackers (0.75s cd). Whenever a Ward on Durn breaks, he Rages for 4s, doubling his thorns.",
    abilityName: "Spiked Hug",
    ability: "Crush an adjacent foe for 1d8/tier + 50% AC physical damage and gain a 2d6/tier + 2×CON Ward.",
    paths: [
      { name: "Ironhide Spikes", text: "Thorns double to AC/4 damage and Rage lasts +2s longer." },
      { name: "Bloodied Chicken", text: "Dropping below 50% HP also triggers Rage, and thorns hits heal Durn for 1d8/tier." },
    ],
  },
  corporal_tobbin: {
    tagline: "Rallying Shield",
    feature: "Bardic Inspiration: Rallying Horn grants 1 / 1 / 2 allies a 1d8/tier Inspiration die for their next cast or defense.",
    abilityName: "Rallying Horn",
    ability: "Grant nearby allies a 2d8/tier + 2×CHA Ward and hand out Bardic Inspiration.",
    paths: [
      { name: "Hold the Line", text: "Rallying Horn also grants +3 AC and +3 SR (4s), and allies heal 1d6/tier when they spend Inspiration." },
      { name: "Over the Top", text: "Rallying Horn grants all nearby allies +25 ability charge." },
    ],
  },
  vela: {
    tagline: "Plague & Anti-Heal",
    feature: "Ki: When a foe with Necrosis hits Vela, she gains +1 Ki (max 5). Each Ki grants 2/tier HP regeneration per second for the fight.",
    abilityName: "Hand of Harm",
    ability: "Strike for 1d8/tier + 2×WIS magic damage and Stagger (0.5 / 0.75 / 1s), then drain the foe 3 times for 1d6/tier (healing Vela and applying Necrosis 4s).",
    paths: [
      { name: "Plague Mask", text: "Basic attacks apply Necrosis for 2s." },
      { name: "Grave Touch", text: "Foes afflicted with Necrosis deal 20% less damage to your party." },
    ],
  },
  lady_malice: {
    tagline: "Draining Tyrant",
    feature: 'Smite: Her Smite adds 1d4/tier + CON Radiant (+1 per 15 harvested HP) to a hit. Conquest Aura (2 squares): each kill inside it grants +6 max HP for the run (cap 60/tier).',
    abilityName: 'Conquering Presence',
    ability: 'Spin your flail for 1 / 1.5 / 2s. Every foe within 2 squares is hit once with your weapon + Smite, and you heal half the damage dealt.',
    paths: [
      { name: 'Aura of Dominion', text: 'Aura Slows foes by 25%, Weakens them by 15%, and doubles max harvested HP cap to 120.' },
      { name: 'Blood Tithe', text: 'Kills inside Conquest Aura heal Lady Maim for 15% max HP and restore +25 charge.' },
    ],
  },

  malthrax: {
    tagline: "Blood & Frost Knight",
    feature: "Pact: Basic attacks against any Hexed foe (ally Hexes count) trigger a blood slash (2s cd) dealing +1d6/tier magic damage and healing Malthrax for 50% of the damage.",
    abilityName: "Hexblade’s Curse",
    ability: "Apply Hex and cleave adjacent foes for 2d8/tier + 2×CHA physical damage.",
    paths: [
      { name: "Crimson Hunger", text: "Below 60% HP, Pact blood slash cooldown drops from 2s to 1s, and Hex jumps on kill." },
      { name: "Frost and Blood", text: "Hexblade’s Curse Slows 30% (2.5s) and deals +1d6/tier bonus magic damage per nearby Hexed or Slowed foe." },
    ],
  },
  falcorn: {
    tagline: "Sky Dive Striker",
    feature: "Rage: Each kill makes Falcorn Rage for 5s, gaining +40% damage and double charge rate.",
    abilityName: "Falcon Dive",
    ability: "Soar untargetable (0.8s), then slam the lowest-HP foe in the back half for 4d10/tier + 2×STR physical damage (High splashes half and Stuns 1s).",
    paths: [
      { name: "Apex Predator", text: "Kills restore +60 charge (3s cd) so Falcorn chains dives across the backline." },
      { name: "Gale Wings", text: "Falcon Dive always splashes 50% damage and Stuns adjacent foes for 1.5s." },
    ],
  },
  moxie: {
    tagline: "Dagger Vortex",
    feature: "Bardic Inspiration: Builds up to 3 Juggled Daggers on attacks (+1d4 blade damage each) and grants allies a 1d6/tier Inspiration die on cast.",
    abilityName: "Cloud of Daggers",
    ability: "Summon a swirling 2×2 dagger vortex lasting 3 / 4 / 5s that slashes foes inside for 1d8/tier + DEX (pulses faster with Charge Rate).",
    paths: [
      { name: "Grand Finale", text: "Start with 2 Juggled Daggers (max 5); High casts fan bonus daggers across up to 3 foes." },
      { name: "Razor Encore", text: "When an ally spends Inspiration, every active Cloud of Daggers pulses 3d6/tier damage and restores +25 charge to Moxie." },
    ],
  },
  maxim: {
    tagline: "Rapid Crossbow",
    feature: "Action Surge: Every 5th crossbow bolt fires a rapid twin burst and shreds -2 AC for 4s (stacks to -6).",
    abilityName: "Sharpshooter Shot",
    ability: "Snipe the deadliest foe for 3d6 / 4d6 / 5d6 per tier + 2×DEX physical damage (High shreds -4 AC for 4s).",
    paths: [
      { name: "Crossbow Master", text: "Action Surge triggers every 4th attack, fires 2 extra bolts, and ignores Evasion." },
      { name: "Bursting Arrow", text: "Sharpshooter Shot splashes 3d6/tier damage and shreds -3 AC (3s) on adjacent foes." },
    ],
  },
  suna: {
    tagline: "Precision Sniper",
    feature: "Ki: Builds up to 3 Ki on Yumi Longbow shots; each Ki adds +1d4 bonus physical damage on hit.",
    abilityName: "Deft Shot",
    ability: "Loose a precision arrow dealing 3d8/tier + 2×DEX physical damage (+2d6/tier bonus damage against Slowed or AC-shredded foes).",
    paths: [
      { name: "One with the Bow", text: "Start with 1 Ki; at 2+ Ki, attacks pierce through to a second foe within 2 squares for 3d6/tier physical damage." },
      { name: "Patient Aim", text: "Start with 2 Ki; Deft Shot always Crits and Slows the target by 35% (2.5s)." },
    ],
  },
  petra: {
    tagline: "Pick-Off Lancer",
    feature: "Smite: Dragonnel momentum grants +25% attack speed and faster charge while chasing top damage. Killing a foe with Dragonnel Charge refunds +50 charge.",
    abilityName: "Dragonnel Charge",
    ability: "Leap to the farthest foe, Crit for 2d10/tier + 3×STR + 2d8/tier Radiant Smite, and knock them 2 squares back toward your party.",
    paths: [
      { name: "Platinum Rival", text: "Dragonnel Charge triggers an immediate follow-up lance strike, and kills refund an extra +90 charge." },
      { name: "Bahamut’s Banner", text: "Grants allies +3 AC, +3 SR, and a 1d6/tier Ward on cast." },
    ],
  },
  burbrax: {
    tagline: "Firewater Brawler",
    feature: "Ki: Builds up to 5 Ki on attacks; each Ki grants +5% attack speed and every 2nd attack inflicts 1 Burn.",
    abilityName: "Firewater Breath",
    ability: "Exhale blazing spirits in a cone for 3d6/tier + 2×CON magic damage and 4 / 5 / 6 Burn.",
    paths: [
      { name: "Top-Shelf Proof", text: "Firewater Breath detonates Burn on hit foes for +1d6/tier magic damage per Burn stack (max 6)." },
      { name: "Drunken Sway", text: "Start with 2 Ki, and Burning foes deal 20% less damage to Burbrax." },
    ],
  },
  colony: {
    tagline: "Orbiting Bee Swarm",
    feature: "Favored Foe: Orbiting bees sting any Hunter’s Marked foe for 1d4/tier + WIS magic damage (faster with Charge Rate) and Slow them 30% (2s).",
    abilityName: "Hive Surge",
    ability: "Mark and Slow (40%, 2 / 3 / 4s) all foes within 2 squares, then unleash an immediate bee swarm volley on every Marked foe.",
    paths: [
      { name: "Killer Bees", text: "Bee stings apply 1 Poison, and Hunter’s Mark jumps to a new foe whenever the Marked enemy dies." },
      { name: "Blinding Swarm", text: "Bee stings also impose Disadvantage on Marked foes for 2.5s." },
    ],
  },
  nix: {
    tagline: "Spell Thief",
    feature: "Sneak Attack: Every 4s against a controlled foe, Nix deals +1d4/tier magic damage and steals 20 charge (min +12 charge granted to an ally).",
    abilityName: "Mage Hand Sabotage",
    ability: "Impose Disadvantage on an enemy caster (3 / 4 / 5s), steal 30 charge directly to your top carry, and trigger Sneak Attack.",
    paths: [
      { name: "Versatile Trickster", text: "Sabotage also strips 2d6/tier enemy Ward and grants your frontmost ally +25 charge." },
      { name: "Spell Thief", text: "Sneak Attack steals 35 charge (min +25 to an ally) and upgrades bonus damage to 2d6/tier." },
    ],
  },
  rico: {
    tagline: "Dashing Swashbuckler",
    feature: "Sneak Attack: Every 2s, strikes on an isolated, dueling, or controlled foe (Stunned, Restrained, Staggered, or Taunted by anyone) deal +2d8/tier + DEX.",
    abilityName: "Fancy Footwork",
    ability: "Shove your target 1 square away from its friends, step in to Taunt it (1.5 / 2.5 / 3.5s), and trigger Sneak Attack.",
    paths: [
      { name: "Master Duelist", text: "Sneak Attacks against isolated or controlled foes always Crit, and kills reset Sneak Attack cooldown." },
      { name: "Panache", text: "Fancy Footwork steals 3 AC (4s) from the dueled foe, and killing it restores +40 charge." },
    ],
  },
  hewitt: {
    tagline: "Clockwork Overclock",
    feature: "Metamagic: Starts with 1 Sorcery Point (max 4), gaining +1 from buffed ally attacks and casts. At 4 SP, Overclock buffs 2 allies.",
    abilityName: "Overclock",
    ability: "Buff your top carry with +6 / +8 / +10 to their Key Stat and +45% attack speed for 5s.",
    paths: [
      { name: "Trance of Order", text: "Overclock restores +30 charge and prevents the buffed ally from Fizzling for 5s." },
      { name: "Clockwork Cavalcade", text: "Start with 2 SP; at 4 SP, Overclock shields the whole party for 3d8/tier Ward and cleanses 1 debuff." },
    ],
  },
};

// Exact triggers & effects granted by the Multiclass Trainer (matches tools/testbench/engine.js)
const MULTICLASS_INFO = {
  'Action Surge': 'Every 5th basic attack, take an extra weapon attack.',
  'Channel Divinity': 'Once per fight, when an ally drops below 50% HP, heal them for 2d8 + WIS.',
  'Arcane Recovery': 'After casting your ability, recover +15 charge.',
  'Sneak Attack': 'Basic attacks against a controlled foe or a foe an ally is attacking deal +2d6 physical damage (2.5s cooldown).',
  'Smite': 'Every 3rd melee basic attack smites for +2d8 Radiant damage.',
  'Favored Foe': 'Marks your first target until it dies; attacks against it deal +1d6 bonus damage.',
  'Bardic Inspiration': 'After casting your ability, grant the nearest ally a 1d6 Inspiration die spent automatically on their next cast for bonus magic damage or Ward.',
  'Rage': 'Once per fight, when you drop below 50% HP, Rage for 4s (+25% damage dealt and 25% less damage taken).',
  'Ki': 'Gain +1 Ki per basic attack (max 4). Each Ki grants +5% attack speed; at 4 Ki, your abilities gain +1 extra die.',
  'Pact': 'Hexes your first target until it dies; attacks against it deal +1d6 bonus damage.',
  'Metamagic': 'Quickened Spell: your ability casts instantly with 0s cast time.',
};

// Universal keyword & status glossary for custom hover tooltips
const GLOSSARY = {
  'Action Surge': 'Fighter feature — triggers an extra weapon attack outside normal attack speed.',
  'Channel Divinity': 'Cleric feature — 1 charge per fight (max 1). Never fires at fight start; triggers on a condition.',
  'Arcane Recovery': 'Wizard feature — restores ability charge when its trigger occurs.',
  'Sneak Attack': 'Rogue feature — bonus weapon strike with extra damage on an internal cooldown.',
  'Smite': 'Paladin feature — adds Radiant damage (ignores AC & SR) to an attack.',
  'Favored Foe': "Ranger feature — triggers bonus effects against enemies with Hunter's Mark.",
  "Hunter's Mark": 'Condition — marks an enemy until it dies. Does not stack.',
  'Bardic Inspiration': 'Bard feature — grants an ally an Inspiration die used on their next ability cast.',
  'Rage': 'Barbarian feature — stacks built during combat that power passive healing, damage, or abilities.',
  'Ki': 'Monk feature — built on basic attacks to boost attack speed and enhance abilities.',
  'Pact': 'Warlock feature — triggers bonus effects on Hexed enemies or when Hexed enemies die.',
  'Hex': 'Condition — hexes an enemy until it dies. Does not stack.',
  'Metamagic': 'Sorcerer feature — spends Sorcery Points (or Quickened cast) to enhance ability casts.',
  'Wild Shape': 'Druid feature — adds a bonus HP bar and transforms stats/attacks until the bonus HP is depleted.',
  'Ward': 'Temporary shield that absorbs damage before HP. Multiple Wards add together.',
  'Evasion': 'Chance to completely evade incoming basic attacks (capped at 50%). Never evades abilities; reduced by Pierce.',
  'Pierce': 'Lowers the target’s Evasion chance on your basic attacks.',
  'Radiant': 'Damage type that ignores both Armor Class (AC) and Spell Resistance (SR).',
  'Restrained': 'Cannot move, attacks 50% slower, and rolls ability casts with Disadvantage. Halved on bosses.',
  'Stun': 'Cannot move, attack, or gain charge; cancels an active cast (50% charge refunded). Grants 1s stun immunity after.',
  'Slow': 'Reduces movement and attack speed by the strongest active Slow percentage. Halved on bosses.',
  'Taunt': 'Forces affected enemies to target the taunter. Halved on bosses.',
  'Stealth': 'Untargetable by attacks and single-target spells. Ends on attack or cast; the first strike out of Stealth Crits.',
  'Burn': 'Deals magic damage every second for 3s. Reapplying refreshes duration.',
  'Poison': 'Deals magic damage equal to stacks every second, then decreases by 1 stack. Stacks add together.',
  'Bleed': 'Deals physical damage equal to stacks every second, then decreases by 1 stack. Stacks add together.',
  'Necrosis': 'Blocks incoming healing for the duration.',
  'Reverberate': 'Echoes necrotic force on the target; triggers bonus effects when the foe is struck or slain.',
  'Crit': 'Critical hit — doubles all rolled dice (flat bonuses are not doubled). Triggered by Nat 20, Stealth, or melee vs Stunned foes.',
  'Fizzle': 'Rolling a Natural 1 on an ability d20 roll cancels the cast and refunds 50% charge.',
  'Last Stand': 'Once per fight, dropping to 0 HP leaves the hero at 1 HP and invulnerable for 1.5s.',
  'Homebrew': 'Run-wide party passive sitting in the top bar (max 4 slots). Sellable at 66% (85% with Guild Discount) to pivot your build.',
  'Class Boon': 'Tier 3 personal passive chosen from 3 cards in your hero’s class deck (Multiclass adds the second class’s deck).',
  'Epic Boon': 'Tier 4 capstone passive chosen from 3 cards in the 9-boon universal deck.',
  'Legendary': 'Highest-tier equipment (34g) found in Rousing halls and Act 2–3 shops.',
  'Twincast': 'Casts the ability a second time 0.25s later using the same d20 roll.',
};

const ENEMY_NOTES = {
  // Act 1 — Lost Mine of Phandelver
  goblin: 'Fast melee swarmer.',
  goblin_archer: 'Backline ranged shooter.',
  wolf: 'Fast Pack swarmer. Gains +15% attack speed when adjacent to an allied enemy.',
  bugbear: 'Heavy Bugbear Elite. Charges Crushing Swing every 4 attacks (heavy hit + Stun).',
  klarg: 'Bugbear Chieftain Elite. Charges Crushing Swing every 4 attacks (heavy hit + Stun).',
  ripper: 'Dire Wolf. Gains +15% attack speed when adjacent to an allied enemy.',
  redbrand: 'Melee ruffian guarding the narrow bridge.',
  glasstaff: 'Mage Elite. Fires Magic Missile volleys (High roll grants a self-Ward).',
  vine: 'Controller Elite. Pulls and Restrains a hero at fight start, and Restrains every 3rd hit.',
  twig: 'Fast melee swarmer.',
  needle: 'Ranged needle thrower.',
  flameskull: 'Artillery Elite. Splash attacks and Fireball AoE every 6s — spread your party out!',
  lesser_skull: 'Ranged magic splash attacker.',
  ghoul: 'Double-strike melee brute; Stuns on every 3rd hit against the same hero.',
  nezznar: 'Act 1 Boss. Casts Web on 3 heroes every 6s (magic + Restrained). At 50% HP casts Darkness (6s, blocks ranged attacks).',
  giant_spider: 'Double-bite melee escort.',
  // Act 2 — White Plume Mountain
  gargoyle: 'High-AC volcanic stone bulwark (AC 19) — bring magic, Radiant, or STR penetration.',
  steam_mephit: 'Ranged fire-splash imp that explodes on death, Burning adjacent heroes.',
  mire_stalker: 'Fast double-strike melee brute applying stacking Poison on every hit.',
  manticore: 'Triple-quill backline shooter (Range 4) with sustained ranged pressure.',
  wight: 'Armored tomb warrior whose strikes inflict Necrosis (halves healing for 4s).',
  shadow_assassin: 'Leaps straight onto your rearmost hero at fight start! High Evasion (30%) and Poison strikes.',
  chain_devil: 'Reach-2 warden that Slows on hit and Restrains every 3rd attack.',
  kelpie: 'Controller Elite. Pulls & Restrains your farthest hero at fight start, then casts Drowning Lure on 2 heroes.',
  flesh_golem: 'Heavy brute Elite with splash attacks and attack-charged Slam (heavy physical + Stun).',
  efreeti: 'Artillery Elite. Splash fire attacks and Hurl Flame AoE + heavy Burn — spread your party!',
  ogre_mage: 'High-SR (20) oni caster. Cone of Cold AoE + Slow while generating a self-Ward.',
  ctenmiir: 'Vampire Elite (25% Evasion, 40% attack lifesteal). Draining Bite heals and inflicts Necrosis.',
  blackrazor: 'ACT 2 BOSS (Soul Drinker). Devours ANY death (ally, foe, or summon) for Ward + flat dmg + speed. Casts Soul Harvest AoE + Necrosis; cleanses, Wards, and enrages at 50% HP!',
  // Act 3 — The Hells
  bearded_devil: 'Infernal frontline bulwark whose glaive inflicts Bleed and 4s Necrosis.',
  hell_hound: 'Fast Pack swarmer (+15% AS near allies) applying Burn on every bite.',
  spined_devil: 'Evasive triple-dart flyer (Range 4) applying Burn on hit.',
  cambion: 'High-SR magic artillery (20% Evasion) whose blasts Weaken heroes (-20% damage).',
  bone_devil: 'Reach-2 skeletal controller applying Poison and 30% Slow on every hit.',
  narzugon: 'High-AC (21) hell knight charging in fast with double Burning lance strikes.',
  erinyes: 'Piercing Shooter Elite (25% Pierce, 20% Evasion). Hellish Volley snipes your 3 lowest-HP heroes + Poison.',
  horned_devil: 'Splash melee Elite with Bleeding strikes and attack-charged Infernal Tail Sweep (AoE cleave + Stun).',
  ice_devil: 'High-SR (22) Gelugon Elite. Slowing frost attacks and Wall of Frost (3 heroes + Restrained + self-Ward).',
  pit_fiend: 'Infernal Lord Elite. Double Poison/Burn splash attacks, Hellfire Meteor AoE, and summons a Bearded Devil + Ward at 50% HP!',
  risen_thrall: 'Necrotic undead warrior raised by Orcus; double strikes inflict 4s Necrosis.',
  orcus: 'ACT 3 FINAL BOSS (Prince of Undeath). Splash magic + 5s Necrosis. Wand of Orcus blasts 4 heroes and raises Risen Thralls (max 2 alive / 4 total). At 50% HP: cleanses, gains massive Ward, raises 2 Thralls, and enrages!',
};

const TERRAIN_INFO = {
  rock: { name: 'Boulders / Pillars', desc: 'Blocks movement and ranged line of sight.' },
  chasm: { name: 'Chasm', desc: 'Impassable pit — funnels melee across bridges. Ranged attacks can shoot over it.' },
  water: { name: 'Shallow Water', desc: 'Impassable stream or pool — ranged attacks and spells can shoot over it.' },
  crates: { name: 'Supply Crates', desc: 'Blocks movement — ranged attacks and spells can shoot over them.' },
  wall: { name: 'Ruined Wall', desc: 'Blocks movement and ranged line of sight.' },
  forge: { name: 'Spell Forge', desc: 'Impassable arcane forge — blocks movement and line of sight. Heroes adjacent gain +1 extra die on abilities.' },
  web: { name: 'Spider Web', desc: 'Stepping on a web Restrains a hero for 1s (2.5s cooldown).' },
  tower: { name: 'Watchtower', desc: 'Standing here grants +1 attack range.' },
  gate: { name: 'Iron Gate', desc: 'Impassable barrier.' },
  steam: { name: 'Steam Vent', desc: 'Scalding volcanic vent — deals 3 magic fire damage per second to any unit standing on it.' },
  lava: { name: 'Lava Vent', desc: 'Infernal fissure — deals 4 magic fire damage per second to any unit standing on it.' },
};

const CHOICE_META = {
  multiclass: { icon: '✦', desc: 'Grant one hero a secondary Class Feature with its own combat trigger for the rest of the run.' },
  freeitem: { icon: '🎁', desc: 'Receive a random item into your stash (Uncommon in Act 1, Rare/Epic in Act 2, Epic/Legendary in Act 3).' },
  purse: { icon: '💰', desc: 'Gain bonus gold immediately (15g Act 1 · 22g Act 2 · 30g Act 3).' },
  training: { icon: '⚔', desc: 'Permanently boost one hero’s primary ability score (+2 Act 1 · +3 Act 2 · +4 Act 3).' },
  recruit: { icon: '🛡', desc: 'Draft 1 of 3 Tier 1 heroes for free onto your bench (or board).' },
  bargain_elite: { icon: '🔥', desc: 'Add an extra Elite enemy to the next fight; win for DOUBLE gold.' },
  bargain_more: { icon: '🃏', desc: 'Skip this reward; your next Choice screen offers 3 cards instead of 2.' },
  homebrew: { icon: '📜', desc: 'Choose 1 of 3 party-wide Homebrew Rules for your 4-slot top bar (or pivot an existing slot).' },
  devils_bargain: { icon: '😈', desc: 'Sign an infernal contract: pay 20g to promote a Tier 3 hero to Tier 4 + Epic Boon, or pay 16g for a Legendary item.' },
};

const CLASS_COLORS = {
  Fighter: '#b84a32',
  Cleric: '#c9972e',
  Wizard: '#3768a8',
  Rogue: '#4a5568',
  Paladin: '#c48f2a',
  Ranger: '#3a7a4a',
  Druid: '#2e7d52',
  Bard: '#a8436c',
  Barbarian: '#a83328',
  Monk: '#367c8c',
  Warlock: '#6b3e5e',
  Sorcerer: '#c44b24',
};
