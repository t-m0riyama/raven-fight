const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)],
  buttons = [...all("nav button"), $("#ultimate"), $("#pierce")],
  field = $("section"),
  hero = $("#hero"),
  enemy = $("#enemy"),
  modal = $("dialog"),
  wait = (n) => new Promise((r) => gameTimer(r, n));
// Battle time excludes time spent in another app.
const timers = new Set();
let pausedAt = document.hidden ? performance.now() : null;
let pausedMs = 0, pausedAnimations = [];
const gameNow = () => (pausedAt ?? performance.now()) - pausedMs;
function gameTimer(callback, delay) {
  const deadline = gameNow() + delay;
  let id;
  const timer = {
    pause() { clearTimeout(id); },
    resume() {
      id = setTimeout(() => {
        timers.delete(timer);
        callback();
      }, Math.max(0, deadline - gameNow()));
    },
    cancel() {
      timer.pause();
      timers.delete(timer);
    },
  };
  timers.add(timer);
  if (pausedAt === null) timer.resume();
  return timer;
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden && pausedAt === null) {
    pausedAt = performance.now();
    for (const timer of timers) timer.pause();
    pausedAnimations = document.getAnimations().filter(a => a.playState === "running");
    for (const animation of pausedAnimations) animation.pause();
  } else if (!document.hidden && pausedAt !== null) {
    pausedMs += performance.now() - pausedAt;
    pausedAt = null;
    for (const timer of timers) timer.resume();
    for (const animation of pausedAnimations)
      if (animation.playState === "paused") animation.play();
    pausedAnimations = [];
  }
});

const foes = ["アイン・ウォルフ", "モルグラン"],
  max = [],
  moves = [
    ["斬撃", "双刃", "断罪"],
    ["爪撃", "咆哮", "王の一撃"],
  ];
let hp,
  mp,
  pots,
  w,
  t,
  life,
  busy = true,
  damage,
  charge,
  stats;
// The abyss (冥月) is a deeper blood moon: `night` stays true there, so it keeps that behavior.
let night = false,
  deep = false,
  hits = 1;
const fullRoute = ["gald", "duel", "vesper", "boss"],
  shortRoute = ["duel", "boss"];
let route = location.search.includes("route=classic") ? shortRoute : fullRoute;
let encounter = "duel",
  armorBroken = false,
  swarm = null,
  swarmSeen = false,
  thirst = 0,
  runDamage = 0;
const gald = () => encounter === "gald",
  vampire = () => encounter === "vesper",
  duel = () => encounter === "duel";
const foeName = () => (gald() ? "ガルド" : vampire() ? "ヴェスパー" : foes[w]);
const headPart = () =>
  gald()
    ? "頭部"
    : vampire()
      ? "首飾り"
      : w
        ? "王冠"
        : wolfPlayer()
          ? "帽子"
          : "角";
const roundIndex = () => route.indexOf(encounter);
const guide = $("#guide"), settings = $("#settings");
const optionsOpen = () => guide.open || settings.open;
for (const panel of [guide, settings]) {
  $("#" + panel.id + "Button").onclick = () => {
    if (busy && !main.classList.contains("opening")) return;
    panel.showModal();
    updateMusic();
  };
  panel.addEventListener("close", updateMusic);
}
$("#resume").onclick = () => guide.close();
$("#closeSettings").onclick = () => settings.close();
const saveKey = "raven.moonbridge.v1";
const attributes = [
  ["最大HP", 150, 12],
  ["通常攻撃", 24, 2],
  ["黒羽斬", 70, 5],
  ["パリィ反撃", 15, 2],
];
// `rank` belongs to the normal difficulty and `nightRank` to the blood moon.
// Skill points and upgrades are shared by both.
let progress = { rank: 1, nightRank: 1, spent: [0, 0, 0, 0] };
const rankUps = ({ rank, nightRank = 1 }) => rank - 1 + (nightRank - 1);
try {
  const saved = JSON.parse(localStorage.getItem(saveKey));
  if (
    saved &&
    Number.isSafeInteger(saved.rank) &&
    saved.rank >= 1 &&
    Number.isSafeInteger(saved.nightRank ?? 1) &&
    (saved.nightRank ?? 1) >= 1 &&
    Array.isArray(saved.spent) &&
    saved.spent.length === 4 &&
    saved.spent.every((x) => Number.isSafeInteger(x) && x >= 0) &&
    Number.isSafeInteger(saved.fullWins ?? 0) &&
    (saved.fullWins ?? 0) >= 0 &&
    (saved.fullWins ?? 0) <= rankUps(saved) &&
    saved.spent.reduce((a, b) => a + b, 0) <=
      rankUps(saved) * 3 + (saved.fullWins ?? 0)
  )
    progress = saved;
} catch {}

progress.fullWins ??= 0;
progress.nightRank ??= 1;
// Clearing the abyss never gives skill points, so rankUps() leaves this rank out.
if (!Number.isSafeInteger(progress.abyssRank) || progress.abyssRank < 1)
  progress.abyssRank = 1;
const abyss = () => night && deep;
const abyssUnlocked = () => progress.nightRank > 30;
const modes = [
  ["通常戦", "rank"],
  ["血月", "nightRank"],
  ["冥月", "abyssRank"],
];
const mode = () => (abyss() ? 2 : Number(night));
const modeName = () => modes[mode()][0];
const openModes = () => (abyssUnlocked() ? [0, 1, 2] : [0, 1]);
function setMode(next) {
  night = next > 0;
  deep = next === 2;
}
const rankOf = (i) => progress[modes[i][1]];
let replay = null;
const currentRank = () => practice ? 1 : replay?.rank ?? rankOf(mode());
// The enemy's strength on the blood moon scale.
const enemyRank = () => currentRank() + (abyss() ? 35 : 0);
// Wolf follows the higher rank, so changing difficulty never locks the character.
const bestRank = () => Math.max(progress.rank, progress.nightRank);
const trophies = [
  [
    "shell",
    "岩砕き",
    "ガルドの装甲を破壊して勝利",
    () => gald() && armorBroken,
  ],
  [
    "silent",
    "火山の沈黙",
    "ガルドの大地震動をブレイクか完全防御で封じて勝利、または発動前に撃破",
    () => gald() && !stats.quakeHit,
  ],
  [
    "hunter",
    "蝙蝠狩り",
    "蝙蝠の本体を撃ち落として勝利",
    () => vampire() && stats.batShot,
  ],
  [
    "bloodless",
    "血を許さぬ者",
    "吸血を許さず夜伯に勝利",
    () => vampire() && !thirst,
  ],
  ["dawn", "暁の到来", "夜伯ヴェスパーを倒す", () => vampire()],
  ["conquer", "月蝕の征服者", "4連戦を制覇", () => w && route === fullRoute],
  [
    "perfectRun",
    "完全無欠",
    "4連戦を無傷で制覇",
    () => w && route === fullRoute && !runDamage,
  ],
  ["first", "初陣", "第1戦で勝利", () => roundIndex() === 0],
  ["bridge", "月蝕の橋", "連戦を制覇", () => !!w],
  ["untouched", "無傷の帰還", "被ダメージ0で勝利", () => !stats.taken],
  ["parry", "剣舞", "1戦でパリィに3回成功して勝利", () => stats.parry >= 3],
  [
    "stop",
    "流れを断つ",
    "ブレイクで敵の連撃を中断して勝利",
    () => stats.stops > 0,
  ],
  ["moon", "皆既月蝕", "奥義の入力に全段成功して勝利", () => stats.perfectMoon],
  ["twin", "双刃の共鳴", "共闘奥義「双極月蝕」を発動して勝利", () => stats.usedTwin],
  ["rare", "異彩の狩人", "レア個体を撃破", () => rare],
  ["master", "達人", "9,000点以上で勝利", (score) => score >= 9000],
  ["wolf", "正義の狩人", "ウォルフで連戦を制覇", () => w && wolfPlayer()],
  ["night", "血月", "血月で連戦を制覇", () => w && night && !abyss()],
  ["abyss", "冥月", "冥月で4連戦を制覇", () => w && abyss() && route === fullRoute],
  ["collector", "秘宝の蒐集者", "6種の秘宝をすべて手に入れる", () => progress.treasures.every(Boolean)],
  ["king", "王殺し", "覇王種を撃破", () => sovereign],
];
// Only an existing save from the original trophy system carries the early unlock.
if (progress.legacyWolf === undefined)
  progress.legacyWolf =
    Array.isArray(progress.trophies) && progress.trophies.includes("bridge");
const wolfUnlocked = () => bestRank() >= 10 || progress.legacyWolf;
// Each difficulty has its own rank trophies, derived from its rank.
const milestones = (rank) => Math.floor(rank / 10);
const milestoneName = (rank, i) =>
  modes[i][0] +
  "・" +
  (rank === 10
    ? "悪魔との契約"
    : rank % 100 === 0
      ? "百戦錬磨"
      : "月蝕の踏破者") +
  "　RANK " +
  rank;
const hasTrophy = (id) => progress.trophies.includes(id);
const trophyVisible = ([id]) =>
  id === "twin"
    ? wolfUnlocked()
    : !["abyss", "collector"].includes(id) || abyssUnlocked();
const trophyCount = () => {
  const visible = [...trophies.filter(trophyVisible), ...practiceAwards];
  const won = visible.filter(([id]) => hasTrophy(id)).length;
  const open = openModes();
  const reached = open.reduce((sum, i) => sum + milestones(rankOf(i)), 0);
  // Each difficulty also lists its next goal.
  return won + reached + "/" + (visible.length + reached + open.length);
};
progress.trophies = [...trophies, ...practiceAwards]
  .filter(
    ([id]) =>
      (Array.isArray(progress.trophies) && progress.trophies.includes(id)) ||
      (progress.rank > 1 && ["first", "bridge"].includes(id)),
  )
  .map(([id]) => id);
if (![1, 2, 3].includes(progress.dojoStage) || !qualified()) delete progress.dojoStage;
const wolfPlayer = () => !practice && wolfUnlocked() && progress.fighter === "wolf";
const playerName = () => (wolfPlayer() ? "アイン・ウォルフ" : "レイブン");
function award(score) {
  const fresh = trophies.filter(
    ([id, , , test]) => !hasTrophy(id) && test(score),
  );
  const names = fresh.filter(trophyVisible).map(([, name]) => name);
  // The result screen is evaluated before the boss victory increments rank.
  const nextRank = currentRank() + 1;
  if (
    w &&
    route === fullRoute &&
    !replay && nextRank % 10 === 0
  )
    names.push(
      milestoneName(nextRank, mode()) +
        (nextRank === 10 && !wolfUnlocked() ? "（アイン・ウォルフ解放）" : ""),
    );
  // Hidden achievements still count once their character is unlocked.
  if (fresh.length) {
    progress.trophies.push(...fresh.map(([id]) => id));
    save();
  }
  if (names.length) notice("🏆 " + names.join(" ／ "));
}
function notice(text) {
  const box = $("#earned");
  box.textContent = box.hidden ? text : box.textContent + " ／ " + text;
  box.hidden = false;
}
$("#trophies").onclick = () => {
  $("#hall h2").textContent = "トロフィー　" + trophyCount();
  $("#wolfChoice").disabled = !wolfUnlocked();
  $("#unlock").textContent = wolfUnlocked()
    ? "足払い → 魔角三連斬で威力＋30。断罪乱舞の成功でMP回復。"
    : "どちらかの難易度でランク10到達でアイン・ウォルフ解放（現在 " + bestRank() + " / 10）";
  const ranks = openModes().flatMap((i) => {
    const reached = rankOf(i),
      goals = milestones(reached) + 1;
    return Array.from({ length: goals }, (_, j) => {
      const rank = (goals - j) * 10;
      return [
        milestoneName(rank, i),
        modes[i][0] + "でランク" + rank + "に到達",
        reached >= rank,
      ];
    });
  });
  function trophyRow([name, goal, won]) {
    const row = document.createElement("div");
    const title = document.createElement("b");
    title.textContent = (won ? "🏆 " : "◇ ") + name;
    row.classList.toggle("won", won);
    row.append(title, goal);
    return row;
  }
  const earnedRow = ([id, name, goal]) => trophyRow([name, goal, hasTrophy(id)]);
  const category = document.createElement("h3");
  category.textContent = "月影の修練場";
  $("#trophyList").replaceChildren(
    ...ranks.map(trophyRow),
    ...trophies.filter(trophyVisible).map(earnedRow),
    category,
    ...practiceAwards.map(earnedRow),
  );
  $("#hall").showModal();
};
$("#closeHall").onclick = () => $("#hall").close();
for (const id of ["wolf", "raven"])
  $("#" + id + "Choice").onclick = () => {
    progress.fighter = id;
    save();
    $("#hall").close();
    showTitle();
  };
function save() {
  try {
    localStorage.setItem(saveKey, JSON.stringify(progress));
  } catch {
    $("#storageWarning").hidden = false;
  }
}
// Rewards live in the existing save. A duplicate improves the selected relic.
const relics = [
  ["牙", "狼牙の短剣", "通常攻撃", 5],
  ["羽", "夜羽の外套", "黒羽斬", 10],
  ["鏡", "銀鏡の盾", "パリィ反撃", 5],
  ["鎚", "破城の指輪", "ブレイク加算（1手1回）", 9],
  ["月", "月蝕の印", "月蝕", 20],
  ["雫", "緋色の小瓶", "秘薬の回復量", 20],
];
let sovereign = false,
  rare = false,
  wings = 0,
  feathers = 0,
  rushed = false,
  rushTap = null;
// Mutually exclusive bands in thousandths. Sovereign ranks skip this draw.
const variants = [
  {
    id: "gold",
    name: "金翼",
    weight: 80,
    hp: 120,
    power: 115,
    color: "#ffda75",
    levels: 1,
  },
  {
    id: "ice",
    name: "氷晶",
    weight: 30,
    hp: 125,
    power: 115,
    color: "#94efff",
    levels: 2,
    guard: 0.45,
  },
  {
    id: "fire",
    name: "紅蓮",
    weight: 10,
    hp: 130,
    power: 120,
    color: "#ff7545",
    levels: 3,
    combo: 0.55,
  },
  {
    id: "shade",
    name: "幽冥",
    weight: 5,
    hp: 135,
    power: 125,
    color: "#c6a1ff",
    levels: 4,
    drain: 0.45,
  },
];
function rollRare(roll = Math.random()) {
  let ticket = Math.floor(roll * 1000);
  for (const variant of variants) {
    if (ticket < variant.weight) return variant;
    ticket -= variant.weight;
  }
  return null;
}
progress.gold = relics.map((_, i) => progress.gold?.[i] === true);
const relicName = (i) => (progress.gold[i] ? "✦ 金翼・" : "") + relics[i][1];
function relicPower(i, level, gold) {
  if (!level) return 0;
  const power =
    i === 3
      ? Math.min(18, 9 + Math.floor(3 * Math.log2(level)))
      : relics[i][3] * level;
  return Math.ceil(power * (gold ? 1.5 : 1));
}
// Only the equipped ring grants post-cap effects. Mastery keeps the flat bonus.
function ringEffects(level = progress.equip === 3 ? progress.relics[3] : 0,
  gold = progress.gold[3]) {
  if (practice) level = 0;
  return {
    damage: Math.ceil(Math.max(0, level - 8) * 5 * (gold ? 1.5 : 1)),
    mp: level >= 15 ? 1 : 0,
    heat: level >= 20 ? 10 : 0,
    rush: level >= 25 ? 20 : 0,
  };
}
function ringDescription(level, gold) {
  const { damage, mp, heat, rush } = ringEffects(level, gold);
  if (!damage) return "<br>Lv.9で破砕衝撃を解放";
  const effects = ["破砕衝撃 " + damage];
  if (mp) effects.push("MP＋" + mp);
  if (heat) effects.push("ヒート＋" + heat);
  if (rush) effects.push("ラッシュ＋" + rush + "％");
  return "<br>" + effects.map(text => "<span>" + text + "</span>").join("　");
}
const owned = progress.relics;
progress.relics = relics.map((_, i) =>
  Number.isSafeInteger(owned?.[i]) && owned[i] > 0 ? owned[i] : 0,
);
if (!Number.isInteger(progress.equip) || !progress.relics[progress.equip])
  progress.equip = -1;
progress.mastery = relics.map((_, i) => {
  const n = progress.mastery?.[i];
  return progress.relics[i] && Number.isInteger(n) && n >= 0
    ? Math.min(3, n)
    : 0;
});
// Treasures (秘宝) from the abyss have their own slots and change how a skill works.
// Each entry: id, mark, name, amount at a level, description of that amount.
const treasures = [
  ["phoenix", "翼", "不死鳥の羽根", (n) => 15 + 5 * n,
    (x) => "1戦に1回、致死の連撃を耐えてHP" + x + "％回復"],
  ["gauntlet", "篭", "報復の篭手", (n) => (17 + 3 * n) / 20,
    (x) => "完全防御に成功すると大反撃（黒羽斬の" + x + "倍）"],
  ["clock", "刻", "刹那の時計", (n) => (14 + n) / 10,
    (x) => "ジャスト回避後、次に命中する攻撃技が必ず会心（" + x + "倍）"],
  ["fang", "血", "吸血鬼の牙", (n) => 6 + n,
    (x) => "与ダメージの" + x + "％を回復（1手に最大HPの" + x + "％まで）"],
  ["heart", "火", "熾火の心臓", (n) => 40 + 10 * n,
    (x) => "各戦をヒート" + x + "で始め、ヒートの被ダメージ増加を半減"],
  ["wedge", "楔", "砕月の楔", (n) => (19 + n) / 10,
    (x) => "ブレイク中の攻撃倍率が" + x + "倍になる"],
];
const treasureMax = 5;
const ownedTreasures = progress.treasures;
progress.treasures = treasures.map((_, i) => {
  const n = ownedTreasures?.[i];
  return Number.isSafeInteger(n) && n > 0 ? Math.min(treasureMax, n) : 0;
});
const treasureSlots = () => (progress.abyssRank > 30 ? 2 : 1);
progress.worn = (Array.isArray(progress.worn) ? progress.worn : [])
  .filter((i, at, list) => progress.treasures[i] > 0 && list.indexOf(i) === at)
  .slice(0, treasureSlots());
// The amount of an equipped treasure, or null without it.
function treasure(id) {
  if (practice) return null;
  const i = treasures.findIndex(([name]) => name === id);
  return progress.worn.includes(i) ? treasures[i][3](progress.treasures[i]) : null;
}
// One treasure per five abyss ranks cleared. A skipped one stays due.
const treasureDue = () =>
  progress.treasures.reduce((a, b) => a + b, 0) <
  Math.min(treasures.length * treasureMax, Math.floor((progress.abyssRank - 1) / 5));
let revived = false,
  focused = false,
  absorbed = 0;
const breakRate = () => treasure("wedge") ?? 1.5;
const breakLabel = () => "次の攻撃 ×" + breakRate();
// A sure critical from the clock serves the player's own skills, never a counter.
const ownCritical = () => (focused ? (treasure("clock") ?? true) : rollCritical());
function wound(amount) {
  const dealt = Math.min(life, amount),
    rate = treasure("fang");
  life -= dealt;
  if (!rate || !hp) return;
  const limit = Math.ceil((value(0) * rate) / 100) - absorbed;
  const heal = Math.min(value(0) - hp, limit, Math.round((dealt * rate) / 100));
  if (heal <= 0) return;
  absorbed += heal;
  hp += heal;
  effect(hero, "+" + heal, "#ff8fae");
}
const bonus = (i) => practice ? 0 :
  progress.equip === i
    ? relicPower(i, progress.relics[i], progress.gold[i])
    : progress.mastery[i] === 3
      ? relics[i][3]
      : 0;
function learn(win) {
  const i = progress.equip;
  const out = $("#mastery");
  out.textContent = "";
  if (!win || i < 0 || progress.mastery[i] === 3) return;
  const n = ++progress.mastery[i];
  out.textContent =
    relics[i][1] +
    (n === 3
      ? "　能力習得！ 外しても＋" + relics[i][3]
      : "　習熟 " + n + " / 3");
  save();
}
function equipped() {
  const i = progress.equip;
  return i < 0 ? "装備なし" : relicName(i) + " Lv." + progress.relics[i];
}
const treasureMarks = () =>
  progress.worn.length
    ? "　◈" + progress.worn.map((i) => treasures[i][1]).join("")
    : "";
function gearLabels() {
  $("#gear").textContent =
    "装備　" + equipped() + treasureMarks();
  $("#wearing").textContent = equipped();
  $("#gear").hidden = progress.equip < 0 && !progress.treasures.some(Boolean);
}
function treasureCard(i, reward) {
  const [, mark, name, amount, describe] = treasures[i];
  const level = progress.treasures[i] + Number(reward);
  const on = progress.worn.includes(i);
  const b = document.createElement("button");
  b.className = "treasure";
  b.innerHTML =
    "<b>" +
    mark +
    "</b><span>" +
    name +
    "　Lv." +
    level +
    (reward ? (level === 1 ? "　NEW" : "　強化") : on ? "　装備中" : "") +
    "<br><em>" +
    describe(amount(level)) +
    "</em></span>";
  if (!reward) b.setAttribute("aria-pressed", on);
  b.onclick = () => {
    if (reward) {
      progress.treasures[i] = level;
      if (!on && progress.worn.length < treasureSlots()) progress.worn.push(i);
      const complete = progress.treasures.every(Boolean) && !hasTrophy("collector");
      if (complete) {
        progress.trophies.push("collector");
        notice("🏆 秘宝の蒐集者");
      }
      $("#choices").replaceChildren();
      $("#lootTitle").textContent =
        "獲得　" +
        name +
        " Lv." +
        level +
        (progress.worn.includes(i) ? "（装備中）" : "　◆　タイトルの「装備」で付け替え");
    } else {
      if (on) progress.worn = progress.worn.filter((x) => x !== i);
      else progress.worn = [...progress.worn, i].slice(-treasureSlots());
      renderTreasury();
    }
    save();
    gearLabels();
  };
  return b;
}
function renderTreasury() {
  $("#treasury").hidden = !abyssUnlocked();
  $("#slots").textContent =
    "秘宝　" +
    progress.worn.length +
    " / " +
    treasureSlots() +
    "枠" +
    (treasureSlots() === 1 ? "　◆　冥月ランク30の制覇で2枠" : "");
  $("#treasures").replaceChildren(
    ...treasures.flatMap((_, i) => (progress.treasures[i] ? [treasureCard(i, false)] : [])),
  );
  if (!progress.treasures.some(Boolean))
    $("#treasures").textContent = "冥月のランク5を制覇すると手に入ります。";
}
function gearCard(i, reward) {
  const [mark, name, description] = relics[i];
  const gold = progress.gold[i] || (reward && (!!rare || sovereign));
  const level = progress.relics[i] + (reward ? (rare?.levels ?? 1) : 0);
  const b = document.createElement("button");
  b.classList.toggle("gilded", gold);
  b.innerHTML =
    "<b>" +
    mark +
    "</b><span>" +
    (gold ? "✦ 金翼・" : "") +
    name +
    "　Lv." +
    level +
    "<br><em>" +
    description +
    " <span>＋" +
    relicPower(i, level, gold) + "</span>" +
    "　" +
    (progress.mastery[i] === 3
      ? "習得済"
      : "習熟 " + progress.mastery[i] + "/3") +
    (i === 3 ? ringDescription(level, gold) : "") +
    "</em></span>";
  b.onclick = () => {
    progress.gold[i] = gold;
    progress.relics[i] = level;
    progress.equip = i;
    save();
    gearLabels();
    if (reward) {
      $("#choices").replaceChildren();
      $("#lootTitle").textContent = "装備中　" + equipped();
    } else $("#armory").close();
  };
  return b;
}
$("#gear").onclick = () => {
  const list = $("#collection");
  list.replaceChildren();
  progress.relics.forEach((level, i) => {
    if (level) list.append(gearCard(i, false));
  });
  renderTreasury();
  $("#armory").showModal();
};
$("#closeGear").onclick = () => $("#armory").close();
function rollTreasures() {
  const pool = treasures.map((_, i) => i).filter((i) => progress.treasures[i] < treasureMax);
  const picks = [];
  while (pool.length && picks.length < 3)
    picks.push(...pool.splice(Math.floor(Math.random() * pool.length), 1));
  return picks;
}
function rewards(win, sacred = false) {
  $("#loot").hidden = !win;
  const choices = $("#choices");
  choices.replaceChildren();
  choices.classList.toggle("sacred", sacred);
  if (!win) return;
  if (sacred) {
    $("#lootTitle").textContent = "秘宝　◆　1つ選択";
    choices.append(...rollTreasures().map((i) => treasureCard(i, true)));
    return;
  }
  $("#lootTitle").textContent =
    rare?.levels > 1
      ? rare.name + " 討伐　金翼装備 Lv.＋" + rare.levels + "　◆　1つ選択"
      : rare || sovereign
        ? "✦ 金翼装備　威力 ×1.5　◆　1つ選択"
        : "戦利品　◆　1つ選んで装備";
  const pool = relics.map((_, i) => i);
  for (let j = 0; j < 3; j++) {
    const [i] = pool.splice(Math.floor(Math.random() * pool.length), 1);
    choices.append(gearCard(i, true));
  }
}
let ravenStagger = 0,
  ringUsed = false;
