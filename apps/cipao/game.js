/* 词泡 — vertical shmup over the CET-6 bank. Classic script, also require()-able. */
(function (root) {
  const FONT = 'ui-sans-serif, system-ui, "PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif';
  const SAVE_KEY = "cet6-plane-v5";
  const FAIL_LIMIT = 4;

  function neighborCoords(row, col) {
    const odd = row % 2 === 1;
    const deltas = odd
      ? [[0, 1], [0, -1], [-1, 1], [-1, 0], [1, 1], [1, 0]]
      : [[0, 1], [0, -1], [-1, 0], [-1, -1], [1, 0], [1, -1]];
    return deltas.map(([dr, dc]) => ({ row: row + dr, col: col + dc }));
  }

  function gloss(meaning) {
    const raw = String(meaning || "").trim();
    if (!raw) return "（无释义）";
    const line = raw.split(/\n+/)[0].trim();
    const body = line.replace(/^(n|vt|vi|v|adj|adv|prep|conj|pron|abbr|num|art|aux|int|pl|a)\.\s*/i, "").trim();
    const text = (body || raw).replace(/\s+/g, "");
    return text.length > 24 ? text.slice(0, 23) + "…" : text;
  }

  function ipa(text) {
    const s = String(text || "").trim();
    if (!s) return "";
    return s.replace(/^\[/, "").replace(/\]$/, "");
  }

  function cellKey(row, col) {
    return row + "," + col;
  }

  function findFloating(bubbles) {
    const map = new Map();
    for (const b of bubbles) map.set(cellKey(b.row, b.col), b);
    const seen = new Set();
    const q = [];
    for (const b of bubbles) {
      if (b.row === 0) {
        seen.add(b);
        q.push(b);
      }
    }
    while (q.length) {
      const b = q.pop();
      for (const n of neighborCoords(b.row, b.col)) {
        const o = map.get(cellKey(n.row, n.col));
        if (o && !seen.has(o)) {
          seen.add(o);
          q.push(o);
        }
      }
    }
    return bubbles.filter((b) => !seen.has(b));
  }

  function shuffle(list, rng) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const t = a[i];
      a[i] = a[j];
      a[j] = t;
    }
    return a;
  }

  const api = { neighborCoords, gloss, ipa, findFloating, cellKey, shuffle, SAVE_KEY };
  if (typeof module !== "undefined" && module.exports) module.exports = api;

  if (typeof document === "undefined") return;

  const words = (root.CET6_WORDS || []).map((w, i) => ({
    i,
    w: w.w,
    uk: w.uk || "",
    us: w.us || "",
    m: w.m || "",
    g: gloss(w.m),
  }));

  const canvas = document.getElementById("c");
  const ctx = canvas.getContext("2d");
  const elGloss = document.getElementById("gloss");
  const elUk = document.getElementById("uk");
  const elUs = document.getElementById("us");
  const elRound = document.getElementById("round");
  const elTotal = document.getElementById("total");
  const elMiss = document.getElementById("miss");
  const elHint = document.getElementById("hint");
  const elOver = document.getElementById("over");
  const elOverN = document.getElementById("over-n");
  const elOverT = document.getElementById("over-t");
  const elSpeak = document.getElementById("speak");
  const elAccent = document.getElementById("accent");
  const elAgain = document.getElementById("again");
  const elMute = document.getElementById("mute");
  const elGate = document.getElementById("gate");
  const elWho = document.getElementById("who");
  const elNameList = document.getElementById("name-list");
  const elNameForm = document.getElementById("name-form");
  const elNameInput = document.getElementById("name-input");
  const elGateNote = document.getElementById("gate-note");
  const elGateContinue = document.getElementById("gate-continue");
  const elPause = document.getElementById("pause");
  const elExit = document.getElementById("exit");
  const elOverExit = document.getElementById("over-exit");
  const elClear = document.getElementById("gate-clear");
  const elClearAsk = document.getElementById("gate-clear-ask");
  const elClearRow = document.getElementById("gate-clear-row");
  const elMode = document.getElementById("mode");
  const elSheet = document.getElementById("sheet");
  const elReward = document.getElementById("reward");
  const elRewardEn = document.getElementById("reward-en");
  const elRewardZh = document.getElementById("reward-zh");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const PROFILE_INDEX = "cet6-plane-names";
  let save = freshSave();
  let profileName = "";
  let gateOpen = false;
  let userPaused = false;
  let roundLeft = false;
  let clearArmed = false;
  let pendingLegacy = null;
  let W = 360;
  let H = 640;
  let dpr = 1;
  let boardKey = "pos:n";
  let active = [];
  let dir = save.dir === "en" ? "en" : "zh";
  let accent = save.accent || "us";
  let muted = !!save.muted;
  let sheetOpen = false;
  let phase = "play";
  let target = null;
  let planes = [];
  let bullets = [];
  let particles = [];
  let promptCount = 0;
  let roundPops = 0;
  let fails = 0;
  let player = { x: 180, y: 560 };
  let keys = { left: false, right: false };
  let pointerX = null;
  let fireCool = 0;
  let rewardTimer = 0;
  let audioCtx = null;
  let stingNodes = [];
  let raf = 0;
  let lastTs = 0;
  let seq = 1;

  function freshSave(extra) {
    return {
      v: 5,
      mode: "pos:n",
      dir: "zh",
      boards: {},
      memory: {},
      seq: 0,
      seen: new Set(),
      accent: "us",
      muted: false,
      ...(extra || {}),
    };
  }

  function readSave(key) {
    try { return JSON.parse(localStorage.getItem(key) || "null"); }
    catch (e) { return null; }
  }

  function fromRaw(raw) {
    if (!raw || typeof raw !== "object") return null;
    return freshSave({
      mode: raw.mode || "pos:n",
      dir: raw.dir === "en" ? "en" : "zh",
      boards: raw.boards && typeof raw.boards === "object" ? raw.boards : {},
      memory: raw.memory && typeof raw.memory === "object" ? raw.memory : {},
      seq: raw.seq | 0,
      seen: new Set(raw.seen || []),
      accent: raw.accent === "uk" ? "uk" : "us",
      muted: !!raw.muted,
    });
  }

  function legacySave() {
    const raw = readSave(SAVE_KEY);
    if (raw && raw.v === 5 && !raw.migratedTo && raw.boards) return fromRaw(raw);
    const older = readSave("cet6-bubble-v4") || readSave("cet6-bubble-v3") || readSave("cet6-bubble-v2") || readSave("cet6-bubble-v1");
    if (older && (older.boards || Array.isArray(older.popped))) {
      const memory = {};
      const now = Date.now();
      for (const w of older.popped || []) {
        memory[w] = { stage: 1, dueAt: now, dueSeq: 0, hits: 1, misses: 0 };
      }
      return freshSave({
        mode: older.mode || "pos:n",
        dir: older.dir === "en" ? "en" : "zh",
        boards: older.boards || {},
        memory,
        seq: older.seq | 0,
        seen: new Set(older.seen || older.popped || []),
        accent: older.accent === "uk" ? "uk" : "us",
        muted: !!older.muted,
      });
    }
    return null;
  }

  function profileKey(name) {
    return "cet6-plane-p:" + name;
  }

  function cleanName(raw) {
    return String(raw || "").replace(/\s+/g, " ").trim().slice(0, 16);
  }

  function readIndex() {
    const raw = readSave(PROFILE_INDEX);
    if (!raw || !Array.isArray(raw.names)) return { v: 1, current: "", names: [], migrated: false };
    return {
      v: 1,
      current: typeof raw.current === "string" ? raw.current : "",
      names: raw.names.filter((n) => typeof n === "string" && n),
      migrated: !!raw.migrated,
    };
  }

  function writeIndex(index) {
    localStorage.setItem(PROFILE_INDEX, JSON.stringify({
      v: 1,
      current: index.current || "",
      names: index.names,
      migrated: !!index.migrated,
    }));
  }

  function stampLegacy(name) {
    const raw = readSave(SAVE_KEY);
    if (raw && typeof raw === "object") {
      raw.migratedTo = name;
      try { localStorage.setItem(SAVE_KEY, JSON.stringify(raw)); }
      catch (e) { /* ignore quota */ }
    }
  }

  function applyProfile(next) {
    save = next || freshSave();
    dir = save.dir === "en" ? "en" : "zh";
    accent = save.accent === "uk" ? "uk" : "us";
    muted = !!save.muted;
  }

  function renderWho() {
    if (!elWho) return;
    elWho.hidden = !profileName;
    elWho.textContent = profileName ? profileName + " · 换人" : "换人";
  }

  function hideGate() {
    gateOpen = false;
    if (elGate) elGate.hidden = true;
  }

  function showGate(note) {
    gateOpen = true;
    clearArmed = false;
    const index = readIndex();
    if (elNameList) {
      elNameList.replaceChildren();
      for (const name of index.names) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "chip" + (name === profileName ? " on" : "");
        btn.textContent = name;
        btn.addEventListener("click", () => chooseExisting(name));
        elNameList.appendChild(btn);
      }
    }
    if (elGateNote) {
      if (note) elGateNote.textContent = note;
      else if (pendingLegacy && !index.names.length) {
        elGateNote.textContent = "这台浏览器里已有的进度，会记到你写下的第一个名字下。没有账号，只留在本地。";
      } else if (index.names.length) {
        elGateNote.textContent = "点一个名字接着打，或再写一个新的。各自的进度分开记，只留在这台浏览器里。";
      } else {
        elGateNote.textContent = "写一个名字就开始。进度只留在这台浏览器里，没有账号。";
      }
    }
    if (elGateContinue) elGateContinue.hidden = !profileName;
    renderClear();
    if (elNameInput) elNameInput.value = "";
    if (elGate) elGate.hidden = false;
  }

  function renderClear() {
    const named = !!profileName;
    if (elClear) {
      elClear.hidden = !named || clearArmed;
      elClear.textContent = profileName ? "清空「" + profileName + "」的记录" : "清空这个名字的记录";
    }
    if (elClearAsk) {
      elClearAsk.hidden = !clearArmed;
      elClearAsk.textContent = clearArmed && profileName
        ? "清空「" + profileName + "」的学习记录，并重新开始？其他名字不受影响。"
        : "";
    }
    if (elClearRow) elClearRow.hidden = !clearArmed;
  }

  function renderPause() {
    if (!elPause) return;
    elPause.textContent = userPaused ? "继续" : "暂停";
    elPause.setAttribute("aria-pressed", userPaused ? "true" : "false");
    if (userPaused && elHint) elHint.textContent = "已暂停。";
    else if (!userPaused && target) renderDock();
  }

  function togglePause() {
    if (gateOpen || phase === "over" || !profileName) return;
    userPaused = !userPaused;
    if (userPaused) {
      keys.left = false;
      keys.right = false;
      pointerX = null;
      ptrDown = null;
    }
    renderPause();
  }

  function leaveRound() {
    if (profileName) persist();
    userPaused = false;
    roundLeft = true;
    planes = [];
    bullets = [];
    particles = [];
    target = null;
    keys.left = false;
    keys.right = false;
    pointerX = null;
    ptrDown = null;
    renderPause();
    showGate();
  }

  function wipeCurrentName() {
    if (!profileName) return;
    const name = profileName;
    applyProfile(freshSave());
    profileName = name;
    boardKey = "pos:n";
    userPaused = false;
    roundLeft = true;
    planes = [];
    bullets = [];
    particles = [];
    target = null;
    persist();
    renderPause();
    showGate("「" + name + "」的记录已清空，可以重新开始。其他名字还在。");
  }

  function continueCurrent() {
    if (roundLeft || !target) {
      roundLeft = false;
      enterProfile();
      return;
    }
    hideGate();
  }

  function enterProfile() {
    hideGate();
    setBoard(save.mode || "pos:n");
    startRound();
    renderWho();
  }

  function chooseExisting(name) {
    if (profileName === name) {
      continueCurrent();
      return;
    }
    if (profileName) persist();
    profileName = name;
    applyProfile(fromRaw(readSave(profileKey(name))));
    const index = readIndex();
    index.current = name;
    if (!index.names.includes(name)) index.names.push(name);
    writeIndex(index);
    enterProfile();
  }

  function createName(name) {
    const index = readIndex();
    if (index.names.includes(name)) {
      chooseExisting(name);
      return;
    }
    const attach = !index.names.length && pendingLegacy;
    if (profileName && profileName !== name) persist();
    if (attach) {
      applyProfile(pendingLegacy);
      pendingLegacy = null;
      stampLegacy(name);
    } else {
      applyProfile(freshSave());
    }
    profileName = name;
    index.current = name;
    index.migrated = true;
    if (!index.names.includes(name)) index.names.push(name);
    writeIndex(index);
    enterProfile();
  }

  function persist() {
    if (!profileName) return;
    try {
      const boards = {};
      for (const [key, val] of Object.entries(save.boards)) {
        boards[key] = { order: val.order, cursor: val.cursor | 0 };
      }
      localStorage.setItem(profileKey(profileName), JSON.stringify({
        v: 5,
        name: profileName,
        mode: boardKey,
        dir,
        boards,
        memory: save.memory || {},
        seq: save.seq | 0,
        seen: [...save.seen],
        accent,
        muted,
      }));
      const index = readIndex();
      if (!index.names.includes(profileName)) index.names.push(profileName);
      index.current = profileName;
      writeIndex(index);
    } catch (e) { /* ignore quota */ }
  }

  function bootProfiles() {
    const index = readIndex();
    pendingLegacy = index.migrated ? null : legacySave();
    if (index.current && index.names.includes(index.current)) {
      const prof = fromRaw(readSave(profileKey(index.current)));
      if (prof) {
        profileName = index.current;
        applyProfile(prof);
        hideGate();
        setBoard(save.mode || "pos:n");
        startRound();
        renderWho();
        return;
      }
    }
    if (pendingLegacy) save = pendingLegacy;
    keys.left = false;
    keys.right = false;
    pointerX = null;
    showGate();
  }

  const STAGE_GAP_PROMPTS = [0, 4, 10, 40];
  const STAGE_GAP_MS = [0, 20 * 60 * 1000, 12 * 60 * 60 * 1000, 3 * 24 * 60 * 60 * 1000];
  const FIRM_STAGE = 3;

  function wordMem(w) {
    if (!save.memory) save.memory = {};
    if (!save.memory[w]) save.memory[w] = { stage: 0, dueAt: 0, dueSeq: 0, hits: 0, misses: 0 };
    return save.memory[w];
  }

  function isDue(mem) {
    if (!mem) return true;
    return (mem.dueSeq | 0) <= (save.seq | 0) && (mem.dueAt || 0) <= Date.now();
  }

  function isFirm(word) {
    return (wordMem(word.w).stage | 0) >= FIRM_STAGE;
  }

  function firmCount() {
    let n = 0;
    for (const w of active) if (isFirm(w)) n += 1;
    return n;
  }

  function markHit(word) {
    const mem = wordMem(word.w);
    mem.hits = (mem.hits | 0) + 1;
    const canAdvance = mem.stage < 1 || isDue(mem);
    if (canAdvance && mem.stage < FIRM_STAGE) mem.stage += 1;
    const st = mem.stage | 0;
    mem.dueSeq = (save.seq | 0) + (STAGE_GAP_PROMPTS[st] || 40);
    mem.dueAt = Date.now() + (STAGE_GAP_MS[st] || STAGE_GAP_MS[FIRM_STAGE]);
  }

  function markMiss(word) {
    const mem = wordMem(word.w);
    mem.misses = (mem.misses | 0) + 1;
    if (mem.stage > 0) mem.stage -= 1;
    mem.dueSeq = (save.seq | 0) + 2;
    mem.dueAt = Date.now();
  }

  function glossParts(meaning) {
    const parts = [];
    for (const line of String(meaning || "").split(/\n+/)) {
      const body = line.replace(/^(n|vt|vi|v|adj|adv|prep|conj|pron|abbr|num|art|aux|int|pl|a)\.\s*/i, "").trim();
      for (const bit of body.split(/[；;]/)) {
        const text = bit.trim().replace(/\s+/g, "");
        if (text) parts.push(text);
      }
    }
    return parts.length ? parts : ["（无释义）"];
  }

  function discriminatingGloss(word, peers) {
    const mine = glossParts(word.m);
    let acc = "";
    for (const part of mine) {
      acc = acc ? acc + "；" + part : part;
      let shared = false;
      for (const peer of peers) {
        if (peer.w === word.w) continue;
        let peerAcc = "";
        for (const bit of glossParts(peer.m)) {
          peerAcc = peerAcc ? peerAcc + "；" + bit : bit;
          if (peerAcc === acc) { shared = true; break; }
        }
        if (shared) break;
      }
      if (!shared) return acc.length > 24 ? acc.slice(0, 23) + "…" : acc;
    }
    const joined = mine.slice(0, 3).join("；");
    return joined.length > 28 ? joined.slice(0, 27) + "…" : joined;
  }

  function boardIndices(key) {
    const data = root.CET6_CLASS;
    if (!data) return words.map((w) => w.i);
    if (key.startsWith("pos:")) return data.pos[key.slice(4)].idx;
    if (key.startsWith("syn:")) return data.syn.find((b) => "syn:" + b.id === key).idx;
    return data.fields.find((b) => "field:" + b.id === key).idx;
  }

  function boardLabel(key) {
    const data = root.CET6_CLASS;
    if (!data) return "全部";
    if (key.startsWith("pos:")) return data.pos[key.slice(4)].name;
    if (key.startsWith("syn:")) return data.syn.find((b) => "syn:" + b.id === key).name;
    return data.fields.find((b) => "field:" + b.id === key).name;
  }

  function refreshModeButton() {
    if (!elMode) return;
    elMode.textContent = boardLabel(boardKey) + (dir === "en" ? " · 看英文" : " · 看中文");
  }

  function setBoard(key) {
    boardKey = key;
    save.mode = key;
    const objs = boardIndices(key).map((i) => words[i]).filter(Boolean);
    const syn = key.startsWith("syn:");
    active = objs.map((w) => ({ ...w, g: syn ? discriminatingGloss(w, objs) : gloss(w.m) }));
    const prev = save.boards[key];
    if (!prev || !Array.isArray(prev.order) || prev.order.length !== active.length) {
      save.boards[key] = { order: shuffle(active.map((_, i) => i), Math.random), cursor: 0 };
    }
    refreshModeButton();
  }

  function pullFresh(exclude) {
    const st = save.boards[boardKey];
    const n = active.length;
    if (!st || !n) return null;
    for (let pass = 0; pass < 2; pass++) {
      for (let k = 0; k < n; k++) {
        const idx = st.order[(st.cursor + k) % n];
        const word = active[idx];
        if (!word || word.w === exclude) continue;
        const mem = wordMem(word.w);
        if (pass === 0 && mem.stage > 0 && !isDue(mem)) continue;
        if (pass === 0 && mem.stage >= FIRM_STAGE && !isDue(mem)) continue;
        st.cursor = (st.cursor + k + 1) % n;
        save.seen.add(word.w);
        return word;
      }
    }
    return null;
  }

  function planeLabel(word) {
    if (dir === "zh") return word.w;
    const text = String(word.g || gloss(word.m));
    return text.length > 18 ? text.slice(0, 17) + "…" : text;
  }

  function pickFoils(word, count) {
    const out = [];
    const used = new Set([word.w]);
    const data = root.CET6_CLASS;
    if (boardKey.startsWith("syn:") && data) {
      const board = data.syn.find((b) => "syn:" + b.id === boardKey);
      const group = board && board.groups && board.groups.find((g) => g.idx.includes(word.i));
      if (group) {
        const mates = shuffle(group.idx.map((i) => active.find((a) => a.i === i)).filter((a) => a && !used.has(a.w)), Math.random);
        for (const mate of mates) {
          if (out.length >= count) break;
          used.add(mate.w);
          out.push(mate);
        }
      }
    }
    if (out.length < count) {
      const mine = new Set(glossParts(word.m));
      const ranked = active.filter((a) => !used.has(a.w)).map((a) => ({
        a,
        share: glossParts(a.m).filter((p) => mine.has(p)).length,
      })).sort((a, b) => b.share - a.share);
      for (const row of ranked) {
        if (out.length >= count) break;
        if (row.share <= 0) break;
        used.add(row.a.w);
        out.push(row.a);
      }
    }
    const rest = shuffle(active.filter((a) => !used.has(a.w)), Math.random);
    for (const item of rest) {
      if (out.length >= count) break;
      out.push(item);
    }
    return out.slice(0, count);
  }

  function safeLane() {
    if (!planes.length) return W / 2;
    const sorted = planes.slice().sort((a, b) => a.x - b.x);
    const lanes = [];
    for (let i = 0; i < sorted.length - 1; i++) {
      const right = sorted[i].x + sorted[i].w / 2;
      const left = sorted[i + 1].x - sorted[i + 1].w / 2;
      if (left - right >= 4) lanes.push((left + right) / 2);
    }
    if (lanes.length) return lanes[0];
    return Math.max(28, Math.min(W - 28, W / 2));
  }

  function layoutPlanes() {
    const n = planes.length;
    if (!n) return;
    const gap = 10;
    const cardW = Math.min(200, (W - gap * (n + 1)) / n);
    const thumbH = Math.min(70, Math.round(cardW * 0.72));
    const textH = dir === "en" ? 44 : 34;
    const h = 10 + thumbH + textH;
    for (let i = 0; i < n; i++) {
      planes[i].w = cardW;
      planes[i].h = h;
      planes[i].thumbH = thumbH;
      planes[i].x = gap + cardW / 2 + i * (cardW + gap);
    }
  }

  function spawnWave() {
    if (!target || phase === "over") return;
    const foilCount = boardKey.startsWith("syn:") ? 2 : 1;
    const pack = shuffle([target, ...pickFoils(target, foilCount)], Math.random);
    planes = pack.map((word) => ({
      id: seq++,
      word,
      x: W / 2,
      y: 64,
      vy: 30,
      w: 140,
      h: 52,
      role: word.w === target.w ? "target" : "foil",
    }));
    bullets = [];
    fireCool = 0.2;
    layoutPlanes();
    for (const p of planes) {
      planePic(p.word);
      p.y = Math.max(8, p.h / 2 + 6);
    }
  }

  function renderDock() {
    if (!target) {
      elGloss.textContent = "这一盘暂时没有词";
      elUk.textContent = "";
      elUs.textContent = "";
      return;
    }
    elGloss.textContent = dir === "en" ? target.w : target.g;
    const uk = ipa(target.uk);
    const us = ipa(target.us);
    elUk.textContent = uk ? "英 " + uk : "";
    elUs.textContent = us ? "美 " + us : "";
    elHint.hidden = false;
    const aim = dir === "en" ? "对齐后点一下或按空格，打中写着这个词的中文飞机。" : "对齐后点一下或按空格，打中写着这个意思的英文飞机。";
    const mem = target ? wordMem(target.w) : null;
    elHint.textContent = mem && mem.stage > 0 ? "复习。" + aim : aim;
  }

  function renderHud() {
    elRound.textContent = String(roundPops);
    elTotal.textContent = String(firmCount());
    elMiss.textContent = String(fails);
    elAccent.textContent = accent === "uk" ? "英音" : "美音";
    elMute.textContent = muted ? "声音关" : "声音开";
    elMute.setAttribute("aria-pressed", muted ? "true" : "false");
    refreshModeButton();
    renderWho();
  }

  function speakWord(word) {
    if (!word || !root.speechSynthesis) return;
    const u = new SpeechSynthesisUtterance(word.w);
    u.lang = accent === "uk" ? "en-GB" : "en-US";
    u.rate = 0.92;
    root.speechSynthesis.cancel();
    root.speechSynthesis.speak(u);
  }

  const picCache = new Map();

  function planePic(word) {
    if (!word) return null;
    const key = word.i;
    let entry = picCache.get(key);
    if (entry) return entry;
    const img = new Image();
    entry = { img: img, state: "load" };
    picCache.set(key, entry);
    img.onload = function () { entry.state = "ok"; };
    img.onerror = function () { entry.state = "fail"; };
    img.src = "img/" + String(word.i + 1).padStart(4, "0") + ".png";
    return entry;
  }

  function showReward(word) {
    elRewardEn.textContent = word.w;
    elRewardZh.textContent = word.g || gloss(word.m);
    elReward.hidden = false;
    clearTimeout(rewardTimer);
    rewardTimer = setTimeout(() => { elReward.hidden = true; }, 900);
  }

  function audio() {
    if (!audioCtx) {
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      audioCtx = new AC();
    }
    if (audioCtx.state === "suspended") audioCtx.resume();
    return audioCtx;
  }

  function stopSting() {
    const now = audioCtx ? audioCtx.currentTime : 0;
    for (const node of stingNodes) {
      try {
        node.gain.gain.cancelScheduledValues(now);
        node.gain.gain.setValueAtTime(0.0001, now);
        node.osc.stop(now + 0.03);
      } catch (e) { /* already stopped */ }
    }
    stingNodes = [];
  }

  function playNotes(notes) {
    if (muted) return;
    const ac = audio();
    if (!ac) return;
    stopSting();
    const t0 = ac.currentTime;
    for (const note of notes) {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = note.type;
      osc.frequency.setValueAtTime(note.freq, t0);
      const start = t0 + note.at;
      const end = start + note.dur;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(note.gain, start + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, end);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(start);
      osc.stop(end + 0.02);
      stingNodes.push({ osc, gain });
    }
  }

  function stingHit() {
    playNotes([
      { freq: 523.25, at: 0, dur: 0.16, gain: 0.05, type: "sine" },
      { freq: 659.25, at: 0.09, dur: 0.16, gain: 0.048, type: "sine" },
      { freq: 783.99, at: 0.18, dur: 0.18, gain: 0.046, type: "sine" },
      { freq: 1046.5, at: 0.28, dur: 0.28, gain: 0.04, type: "triangle" },
    ]);
  }

  function stingMiss() {
    playNotes([
      { freq: 392.0, at: 0, dur: 0.13, gain: 0.032, type: "triangle" },
      { freq: 311.13, at: 0.1, dur: 0.15, gain: 0.028, type: "triangle" },
      { freq: 233.08, at: 0.2, dur: 0.18, gain: 0.024, type: "sine" },
    ]);
  }

  function burstAt(x, y, warm) {
    const n = reduced ? 6 : 14;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 30 + Math.random() * 140;
      particles.push({
        x, y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: 1,
        warm,
      });
    }
  }

  function endGame() {
    phase = "over";
    planes = [];
    bullets = [];
    elOverN.textContent = String(roundPops);
    elOverT.textContent = firmCount() + " / " + active.length;
    elOver.hidden = false;
    elReward.hidden = true;
    persist();
  }

  function failCurrent(x, y) {
    if (phase === "over" || !target) return;
    const missed = target;
    burstAt(x, y, false);
    stingMiss();
    fails += 1;
    markMiss(missed);
    planes = [];
    bullets = [];
    renderHud();
    persist();
    if (fails >= FAIL_LIMIT) {
      endGame();
      return;
    }
    assignNext(missed.w);
  }

  function scoreCurrent(plane) {
    if (phase === "over" || !target) return;
    burstAt(plane.x, plane.y, true);
    stingHit();
    if (!muted) speakWord(plane.word);
    showReward(plane.word);
    roundPops += 1;
    markHit(plane.word);
    planes = [];
    bullets = [];
    renderHud();
    persist();
    assignNext("");
  }

  function dueCandidates(exclude) {
    return active.filter((w) => w && w.w !== exclude && isDue(wordMem(w.w)) && wordMem(w.w).stage > 0);
  }

  function assignNext(exclude) {
    promptCount += 1;
    save.seq = (save.seq | 0) + 1;
    const due = dueCandidates(exclude);
    let next = null;
    if (due.length && Math.random() < 0.55) {
      next = due[Math.floor(Math.random() * due.length)];
    } else {
      next = pullFresh(exclude);
    }
    if (!next || next.w === exclude) next = pullFresh(exclude) || pullFresh("") || (due[0] || null);
    target = next;
    spawnWave();
    renderDock();
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    W = Math.max(280, rect.width);
    H = Math.max(320, rect.height);
    dpr = Math.min(2, root.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    player.y = H - 52;
    player.x = Math.max(28, Math.min(W - 28, player.x || W / 2));
    layoutPlanes();
  }

  function startRound() {
    planes = [];
    bullets = [];
    particles = [];
    promptCount = 0;
    roundPops = 0;
    fails = 0;
    phase = "play";
    target = null;
    userPaused = false;
    roundLeft = false;
    elOver.hidden = true;
    elReward.hidden = true;
    resize();
    assignNext("");
    player.x = safeLane();
    renderHud();
    renderPause();
    persist();
  }

  function paused() {
    return userPaused || gateOpen || sheetOpen || document.hidden || phase === "over";
  }

  function step(dt) {
    if (paused()) return;
    const speed = 280;
    if (keys.left) player.x -= speed * dt;
    if (keys.right) player.x += speed * dt;
    if (pointerX != null) player.x += (pointerX - player.x) * Math.min(1, dt * 14);
    player.x = Math.max(24, Math.min(W - 24, player.x));

    fireCool -= dt;

    for (const b of bullets) b.y += b.vy * dt;
    bullets = bullets.filter((b) => b.y > -20);

    for (const p of planes) p.y += p.vy * dt;

    for (const b of bullets) {
      for (const p of planes) {
        if (p.gone) continue;
        if (Math.abs(b.x - p.x) < p.w / 2 && Math.abs(b.y - p.y) < p.h / 2) {
          b.y = -999;
          p.gone = true;
          if (p.word.w === target.w) scoreCurrent(p);
          else failCurrent(p.x, p.y);
          return;
        }
      }
    }
    bullets = bullets.filter((b) => b.y > -20);

    for (const p of planes) {
      if (p.role === "target" && p.y + p.h / 2 >= H - 96) {
        failCurrent(p.x, p.y);
        return;
      }
    }
    planes = planes.filter((p) => p.y < H + 40);
  }

  function drawText(text, x, y, maxW, chinese) {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#f6f1e6";
    if (!chinese) {
      let size = 22;
      while (size > 10) {
        ctx.font = "650 " + size + "px " + FONT;
        if (ctx.measureText(text).width <= maxW) break;
        size -= 1;
      }
      ctx.font = "650 " + size + "px " + FONT;
      ctx.fillText(text, x, y);
      return;
    }
    let size = 18;
    const linesFor = () => {
      ctx.font = "650 " + size + "px " + FONT;
      if (ctx.measureText(text).width <= maxW) return [text];
      let cut = Math.ceil(text.length / 2);
      for (let i = 0; i < text.length; i++) {
        if ("；;，,、".includes(text[i]) && i > 0 && i < text.length - 1) {
          cut = i + 1;
          break;
        }
      }
      return [text.slice(0, cut), text.slice(cut)];
    };
    let lines = linesFor();
    while (size > 14) {
      ctx.font = "650 " + size + "px " + FONT;
      if (lines.every((line) => ctx.measureText(line).width <= maxW)) break;
      size -= 1;
      lines = linesFor();
    }
    ctx.font = "650 " + size + "px " + FONT;
    if (lines.length === 1) ctx.fillText(lines[0], x, y);
    else {
      ctx.fillText(lines[0], x, y - size * 0.55);
      ctx.fillText(lines[1], x, y + size * 0.58);
    }
  }

  function drawPlane(p) {
    const h = p.h;
    const w = p.w;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - h / 2 - 9);
    ctx.lineTo(p.x + 9, p.y - h / 2 + 2);
    ctx.lineTo(p.x - 9, p.y - h / 2 + 2);
    ctx.closePath();
    ctx.fillStyle = "#6d5c4a";
    ctx.fill();
    roundRect(p.x - w / 2, p.y - h / 2, w, h, 10);
    ctx.fillStyle = "#241c18";
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "rgba(243, 232, 210, 0.4)";
    ctx.stroke();
    const thumbH = p.thumbH || Math.min(70, h - 36);
    const top = p.y - h / 2;
    const picX = p.x - w / 2 + 6;
    const picY = top + 6;
    const picW = w - 12;
    const picH = thumbH;
    const entry = planePic(p.word);
    ctx.save();
    roundRect(picX, picY, picW, picH, 6);
    ctx.clip();
    if (entry && entry.state === "ok") {
      const img = entry.img;
      const iw = img.naturalWidth || img.width;
      const ih = img.naturalHeight || img.height;
      let dw = picW, dh = picH, dx = picX, dy = picY;
      if (iw > 0 && ih > 0) {
        const scale = Math.max(picW / iw, picH / ih);
        dw = iw * scale;
        dh = ih * scale;
        dx = picX + (picW - dw) / 2;
        dy = picY + (picH - dh) / 2;
      }
      ctx.drawImage(img, dx, dy, dw, dh);
    } else {
      ctx.fillStyle = "#2a231c";
      ctx.fillRect(picX, picY, picW, picH);
      ctx.fillStyle = "#cbbba6";
      ctx.font = "650 13px " + FONT;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const fallback = p.word.w;
      ctx.fillText(fallback.length > 12 ? fallback.slice(0, 11) + "…" : fallback, p.x, picY + picH / 2, picW - 8);
    }
    ctx.restore();
    const textY = top + 6 + thumbH + (h - thumbH - 8) / 2;
    drawText(planeLabel(p.word), p.x, textY, w - 16, dir === "en");
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#1a160f");
    sky.addColorStop(1, "#0e0c0a");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "rgba(226, 72, 52, 0.45)";
    ctx.setLineDash([4, 8]);
    ctx.beginPath();
    ctx.moveTo(12, H - 96);
    ctx.lineTo(W - 12, H - 96);
    ctx.stroke();
    ctx.setLineDash([]);

    for (const p of planes) drawPlane(p);
    for (const b of bullets) {
      ctx.fillStyle = "#f0d7a2";
      ctx.fillRect(b.x - 1.5, b.y - 8, 3, 12);
    }
    ctx.beginPath();
    ctx.moveTo(player.x, player.y - 18);
    ctx.lineTo(player.x + 14, player.y + 12);
    ctx.lineTo(player.x, player.y + 4);
    ctx.lineTo(player.x - 14, player.y + 12);
    ctx.closePath();
    ctx.fillStyle = "#e7a23a";
    ctx.fill();

    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.warm ? "#ffd27a" : "#e7b2a4";
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  function tryFire() {
    if (paused() || phase !== "play" || !target) return;
    if (fireCool > 0) return;
    fireCool = 0.22;
    bullets.push({ x: player.x, y: player.y - 18, vy: -640 });
  }

  function pointerToX(e) {
    const rect = canvas.getBoundingClientRect();
    pointerX = e.clientX - rect.left;
  }

  let ptrDown = null;

  canvas.addEventListener("pointerdown", (e) => {
    if (phase === "over" || sheetOpen || gateOpen || userPaused) return;
    ptrDown = { x: e.clientX, y: e.clientY, moved: false };
    pointerToX(e);
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (e.pointerType === "mouse" || e.buttons) pointerToX(e);
    if (ptrDown && (Math.abs(e.clientX - ptrDown.x) > 12 || Math.abs(e.clientY - ptrDown.y) > 12)) {
      ptrDown.moved = true;
    }
  });
  canvas.addEventListener("pointerup", () => {
    if (ptrDown && !ptrDown.moved) tryFire();
    ptrDown = null;
    pointerX = null;
  });
  canvas.addEventListener("pointercancel", () => { ptrDown = null; pointerX = null; });

  window.addEventListener("keydown", (e) => {
    if (gateOpen) return;
    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
      keys.left = true;
      e.preventDefault();
    }
    if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
      keys.right = true;
      e.preventDefault();
    }
    if (e.key === " " || e.key === "Spacebar" || e.key === "Enter") {
      const tag = e.target && e.target.tagName;
      if (tag === "BUTTON" || tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key === "Enter" && phase === "over") startRound();
      else if (!e.repeat) tryFire();
      e.preventDefault();
      return;
    }
  });
  window.addEventListener("keyup", (e) => {
    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") keys.left = false;
    if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") keys.right = false;
  });

  elSpeak.addEventListener("click", (e) => {
    e.stopPropagation();
    speakWord(target);
  });
  elGloss.addEventListener("click", () => speakWord(target));
  elAccent.addEventListener("click", () => {
    accent = accent === "uk" ? "us" : "uk";
    save.accent = accent;
    renderHud();
    persist();
    speakWord(target);
  });
  elMute.addEventListener("click", () => {
    muted = !muted;
    save.muted = muted;
    if (muted) {
      stopSting();
      if (root.speechSynthesis) root.speechSynthesis.cancel();
    }
    renderHud();
    persist();
  });
  elAgain.addEventListener("click", () => startRound());
  elPause.addEventListener("click", () => togglePause());
  elExit.addEventListener("click", () => leaveRound());
  elOverExit.addEventListener("click", () => leaveRound());
  elClear.addEventListener("click", () => {
    if (!profileName) return;
    clearArmed = true;
    renderClear();
  });
  document.getElementById("gate-clear-yes").addEventListener("click", () => wipeCurrentName());
  document.getElementById("gate-clear-no").addEventListener("click", () => {
    clearArmed = false;
    renderClear();
  });
  elWho.addEventListener("click", () => {
    if (profileName) persist();
    keys.left = false;
    keys.right = false;
    pointerX = null;
    showGate();
  });
  elGateContinue.addEventListener("click", () => continueCurrent());
  elGate.addEventListener("click", (e) => {
    if (e.target === elGate && profileName) continueCurrent();
  });
  elNameForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = cleanName(elNameInput.value);
    if (!name) return;
    const index = readIndex();
    if (index.names.includes(name)) chooseExisting(name);
    else createName(name);
  });

  function closeSheet() {
    sheetOpen = false;
    elSheet.hidden = true;
  }

  function mountSheet() {
    const data = root.CET6_CLASS;
    if (!data) return;
    const posBox = document.getElementById("pos-boards");
    const synBox = document.getElementById("syn-boards");
    const fieldBox = document.getElementById("field-boards");
    const dirBox = document.getElementById("dir-boards");
    const add = (parent, key) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chip";
      btn.dataset.key = key;
      btn.textContent = boardLabel(key);
      btn.addEventListener("click", () => {
        closeSheet();
        if (key === boardKey) return;
        setBoard(key);
        startRound();
      });
      parent.appendChild(btn);
    };
    for (const item of [["zh", "看中文打英文"], ["en", "看英文打中文"]]) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chip";
      btn.dataset.dir = item[0];
      btn.textContent = item[1];
      btn.addEventListener("click", () => {
        dir = item[0];
        save.dir = dir;
        layoutPlanes();
        refreshModeButton();
        renderDock();
        persist();
        closeSheet();
      });
      dirBox.appendChild(btn);
    }
    for (const id of ["n", "v", "adj", "other"]) add(posBox, "pos:" + id);
    for (const board of data.syn) add(synBox, "syn:" + board.id);
    for (const field of data.fields) add(fieldBox, "field:" + field.id);
    elMode.addEventListener("click", () => {
      sheetOpen = true;
      elSheet.hidden = false;
      for (const btn of elSheet.querySelectorAll(".chip[data-key]")) {
        btn.classList.toggle("on", btn.dataset.key === boardKey);
      }
      for (const btn of elSheet.querySelectorAll(".chip[data-dir]")) {
        btn.classList.toggle("on", btn.dataset.dir === dir);
      }
    });
    elSheet.addEventListener("click", (e) => {
      if (e.target === elSheet) closeSheet();
    });
  }

  window.addEventListener("resize", () => resize());

  function frame(ts) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.033, (ts - lastTs) / 1000 || 0.016);
    lastTs = ts;
    step(dt);
    for (const p of particles) {
      p.life -= dt * 1.6;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    particles = particles.filter((p) => p.life > 0);
    draw();
  }

  mountSheet();
  bootProfiles();
  requestAnimationFrame(frame);
})(typeof window !== "undefined" ? window : globalThis);
