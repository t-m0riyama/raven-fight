// Scripted turns use the same commands and timing windows as the campaign.
const lessons = [
  ["strike", "一ノ型　追撃", "初めの一閃", "duel", ["strike", "strike", "strike"]],
  ["read", "二ノ型　回避", "見切りの眼", "duel", ["dodge", "parry"]],
  ["chain", "三ノ型　受け流し", "刃の舞", "duel", ["chain"]],
  ["guard", "四ノ型　完全防御", "鉄壁の構え", "gald", ["guard"]],
  ["turn", "五ノ型　跳躍と反転", "天地一閃", "boss", ["jump", "reversal"]],
  ["break", "六ノ型　崩し", "破砕の心得", "gald", ["break", "hit"]],
  ["shot", "七ノ型　狙撃", "真眼", "vesper", ["shot"]],
  ["moon", "八ノ型　月蝕", "月を纏う者", "boss", ["moon"]],
];
const exams = [
  ["第一試練　ガルド", "gald", ["guard", "break"]],
  ["第二試練　アイン・ウォルフ", "duel", ["dodge", "parry", "chain"]],
  ["第三試練　ヴェスパー", "vesper", ["shot", "hit"]],
  ["最終試練　モルグラン", "boss", ["jump", "reversal", "finish"]],
];
const advancedTrials = {
  mix: ["壱・乱舞の見切り", "千変万化", "橙は回避、紫はパリィ、白はどちらでも可。全3撃をしのぐ"],
  tempo: ["弐・緩急自在", "剣舞の達人", "速と溜の間隔を読み、全3撃をパリィ"],
  feint: ["参・虚実の境", "心眼", "輪が戻った後、再び縮むのを待って回避かパリィ"],
  veil: ["肆・朧月", "闇を見通す者", "輪が消えたら音と敵の動きで回避かパリィ"],
  rush: ["伍・迅雷", "雷光一閃", "輪の急加速に合わせて回避かパリィ"],
};
const trialKeys = Object.keys(advancedTrials);
const trialPassed = key => hasTrophy("dojo-" + key);
const finalReady = () => trialKeys.every(trialPassed);
const finalName = "修羅の五番勝負";
function shuffledTrials() {
  const order = trialKeys.slice();
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}
const practiceAwards = [
  ...lessons.map(([key, name, trophy]) => ["dojo-" + key, trophy, name + "に合格"]),
  ["dojo-master", "月影の剣聖", "卒業試験「月影の試練」に合格"],
  ...trialKeys.map(key => ["dojo-" + key, advancedTrials[key][1], advancedTrials[key][0] + "に合格"]),
  ["dojo-final", "修羅の剣聖", finalName + "に合格"],
  ["dojo-flawless", "無双の境地", finalName + "を判定補助なしで完走"],
];
const practiceTips = {
  ...Object.fromEntries(trialKeys.map(key => [key, advancedTrials[key][2]])),
  strike: "攻撃 → 輪が重なる瞬間に追撃（Space）",
  dodge: "防御 → 橙の輪は回避（Q）",
  parry: "防御 → 紫の輪はパリィ（E）",
  chain: "防御 → 3撃ともパリィ（E）で黒翼返し",
  guard: "必中には防御 → 完全防御（Space）",
  jump: "防御 → 青い薙ぎ払いは跳躍（Space）",
  reversal: "防御 → 赤い大技は反転（R）",
  break: "崩し突き（6）＋追撃で装甲を破壊",
  hit: "ブレイク中に攻撃して威力1.5倍",
  shot: "精密射撃（F）で赤い瞳と金の首飾りを狙う",
  moon: "月蝕（5）を選び、3段とも成功させる",
  finish: "月蝕（5）でとどめ。3段成功を狙おう",
};
let practice = null;
const dojo = document.querySelector("#dojo");
const dojoBody = document.querySelector("#dojoBody");
const failures = new Map();
const stepNow = () => practice.steps[practice.index];
const learned = i => hasTrophy(practiceAwards[i][0]);
const qualified = () => lessons.every((_, i) => learned(i));
function dojoPage(title, advanced = false) {
  $("#dojoTitle").textContent = title;
  dojo.classList.toggle("advanced", advanced);
  dojoBody.replaceChildren();
  dojo.scrollTop = 0;
}
function dojoLine(text, tag = "p", style = "") {
  const el = document.createElement(tag);
  el.textContent = text;
  el.className = style;
  dojoBody.append(el);
  return el;
}
function dojoAction(label, action, style) {
  const button = dojoLine(label, "button", style);
  button.onclick = action;
  return button;
}
function displayDojo() {
  if (!dojo.open) dojo.showModal();
  dojo.scrollTop = 0;
  dojo.querySelector("button:not(:disabled)")?.focus({preventScroll:true});
}
function dojoMenu() {
  dojoPage("月影の修練場");
  dojoLine("修練達成度　" + lessons.filter((_, i) => learned(i)).length + " / 8");
  dojoLine("レイブン固定・強化なし。好きな型から始めよう。");
  lessons.forEach(([, name, trophy], i) => {
    if (i === 0 || i === 4) dojoLine(i ? "第二章　応用修練" : "第一章　基礎修練", "h3");
    const row = dojoAction((learned(i) ? "✓ " : "◇ ") + name, () => brief(i),
      learned(i) ? "lesson passed" : "lesson");
    const mark = document.createElement("small");
    mark.textContent = trophy;
    row.append(mark);
  });
  dojoLine("卒業試験　月影の試練", "h3");
  const unlocked = qualified();
  const stage = unlocked ? (progress.dojoStage || 0) : 0;
  dojoAction(unlocked ? (learned(8) ? "✓ " : "") + exams[stage][0] + "へ" : "全8課題の合格で解放",
    () => brief(8 + stage), "primary").disabled = !unlocked;
  const graduated = trialPassed("master");
  const trialLabel = (trialPassed("final") ? "✓ " : "") + "極伝　修羅の試練";
  dojoAction(graduated ? trialLabel : "極伝　卒業試験の合格で解放",
    advancedMenu, "trial").disabled = !graduated;
  dojoAction("タイトルへ戻る", () => dojo.close());
  displayDojo();
}
function advancedMenu() {
  dojoPage("極伝　修羅の試練", true);
  dojoLine("上級修練　" + trialKeys.filter(trialPassed).length + " / 5", "h3");
  for (const key of trialKeys) {
    const passed = trialPassed(key);
    dojoAction((passed ? "✓ " : "◇ ") + advancedTrials[key][0], () => brief(key),
      passed ? "lesson passed" : "lesson");
  }
  dojoAction((trialPassed("final") ? "✓ " : "") + finalName, () => brief("final"), "primary").disabled = !finalReady();
  if (!finalReady()) dojoLine("上級5課題の合格で五番勝負を解放");
  dojoLine((trialPassed("flawless") ? "🏆 " : "◇ ") + "無双の境地　判定補助なしで五番勝負を完走", "p", "earned");
  dojoAction("修練場に戻る", dojoMenu);
  displayDojo();
}
function practiceSpec(id) {
  if (typeof id === "string") {
    const final = id === "final";
    const steps = final ? trialKeys : ["mix", "tempo"].includes(id) ? [id] : [id, id];
    return { id, advanced: true, final, name: final ? finalName : advancedTrials[id][0],
      enemyId: "duel", steps, index: 0, results: [], assisted: $("#assist").checked };
  }
  const [name, enemyId, steps] = id < 8
    ? [lessons[id][1], lessons[id][3], lessons[id][4]] : exams[id - 8];
  return { id, name, enemyId, steps, index: 0, results: [] };
}
function brief(id) {
  const spec = practiceSpec(id);
  dojoPage(spec.name, spec.advanced);
  dojoLine("通常戦ランク1相当　◆　HP 150");
  dojoLine("装備・習熟・秘宝は無効。判定補助を使っても合格できます。");
  if (spec.advanced) {
    dojoLine("対 アイン・ウォルフ　◆　防御から迎撃");
    dojoLine(spec.final ? "全5技を順不同で1回ずつ。変速三連は全段パリィ。ミスで最初から。" :
      practiceTips[id] + (spec.steps.length === 2 ? "（2回連続）" : ""));
    dojoLine("🏆 " + (spec.final ? "修羅の剣聖" : advancedTrials[id][1]), "p", "earned");
    if (spec.final) dojoLine("判定補助 " + (spec.assisted ? "ON" : "OFF") + "　◆　補助なしで完走すると「無双の境地」");
  } else if (id < 8) dojoLine([
    "白い輪が金の輪に重なったら追撃。3回続けて決めよう。",
    "橙はパリィ不可、紫は回避不可。敵の予告を先に見ておこう。",
    "一撃ごとに輪が出る。全段を受け流すと最後の反撃が3倍になる。",
    "金色の必中は回避できない。防御を選び、輪に合わせれば被害はゼロ。",
    "青と赤は最後の一撃に注目。先に防御すると反撃の威力も上がる。",
    "ガルドの装甲は崩しに弱い。ゲージを100にすると次の攻撃が強くなる。",
    "本体の位置は毎回変わる。射撃はMPを1使い、行動前に撃てる。",
    "奥義ゲージは満タン。月蝕は3回の入力に成功するほど威力が高まる。",
  ][id]);
  else dojoLine("試験 " + (id - 7) + " / 4　◆　失敗してもこの相手から再開");
  if (!spec.advanced) {
    if (id === 0) dojoLine(practiceTips.strike);
    else spec.steps.forEach((step, i) => dojoLine((i + 1) + ". " + practiceTips[step]));
  }
  dojoAction("挑戦する", () => beginPractice(id), "primary");
  dojoAction("一覧へ戻る", spec.advanced ? advancedMenu : dojoMenu);
  displayDojo();
}
function beginPractice(id) {
  if (typeof id === "string") {
    if (!trialPassed("master") || (id === "final" && !finalReady())) return;
  } else if (id >= 8 && !qualified()) return;
  dojo.close();
  practice = { ...practiceSpec(id), mode: mode(), route };
  if (practice.final) practice.steps = shuffledTrials();
  setMode(0);
  route = fullRoute;
  showTitle();
  main.classList.remove("opening");
  main.classList.add("practicing");
  $("#leaveDojo").hidden = false;
  enableMusic();
  start(practice.enemyId);
  if (stepNow() === "shot") formSwarm();
  if (stepNow() === "moon") charge = 4;
  // With armor, 15 + 50 × 1.5 falls short until the follow-up adds 8.
  if (id === 5) stagger = 15;
  // Jump and reversal supply the two remaining charges.
  if (id === 11) charge = 2;
  prepareStep();
}
function leavePractice() {
  setMode(practice.mode);
  route = practice.route;
  practice = null;
  $("#leaveDojo").hidden = true;
  showTitle();
}
function prepareStep() {
  const step = stepNow();
  practice.results = [];
  if (practice.advanced) {
    life = max[w];
    stagger = 0;
  }
  busy = false;
  delete main.dataset.view;
  resetShot();
  t = ({ guard: 1, jump: 2, reversal: 3 })[step] ?? 0;
  forecast();
  draw(practiceTips[step]);
}
function practiceForecast() {
  const step = stepNow();
  unavoidable = step === "guard" ? sureMoves.gald : null;
  guardedTurn = drainTurn = false;
  fierceTurn = ["dodge", "parry"].includes(step) ? step : false;
  rhythm = ["chain", "mix"].includes(step) ? "斬斬斬" : step === "tempo" ? variedRhythm() : null;
  if (step === "mix") mixed = mixedRules();
  if (step === "veil" || step === "rush") elusive = step;
}
function practiceCommand(i) {
  if (practice.advanced) return i === 1;
  if (practice.id >= 8) return true;
  const step = stepNow();
  if (step === "shot") return false;
  if (step === "hit") return [0, 2, 5].includes(i);
  return i === (({ strike: 0, break: 5, moon: 4 })[step] ?? 1);
}
function advancePractice() {
  practice.index++;
  if (practice.index === practice.steps.length) return practiceResult(true);
  prepareStep();
}
function practiceMiss(reason) {
  const advice = {
    early: "少し早い。白い輪がもう少し縮むまで待とう。",
    late: "少し遅い。輪が重なる瞬間を狙おう。",
    wrong: "輪の色に合う操作を選ぼう。",
    dodge: "回避では課題を達成できない。",
    perfectDodge: "ジャスト回避成功。今度は指定の反撃を狙おう。",
    parry: "パリィでは課題を達成できない。",
  };
  practiceResult(false, (advice[reason] || reason || "次はこの手順を試そう。") + "　" + practiceTips[stepNow()]);
}
async function practiceTurn(i, before, previousLife) {
  const step = stepNow();
  const results = practice.results;
  const attack = [0, 2, 4, 5].includes(i);
  if (practice.advanced) {
    practice.assisted ||= $("#assist").checked;
    await enemyTurn(true);
    const bad = results.find(r => r !== "parry" &&
      (step === "tempo" || !["dodge", "perfectDodge"].includes(r)));
    if (bad || results.length !== (rhythm ? 3 : 1)) return practiceMiss(bad);
    return advancePractice();
  }
  if (step === "strike") {
    if (i !== 0 || results[0] !== "strike") return practiceMiss(results[0]);
  } else if (step === "break") {
    if (!armorBroken) return practiceMiss(results.find(r => r !== "strike") || "ブレイクゲージを100にしよう。");
  } else if (step === "hit") {
    if (!attack || before !== 100 || life >= previousLife) return practiceMiss();
  } else if (step === "moon") {
    if (!stats.perfectMoon) return practiceMiss(results.find(r => r !== "pulse"));
  } else if (step === "finish") {
    if (i !== 4 || life) return practiceMiss("防御からの反撃は威力が1.5倍。");
  } else {
    if (step === "shot" || !life || stagger === 100 || (step === "guard" && i !== 1))
      return practiceMiss();
    results.length = 0;
    await enemyTurn(i === 1);
    const expected = step === "chain" ? "parry" : step;
    const bad = results.find(r => r !== expected && !(expected === "dodge" && r === "perfectDodge"));
    if (bad || !hp || results.length !== (step === "chain" ? 3 : 1)) return practiceMiss(bad);
  }
  if (!life && practice.index + 1 < practice.steps.length) return practiceMiss("敵を倒す前に課題を達成しよう。");
  previousSkill = i;
  advancePractice();
}
document.querySelector("#assist").addEventListener("change", event => {
  if (practice?.final && event.target.checked) practice.assisted = true;
});
function advancedResult(pass, message) {
  const { id, name, final, assisted, index } = practice;
  const awards = [id];
  if (final && !assisted && !$("#assist").checked) awards.push("flawless");
  const fresh = pass ? practiceAwards.filter(([key]) =>
    awards.some(a => key === "dojo-" + a) && !hasTrophy(key)) : [];
  if (fresh.length) {
    progress.trophies.push(...fresh.map(([key]) => key));
    save();
  }
  leavePractice();
  dojoPage((pass ? "合格" : "再挑戦") + "　◆　" + name, true);
  for (const [, award] of fresh) dojoLine("🏆 " + award, "p", "earned");
  if (message) dojoLine((final ? "第" + (index + 1) + "手　" : "") + message);
  if (pass && !final) {
    const next = trialKeys.find(key => !trialPassed(key));
    dojoAction(next ? "次の課題へ" : "五番勝負へ", () => brief(next || "final"), "primary");
  }
  dojoAction("もう一度挑戦", () => beginPractice(id));
  dojoAction("上級修練に戻る", advancedMenu);
  displayDojo();
}
function practiceResult(pass, message) {
  if (practice.advanced) return advancedResult(pass, message);
  const { id, name } = practice;
  const awardIndex = id < 8 ? id : 8;
  const fresh = pass && (id < 8 || id === 11) && !learned(awardIndex);
  if (fresh) progress.trophies.push(practiceAwards[awardIndex][0]);
  if (pass && id >= 8) {
    if (id === 11) delete progress.dojoStage;
    else progress.dojoStage = id - 7;
  }
  if (pass) save();
  failures.set(id, pass ? 0 : (failures.get(id) || 0) + 1);
  leavePractice();
  dojoPage(pass ? "合格　◆　" + name : "再挑戦　◆　" + name);
  if (fresh) dojoLine("🏆 " + practiceAwards[awardIndex][1], "p", "earned");
  if (message) dojoLine(message);
  if (failures.get(id) >= 3 && !$("#assist").checked)
    dojoLine("「設定」で「タイミング判定をゆるくする」を試そう。");
  if (pass && id !== 11) {
    const next = id >= 8 ? id + 1 : lessons.findIndex((_, i) => !learned(i));
    dojoAction(next < 0 ? "卒業試験へ" : "次の課題へ",
      () => brief(next < 0 ? 8 + (progress.dojoStage || 0) : next), "primary");
  }
  dojoAction("もう一度挑戦", () => beginPractice(id));
  dojoAction("修練場に戻る", dojoMenu);
  displayDojo();
}