const resistance = () => Math.min(25, Math.max(0, enemyRank() - 3));
function pressureGain(base) {
  const flat = ringUsed ? 0 : bonus(3);
  return Math.round(
    (((base + flat) * (100 - resistance())) / 100) * (gald() ? 1.5 : 1),
  );
}
function applyPressure(base) {
  if (stagger === 100 || !base) return false;
  stagger = Math.min(100, stagger + pressureGain(base));
  ringUsed = true;
  if (stagger !== 100) return false;
  guardedTurn = false;
  stats.breaks++;
  if (gald() && !armorBroken) {
    armorBroken = true;
    scatterMonster(16);
    enemy.firstElementChild.replaceWith(sprites[19]);
    main.classList.add("molten");
    spark(enemy, "#ff5821");
    tone(118, 25, 1, 0.36);
  }
  if (swarm) disperse();
  const ring = ringEffects();
  if (ring.damage) {
    const amount = Math.min(life, ring.damage);
    wound(amount);
    mp = Math.min(5, mp + ring.mp);
    if (ring.heat) setHeat(heat + ring.heat);
    const burst = document.createElement("div");
    burst.className = "ringBurst";
    burst.textContent = "破砕衝撃　−" + amount;
    main.append(burst);
    burst.animate([{ opacity: 1 }, { opacity: 1, offset: .7 }, { opacity: 0 }],
      950).onfinish = () => burst.remove();
  }
  if (life) fracture();
  return true;
}
function steadyRaven(amount) {
  ravenStagger = Math.max(0, ravenStagger - amount);
}
function ravenPressure(count, index) {
  if (danger() || (sweep() && index === count - 1)) return 45;
  return count > 1 ? 20 : 30;
}
function drawRavenStagger() {
  const bar = $("#ravenBreak");
  let projected = ravenStagger;
  for (let j = 0; j < hits; j++) projected += ravenPressure(hits, j);
  const risk = projected >= 100 && !interrupted;
  bar.classList.toggle("risk", risk);
  bar.classList.toggle("high", ravenStagger >= 60);
  bar.setAttribute("aria-valuenow", ravenStagger);
  $("#ravenFill").style.width = ravenStagger + "%";
  $("#ravenLabel").textContent =
    ravenStagger === 100
      ? "BREAK ×1.5"
      : (risk ? "危険　" : "BREAK　") + ravenStagger + " / 100";
}
let stagger = 0,
  awakened = false;
let previousSkill = null,
  partHits = [0, 0, 0];
const brokenPart = (i) => partHits[i] >= 2;
// Roll once per incoming turn. Redraws, aiming and skipped turns keep the forecast.
let guardedTurn = false,
  guardRecovered = false,
  drainTurn = false;
function rollDrain() {
  return Math.random() < (rare?.drain ?? 0.2);
}
function draining() {
  return (
    drainTurn &&
    !danger() &&
    !sweep() &&
    !fierce() &&
    !enemyGuarding() &&
    !interrupted &&
    stagger < 100
  );
}
function recoverEnemy(amount, reason) {
  if (!life || !stagger || stagger === 100) return 0;
  const recovered = Math.min(amount, stagger);
  stagger -= recovered;
  const flash = document.createElement("div");
  flash.className = "recoveryText";
  flash.textContent = reason + "　体勢回復 −" + recovered;
  main.append(flash);
  flash.animate(
    reducedMotion.matches
      ? [{ opacity: 1 }, { opacity: 0 }]
      : [
          { opacity: 0, translate: "0 8px" },
          { opacity: 1, offset: 0.12 },
          { opacity: 1, offset: 0.74 },
          { opacity: 0, translate: "0 -18px" },
        ],
    1250,
  ).onfinish = () => flash.remove();
  tone(290, 670, 0.34, 0.075);
  if (!reducedMotion.matches) {
    $("#breakBar").animate(
      [{ boxShadow: "0 0 20px #48ffc4" }, { boxShadow: "none" }],
      670,
    );
    for (let i = 0; i < 12; i++) {
      if (!showParticle(i)) continue;
      const mote = document.createElement("span");
      mote.className = "recoveryMote";
      enemy.append(mote);
      const a = (i * Math.PI) / 6;
      mote.animate(
        [
          {
            opacity: 0,
            transform:
              "translate(" +
              Math.cos(a) * 120 +
              "px," +
              Math.sin(a) * 120 +
              "px)",
          },
          { opacity: 1, offset: 0.35 },
          { opacity: 0, transform: "scale(.35)" },
        ],
        { duration: 570, delay: i * 16, easing: "ease-in" },
      ).onfinish = () => mote.remove();
    }
  }
  return recovered;
}
function recoverGuard() {
  if (!enemyGuarding() || guardRecovered || !life) return;
  guardRecovered = true;
  recoverEnemy(15, "防御");
}

function rollGuard() {
  return Math.random() < (rare?.guard ?? 0.25);
}
const enemyGuarding = () =>
  guardedTurn && stagger < 100 && !danger() && !sweep();
const guardedDamage = (n) =>
  gald()
    ? Math.round(n * (armorBroken ? 1.3 : 0.7))
    : enemyGuarding()
      ? Math.round(n * 0.65)
      : n;
const evasionRate = () =>
  (vampire() ? 20 : w ? 8 : 15) + (enemyGuarding() ? 15 : 0);
let fierceTurn = false,
  rhythm = null;
const beats = {
  速: { duration: 690, gap: 135 },
  溜: { duration: 1640, gap: 460 },
  斬: { duration: 1080, gap: 240 },
};
function rollRhythm() {
  if (Math.random() >= (sovereign ? 0.5 : (rare?.combo ?? 0.25))) return null;
  return variedRhythm();
}
function variedRhythm() {
  const patterns = ["速溜速", "溜速速", "斬速溜"];
  return patterns[Math.floor(Math.random() * patterns.length)];
}
const comboActive = () => !!rhythm && !sweep() && !danger();
const sureMoves = {
  gald: ["大地震動", 20, 8, "cleave", "#ed9f48"],
  wolf: ["魔角穿心", 35, 12, "thrust", "#83ffbf"],
  raven: ["黒羽葬送", 35, 12, "sweepCut", "#9881cf"],
  vesper: ["血の呪縛", 40, 14, "feint", "#da2544"],
  boss: ["覇王の威圧", 55, 20, "rise", "#ffd455"],
};
let unavoidable = null;
// Blood moon and abyss only. `mixed` gives each hit of a chain its own rule.
// `elusive` is a single blow whose ring vanishes or suddenly speeds up.
let mixed = null,
  elusive = null;
const elusiveMoves = {
  veil: ["朧月", "輪が消える", "輪が途中で消える　◆　音と動きで見切れ"],
  rush: ["迅雷", "輪が急加速", "輪が急に速まる　◆　引きつけて入力"],
};
function rollMix() {
  if (!night || Math.random() >= (abyss() ? 0.5 : 0.25)) return null;
  return mixedRules();
}
function mixedRules() {
  const rules = ["dodge", "parry", ["", "dodge", "parry"][Math.floor(Math.random() * 3)]];
  for (let i = 2; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [rules[i], rules[j]] = [rules[j], rules[i]];
  }
  return rules;
}
function rollElusive() {
  if (!night || Math.random() >= (abyss() ? 0.2 : 0.1)) return null;
  return Math.random() < 0.5 ? "veil" : "rush";
}
const mixActive = () =>
  !!mixed && !danger() && !sweep() && !swarm && hitCount() > 1;
// The rule for one hit: "dodge", "parry" or "" when both work.
const hitRule = (j) =>
  mixActive() ? mixed[j] : parryOnly() ? "parry" : fierce() ? "dodge" : "";
const ruleMarks = { dodge: "橙Q", parry: "紫E", "": "白" };
function rollUnavoidable() {
  const rate = night
    ? (abyss() ? 0.35 : 0.25) + (awakened ? 0.05 : 0)
    : awakened
      ? 0.25
      : 0.15;
  return Math.random() < rate;
}
function forecast() {
  const previous = unavoidable;
  unavoidable = mixed = elusive = null;
  if (practice) return practiceForecast();
  if (gald() ? t === 1 :
    t > 0 && !previous && !danger() && !sweep() && !swarm && rollUnavoidable()) {
    unavoidable = sureMoves[duel() ? (wolfPlayer() ? "raven" : "wolf") : encounter];
    guardedTurn = drainTurn = fierceTurn = false;
    rhythm = null;
    return;
  }
  if (t > 0 && !gald() && !danger() && !sweep() && !swarm)
    elusive = rollElusive();
  if (elusive) {
    guardedTurn = drainTurn = fierceTurn = false;
    rhythm = null;
    return;
  }
  if (gald() || vampire()) {
    guardedTurn = drainTurn = false;
    rhythm = null;
    fierceTurn = gald()
      ? t % 4 === 1 && !brokenPart(0)
        ? "dodge"
        : false
      : swarm
        ? false
        : ["dodge", "parry", false, false][t % 4];
    if (vampire() && !swarm && plannedHits() > 1) mixed = rollMix();
    return;
  }
  fierceTurn = rollFierce();
  rhythm = rollRhythm();
  guardedTurn = stagger < 100 && !danger() && !sweep() && rollGuard();
  drainTurn =
    !danger() && !sweep() && !fierceTurn && !guardedTurn && rollDrain();
  if (!danger() && !sweep() && plannedHits() > 1) mixed = rollMix();
  if (mixed) fierceTurn = drainTurn = false;
}
function rollFierce() {
  const roll = Math.random();
  return roll < 0.2 ? "dodge" : roll < 0.35 ? "parry" : false;
}
function rollFeint() {
  return !gald() && !vampire() && enemyRank() >= 20 &&
    Math.random() < (abyss() ? 0.2 : night ? 0.15 : 0.1);
}
function rollCounter() {
  return !gald() && !vampire() && enemyRank() >= 40 && Math.random() < 0.05;
}
const parryOnly = () => fierce() && fierceTurn === "parry";
function rollCritical() {
  if (practice) return false;
  return Math.random() < 0.15;
}
const fierce = () => fierceTurn && !danger() && !sweep() && hitCount() > 0;
const criticalDamage = (n, critical) =>
  critical ? Math.round(n * (critical === true ? 1.5 : critical)) : n;
const danger = () => !gald() && !swarm && t % 4 === 3 && !brokenPart(0);
const chains = {
  "1-0": ["返し拳", 12],
  "0-2": ["影連斬", 18],
  "2-4": ["紅月蝕", 25],
};
const wolfChains = {
  "5-2": ["狩人の刻印", 30],
  "2-4": ["審判の鐘", 25],
  "1-0": ["返し突き", 12],
};
const linkFor = (i) =>
  (wolfPlayer() ? wolfChains : chains)[previousSkill + "-" + i];
const partnerAvailable = () => !practice && route === fullRoute && roundIndex() >= 2;
const twinReady = () =>
  partnerAvailable() && heat === 100 && charge === 4;
const twinName = "双極月蝕";
const ultimateName = () => twinReady() ? twinName :
  wolfPlayer()
    ? wings
      ? "極・断罪乱舞"
      : "断罪乱舞"
    : wings
      ? "終ノ月蝕"
      : "月蝕";
const spirit = () => (wolfPlayer() ? "魔角" : "黒翼");

const chainPower = (i) => linkFor(i)?.[1] || 0;
const moveName = () => unavoidable ? unavoidable[0] :
  elusive ? elusiveMoves[elusive][0] :
  gald()
    ? ["岩拳", brokenPart(0) ? "岩拳" : "熔岩吐息", "地砕", "崩落"][t % 4]
    : vampire()
      ? swarm
        ? "蝙蝠乱舞"
        : danger()
          ? "血の晩餐"
          : ["吸血", "紅蓮の牙", "血爪", "血爪"][t % 4]
      : danger()
        ? w
          ? "王の処刑"
          : "死の宣告"
        : awakened
          ? ["獄炎双爪", "灰燼三連", "落日"][t % 3]
          : moves[w][t % 3];
const ravenBreakPower = { 0: 34, 2: 24, 5: 50 },
  wolfBreakPower = { 0: 26, 2: 36, 5: 55 };
const breakPower = (i) => (wolfPlayer() ? wolfBreakPower : ravenBreakPower)[i];
const lastStand = () => hp > 0 && hp <= value(0) * 0.3;
const lowName = () =>
  wolfPlayer()
    ? lastStand()
      ? "贖罪斬"
      : "足払い"
    : lastStand()
      ? "吸命斬"
      : "崩し突き";
const thrustDamage = () =>
  Math.round(skillDamage(1) * 1.5) + (wolfPlayer() ? 6 : 0);
const breakText = (i) =>
  " 崩" +
  (stagger === 100
    ? 0
    : pressureGain(breakPower(i) + (brokenPart(1) ? 15 : 0)));
const skillDamage = (i) => value(i) + bonus(i - 1);
// Eclipse always hits. Even a missed sequence matches a fully linked Black Feather
// with its timed follow-up, before multipliers shared by both attacks.
const featherFollowUp = 24;
const pulseBonus = () => Math.max(30, Math.ceil(skillDamage(2) * 0.3));
function eclipseDamage(successes) {
  return (
    skillDamage(2) +
    chains["0-2"][1] +
    featherFollowUp +
    bonus(4) +
    chainPower(4) +
    (wings ? 45 : 0) +
    successes * pulseBonus()
  );
}
let heat = 0;
const heatBonus = () => Math.round(heat * 0.4);
const heatRisk = () => Math.round(heat * (treasure("heart") ? 0.15 : 0.3));
const heatDamage = (n) => Math.round((n * (100 + heatBonus())) / 100);
function setHeat(next) {
  const old = heat;
  heat = Math.max(0, Math.min(100, next));
  const level = heat === 100 ? "max" : heat >= 50 ? "hot" : "cool";
  main.dataset.heat = level;
  $("#heatFill").style.width = heat + "%";
  const label =
    "HEAT " + heat + "　与+" + heatBonus() + "%　被+" + heatRisk() + "%";
  $("#heatText").textContent = label;
  $("#heat").setAttribute("aria-valuenow", heat);
  $("#heat").setAttribute("aria-valuetext", label);
  if ((old < 50 && heat >= 50) || (old < 100 && heat === 100)) {
    const maxed = heat === 100;
    spark(hero, maxed ? "#ffed85" : "#ff8738");
    tone(135, maxed ? 720 : 410, 0.32, 0.13, "triangle");
    effect(hero, maxed ? "HEAT MAX" : "HEAT UP", "#ffce79");
  }
}
function judgeHeat(success) {
  setHeat(heat + (success ? 15 : -20));
}
const amplified = (n) => (stagger === 100 ? Math.round(n * breakRate()) : n);
function enemyDamage(base, critical = false, counter = false) {
  return heatDamage(
    guardedDamage(criticalDamage(counter ? base : amplified(base), critical)),
  );
}
const katana = () => wings > 0 && !wolfPlayer();
function rollThunder(roll = Math.random()) {
  return roll < 0.15;
}
async function thunderStrike() {
  announce("雷撃追撃");
  await wait(460);
  main.classList.add("thunderFollow");
  try {
    await strike(Math.ceil(skillDamage(1) / 2), 0, false, true, "thrust");
  } finally {
    main.classList.remove("thunderFollow");
  }
}

function gainWing() {
  if (!wings) feathers = Math.min(4, feathers + 1);
}
const wingButton = $("#wing"),
  rushButton = $("#rush"),
  flurry = $("#flurry");
wingButton.onclick = () => {
  if (practice || busy || feathers < 4 || wings) return;
  wings = 3;
  feathers = 0;
  announce(spirit() + "覚醒");
  draw(spirit() + "覚醒　◆　3行動の間、攻撃技を強化");
  const pact = wolfPlayer();
  tone(pact ? 116 : 168, 38, 0.78, 0.26, "triangle");
  noise(pact ? 450 : 1700, 110, 0.68, 0.24);
  if (!reducedMotion.matches) {
    camera(
      [
        [0, 0, 0, 1, 0],
        [0.18, 4, 1, 1.14, -1],
        [0.46, 2, 0, 1.07, 0.5],
        [1, 0, 0, 1, 0],
      ],
      950,
    );
    $("#sky").animate(
      [{ opacity: 1 }, { opacity: 0.39, offset: 0.22 }, { opacity: 1 }],
      1100,
    );
    spark(hero, pact ? "#73fff7" : "#88baff", 50, pact ? 12 : 38);
    for (let i = 0; i < 26; i++) {
      const plume = document.createElement("span");
      plume.className = "plume";
      hero.append(plume);
      const side = i % 2 ? 1 : -1,
        spread = side * (6 + Math.random() * 20);
      const angle = side * (30 + Math.random() * 90);
      plume.animate(
        [
          { opacity: 0, transform: "rotate(" + angle + "deg)" },
          { opacity: 1, offset: 0.22 },
          {
            opacity: 0.85,
            transform:
              "translate(" +
              spread * 0.78 +
              "vw,-" +
              (10 + Math.random() * 29) +
              "vh) rotate(" +
              angle * 2 +
              "deg)",
            offset: 0.55,
          },
          {
            opacity: 0,
            transform:
              "translate(" +
              spread +
              "vw," +
              (pact ? -45 : 8) +
              "vh) rotate(" +
              angle * 4 +
              "deg)",
          },
        ],
        {
          duration: 1050 + Math.random() * 850,
          delay: Math.random() * 180,
          easing: "cubic-bezier(.15,.65,.46,1)",
        },
      ).onfinish = () => plume.remove();
    }
  }
  updateMusic();
};
// Seven regular hits and a triple-strength finisher. Scale with either build.
const rushPower = () => {
  const base = heatDamage(Math.ceil(Math.max(skillDamage(1) / 5, skillDamage(2) / 14)));
  return Math.round(base * (100 + ringEffects().rush) / 100);
};
rushButton.onclick = async () => {
  if (practice || busy || rushed || stagger !== 100) return;
  busy = rushed = true;
  main.dataset.view = "attack";
  draw("Space またはタップで連撃！");
  flurry.hidden = false;
  let count = 0,
    total = 0;
  const power = rushPower();
  const duration = $("#assist").checked ? 4000 : 2500;
  const clock = flurry.animate(
    [{ backgroundSize: "100% 100%" }, { backgroundSize: "0% 100%" }],
    duration,
  );
  flurry.textContent = "連打　SPACE　0 / 8";
  await new Promise((resolve) => {
    const timer = gameTimer(resolve, duration);
    rushTap = () => {
      if (count >= 8 || !life) return;
      const amount = Math.min(life, power * (count === 7 ? 3 : 1));
      wound(amount);
      total += amount;
      count++;
      if (count === 4) {
        if (mp < 5) {
          mp++;
          effect(hero, "MP +1", "#80e9ff");
        }
        tone(390, 740, 0.18);
      }
      if (count === 8) {
        if (charge < 4) {
          charge++;
          effect(hero, (wolfPlayer() ? "乱舞" : "月蝕") + " +1", "#ffe7a1");
        }
        spark(enemy, "#ffda78");
        tone(105, 31, 0.35, 0.24, "triangle");
      }
      const cut = ["rise", "cleave", "sweepCut"][count % 3];
      if (katana()) quickDraw(cut);
      bladeTrail(enemy, cut, "#7efaff");
      spark(enemy, "#96edff", 28 + Math.random() * 44, 32 + Math.random() * 32);
      const contact = impactSound("slash", count === 8, count < 8);
      if (chargedWolf()) discharge(count === 8 ? "heavy" : "short", contact);
      flurry.textContent = count + " HIT　−" + total;
      draw("ブレイクラッシュ　" + count + " / 8");
      if (count === 8 || !life) {
        timer.cancel();
        resolve();
      }
    };
  });
  rushTap = null;
  clock.cancel();
  flurry.hidden = true;
  announce((count === 8 ? "FULL RUSH　" : count + " HIT　") + "−" + total);
  if (!life) {
    await finishingBlow();
    return end(true);
  }
  if (w && !awakened && life <= max[w] / 2) await awaken();
  delete main.dataset.view;
  busy = false;
  draw("ラッシュ終了　◆　" + breakLabel());
};
flurry.onclick = () => rushTap?.();
// Coordinates along the blade in each unscaled Wolf sprite, before mirroring.
const bladeAxes = {
  guard: [.51, .425, .09, .565],
  thrust: [.73, .28, .99, .28],
  sweepCut: [.75, .55, .99, .91],
  cleave: [.75, .55, .99, .91],
  dodge: [.47, .29, .94, .13],
};
const chargedWolf = () => wings > 0 && wolfPlayer();

// Both ends of a discharge touch the steel. Only the fine forks leave it.
function arcStroke(ctx, x, length, height) {
  const path = new Path2D(), forks = new Path2D();
  path.moveTo(x, 0);
  for (let i = 1; i < 14; i++) {
    const t = i / 14;
    const a = x + length * (t + (Math.random() - .5) * .09);
    const b = height * Math.sin(Math.PI * t) * (.25 + Math.random());
    path.lineTo(a, b);
    if (Math.random() < .18) {
      forks.moveTo(a, b);
      forks.lineTo(a + 7, b + height * .5);
      forks.lineTo(a + 3, b + height * .65);
      forks.lineTo(a + 14, b + height * (1 + Math.random()));
    }
  }
  path.lineTo(x + length, 0);
  ctx.lineJoin = "round";
  ctx.shadowColor = "#238dff";
  ctx.shadowBlur = 6;
  ctx.strokeStyle = "#308cffa8";
  ctx.lineWidth = 3;
  ctx.stroke(path);
  ctx.shadowBlur = 2;
  ctx.strokeStyle = "#a9ecff";
  ctx.lineWidth = .85;
  ctx.stroke(forks);
  ctx.strokeStyle = "#f3ffff";
  ctx.lineWidth = 1.7;
  ctx.stroke(path);
}

// Keep visual randomness independent of combat rolls.
let boltSeed = 231;
function boltRandom() {
  boltSeed = (Math.imul(boltSeed, 1664525) + 1013904223) >>> 0;
  return boltSeed / 4294967296;
}
function blueArc(c, x, y, X, Y, power, spread, depth = 1, from = 1, to = 0) {
  const path = new Path2D(),
    forks = [];
  path.moveTo(x, y);
  const dx = X - x,
    dy = Y - y,
    len = Math.hypot(dx, dy) || 1,
    n = Math.max(5, Math.floor(len / 15));
  for (let i = 1; i < n; i++) {
    let t = i / n,
      j = (boltRandom() - 0.5) * spread * Math.sin(Math.PI * t);
    let a = x + dx * t - (j * dy) / len,
      b = y + dy * t + (j * dx) / len;
    path.lineTo(a, b);
    if (depth && boltRandom() < 0.23)
      forks.push([
        a,
        b,
        a + dx * 0.16 + (boltRandom() - 0.5) * 65,
        b + dy * 0.16 + (boltRandom() - 0.5) * 105,
        from + (to - from) * t * t,
      ]);
  }
  path.lineTo(X, Y);
  c.lineJoin = "round";
  c.lineCap = "round";
  const width = power;
  // Fade the core and halo together. Branches inherit the brightness at their root.
  const ink = (color) => {
    const gradient = c.createLinearGradient(x, y, X, Y);
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const opacity = from + (to - from) * (depth ? t * t : t);
      gradient.addColorStop(
        t,
        color +
          Math.round(255 * opacity)
            .toString(16)
            .padStart(2, "0"),
      );
    }
    return gradient;
  };
  const halo = ink("#155bff"),
    core = ink("#91cbff");
  for (const [color, size, alpha] of [
    [halo, 10, 0.09],
    [halo, 4, 0.4],
    [halo, 2, 0.95],
    [core, 0.58, 1],
  ]) {
    c.strokeStyle = color;
    c.lineWidth = width * size;
    c.globalAlpha = alpha;
    c.stroke(path);
  }
  c.globalAlpha = 1;
  for (const [a, b, u, d, opacity] of forks)
    blueArc(c, a, b, u, d, power * 0.43, 20, 0, opacity);
}
// Wrist, elbow and upper arm relative to the sword grip in each pose.
function armCharge(c, pose, x, y, power) {
  const points = {
    guard: [
      [0, 0],
      [46, -21],
      [83, -71],
      [65, -119],
    ],
    thrust: [
      [0, 0],
      [-46, -5],
      [-91, 1],
      [-157, 0],
    ],
    slash: [
      [0, 0],
      [-37, -26],
      [-70, -54],
      [-120, -93],
    ],
    dodge: [
      [0, 0],
      [-65, 44],
      [-155, 76],
      [-154, 9],
    ],
  }[pose];
  // Staggered patches across the sleeve, without parallel rails along the arm.
  const radii = pose === "thrust" ? [7, 13, 17, 18] : [7, 15, 21, 22];

  let previous;
  for (let j = 0; j < 3; j++) {
    const [a, b] = points[j],
      [u, d] = points[j + 1],
      len = Math.hypot(u - a, d - b);
    const nx = -(d - b) / len,
      ny = (u - a) / len;
    const rows = Math.ceil(len / 13);
    for (let r = j ? 1 : 0; r <= rows; r++) {
      const t = r / rows,
        radius = radii[j] + (radii[j + 1] - radii[j]) * t;
      const progress = (j + t) / 3,
        light = 1 - progress ** 1.7;
      const row = [];
      for (let n = 0; n < 4; n++) {
        const side = (((n + boltRandom() * 0.75) / 3.75) * 2 - 1) * radius;
        const along = t + ((boltRandom() - 0.5) * 0.8) / rows;
        const pt = [
          x + a + (u - a) * along + nx * side,
          y + b + (d - b) * along + ny * side,
        ];
        row.push(pt);
      }
      const link = (p, q) => {
        const width =
          power * (0.18 + 0.25 * light) * (0.6 + boltRandom() * 0.75);
        blueArc(
          c,
          ...p,
          ...q,
          width,
          8 + boltRandom() * 7,
          0,
          0.87 * light,
          0.18 * light,
        );
      };
      for (let n = 0; n < 3; n++) {
        if (boltRandom() < 0.74) link(row[n], row[n + 1]);
        if (previous) {
          if (boltRandom() < 0.69) link(previous[n + 1], row[n]);
          if (boltRandom() < 0.69) link(previous[n], row[n + 1]);
        }
      }
      previous = row;
    }
  }
}

