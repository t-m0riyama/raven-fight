const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)],
  buttons = [...all("nav button"), $("#ultimate")],
  field = $("section"),
  hero = $("#hero"),
  enemy = $("#enemy"),
  modal = $("dialog"),
  wait = (n) => new Promise((r) => setTimeout(r, n));
const foes = ["アイン・ウォルフ", "モルグラン"],
  max = [135, 210],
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
let night = false,
  hits = 1;
const guide = $("#guide");
$("#guideButton").onclick = () => {
  if (!busy || main.classList.contains("opening")) {
    guide.showModal();
    updateMusic();
  }
};
$("#resume").onclick = () => guide.close();
const saveKey = "raven.moonbridge.v1";
const attributes = [
  ["最大HP", 120, 10],
  ["通常攻撃", 24, 2],
  ["黒羽斬", 70, 5],
  ["パリィ反撃", 15, 2],
];
let progress = { rank: 1, spent: [0, 0, 0, 0] };
try {
  const saved = JSON.parse(localStorage.getItem(saveKey));
  if (
    saved &&
    Number.isSafeInteger(saved.rank) &&
    saved.rank >= 1 &&
    Array.isArray(saved.spent) &&
    saved.spent.length === 4 &&
    saved.spent.every((x) => Number.isSafeInteger(x) && x >= 0) &&
    saved.spent.reduce((a, b) => a + b, 0) <= (saved.rank - 1) * 3
  )
    progress = saved;
} catch {}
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
  ["鎚", "破城の指輪", "ブレイク加算", 9],
  ["月", "月蝕の印", "月蝕", 20],
  ["雫", "緋色の小瓶", "秘薬の回復量", 20],
];
let rare = false,
  wings = 0,
  feathers = 0,
  rushed = false,
  rushTap = null;
function rollRare() {
  return Math.random() < 0.08;
}
progress.gold = relics.map((_, i) => progress.gold?.[i] === true);
const relicName = (i) => (progress.gold[i] ? "✦ 金翼・" : "") + relics[i][1];
const relicPower = (i, level, gold) =>
  Math.ceil(relics[i][3] * level * (gold ? 1.5 : 1));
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
const bonus = (i) =>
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
function gearLabels() {
  $("#gear").textContent = "装備　" + equipped();
  $("#wearing").textContent = equipped();
  $("#gear").hidden = progress.equip < 0;
}
function gearCard(i, reward) {
  const [mark, name, description] = relics[i];
  const gold = progress.gold[i] || (reward && rare);
  const level = progress.relics[i] + Number(reward);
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
    " ＋" +
    relicPower(i, level, gold) +
    "　" +
    (progress.mastery[i] === 3
      ? "習得済"
      : "習熟 " + progress.mastery[i] + "/3") +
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
  $("#armory").showModal();
};
$("#closeGear").onclick = () => $("#armory").close();
function rewards(win) {
  $("#loot").hidden = !win;
  const choices = $("#choices");
  choices.replaceChildren();
  if (!win) return;
  $("#lootTitle").textContent = rare
    ? "✦ 金翼装備　威力 ×1.5　◆　1つ選択"
    : "戦利品　◆　1つ選んで装備";
  const pool = relics.map((_, i) => i);
  for (let j = 0; j < 3; j++) {
    const [i] = pool.splice(Math.floor(Math.random() * pool.length), 1);
    choices.append(gearCard(i, true));
  }
}
let stagger = 0,
  awakened = false;
let previousSkill = null,
  partHits = [0, 0, 0];
const brokenPart = (i) => partHits[i] >= 2;
const danger = () => t % 4 === 3 && !brokenPart(0);
const chains = {
  "1-0": ["返し拳", 12],
  "0-2": ["影連斬", 18],
  "2-4": ["紅月蝕", 25],
};
const linkFor = (i) => chains[previousSkill + "-" + i];
const chainPower = (i) => linkFor(i)?.[1] || 0;
const moveName = () =>
  danger()
    ? w
      ? "王の処刑"
      : "死の宣告"
    : awakened
      ? ["獄炎双爪", "灰燼三連", "落日"][t % 3]
      : moves[w][t % 3];
const skillDamage = (i) => value(i) + bonus(i - 1);
const amplified = (n) => (stagger === 100 ? Math.round(n * 1.5) : n);
function gainWing() {
  if (!wings) feathers = Math.min(4, feathers + 1);
}
const wingButton = $("#wing"),
  rushButton = $("#rush"),
  flurry = $("#flurry");
