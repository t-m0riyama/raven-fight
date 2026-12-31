// Only completed ranks are eligible. Never overwrite the campaign rank.
const replayPicker = $("#replayPicker");
const replayRank = $("#replayRank");
const replayRange = $("#replayRange");
const replayKey = (difficulty, rank) => modes[difficulty][1] + "-" + rank;

function replayRecord(key) {
  const row = progress.replays?.[key];
  if (row && [row.attempts, row.clears, row.best].every(n => Number.isSafeInteger(n) && n >= 0))
    return row;
  return { attempts: 0, clears: 0, best: 0 };
}

function startReplayRecord() {
  const key = replayKey(mode(), replay.rank);
  if (!progress.replays || typeof progress.replays !== "object" || Array.isArray(progress.replays))
    progress.replays = {};
  replay.score = 0;
  replay.record = progress.replays[key] = replayRecord(key);
  replay.record.attempts++;
  save();
}

function recordReplayScore(score, cleared) {
  replay.score += score;
  const record = replay.record;
  const best = cleared && (!record.clears || replay.score > record.best);
  if (cleared) {
    record.clears++;
    if (best) record.best = replay.score;
    save();
  }
  $("#replayTotal").textContent = "再挑戦　累計 " + replay.score.toLocaleString("ja-JP") +
    " 点" + (best ? "　NEW RECORD" : "");
}

function openReplayPicker(selected = mode(), rank) {
  if (!rank && rankOf(selected) === 1)
    selected = openModes().find(i => rankOf(i) > 1) ?? selected;
  const tabs = $("#replayModes");
  tabs.replaceChildren();
  const limit = () => rankOf(selected) - 1;
  const valid = () => openModes().includes(selected) && limit() > 0 && replayRank.validity.valid;
  function update() {
    const n = replayRank.valueAsNumber;
    $("#playReplay").disabled = !valid();
    const info = $("#replayInfo");
    if (!valid()) {
      info.textContent = "1 ～ " + limit() + " の整数を入力してください";
      return;
    }
    replayRange.value = n;
    const { attempts, clears, best } = replayRecord(replayKey(selected, n));
    info.textContent = (n % 10 === 0 ? "◆ 覇王種出現" : "再挑戦の戦績") +
      "\n挑戦 " + attempts + " 回　制覇 " + clears + " 回\n最高合計 " +
      (clears ? best.toLocaleString("ja-JP") + " 点" : "―");
  }
  function setRank(n) {
    replayRank.value = Math.max(1, Math.min(limit(), n));
    update();
  }
  function select(i, n) {
    selected = i;
    Array.from(tabs.children).forEach((b, j) => b.setAttribute("aria-pressed", j === i));
    $("#replayLimit").textContent = limit()
      ? "到達ランク " + rankOf(i) + "　／　選択 1 ～ " + limit()
      : "この難易度で4連戦を制覇すると解放";
    $("#replayControls").hidden = !limit();
    replayRank.max = replayRange.max = Math.max(1, limit());
    setRank(n ?? limit());
  }
  modes.forEach(([label], i) => {
    const tab = document.createElement("button");
    tab.textContent = label;
    tab.disabled = !openModes().includes(i);
    tab.onclick = () => select(i);
    tabs.append(tab);
  });
  replayRank.oninput = update;
  replayRange.oninput = () => setRank(replayRange.valueAsNumber);
  for (const b of replayPicker.querySelectorAll("[data-step]"))
    b.onclick = () => setRank((replayRank.valueAsNumber || 1) + Number(b.dataset.step));
  $("#cancelReplay").onclick = () => replayPicker.close();
  $("#playReplay").onclick = () => {
    if (!replayPicker.open || !valid()) return;
    replay = { rank: replayRank.valueAsNumber, originalMode: mode(), originalRoute: route };
    replayPicker.close();
    setMode(selected);
    route = fullRoute;
    beginCampaign();
  };
  select(selected, rank);
  replayPicker.showModal();
  replayPicker.scrollTop = 0;
}
$("#replayButton").onclick = () => openReplayPicker();