function lightning(kind, sprite, portrait = false) {
  const bolt = document.createElement("canvas");
  bolt.className = portrait ? "awakenedArt cutinBolt" : "pose bolt " + kind;
  bolt.style.aspectRatio = sprite.naturalWidth + " / " + sprite.naturalHeight;
  const pose = kind === "sweepCut" || kind === "cleave" ? "slash" : kind;
  const w = (bolt.width = { guard: 490, thrust: 690, slash: 620, dodge: 750 }[
    pose
  ]);
  const h = (bolt.height = Math.round(
    (w * sprite.naturalHeight) / sprite.naturalWidth,
  ));
  const [x, y, u, v] = bladeAxes[kind],
    ctx = bolt.getContext("2d");
  sizeEffect(bolt, w, h);
  ctx.scale(bolt.width / w, bolt.height / h);
  ctx.globalCompositeOperation = "lighter";
  function redraw() {
    ctx.clearRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) {
      const start = i ? boltRandom() * 0.6 : 0,
        end = i ? Math.min(1, start + boltRandom() * 0.45 + 0.23) : 1;
      blueArc(
        ctx,
        (x + (u - x) * start) * w,
        (y + (v - y) * start) * h,
        (x + (u - x) * end) * w,
        (y + (v - y) * end) * h,
        i ? 1.27 : 2.3,
        42,
      );
    }
    armCharge(ctx, pose, x * w, y * h, 2.3);
  }
  function refresh() {
    if (!bolt.isConnected || bolt.closest("#cut[hidden]")) return;
    const active = hero.classList.contains("striking")
      ? hero.dataset.motion
      : hero.classList.contains("evading")
        ? "dodge"
        : "guard";
    if (!document.hidden && (portrait || kind === active)) redraw();
    if (!reducedMotion.matches) gameTimer(refresh, 75);
  }
  redraw();
  if (!reducedMotion.matches) gameTimer(refresh, 75);
  return bolt;
}

// Draw across the world so the tip can reach the target beyond the sprite bounds.
function lightningContact(final) {
  const world = $("#world"),
    box = world.getBoundingClientRect(),
    target = enemy.getBoundingClientRect();
  if (!box.width || !box.height) return;
  const canvas = document.createElement("canvas");
  canvas.className = "combatFx wolfStrike";
  const w = (canvas.width = Math.round(Math.min(1280, world.clientWidth) * effectScale())),
    h = (canvas.height = Math.round((w * box.height) / box.width));
  const c = canvas.getContext("2d"),
    scale = w / box.width;
  const x = (target.left + target.width * 0.5 - box.left) * scale,
    y = (target.top + target.height * 0.45 - box.top) * scale;
  c.globalCompositeOperation = "lighter";
  const kind = hero.dataset.motion;
  const bolt = hero.querySelector(".bolt." + kind);
  if (bolt && bolt.offsetWidth && hero.classList.contains("striking")) {
    const rect = bolt.getBoundingClientRect();
    const fit = Math.min(rect.width / bolt.width, rect.height / bolt.height);
    const [, , u, v] = bladeAxes[kind];
    const tipX = rect.left + rect.width / 2 + (u - 0.5) * bolt.width * fit;
    const tipY = rect.bottom + (v - 1) * bolt.height * fit;
    blueArc(
      c,
      (tipX - box.left) * scale,
      (tipY - box.top) * scale,
      x,
      y,
      3,
      58,
    );
  }
  if (final || main.classList.contains("thunderFollow")) {
    for (let i = 0; i < (final ? 3 : 1); i++)
      blueArc(c, x + boltRandom() * 150 - 75, 0, x, y, 4, 100);
  }
  for (let i = 0; i < 8; i++)
    blueArc(
      c,
      x,
      y,
      x + (boltRandom() - 0.5) * target.width * scale * 0.64,
      y + (boltRandom() - 0.5) * target.height * scale * 0.86,
      1.5,
      42,
    );
  world.append(canvas);
  canvas.animate(
    [{ opacity: 1 }, { opacity: 0.78 }, { opacity: 0 }],
    final ? 350 : 230,
  ).onfinish = () => canvas.remove();
}

function shockEnemy(heavy) {
  if (reducedMotion.matches) return;
  const layer = document.createElement("canvas");
  layer.className = "shockArcs";
  layer.width = layer.height = 400;
  const ctx = layer.getContext("2d");
  ctx.translate(200, 178);
  for (let i = 0; i < (heavy ? 8 : 5); i++) {
    ctx.rotate(1 + Math.random() * .5);
    arcStroke(ctx, Math.random() * 42, 60 + Math.random() * 95, 26);
  }
  enemy.append(layer);
  layer.animate([{opacity: 1}, {opacity: .24}, {opacity: .84}, {opacity: 0}],
    heavy ? 320 : 190).onfinish = () => layer.remove();
}

function equipAwakening() {
  const guard = hero.querySelector("img.guard");
  if (!guard) return;
  if (wolfPlayer()) {
    if (!wings) hero.querySelectorAll(".bolt").forEach(el => el.remove());
    else if (!hero.querySelector(".bolt"))
      for (const kind of Object.keys(bladeAxes))
        hero.append(lightning(kind, hero.querySelector("img." + kind)));
    return;
  }
  if (katana() === (guard === sprites[21])) return;
  // Keep the original motion keys for timing, trails, and afterimages.
  for (const [kind, normal, drawn] of [
    ["guard", 3, 21], ["sweepCut", 13, 22], ["cleave", 14, 23],
    ["thrust", 4, 22], ["rise", 7, 23], ["dive", 8, 23], ["dodge", 10, 21],
  ]) {
    const replacement = !wings ? sprites[normal] :
      kind === "guard" ? sprites[21] : copyPose(drawn, kind);
    hero.querySelector("." + kind).replaceWith(replacement);
  }
  if (wings) hero.append(sprites[24]);
  else sprites[24].remove();
}
function updateCombatPanel() {
  main.classList.toggle("wings", wings > 0);
  equipAwakening();
  wingButton.disabled = busy || feathers < 4 || !!wings;
  wingButton.textContent = wings
    ? spirit() + "覚醒　残り " + wings
    : feathers === 4
      ? spirit() + "覚醒 W"
      : spirit() + "　" + "◆".repeat(feathers) + "◇".repeat(4 - feathers);
  rushButton.textContent = "ラッシュ X　最大" + rushPower() * 10;
  rushButton.hidden = busy || rushed || stagger !== 100;
  const twin = twinReady();
  const ultimate = $("#ultimate");
  if (twin && !busy && !ultimate.classList.contains("twin"))
    announce("共闘奥義・双極月蝕 発動可能");
  ultimate.classList.toggle("twin", twin && !busy);
  $("#moonName").textContent = ultimateName();

  const hint = wolfPlayer()
    ? { 1: "速突きでHP＋12", 2: "乱舞 ＋25", 5: "魔角三連斬 ＋30" }[previousSkill]
    : ["黒羽斬 ＋18", "攻撃でHP＋12", "月蝕 ＋25"][previousSkill];
  $("#chainHint").textContent = [hint && "連携　" + hint, focused && "刹那　会心確定"]
    .filter(Boolean)
    .join("　");
  drawRavenStagger();
  const perfect = unavoidable && !interrupted;
  $("#guardName").textContent = perfect ? "完全防御" : "防御";
  buttons[1].title = perfect ? "輪に合わせて完全防御・失敗時80%減・MP回復なし" : "被害80%減・反撃×1.5・体勢回復35・MP＋2";
  buttons[1].querySelector("sub").textContent = perfect
    ? "判定あり・MP±0"
    : (ravenStagger ? "体勢+" + Math.min(35, ravenStagger) : "80%減") + " MP+2 反撃×1.5";
  $("#breakFill").style.width = stagger + "%";
  $("#breakLabel").textContent =
    stagger === 100
      ? "BREAK  ×" + breakRate()
      : "BREAK  " +
        stagger +
        " / 100" +
        (resistance() ? "　耐性" + resistance() + "%" : "");
  main.classList.toggle("broken", stagger === 100);
  if (stagger !== 100) enemy.querySelector(".crackFloor")?.remove();
  const previousPose = enemy.querySelector(".down");
  const down = stagger === 100 ? downPoses[downKey()].image : null;
  if (previousPose !== down) {
    previousPose?.remove();
    if (down) enemy.append(down);
  }
  buttons[0].querySelector("sub").textContent =
    enemyDamage(skillDamage(1)) +
    (wings ? " ＋追撃" : "") +
    breakText(0) +
    " MP+1";
  buttons[2].querySelector("sub").textContent =
    enemyDamage(skillDamage(2) + chainPower(2) + (wings ? 30 : 0)) +
    breakText(2) +
    " MP−3";
  $("#lowName").textContent = lowName();
  $("#pierce").classList.toggle("transformed", lastStand());
  $("#pierce span").textContent =
    enemyDamage(thrustDamage()) +
    breakText(5) +
    " MP−1" +
    (lastStand() ? " 吸収" : "");
  $("#stock").textContent =
    "HP +" + (50 + bonus(5)) + " ・ 残り " + pots + " 本";
  $("#ultimate span").textContent =
    charge === 4
      ? "必中 " +
        ultimateDamage(0, false, twin).total +
        "〜" +
        ultimateDamage(3, false, twin).total
      : "成功 " + charge + " / 4";
}
async function awaken() {
  awakened = true;
  main.classList.add("awakened");
  enemy.replaceChildren(sprites[9], sprites[6]);
  draw("王冠が砕け、モルグランが覚醒した！");
  announce("第 二 形 態");
  tone(54, 125, 1.4, 0.28, "triangle");
  noise(180, 1500, 1.2, 0.25);
  spark(enemy, "#ff6426");
  if (!reducedMotion.matches)
    enemy.animate(
      [
        { filter: "brightness(3)", transform: "scale(.8)" },
        { filter: "brightness(1.5)", transform: "scale(1.1)" },
        { transform: "scale(1)" },
      ],
      1100,
    );
  await wait(1300);
}
// Camera layer is independent of input rings, hit shake and world positioning.
function camera(frames, duration) {
  if (reducedMotion.matches) return;
  const lens = $("#lens");
  lens.getAnimations().forEach((a) => a.cancel());
  lens.animate(
    frames.map(([offset, x, y, zoom, roll]) => ({
      offset,
      transform:
        "translate(" +
        x +
        "%," +
        y +
        "%) scale(" +
        zoom +
        ") rotate(" +
        roll +
        "deg)",
      easing: "cubic-bezier(.22,.66,.32,1)",
    })),
    duration,
  );
}
async function finishingBlow(critical = false) {
  main.classList.add("finishing");
  if (!reducedMotion.matches) {
    for (const a of field.getAnimations({ subtree: true })) {
      if (a.effect.getTiming().iterations === 1) a.updatePlaybackRate(0.25);
    }
    const box = enemy.getBoundingClientRect();
    const pan = Math.max(
      -16,
      Math.min(16, (0.5 - (box.left + box.width / 2) / innerWidth) * 43),
    );
    camera(
      [
        [0, 0, 0, 1, 0],
        [0.14, pan, 2, 1.48, -3],
        [0.62, pan * 0.82, -1, 1.36, 1.2],
        [1, 0, 0, 1, 0],
      ],
      1300,
    );
  }
  impactSound("finish", true);
  tone(135, 22, 0.94, 0.32, "triangle");
  noise(3100, 170, 0.75, 0.3);
  $("#finish").classList.toggle("goldFinish", critical);
  $("#finish").textContent = critical
    ? "CRITICAL FINISH"
    : w
      ? "FINAL BLOW"
      : "FINISH";
  await wait(reducedMotion.matches ? 940 : 1300);
  main.classList.remove("finishing");
  hero.classList.remove("striking");
}
// Resolve all damage to an enemy here, including counters and finishers.
function enemyEvades(result, roll = Math.random()) {
  if (practice) return false;
  return (
    !gald() &&
    !swarm &&
    result !== "strike" &&
    stagger < 100 &&
    roll < evasionRate() / 100
  );
}
async function miss(kind, special) {
  const delay = swings[kind].delay;
  attackPose(kind, special);
  if (!reducedMotion.matches) {
    const back = w
      ? "translate(13%,-3%) scale(.92) rotate(4deg)"
      : "translate(24%,-6%) scale(.88) rotate(9deg)";
    enemy.animate(
      [
        { transform: "none", easing: "ease-in" },
        { transform: back, offset: delay / (delay + 480), easing: "ease-out" },
        { transform: "translate(12%,0) scale(.94)", offset: 0.65 },
        { transform: "none" },
      ],
      { duration: delay + 480 },
    );
  }
  // Two overlapping air sweeps, without a contact sample or hit stop.
  noise(320, 2500, (delay / 1000) * 1.5, 0.42);
  await wait(delay);
  noise(3400, 210, 0.36, 0.47);
  if (vampire()) scatterMonster(6);
  announce("MISS");
  recoverEnemy(12, "回避");
  draw(foeName() + "が攻撃をかわした！");
}
async function strike(
  base,
  pressure,
  special = false,
  counter = false,
  motion,
  critical = counter ? rollCritical() : ownCritical(),
) {
  const boosted = !counter && stagger === 100;
  const amount = enemyDamage(base, critical, counter);
  await hit(hero, enemy, amount, special, motion, critical);
  if (!counter) focused = false;
  wound(amount);
  await resolveStrike(pressure, boosted, counter, critical);
}

async function multiSlash() {
  const wolf = wolfPlayer();
  const name = wolf ? "魔角三連斬" : "黒羽斬";
  const first = wolf ? "cleave" : katana() ? "cleave" : blackFeatherMotion();
  const motions = wolf
    ? [first, "sweepCut", "thrust"]
    : [first, first === "cleave" || first === "dive" ? "sweepCut" : "cleave"];
  const labels = wolf ? ["一ノ角", "二ノ角", "三ノ角"] : ["一ノ太刀", "二ノ太刀"];
  const base = skillDamage(2) + chainPower(2) + (wings ? 30 : 0);
  const boosted = stagger === 100;
  const critical = ownCritical();
  let pressure = 0;
  let damage, extra;
  for (const [index, motion] of motions.entries()) {
    const last = index === motions.length - 1;
    const label = labels[index] + "　" + (index + 1) + "/" + motions.length;
    draw(name + "　◆　" + label);
    const prompt = timing(true, index === 0 ? 1200 : 900);
    $("#hint").textContent = label + "　◆　輪を合わせて追撃";
    const result = await prompt;
    const success = result === "strike";
    if (success) {
      gainWing();
      announce(labels[index] + "　PERFECT");
    } else announce(result === "early" ? "早すぎる" : "遅すぎる");

    // Split the original final hit after heat, guard and critical rounding.
    const opener = wolf && index === 0;
    if (!last) {
      const total = enemyDamage(base, critical);
      const cut = Math.floor(total * 0.4);
      damage = wolf ? (opener ? cut : total - cut) : total;
      extra = wolf
        ? enemyDamage(featherFollowUp / 2, critical)
        : enemyDamage(base + featherFollowUp, critical) - total;
    }
    const share = (n) => opener ? n : last ? Math.ceil(n / 2) : Math.floor(n / 2);
    if (enemyEvades(result)) {
      await miss(motion, last);
    } else {
      const amount = share(damage) + (success ? share(extra) : 0);
      await hit(hero, enemy, amount, last, motion, critical);
      focused = false;
      wound(amount);
      pressure += (breakPower(2) + (success ? 8 : 0)) / (wolf && !opener ? 4 : 2);
      draw(name + "　◆　" + label);
    }
    if (!life) break;
    if (!last) await wait(470);
  }
  if (!pressure) return false;
  await resolveStrike(pressure, boosted, false, critical);
  return true;
}

async function resolveStrike(pressure, boosted, counter, critical) {
  if (boosted) {
    stagger = 0;
    rushed = false;
  }
  draw($("#log").textContent);
  if (!life) {
    await finishingBlow(critical);
    return;
  }
  if (
    pressure &&
    !boosted &&
    applyPressure(pressure + (brokenPart(1) && !counter ? 15 : 0))
  ) {
    if (!life) {
      draw("破砕衝撃で撃破！");
      return finishingBlow();
    }
    draw("体勢崩壊！ " + breakLabel());
    spark(enemy, "#7af7ff");
    tone(950, 100, 0.6, 0.18, "triangle");
    await wait(760);
  }
  recoverGuard();
}

const value = (i, spent = progress.spent) =>
  attributes[i][1] + (practice ? 0 : spent[i] * attributes[i][2]);
const points = (spent = progress.spent) =>
  rankUps(progress) * 3 +
  progress.fullWins -
  spent.reduce((a, b) => a + b, 0);
function displayRank() {
  $("#battleLabel").textContent = replay ? "再挑戦 ◆ " + modeName() : "RAVEN FIGHT";
  $("#rank").textContent = "RANK " + currentRank();
  $("#training").textContent =
    "ランク " + currentRank() + "　｜　能力強化　" + points() + " pt";
}
const training = $("#level");
// `floor` is how far the minus buttons go: the confirmed points, or zero after a reset.
let draft, floor;
const resetUnlocked = () => bestRank() >= 20;
function train() {
  draft = [...progress.spent];
  floor = [...progress.spent];
  renderDraft();
  training.showModal();
}
function renderDraft() {
  const editing = draft.some((n, i) => n !== progress.spent[i]);
  const allocated = draft.reduce((sum, n) => sum + n, 0);
  $("#allocated").textContent = (editing ? "変更後 " : "使用済み ") + allocated + " pt";
  $("#remaining").textContent = "残り " + points(draft) + " pt";
  $("#confirm").disabled = !editing;
  $("#reset").disabled = !resetUnlocked() || draft.every((n) => !n);
  $("#reset").textContent = resetUnlocked()
    ? "強化をリセット"
    : "強化をリセット（ランク20で解放）";
  all("#attributes .attribute").forEach((row, i) => {
    const changed = draft[i] !== progress.spent[i];
    const next = value(i, draft);
    row.classList.toggle("changed", changed);
    row.querySelector("output").textContent = changed ? value(i) + " → " + next : next;
    row.querySelector(".allocation").textContent = draft[i] + " pt";
    row.querySelector(".gain").textContent = "累計 +" + (next - attributes[i][1]);
    row.firstElementChild.disabled = draft[i] === floor[i];
    row.lastElementChild.disabled = points(draft) === 0;
  });
}
attributes.forEach(([name, base, step], i) => {
  const row = document.createElement("div");
  row.className = "attribute";
  row.innerHTML =
    '<button aria-label="' +
    name +
    'を戻す">−</button><span>' +
    name +
    '</span><output></output>' +
    '<div class="breakdown"><b class="allocation"></b><b class="gain"></b>' +
    '<span>1 ptで +' + step + '</span></div><button aria-label="' +
    name +
    'を上げる">＋</button>';
  row.firstElementChild.onclick = () => {
    draft[i]--;
    renderDraft();
  };
  row.lastElementChild.onclick = () => {
    draft[i]++;
    renderDraft();
  };
  $("#attributes").append(row);
});
$("#confirm").onclick = () => {
  progress.spent = draft;
  save();
  displayRank();
  $("#upgrade").textContent = "能力強化　残り " + points() + " pt";
  training.close();
};
$("#cancel").onclick = () => training.close();
// Nothing is saved until the new allocation is confirmed.
$("#reset").onclick = () => {
  draft = draft.map(() => 0);
  floor = [...draft];
  renderDraft();
};
$("#training").onclick = train;
$("#upgrade").onclick = train;

// Keep the combined damage in the intent display. Split it only at impact.
// A shot is a side action, not a turn. A body shot can interrupt the pending enemy turn.
const scope = $("#scope"),
  aimButton = $("#aim"),
  marks = all(".mark");
let fired = false,
  disarmed = false,
  interrupted = false;
const shotDamage = () =>
  heatDamage(guardedDamage(Math.round(skillDamage(1) * 0.75)));
const sweep = () =>
  gald() ? t % 4 === 2 : !vampire() && !danger() && t % 3 === 2;
const targetMap = [
  [
    [35, 15],
    [44, 34],
    [60, 46],
  ],
  [
    [26, 22],
    [41, 41],
    [68, 61],
  ],
  [
    [26, 24],
    [39, 46],
    [67, 62],
  ],
];
function resetShot() {
  guardRecovered = false;
  ringUsed = false;
  fired = disarmed = interrupted = false;
}
// Keep the same six identities when the sight is closed and reopened.
function batIcon(id) {
  const real = id === swarm?.core;
  return (
    '<svg viewBox="0 0 128 80" aria-hidden="true"><path fill="#130e20" stroke="#bc95aa" stroke-width="1.4" d="M55 35Q35 4 1 5Q12 15 8 34Q26 24 30 48Q45 40 50 61L60 52L64 75L68 52L78 61Q83 40 98 48Q102 24 120 34Q116 15 127 5Q93 4 73 35L75 17L67 24H61L53 17Z"/><path fill="#602337" stroke="#9b5062" d="M15 11Q34 15 52 37L38 31L32 41L25 29L14 26ZM113 11Q94 15 76 37L90 31L96 41L103 29L114 26Z"/><path fill="' +
    (real ? "#ff2718" : "#ceb7bf") +
    '" d="M56 30L63 32L62 36L57 35ZM72 30L65 32L66 36L71 35Z"/>' +
    (real
      ? '<path stroke="#ffe198" stroke-width="2" fill="#ef2835" d="M54 38L64 45L74 38L64 45L69 51L64 57L59 51L64 45Z"/>'
      : "") +
    "</svg>"
  );
}
function scatterMonster(count = 10) {
  if (reducedMotion.matches) return;
  const rect = enemy.getBoundingClientRect();
  for (let i = 0; i < count; i++) {
    const piece = document.createElement("div");
    const size = (vampire() ? 30 : 8) + Math.random() * (vampire() ? 40 : 16);
    piece.style.cssText =
      "position:fixed;pointer-events:none;z-index:5;width:" +
      size +
      "px;height:" +
      size +
      "px;left:" +
      (rect.left + rect.width * (0.22 + Math.random() * 0.52)) +
      "px;top:" +
      (rect.top + rect.height * 0.55) +
      "px";
    if (vampire()) {
      piece.className = "flock";
      piece.innerHTML = batIcon(-1);
    } else
      piece.style.cssText +=
        ";background:linear-gradient(140deg,#ff813d,#452b24 25%,#17171d);clip-path:polygon(24% 0,91% 15%,100% 66%,48% 100%,0 60%)";
    document.body.append(piece);
    const x = Math.random() * 370 - 210;
    piece.animate(
      [
        { transform: "none" },
        {
          transform:
            "translate(" +
            x * 0.46 +
            "px,-" +
            (24 + Math.random() * 76) +
            "px) rotate(25deg)",
          offset: 0.38,
        },
        {
          transform:
            "translate(" +
            x +
            "px," +
            (vampire() ? -260 : 190) +
            "px) rotate(" +
            (vampire() ? -25 : 240) +
            "deg)",
          opacity: 0,
        },
      ],
      { duration: 570 + Math.random() * 260, easing: "ease-out" },
    ).onfinish = () => piece.remove();
  }
}
function renderSwarm() {
  const flock = document.createElement("div");
  flock.className = "flock";
  for (const id of swarm.ids) {
    const bat = document.createElement("div");
    bat.innerHTML = batIcon(id);
    bat.style.cssText =
      "left:" +
      [4, 40, 68, 11, 43, 63][id] +
      "%;top:" +
      [22, 8, 32, 54, 44, 65][id] +
      "%;animation-delay:-" +
      id * 0.37 +
      "s";
    flock.append(bat);
  }
  enemy.replaceChildren(flock);
}
function formSwarm() {
  swarmSeen = true;
  swarm = { ids: [0, 1, 2, 3, 4, 5], core: Math.floor(Math.random() * 6) };
  main.classList.add("swarming");
  renderSwarm();
  announce("蝙蝠変化");
  tone(820, 85, 0.7, 0.16);
  noise(4200, 360, 0.65, 0.18);
}
function disperse() {
  if (!swarm) return;
  swarm = null;
  main.classList.remove("swarming");
  enemy.replaceChildren(sprites[20]);
  spark(enemy, "#cd4460");
}
function batSight() {
  scope.classList.add("batMode");
  $("#aimInfo").textContent = "赤い瞳と金の首飾りが本体　◆　MP −1";
  $("#batTargets").replaceChildren(
    ...swarm.ids.map((id, i) => {
      const button = document.createElement("button");
      button.innerHTML = batIcon(id) + "<b>" + (i + 1) + "</b>";
      button.setAttribute(
        "aria-label",
        i + 1 + (id === swarm.core ? " 赤い瞳と首飾り" : " 蝙蝠"),
      );
      button.onclick = () => shootBat(i);
      return button;
    }),
  );
  scope.showModal();
}
async function shootBat(i) {
  if (
    !scope.open ||
    !swarm ||
    fired ||
    mp < 1 ||
    busy ||
    !swarm.ids.includes(i)
  )
    return;
  fired = true;
  mp--;
  scope.close();
  if (katana()) {
    attackPose("sweepCut", false);
    bladeTrail(enemy, "sweepCut", "#c8f4ff");
    impactSound("sweepCut", true);
  } else {
    const contact = impactSound("shot", true);
    if (chargedWolf()) discharge("hit", contact);
  }
  judgeHeat(i === swarm.core);
  if (i === swarm.core) {
    stats.batShot = true;
    interrupted = applyPressure(200);
    if (!life) {
      busy = true;
      stats.turns++;
      draw("破砕衝撃で撃破！");
      await finishingBlow();
      return end(true);
    }

    draw("強制ブレイク　◆　" + breakLabel());
  } else {
    swarm.ids = swarm.ids.filter((id) => id !== i);
    renderSwarm();
    draw("分身を撃破　◆　本体は群れの中");
  }
  if (practice) {
    if (!stats.batShot) return practiceMiss("分身に当たった。");
    advancePractice();
  }
}
function siphon(n) {
  const heal = Math.min(max[w] - life, Math.ceil(Math.min(hp, n) / 2));
  if (!heal) return;
  life += heal;
  thirst++;
  effect(enemy, "吸血 +" + heal, "#ff7489");
  tone(120, 430, 0.5, 0.17, "triangle");
  if (reducedMotion.matches) return;
  const a = hero.getBoundingClientRect(),
    b = enemy.getBoundingClientRect();
  for (let k = 0; k < 9; k++) {
    const dot = document.createElement("div");
    dot.className = "bloodDrop";
    document.body.append(dot);
    const frame = (rect, y) => ({
      left: rect.left + rect.width * 0.5 + "px",
      top: rect.top + rect.height * y + "px",
    });
    dot.animate([frame(a, 0.48), frame(a, 0.13 + k * 0.047), frame(b, 0.42)], {
      duration: 490,
      delay: k * 32,
      easing: "ease-in",
    }).onfinish = () => dot.remove();
  }
}
// Each image has its own head, core and arm targets in image percentages.
const downPoses = {
  wolf: { src: "@DOWN_WOLF", marks: [[22, 30], [35, 42], [45, 58]] },
  raven: { src: "@DOWN_RAVEN", marks: [[24, 36], [39, 42], [68, 51]] },
  vesper: { src: "@DOWN_VESPER", marks: [[18, 40], [34, 44], [44, 59]] },
  gald: { src: "@DOWN_GALD", marks: [[27, 59], [47, 60], [71, 54]] },
  morglan: { src: "@DOWN_MORGLAN", marks: [[18, 42], [36, 49], [58, 46]] },
  ascended: { src: "@DOWN_ASCENDED", marks: [[18, 43], [44, 53], [69, 56]] },
};
function downKey() {
  if (duel()) return wolfPlayer() ? "raven" : "wolf";
  if (w) return awakened ? "ascended" : "morglan";
  return encounter;
}
function aim() {
  if (practice && stepNow() !== "shot") return;
  if (busy || fired || mp < 1 || optionsOpen() || scope.open) return;
  const title = katana() ? "飛翔斬" : "精密射撃";
  $("#aimHeading").firstChild.nodeValue = title;
  scope.setAttribute("aria-label", title);
  scope.classList.toggle("iai", katana());
  $("#gun").src = katana() ? sprites[22].src : wolfPlayer() ? sprites[15].src : ravenGun;
  if (swarm) return batSight();
  scope.classList.remove("batMode");
  const canvas = $("#quarry"),
    down = stagger === 100 ? downPoses[downKey()] : null,
    source = down?.image ?? enemy.firstElementChild;
  canvas.width = source.naturalWidth || source.width;
  canvas.height = source.naturalHeight || source.height;
  const ctx = canvas.getContext("2d");
  if (!down && wolfPlayer() && duel()) ctx.setTransform(-1, 0, 0, 1, canvas.width, 0);
  ctx.drawImage(source, 0, 0);
  $("#sight").style.setProperty("--ratio", canvas.width / canvas.height);
  const coords = down ? down.marks : gald()
    ? [
        [31, 37],
        [50, 51],
        [85, 40],
      ]
    : vampire()
      ? [
          [34, 24],
          [40, 40],
          [19, 29],
        ]
      : wolfPlayer() && duel()
        ? [
            [59, 14],
            [62, 37],
            [39, 32],
          ]
        : targetMap[awakened ? 2 : w];
  marks.forEach((b, i) => {
    b.style.left = coords[i][0] + "%";
    b.style.top = coords[i][1] + "%";
    b.disabled = brokenPart(i) || (i === 1 && stagger === 100);
    b.textContent = brokenPart(i) ? "×" : i + 1;
    const part = all(".part")[i];
    part.dataset.status = brokenPart(i)
      ? "破壊済"
      : partHits[i] === 1
        ? "次で破壊"
        : "耐久 2/2";
    all(".part")[i].disabled = b.disabled;
  });
  $("#aimInfo").textContent =
    (awakened ? "覚醒 " : "") + foeName() + "　HP " + life + "　／　MP " + mp;
  $("#headEffect").textContent = shotDamage() + " ダメージ";
  $("#bodyEffect").textContent =
    stagger === 100 ? "ブレイク中" : "体勢 ＋" + pressureGain(35);
  $("#headName").textContent = "1　" + headPart();
  $("#partHint").textContent =
    "2発で破壊　◆　" +
    headPart() +
    "：大技封印 ／ 胴：体勢＋15 ／ 腕：威力低下";
  delete scope.dataset.target;
  scope.showModal();
  tone(340, 650, 0.16);
}
aimButton.onclick = aim;
$("#returnAim").onclick = () => {
  if (!busy) scope.close();
};
scope.oncancel = (e) => {
  if (busy) e.preventDefault();
};
for (const list of [marks, all(".part")])
  list.forEach((button, i) => {
    button.onclick = () => fire(i);
    button.onmouseenter = button.onfocus = () => (scope.dataset.target = i);
  });