wingButton.onclick = () => {
  if (busy || feathers < 4 || wings) return;
  wings = 3;
  feathers = 0;
  announce("黒翼覚醒");
  if (!reducedMotion.matches)
    for (let i = 0; i < 18; i++) {
      const plume = document.createElement("span");
      plume.className = "plume";
      hero.append(plume);
      plume.animate(
        [
          { transform: "rotate(20deg)" },
          {
            opacity: 0,
            transform:
              "translate(" +
              (Math.random() - 0.5) * 42 +
              "vw,-45vh) rotate(" +
              Math.random() * 420 +
              "deg)",
          },
        ],
        { duration: 950 + i * 30, delay: i * 12 },
      ).onfinish = () => plume.remove();
    }
  spark(hero, "#73edff");
  tone(80, 660, 1.3, 0.23, "triangle");
  draw("黒翼覚醒　◆　3行動の間、攻撃技を強化");
  updateMusic();
};
rushButton.onclick = async () => {
  if (busy || rushed || stagger !== 100) return;
  busy = rushed = true;
  main.dataset.view = "attack";
  draw("Space またはタップで連撃！");
  flurry.hidden = false;
  let count = 0,
    total = 0;
  const duration = $("#assist").checked ? 4000 : 2500;
  const clock = flurry.animate(
    [{ backgroundSize: "100% 100%" }, { backgroundSize: "0% 100%" }],
    duration,
  );
  flurry.textContent = "連打　SPACE　0 / 8";
  await new Promise((resolve) => {
    const timer = setTimeout(resolve, duration);
    rushTap = () => {
      if (count >= 8 || !life) return;
      const amount = Math.min(life, Math.ceil(skillDamage(1) / 6));
      life -= amount;
      total += amount;
      count++;
      bladeTrail(enemy, ["rise", "cleave", "sweepCut"][count % 3], "#7efaff");
      spark(enemy, "#96edff", 28 + Math.random() * 44, 32 + Math.random() * 32);
      impactSound("slash", count === 8, count < 8);
      flurry.textContent = count + " HIT　−" + total;
      draw("ブレイクラッシュ　" + count + " / 8");
      if (count === 8 || !life) {
        clearTimeout(timer);
        resolve();
      }
    };
  });
  rushTap = null;
  clock.cancel();
  flurry.hidden = true;
  announce(count + " HIT　−" + total);
  if (!life) {
    await finishingBlow();
    return end(true);
  }
  if (w && !awakened && life <= max[w] / 2) await awaken();
  delete main.dataset.view;
  busy = false;
  draw("ラッシュ終了　◆　次の攻撃 ×1.5");
};
flurry.onclick = () => rushTap?.();
function updateCombatPanel() {
  main.classList.toggle("wings", wings > 0);
  wingButton.disabled = busy || feathers < 4 || !!wings;
  wingButton.textContent = wings
    ? "黒翼覚醒　残り " + wings
    : feathers === 4
      ? "黒翼覚醒 W"
      : "黒翼　" + "◆".repeat(feathers) + "◇".repeat(4 - feathers);
  rushButton.hidden = busy || rushed || stagger !== 100;
  $("#moonName").textContent = wings ? "終ノ月蝕" : "月蝕";

  const hint = ["黒羽斬 ＋18", "攻撃でHP＋12", "月蝕 ＋25"][previousSkill];
  $("#chainHint").textContent = hint ? "連携　" + hint : "";
  $("#breakFill").style.width = stagger + "%";
  $("#breakLabel").textContent =
    stagger === 100 ? "BREAK  ×1.5" : "BREAK  " + stagger + " / 100";
  main.classList.toggle("broken", stagger === 100);
  buttons[0].querySelector("sub").textContent =
    amplified(skillDamage(1)) + (wings ? " ＋追撃" : "") + " ダメージ ・ MP +1";
  buttons[2].querySelector("sub").textContent =
    amplified(skillDamage(2) + chainPower(2) + (wings ? 30 : 0)) +
    " ダメージ ・ MP −3";
  $("#stock").textContent =
    "HP +" + (50 + bonus(5)) + " ・ 残り " + pots + " 本";
  $("#ultimate span").textContent =
    charge === 4
      ? amplified((wings ? 125 : 80) + bonus(4) + chainPower(4)) +
        "〜" +
        amplified((wings ? 170 : 125) + bonus(4) + chainPower(4))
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
async function finishingBlow() {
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
  $("#finish").textContent = w ? "FINAL BLOW" : "FINISH";
  await wait(reducedMotion.matches ? 940 : 1300);
  main.classList.remove("finishing");
  hero.classList.remove("striking");
}
// Resolve all damage to an enemy here, including counters and finishers.
function enemyEvades(result, roll = Math.random()) {
  return result !== "strike" && stagger < 100 && roll < (w ? 0.08 : 0.15);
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
  announce("MISS");
  draw(foes[w] + "が攻撃をかわした！");
}
async function strike(
  base,
  pressure,
  special = false,
  counter = false,
  motion,
) {
  const boosted = !counter && stagger === 100;
  const amount = boosted ? amplified(base) : base;
  await hit(hero, enemy, amount, special, motion);
  life = Math.max(0, life - amount);
  if (boosted) {
    stagger = 0;
    rushed = false;
  }
  draw($("#log").textContent);
  if (!life) {
    await finishingBlow();
    return;
  }
  if (pressure && !boosted && stagger < 100) {
    stagger = Math.min(
      100,
      stagger + pressure + bonus(3) + (brokenPart(1) && !counter ? 15 : 0),
    );
    if (stagger === 100) {
      draw("体勢崩壊！ 次の攻撃は威力1.5倍");
      announce("BREAK");
      spark(enemy, "#7af7ff");
      shatter();
      tone(950, 100, 0.6, 0.18, "triangle");
      await wait(760);
    }
  }
}

const value = (i, spent = progress.spent) =>
  attributes[i][1] + spent[i] * attributes[i][2];
const points = (spent = progress.spent) =>
  (progress.rank - 1) * 3 - spent.reduce((a, b) => a + b, 0);
function displayRank() {
  $("#rank").textContent = "RANK " + progress.rank;
  $("#training").textContent =
    "ランク " + progress.rank + "　｜　能力強化　" + points() + " pt";
}
const training = $("#level");
let draft;
function train() {
  draft = [...progress.spent];
  $("#levelTitle").textContent = "RANK " + progress.rank + "　能力強化";
  renderDraft();
  training.showModal();
}
function renderDraft() {
  $("#available").textContent = "残り " + points(draft) + " pt";
  $("#confirm").disabled = points() === points(draft);
  all("#attributes .attribute").forEach((row, i) => {
    row.querySelector("output").textContent =
      value(i) +
      (draft[i] !== progress.spent[i] ? " → " + value(i, draft) : "");
    row.firstElementChild.disabled = draft[i] === progress.spent[i];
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
    "　+" +
    step +
    '</span><output></output><button aria-label="' +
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
const shotDamage = () => Math.round(skillDamage(1) * 0.75);
const sweep = () => !danger() && t % 3 === 2;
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
  fired = disarmed = interrupted = false;
}
function aim() {
  if (busy || fired || mp < 1 || guide.open || scope.open) return;
  const canvas = $("#quarry"),
    source = enemy.firstElementChild;
  canvas.width = source.naturalWidth || source.width;
  canvas.height = source.naturalHeight || source.height;
  canvas.getContext("2d").drawImage(source, 0, 0);
  $("#sight").style.setProperty("--ratio", canvas.width / canvas.height);
  const coords = targetMap[awakened ? 2 : w];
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
    (awakened ? "覚醒 " : "") + foes[w] + "　HP " + life + "　／　MP " + mp;
  $("#headEffect").textContent = shotDamage() + " ダメージ";
  $("#bodyEffect").textContent =
    stagger === 100 ? "ブレイク中" : "体勢 ＋" + (35 + bonus(3));
  $("#headName").textContent = w ? "1　王冠" : "1　角";
  $("#partHint").textContent =
    "2発で破壊　◆　" +
    (w ? "王冠" : "角") +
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
  impactSound("shot", true);
  tone(135, 20, 0.42, 0.35, "triangle");
  noise(6500, 110, 0.4, 0.47);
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
    life = Math.max(0, life - amount);
    effect(enemy, "−" + amount, "#ffda8b");
    message = "頭部命中　" + amount + " ダメージ";
  } else if (i === 1) {
    stagger = Math.min(100, stagger + 35 + bonus(3));
    interrupted = stagger === 100;
    message = interrupted
      ? "ブレイク！ 敵の手番を阻止"
      : "胴に命中　ブレイク " + stagger + " / 100";
    if (interrupted) announce("BREAK");
  } else {
    disarmed = true;
    message = "腕に命中　次撃の威力 −40%";
  }
  if (brokenPart(i)) {
    message = [
      (w ? "王冠" : "角") + "破壊　大技封印",
      "胴破壊　体勢＋15",
      "腕破壊　威力−25%",
    ][i];
    announce("部位破壊");
    shatter();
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
async function jumpCounter() {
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
  await strike(skillDamage(1), 32, false, true);
  draw("薙ぎ払いを飛び越えて反撃！");
}

function hitCount() {
  if (danger()) return 1;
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
  damage += 2 * (progress.rank - 1);
  if (rare) damage = Math.round(damage * 1.15);
  if (brokenPart(2)) damage = Math.round(damage * 0.75);
  if (disarmed) damage = Math.round(damage * 0.6);
  aimButton.disabled =
    busy ||
    fired ||
    mp === 0 ||
    partHits.every((_, i) => brokenPart(i) || (i === 1 && stagger === 100));
  aimButton.textContent = fired
    ? "射撃済み"
    : mp === 0
      ? "射撃　MP不足"
      : "◎ 精密射撃 F ・ MP 1";
  $("#wave").textContent =
    (night ? "血月  0" : "BATTLE  0") + (w + 1) + " / 02";
  $("#turn").textContent = "TURN  " + String(t + 1).padStart(2, "0");
  $("#nameplate").textContent =
    (rare ? "✦ 金翼 " : "") + (awakened ? "覚醒 " : "") + foes[w];
  enemy.setAttribute("aria-label", foes[w]);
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
          .map((n, i) => (n === 2 ? [w ? "冠" : "角", "胴", "腕"][i] : ""))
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
  if (interrupted) $("#intent").textContent = "行動阻止";
  updateCombatPanel();
  $("#log").textContent = msg;
  buttons.forEach(
    (b, i) =>
      (b.disabled =
        busy ||
        (i === 2 && mp < 3) ||
        (i === 3 && (!pots || hp === value(0))) ||
        (i === 4 && charge < 4)),
  );
}
// Remove the near-white matte at runtime without modifying the source PNGs.
async function sprite(src) {
  let img = new Image();
  img.src = src;
  await img.decode();
  let c = document.createElement("canvas"),
    ctx = c.getContext("2d");
  c.width = img.width;
  c.height = img.height;
  ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, c.width, c.height);
  let d = data.data;
  for (let i = 0; i < d.length; i += 4)
    d[i + 3] = Math.min(255, (252 - Math.min(d[i], d[i + 1], d[i + 2])) * 3);
  ctx.putImageData(data, 0, 0);
  return c;
}
let sprites;
// Resources carry over to the second encounter. A replay resets all of them.
function start(round) {
  main.classList.toggle("boss", round === 1);
  main.classList.toggle("night", night);
  displayRank();
  gearLabels();
  resetShot();
  rare = rollRare();
  main.classList.toggle("rare", rare);
  if (!round) wings = feathers = 0;
  rushed = false;
  stagger = 0;
  awakened = false;
  main.classList.remove("awakened", "broken");
  max[0] = (night ? 285 : 135) + 24 * (progress.rank - 1);
  max[1] = (night ? 470 : 210) + 36 * (progress.rank - 1);
  previousSkill = null;
  partHits = [0, 0, 0];
  w = round;
  updateMusic();
  t = 0;
  busy = false;
  if (rare) max[w] = Math.ceil(max[w] * 1.2);
  life = max[w];
  if (!w) {
    hp = value(0);
    mp = 2;
    pots = 2;
    charge = 0;
    stats = { strike: 0, dodge: 0, parry: 0, jump: 0, turns: 0 };
  } else hp = Math.min(value(0), hp + 35);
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
  enemy.replaceChildren(sprites[w + 1], sprites[w + 5]);
  if (rare) {
    announce("✦ 金翼の希少種");
    spark(enemy, "#ffda75");
    tone(380, 1320, 1.1, 0.17);
  }
  enemy.animate(
    [
      { opacity: 0.7, transform: "translateX(15%)" },
      { opacity: 1, transform: "none" },
    ],
    650,
  );
  draw(
    night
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
const tracks = {};
let effects, mix;
function updateMusic() {
  if (!audio) return;
  const opening = main.classList.contains("opening");
  const requested = opening ? "title" : w === 1 ? "boss" : "battle";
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
    const volume = guide.open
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
    loadImpact("steel", "@SFX_STEEL").catch(console.error);
    loadImpact("punch", "@SFX_PUNCH").catch(console.error);
    loadImpact("kick", "@SFX_KICK").catch(console.error);
    loadTrack("title", "@THEME").catch(console.error);
    loadTrack("battle", "@SCORE").catch(console.error);
    loadTrack("boss", "@BOSS_TRACK").catch(console.error);
  }
  if (audio.state === "suspended") audio.resume().catch(() => {});
  updateMusic();
}
document.addEventListener("pointerdown", enableMusic);
document.addEventListener("keydown", enableMusic);
document.addEventListener("visibilitychange", updateMusic);
guide.addEventListener("close", updateMusic);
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
// Short contacts in a flurry leave space for the last blade to ring.
function impactSound(kind, heavy = false, short = false) {
  if (muted || !audio) return;
  const blunt = kind === "punch" || kind === "kick";
  const steel = !blunt && kind !== "shot" && kind !== "finish";
  // Reserve sustained steel resonance for clashes and armor breaks.
  const slash = steel && kind !== "parry" && kind !== "break";
  const buffer = impacts[blunt ? kind : slash ? "punch" : "steel"];
  if (slash) {
    noise(4700, 340, short ? 0.115 : 0.235, short ? 0.46 : 0.78, true);
    noise(1250, 155, 0.19, short ? 0.28 : 0.49, true);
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
    gain.gain.setValueAtTime(short ? 0.44 : heavy ? 1.2 : 1, now);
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
        blunt ? 0.24 : 0.18,
      );
    if (!buffer || kind === "shot" || kind === "finish")
      noise(1400, 90, 0.35, 0.73, true);
  }
}
function shatter() {
  impactSound("break", true);
  for (let i = 0; i < 5; i++)
    setTimeout(() => {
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
function spark(target, color, x = 50, y = 45) {
  for (let j = 0; j < 22; j++) {
    const dot = document.createElement("div");
    dot.style =
      "position:absolute;top:" +
      y +
      "%;left:" +
      x +
      "%;width:28px;height:2px;background:white;box-shadow:0 0 7px 2px " +
      color;
    target.append(dot);
    const angle = Math.random() * 360;
    dot.animate(
      [0, 1].map((k) => ({
        transform:
          "rotate(" +
          angle +
          "deg) translateX(" +
          k * (40 + Math.random() * 165) +
          "px) scaleX(" +
          (1 - k) +
          ")",
        opacity: 1 - k,
      })),
      300 + Math.random() * 350,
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
const playerMotion = ravenPicker(),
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
  const animation = pose.animate(fades, duration);
  hero.querySelector(".guard").animate(
    fades.map((f) => ({ ...f, opacity: 1 - f.opacity })),
    duration,
  );
  return animation;
}
function attackPose(kind, special) {
  const move = swings[kind];
  const duration = move.delay + (special ? 675 : 455);
  const impact = move.delay / duration;
  hero.dataset.motion = kind;
  hero.classList.add("striking");
  const release = () => {
    if (!main.classList.contains("finishing"))
      hero.classList.remove("striking");
  };
  if (reducedMotion.matches) {
    setTimeout(release, duration);
    return;
  }
  const hold = impact + (special ? 310 : 95) / duration;
  const pose = hero.querySelector("." + kind);
  for (let i = 1; i <= (wings ? 6 : 3); i++)
    setTimeout(
      () => {
        if (!hero.classList.contains("striking")) return;
        const ghost = pose.cloneNode();
        ghost.classList.add("echo");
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
      move.delay * (0.48 + (0.48 * i) / (wings ? 6 : 3)),
    );
  const blend = poseBlend(kind, duration, impact * 0.93, hold + 0.06);
  blend.onfinish = release;
  const [load, contact, follow] = move.paths;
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
function enemyWindup(kind, duration) {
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
          { transform: prep, offset: 0.76, easing: "ease-in" },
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
async function hit(a, b, n, special = false, motion) {
  const kind = motion ?? (a === hero ? playerMotion() : enemy.dataset.motion);
  const move = swings[kind];
  if (a === hero) attackPose(kind, special);
  const melee = kind === "kick" || kind === "punch";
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
  if (cut) {
    noise(5200, 640, 0.22, 0.31, true);
    noise(1420, 130, 0.38, 0.6, true);
  }
  impactSound(kind, special || n >= (a === hero ? life : hp));
  if (!reducedMotion.matches && a === hero) {
    const freeze = hero
      .getAnimations({ subtree: true })
      .filter(
        (a) =>
          a.playState === "running" && a.effect.getTiming().iterations === 1,
      );
    freeze.forEach((a) => a.pause());
    await wait(special || n >= life ? 80 : 38);
    freeze.forEach((a) => {
      if (a.playState === "paused") a.play();
    });
  }
  impactCamera(kind, a === hero, special);
  const color = special ? "#68cfff" : a === hero ? "#ffcb78" : "#ff6233";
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
  for (let j = 0; j < (special ? (wings ? 8 : 5) : melee ? 0 : 1); j++) {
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
          (j ? (j % 2 ? 32 : -32) : move.angle * (a === hero ? 1 : -1)) +
          "deg) scaleX(" +
          k +
          ")",
      })),
      260,
    ).onfinish = () => line.remove();
    if (j > 0) {
      const last = j === (wings ? 7 : 4);
      impactSound(melee ? kind : "slash", last, !last);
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
  effect(b, "−" + n, "white");
}
function answer(action) {
  if (input) input(action);
}
for (const b of all("#response button")) {
  b.onpointerdown = (e) => {
    if (e.button === 0) {
      e.preventDefault();
      answer(b.dataset.action);
    }
  };
  b.onclick = (e) => {
    if (e.detail === 0) answer(b.dataset.action);
  };
}
document.addEventListener("keydown", (e) => {
  if (
    e.repeat ||
    modal.open ||
    guide.open ||
    training.open ||
    $("#armory").open ||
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
      Space: response.classList.contains("pulse")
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
      answer(action);
    }
  } else if (!busy && /^[1-5]$/.test(e.key)) buttons[Number(e.key) - 1].click();
});
function timing(attack, duration, windup = null, canJump = false, mode = "") {
  // Judge the ring the player actually saw, even if rendering briefly stalls.
  let previous = performance.now(),
    remaining = duration;
  const assist = $("#assist").checked ? 1.65 : 1;
  const windowMs = mode === "pulse" ? 185 : 125;
  response.hidden = false;
  response.classList.toggle("sweep", canJump);
  main.classList.toggle("sweeping", canJump);
  response.classList.toggle("pulse", mode === "pulse");
  response.classList.toggle("reversal", mode === "reversal");
  const allowed = mode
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
  if (mode === "reversal")
    $("#hint").textContent = "回避・パリィ不可　◆　赤い輪で反転！";
  if (mode === "pulse") $("#hint").textContent = $("#log").textContent;
  return new Promise((resolve) => {
    let frame;
    function finish(result) {
      cancelAnimationFrame(frame);
      input = null;
      response.hidden = true;
      main.classList.remove("sweeping");
      if (!mode && allowed.includes(result)) {
        stats[result]++;
        charge = Math.min(4, charge + 1);
      }
      resolve(
        result === "dodge" && Math.abs(remaining) <= 80
          ? "perfectDodge"
          : result,
      );
    }
    input = (action) => {
      if (!allowed.includes(action)) return;
      const error = -remaining;
      const tolerance = {
        strike: 185,
        dodge: 300,
        parry: 125,
        jump: 175,
        pulse: windowMs,
        reversal: 125,
      }[action];
      finish(
        Math.abs(error) <= tolerance ? action : error < 0 ? "early" : "late",
      );
    };
    function tick() {
      const now = performance.now();
      remaining -= Math.min(48, now - previous) / assist;
      previous = now;
      if (windup) windup.currentTime = Math.min(duration, duration - remaining);
      ring.style.setProperty("--size", Math.max(0.4, 1 + remaining * 0.00063));
      ring.classList.toggle("ready", Math.abs(remaining) <= windowMs);
      if (!attack && remaining < 180) enemy.classList.add("swing");
      const cue =
        remaining > windowMs
          ? "構え"
          : remaining >= -windowMs
            ? "今！"
            : mode === "reversal"
              ? "遅い"
              : mode === "pulse"
                ? "月蝕"
                : attack
                  ? "追撃"
                  : "回避";
      if (ring.textContent !== cue) ring.textContent = cue;
      ring.style.color = remaining > windowMs ? "white" : "#ffd979";
      if (remaining < windowMs && !ring.dataset.cue) {
        if (mode === "pulse") tone(480, 480, 0.075, 0.07);
        else tone(1080, 880, 0.16);
        ring.dataset.cue = "yes";
      }
      if (remaining < (mode === "reversal" ? -125 : attack ? -185 : -300))
        finish("late");
      else frame = requestAnimationFrame(tick);
    }
    delete ring.dataset.cue;
    tick();
  });
}
async function end(win) {
  const next = win && !w;
  const fallen = win ? enemy : hero;
  await fallen.animate(
    [
      { opacity: 1 },
      { opacity: 0, filter: "blur(14px)", transform: "translateY(12%)" },
    ],
    { duration: 640, fill: "forwards" },
  ).finished;
  $("h1").textContent = win ? (next ? "第一戦 勝利" : "完全勝利") : "敗北";
  $("dialog p").textContent = next
    ? "HPを35回復してモルグランに挑みます"
    : win
      ? "レイブンは月蝕の橋を守り抜いた。"
      : "レイブンは力尽きた。";
  $("#stats").textContent =
    stats.turns +
    " ターン　追撃 " +
    stats.strike +
    "　回避 " +
    stats.dodge +
    "　パリィ " +
    stats.parry +
    "　跳躍 " +
    stats.jump;
  $("#upgrade").hidden = !(win && !next);
  if (win && !next) {
    progress.rank++;
    save();
    $("dialog p").textContent =
      "RANK " + (progress.rank - 1) + " → " + progress.rank + "　＋3 pt";
    $("#upgrade").textContent = "能力強化　残り " + points() + " pt";
  }
  $("#hard").hidden = next || (!win && !night);
  $("#hard").textContent = night ? "通常戦に戻る" : "高難度「血月」に挑む";
  $("#hard").onclick = () => {
    night = !night;
    $("#again").click();
  };
  $("#again").textContent = next
    ? "次の戦いへ"
    : night
      ? "血月で再戦"
      : "最初から再戦";
  if (win && !next)
    $("#again").textContent =
      "ランク " + progress.rank + " へ" + (night ? "（血月）" : "");
  if (night && win && !next) $("h1").textContent = "血月　踏破";
  $("#again").onclick = () => {
    modal.close();

    updateMusic();
    fallen.getAnimations().forEach((a) => a.cancel());
    delete main.dataset.view;
    start(next ? 1 : 0);
  };
  $("#home").onclick = () => {
    modal.close();
    fallen.getAnimations().forEach((a) => a.cancel());
    showTitle();
  };
  learn(win);
  rewards(win);
  modal.showModal();
  modal.scrollTop = 0;
  updateMusic();
}
function pulseSound(result, index) {
  if (result === "pulse") {
    const hz = [740, 930, 1175][index];
    tone(hz, hz, 0.52, 0.19);
    tone(hz * 2.01, hz * 2, 0.29, 0.065);
  } else if (result === "early") {
    tone(205, 165, 0.16, 0.23, "triangle");
    setTimeout(() => tone(205, 165, 0.16, 0.23, "triangle"), 110);
  } else tone(365, 86, 0.54, 0.24, "triangle");
}
function pulseComplete() {
  for (const [i, hz] of [880, 1175, 1760].entries())
    setTimeout(() => tone(hz, hz, 0.75, 0.13), i * 72);
}
async function eclipse() {
  charge = 0;
  main.classList.add("eclipse");
  $("#cutName").textContent = wings ? "終ノ月蝕" : "月蝕";
  const cut = $("#cut");
  if (!cut.querySelector("img")) cut.prepend(sprites[3].cloneNode());
  cut.hidden = false;
  tone(84, 420, 1.2, 0.2, "triangle");
  await cut.animate(
    [
      { opacity: 0 },
      { opacity: 1, offset: 0.13 },
      { opacity: 1, offset: 0.82 },
      { opacity: 0 },
    ],
    1100,
  ).finished;
  cut.hidden = true;
  for (let k = 0; k < 32; k++) {
    const feather = document.createElement("div");
    feather.style =
      "position:absolute;top:" +
      Math.random() * 90 +
      "%;left:-10%;height:12px;width:68px;background:linear-gradient(#060514 44%,#937791 50%,#140c28 57%);border-radius:100% 0;box-shadow:0 0 6px #e4d5ff;z-index:2";
    field.append(feather);
    feather.animate(
      [
        { transform: "rotate(30deg)" },
        {
          transform:
            "translate(125vw,-15vh) rotate(" + Math.random() * 360 + "deg)",
        },
      ],
      { duration: 500 + Math.random() * 400, delay: k * 14 },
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
  const name = wings ? "終ノ月蝕" : "月蝕";
  let success = 0;
  for (const [i, time] of [1200, 1020, 860].entries()) {
    draw("「今！」でSpace または月蝕をタップ");
    const result = await timing(true, time, null, false, "pulse");
    const ok = result === "pulse";
    const label = ok ? "成功" : result === "early" ? "早い" : "遅い";
    if (ok) {
      success++;
      bladeTrail(enemy, ["rise", "dive", "sweepCut"][i], "#a7ccff");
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
      ? "成功！　威力 ＋15"
      : result === "early"
        ? "少し早い！　次は輪が重なるまで待とう"
        : "遅い！　次はもう少し早く";
    await wait(460);
    delete response.dataset.judgment;
  }
  const amount = (wings ? 125 : 80) + 15 * success + bonus(4) + chainPower(4);
  if (success === 3) pulseComplete();
  response.dataset.judgment = "summary";
  ring.textContent = success === 3 ? "全段成功！" : "威力 ＋" + success * 15;
  $("#hint").textContent =
    (success === 3 ? "皆既月蝕" : name) + "　総ダメージ " + amplified(amount);
  await wait(1000);
  response.hidden = true;

  delete response.dataset.judgment;
  const finalMotion = wings ? "dive" : "cleave";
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
  await strike(amount, 25, true, false, finalMotion);
  main.classList.remove("eclipse");
}
async function act(i) {
  if (busy || guide.open || scope.open || buttons[i].disabled) return;
  busy = true;
  stats.turns++;

  updateMusic();
  tone(590, 280, 0.15);
  main.dataset.view = i === 0 || i === 2 || i === 4 ? "attack" : "guard";
  draw(
    [
      "攻撃　◆　追撃の構え",
      "レイブンは身を守っている",
      "秘技　◆　黒羽斬",
      "秘薬を使った",
      "秘奥義　◆　月蝕",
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
  const before = stagger;
  if (i === 4) await eclipse();
  else if (i === 3) {
    pots--;
    effect(hero, "+" + Math.min(50 + bonus(5), value(0) - hp), "#89ffcd");
    hp = Math.min(value(0), hp + 50 + bonus(5));
    tone(230, 940, 0.68);
  } else {
    mp = Math.min(5, mp + [1, 2, -3][i]);
    if (i !== 1) {
      await wait(490);
      const result = await timing(true, 1200);
      let n = skillDamage(i ? 2 : 1) + (i === 2 ? chainPower(2) : 0);
      if (result === "strike") {
        gainWing();
        announce("PERFECT");
        n += i ? 24 : 10;
      } else if (result === "early") announce("早すぎる");
      if (wings && i === 2) n += 30;
      const motion = i === 2 ? blackFeatherMotion() : playerMotion();
      const evaded = enemyEvades(result);
      if (evaded) await miss(motion, i === 2);
      else
        await strike(
          n,
          (i ? 42 : 34) + (result === "strike" ? 8 : 0),
          i === 2,
          false,
          motion,
        );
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
  draw($("#log").textContent);
  await wait(760);
  if (wings) {
    wings--;
    updateMusic();
    draw($("#log").textContent);
  }
  if (!life) return end(true);
  if (w && !awakened && life <= max[w] / 2) await awaken();
  const skipped = interrupted || (before < 100 && stagger === 100);
  if (!skipped) await enemyTurn(i === 1);
  if (!life || !hp) return end(!life);
  if (w && !awakened && life <= max[w] / 2) await awaken();
  delete main.dataset.view;
  previousSkill = i;
  if (!skipped) t++;
  resetShot();
  busy = false;
  const upcoming = hitCount();
  draw(
    stagger === 100
      ? (skipped ? "敵の行動を阻止！　" : "") + "次の攻撃 ×1.5"
      : danger()
        ? "赤い大技！　反転 R で迎撃、または防御で軽減"
        : charge === 4
          ? "秘奥義「月蝕」が発動可能です"
          : upcoming > 1
            ? upcoming + "連撃に備えよう"
            : t % 3 === 2
              ? "薙ぎ払い！ 青い合図で跳躍反撃"
              : "コマンドを選択してください",
  );
}
async function enemyTurn(guarding) {
  main.dataset.view = "defend";
  let chain = 0;
  const count = hits;
  for (let j = 0; j < count; j++) {
    draw(
      foes[w] +
        "の" +
        moveName() +
        "！" +
        (count > 1 ? "　" + (j + 1) + " / " + count : ""),
    );
    await wait(j ? 270 : 570);
    const duration = j ? (j === 2 ? 1070 : 900) : [1380, 1190, 1700][t % 3];
    const windup = enemyWindup(foeMotion(), duration);
    windup.pause();
    const result = await timing(
      false,
      duration,
      windup,
      sweep() && j === count - 1,
      danger() ? "reversal" : "",
    );
    enemy.classList.add("swing");
    setTimeout(() => enemy.classList.remove("swing", "blocked"), 460);
    const departure = getComputedStyle(enemy).transform;
    windup.cancel();
    if (!reducedMotion.matches)
      enemy.animate([{ transform: departure }, { transform: "none" }], {
        duration: 410,
        easing: ease,
      });
    if (["parry", "perfectDodge", "reversal"].includes(result)) gainWing();
    if (result === "reversal") {
      impactSound("parry", true);
      announce("反転・断罪");
      spark(hero, "#ff4368");
      mp = Math.min(5, mp + 2);
      charge = Math.min(4, charge + 1);
      await strike(skillDamage(3) * 4, 45, true, true);
      draw("反転成功！　反撃 ×4　MP +2");
    } else if (result === "parry") {
      chain++;
      const perfect = count > 1 && chain === count;
      announce(perfect ? "黒翼返し" : count > 1 ? "PARRY ×" + chain : "PARRY");
      impactSound("parry", true);

      enemy.classList.add("blocked");
      spark(hero, "#ffe597", 69, 39);
      await wait(265);
      mp = Math.min(5, mp + 1);
      if (perfect) {
        spark(hero, "#b4aaff");
        tone(230, 1250, 0.49, 0.19);
        main.classList.add("riposte");
      }
      await strike(skillDamage(3) * (perfect ? 3 : 1), 28, perfect, true);
      main.classList.remove("riposte");
      draw(perfect ? "全段パリィ！　黒翼返し ×3" : "受け流して反撃！　MP +1");
    } else if (result === "jump") {
      await jumpCounter();
    } else if (result === "dodge" || result === "perfectDodge") {
      chain = 0;
      const exact = result === "perfectDodge";
      const refill = exact && mp < 5;
      if (exact) {
        mp = Math.min(5, mp + 1);
        spark(hero, "#97f9ee");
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
      else announce(guarding ? "GUARD" : "被弾");
      const raw = Math.floor(damage / count) + (j < damage % count ? 1 : 0);
      const n = guarding ? Math.round(raw * 0.2) : raw;
      await hit(enemy, hero, n);
      hp = Math.max(0, hp - n);
      draw((guarding ? "防御　" : "") + n + " ダメージを受けた");
    }
    await wait(750);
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
async function pose(src, name) {
  const img = new Image();
  img.className = "pose " + name;
  img.src = src;
  await img.decode();
  return img;
}
function showTitle() {
  busy = true;

  night = false;
  delete main.dataset.view;
  main.className = "opening";
  gearLabels();
  displayRank();
  updateMusic();
  hero.replaceChildren(sprites[0]);
  enemy.replaceChildren();
  $("#begin").textContent = "戦闘開始";
  $("#begin").disabled = false;
}
$("#begin").onclick = () => {
  main.classList.remove("opening");
  enableMusic();
  tone(580, 130, 0.35);
  start(0);
  field.animate([{ opacity: 0.2 }, { opacity: 1 }], 520);
};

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