async function fire(i) {
  if (!scope.open || busy || fired || mp < 1 || marks[i].disabled) return;
  fired = busy = true;
  mp--;
  scope.dataset.target = i;
  const gun = $("#gun"),
    box = gun.getBoundingClientRect(),
    dest = marks[i].getBoundingClientRect();
  const x = box.right - 6,
    y = box.top + box.height * 0.29;
  const dx = dest.left + dest.width / 2 - x,
    dy = dest.top + dest.height / 2 - y;
  const line = $("#bullet");
  line.style.cssText =
    "left:" +
    x +
    "px;top:" +
    y +
    "px;width:" +
    Math.hypot(dx, dy) +
    "px;transform:rotate(" +
    Math.atan2(dy, dx) +
    "rad)";
  line.animate(
    [
      { opacity: 1, clipPath: "inset(0 100% 0 0)" },
      { opacity: 1, clipPath: "inset(0)", offset: 0.28 },
      { opacity: 0 },
    ],
    270,
  );
  if (!reducedMotion.matches)
    gun.animate(
      [
        { transform: "none" },
        { transform: "translateX(-6%) rotate(-7deg)", offset: 0.18 },
        { transform: "none" },
      ],
      420,
    );
  if (katana()) {
    bladeTrail($("#sight"), "sweepCut", "#c8f4ff");
    impactSound("sweepCut", true);
  } else {
    const contact = impactSound("shot", true);
    if (chargedWolf()) discharge("hit", contact, false);
    tone(135, 20, 0.42, 0.35, "triangle");
    noise(6500, 110, 0.4, 0.47);
  }
  spark(
    $("#sight"),
    "#ffd899",
    parseFloat(marks[i].style.left),
    parseFloat(marks[i].style.top),
  );
  await wait(430);
  scope.close();
  let message;
  partHits[i]++;
  if (i === 0) {
    const amount = shotDamage();
    wound(amount);
    effect(enemy, "−" + amount, "#ffda8b");
    message = "頭部命中　" + amount + " ダメージ";
  } else if (i === 1) {
    interrupted = applyPressure(35);
    message = interrupted
      ? "ブレイク！ 敵の手番を阻止"
      : "胴に命中　ブレイク " + stagger + " / 100";

  } else {
    disarmed = true;
    message = "腕に命中　次撃の威力 −40%";
  }
  if (i === 0) recoverGuard();
  if (brokenPart(i)) {
    message = [
      headPart() + "破壊　大技封印",
      "胴破壊　体勢＋15",
      "腕破壊　威力−25%",
    ][i];
    announce("部位破壊");
    if (!interrupted) shatter();
    tone(285, 38, 0.6, 0.26, "triangle");
    spark(enemy, "#ffc061");
  }
  draw(message);
  if (!life) {
    stats.turns++;
    await finishingBlow();
    return end(true);
  }
  if (w && !awakened && life <= max[w] / 2) await awaken();
  busy = false;
  draw(message + "　◆　行動を選択");
}
function counterPower(base, guarding) {
  return guarding ? Math.round(base * 1.5) : base;
}
async function jumpCounter(guarding) {
  announce("跳躍反撃");
  tone(220, 850, 0.32);
  if (!reducedMotion.matches) {
    // Compose vertical travel with the separate sword animation.
    hero.animate(
      [
        { translate: "0 0", offset: 0, easing: "ease-in" },
        { translate: "0 2%", offset: 0.1, easing: "cubic-bezier(.2,.67,.4,1)" },
        {
          translate: "0 -23%",
          offset: 0.48,
          easing: "cubic-bezier(.58,0,.8,.5)",
        },
        { translate: "0 1%", offset: 0.87, easing: settle },
        { translate: "0 0" },
      ],
      860,
    );
  }
  await wait(260);
  await strike(counterPower(skillDamage(1), guarding), 32, false, true,
    katana() ? "dive" : undefined);
  draw("薙ぎ払いを飛び越えて反撃！");
}

function hitCount() {
  return unavoidable ? 1 : plannedHits() - Number(enemyGuarding());
}
function plannedHits() {
  if (elusive) return 1;
  if (gald()) return t % 4 === 3 ? 3 : 1;
  if (vampire())
    return swarm
      ? Math.min(3, Math.ceil(swarm.ids.length / 2))
      : t % 4 === 2
        ? 2
        : 1;
  if (danger()) return 1;
  if (comboActive()) return rhythm.length;
  return awakened
    ? [2, 3, night ? 3 : 1][t % 3]
    : t % 3 === 1
      ? 2
      : night && t % 3 === 2
        ? w
          ? 3
          : 2
        : 1;
}
// Each step shows its tempo, its rule, or both.
const chainSteps = (count) =>
  Array.from(
    { length: count },
    (_, j) =>
      (comboActive() ? rhythm[j] : "") + (mixActive() ? ruleMarks[mixed[j]] : ""),
  );
function draw(msg) {
  hits = hitCount();
  damage = (
    night
      ? [
          [21, 32, 52],
          [30, 42, 75],
        ]
      : [
          [13, 16, 42],
          [18, 21, 55],
        ]
  )[w][t % 3];
  if (awakened) {
    damage += night ? 16 : 10;
  }
  if (danger()) damage = (w ? 66 : 48) + (night ? 20 : 0) + (awakened ? 10 : 0);
  if (gald()) damage = [8, 12, 15, 15][t % 4] + (night ? 8 : 0);
  if (vampire())
    damage =
      (swarm ? hits * 10 : danger() ? 45 : [15, 19, 25, 18][t % 4]) +
      (night ? 14 : 0) +
      thirst * 3;
  if (unavoidable) {
    const [, base, extra] = unavoidable;
    damage = base + (night ? extra : 0) + (awakened ? night ? 16 : 10 : 0)
      + (vampire() ? thirst * 3 : 0);
  }
  damage += (gald() ? 1 : 3) * (enemyRank() - 1);
  if (sovereign) damage = Math.round(damage * 1.25);
  if (rare) damage = Math.round((damage * rare.power) / 100);
  if (brokenPart(2)) damage = Math.round(damage * 0.75);
  if (disarmed) damage = Math.round(damage * 0.6);
  // Remove the last hit and its damage instead of redistributing it.
  if (enemyGuarding()) damage -= Math.floor(damage / plannedHits());
  damage = Math.round((damage * (100 + heatRisk())) / 100);
  main.classList.toggle("enemyGuard", enemyGuarding() && life > 0);
  $("#guardNotice").hidden = !enemyGuarding() || !life;
  $("#guardNotice").textContent =
    "防御態勢　軽減35%・回避" + evasionRate() + "%";
  aimButton.disabled =
    (practice && stepNow() !== "shot") || busy ||
    fired ||
    mp === 0 ||
    (!swarm &&
      partHits.every((_, i) => brokenPart(i) || (i === 1 && stagger === 100)));
  aimButton.textContent = fired
    ? "射撃済み"
    : mp === 0
      ? "射撃　MP不足"
      : "◎ 精密射撃 F ・ MP 1";
  if (katana()) aimButton.textContent = aimButton.textContent.replace(/(精密)?射撃/, "飛翔斬");
  $("#wave").textContent =
    (night ? modeName() + "  0" : "BATTLE  0") +
    (roundIndex() + 1) +
    " / 0" +
    route.length;
  $("#turn").textContent =
    "TURN  " +
    String(t + 1).padStart(2, "0") +
    treasureMarks();
  $("#nameplate").textContent =
    (sovereign ? "♛ 覇王種 " : rare ? "✦ " + rare.name + " " : "") +
    (awakened ? "覚醒 " : "") +
    foeName();
  enemy.setAttribute("aria-label", foeName());
  all("meter").forEach((m, i) => {
    m.max = i ? max[w] : value(0);
    m.value = i ? life : hp;
    all("small")[i].textContent = "HP " + m.value + " / " + m.max;
  });
  $("#power").textContent = "MP  " + "◆".repeat(mp) + "◇".repeat(5 - mp);
  $("#intent").classList.toggle("danger", danger() || sweep());
  main.classList.toggle("peril", danger() && !interrupted);
  $("#wearing").textContent =
    equipped() +
    (partHits.includes(2)
      ? "　破壊 " +
        partHits
          .map((n, i) => (n === 2 ? [headPart(), "胴", "腕"][i] : ""))
          .join("")
      : "");
  $("#intent").textContent =
    "次撃　" +
    moveName() +
    "  " +
    damage +
    (hits > 1 ? "（" + hits + "連）" : "");
  if (sweep()) $("#intent").textContent += hits > 1 ? "　終撃↑" : "　↑跳躍";
  if (danger())
    $("#intent").textContent = moveName() + " " + damage + "　反転 R";
  main.classList.toggle("fierce", fierce() && !interrupted);
  main.classList.toggle("parryOnly", parryOnly() && !interrupted);
  if (fierce())
    $("#intent").textContent =
      (vampire() || gald() ? moveName() + " " : "") +
      (parryOnly() ? "回避不可　" : "パリィ不可　") +
      damage +
      (hits > 1 ? "（" + hits + "連）" : "") +
      (parryOnly() ? "　パリィ E" : "　回避 Q");
  if (enemyGuarding()) {
    if (!hits) $("#intent").textContent = "防御に専念　攻撃なし";
    else if (!fierce())
      $("#intent").textContent = "次撃　" + hits + "回　合計 " + damage;
  }
  if (elusive)
    $("#intent").textContent =
      "◇ " + moveName() + " " + damage + "　" + elusiveMoves[elusive][1];
  main.classList.toggle("elusive", !!elusive && !interrupted);
  main.classList.toggle("draining", draining());
  if (draining())
    $("#intent").textContent =
      "吸勢斬　" +
      damage +
      (hits > 1 ? "（" + hits + "連）" : "") +
      "　終撃で回復";
  main.classList.toggle("sure", !!unavoidable && !interrupted);
  if (unavoidable) $("#intent").textContent = "◆ 必中 " + moveName() + " " + damage + "　完全防御可能";
  if (interrupted) $("#intent").textContent = "行動阻止";
  const pattern = $("#rhythm");
  pattern.hidden = (!comboActive() && !mixActive()) || interrupted;
  if (!pattern.hidden)
    pattern.textContent =
      mixActive()
        ? "混成　" + chainSteps(hits).join("›")
        : (hits === 2 ? "変速二連　" : "変速三連　") + chainSteps(hits).join(" › ");
  $("#trait").hidden = !gald() && !vampire();
  $("#trait").textContent = gald()
    ? armorBroken
      ? "装甲崩壊　ダメージ×1.3"
      : "岩石装甲 −30%　崩し×1.5"
    : swarm
      ? "蝙蝠 " + swarm.ids.length + "匹　◆ " + (katana() ? "飛翔斬" : "精密射撃") + "で本体を狙え"
      : "吸血 50%　攻撃＋" + thirst * 3;
  updateCombatPanel();
  if (practice) {
    $("#rank").textContent = "修練";
    $("#wave").textContent = practice.name;
    $("#turn").textContent = (practice.index + 1) + " / " + practice.steps.length;
    $("#wearing").textContent = "固定能力・装備なし";
    if (!busy) {
      msg = practice.final ? "第" + (practice.index + 1) + "手 / 5　◆　" + advancedTrials[stepNow()][0] : practiceTips[stepNow()];
      if (["strike", "moon", "finish", "break", "hit"].includes(stepNow()))
        $("#intent").textContent = "攻撃の機会";
    }
  }
  $("#log").textContent = msg;
  buttons.forEach(
    (b, i) =>
      (b.disabled =
        busy || (practice && !practiceCommand(i)) ||
        (i === 5 && mp < 1) ||
        (i === 2 && mp < 3) ||
        (i === 3 && (!pots || hp === value(0))) ||
        (i === 4 && charge < 4)),
  );
}
// Keep the existing canvas layout, with alpha baked into the WebP.
async function sprite(src) {
  const img = new Image();
  img.src = src;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = img.width;
  canvas.height = img.height;
  canvas.getContext("2d").drawImage(img, 0, 0);
  return canvas;
}
let sprites;
// The two routes share duel and boss encounters, but award different recovery.
function start(stage) {
  silhouettes = new WeakMap();
  clearImpacts();
  encounter = stage === 0 ? "duel" : stage === 1 ? "boss" : stage;
  const round = Number(encounter === "boss");
  const openingRound = !!practice || roundIndex() === 0 || stage === 0;
  if (openingRound) runDamage = 0;
  if (openingRound && replay) startReplayRecord();
  setHeat(0);
  armorBroken = swarmSeen = false;
  thirst = 0;
  swarm = null;
  main.dataset.encounter = encounter;
  main.classList.remove("molten", "swarming");
  $("#scope").classList.remove("batMode");
  main.classList.toggle("boss", round === 1);
  main.classList.toggle("night", night);
  main.classList.toggle("abyss", abyss());
  revived = focused = false;
  absorbed = 0;
  displayRank();
  gearLabels();
  resetShot();
  sovereign = !gald() && !vampire() && currentRank() % 10 === 0;
  rare = !practice && !gald() && !vampire() && !sovereign && rollRare();
  main.classList.toggle("sovereign", sovereign);
  main.classList.toggle("rare", !!rare);
  main.dataset.variant = rare?.id ?? "";
  main.style.setProperty("--rareHue", rare?.color ?? "transparent");
  if (openingRound) wings = feathers = 0;
  rushed = false;
  stagger = gald() && enemyRank() === 1 ? 25 : 0;
  ravenStagger = 0;
  awakened = false;
  main.classList.remove("awakened", "broken");
  max[0] = (night ? 380 : 180) + 40 * (enemyRank() - 1);
  if (gald()) max[0] = (night ? 190 : 105) + 20 * (enemyRank() - 1);
  if (vampire()) max[0] = (night ? 470 : 255) + 52 * (enemyRank() - 1);
  max[1] = (night ? 635 : 345) + 70 * (enemyRank() - 1);
  previousSkill = null;
  partHits = [0, 0, 0];
  w = round;
  updateMusic();
  t = 0;
  unavoidable = null;
  forecast();
  busy = false;
  if (sovereign) max[w] = Math.ceil(max[w] * 1.4);
  if (rare) max[w] = Math.ceil((max[w] * rare.hp) / 100);
  life = max[w];
  if (openingRound) {
    hp = value(0);
    mp = 2;
    pots = 2;
    charge = 0;
  } else if (duel()) {
    hp = value(0);
    mp = Math.min(5, mp + 1);
  } else if (w && route === fullRoute) {
    hp = Math.min(value(0), hp + 50);
    pots++;
  } else hp = Math.min(value(0), hp + 35);
  stats = {
    strike: 0,
    dodge: 0,
    parry: 0,
    jump: 0,
    turns: 0,
    attempts: 0,
    successes: 0,
    taken: 0,
    breaks: 0,
    ravenBreaks: 0,
    quakeHit: false,
    usedTwin: false,
    stops: 0,
  };
  if (wolfPlayer()) {
    hero.replaceChildren(
      wolfIdle(),
      copyPose(1, "guard"),
      sprites[15],
      sprites[16],
      sprites[17],
      copyPose(16, "cleave"),
    );
  } else
    hero.replaceChildren(
      sprites[0],
      sprites[3],
      sprites[4],
      sprites[7],
      sprites[8],
      sprites[10],
      sprites[11],
      sprites[12],
      sprites[13],
      sprites[14],
    );
  // The cool crest and rising embers occupy separate layers, even during an attack.
  hero.prepend($("#auraTemplate").content.cloneNode(true));
  const dust = hero.querySelector(".soulDust");
  for (let j = 0; j < 16; j++) {
    const mote = document.createElement("span");
    mote.style.cssText =
      "left:" +
      ((j * 41) % 100) +
      "%;bottom:" +
      ((j * 13) % 45) +
      "%;--sway:" +
      (((j * 31) % 55) - 27) +
      "px;animation-delay:-" +
      j * 0.32 +
      "s;animation-duration:" +
      (1.4 + (j % 6) * 0.31) +
      "s";
    dust.append(mote);
  }
  const embers = hero.querySelector(".heatSparks");
  for (let j = 0; j < 22; j++) {
    const ember = document.createElement("span");
    ember.style.cssText =
      "left:" +
      (10 + ((j * 37) % 80)) +
      "%;bottom:" +
      ((j * 13) % 26) +
      "%;--offset:" +
      (((j * 11) % 23) - 11) +
      "px;animation-delay:-" +
      j * 0.173 +
      "s;animation-duration:" +
      (1 + (j % 5) * 0.14) +
      "s";
    embers.append(ember);
  }
  if (gald() || vampire()) enemy.replaceChildren(sprites[gald() ? 18 : 20]);
  else if (wolfPlayer() && duel())
    enemy.replaceChildren(copyPose(3, "wolf"), copyPose(4, "blow"));
  else enemy.replaceChildren(sprites[w + 1], sprites[w + 5]);
  const allies = partnerAvailable()
    ? [sprites[3], sprites[17], sprites[wolfPlayer() ? 8 : 15], sprites[wolfPlayer() ? 22 : 16],
       sprites[wolfPlayer() ? 21 : 15]] : [];
  warm([...foePoses(encounter), ...heroPoses(), ...allies]);
  if (sovereign) {
    announce("♛ 覇王種 降臨");
    tone(115, 32, 1.7, 0.35, "triangle");
    noise(190, 1800, 1.25, 0.26);
    spark(enemy, "#ff6cab");
    camera(
      [
        [0, 0, 0, 1, 0],
        [0.37, -10, 1, 1.35, -2],
        [1, 0, 0, 1, 0],
      ],
      1250,
    );
  } else if (rare) {
    announce("✦ " + rare.name + "の希少種");
    spark(enemy, rare.color);
    tone(380, 1320, 1.1, 0.17);
    if (rare.levels > 1) {
      tone(140 + rare.levels * 70, 65, 0.85, 0.2, "triangle");
      camera(
        [
          [0, 0, 0, 1, 0],
          [0.4, -7, 1, 1.23, -1.5],
          [1, 0, 0, 1, 0],
        ],
        950,
      );
    }
  }
  enemy.animate(
    [
      { opacity: 0.7, transform: "translateX(15%)" },
      { opacity: 1, transform: "none" },
    ],
    650,
  );
  if (treasure("heart")) setHeat(treasure("heart"));
  draw(
    gald()
      ? lowName() + "で装甲を砕こう　◆　ブレイク蓄積1.5倍"
      : vampire()
        ? "吸血に注意　◆　分裂したら" + (katana() ? "飛翔斬" : "精密射撃")
        : abyss()
          ? "冥月　◆　血月をも超える闇。秘宝を頼りに生き延びろ。"
        : night
          ? "血月　◆　強攻撃も連撃になる。最後まで気を抜くな。"
          : "コマンドを選択してください",
  );
}
const main = $("main"),
  response = $("#response"),
  ring = $("#ring");
// Keep the current song playing through results. Crossfade once the next song is decoded.
let audio,
  muted = false,
  input = null;
const quality = $("#quality").elements.namedItem("level");
const levels = ["low", "standard", "high"];
let automatic = 1;
try {
  const saved = localStorage.getItem("raven.quality");
  if (levels.includes(saved)) quality.value = saved;
} catch {}
function applyQuality() {
  main.dataset.quality = quality.value === "auto" ? levels[automatic] : quality.value;
}
function effectScale() {
  return { high: 1, standard: .75, low: .5 }[main.dataset.quality];
}
function sizeEffect(canvas, width, height) {
  const scale = effectScale();
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
}
$("#quality").onchange = () => {
  try { localStorage.setItem("raven.quality", quality.value); } catch {}
  automatic = 1;
  slow = fast = 0;
  applyQuality();
};
applyQuality();

// Sample active combat only. Apply pending changes between turns.
const profile = new URLSearchParams(location.search).has("perf");
if (profile && window.PerformanceObserver?.supportedEntryTypes?.includes("longtask")) {
  new PerformanceObserver(list => {
    for (const task of list.getEntries()) console.debug("RAVEN task (ms)", task.duration);
  }).observe({ type: "longtask" });
}
let slow = 0, fast = 0;
{
  let frames = 0, since, last, longest = 0, stalls = 0;
  function sampleFrame(now) {
    requestAnimationFrame(sampleFrame);
    // Results keep busy set, but their frame rate says nothing about combat.
    if (modal.open) {
      since = last = undefined;
      frames = longest = stalls = slow = fast = 0;
      return;
    }
    if (!busy && !input && quality.value === "auto" && main.dataset.quality !== levels[automatic])
      applyQuality();
    if ((!profile && (quality.value !== "auto" || !busy)) ||
        main.classList.contains("opening") || document.hidden || now - last > 1000) {
      since = last = undefined;
      frames = longest = stalls = 0;
      return;
    }
    if (since === undefined) {
      since = last = now;
      return;
    }
    const gap = now - last;
    last = now;
    longest = Math.max(longest, gap);
    if (gap > 50) stalls++;
    frames++;
    if (now - since < 1000) return;
    const fps = frames * 1000 / (now - since);
    if (profile) console.debug("RAVEN", { fps, frameMs: 1000 / fps, longest, stalls, quality: main.dataset.quality });
    if (quality.value === "auto" && busy && main.dataset.quality === levels[automatic]) {
      slow = fps < 45 ? slow + 1 : 0;
      fast = fps >= 57 ? fast + 1 : 0;
      if (slow >= 2 || fast >= 5) {
        automatic = Math.max(0, Math.min(2, automatic + (slow ? -1 : 1)));
        slow = fast = 0;
      }
    }
    since = now;
    frames = longest = stalls = 0;
  }
  requestAnimationFrame(sampleFrame);
}
const tracks = {};
let effects, mix;
function updateMusic() {
  if (!audio) return;
  const opening = main.classList.contains("opening");
  const requested = opening ? "title" : duel() ? "battle" : encounter;
  const active = tracks[requested]
    ? requested
    : Object.keys(tracks).find((key) => tracks[key].target > 0) ||
      Object.keys(tracks)[0];
  const now = audio.currentTime;
  const silent = muted || document.hidden;
  if (mix) mix.gain.setTargetAtTime(silent ? 0 : 1, now, 0.008);
  $("#listen").hidden = muted || audio.state === "running";
  for (const [name, track] of Object.entries(tracks)) {
    const gain = track.gain.gain;
    const volume = optionsOpen()
      ? 0.09
      : modal.open
        ? 0.16
        : opening
          ? 0.32
          : wings
            ? 0.35
            : 0.26;
    const target = !silent && name === active ? volume : 0;
    if (target && !track.started) {
      track.source.start();
      track.started = true;
    }
    if (track.target === target) continue;
    track.target = target;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(gain.value, now);
    gain.linearRampToValueAtTime(target, now + (silent ? 0.04 : 1.15));
  }
}
async function loadTrack(name, url) {
  const raw = await (await fetch(url)).arrayBuffer();
  const buffer = await audio.decodeAudioData(raw);
  // Blend the tail into the intro and loop back just beyond that overlap.
  const overlap = Math.floor(buffer.sampleRate * 0.8);
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const channel = buffer.getChannelData(c);
    for (let i = 0; i < overlap; i++) {
      const j = channel.length - overlap + i;
      const mix = i / overlap;
      channel[j] = channel[j] * (1 - mix) + channel[i] * mix;
    }
  }
  const source = audio.createBufferSource(),
    gain = audio.createGain();
  gain.gain.value = 0;
  source.buffer = buffer;
  source.loop = true;
  source.loopStart = overlap / buffer.sampleRate;
  source.connect(gain).connect(audio.destination);
  tracks[name] = { source, gain, started: false };
  updateMusic();
}
const impacts = {};
async function loadImpact(name, url) {
  const bytes = await (await fetch(url)).arrayBuffer();
  impacts[name] = await audio.decodeAudioData(bytes);
}
function enableMusic() {
  if (!window.AudioContext || muted) return;
  if (!audio) {
    audio = new AudioContext();
    audio.onstatechange = updateMusic;
    loadImpact("thunder", "@SFX_THUNDER").catch(console.error);
    loadImpact("tide", "@SFX_TIDE").catch(console.error);
    loadImpact("steel", "@SFX_STEEL").catch(console.error);
    loadImpact("punch", "@SFX_PUNCH").catch(console.error);
    loadImpact("kick", "@SFX_KICK").catch(console.error);
    loadTrack("title", "@THEME").catch(console.error);
    loadTrack("battle", "@SCORE").catch(console.error);
    loadTrack("gald", "@GALD_TRACK").catch(console.error);
    loadTrack("vesper", "@VESPER_TRACK").catch(console.error);
    loadTrack("boss", "@BOSS_TRACK").catch(console.error);
  }
  if (audio.state === "suspended") audio.resume().catch(() => {});
  updateMusic();
}
document.addEventListener("pointerdown", enableMusic);
document.addEventListener("keydown", enableMusic);
document.addEventListener("visibilitychange", updateMusic);
$("#listen").onclick = enableMusic;
enableMusic();
// Keep overlapping transients under control without compressing the music.
function effectBus() {
  if (!effects) {
    effects = audio.createDynamicsCompressor();
    effects.threshold.value = -11;
    effects.knee.value = 5;
    effects.ratio.value = 9;
    effects.attack.value = 0.002;
    effects.release.value = 0.13;
    mix = audio.createGain();
    effects.connect(mix).connect(audio.destination);
  }
  return effects;
}
const thunderVoices = new Set();
function playThunder(kind) {
  const voice = audio.createBufferSource(), gain = audio.createGain();
  const now = audio.currentTime;
  voice.buffer = impacts.thunder;
  gain.gain.setValueAtTime(kind === "short" ? .5 : 1.12, now);
  voice.connect(gain).connect(effectBus());
  if (kind === "short") {
    gain.gain.exponentialRampToValueAtTime(.001, now + .23);
  }
  thunderVoices.add(voice);
  voice.onended = () => thunderVoices.delete(voice);
  voice.start(now);
  if (kind === "short") voice.stop(now + .24);
}

// Keep the original discharge for support attacks and as a decoding fallback.
function discharge(kind, impactDuration, showShock = true) {
  if (showShock && !reducedMotion.matches) {
    if (chargedWolf()) lightningContact(kind === "final");
    else shockEnemy(kind === "heavy" || kind === "final");
  }
  if (chargedWolf() && audio && !muted && impacts.thunder) return playThunder(kind);
  if (!audio || muted) return;
  const midpoint = impactDuration / 2;
  const duration = Math.min(midpoint, { short: .09, hit: .18, heavy: .23, final: .32 }[kind]);
  const rate = audio.sampleRate;
  const buffer = audio.createBuffer(1, Math.ceil(rate * duration), rate);
  const samples = buffer.getChannelData(0);
  const tau = 2 * Math.PI;
  // A short, lower pop under the bright crack gives each spark a distinct attack.
  for (let t = .032; t < duration - .024; t += .095) {
    for (const delay of [0, .018 + Math.random() * .014]) {
      const start = Math.floor((t + delay) * rate);
      const level = (delay ? 1.05 : 1.54) * (1 - t / duration * .5);
      let fizz = 0;
      for (let i = start; i < Math.min(samples.length, start + rate * .022); i++) {
        const age = (i - start) / rate;
        fizz += .46 * (Math.random() * 2 - 1 - fizz);
        const snap = Math.sin(tau * age * (2760 - 58000 * age));
        const pop = Math.sin(tau * 720 * age) * Math.exp(-310 * age);
        const envelope = (1 - Math.exp(-18000 * age)) * Math.exp(-420 * age);
        samples[i] += level * (fizz + .58 * snap + .72 * pop) * envelope;
      }
    }
  }
  // A faint band of noise links the sparks without a sustained pitched note.
  let low = 0, high = 0;
  const slow = 1 - Math.exp(-tau * 280 / rate);
  const fast = 1 - Math.exp(-tau * 2100 / rate);
  for (let i = 0; i < samples.length; i++) {
    const noise = Math.random() * 2 - 1;
    low += slow * (noise - low);
    high += fast * (noise - high);
    samples[i] += (high - low) * .32 * (1 - i / samples.length) ** 2;
  }
  const source = audio.createBufferSource(), gain = audio.createGain();
  source.buffer = buffer;
  gain.gain.value = { short: .045, hit: .085, heavy: .10, final: .12 }[kind];
  source.connect(gain).connect(effectBus());
  source.start(audio.currentTime + midpoint);
}
// Short contacts in a flurry leave space for the last blade to ring.
function impactSound(kind, heavy = false, short = false, volume = 1) {
  if (muted || !audio) return;
  let duration = short ? .2 : heavy ? .52 : .35;
  const blunt = kind === "punch" || kind === "kick";
  const steel = !blunt && kind !== "shot" && kind !== "finish";
  // Reserve sustained steel resonance for clashes and armor breaks.
  const slash = steel && kind !== "parry" && kind !== "break";
  const buffer = impacts[blunt ? kind : slash ? "punch" : "steel"];
  if (slash) {
    noise(
      4700,
      340,
      short ? 0.115 : 0.235,
      (short ? 0.46 : 0.78) * volume,
      true,
    );
    noise(1250, 155, 0.19, (short ? 0.28 : 0.49) * volume, true);
  }
  if (buffer && (blunt || steel)) {
    const source = audio.createBufferSource(),
      gain = audio.createGain();
    const now = audio.currentTime;
    source.buffer = buffer;
    const rate =
      kind === "parry"
        ? 1.12
        : short
          ? 1.18
          : heavy
            ? 0.86
            : kind === "kick"
              ? 0.91
              : 0.98;
    const weight =
      kind === "cleave"
        ? 0.74
        : kind === "sweepCut"
          ? 0.85
          : kind === "thrust"
            ? 1.08
            : 1;
    source.playbackRate.value = weight * rate * (0.965 + Math.random() * 0.07);
    if (!short) duration = buffer.duration / source.playbackRate.value;
    gain.gain.setValueAtTime((short ? 0.44 : heavy ? 1.2 : 1) * volume, now);
    source.connect(gain).connect(effectBus());
    source.start(now);
    if (short) {
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      source.stop(now + 0.2);
    }
  }
  if (!short) {
    if (!steel || heavy || slash)
      tone(
        blunt ? 91 : 110,
        42,
        kind === "kick" || heavy ? 0.52 : 0.28,
        (blunt ? 0.24 : 0.18) * volume,
      );
    if (!buffer || kind === "shot" || kind === "finish")
      noise(1400, 90, 0.35, 0.73, true);
  }
  return duration;
}
function shatter() {
  impactSound("break", true);
  for (let i = 0; i < 5; i++)
    gameTimer(() => {
      noise(7900, 1600, 0.13, 0.34, true);
      tone(3100 - i * 380, 630, 0.24, 0.056);
    }, 37 * i);
}
function noise(from, to, duration, level, transient = false) {
  if (!audio || muted) return;
  const buffer = audio.createBuffer(
    1,
    Math.ceil(audio.sampleRate * duration),
    audio.sampleRate,
  );
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++)
    samples[i] =
      (Math.random() * 2 - 1) *
      (transient
        ? Math.exp((-6 * i) / samples.length)
        : Math.sin((Math.PI * i) / samples.length) ** 2);
  const source = audio.createBufferSource(),
    filter = audio.createBiquadFilter(),
    gain = audio.createGain();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(from, audio.currentTime);
  filter.frequency.exponentialRampToValueAtTime(
    to,
    audio.currentTime + duration,
  );
  gain.gain.value = level;
  source.buffer = buffer;
  source.connect(filter).connect(gain).connect(effectBus());
  source.start();
}
function tone(start, end, duration, volume = 0.08, type = "sine") {
  if (muted || !window.AudioContext) return;
  audio ??= new AudioContext();
  if (audio.state === "suspended") audio.resume();
  const oscillator = audio.createOscillator(),
    gain = audio.createGain(),
    now = audio.currentTime;
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(start, now);
  oscillator.frequency.exponentialRampToValueAtTime(end, now + duration);
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  oscillator.connect(gain).connect(effectBus());
  oscillator.start();
  oscillator.stop(now + duration);
}
$("#sound").onclick = () => {
  muted = !muted;
  enableMusic();
  updateMusic();
  $("#sound").setAttribute("aria-pressed", String(!muted));
  $("#sound").textContent = muted ? "音 OFF" : "音 ON";
  tone(750, 460, 0.14);
};
function announce(text) {
  const node = $("#result");
  node.textContent = text;
  node.animate(
    [
      { opacity: 0, transform: "scale(1.4)" },
      { opacity: 1, offset: 0.14 },
      { opacity: 1, offset: 0.7 },
      { opacity: 0, transform: "scale(.95)" },
    ],
    1000,
  );
}
function effect(target, value, color) {
  const n = document.createElement("b");
  target.append(n);
  n.textContent = value;
  n.style =
    "position:absolute;top:28%;left:42%;font-size:clamp(36px,5vw,74px);text-shadow:0 2px 6px black;color:" +
    color;
  n.animate(
    [
      { transform: "translateY(0)" },
      { transform: "translateY(-70px)", opacity: 0 },
    ],
    950,
  ).onfinish = () => n.remove();
}
// Keep the same number of random draws across quality settings.
function showParticle(index) {
  return index % ({ high: 1, standard: 2, low: 4 }[main.dataset.quality]) === 0;
}
function spark(target, color, x = 50, y = 45) {
  for (let j = 0; j < 22; j++) {
    const angle = Math.random() * 360;
    const distances = [Math.random(), Math.random()];
    const duration = 300 + Math.random() * 350;
    if (!showParticle(j)) continue;
    const dot = document.createElement("div");
    dot.style =
      "position:absolute;top:" +
      y +
      "%;left:" +
      x +
      "%;width:28px;height:2px;background:white;box-shadow:0 0 7px 2px " +
      color;
    target.append(dot);
    dot.animate(
      [0, 1].map((k) => ({
        transform:
          "rotate(" +
          angle +
          "deg) translateX(" +
          k * (40 + distances[k] * 165) +
          "px) scaleX(" +
          (1 - k) +
          ")",
        opacity: 1 - k,
      })),
      duration,
    ).onfinish = () => dot.remove();
  }
}
// Separate shuffle bags keep each fighter's attacks varied without changing combat odds.
function motionPicker() {
  let bag = [],
    last;
  return () => {
    if (!bag.length) {
      bag = ["thrust", "rise", "dive", "sweepCut", "cleave", "feint"];
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      const end = bag.length - 1;
      if (bag[end] === last) [bag[0], bag[end]] = [bag[end], bag[0]];
    }
    return (last = bag.pop());
  };
}
// Each five-strike phrase contains one accent, separated by at least two ordinary moves.
function ravenPicker() {
  let queue = [];
  return () => {
    if (!queue.length) {
      const accents = Math.random() < 0.5 ? ["rise", "dive"] : ["dive", "rise"];
      const regular = [
        "punch",
        "kick",
        "punch",
        "kick",
        "thrust",
        "thrust",
        "sweepCut",
        "cleave",
      ];
      while (regular.length) {
        queue.push(
          regular.splice(Math.floor(Math.random() * regular.length), 1)[0],
        );
      }
      accents.forEach((kind, i) =>
        queue.splice(5 * i + 1 + Math.floor(Math.random() * 3), 0, kind),
      );
    }
    return queue.shift();
  };
}
function blackFeatherMotion() {
  const roll = Math.random();
  return roll < 0.1
    ? "rise"
    : roll < 0.2
      ? "dive"
      : roll < 0.6
        ? "sweepCut"
        : "cleave";
}
const ravenMotion = ravenPicker(),
  playerMotion = () =>
    practice ? "thrust" : wolfPlayer()
      ? Math.random() < 0.65
        ? "thrust"
        : "sweepCut"
      : katana() ? "sweepCut" : ravenMotion(),
  foeMotion = motionPicker();
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const swings = {
  feint: { delay: 195, angle: -22 },
  sweepCut: {
    delay: 302,
    angle: 6,
    paths: [
      [-6, 1, -6],
      [22, 0, 1],
      [26, 1, 4],
    ],
  },
  cleave: {
    delay: 348,
    angle: 43,
    paths: [
      [-4, -3, -9],
      [19, 1, 3],
      [23, 3, 7],
    ],
  },
  punch: {
    delay: 208,
    angle: 0,
    paths: [
      [-4, 1, -3],
      [21, 0, 1],
      [22, 0, 2],
    ],
  },
  kick: {
    delay: 282,
    angle: 0,
    paths: [
      [-3, 2, -4],
      [19, -3, -2],
      [21, -2, -3],
    ],
  },
  thrust: {
    delay: 245,
    angle: -10,
    paths: [
      [-5, 1, -2],
      [12, 0, 1],
      [15, 0, 1],
    ],
  },
  rise: {
    delay: 285,
    angle: -57,
    paths: [
      [1, 6, -6],
      [19, -2, 2],
      [21, -3, 3],
    ],
  },
  dive: {
    delay: 380,
    angle: 39,
    paths: [
      [1, -18, -8],
      [15, -8, 2],
      [18, -5, 4],
    ],
  },
};
const settle = "cubic-bezier(.2,.72,.3,1)";
const ease = "cubic-bezier(.42,0,.28,1)";
// Blend the held guard into the action only while the body is accelerating.
function poseBlend(kind, duration, enter, hold) {
  const pose = hero.querySelector("." + kind);
  const fades = [
    { opacity: 0, offset: 0 },
    { opacity: 0, offset: enter * 0.35 },
    { opacity: 1, offset: enter },
    { opacity: 1, offset: hold },
    { opacity: 0, offset: Math.min(1, hold + 0.23) },
    { opacity: 0, offset: 1 },
  ];
  // Match the shoulder or horn anchor as the guard fades into each sprite.
  if (wings) {
    const offsets = wolfPlayer()
      ? { cleave: [5, 4], sweepCut: [5, 5], thrust: [-9, 22], dodge: [-8, 16] }
      : {
          cleave: [6, -5], sweepCut: [2, -9], thrust: [0, 12],
          rise: [4, 15], dive: [5, 2], kick: [-9, 2],
          punch: [8, 1], dodge: [-6, 8],
        };
    const [x, y] = offsets[kind] ?? [0, 0];
    hero.querySelector(".crest").animate(
      fades.map(({ opacity, offset }) => ({
        translate: opacity ? x + "% " + y + "%" : "0% 0%",
        offset,
      })),
      duration,
    );
  }
  if (wolfPlayer() && wings) {
    hero.querySelector(".bolt." + kind)?.animate(fades, duration);
    hero.querySelector(".bolt.guard")?.animate(
      fades.map(f => ({ ...f, opacity: 1 - f.opacity })), duration);
  }
  if (katana() && ["cleave", "dive", "rise"].includes(kind))
    pose.animate([
      { rotate: kind === "rise" ? "18deg" : "-12deg", offset: enter * .35 },
      { rotate: kind === "rise" ? "-8deg" : "13deg", offset: enter },
      { rotate: "0deg", offset: 1 },
    ], duration);
  const animation = pose.animate(fades, duration);
  hero.querySelector(".guard").animate(
    fades.map((f) => ({ ...f, opacity: 1 - f.opacity })),
    duration,
  );
  return animation;
}
// Measure the footwork relative to the hero frame. Keep contact at the sound cue.
function wolfPath(kind, special) {
  if (kind === "sweepCut")
    return [
      [-9, 3, 9],
      [12, 12, -13],
      [25, 8, -6],
    ];
  if (kind === "cleave")
    return [
      [-4, -3, -12],
      [16, -8, 11],
      [21, -3, 17],
    ];
  if (main.classList.contains("eclipse") && special)
    return [
      [-24, 4, -9],
      [29, -4, 0],
      [42, -6, -3],
    ];
  return special
    ? [
        [-13, 4, -5],
        [22, -5, -4],
        [29, -3, -4],
      ]
    : [
        [-8, 2, -4],
        [14, -1, 1],
        [16, -1, 2],
      ];
}
// A small flat copy of a pose for afterimages. Filtering full-size images for
// each one halves the frame rate on phones.
let silhouettes = new WeakMap();
function silhouette(pose) {
  let shape = silhouettes.get(pose);
  if (!shape) {
    shape = document.createElement("canvas");
    shape.width = pose.naturalWidth / 3;
    shape.height = pose.naturalHeight / 3;
    const ink = shape.getContext("2d");
    ink.drawImage(pose, 0, 0, shape.width, shape.height);
    ink.globalCompositeOperation = "source-in";
    ink.fillStyle = "#8be2ff";
    ink.fillRect(0, 0, shape.width, shape.height);
    silhouettes.set(pose, shape);
  }
  const copy = document.createElement("canvas");
  copy.width = shape.width;
  copy.height = shape.height;
  copy.getContext("2d").drawImage(shape, 0, 0);
  copy.className = "echo";
  return copy;
}
// Keep the spray deterministic without consuming combat rolls.
function paintTide(c, t, quick) {
  let seed = 231;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const unit = x => Math.max(0, Math.min(1, x));
  const scale = unit((t + 62) / 260);
  const fade = unit((658 - t) / 310) * scale;
  const sheet = fade * unit((338 - t) / 122);
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, c.canvas.width, c.canvas.height);
  c.scale(c.canvas.width / 860, c.canvas.height / 720);
  c.translate(Math.max(0, t - 218) * .42, 350);
  c.scale(scale, 1);
  const curl = 160 * unit((t - 28) / 170);
  const crest = a => -18 * a - curl * a ** 3 + 12 * Math.sin(a * 6);
  if (sheet) {
    const g = c.createLinearGradient(0, 70, 0, -160);
    g.addColorStop(0, "#02092285");
    g.addColorStop(.78, "#102a68");
    g.addColorStop(1, "#2555ac");
    c.globalAlpha = sheet * .48;
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(0, 0);
    for (let j = 1; j <= 100; j++)
      c.lineTo(j * 4.55, crest(j / 100) - rand() * j * .12);
    c.bezierCurveTo(565, -228, 596, -140, 571, -94);
    c.bezierCurveTo(519, -154, 488, -100, 449, 4);
    c.quadraticCurveTo(360, 108, 0, 0);
    c.fill();
    for (let j = 0; j < 58; j++) {
      const f = rand(), end = 435 + rand() * 121;
      c.globalAlpha = sheet * .45 * (.12 + rand() * .48);
      c.strokeStyle = j % 5 ? "#020922" : "#357aff";
      c.lineWidth = rand() * 3 + .4;
      c.beginPath();
      c.moveTo(rand() * 141, rand() * 14 - 6);
      c.bezierCurveTo(276, 10 + f * 132, 390, -195 * f, end, -160 * f + rand() * 36 - 25);
      c.stroke();
    }
  }
  seed = 117;
  const spread = unit((t - 28) / 220);
  const fall = Math.max(0, t - 248) ** 2 * .002;
  const count = quick ? 280 : innerWidth < 600 ? 600 : 950;
  for (let j = 0; j < count; j++) {
    const a = Math.sqrt(rand()), dx = rand() * 190 - 38;
    const dy = rand() ** 3 * 141, r = .5 + rand() ** 3 * 3.5;
    const x = a * 455 + dx * spread;
    const y = crest(a) - dy * spread + fall + rand() * 26 - 16;
    const foam = j % 6 === 0 || (a > .52 && j % 2 === 1);
    c.globalAlpha = fade * rand() * (foam ? .89 : .64);
    c.fillStyle = foam ? "#f6faff" : "#496ca5";
    c.beginPath();
    c.ellipse(x, y, r * 1.6, r * .64, -.65, 0, Math.PI * 2);
    c.fill();
  }
}

let tideVoice;
function bladeTide(kind, contact, quick = false) {
  const high = ["cleave", "rise", "dive"].includes(kind);
  if (!high && !["sweepCut", "thrust"].includes(kind)) return;
  if (audio && !muted && impacts.tide && !(quick && tideVoice)) {
    const source = audio.createBufferSource(), gain = audio.createGain();
    source.buffer = impacts.tide;
    gain.gain.value = quick ? .55 : 1;
    source.connect(gain).connect(effectBus());
    source.start(audio.currentTime + (contact + (quick ? 40 : 78)) / 1000);
    tideVoice = source;
    source.onended = () => { if (tideVoice === source) tideVoice = null; };
  }
  if (reducedMotion.matches) return;
  const pose = hero.querySelector("img." + kind);
  const canvas = document.createElement("canvas");
  canvas.className = "combatFx bladeTide";
  sizeEffect(canvas, 860, 720);
  canvas.setAttribute("aria-hidden", "true");
  hero.querySelector(".bladeTide")?.remove();
  hero.append(canvas);
  const c = canvas.getContext("2d");
  const start = gameNow() + contact;
  let placed = false;
  function frame() {
    const now = gameNow();
    if (!canvas.isConnected) return;
    const t = (now - start) * (quick ? 3 : 1);
    if (t >= 658 || reducedMotion.matches) return canvas.remove();
    if (t > -62) {
      // The pose uses object-fit: contain and is aligned at bottom center.
      if (!placed) {
        const w = pose.offsetWidth, h = pose.offsetHeight;
        const ratio = Math.min(w / pose.naturalWidth, h / pose.naturalHeight);
        if (!ratio || !Number.isFinite(ratio)) return canvas.remove();
        const x = pose.offsetLeft + w / 2 + ((high ? 310 : 470) - pose.naturalWidth / 2) * ratio;
        const y = pose.offsetTop + h + ((high ? 96 : 218) - pose.naturalHeight) * ratio;
        const size = ratio / 1.1;
        canvas.style.left = x + "px";
        canvas.style.top = y - 350 * size + "px";
        canvas.style.width = 860 * size + "px";
        canvas.style.height = 720 * size + "px";
        canvas.style.transformOrigin = "0 " + 350 * size + "px";
        canvas.style.rotate = high ? (kind === "rise" ? "-23deg" : "-6deg") : "0deg";
        placed = true;
      }
      paintTide(c, t, quick);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// Short cuts fit between taps without delaying or releasing the next pose.
let quickBlend;
function quickDraw(kind) {
  bladeTide(kind, 44, true);
  if (reducedMotion.matches) return;
  quickBlend?.cancel();
  hero.dataset.motion = kind;
  hero.classList.add("striking");
  quickBlend = poseBlend(kind, 230, .19, .63);
  quickBlend.onfinish = () => hero.classList.remove("striking");
}
function attackPose(kind, special) {
  quickBlend?.cancel();
  const move = swings[kind];
  if (katana()) bladeTide(kind, move.delay);
  const duration = move.delay + (special ? 675 : 455);
  const impact = move.delay / duration;
  hero.dataset.motion = kind;
  hero.classList.add("striking");
  const release = () => {
    if (!main.classList.contains("finishing"))
      hero.classList.remove("striking");
  };
  if (reducedMotion.matches) {
    gameTimer(release, duration);
    return;
  }
  const hold = impact + (special ? 310 : 95) / duration;
  const pose = hero.querySelector("." + kind);
  const echoes = Math.ceil((wings ? 6 : 3) * effectScale() ** 2);
  for (let i = 1; i <= echoes; i++)
    gameTimer(
      () => {
        if (!hero.classList.contains("striking")) return;
        const ghost = silhouette(pose);
        const box = hero.cloneNode(false);
        box.removeAttribute("id");
        box.className = "echoBox";
        box.setAttribute("aria-hidden", "true");
        const style = getComputedStyle(hero);
        for (const prop of [
          "left",
          "bottom",
          "width",
          "height",
          "transform",
          "scale",
          "translate",
          "transformOrigin",
        ])
          box.style[prop] = style[prop];
        const ps = getComputedStyle(pose);
        for (const prop of [
          "left",
          "top",
          "width",
          "height",
          "transform",
          "scale",
          "translate",
          "transformOrigin",
        ])
          ghost.style[prop] = ps[prop];
        box.append(ghost);
        hero.before(box);
        box.animate(
          [{ opacity: wings ? 0.52 : 0.32 }, { opacity: 0 }],
          wings ? 345 : 230,
        ).onfinish = () => box.remove();
      },
      move.delay * (0.48 + (0.48 * i) / echoes),
    );
  const blend = poseBlend(kind, duration, impact * 0.93, hold + 0.06);
  blend.onfinish = release;
  const [load, contact, follow] = wolfPlayer()
    ? wolfPath(kind, special)
    : move.paths;
  const frame = ([x, y, r], offset, easing) => ({
    transform: "translate(" + x + "%," + y + "%) rotate(" + r + "deg)",
    offset,
    easing,
  });
  hero.animate(
    [
      frame([0, 0, 0], 0, ease),
      frame(
        load,
        impact * 0.45,
        kind === "dive"
          ? "cubic-bezier(.36,0,.7,.65)"
          : "cubic-bezier(.46,0,.68,.42)",
      ),
      frame(contact, impact, settle),
      frame(follow, hold, ease),
      frame([0, 0, 0], 1, ease),
    ],
    duration,
  );
}
function evade() {
  if (reducedMotion.matches) return;
  const duration = 685;
  hero.classList.add("evading");
  poseBlend("dodge", duration, 0.24, 0.57).onfinish = () =>
    hero.classList.remove("evading");
  hero.animate(
    [
      { transform: "none", easing: "ease-in", offset: 0 },
      {
        transform: "translate(1%,2%) rotate(1deg)",
        easing: settle,
        offset: 0.09,
      },
      {
        transform: "translate(-9%,-2%) rotate(-3deg)",
        easing: ease,
        offset: 0.36,
      },
      {
        transform: "translate(-10%,1%) rotate(-2deg)",
        easing: ease,
        offset: 0.52,
      },
      { transform: "translate(0,1%)", easing: settle, offset: 0.9 },
      { transform: "none" },
    ],
    duration,
  );
}
function enemyWindup(kind, duration, beat) {
  enemy.dataset.motion = kind;
  const poses = {
    sweepCut: [
      "translate(12%,7%) rotate(14deg)",
      "translate(-20%,3%) rotate(-9deg)",
    ],
    cleave: [
      "translate(6%,-17%) rotate(15deg)",
      "translate(-11%,9%) rotate(-15deg)",
    ],
    feint: [
      "translate(14%,2%) rotate(7deg)",
      "translate(-22%,-2%) rotate(-5deg)",
    ],
    thrust: ["translateX(12%) rotate(6deg)", "translateX(-15%)"],
    rise: [
      "translate(5%,10%) rotate(10deg)",
      "translate(-10%,-6%) rotate(-8deg)",
    ],
    dive: [
      "translate(4%,-14%) rotate(9deg)",
      "translate(-14%,5%) rotate(-10deg)",
    ],
  };
  const [prep, impact] = poses[kind];
  const shift = {
    sweepCut: w
      ? "translate(-3%,9%) rotate(-6deg)"
      : "translate(7%,-6%) rotate(-5deg)",
    cleave: w
      ? "translate(3%,8%) scaleY(.93)"
      : "translate(9%,6%) rotate(4deg)",
    feint: w
      ? "translate(-9%,3%) rotate(-7deg)"
      : "translate(-14%,-2%) rotate(-4deg)",
  }[kind];
  return enemy.animate(
    reducedMotion.matches
      ? [{ opacity: 1 }, { opacity: 1 }]
      : [
          { transform: "none", easing: ease },
          ...(shift ? [{ transform: shift, offset: 0.42, easing: ease }] : []),
          ...(beat === "溜"
            ? [
                { transform: prep, offset: 0.54 },
                { transform: prep, offset: 0.83, easing: "ease-in" },
              ]
            : [
                {
                  transform: prep,
                  offset: beat === "速" ? 0.58 : 0.76,
                  easing: "ease-in",
                },
              ]),
          { transform: impact },
        ],
    { duration, fill: "both" },
  );
}
function impactCamera(kind, isHero, special) {
  if (reducedMotion.matches) return;
  const roll =
    {
      feint: 1.1,
      sweepCut: -1.6,
      cleave: 2.4,
      thrust: 0,
      rise: -2,
      dive: 2,
      punch: 1,
      kick: -1.5,
    }[kind] * (isHero ? 1 : -1);
  const focus = isHero ? "70% 50%" : "32% 45%";
  field.animate(
    [
      { transform: "none", transformOrigin: focus },
      {
        transform:
          "scale(" + (special ? 1.16 : 1.09) + ") rotate(" + roll + "deg)",
        transformOrigin: focus,
        offset: 0.15,
      },
      { transform: "scale(1.06)", transformOrigin: focus, offset: 0.42 },
      { transform: "none", transformOrigin: focus },
    ],
    { duration: special ? 580 : 400, easing: "ease-out" },
  );
}
function bladeTrail(target, kind, color) {
  const arc = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  arc.setAttribute("viewBox", "0 0 400 300");
  arc.classList.add("trail");
  const curves = {
    feint: "M395 18 Q195 158 8 194 Q204 181 395 18",
    sweepCut: "M0 125 C90 184 290 196 400 100 C335 208 93 221 0 125",
    cleave: "M20 0 Q130 182 395 296 Q126 219 20 0",
    thrust: "M5 180 Q170 130 398 110 Q190 155 5 180",
    rise: "M35 295 Q310 196 315 2 Q351 204 35 295",
    dive: "M25 4 Q116 208 390 274 Q108 238 25 4",
  };
  const path = document.createElementNS(arc.namespaceURI, "path");
  path.setAttribute("d", curves[kind]);
  arc.append(path);
  arc.style.color = color;
  target.append(arc);
  if (!reducedMotion.matches && (kind === "sweepCut" || kind === "cleave")) {
    const end = kind === "cleave" ? "inset(0 0 100% 0)" : "inset(0 100% 0 0)";
    path.animate([{ clipPath: end }, { clipPath: "inset(0 0 0 0)" }], 115);
  }
  arc.animate(
    [
      { opacity: 0, scale: ".55" },
      { opacity: 1, scale: "1", offset: 0.23 },
      { opacity: 0, scale: "1.14" },
    ],
    300,
  ).onfinish = () => arc.remove();
}
function clearImpacts() {
  for (const voice of thunderVoices) voice.stop();
  thunderVoices.clear();
  tideVoice?.stop();
  tideVoice = null;
  document.querySelectorAll(".combatFx, .crackFloor").forEach(node => node.remove());
}

function combatFx(parent, name, duration) {
  const node = document.createElement("div");
  node.className = "combatFx " + name;
  node.setAttribute("aria-hidden", "true");
  parent.append(node);
  const anim = node.animate([{ opacity: 1, offset: 0.55 }, { opacity: 0 }], duration);
  anim.onfinish = anim.oncancel = () => node.remove();
  return node;
}

function impactFrame(critical, special, lethal) {
  const kind = main.classList.contains("eclipse") ? "lunar"
    : main.classList.contains("riposte") ? "returnCut"
    : critical ? "crimson" : "";
  if (kind) combatFx($("#world"), "inkFrame " + kind, kind === "crimson" ? 33 : 50);
  else if (special) combatFx(enemy, "focusLines", 50);
  return kind === "lunar" ? 150 : kind === "returnCut" ? 120
    : critical ? 110 : special || lethal ? 80 : 38;
}

function parryFlash(chain, perfect) {
  const color = perfect ? "#b4aaff" : chain === 1 ? "#ffe597"
    : chain === 2 ? "#83edff" : "#cf93ff";
  spark(hero, color, 69, 39);
  if (chain < 2) return;
  if (perfect && audio && !muted) {
    // Leave the metallic attack audible, then duck the music before the counter.
    for (const track of Object.values(tracks)) {
      if (!track.target) continue;
      const gain = track.gain.gain, now = audio.currentTime;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(gain.value, now);
      gain.linearRampToValueAtTime(0, now + 0.12);
      gain.setValueAtTime(0, now + 0.265);
      gain.linearRampToValueAtTime(track.target, now + 0.48);
    }
  } else if (!perfect) tone(680, 900 + chain * 170, 0.21, 0.09, "triangle");
  if (reducedMotion.matches) return;
  if (perfect) {
    combatFx($("#world"), "counterShade", 265);
    combatFx(hero, "focusLines", 265);
  }
  const wave = combatFx(hero, "parryWave", 245);
  wave.style.color = color;
  if (chain < 3 && !perfect) return;
  const wolf = wolfPlayer();
  for (let i = 0; i < (innerWidth < 600 ? 5 : 9); i++) {
    const mote = combatFx(hero, wolf ? "arcBolt" : "plume", 400);
    mote.style.rotate = i * 137 + "deg";
    mote.animate([{ transform: "translateY(0)" }, { transform: "translateY(-22vmin)" }], 400);
  }
}

function fracture() {
  if (reducedMotion.matches) {
    announce("BREAK");
    shatter();
    return;
  }
  enemy.insertAdjacentHTML("beforeend", '<div class="crackFloor" aria-hidden="true"></div>');
  const pane = combatFx(enemy, "fracture", 700);
  const rays = innerWidth < 600 ? 8 : 13;
  let paths = "";
  for (let i = 0; i < rays; i++) {
    const angle = i * 360 / rays + (i % 3) * 4;
    paths += `<path transform="rotate(${angle})" d="M0 0 L12 2 19 -3 25 -2 ${39 + i % 5 * 4} 1 M19 -3 l6 -6 9 -2"/>`;
    const chip = document.createElement("i");
    pane.append(chip);
    chip.style.rotate = angle + "deg";
    chip.animate([{ transform: "translateX(3vmin)" },
      { transform: "translateX(" + (20 + i % 4 * 7) + "vmin) rotate(230deg)" }],
      { delay: 150, duration: 550, fill: "forwards", easing: "ease-out" });
  }
  pane.insertAdjacentHTML("afterbegin", `<svg viewBox="-50 -50 100 100">${paths}</svg>`);
  gameTimer(() => {
    if (!pane.isConnected) return;
    shatter();
    tone(160, 35, 0.32, 0.22);
  }, 150);
}

function criticalBurst(target, amount) {
  const banner = document.createElement("div");
  banner.className = "criticalBurst";
  banner.innerHTML = "<strong>CRITICAL</strong><span>−" + amount + "</span>";
  main.append(banner);
  const box = target.getBoundingClientRect();
  const x = Math.max(
    0.27,
    Math.min(0.73, (box.left + box.width / 2) / innerWidth),
  );
  banner.style.left = x * 100 + "%";
  const anim = reducedMotion.matches
    ? [{ opacity: 1 }, { opacity: 0 }]
    : [
        { opacity: 0, scale: "1.45" },
        { opacity: 1, scale: "1", offset: 0.12 },
        { opacity: 1, translate: "0 -10px", offset: 0.74 },
        { opacity: 0, translate: "0 -32px" },
      ];
  banner.animate(anim, 1080).onfinish = () => banner.remove();
  spark(target, "#ffb52f", 44, 40);
  tone(126, 35, 0.54, 0.34, "triangle");
  noise(2400, 170, 0.3, 0.64, true);
  if (!reducedMotion.matches)
    field.animate(
      [
        { boxShadow: "inset 0 0 8vh #ffb12f99" },
        { boxShadow: "inset 0 0 0 transparent" },
      ],
      400,
    );
}
async function hit(a, b, n, special = false, motion, critical = false) {
  const kind = motion ?? (a === hero ? playerMotion() : enemy.dataset.motion);
  const move = swings[kind];
  if (a === hero) attackPose(kind, special);
  const melee = kind === "kick" || kind === "punch" || (a === enemy && gald());
  const cut = a === hero && !melee && kind !== "thrust";
  if (cut) {
    noise(420, 3600, (move.delay / 1000) * 1.35, 0.52);
    noise(2400, 180, (move.delay / 1000) * 1.65, 0.39);
  } else
    noise(
      melee ? 880 : 4200,
      melee ? 130 : 420,
      move.delay / 1000,
      melee ? 0.23 : 0.32,
    );
  if (a === hero) await wait(move.delay);
  const contactVolume =
    a === hero && main.classList.contains("eclipse") ? 0.8 : 1;
  const electric = a === hero && chargedWolf();
  if (cut) {
    noise(5200, 640, 0.22, 0.31 * contactVolume, true);
    noise(1420, 130, 0.38, 0.6 * contactVolume, true);
  }
  if (a === hero && enemyGuarding()) {
    spark(enemy, "#70efff", 39, 46);
    tone(320, 130, 0.24, 0.11, "triangle");
  }
  if (critical) criticalBurst(b, n);
  const judgment =
    a === hero && wolfPlayer() && main.classList.contains("eclipse");
  if (judgment) judgmentHit(3);
  else {
    const contact = impactSound(
      a === enemy && gald() ? "kick" : kind,
      critical || special || n >= (a === hero ? life : hp),
      false,
      contactVolume,
    );
    if (electric) discharge(critical || special || n >= life ? "heavy" : "hit", contact);
  }
  if (!reducedMotion.matches && a === hero) {
    const freeze = hero
      .getAnimations({ subtree: true })
      .filter(
        (a) =>
          a.playState === "running" && a.effect.getTiming().iterations === 1,
      );
    freeze.forEach((a) => a.pause());
    await wait(impactFrame(critical, special, n >= life));
    freeze.forEach((a) => {
      if (a.playState === "paused") a.play();
    });
  }
  impactCamera(kind, a === hero, special || critical);
  if (a === hero && wings && wolfPlayer() && !reducedMotion.matches) {
    spark(b, "#adf6ff");
    bladeTrail(b, kind, "#79ccff");
  }
  const color = a === hero && wings
    ? wolfPlayer() ? "#bbfaff" : "#e0f5ff"
    : critical
    ? "#ffbf39"
    : a === hero && wolfPlayer()
      ? "#78ffdf"
      : special
        ? "#68cfff"
        : a === hero
          ? "#ffcb78"
          : "#ff6233";
  if (melee) {
    const shock = document.createElement("div");
    shock.className = "shock";
    b.append(shock);
    shock.animate(
      [
        { opacity: 1, scale: ".2" },
        { opacity: 0, scale: "1.6" },
      ],
      345,
    ).onfinish = () => shock.remove();
  }
  if (!melee || special) bladeTrail(b, melee ? "thrust" : kind, color);
  const fang = a === hero && wolfPlayer() && special;
  const trails = fang ? 3 : special ? (wings ? 8 : 5) : melee ? 0 : 1;
  for (let j = 0; j < trails; j++) {
    const line = document.createElement("div");
    b.append(line);
    line.style =
      "position:absolute;top:" +
      (35 + j * 7) +
      "%;width:100%;height:4px;background:white;box-shadow:0 0 14px 5px " +
      color;
    line.animate(
      [0, 1, 0].map((k) => ({
        transform:
          "rotate(" +
          (fang
            ? (j - 1) * 5
            : j
              ? j % 2
                ? 32
                : -32
              : move.angle * (a === hero ? 1 : -1)) +
          "deg) scaleX(" +
          k +
          ")",
      })),
      260,
    ).onfinish = () => line.remove();
    if (j > 0 && !judgment) {
      const last = j === trails - 1;
      impactSound(melee ? kind : "slash", last, !last, contactVolume);
    }
    if (special) await wait(wings ? 39 : 63);
  }
  spark(b, color);
  if (!reducedMotion.matches)
    field.animate(
      ["0", "-8px", "6px", "-3px", "0"].map((x) => ({ translate: x })),
      230,
    );
  const direction = b === hero ? -1 : 1;
  if (!reducedMotion.matches)
    b.animate(
      [
        { filter: "brightness(1)", transform: "none", easing: settle },
        {
          filter: "brightness(2.25)",
          transform: "translateX(" + direction * 4 + "%)",
          offset: 0.2,
          easing: ease,
        },
        {
          filter: "brightness(1)",
          transform: "translateX(" + direction * 3 + "%)",
          offset: 0.42,
          easing: ease,
        },
        { filter: "brightness(1)", transform: "none" },
      ],
      425,
    );
  if (!critical)
    effect(b, "−" + n, a === hero && enemyGuarding() ? "#8aeaff" : "white");
}
function answer(action, stamp) {
  if (input && !document.hidden) input(action, stamp);
}
// Some mobile browsers still zoom on repeated taps despite touch-action.
let tapStart, lastTap;
function resetTaps() {
  tapStart = lastTap = null;
}
document.addEventListener("touchstart", (e) => {
  if (e.touches.length !== 1) return resetTaps();
  tapStart = e.touches[0];
}, { passive: true });
document.addEventListener("touchcancel", resetTaps);
document.addEventListener("touchmove", (e) => {
  if (!tapStart) return;
  const finger = e.touches[0];
  if (Math.hypot(finger.clientX - tapStart.clientX, finger.clientY - tapStart.clientY) > 10)
    resetTaps();
}, { passive: true });
document.addEventListener("touchend", (e) => {
  if (settings.contains(e.target)) return resetTaps();
  if (!tapStart || e.touches.length) return;
  tapStart = null;
  const { clientX: x, clientY: y } = e.changedTouches[0];
  const previous = lastTap;
  lastTap = { x, y, time: e.timeStamp };
  if (
    !previous || e.timeStamp - previous.time > 350 ||
    Math.hypot(x - previous.x, y - previous.y) > 40 ||
    !e.cancelable || e.defaultPrevented
  ) return;

  e.preventDefault();
  // Restore the suppressed click, except for actions handled on pointerdown.
  const control = e.target.closest("button, input, label");
  if (control && !response.contains(control)) control.click();
}, { passive: false });
for (const b of all("#response button")) {
  b.onpointerdown = (e) => {
    if (e.button === 0) {
      e.preventDefault();
      answer(b.dataset.action, e.timeStamp);
    }
  };
  b.onclick = (e) => {
    if (e.detail === 0) answer(b.dataset.action, e.timeStamp);
  };
}
document.addEventListener("keydown", (e) => {
  if (
    e.repeat ||
    modal.open || dojo.open || $("#replayPicker").open ||
    optionsOpen() ||
    training.open ||
    $("#armory").open ||
    $("#hall").open ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey
  )
    return;
  if (main.classList.contains("opening")) {
    if (
      (e.code === "Enter" || e.code === "Space") &&
      !e.target.closest("button")
    ) {
      e.preventDefault();
      $("#begin").click();
    }
    return;
  }
  if (scope.open) {
    if (swarm && /^[1-6]$/.test(e.key)) {
      e.preventDefault();
      shootBat(Number(e.key) - 1);
      return;
    }
    if (/^[1-3]$/.test(e.key)) {
      e.preventDefault();
      fire(Number(e.key) - 1);
    }
    return;
  }
  if (rushTap && e.code === "Space") {
    e.preventDefault();
    rushTap();
    return;
  }
  if (!busy && (e.code === "KeyW" || e.code === "KeyX")) {
    e.preventDefault();
    (e.code === "KeyW" ? wingButton : rushButton).click();
    return;
  }
  if (!busy && e.code === "KeyF") {
    e.preventDefault();
    aim();
    return;
  }
  if (input) {
    const action = {
      Space: response.classList.contains("guard")
        ? "guard"
        : response.classList.contains("pulse")
        ? "pulse"
        : response.classList.contains("sweep")
          ? "jump"
          : "strike",
      KeyR: "reversal",
      KeyQ: "dodge",
      KeyE: "parry",
    }[e.code];
    if (action) {
      e.preventDefault();
      answer(action, e.timeStamp);
    }
  } else if (!busy && /^[1-6]$/.test(e.key)) buttons[Number(e.key) - 1].click();
});
async function timing(...args) {
  const result = await timingRing(...args);
  if (practice) practice.results.push(result);
  return result;
}
function timingRing(
  attack,
  duration,
  windup = null,
  canJump = false,
  mode = "",
  feint = false,
  trick = "",
) {
  // Judge the ring the player actually saw, even if rendering briefly stalls.
  let previous = gameNow(),
    remaining = duration;
  const assist = $("#assist").checked ? 1.65 : 1;
  const windowMs = mode === "guard" ? 175 : mode === "pulse" ? 185 : 125;
  response.hidden = false;
  response.classList.toggle("sweep", canJump);
  main.classList.toggle("sweeping", canJump);
  response.classList.toggle("guard", mode === "guard");
  response.classList.toggle("pulse", mode === "pulse");
  response.classList.toggle("reversal", mode === "reversal");
  response.classList.toggle("dodgeOnly", mode === "dodge");
  response.classList.toggle("parryOnly", mode === "parry");
  const restricted = mode === "parry" || mode === "dodge";
  const allowed = restricted
    ? ["dodge", "parry"]
    : mode
      ? [mode]
      : attack
        ? ["strike"]
        : canJump
          ? ["dodge", "parry", "jump"]
          : ["dodge", "parry"];
  for (const b of all("#response button"))
    b.hidden = !allowed.includes(b.dataset.action);
  $("#hint").textContent = canJump
    ? "薙ぎ払い　◆　輪が重なる瞬間に跳躍！"
    : "白い輪と金の輪が重なる瞬間に入力";
  if (!attack && response.classList.contains("drainHit"))
    $("#hint").textContent = "吸勢斬　回避・パリィで阻止";
  if (mode === "reversal")
    $("#hint").textContent = "回避・パリィ不可　◆　赤い輪で反転！";
  if (mode === "parry") $("#hint").textContent = "回避不可　◆　パリィ E のみ";
  if (mode === "dodge") $("#hint").textContent = "パリィ不可　◆　回避 Q のみ";
  if (trick) $("#hint").textContent = elusiveMoves[trick][2];
  if (mode === "guard") $("#hint").textContent = "輪が重なったら完全防御！　失敗時も80%軽減";
  if (mode === "pulse") $("#hint").textContent = $("#log").textContent;
  return new Promise((resolve) => {
    let frame;
    function finish(result) {
      cancelAnimationFrame(frame);
      input = null;
      response.hidden = true;
      ring.classList.remove("veiled", "ready");
      main.classList.remove("sweeping");
      // The ultimate spends the heat it started with. Never change the cost mid-animation.
      if (mode !== "pulse") judgeHeat(allowed.includes(result));
      stats.attempts++;
      if (allowed.includes(result)) stats.successes++;
      if ((!mode || restricted) && allowed.includes(result)) {
        stats[result]++;
        charge = Math.min(4, charge + 1);
      }
      resolve(
        result === "dodge" && Math.abs(remaining) <= 80
          ? "perfectDodge"
          : result,
      );
    }
    // Use the frame visible at event creation, even if delivery crossed a frame.
    const history = [];
    input = (action, stamp) => {
      if (stamp > 0 && stamp < history[0]?.time) return;
      if (!allowed.includes(action)) return;
      if (restricted && action !== mode) return finish("wrong");
      if (stamp > 0 && stamp <= performance.now()) {
        for (let i = history.length - 1; i >= 0; i--) {
          if (history[i].time <= stamp) {
            remaining = history[i].value;
            break;
          }
        }
      }
      const error = -remaining;
      const tolerance = {
        strike: 185,
        dodge: 300,
        parry: 125,
        jump: 175,
        pulse: windowMs,
        guard: 175,
        reversal: 125,
      }[action];
      finish(
        Math.abs(error) <= tolerance ? action : error < 0 ? "early" : "late",
      );
    };
    function tick() {
      const now = gameNow();
      // 迅雷 hangs back, then closes at 1.7 times the speed, so its windows are shorter too.
      const pace = trick === "rush" ? (remaining > 520 ? 0.75 : 1.7) : 1;
      remaining -= (Math.min(48, now - previous) * pace) / assist;
      previous = now;
      // Pull the wind-up and the ring back together before the valid input window.
      if (feint && remaining <= 340) {
        feint = false;
        remaining = Math.min(duration, remaining + 540);
        announce("フェイント");
        tone(650, 180, 0.22, 0.16, "triangle");
      }
      history.push({ time: performance.now(), value: remaining });
      if (windup) windup.currentTime = Math.min(duration, duration - remaining);
      ring.style.setProperty("--size", Math.max(0.4, 1 + remaining * 0.00063));
      const veiled = trick === "veil" && remaining <= 430;
      ring.classList.toggle("veiled", veiled);
      ring.classList.toggle("ready", !veiled && Math.abs(remaining) <= windowMs);
      if (!attack && remaining < 180) enemy.classList.add("swing");
      const cue = veiled
        ? "？"
        : remaining > windowMs
          ? "構え"
          : remaining >= -windowMs
            ? "今！"
            : mode === "reversal" || mode === "guard"
              ? "遅い"
              : mode === "pulse"
                ? wolfPlayer()
                  ? "乱舞"
                  : "月蝕"
                : attack
                  ? "追撃"
                  : mode === "parry"
                    ? "パリィ"
                    : "回避";
      if (ring.textContent !== cue) ring.textContent = cue;
      ring.style.color = veiled || remaining > windowMs ? "white" : "#ffd979";
      if (remaining < windowMs && !ring.dataset.cue) {
        if (mode === "pulse") tone(480, 480, 0.075, 0.07);
        else tone(1080, 880, 0.16);
        ring.dataset.cue = "yes";
      }
      if (remaining < (mode === "reversal" || mode === "guard" ? -windowMs : attack ? -185 : -300))
        finish("late");
      else frame = requestAnimationFrame(tick);
    }
    delete ring.dataset.cue;
    tick();
  });
}
// Each encounter starts with fresh counters. Healing never erases damage taken.
function evaluateBattle(win) {
  const parts = partHits.filter((n) => n >= 2).length;
  const rows = [
    ["敵HP削減", win ? 3000 : Math.floor((3000 * (max[w] - life)) / max[w])],
    [
      "被害抑制",
      win ? Math.max(0, 2000 - Math.round((2000 * stats.taken) / value(0))) : 0,
    ],
    [
      "速攻",
      win
        ? Math.max(0, 1500 - 250 * Math.max(0, stats.turns - (w ? 5 : 3)))
        : 0,
    ],
    [
      "入力精度",
      stats.attempts
        ? Math.round((2500 * stats.successes) / stats.attempts)
        : 0,
    ],
    ["崩し・破壊", Math.min(1000, 500 * (stats.breaks + parts))],
  ];
  const score = rows.reduce((sum, row) => sum + row[1], 0);
  const grade = [
    [9700, "SS"],
    [9000, "S"],
    [8000, "A"],
    [6800, "B"],
    [4000, "C"],
    [0, "D"],
  ].find(([threshold]) => score >= threshold)[1];
  return { grade, score, rows, parts };
}
function showRating(win) {
  const { grade, score, rows, parts } = evaluateBattle(win);
  const card = $("#rating");
  $("#earned").hidden = true;
  if (win) award(score);
  $("#replayTotal").hidden = !replay;
  if (replay) recordReplayScore(score, win && !!w);
  card.dataset.grade = grade;
  $("#grade").textContent = grade;
  $("#score").textContent = score.toLocaleString("ja-JP");
  $("#pointsList").replaceChildren(
    ...rows.map(([label, points]) => {
      const row = document.createElement("div");
      const amount = document.createElement("b");
      amount.textContent = points.toLocaleString("ja-JP");
      row.append(label, amount);
      return row;
    }),
  );
  $("#record").textContent =
    stats.turns +
    "手　被ダメージ " +
    stats.taken +
    "　入力成功 " +
    stats.successes +
    "/" +
    stats.attempts;
  $("#stats").textContent =
    "ブレイク " +
    stats.breaks +
    "　被ブレイク " +
    stats.ravenBreaks +
    "　連撃中断 " +
    stats.stops +
    "　部位破壊 " +
    parts +
    "　追撃 " +
    stats.strike +
    "　回避 " +
    stats.dodge +
    "　パリィ " +
    stats.parry +
    "　跳躍 " +
    stats.jump;
}
async function end(win) {
  const next = win && !w;
  runDamage += stats.taken;
  if (win && (gald() || vampire())) scatterMonster(20);
  const fallen = win ? enemy : hero;
  await fallen.animate(
    [
      { opacity: 1 },
      { opacity: 0, filter: "blur(14px)", transform: "translateY(12%)" },
    ],
    { duration: 640, fill: "forwards" },
  ).finished;
  $("h1").textContent = win
    ? next
      ? ["第一戦", "第二戦", "第三戦"][roundIndex()] + " 勝利"
      : "完全勝利"
    : "敗北";
  $("dialog p").textContent = next
    ? gald()
      ? "HP全回復・MP＋1　次戦は" + foes[0]
      : vampire()
        ? "HP＋50・秘薬＋1　次戦はモルグラン"
        : "HP＋35　次戦は" + (route === fullRoute ? "ヴェスパー" : "モルグラン")
    : win
      ? playerName() + "は月蝕の橋を守り抜いた。"
      : playerName() + "は力尽きた。";
  showRating(win);
  const cleared = win && !next,
    rankUp = !replay && cleared && route === fullRoute;
  if (rankUp) {
    progress[modes[mode()][1]]++;
    if (!abyss()) progress.fullWins++;
    save();
    const unlocked = currentRank() === 31;
    if (unlocked && mode() === 1) notice("🌑 最高難度「冥月」解放");
    if (unlocked && abyss()) notice("🌑 秘宝の2枠目を解放");
    $("dialog p").textContent =
      "RANK " +
      (currentRank() - 1) +
      " → " +
      currentRank() +
      (!abyss()
        ? "　＋4 pt"
        : treasureDue() || !rollTreasures().length
          ? ""
          : "　秘宝はランク" + Math.ceil(currentRank() / 5) * 5 + "の制覇で");
  } else if (cleared && replay) {
    $("dialog p").textContent = modeName() + " ランク " + replay.rank + "　再挑戦制覇";
  } else if (cleared)
    $("dialog p").textContent = "2連戦ではランクは上がりません。";
  $("#upgrade").textContent = "能力強化　残り " + points() + " pt";
  $("#upgrade").hidden = !!replay || !((rankUp && !abyss()) || (cleared && points() > 0));
  $("#hard").hidden = !!replay || next || (!win && !night);
  const other = [1, win && abyssUnlocked() ? 2 : 0, 1][mode()];
  $("#hard").textContent =
    (other > mode()
      ? ["", "高難度", "最高難度"][other] + "「" + modes[other][0] + "」に挑む"
      : modes[other][0] + "に戻る") +
    "（ランク " +
    rankOf(other) +
    "）";
  $("#hard").onclick = () => {
    setMode(other);
    $("#again").click();
  };
  $("#again").textContent = next
    ? "次の戦いへ"
    : night
      ? modeName() + "で再戦"
      : "最初から再戦";
  if (rankUp)
    $("#again").textContent =
      "ランク " + currentRank() + " へ" + (night ? "（" + modeName() + "）" : "");
  if (night && win && !next) $("h1").textContent = modeName() + "　踏破";
  $("#reselect").hidden = !replay || next;
  if (replay && !next) $("#again").textContent = "同じランクに再挑戦";
  $("#again").onclick = () => {
    modal.close();

    updateMusic();
    fallen.getAnimations().forEach((a) => a.cancel());
    delete main.dataset.view;
    start(route[next ? roundIndex() + 1 : 0]);
  };
  $("#home").onclick = () => {
    modal.close();
    fallen.getAnimations().forEach((a) => a.cancel());
    showTitle();
  };
  $("#reselect").onclick = () => {
    const selected = mode(), rank = replay.rank;
    $("#home").click();
    openReplayPicker(selected, rank);
  };
  learn(win && !replay);
  rewards(!replay && win && (duel() || w === 1), rankUp && abyss() && treasureDue());
  modal.showModal();
  modal.scrollTop = 0;
  if (!reducedMotion.matches)
    $("#grade").animate(
      [
        { opacity: 0, transform: "scale(1.6) rotate(-10deg)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 420, easing: "ease-out" },
    );
  updateMusic();
}
// The horn combo lands with a short body impact and a lower, longer follow-through.
function judgmentHit(index) {
  const final = index === 3;
  const contact = impactSound(index % 2 ? "kick" : "punch", true, false, final ? 1.08 : 0.94);
  if (chargedWolf()) discharge(final ? "final" : "hit", contact);
  noise(680, 88, 0.14, 0.36, true);
  tone(174 - index * 11, 55, final ? 0.42 : 0.26, 0.31, "triangle");
  if (index >= 2)
    gameTimer(
      () => tone(84, 32, final ? 0.52 : 0.32, final ? 0.34 : 0.21),
      32,
    );
}
function pulseSound(result, index) {
  if (result === "pulse") {
    if (wolfPlayer()) return; // Impact follows the sprite contact frame.
    impactSound(["rise", "dive", "sweepCut"][index], false, false, 0.8);
  } else if (result === "early") {
    tone(205, 165, 0.16, 0.23, "triangle");
    gameTimer(() => tone(205, 165, 0.16, 0.23, "triangle"), 110);
  } else tone(365, 86, 0.54, 0.24, "triangle");
}
function ultimateDamage(successes, critical, twin) {
  const first = enemyDamage(eclipseDamage(successes), critical);
  const follow = twin ? Math.round(first * (successes === 3 ? 1 : 0.5)) : 0;
  return { first, follow, total: first + follow };
}

// Match the 620 x 669 portrait so the wave follows its slide and twin zoom.
function cutinTide() {
  const canvas = document.createElement("canvas");
  canvas.className = "cutinTide awakenedArt";
  sizeEffect(canvas, 620, 669);
  canvas.style.aspectRatio = "620 / 669";
  canvas.setAttribute("aria-hidden", "true");
  const c = canvas.getContext("2d");
  const wave = document.createElement("canvas");
  sizeEffect(wave, 860, 720);
  const ink = wave.getContext("2d");
  const start = gameNow();
  function frame() {
    const now = gameNow();
    if (!canvas.isConnected || reducedMotion.matches) return canvas.remove();
    const elapsed = now - start;
    // Hold the crest through the portrait reveal before the spray disperses.
    const t = elapsed < 450 ? elapsed * .65 - 62 : 230 + (elapsed - 450) * .36;
    if (t >= 658) return canvas.remove();
    if (t > -62) {
      paintTide(ink, t, false);
      c.clearRect(0, 0, canvas.width, canvas.height);
      c.save();
      c.scale(canvas.width / 620, canvas.height / 669);
      c.translate(315, 98);
      // Curl below the raised blade, into the visible part of the cut-in.
      c.transform(.52, -.155, 0, -.92, 0, 0);
      c.drawImage(wave, 0, -350, 860, 720);
      c.restore();
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return canvas;
}

function cutinArt(wolf) {
  const awakenedPlayer = wings > 0 && wolf === wolfPlayer();
  const art = copyPose(wolf ? 17 : awakenedPlayer ? 23 : 3, "portraitArt");
  if (!awakenedPlayer) return [art];
  art.classList.add("awakenedArt");
  if (!wolf) return reducedMotion.matches ? [art] : [art, cutinTide()];
  // Use the same blade coordinates and framing as the battle pose.
  return [art, lightning("dodge", sprites[17], true)];
}

function twinPortrait(wolf) {
  const panel = document.createElement("div");
  panel.className = "portrait " + (wolf ? "emerald" : "azure");
  panel.append(...cutinArt(wolf));
  return panel;
}

async function partnerStrike(amount, perfect) {
  const raven = wolfPlayer();
  const ally = copyPose(raven ? 8 : 15, "partner");
  const color = raven ? "#88ceff" : "#81ffca";
  ally.style.color = color;
  field.append(ally);
  hero.style.opacity = "0.38";
  const still = reducedMotion.matches;
  const approach = raven ? "translate(-50%, -52%) rotate(-18deg)" : "translateX(-78%)";
  draw(raven ? "レイブン　◆　黒翼一閃" : "アイン・ウォルフ　◆　魔角貫突");
  if (!still) {
    noise(450, 4200, 0.3, 0.3);
    for (let i = 0; i < 12; i++) {
      if (!showParticle(i)) continue;
      const mote = document.createElement("i");
      mote.style.cssText = "position:absolute;pointer-events:none;left:" +
        (10 + i * 3) + "%;top:" + (34 + (i * 13) % 32) +
        "%;width:4vw;height:0.6vw;border-radius:100% 0;background:" +
        (raven ? "#090921" : "#97ffdf") + ";box-shadow:0 0 6px " + color;
      field.append(mote);
      mote.animate([
        { transform: raven ? "rotate(30deg)" : "none" },
        { transform: raven ? "translate(-10vw,16vh) rotate(210deg)" : "translateX(30vw)", opacity: 0 }
      ], { duration: 480 + i * 22, easing: "ease-out" }).onfinish = () => mote.remove();
    }
    await ally.animate([
      { transform: approach, opacity: 0 },
      { opacity: 1, offset: 0.35 },
      { transform: "none", opacity: 1 },
    ], { duration: 370, easing: "ease-in" }).finished;
    bladeTrail(enemy, "rise", "#81ffca");
    bladeTrail(enemy, "cleave", "#88ceff");
    if (perfect) {
      bladeTrail(enemy, "sweepCut", "#ffe584");
      spark(enemy, "#ffe584");
    }
    impactCamera(raven ? "dive" : "thrust", true, perfect);
  }
  impactSound(raven ? "dive" : "thrust", true);
  tone(120, 32, 0.38, 0.23, "triangle");
  effect(enemy, "−" + amount, color);
  if (perfect && !still) {
    // Rasterize the glow once instead of blurring the entire field every frame.
    const glow = document.createElement("div");
    glow.style.cssText = "position:absolute;inset:0;pointer-events:none;box-shadow:inset 0 0 10vh #ffda75ac";
    field.append(glow);
    glow.animate([{ opacity: 1 }, { opacity: 0 }], 420).onfinish = () => glow.remove();
  }
  await wait(still ? 480 : 150);
  await ally.animate([{ opacity: 1 }, { opacity: 0 }], 270).finished;
  ally.remove();
  hero.style.removeProperty("opacity");
}

function showCutin(twin, name) {
  $("#cutName").textContent = name;
  const cut = $("#cut");
  cut.classList.toggle("duet", twin);
  $("#cut small").textContent = twin ? "TWIN ECLIPSE" : wolfPlayer() ? "JUDGMENT" : "ECLIPSE";
  cut.replaceChildren(cut.querySelector("span"));
  if (twin) cut.prepend(twinPortrait(wolfPlayer()), twinPortrait(!wolfPlayer()));
  else cut.prepend(...cutinArt(wolfPlayer()));
  cut.hidden = false;
  return cut;
}

async function eclipse() {
  const twin = twinReady();
  const name = ultimateName();
  if (twin) $("#pulseName").textContent = name;
  charge = 0;
  main.classList.add("eclipse");
  main.classList.toggle("twinCast", twin);
  const cut = showCutin(twin, name);
  tone(84, 420, 1.2, 0.2, "triangle");
  await cut.animate(
    [
      { opacity: 0 },
      { opacity: 1, offset: 0.13 },
      { opacity: 1, offset: 0.82 },
      { opacity: 0 },
    ],
    twin ? 1500 : 1100,
  ).finished;
  cut.hidden = true;
  cut.querySelectorAll(".portrait, .cutinBolt, .cutinTide").forEach(panel => panel.remove());
  cut.classList.remove("duet");
  if (wolfPlayer()) {
    spark(hero, "#90ffdf");
    spark(enemy, "#c9ffff");
    for (const kind of ["cleave", "sweepCut", "thrust"])
      bladeTrail(enemy, kind, "#9effe1");
  } else
    for (let k = 0; k < 32; k++) {
      const top = Math.random() * 90;
      const rotation = Math.random() * 360;
      const duration = 500 + Math.random() * 400;
      if (!showParticle(k)) continue;
      const feather = document.createElement("div");
      feather.style =
        "position:absolute;top:" +
        top +
        "%;left:-10%;height:12px;width:68px;background:linear-gradient(#060514 44%,#937791 50%,#140c28 57%);border-radius:100% 0;box-shadow:0 0 6px #e4d5ff;z-index:2";
      field.append(feather);
      feather.animate(
        [
          { transform: "rotate(30deg)" },
          {
            transform:
              "translate(125vw,-15vh) rotate(" + rotation + "deg)",
          },
        ],
        { duration, delay: k * 14 },
      ).onfinish = () => feather.remove();
    }
  camera(
    [
      [0, 0, 0, 1, 0],
      [0.4, 10, 2, 1.29, -2],
      [1, 0, 0, 1, 0],
    ],
    1300,
  );
  await wait(320);
  let success = 0;
  for (const [i, time] of [1200, 1020, 860].entries()) {
    draw("「今！」でSpace または" + name + "をタップ");
    const result = await timing(true, time, null, false, "pulse");
    const ok = result === "pulse";
    const label = ok ? "成功" : result === "early" ? "早い" : "遅い";
    if (ok) {
      success++;
      if (wolfPlayer()) {
        mp = Math.min(5, mp + 1);
        const step = ["thrust", "sweepCut", "cleave"][i];
        attackPose(step, false);
        gameTimer(() => {
          bladeTrail(enemy, step, "#90ffdf");
          spark(enemy, "#b2ffed");
          judgmentHit(i);
        }, swings[step].delay);
        draw(name + "　◆　MP " + mp + " / 5");
      } else {
        const cut = ["rise", "dive", "sweepCut"][i];
        if (katana()) quickDraw(cut);
        bladeTrail(enemy, cut, "#a7ccff");
      }
    }
    pulseSound(result, i);
    if (ok)
      camera(
        [
          [0, 0, 0, 1, 0],
          [0.3, -4, 1, 1.14, i % 2 ? -1.7 : 1.7],
          [1, 0, 0, 1, 0],
        ],
        450,
      );
    response.hidden = false;
    response.dataset.judgment = ok ? "good" : "miss";
    ring.textContent = label;
    $("#hint").textContent = ok
      ? "威力 ＋" + pulseBonus()
      : result === "early"
        ? "少し早い！　次は輪が重なるまで待とう"
        : "遅い！　次はもう少し早く";
    await wait(460);
    delete response.dataset.judgment;
  }
  const critical = ownCritical();
  focused = false;
  const damage = ultimateDamage(success, critical, twin);
  if (success === 3) stats.perfectMoon = true;
  response.dataset.judgment = "summary";
  response.classList.toggle("perfectMoon", success === 3);
  $("#damageLabel").textContent = critical ? "会心　総ダメージ" : "総ダメージ";
  ring.textContent = damage.total;
  $("#hint").textContent =
    (!twin && success === 3 && !wolfPlayer() ? "皆既月蝕" : name) +
    "　威力 ＋" + success * pulseBonus();
  await wait(1000);
  response.hidden = true;

  response.classList.remove("perfectMoon");
  delete response.dataset.judgment;
  const finalMotion = wolfPlayer() ? "thrust" : wings ? "dive" : "cleave";
  const contact = swings[finalMotion].delay / 1100;
  camera(
    [
      [0, 0, 0, 1, 0],
      [contact * 0.6, 9, 1, 1.25, -2],
      [contact, -9, 2, 1.34, 2],
      [0.71, -5, 1, 1.19, -1],
      [1, 0, 0, 1, 0],
    ],
    1100,
  );
  const boosted = stagger === 100;
  await hit(hero, enemy, damage.first, true, finalMotion, critical);
  if (twin) {
    await partnerStrike(damage.follow, success === 3);
    stats.usedTwin = true;
    announce("TOTAL " + damage.total);
    draw(twinName + "　総ダメージ " + damage.total);
    await wait(620);
  }
  wound(damage.total);
  setHeat(0);
  await resolveStrike(wolfPlayer() ? 25 + 10 * success : 16 + 3 * success,
    boosted, false, critical);
  $("#pulseName").textContent = wolfPlayer() ? "断罪乱舞" : "月蝕";
  main.classList.remove("eclipse", "twinCast");
}
function rollSupport(roll = Math.random()) {
  return roll < .03;
}

async function supportAttack() {
  const raven = wolfPlayer();
  const name = raven ? "レイブン　◆　黒羽一閃" : "アイン・ウォルフ　◆　迅雷斬";
  const color = raven ? "#b4dcff" : "#83fff4";
  const still = reducedMotion.matches;
  const layer = document.createElement("div");
  layer.className = "support " + (raven ? "ravenAid" : "wolfAid");
  layer.style.color = color;
  layer.innerHTML = '<div class="aidEyes"></div><div class="aidName">援護！</div><div class="aidDash"></div>';
  const eyes = layer.firstElementChild, dash = layer.lastElementChild;
  eyes.append(copyPose(raven ? 3 : 17, ""));
  const title = document.createElement("div");
  title.textContent = raven ? "黒羽一閃" : "迅雷斬";
  layer.querySelector(".aidName").append(title);
  const pose = copyPose(raven ? 22 : 16, "");
  const entry = copyPose(raven ? 21 : 15, "aidEntry");
  dash.append(entry, pose);
  if (!raven) dash.append(lightning("sweepCut", sprites[16], true));
  main.append(layer);
  draw(name);
  noise(420, 3700, .35, .24);
  tone(raven ? 490 : 720, 1220, .23, .11);
  if (!still) {
    for (let i = 0; i < 7; i++) {
      const mote = document.createElement("div");
      mote.className = "aidMote";
      mote.style.top = 22 + (i * 19 % 44) + "%";
      layer.append(mote);
      mote.animate([
        { translate: "-20vw 0", rotate: "0deg" },
        { translate: "110vw 10vh", rotate: raven ? "230deg" : "-12deg" },
      ], { duration: 480, delay: i * 29 });
    }
  }
  await wait(550);
  layer.classList.add("entering");
  const target = enemy.getBoundingClientRect();
  const frame = main.getBoundingClientRect();
  dash.style.left = target.left + target.width * .48 - frame.left - dash.offsetWidth * .84 + "px";
  dash.style.top = target.top + target.height * .46 - frame.top - dash.offsetHeight * (raven ? .39 : .63) + "px";
  if (!still) {
    entry.animate([{opacity: 1}, {opacity: 1, offset: .72}, {opacity: 0}], 280);
    for (const image of [...dash.children].slice(1))
      image.animate([{opacity: 0}, {opacity: 0, offset: .72}, {opacity: 1}], 280);
    dash.animate([
      { translate: "-100vw 6%", opacity: 0 },
      { translate: "-28vw 0", opacity: 1, offset: .19 },
      { translate: "0 0", offset: .30 },
      { translate: "0 0", offset: .39 },
      { translate: "4vw 0", opacity: 1, offset: .60 },
      { translate: "100vw 0", opacity: 0 },
    ], { duration: 1000, fill: "both" });
  }
  await wait(300);
  // Bypass resolveStrike: support never applies pressure or spends a break.
  const amount = enemyDamage(Math.round(skillDamage(1) * 1.5), false, true);
  wound(amount);
  draw(name + "　−" + amount);
  effect(enemy, "−" + amount, color);
  const contact = impactSound("sweepCut", true);
  if (!raven) discharge("heavy", contact);
  if (!still) {
    bladeTrail(enemy, "sweepCut", color);
    spark(enemy, color);
    impactCamera("sweepCut", true, false);
  }
  await wait(300);
  if (!still) {
    const orb = document.createElement("div");
    orb.className = "aidLight";
    layer.append(orb);
    const dest = hero.getBoundingClientRect();
    orb.animate([target, dest].map(rect => ({
      left: rect.left + rect.width / 2 - frame.left + "px",
      top: rect.top + rect.height / 2 - frame.top + "px",
    })), { duration: 250, easing: "ease-in" });
  }
  await wait(250);
  const refill = mp < 5;
  mp = 5;
  layer.remove();
  if (!still) spark(hero, color);
  tone(880, 1320, .38, .09);
  const message = refill ? "MP全回復" : "MP MAX";
  effect(hero, message, "#a6efff");
  draw(name + "　◆　" + message);
  await wait(400);
}

async function act(i) {
  if (busy || optionsOpen() || scope.open || buttons[i].disabled) return;
  busy = true;
  stats.turns++;

  updateMusic();
  tone(590, 280, 0.15);
  main.dataset.view =
    i === 0 || i === 2 || i === 4 || i === 5 ? "attack" : "guard";
  draw(
    [
      wolfPlayer() ? "速突き　◆　命中で体勢回復" : "攻撃　◆　追撃の構え",
      playerName() + "は身を守っている",
      wolfPlayer() ? "魔角三連斬　◆　３連撃" : "黒羽斬　◆　２連撃",
      "秘薬を使った",
      "秘奥義　◆　" + ultimateName(),
      lastStand()
        ? lowName() + "　◆　命中でHP回復"
        : wolfPlayer()
          ? "足払い　◆　魔角三連斬へ連携"
          : "崩し突き　◆　追撃の構え",
    ][i],
  );
  const combo = linkFor(i);
  if (combo) {
    announce(combo[0]);
    tone(330, 920, 0.48);
    if (i === 0) {
      const heal = Math.min(value(0) - hp, combo[1]);
      hp += heal;
      if (heal) effect(hero, "+" + heal, "#87ffb8");
    }
    await wait(450);
  }
  if (i === 1) steadyRaven(35);
  const before = stagger;
  const lifeBefore = life;
  let nextLink = i;
  if (i === 4) {
    disperse();
    await eclipse();
  } else if (i === 3) {
    pots--;
    effect(hero, "+" + Math.min(50 + bonus(5), value(0) - hp), "#89ffcd");
    hp = Math.min(value(0), hp + 50 + bonus(5));
    tone(230, 940, 0.68);
  } else {
    if (!(i === 1 && unavoidable && !interrupted))
      mp = Math.min(5, mp + [1, 2, -3, 0, 0, -1][i]);
    if (i === 2) {
      await wait(490);
      if (!(await multiSlash()) && wolfPlayer()) nextLink = null;
    } else if (i !== 1) {
      await wait(490);
      const result = await timing(true, 1200);
      let n =
        i === 5
          ? thrustDamage()
          : skillDamage(1);
      if (result === "strike") {
        gainWing();
        announce("PERFECT");
        n += i === 5 ? 14 : 10;
      } else if (result === "early") announce("早すぎる");
      const transformed = i === 5 && lastStand();
      const motion = transformed
        ? wolfPlayer()
          ? "cleave"
          : "rise"
        : wolfPlayer()
          ? i === 5
            ? "sweepCut"
            : "thrust"
          : i === 5
            ? "thrust"
            : playerMotion();
      const evaded = !(wolfPlayer() && wings && i === 5) && enemyEvades(result);
      if (wolfPlayer() && evaded) nextLink = null;
      if (wolfPlayer() && !evaded && i === 0 && ravenStagger) {
        const restored = Math.min(15, ravenStagger);
        steadyRaven(restored);
        effect(hero, "体勢 −" + restored, "#86ffdf");
      }
      if (evaded) await miss(motion, false);
      else
        await strike(
          n,
          breakPower(i) + (result === "strike" ? 8 : 0),
          false,
          false,
          motion,
        );
      if (transformed && !evaded) {
        const heal = Math.min(value(0) - hp, Math.ceil(value(0) * 0.2));
        hp += heal;
        effect(hero, "HP +" + heal, "#83ffbd");
        spark(hero, "#83ffbd");
      }
      if (!evaded && wings && i === 0 && life) {
        await wait(560);
        await strike(
          Math.ceil(n / 2),
          0,
          false,
          true,
          hero.dataset.motion === "sweepCut" ? "cleave" : "sweepCut",
        );
      }
    } else
      hero.animate(
        [{ filter: "drop-shadow(0 0 16px cyan)" }, { filter: "none" }],
        1500,
      );
  }
  // One roll per damaging command, after all native hits and before spending wings.
  if (wings && wolfPlayer() && life > 0 && life < lifeBefore &&
      [0, 2, 4, 5].includes(i) && rollThunder())
    await thunderStrike();
  draw($("#log").textContent);
  await wait(760);
  if (wings && i !== 1) {
    wings--;
    updateMusic();
    draw($("#log").textContent);
  }
  if (practice) return practiceTurn(i, before, lifeBefore);
  if (!life) return end(true);
  if (w && !awakened && life <= max[w] / 2) await awaken();
  if (swarm && life < lifeBefore) {
    let remove = i === 0 ? 1 : 3;
    swarm.ids = swarm.ids.filter((id) => id === swarm.core || remove-- <= 0);
    renderSwarm();
    draw("蝙蝠を散らした！");
  }
  let skipped = interrupted || (before < 100 && stagger === 100);
  if (
    !skipped &&
    before < 100 &&
    life < lifeBefore &&
    [0, 2, 5].includes(i) &&
    !danger() &&
    !sweep() &&
    !fierce() &&
    !enemyGuarding() &&
    !draining() &&
    !unavoidable &&
    rollCounter()
  ) {
    await enemyTurn(false, true);
    if (!life || !hp) return end(!life);
    if (stagger === 100) {
      skipped = true;
      stats.stops++;
      announce("反撃阻止");
    }
  }
  if (!skipped) await enemyTurn(i === 1);
  if (swarm) disperse();
  if (!life || !hp) return end(!life);
  if (partnerAvailable() && rollSupport()) {
    await supportAttack();
    if (!life) {
      await finishingBlow();
      return end(true);
    }
  }
  if (w && !awakened && life <= max[w] / 2) await awaken();
  delete main.dataset.view;
  previousSkill = nextLink;
  if (
    vampire() &&
    !swarmSeen &&
    !skipped &&
    stagger < 100 &&
    (life <= max[w] * 0.6 || Math.random() < 0.25)
  )
    formSwarm();
  if (!skipped || unavoidable) {
    t++;
    forecast();
  }
  resetShot();
  absorbed = 0;
  busy = false;
  const upcoming = hitCount();
  draw(
    unavoidable ? "回避・パリィ不可！　防御（2）→ 輪に合わせて完全防御" : swarm
      ? (katana() ? "飛翔斬" : "精密射撃") + "で赤い瞳と金の首飾りを狙え！"
      : stagger === 100
        ? (skipped ? "敵の行動を阻止！　" : "") + breakLabel()
        : danger()
          ? "赤い大技！　反転 R で迎撃、または防御で軽減"
          : elusive
            ? moveName() + "！　" + elusiveMoves[elusive][2]
          : mixActive()
            ? "混成連撃！　橙は回避 Q、紫はパリィ E"
          : fierce()
            ? parryOnly()
              ? "紫の攻撃は回避不可！　E でパリィ"
              : "橙の攻撃はパリィ不可！　Q で回避"
            : charge === 4
              ? "秘奥義「" + ultimateName() + "」が発動可能です"
              : upcoming > 1
                ? upcoming + "連撃に備えよう"
                : t % 3 === 2
                  ? "薙ぎ払い！ 青い合図で跳躍反撃"
                  : "コマンドを選択してください",
  );
}
function sureImpact() {
  if (reducedMotion.matches) return;
  const color = unavoidable[4];
  spark(hero, color, 50, gald() ? 90 : 45);
  if (duel()) bladeTrail(hero, unavoidable[3], color);
  if (gald() || w) {
    impactCamera(unavoidable[3], false, true);
    if (gald()) scatterMonster(10);
  }
  if (vampire() || w || (duel() && wolfPlayer())) {
    const burst = document.createElement("div");
    burst.className = "sureBurst";
    burst.style.color = color;
    if (vampire()) burst.style.background = "radial-gradient(#bd123688, transparent 70%)";
    (w ? enemy : hero).append(burst);
    burst.animate(
      [{ transform: "scale(.4)" }, { transform: "scale(1.6)", opacity: 0 }],
      580,
    ).onfinish = () => burst.remove();
  }
}
async function perfectGuard(oldHeat) {
  const before = stagger, oldCharge = charge;
  applyPressure(30);
  charge = Math.min(4, charge + 1);
  enemy.classList.add("blocked");
  hero.classList.add("barrier");
  if (!reducedMotion.matches) spark(hero, "#ffdf73");
  impactSound("parry", true);
  tone(150, 42, 0.32, 0.2, "triangle");
  announce("完全防御");
  draw("BREAK +" + (stagger - before) + "　HEAT +" + (heat - oldHeat) +
    "　奥義 +" + (charge - oldCharge));
  await wait(800);
  hero.classList.remove("barrier");
  if (!life) return finishingBlow();
  const riposte = treasure("gauntlet");
  if (!riposte) return;
  announce("報復");
  await strike(Math.round(skillDamage(2) * riposte), 0, false, true);
  draw("報復の篭手　◆　完全防御から反撃！");
}
async function enemyTurn(guarding, counter = false) {
  main.dataset.view = "defend";
  let chain = 0,
    enduring = false;
  const count = counter ? 1 : hits;

  if (count === 0) {
    announce("防御に専念");
    draw(foeName() + "は守りを固めている");
    await wait(650);
    return;
  }
  const pattern = !counter && comboActive() ? rhythm.slice(0, count) : null;
  const varied = !counter && mixActive();
  // Fixed now, because a counter in the middle can change the forecast's conditions.
  const rules = Array.from({ length: count }, (_, j) => (counter ? "" : hitRule(j)));
  const steps = pattern || varied ? chainSteps(count) : null;
  if (counter) {
    announce("COUNTER");
    tone(180, 780, 0.28, 0.2, "triangle");
    spark(enemy, "#ff467a");
  }
  if (elusive || (!counter && mixActive())) announce(elusive ? moveName() : "混成連撃");
  if (fierce()) {
    announce(parryOnly() ? "回避不可" : "パリィ不可");
    tone(260, 77, 0.43, 0.22, "triangle");
    gameTimer(() => tone(220, 62, 0.4, 0.2, "triangle"), 155);
  }
  for (let j = 0; j < count; j++) {
    draw(
      counter
        ? "カウンター！　回避 Q ／ パリィ E"
        : foeName() +
            "の" +
            moveName() +
            "！" +
            (count > 1 ? "　" + (j + 1) + " / " + count : ""),
    );
    const drainHit = draining() && j === count - 1 && stagger > 0;
    if (drainHit) {
      announce("吸勢斬");
      tone(180, 540, 0.44, 0.13, "triangle");
      draw("命中で敵の体勢回復　◆　回避・パリィで阻止");
    }
    response.classList.toggle("drainHit", drainHit);
    if (varied) {
      main.classList.toggle("fierce", !!rules[j]);
      main.classList.toggle("parryOnly", rules[j] === "parry");
    }
    const beat = pattern && beats[pattern[j]];
    if (steps) {
      $("#rhythm").textContent =
        "第" +
        (j + 1) +
        "撃　" +
        steps.map((x, k) => (k === j ? "【" + x + "】" : x)).join(" ");
      tone(
        pattern?.[j] === "溜" || rules[j] === "parry" ? 170 : 440,
        110,
        0.18,
        0.075,
        "triangle",
      );
    }
    await wait(!j ? 570 : beat ? beat.gap : 270);
    const duration = counter
      ? 980
      : beat
        ? beat.duration
        : j
          ? j === 2
            ? 1070
            : 900
          : [1380, 1190, 1700][t % 3];
    const breaksBefore = stats.breaks;
    const kind = unavoidable ? unavoidable[3] : gald()
      ? ["cleave", "thrust", "dive", "rise"][t % 4]
      : vampire()
        ? j % 2
          ? "sweepCut"
          : "feint"
        : practice ? ["thrust", "sweepCut", "cleave"][j] : foeMotion();
    if (gald()) {
      if (t % 4 === 1) spark(enemy, "#ff691c", 30, 42);
      else tone(92, 38, 0.5, 0.18, "triangle");
    }
    const oldHeat = heat;
    const windup = enemyWindup(kind, unavoidable && !guarding ? 480 : duration, pattern?.[j]);
    windup.pause();
    let result;
    if (unavoidable) {
      if (!reducedMotion.matches) spark(enemy, unavoidable[4]);
      if (guarding) {
        result = await timing(false, duration, windup, false, "guard");
        // An early input ends the ring before the blow lands.
        if (result === "early") {
          windup.playbackRate = 4;
          windup.play();
          await windup.finished;
        }
      } else {
        windup.play();
        await windup.finished;
      }
      sureImpact();
    } else {
      result = await timing(
        false,
        duration,
        windup,
        sweep() && j === count - 1,
        danger() ? "reversal" : rules[j],
        practice?.advanced ? stepNow() === "feint" : !counter && !elusive && (j === 0 || night) && !danger() && !sweep() && rollFeint(),
        counter ? "" : (elusive ?? ""),
      );
    }
    response.classList.remove("drainHit");
    enemy.classList.add("swing");
    gameTimer(() => enemy.classList.remove("swing", "blocked"), 460);
    const departure = getComputedStyle(enemy).transform;
    windup.cancel();
    if (!reducedMotion.matches)
      enemy.animate([{ transform: departure }, { transform: "none" }], {
        duration: 410,
        easing: ease,
      });
    if (result === "guard") return perfectGuard(oldHeat);
    if (
      ["dodge", "jump", "parry", "perfectDodge", "reversal"].includes(result)
    ) {
      steadyRaven(result === "dodge" ? 10 : 20);
      drawRavenStagger();
    }
    if (["parry", "perfectDodge", "reversal"].includes(result)) gainWing();
    if (result === "reversal") {
      impactSound("parry", true);
      announce("反転・断罪");
      spark(hero, "#ff4368");
      mp = Math.min(5, mp + 2);
      charge = Math.min(4, charge + 1);
      await strike(counterPower(skillDamage(3) * 4, guarding), 45, true, true);
      draw("反転成功！　反撃 ×4　MP +2");
    } else if (result === "parry") {
      chain++;
      const perfect = count > 1 && chain === count;
      announce(
        perfect ? spirit() + "返し" : count > 1 ? "PARRY ×" + chain : "PARRY",
      );
      impactSound("parry", true);

      enemy.classList.add("blocked");
      if (katana()) {
        hero.classList.add("catching");
        announce(perfect ? "真剣白刃取り　◆　黒翼返し" : "真剣白刃取り");
      }
      parryFlash(chain, perfect);
      await wait(265);
      hero.classList.remove("catching");
      mp = Math.min(5, mp + 1);
      if (perfect) {
        spark(hero, "#b4aaff");
        tone(230, 1250, 0.49, 0.19);
        main.classList.add("riposte");
      }
      await strike(counterPower(skillDamage(3) * (perfect ? 3 : 1), guarding), 28, perfect, true);
      main.classList.remove("riposte");
      draw(
        perfect
          ? "全段パリィ！　" + spirit() + "返し ×3"
          : "受け流して反撃！　MP +1",
      );
    } else if (result === "jump") {
      await jumpCounter(guarding);
    } else if (result === "dodge" || result === "perfectDodge") {
      chain = 0;
      const exact = result === "perfectDodge";
      const refill = exact && mp < 5;
      if (exact) {
        mp = Math.min(5, mp + 1);
        spark(hero, "#97f9ee");
        if (treasure("clock")) focused = true;
        tone(720, 1250, 0.31);
      }
      announce(exact ? "JUST DODGE" : "DODGE");
      evade();
      tone(570, 68, 0.39);
      noise(1900, 240, 0.42, 0.22);
      draw(
        exact
          ? refill
            ? "ジャスト回避！　MP +1"
            : "ジャスト回避！　MP MAX"
          : "攻撃をかわした！",
      );
    } else {
      chain = 0;
      if (result === "early") announce("早すぎる");
      else if (result === "wrong")
        announce(rules[j] === "parry" ? "回避不可！" : "パリィ不可！");
      else announce(guarding ? "GUARD" : "被弾");
      if (gald() && unavoidable) stats.quakeHit = true;
      const raw = counter
        ? Math.min(Math.ceil(value(0) * 0.2), Math.ceil(damage * 0.4))
        : Math.floor(damage / count) + (j < damage % count ? 1 : 0);
      if (!guarding && raw > 0)
        ravenStagger = Math.min(100, ravenStagger + ravenPressure(count, j));
      const broken = ravenStagger === 100;
      const n = guarding
        ? Math.round(raw * 0.2)
        : broken
          ? Math.round(raw * 1.5)
          : raw;
      drawRavenStagger();
      if (broken) {
        stats.ravenBreaks++;
        announce(playerName() + " BREAK");
        shatter();
        spark(hero, "#ff724d");
        main.classList.add("ravenBroken");
      }
      await hit(enemy, hero, n);
      if (vampire() && n > 0) siphon(n);
      const endured = n >= hp && (enduring || (!revived && !!treasure("phoenix")));
      const lost = endured ? hp - 1 : Math.min(n, hp);
      stats.taken += lost;
      hp -= lost;
      if (endured && !enduring) {
        // The rest of this chain cannot kill either.
        revived = enduring = true;
        const heal = Math.min(
          value(0) - hp,
          Math.ceil((value(0) * treasure("phoenix")) / 100),
        );
        hp += heal;
        announce("不死鳥の羽根");
        spark(hero, "#ffb45e");
        tone(330, 990, 0.7, 0.2, "triangle");
        if (heal) effect(hero, "+" + heal, "#ffcf87");
      }
      if (drainHit && n > 0 && hp)
        recoverEnemy(rare?.id === "shade" ? 35 : 25, "吸勢斬");
      draw(
        (broken ? "体勢崩壊 ×1.5　" : guarding ? "防御　" : "") +
          n +
          " ダメージを受けた",
      );
      if (broken) {
        await wait(470);
        main.classList.remove("ravenBroken");
        ravenStagger = 0;
        drawRavenStagger();
      }
    }
    if (life && j + 1 < count && stats.breaks > breaksBefore) {
      stats.stops++;
      announce("連撃中断");
      draw("ブレイク！ 残り" + (count - j - 1) + "撃を阻止");
      $("#rhythm").hidden = true;
      await wait(550);
      return;
    }
    await wait(pattern && j < count - 1 ? 440 : 750);
    if (!life || !hp) return;
  }
}
buttons.forEach((b, i) => {
  b.disabled = true;
  b.onclick = () => act(i);
});
// Bake a seamless mist texture once. Only composited layers move in battle.
function createWeather() {
  if (reducedMotion.matches) return;
  const sky = $("#sky");
  for (let i = 0; i < 24; i++) {
    const particle = document.createElement("span");
    particle.className = "windParticle";
    particle.style.cssText =
      "--drift:" +
      (-18 + Math.random() * 36) +
      "vw;--lane:" +
      Math.random() * 100 +
      "%;--speed:" +
      (4 + Math.random() * 5) +
      "s;--delay:-" +
      Math.random() * 10 +
      "s";
    sky.append(particle);
  }
  // Rain passes behind the fighters in two depth planes.
  for (let i = 0; i < 2; i++) {
    const layer = document.createElement("div");
    layer.className = "rain " + (i ? "near" : "far");
    const sheet = document.createElement("canvas");
    sheet.width = 320;
    sheet.height = 420;
    const ink = sheet.getContext("2d");
    for (let j = 0; j < (i ? 24 : 46); j++) {
      const x = Math.random() * 320,
        y = Math.random() * 380,
        h = (i ? 15 : 6) + Math.random() * 13;
      const streak = ink.createLinearGradient(x, y, x - h * 0.32, y + h);
      streak.addColorStop(0, "rgba(166,214,237,0)");
      streak.addColorStop(
        1,
        "rgba(194,228,250," + (0.25 + Math.random() * 0.5) + ")",
      );
      ink.strokeStyle = streak;
      ink.lineWidth = i ? 1.35 : 0.85;
      ink.beginPath();
      ink.moveTo(x, y);
      ink.lineTo(x - h * 0.32, y + h);
      ink.stroke();
    }
    layer.style.backgroundImage = "url(" + sheet.toDataURL() + ")";
    sky.append(layer);
  }
  const tile = document.createElement("canvas");
  tile.width = 512;
  tile.height = 128;
  const ctx = tile.getContext("2d");
  for (let i = 0; i < 105; i++) {
    const x = Math.random() * 512,
      y = Math.random() * 128,
      r = 16 + Math.random() * 68;
    for (const wrap of [-512, 0, 512]) {
      const g = ctx.createRadialGradient(x + wrap, y, 0, x + wrap, y, r);
      g.addColorStop(0, "rgba(205,232,246,.29)");
      g.addColorStop(1, "rgba(154,199,220,0)");
      ctx.fillStyle = g;
      ctx.fillRect(x + wrap - r, y - r, r * 2, r * 2);
    }
  }
  const url = "url(" + tile.toDataURL() + ")";
  for (const layer of ["clouds", "mist", "wisps"]) {
    const bank = document.createElement("div");
    bank.className = "weather " + layer;
    bank.style.backgroundImage = url;
    sky.append(bank);
  }
}
createWeather();
for (let j = 0; j < 27; j++) {
  let s = document.createElement("i");
  s.style =
    "left:" +
    Math.random() * 100 +
    "%;animation-delay:-" +
    Math.random() * 6 +
    "s";
  field.append(s);
}
// Render the exposed steel from the tsuba outward, keeping hands and feet fixed.
// The blade is isolated against transparency in these two sprite regions.
async function katanaPose(src, name, x, y, width, height) {
  const body = await pose(src, name);
  const frame = document.createElement("canvas");
  frame.width = body.naturalWidth + (name === "sweepCut" ? 10 : 0);
  frame.height = body.naturalHeight;
  const ctx = frame.getContext("2d");
  ctx.drawImage(body, 0, 0);
  ctx.clearRect(x, y, width, height);
  const grip = name === "sweepCut" ? 28 : 96;
  ctx.translate(x, y + grip);
  ctx.scale(1.09, 1.13);
  ctx.drawImage(body, x, y, width, height, 0, -grip, width, height);
  return pose(frame.toDataURL(), name);
}

async function pose(src, name) {
  const img = new Image();
  img.className = "pose " + name;
  // Safari otherwise leaves the fighter blank until a background decode ends.
  img.decoding = "sync";
  // Decoding every pose here would keep about 170 MB of pixels; warm() prepares them in turn.
  await new Promise((resolve, reject) => {
    img.onload = resolve;
    img.onerror = () => reject(new Error("Could not load pose " + name));
    img.src = src;
  });
  return img;
}
// Decode images one at a time before their first use, so a new move does not wait.
// Do not paint them: that drops Safari to about 10 fps. Never compete with a timed input.
const cold = new Set();
let warming = false;
async function warm(images) {
  // A route or encounter change supersedes pending decodes.
  cold.clear();
  for (const image of images) cold.add(image);
  if (warming) return;
  warming = true;
  for (const image of cold) {
    // Leave the decoder to the cut-in and its follow-up during an ultimate.
    while (cold.has(image) && (input || main.classList.contains("eclipse"))) await wait(100);
    if (!cold.has(image)) continue;
    // The image still decodes when it is painted if this fails.
    await image.decode?.().catch(() => {});
    cold.delete(image);
  }
  warming = false;
}
const heroPoses = () =>
  (wolfPlayer() ? [1, 15, 16, 17] : [3, 4, 7, 8, 10, 11, 12, 13, 14, 21, 22, 23, 24]).map(
    (i) => sprites[i],
  );
// Include poses that replace the first one during the battle.
function foePoses(stage) {
  const [poses, ...downs] = {
    gald: [[18, 19], "gald"],
    duel: wolfPlayer() ? [[3, 4], "raven"] : [[1, 5], "wolf"],
    vesper: [[20], "vesper"],
    boss: [[6, 9], "morglan", "ascended"],
  }[stage];
  // Only the current encounter owns break artwork. Keep the embedded source
  // for replays, but release detached image elements from earlier fights.
  for (const [name, entry] of Object.entries(downPoses)) {
    if (!downs.includes(name)) {
      entry.image = null;
    } else if (!entry.image) {
      const image = new Image();
      image.decoding = "sync";
      image.className = "pose down down-" + name;
      image.src = entry.src;
      entry.image = image;
    }
  }
  return [
    ...poses.map((i) => sprites[i]),
    ...downs.map((name) => downPoses[name].image),
  ];
}

function copyPose(index, name) {
  const img = sprites[index].cloneNode();
  img.className = "pose " + name;
  return img;
}
function wolfIdle() {
  const idle = copyPose(1, "");
  idle.className = "wolfIdle";
  return idle;
}
const ravenGun = $("#gun").src;
function showTitle() {
  if (replay) {
    setMode(replay.originalMode);
    route = replay.originalRoute;
    replay = null;
    routeLabel();
  }
  clearImpacts();
  busy = true;

  delete main.dataset.view;
  main.className = "opening";
  setHeat(0);
  delete main.dataset.encounter;
  delete main.dataset.variant;
  gearLabels();
  displayRank();
  difficultyLabel();
  updateMusic();
  main.classList.toggle("wolfPlayer", wolfPlayer());
  foes[0] = wolfPlayer() ? "レイブン" : "アイン・ウォルフ";
  const wolf = wolfPlayer();
  $("#basicName").textContent = wolf ? "速突き" : "攻撃";
  $("#skillName").textContent = wolf ? "魔角三連斬" : "黒羽斬";
  $("#lowName").textContent = wolf ? "足払い" : "崩し突き";
  $("#pulseName").textContent = wolf ? "断罪乱舞" : "月蝕";
  $("#cut small").textContent = wolf ? "JUDGMENT" : "ECLIPSE";
  $("#wolfGuide").hidden = !wolf;
  for (const [i, name] of [
    [1, wolf ? "速突き" : "通常攻撃"],
    [2, $("#skillName").textContent],
  ]) {
    const row = all("#attributes .attribute")[i];
    row.querySelector("span").textContent = name;
    row.firstElementChild.setAttribute("aria-label", name + "を戻す");
    row.lastElementChild.setAttribute("aria-label", name + "を上げる");
    relics[i - 1][2] = name;
  }
  relics[4][2] = $("#pulseName").textContent;
  $("#fighterName").textContent = playerName();
  hero.setAttribute("aria-label", playerName());
  $("aside meter").setAttribute("aria-label", playerName() + "のHP");
  $("#ravenBreak").setAttribute("aria-label", playerName() + "のブレイク");
  $("#cut").querySelectorAll("img").forEach(img => img.remove());
  $("#gun").src = wolfPlayer() ? sprites[15].src : ravenGun;
  $("#trophies").disabled = false;
  $("#trophies").textContent = "🏆 トロフィー " + trophyCount();
  $("#wolfChoice").setAttribute("aria-pressed", wolfPlayer());
  $("#ravenChoice").setAttribute("aria-pressed", !wolfPlayer());
  $(".subtitle").textContent = wolfPlayer()
    ? "月蝕の橋　／　アイン・ウォルフ"
    : "月蝕の橋";
  hero.replaceChildren(wolfPlayer() ? wolfIdle() : sprites[0]);
  enemy.replaceChildren();
  warm([...heroPoses(), ...foePoses(route[0])]);
  $("#begin").textContent = "戦闘開始";
  $("#begin").disabled = false;
  $("#dojoButton").disabled = false;
  $("#replayButton").disabled = false;
}
function routeLabel() {
  $("#route").textContent = route === fullRoute ? "4連戦　⇄" : "2連戦　⇄";
}
$("#route").onclick = () => {
  route = route === fullRoute ? shortRoute : fullRoute;
  routeLabel();
  if (sprites) warm([...heroPoses(), ...foePoses(route[0])]);
};
routeLabel();
function difficultyLabel() {
  $("#difficulty").textContent = modeName() + "　⇄";
}
$("#difficulty").onclick = () => {
  setMode((mode() + 1) % openModes().length);
  difficultyLabel();
  displayRank();
};
difficultyLabel();
$("#dojoButton").onclick = dojoMenu;
$("#leaveDojo").onclick = () => {
  if (busy || !practice) return;
  const menu = practice.advanced ? advancedMenu : dojoMenu;
  leavePractice();
  menu();
};
$("#begin").onclick = beginCampaign;
function beginCampaign() {
  main.classList.remove("opening");
  enableMusic();
  tone(580, 130, 0.35);
  start(route[0]);
  field.animate([{ opacity: 0.2 }, { opacity: 1 }], 520);
}

Promise.all([
  sprite("@H"),
  pose("@A", "wolf"),
  sprite("@M"),
  pose("@GUARD", "guard"),
  pose("@THRUST", "thrust"),
  pose("@RAPIER", "blow"),
  pose("@CLAW", "blow"),
  pose("@RISE", "rise"),
  pose("@DIVE", "dive"),
  pose("@FIRE", "ascended"),
  pose("@EVADE", "dodge"),
  pose("@PUNCH", "punch"),
  pose("@KICK", "kick"),
  pose("@HORIZONTAL", "sweepCut"),
  pose("@CLEAVE", "cleave"),
  pose("@WLUNGE", "thrust"),
  pose("@WSLASH", "sweepCut"),
  pose("@WSTEP", "dodge"),
  pose("@GOLEM", "monster"),
  pose("@LAVA", "monster"),
  pose("@VAMPIRE", "monster"),
  pose("@IAIREADY", "guard"),
  katanaPose("@IAICUT", "sweepCut", 478, 192, 211, 56),
  katanaPose("@IAIHIGH", "cleave", 324, 0, 296, 107),
  pose("@IAICATCH", "catchBlade"),
])
  .then((x) => {
    sprites = x;
    showTitle();
  })
  .catch((error) => {
    $("#begin").textContent =
      "画像を読み込めませんでした。再読み込みしてください。";
    console.error(error);
  });
