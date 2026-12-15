import { TamerlaneEngine, squareName, keyOf } from './engine.js';
import { StandardChessEngine, standardCamelAI } from './standard-chess.js';
import { BoardUI } from './board-ui.js';
import { chooseBestMove, chooseBestMoveAsync, analyzePositionAsync, ponderPosition, cancelWorkerSearch, evaluateBoard, learnFromGame, getMultiPV, resetStockCamelWeights, getStockCamelStats } from './ai.js';
import { soundFX } from './audio.js';
import { I18N, getSavedLang, saveLang } from './i18n.js';
import { PIECE_META, COLORS, getPieceImagePath, SETUP_VARIANTS } from './constants.js';
import {
  loadPrefs,
  savePrefs,
  loadStats,
  saveStats,
  updateEloAndStats,
  loadSavedGames,
  saveGameRecord,
  exportCustomFEN,
  exportPGN,
  speakArabic,
  formatClock,
  TAMERLANE_PUZZLES
} from './lichess-features.js';

let engine = new TamerlaneEngine('classic');

const boardEl = document.getElementById('board-grid');
const arrowsEl = document.getElementById('board-arrows');
const evalBarEl = document.getElementById('eval-bar');
const evalFillEl = document.getElementById('eval-fill');
const evalScoreEl = document.getElementById('eval-score');
const btnAnalyzeToggle = document.getElementById('btn-analyze-toggle');
const btnToggleHints = document.getElementById('btn-toggle-hints');
const inspectorStripEl = document.getElementById('inspector-strip');
const reviewControlsEl = document.getElementById('review-controls');
const reviewInfoEl = document.getElementById('review-info');
const btnRevFirst = document.getElementById('btn-rev-first');
const btnRevPrev = document.getElementById('btn-rev-prev');
const btnRevNext = document.getElementById('btn-rev-next');
const btnRevLast = document.getElementById('btn-rev-last');
const btnGameoverReview = document.getElementById('btn-gameover-review');
const btnOfferDraw = document.getElementById('btn-offer-draw');
const btnResign = document.getElementById('btn-resign');
const actionToastEl = document.getElementById('action-toast');
const confirmModal = document.getElementById('confirm-modal');
const confirmTitleEl = document.getElementById('confirm-title');
const confirmMsgEl = document.getElementById('confirm-msg');
const btnConfirmYes = document.getElementById('btn-confirm-yes');
const btnConfirmNo = document.getElementById('btn-confirm-no');
const turnDotEl = document.getElementById('turn-dot');
const turnIndicatorEl = document.getElementById('turn-indicator');
const btnOpenSettings = document.getElementById('btn-open-settings');
const settingsModal = document.getElementById('settings-modal');
const btnSettingsClose = document.getElementById('btn-settings-close');
const checkBannerEl = document.getElementById('check-banner');
const variationBannerEl = document.getElementById('variation-banner');
const selfplaySpeedBar = document.getElementById('selfplay-speed-bar');
let selfplayDelayMs = 1000;

if (selfplaySpeedBar) {
  selfplaySpeedBar.querySelectorAll('.seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      selfplayDelayMs = Number(btn.dataset.speed) || 1000;
      selfplaySpeedBar.querySelectorAll('.seg-btn').forEach((b) => b.classList.toggle('active', b === btn));
    });
  });
}
const moveLogEl = document.getElementById('move-log');
const capturedWhiteEl = document.getElementById('captured-white');
const capturedBlackEl = document.getElementById('captured-black');
const inspectorImgEl = document.getElementById('inspector-img');
const inspectorNameEl = document.getElementById('inspector-name');
const inspectorDescEl = document.getElementById('inspector-desc');
const inspectorExtraEl = document.getElementById('inspector-extra');
const kingSwapBtn = document.getElementById('btn-king-swap');

const modeSelect = document.getElementById('select-mode');
const aiLevelSelect = document.getElementById('select-ai-level');
const aiColorSelect = document.getElementById('select-player-color');
const variantSelect = document.getElementById('select-variant');
const themeSelect = document.getElementById('select-theme');

const btnNewGame = document.getElementById('btn-new-game');
const btnUndo = document.getElementById('btn-undo');
const btnFlip = document.getElementById('btn-flip');
const btnMute = document.getElementById('btn-mute');
const btnHomeView = document.getElementById('btn-view-home');
const btnPlayView = document.getElementById('btn-view-play');
const btnPuzzlesView = document.getElementById('btn-view-puzzles');
const btnStatsView = document.getElementById('btn-view-stats');
const btnWikiView = document.getElementById('btn-view-wiki');
const homeViewEl = document.getElementById('home-view');
const playViewEl = document.getElementById('play-view');
const puzzlesViewEl = document.getElementById('puzzles-view');
const statsViewEl = document.getElementById('stats-view');
const wikiViewEl = document.getElementById('wiki-view');
const puzzlesListEl = document.getElementById('puzzles-list');
const statsSummaryEl = document.getElementById('stats-summary');
const savedGamesListEl = document.getElementById('saved-games-list');
const btnResetStats = document.getElementById('btn-reset-stats');
const btnZen = document.getElementById('btn-zen');
const btnExitZen = document.getElementById('btn-exit-zen');
const clockWhiteEl = document.getElementById('clock-white');
const clockBlackEl = document.getElementById('clock-black');
const clockWhiteBox = document.getElementById('clock-white-box');
const clockBlackBox = document.getElementById('clock-black-box');
const reviewToolsEl = document.getElementById('review-tools');
const evalGraphEl = document.getElementById('eval-graph');
const btnToggleGraph = document.getElementById('btn-toggle-graph');
const btnBackMainline = document.getElementById('btn-back-mainline');
const btnPlayFromHere = document.getElementById('btn-play-from-here');
const btnExportPGN = document.getElementById('btn-export-pgn');
const btnExportFEN = document.getElementById('btn-export-fen');
const btnExportPNG = document.getElementById('btn-export-png');
const btnOpenExport = document.getElementById('btn-open-export');
const exportModal = document.getElementById('export-modal');
const btnExportClose = document.getElementById('btn-export-close');
const btnPrefBlindfold = document.getElementById('btn-pref-blindfold');
const btnPrefCoords = document.getElementById('btn-pref-coords');
const btnPrefSpeech = document.getElementById('btn-pref-speech');
const wikiGridEl = document.getElementById('wiki-pieces-grid');
const homePreviewEl = document.getElementById('home-preview-board');
const btnHomePlayAI = document.getElementById('btn-home-play-ai');
const btnHomePlayPvP = document.getElementById('btn-home-play-pvp');
const btnHomeSelfPlay = document.getElementById('btn-home-selfplay');
const btnHomeAnalyze = document.getElementById('btn-home-analyze');
const btnHomeWiki = document.getElementById('btn-home-wiki');
const btnHomeResume = document.getElementById('btn-home-resume');
const aiSetupModal = document.getElementById('ai-setup-modal');
const btnAiSetupStart = document.getElementById('btn-ai-setup-start');
const btnAiSetupCancel = document.getElementById('btn-ai-setup-cancel');
const materialDiffEl = document.getElementById('material-diff');

const citadelModal = document.getElementById('citadel-modal');
const btnCitadelDraw = document.getElementById('btn-citadel-draw');
const btnCitadelSwap = document.getElementById('btn-citadel-swap');
const gameoverModal = document.getElementById('gameover-modal');
const gameoverTitleEl = document.getElementById('gameover-title');
const gameoverReasonEl = document.getElementById('gameover-reason');
const btnGameoverNew = document.getElementById('btn-gameover-new');
const btnGameoverRematch = document.getElementById('btn-gameover-rematch');
const btnGameoverClose = document.getElementById('btn-gameover-close');

let aiThinking = false;
let aiTimerId = null;
let gameSessionId = 0;
let reviewMode = false;
let reviewIndex = 0;
let liveSnapshot = null;
let reviewTimeline = [];

function cancelPendingAI() {
  if (aiTimerId) {
    clearTimeout(aiTimerId);
    aiTimerId = null;
  }
  cancelWorkerSearch();
  aiThinking = false;
}

const boardUI = new BoardUI(boardEl, engine, {
  canInteract: () => reviewMode || (!aiThinking && !engine.gameOver && !engine.pendingCitadelChoice && !isAITurn()),
  onMove: (move) => executeMove(move),
  onInspectPiece: (piece) => updateInspector(piece)
}, arrowsEl);

function isAITurn() {
  if (modeSelect.value === 'selfplay') return true;
  if (modeSelect.value !== 'ai') return false;
  const humanColor = aiColorSelect.value;
  return engine.turn !== humanColor;
}

function executeMove(move) {
  if (aiThinking) return;
  const ok = engine.makeMove(move);
  if (!ok) return;

  if (move.capture) soundFX.playCapture();
  else soundFX.playMove();

  if (engine.isInCheck(engine.turn)) {
    soundFX.playCheck();
  }

  if (reviewMode) {
    // السماح بتجربة تفريعات "ماذا لو" داخل وضع التحليل
    if (!inVariation) {
      inVariation = true;
      variationBranchIndex = reviewIndex;
      boardEl.classList.add('variation-board');
      if (variationBannerEl) variationBannerEl.classList.remove('hidden');
      if (btnBackMainline) btnBackMainline.classList.remove('hidden');
      if (btnPlayFromHere) btnPlayFromHere.classList.remove('hidden');
    }
    reviewTimeline = reviewTimeline.slice(0, reviewIndex + 1);
    reviewTimeline.push(engine.cloneState());
    reviewIndex = reviewTimeline.length - 1;
    refreshAll();
    showAnalysisForCurrent();
    return;
  }

  refreshAll();

  if (engine.pendingCitadelChoice) {
    if (isAITurn()) {
      const score = evaluateBoard(engine, engine.pendingCitadelChoice.color);
      engine.resolveCitadelChoice(score < -150 ? 'draw' : 'swap');
      refreshAll();
      if (engine.gameOver) showGameOver();
      else maybeTriggerAI();
    } else {
      citadelModal.classList.remove('hidden');
    }
    return;
  }

  if (engine.gameOver) {
    showGameOver();
    return;
  }

  maybeTriggerAI();
}

function maybeTriggerAI() {
  if (reviewMode || engine.gameOver || engine.pendingCitadelChoice || !isAITurn()) return;
  cancelPendingAI();
  const sessionAtSchedule = gameSessionId;
  aiThinking = true;
  turnIndicatorEl.textContent = 'جمل يفكر...';
  const delayMs = modeSelect.value === 'selfplay' ? selfplayDelayMs : 120;
  aiTimerId = setTimeout(async () => {
    aiTimerId = null;
    if (sessionAtSchedule !== gameSessionId || reviewMode || engine.gameOver) {
      aiThinking = false;
      return;
    }
    const res = engine.variant === 'standard'
      ? standardCamelAI.chooseBestMove(engine)
      : await chooseBestMoveAsync(engine, 'hard');
    if (sessionAtSchedule !== gameSessionId || reviewMode || engine.gameOver) {
      aiThinking = false;
      return;
    }
    aiThinking = false;
    if (res && res.move) {
      executeMove(res.move);
      if (!engine.gameOver && modeSelect.value === 'ai' && !isAITurn()) {
        ponderPosition(engine, 'hard');
      }
    }
  }, delayMs);
}

function updateInspector(piece) {
  if (!piece) return;
  const meta = PIECE_META[piece.type];
  if (!meta) return;
  inspectorImgEl.src = getPieceImagePath(piece.color, piece.type);
  inspectorImgEl.alt = meta.nameAr;
  inspectorImgEl.classList.remove('hidden');
  inspectorNameEl.textContent = `${meta.nameAr} (${piece.color === COLORS.WHITE ? 'أبيض' : 'أسود'})`;
  inspectorDescEl.textContent = meta.moveDesc;

  let extra = '';
  if (meta.promotesTo) {
    extra += `الترقية: ${PIECE_META[meta.promotesTo]?.nameAr || meta.promotesTo}`;
  }
  if (piece.type === 'pawn_pawn') {
    const stageLabels = [
      'المرحلة 0: قبل الوصول الأول',
      'المرحلة 1: متوقف ومحصّن (ينتظر شوكة أو قطعة محاصرة)',
      'المرحلة 2: في طريقه للوصول الثاني أو العودة لخانة البداية',
      'المرحلة 3: في طريقه للوصول الثالث (الترقية للشاه المصنوع)'
    ];
    extra += (extra ? ' — ' : '') + (stageLabels[piece.pawnStage || 0] || '');
  }
  if (piece.immune) {
    extra += (extra ? ' | ' : '') + 'محصّن (لا يُؤسر)';
  }
  inspectorExtraEl.textContent = extra;
}

function renderCaptured() {
  const renderList = (el, list) => {
    el.innerHTML = '';
    for (const p of list) {
      const img = document.createElement('img');
      img.src = getPieceImagePath(p.color, p.type);
      img.alt = PIECE_META[p.type]?.nameAr || p.type;
      img.title = PIECE_META[p.type]?.nameAr || p.type;
      el.appendChild(img);
    }
  };
  renderList(capturedWhiteEl, engine.captured.w);
  renderList(capturedBlackEl, engine.captured.b);

  if (materialDiffEl) {
    let wMat = 0;
    let bMat = 0;
    for (const p of engine.board.values()) {
      if (p.type === 'king') continue;
      const v = PIECE_META[p.type]?.value || 100;
      if (p.color === COLORS.WHITE) wMat += v;
      else bMat += v;
    }
    const diff = Math.round((wMat - bMat) / 100);
    if (diff > 0) materialDiffEl.textContent = `أبيض +${diff}`;
    else if (diff < 0) materialDiffEl.textContent = `أسود +${Math.abs(diff)}`;
    else materialDiffEl.textContent = 'متكافئ';
  }
}

function renderMoveLog() {
  moveLogEl.innerHTML = '';
  const logList = reviewMode && liveSnapshot ? liveSnapshot.moveLog : engine.moveLog;
  for (let i = 0; i < logList.length; i += 2) {
    const row = document.createElement('div');
    row.className = 'move-row';
    const num = document.createElement('span');
    num.className = 'move-num';
    num.textContent = `${Math.floor(i / 2) + 1}.`;

    const wMove = document.createElement('span');
    wMove.className = 'move-cell' + (reviewMode && reviewIndex === i + 1 ? ' active-rev' : '');
    wMove.textContent = logList[i]?.notation || '';
    if (logList[i]) {
      wMove.addEventListener('click', () => enterReviewMode(i + 1));
    }

    const bMove = document.createElement('span');
    bMove.className = 'move-cell' + (reviewMode && reviewIndex === i + 2 ? ' active-rev' : '');
    bMove.textContent = logList[i + 1]?.notation || '';
    if (logList[i + 1]) {
      bMove.addEventListener('click', () => enterReviewMode(i + 2));
    }

    row.appendChild(num);
    row.appendChild(wMove);
    row.appendChild(bMove);
    moveLogEl.appendChild(row);
  }
  moveLogEl.scrollTop = moveLogEl.scrollHeight;
}

function updateStatus() {
  if (engine.gameOver && engine.result) {
    turnIndicatorEl.textContent =
      engine.result.winner === null
        ? 'انتهت المباراة بالتعادل'
        : `فاز ${engine.result.winner === COLORS.WHITE ? 'الأبيض' : 'الأسود'}`;
  } else {
    turnIndicatorEl.textContent = engine.turn === COLORS.WHITE ? 'دور الأبيض' : 'دور الأسود';
  }

  if (turnDotEl) {
    turnDotEl.classList.toggle('white', engine.turn === COLORS.WHITE);
    turnDotEl.classList.toggle('black', engine.turn === COLORS.BLACK);
  }
  const inCheck = !engine.gameOver && engine.isInCheck(engine.turn);
  checkBannerEl.classList.toggle('hidden', !inCheck);

  const legal = engine.getLegalMoves(engine.turn);
  const swapMoves = legal.filter((m) => m.type === 'king_swap');
  kingSwapBtn.classList.toggle('hidden', swapMoves.length === 0);

  const canPlayActions = !reviewMode && !engine.gameOver && !aiThinking;
  const showMatchControls = !reviewMode && !engine.gameOver;
  const isEarlyMoves = engine.moveLog.length <= 2;
  btnNewGame.classList.add('hidden');
  btnAnalyzeToggle.classList.toggle('hidden', reviewMode || !engine.gameOver);
  btnUndo.classList.add('hidden');
  btnOfferDraw.classList.toggle('hidden', !showMatchControls);
  btnResign.classList.toggle('hidden', !showMatchControls);
  btnOfferDraw.classList.toggle('btn-muted-gray', isEarlyMoves);
  btnResign.classList.toggle('btn-muted-gray', isEarlyMoves);
  if (btnOpenSettings) btnOpenSettings.closest('.sidebar-settings-row')?.classList.toggle('hidden', reviewMode);
  if (reviewMode) kingSwapBtn.classList.add('hidden');

  const hasClock = !reviewMode && prefs.timeControl && prefs.timeControl !== 'none';
  if (clockWhiteBox) clockWhiteBox.classList.toggle('hidden', !hasClock);
  if (clockBlackBox) clockBlackBox.classList.toggle('hidden', !hasClock);

  btnUndo.disabled = reviewMode || aiThinking || engine.history.length === 0;
  btnOfferDraw.disabled = !canPlayActions || isEarlyMoves;
  btnResign.disabled = !canPlayActions || isEarlyMoves;
  btnRevFirst.disabled = !reviewMode || reviewIndex <= 0;
  btnRevPrev.disabled = !reviewMode || reviewIndex <= 0;
  btnRevNext.disabled = !reviewMode || reviewIndex >= reviewTimeline.length - 1;
  btnRevLast.disabled = !reviewMode || reviewIndex >= reviewTimeline.length - 1;

  if (selfplaySpeedBar) {
    selfplaySpeedBar.classList.toggle('hidden', modeSelect.value !== 'selfplay' || reviewMode || engine.gameOver);
  }
  if (btnHomeResume) {
    const hasActive = !engine.gameOver && engine.moveLog.length > 0;
    btnHomeResume.classList.toggle('hidden', !hasActive);
  }
}

function showGameOver() {
  soundFX.playGameOver();
  if (!engine.result) return;
  if (modeSelect.value === 'ai') {
    const humanColor = aiColorSelect.value;
    const aiColor = humanColor === COLORS.WHITE ? COLORS.BLACK : COLORS.WHITE;
    learnFromGame(engine.result.winner, aiColor);
    if (engine.result.winner === null) {
      gameoverTitleEl.textContent = 'انتهت المباراة بالتعادل';
    } else if (engine.result.winner === humanColor) {
      gameoverTitleEl.textContent = 'فزت بالمباراة!';
    } else {
      gameoverTitleEl.textContent = 'خسرت المباراة';
    }
  } else {
    gameoverTitleEl.textContent =
      engine.result.winner === null
        ? 'انتهت المباراة بالتعادل'
        : `انتصار ${engine.result.winner === COLORS.WHITE ? 'الأبيض' : 'الأسود'}`;
  }
  gameoverReasonEl.textContent = engine.result.reason;
  gameoverModal.classList.remove('hidden');
}

function updateEvalBar(customScore = null) {
  const rawScore = customScore !== null ? customScore : evaluateBoard(engine, COLORS.WHITE);
  const isResignOrAgree =
    engine.gameOver &&
    engine.result &&
    (engine.result.reason?.includes('استسلام') || engine.result.reason?.includes('اتفاق'));

  if (!isResignOrAgree && Math.abs(rawScore) >= 80000) {
    const plyToMate = Math.max(1, 90000 - Math.abs(rawScore));
    const mateIn = Math.max(1, Math.ceil(plyToMate / 2));
    const isWhiteMate = rawScore > 0;
    evalFillEl.style.height = isWhiteMate ? '100%' : '0%';
    evalScoreEl.textContent = isWhiteMate ? `M${mateIn}` : `-M${mateIn}`;
    return `M${mateIn}`;
  }
  const displayScore = isResignOrAgree && Math.abs(rawScore) >= 80000 ? 0 : rawScore;
  const pawns = displayScore / 100;
  const clamped = Math.max(-12, Math.min(12, pawns));
  const pct = 50 + (clamped / 12) * 45;
  evalFillEl.style.height = `${pct}%`;
  evalScoreEl.textContent = pawns >= 0 ? `+${pawns.toFixed(1)}` : pawns.toFixed(1);
  return null;
}

const analysisCache = new Map();
let analysisTimerId = null;

function showAnalysisForCurrent() {
  if (!reviewMode) {
    updateEvalBar();
    boardUI.clearArrow();
    reviewInfoEl.classList.add('hidden');
    return;
  }

  if (analysisTimerId) {
    clearTimeout(analysisTimerId);
    analysisTimerId = null;
  }

  const posKey = engine.getPositionKey();
  if (analysisCache.has(posKey)) {
    const cached = analysisCache.get(posKey);
    if (cached && cached.best) {
      const mateTag = updateEvalBar(cached.score);
      boardUI.drawArrow(cached.best);
      const mateText = mateTag ? ` (مات إجبارية: ${mateTag})` : '';
      const npsK = cached.nps ? `${Math.round(cached.nps / 1000)}k/ث` : '';
      reviewInfoEl.textContent = `أفضل نقلة (جمل): ${squareName(cached.best.fromF, cached.best.fromR)} ← ${squareName(cached.best.toF, cached.best.toR)}${mateText} | عمق ${cached.depth || 4} (${npsK})`;
      reviewInfoEl.classList.remove('hidden');
    } else {
      updateEvalBar();
      boardUI.clearArrow();
      reviewInfoEl.classList.add('hidden');
    }
    return;
  }

  boardUI.clearArrow();
  reviewInfoEl.textContent = 'جاري تحليل الموضع...';
  reviewInfoEl.classList.remove('hidden');

  analysisTimerId = setTimeout(async () => {
    analysisTimerId = null;
    if (!reviewMode) return;
    let res = null;
    if (engine.gameOver) {
      const temp = new TamerlaneEngine(engine.variantId);
      temp.restoreState(engine.cloneState());
      temp.gameOver = false;
      temp.result = null;
      if (temp.getLegalMoves(temp.turn).length > 0) {
        res = await analyzePositionAsync(temp, 'medium');
      }
    } else {
      res = await analyzePositionAsync(engine, 'medium');
    }

    if (!reviewMode) return;
    const best = res?.move || null;
    const scStats = res?.stats || getStockCamelStats();
    if (analysisCache.size > 200) analysisCache.clear();
    analysisCache.set(posKey, best ? { best, score: scStats.score, depth: scStats.depth, nps: scStats.nps } : null);

    if (best) {
      const mateTag = updateEvalBar(scStats.score);
      boardUI.drawArrow(best);
      const mateText = mateTag ? ` (مات إجبارية: ${mateTag})` : '';
      const npsK = scStats.nps ? `${Math.round(scStats.nps / 1000)}k/ث` : '';
      reviewInfoEl.textContent = `أفضل نقلة (جمل): ${squareName(best.fromF, best.fromR)} ← ${squareName(best.toF, best.toR)}${mateText} | عمق ${scStats.depth} (${npsK})`;
      reviewInfoEl.classList.remove('hidden');
    } else {
      updateEvalBar();
      boardUI.clearArrow();
      reviewInfoEl.classList.add('hidden');
    }
  }, 140);
}

function setBtnLabel(btn, text) {
  if (!btn) return;
  const span = btn.querySelector('span');
  if (span) span.textContent = text;
  else btn.textContent = text;
}

let fullAnalysisToken = 0;

let showEvalGraph = false;
function renderEvalGraph(scores) {
  if (!evalGraphEl || scores.length < 2) return;
  evalGraphEl.classList.toggle('hidden', !showEvalGraph);
  const w = 300;
  const h = 54;
  const mid = h / 2;
  const pts = scores.map((sc, i) => {
    const x = (i / (scores.length - 1)) * w;
    const clamped = Math.max(-1000, Math.min(1000, sc));
    const y = mid - (clamped / 1000) * (mid - 4);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  evalGraphEl.innerHTML = `
    <line x1="0" y1="${mid}" x2="${w}" y2="${mid}" stroke="#3d3a35" stroke-width="1"/>
    <polyline fill="none" stroke="#d4a64a" stroke-width="2" points="${pts.join(' ')}"/>
  `;
}

function runFullGameAnalysis() {
  const token = ++fullAnalysisToken;
  if (!reviewMode || reviewTimeline.length === 0) return;
  const scores = [];
  let idx = 0;

  const step = () => {
    if (token !== fullAnalysisToken || !reviewMode) return;
    if (idx >= reviewTimeline.length) {
      renderEvalGraph(scores);
      return;
    }
    const snap = reviewTimeline[idx];
    const temp = new TamerlaneEngine(engine.variantId);
    temp.restoreState(snap);
    const posKey = temp.getPositionKey();
    let sc = evaluateBoard(temp, COLORS.WHITE);
    if (!analysisCache.has(posKey)) {
      temp.gameOver = false;
      temp.result = null;
      const legal = temp.getLegalMoves(temp.turn);
      const best = legal.length > 0 ? chooseBestMove(temp, 'medium') : null;
      const stats = getStockCamelStats();
      analysisCache.set(posKey, best ? { best, score: stats.score, depth: stats.depth, nps: stats.nps } : null);
      if (best) sc = stats.score;
    } else {
      const cached = analysisCache.get(posKey);
      if (cached) sc = cached.score;
    }
    scores.push(sc);
    if (scores.length >= 2) renderEvalGraph(scores);
    idx++;
    setTimeout(step, 45);
  };
  setTimeout(step, 40);
}

let mainLineTimeline = [];
let inVariation = false;
let variationBranchIndex = 0;

function enterReviewMode(index = 0) {
  cancelPendingAI();
  if (!reviewMode) {
    liveSnapshot = engine.cloneState();
    mainLineTimeline = [...engine.history.map((s) => s), liveSnapshot];
    reviewTimeline = [...mainLineTimeline];
    inVariation = false;
    if (btnBackMainline) btnBackMainline.classList.add('hidden');
  }
  reviewMode = true;
  evalBarEl.classList.remove('hidden');
  reviewControlsEl.classList.remove('hidden');
  if (reviewToolsEl) reviewToolsEl.classList.remove('hidden');
  btnAnalyzeToggle.classList.add('hidden');
  jumpToReview(index);
  runFullGameAnalysis();
}

function exitReviewMode() {
  if (!reviewMode) return;
  reviewMode = false;
  evalBarEl.classList.add('hidden');
  reviewControlsEl.classList.add('hidden');
  reviewInfoEl.classList.add('hidden');
  btnAnalyzeToggle.classList.remove('active');
  setBtnLabel(btnAnalyzeToggle, 'تحليل');
  boardUI.clearArrow();
  if (liveSnapshot) {
    engine.restoreState(liveSnapshot);
    liveSnapshot = null;
  }
  reviewTimeline = [];
  refreshAll();
}

function jumpToReview(idx) {
  if (reviewTimeline.length === 0) return;
  reviewIndex = Math.max(0, Math.min(idx, reviewTimeline.length - 1));
  engine.restoreState(reviewTimeline[reviewIndex]);
  boardUI.clearSelection();
  boardUI.render();
  renderCaptured();
  renderMoveLog();
  updateStatus();
  showAnalysisForCurrent();
}

function refreshAll() {
  boardUI.render();
  renderCaptured();
  renderMoveLog();
  updateStatus();
  if (reviewMode) {
    updateEvalBar();
  }
}

let toastTimer = null;
function showToast(msg) {
  actionToastEl.textContent = msg;
  actionToastEl.classList.remove('hidden');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    actionToastEl.classList.add('hidden');
  }, 3000);
}

let pendingConfirmAction = null;
function openConfirmModal(title, msg, onAccept) {
  confirmTitleEl.textContent = title;
  confirmMsgEl.textContent = msg;
  pendingConfirmAction = onAccept;
  confirmModal.classList.remove('hidden');
}

btnConfirmYes.addEventListener('click', () => {
  confirmModal.classList.add('hidden');
  const fn = pendingConfirmAction;
  pendingConfirmAction = null;
  if (fn) fn();
});

btnConfirmNo.addEventListener('click', () => {
  confirmModal.classList.add('hidden');
  pendingConfirmAction = null;
});

function startNewGame() {
  cancelPendingAI();
  gameSessionId++;
  reviewMode = false;
  liveSnapshot = null;
  reviewTimeline = [];
  evalBarEl.classList.add('hidden');
  reviewControlsEl.classList.add('hidden');
  reviewInfoEl.classList.add('hidden');
  btnAnalyzeToggle.classList.remove('active');
  setBtnLabel(btnAnalyzeToggle, 'تحليل');
  boardUI.clearArrow();
  citadelModal.classList.add('hidden');
  gameoverModal.classList.add('hidden');
  boardUI.clearSelection();
  if (variantSelect.value === 'standard') {
    engine = new StandardChessEngine();
    if (typeof boardUI !== 'undefined') boardUI.engine = engine;
  } else {
    if (engine.variant === 'standard') {
      engine = new TamerlaneEngine(variantSelect.value);
      if (typeof boardUI !== 'undefined') boardUI.engine = engine;
    } else {
      engine.reset(variantSelect.value);
    }
  }
  boardUI.setFlipped(modeSelect.value === 'ai' && aiColorSelect.value === COLORS.BLACK);
  refreshAll();
  maybeTriggerAI();
}

let prefs = loadPrefs();
let playerStats = loadStats();
let threatMode = false;
let evalHistory = [0];
let clockMs = { w: 0, b: 0 };
let clockIncMs = 0;
let clockTimerId = null;

function applyPrefsToUI() {
  boardUI.blindfold = prefs.blindfold;
  boardUI.coordsMode = prefs.coordsMode;
  document.body.classList.toggle('zen-mode', prefs.zenMode);
  if (btnPrefBlindfold) btnPrefBlindfold.textContent = `اللعب الأعمى: ${prefs.blindfold ? 'نعم' : 'لا'}`;
  if (btnPrefCoords) btnPrefCoords.textContent = `الإحداثيات: ${prefs.coordsMode === 'hidden' ? 'مخفية' : 'داخل'}`;
  if (btnPrefSpeech) btnPrefSpeech.textContent = `النطق العربي: ${prefs.speechEnabled ? 'نعم' : 'لا'}`;
  document.querySelectorAll('.seg-group[data-pref="timeControl"] .seg-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.val === prefs.timeControl);
  });
}

function initClocksFromPref() {
  if (clockTimerId) {
    clearInterval(clockTimerId);
    clockTimerId = null;
  }
  if (!prefs.timeControl || prefs.timeControl === 'none') {
    clockMs = { w: 0, b: 0 };
    clockIncMs = 0;
    if (clockWhiteEl) clockWhiteEl.textContent = '--:--';
    if (clockBlackEl) clockBlackEl.textContent = '--:--';
    return;
  }
  const [baseSec, incSec] = prefs.timeControl.split('+').map(Number);
  clockMs = { w: baseSec * 1000, b: baseSec * 1000 };
  clockIncMs = (incSec || 0) * 1000;
  updateClockDisplay();
  clockTimerId = setInterval(() => {
    if (engine.gameOver || reviewMode || engine.moveLog.length === 0) return;
    clockMs[engine.turn] = Math.max(0, clockMs[engine.turn] - 250);
    updateClockDisplay();
    if (clockMs[engine.turn] <= 0) {
      clearInterval(clockTimerId);
      clockTimerId = null;
      const winner = engine.turn === COLORS.WHITE ? COLORS.BLACK : COLORS.WHITE;
      engine.gameOver = true;
      engine.result = { winner, reason: 'انتهاء الوقت!' };
      refreshAll();
      showGameOver();
    }
  }, 250);
}

function updateClockDisplay() {
  if (!prefs.timeControl || prefs.timeControl === 'none') return;
  if (clockWhiteEl) clockWhiteEl.textContent = formatClock(clockMs.w);
  if (clockBlackEl) clockBlackEl.textContent = formatClock(clockMs.b);
  if (clockWhiteBox) clockWhiteBox.classList.toggle('active-clock', engine.turn === COLORS.WHITE && !engine.gameOver);
  if (clockBlackBox) clockBlackBox.classList.toggle('active-clock', engine.turn === COLORS.BLACK && !engine.gameOver);
}

function buildWiki() {
  const order = [
    'king', 'prince', 'adventitious_king', 'vizier', 'general',
    'rook', 'knight', 'picket', 'giraffe', 'dabbaba', 'camel', 'elephant',
    'pawn_pawn', 'pawn_king', 'pawn_vizier', 'pawn_general',
    'pawn_rook', 'pawn_knight', 'pawn_picket', 'pawn_giraffe',
    'pawn_dabbaba', 'pawn_camel', 'pawn_elephant'
  ];
  wikiGridEl.innerHTML = '';
  for (const id of order) {
    const meta = PIECE_META[id];
    if (!meta) continue;
    const card = document.createElement('div');
    card.className = 'wiki-card';
    card.innerHTML = `
      <div class="wiki-card-head">
        <img src="${getPieceImagePath('w', id)}" alt="${meta.nameAr}">
        <img src="${getPieceImagePath('b', id)}" alt="${meta.nameAr}">
        <div>
          <h4>${meta.nameAr}</h4>
          <span class="wiki-en">${meta.nameEn}</span>
        </div>
      </div>
      <p>${meta.moveDesc}</p>
    `;
    wikiGridEl.appendChild(card);
  }
}

// ربط الأحداث
btnNewGame.addEventListener('click', startNewGame);
btnGameoverNew.addEventListener('click', () => {
  gameoverModal.classList.add('hidden');
  switchView('home');
});
if (btnGameoverRematch) {
  btnGameoverRematch.addEventListener('click', () => {
    gameoverModal.classList.add('hidden');
    startNewGame();
  });
}
btnGameoverClose.addEventListener('click', () => gameoverModal.classList.add('hidden'));
btnGameoverReview.addEventListener('click', () => {
  gameoverModal.classList.add('hidden');
  enterReviewMode(engine.history.length > 0 ? 1 : 0);
});

btnAnalyzeToggle.addEventListener('click', () => {
  if (reviewMode) exitReviewMode();
  else enterReviewMode(engine.history.length);
});

btnRevFirst.addEventListener('click', () => jumpToReview(0));
btnRevPrev.addEventListener('click', () => jumpToReview(reviewIndex - 1));
btnRevNext.addEventListener('click', () => jumpToReview(reviewIndex + 1));
btnRevLast.addEventListener('click', () => jumpToReview(reviewTimeline.length - 1));

document.addEventListener('keydown', (e) => {
  if (!reviewMode) return;
  if (e.key === 'ArrowRight') jumpToReview(reviewIndex - 1);
  else if (e.key === 'ArrowLeft') jumpToReview(reviewIndex + 1);
});

btnUndo.addEventListener('click', () => {
  if (aiThinking || reviewMode || engine.history.length === 0) return;
  const doUndo = () => {
    boardUI.clearSelection();
    engine.undo();
    if (modeSelect.value === 'ai' && isAITurn() && engine.history.length > 0) {
      engine.undo();
    }
    refreshAll();
    maybeTriggerAI();
  };
  if (modeSelect.value === 'ai') {
    doUndo();
    showToast('وافق جمل على طلب Takeback');
  } else {
    openConfirmModal('طلب Takeback', 'هل يوافق الخصم على التراجع عن النقلة الأخيرة؟', doUndo);
  }
});

btnOfferDraw.addEventListener('click', () => {
  if (engine.gameOver || reviewMode || aiThinking) return;
  const acceptDraw = (reason) => {
    engine.gameOver = true;
    engine.result = { winner: null, reason };
    refreshAll();
    showGameOver();
  };
  if (modeSelect.value === 'ai') {
    const aiColor = aiColorSelect.value === COLORS.WHITE ? COLORS.BLACK : COLORS.WHITE;
    const score = evaluateBoard(engine, aiColor);
    if (score <= 80) {
      acceptDraw('تعادل بالاتفاق مع جمل');
    } else {
      showToast('رفض جمل طلب التعادل');
    }
  } else {
    openConfirmModal('طلب تعادل', 'هل يوافق الخصم على إنهاء المباراة بالتعادل؟', () => {
      acceptDraw('تعادل بالاتفاق بين اللاعبين');
    });
  }
});

btnResign.addEventListener('click', () => {
  if (engine.gameOver || reviewMode || aiThinking) return;
  const loser = modeSelect.value === 'ai' ? aiColorSelect.value : engine.turn;
  const winner = loser === COLORS.WHITE ? COLORS.BLACK : COLORS.WHITE;
  engine.gameOver = true;
  engine.result = { winner, reason: 'انتهت المباراة بالاستسلام' };
  refreshAll();
  showGameOver();
});

let showPieceHints = false;
if (btnToggleHints && inspectorStripEl) {
  btnToggleHints.addEventListener('click', () => {
    showPieceHints = !showPieceHints;
    btnToggleHints.classList.toggle('active', showPieceHints);
    inspectorStripEl.classList.toggle('hidden', !showPieceHints);
  });
}

if (btnFlip) {
  btnFlip.addEventListener('click', () => {
    boardUI.setFlipped(!boardUI.flipped);
    previewBoardUI.setFlipped(boardUI.flipped);
    if (reviewMode) {
      showAnalysisForCurrent();
    }
  });
}

if (btnMute) {
  btnMute.addEventListener('click', () => {
    soundFX.muted = !soundFX.muted;
    btnMute.classList.toggle('btn-danger', soundFX.muted);
  });
}

themeSelect.addEventListener('change', () => {
  boardEl.dataset.theme = themeSelect.value;
  homePreviewEl.dataset.theme = themeSelect.value;
});

kingSwapBtn.addEventListener('click', () => {
  const mainKing = engine.findMainKing(engine.turn);
  if (!mainKing) return;
  boardUI.selectSquare(mainKing.file, mainKing.rank, engine.getLegalMoves(engine.turn));
});

btnCitadelDraw.addEventListener('click', () => {
  citadelModal.classList.add('hidden');
  engine.resolveCitadelChoice('draw');
  refreshAll();
  showGameOver();
});

btnCitadelSwap.addEventListener('click', () => {
  citadelModal.classList.add('hidden');
  engine.resolveCitadelChoice('swap');
  refreshAll();
  maybeTriggerAI();
});

const previewEngine = new TamerlaneEngine('classic');
const previewBoardUI = new BoardUI(homePreviewEl, previewEngine, { canInteract: () => false });
previewBoardUI.render();

function switchView(view) {
  homeViewEl.classList.toggle('hidden', view !== 'home');
  playViewEl.classList.toggle('hidden', view !== 'play');
  puzzlesViewEl.classList.toggle('hidden', view !== 'puzzles');
  statsViewEl.classList.toggle('hidden', view !== 'stats');
  wikiViewEl.classList.toggle('hidden', view !== 'wiki');
  btnHomeView.classList.toggle('active', view === 'home');
  if (btnPlayView) btnPlayView.classList.toggle('active', view === 'play');
  if (btnPuzzlesView) btnPuzzlesView.classList.toggle('active', view === 'puzzles');
  if (btnStatsView) btnStatsView.classList.toggle('active', view === 'stats');
  btnWikiView.classList.toggle('active', view === 'wiki');
  if (view === 'home') updateStatus();
  if (view === 'stats') renderStatsView();
}

btnHomeView.addEventListener('click', () => switchView('home'));
if (btnPlayView) btnPlayView.addEventListener('click', () => switchView('play'));
if (btnPuzzlesView) btnPuzzlesView.addEventListener('click', () => switchView('puzzles'));
if (btnStatsView) btnStatsView.addEventListener('click', () => switchView('stats'));
btnWikiView.addEventListener('click', () => switchView('wiki'));

function buildPuzzles() {
  if (!puzzlesListEl) return;
  puzzlesListEl.innerHTML = '';
  for (const pz of TAMERLANE_PUZZLES) {
    const card = document.createElement('div');
    card.className = 'puzzle-card';
    card.innerHTML = `<h4>${pz.title}</h4><p style="font-size:0.84rem;margin:6px 0;">${pz.desc}</p><button class="btn btn-primary" style="width:100%;">تحميل اللغز</button>`;
    card.querySelector('button').addEventListener('click', () => {
      modeSelect.value = 'pvp';
      switchView('play');
      startNewGame();
      engine.board.clear();
      for (const item of pz.setup) {
        engine.board.set(keyOf(item.f, item.r), { color: item.c, type: item.t, pawnStage: 0, parked: false, immune: false });
      }
      engine.turn = pz.turn;
      refreshAll();
      showToast(`تلميح: ${pz.hint}`);
    });
    puzzlesListEl.appendChild(card);
  }
}

function renderStatsView() {
  if (!statsSummaryEl || !savedGamesListEl) return;
  const scStats = getStockCamelStats();
  statsSummaryEl.innerHTML = `
    <div class="stat-card"><div>تصنيف Elo المحلي</div><div class="stat-val">${playerStats.elo}</div></div>
    <div class="stat-card"><div>الفوز / الخسارة / التعادل</div><div class="stat-val">${playerStats.wins} / ${playerStats.losses} / ${playerStats.draws}</div></div>
    <div class="stat-card"><div>مباريات تعلّمها ستوك جمل</div><div class="stat-val">${scStats.gamesLearned}</div></div>
    <div class="stat-card"><div>عمق / عقد ستوك جمل</div><div class="stat-val">${scStats.depth} / ${scStats.nodes}</div></div>
  `;
  const games = loadSavedGames();
  savedGamesListEl.innerHTML = games.length === 0 ? '<p style="font-size:0.85rem;">لا توجد مباريات محفوظة بعد.</p>' : '';
  for (const g of games) {
    const row = document.createElement('div');
    row.className = 'saved-game-row';
    row.innerHTML = `<span>${g.date} — ${g.resultText} (${g.movesCount} نقلة)</span>`;
    savedGamesListEl.appendChild(row);
  }
}

if (btnResetStats) {
  btnResetStats.addEventListener('click', () => {
    playerStats = { elo: 1200, wins: 0, losses: 0, draws: 0, pieceMoves: {} };
    saveStats(playerStats);
    resetStockCamelWeights();
    renderStatsView();
    showToast('تمت إعادة ضبط الإحصائيات وأوزان ستوك جمل');
  });
}

if (btnZen) {
  btnZen.addEventListener('click', () => {
    prefs.zenMode = !prefs.zenMode;
    savePrefs(prefs);
    applyPrefsToUI();
  });
}

if (btnPrefBlindfold) {
  btnPrefBlindfold.addEventListener('click', () => {
    prefs.blindfold = !prefs.blindfold;
    savePrefs(prefs);
    applyPrefsToUI();
    boardUI.render();
  });
}

if (btnPrefCoords) {
  btnPrefCoords.addEventListener('click', () => {
    prefs.coordsMode = prefs.coordsMode === 'hidden' ? 'inside' : 'hidden';
    savePrefs(prefs);
    applyPrefsToUI();
    boardUI.render();
  });
}

if (btnPrefSpeech) {
  btnPrefSpeech.addEventListener('click', () => {
    prefs.speechEnabled = !prefs.speechEnabled;
    savePrefs(prefs);
    applyPrefsToUI();
  });
}

document.querySelectorAll('.seg-group[data-pref="timeControl"] .seg-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    prefs.timeControl = btn.dataset.val;
    savePrefs(prefs);
    applyPrefsToUI();
    initClocksFromPref();
  });
});

if (btnOpenExport && exportModal) {
  btnOpenExport.addEventListener('click', () => exportModal.classList.remove('hidden'));
}
if (btnExportClose && exportModal) {
  btnExportClose.addEventListener('click', () => exportModal.classList.add('hidden'));
}

if (btnExportPGN) {
  btnExportPGN.addEventListener('click', () => {
    navigator.clipboard?.writeText(exportPGN(engine)).catch(() => {});
    exportModal?.classList.add('hidden');
    showToast('تم نسخ سجل المباراة (PGN)');
  });
}

if (btnExportFEN) {
  btnExportFEN.addEventListener('click', () => {
    navigator.clipboard?.writeText(exportCustomFEN(engine)).catch(() => {});
    exportModal?.classList.add('hidden');
    showToast('تم نسخ الموضع (FEN)');
  });
}

if (btnExportPNG) {
  btnExportPNG.addEventListener('click', () => {
    exportModal?.classList.add('hidden');
    showToast('لقطة الشاشة: استخدم Ctrl+P أو أداة القص لحفظ الرقعة');
  });
}

if (btnBackMainline) {
  btnBackMainline.addEventListener('click', () => {
    if (!reviewMode || !inVariation) return;
    inVariation = false;
    boardEl.classList.remove('variation-board');
    if (variationBannerEl) variationBannerEl.classList.add('hidden');
    reviewTimeline = [...mainLineTimeline];
    btnBackMainline.classList.add('hidden');
    if (btnPlayFromHere) btnPlayFromHere.classList.add('hidden');
    jumpToReview(variationBranchIndex);
  });
}

if (btnPlayFromHere) {
  btnPlayFromHere.addEventListener('click', () => {
    if (!reviewMode) return;
    reviewMode = false;
    inVariation = false;
    boardEl.classList.remove('variation-board');
    if (variationBannerEl) variationBannerEl.classList.add('hidden');
    modeSelect.value = 'ai';
    evalBarEl.classList.add('hidden');
    reviewControlsEl.classList.add('hidden');
    reviewInfoEl.classList.add('hidden');
    if (reviewToolsEl) reviewToolsEl.classList.add('hidden');
    btnBackMainline?.classList.add('hidden');
    btnPlayFromHere.classList.add('hidden');
    boardUI.clearArrow();
    refreshAll();
    maybeTriggerAI();
  });
}

if (btnToggleGraph) {
  btnToggleGraph.addEventListener('click', () => {
    showEvalGraph = !showEvalGraph;
    btnToggleGraph.classList.toggle('active', showEvalGraph);
    if (evalGraphEl) evalGraphEl.classList.toggle('hidden', !showEvalGraph);
  });
}

if (btnExitZen) {
  btnExitZen.addEventListener('click', () => {
    prefs.zenMode = false;
    savePrefs(prefs);
    applyPrefsToUI();
  });
}

document.addEventListener('keydown', (e) => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
  if (e.key === 'f' || e.key === 'F') {
    boardUI.setFlipped(!boardUI.flipped);
    previewBoardUI.setFlipped(boardUI.flipped);
    if (reviewMode) showAnalysisForCurrent();
  } else if (e.key === 'z' || e.key === 'Z') btnZen?.click();
  else if (e.key === 'Escape' && prefs.zenMode) btnExitZen?.click();
});

buildPuzzles();
applyPrefsToUI();

if (btnHomeResume) {
  btnHomeResume.addEventListener('click', () => switchView('play'));
}

let aiSetupChoice = { level: 'hard', color: 'w', variant: 'classic' };

document.querySelectorAll('.seg-group[data-ai-setup]').forEach((group) => {
  const key = group.dataset.aiSetup;
  group.querySelectorAll('.seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      aiSetupChoice[key] = btn.dataset.val;
      group.querySelectorAll('.seg-btn').forEach((b) => b.classList.toggle('active', b === btn));
    });
  });
});

btnHomePlayAI.addEventListener('click', () => {
  if (aiSetupModal) {
    aiSetupModal.classList.remove('hidden');
  }
});

if (btnAiSetupCancel) {
  btnAiSetupCancel.addEventListener('click', () => {
    aiSetupModal.classList.add('hidden');
  });
}

if (btnAiSetupStart) {
  btnAiSetupStart.addEventListener('click', () => {
    aiSetupModal.classList.add('hidden');
    modeSelect.value = 'ai';
    aiLevelSelect.value = aiSetupChoice.level;
    aiColorSelect.value =
      aiSetupChoice.color === 'random'
        ? Math.random() < 0.5
          ? COLORS.WHITE
          : COLORS.BLACK
        : aiSetupChoice.color;
    variantSelect.value = aiSetupChoice.variant;
    switchView('play');
    startNewGame();
  });
}

btnHomePlayPvP.addEventListener('click', () => {
  modeSelect.value = 'pvp';
  switchView('play');
  startNewGame();
});

if (btnHomeSelfPlay) {
  btnHomeSelfPlay.addEventListener('click', () => {
    modeSelect.value = 'selfplay';
    switchView('play');
    startNewGame();
  });
}

btnHomeAnalyze.addEventListener('click', () => {
  modeSelect.value = 'pvp';
  switchView('play');
  startNewGame();
  enterReviewMode(0);
});

btnHomeWiki.addEventListener('click', () => switchView('wiki'));

function confirmSettingReset(selectEl, prevVal) {
  if (engine.moveLog.length > 0 && !engine.gameOver && !reviewMode) {
    openConfirmModal('بدء مباراة جديدة', 'تغيير هذا الإعداد سيبدأ مباراة جديدة. هل تريد المتابعة؟', () => {
      startNewGame();
    });
    btnConfirmNo.addEventListener('click', () => {
      selectEl.value = prevVal;
    }, { once: true });
  } else {
    startNewGame();
  }
}

[modeSelect, aiColorSelect, variantSelect].forEach((sel) => {
  let prev = sel.value;
  sel.addEventListener('focus', () => { prev = sel.value; });
  sel.addEventListener('change', () => confirmSettingReset(sel, prev));
});

if (btnOpenSettings) {
  btnOpenSettings.addEventListener('click', () => {
    syncSettingsUI();
    settingsModal.classList.remove('hidden');
  });
}

if (btnSettingsClose) {
  btnSettingsClose.addEventListener('click', () => {
    settingsModal.classList.add('hidden');
  });
}

function syncSettingsUI() {
  document.querySelectorAll('.seg-group').forEach((group) => {
    const targetId = group.dataset.target;
    const sel = document.getElementById(targetId);
    if (!sel) return;
    group.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.val === sel.value);
    });
  });
}

document.querySelectorAll('.seg-group').forEach((group) => {
  const targetId = group.dataset.target;
  const sel = document.getElementById(targetId);
  if (!sel) return;
  group.querySelectorAll('.seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const prev = sel.value;
      const nextVal = btn.dataset.val;
      if (prev === nextVal) return;
      sel.value = nextVal;
      syncSettingsUI();
      if (targetId === 'select-ai-level') return;
      confirmSettingReset(sel, prev);
    });
  });
});

const btnLang = document.getElementById('btn-lang');
let currentLang = getSavedLang();

function applyLanguage(lang) {
  currentLang = lang === 'en' ? 'en' : 'ar';
  saveLang(currentLang);
  const t = I18N[currentLang];
  document.documentElement.lang = currentLang;
  document.documentElement.dir = currentLang === 'en' ? 'ltr' : 'rtl';
  if (btnLang) btnLang.textContent = t.langBtn;

  const brandSpan = document.querySelector('.brand span');
  if (brandSpan) brandSpan.textContent = t.brand;
  if (btnHomeView) btnHomeView.textContent = t.navHome;
  if (btnPlayView) btnPlayView.textContent = t.navPlay;
  if (btnPuzzlesView) btnPuzzlesView.textContent = t.navPuzzles;
  if (btnStatsView) btnStatsView.textContent = t.navStats;
  if (btnWikiView) btnWikiView.textContent = t.navWiki;

  setBtnLabel(btnZen, t.zen);
  setBtnLabel(btnFlip, t.flip);
  setBtnLabel(btnMute, soundFX.muted ? t.unmute : t.mute);
  setBtnLabel(btnNewGame, t.newGame);
  setBtnLabel(btnUndo, t.takeback);
  setBtnLabel(btnOfferDraw, t.offerDraw);
  setBtnLabel(btnResign, t.resign);
  setBtnLabel(btnAnalyzeToggle, t.analyze);
  setBtnLabel(kingSwapBtn, t.kingSwap);

  const h1 = document.querySelector('.home-menu-card h1');
  if (h1) h1.textContent = t.homeTitle;
  const sub = document.querySelector('.home-subtitle');
  if (sub) sub.textContent = t.homeSubtitle;
  setBtnLabel(btnHomeResume, t.resumeGame);
  setBtnLabel(btnHomePlayAI, t.playAI);
  setBtnLabel(btnHomePlayPvP, t.playPvP);
  setBtnLabel(btnHomeSelfPlay, t.selfPlay);
  setBtnLabel(btnHomeAnalyze, t.analyzeBoard);
  setBtnLabel(btnHomeWiki, t.navWiki);
  setBtnLabel(btnOpenSettings, t.settings);
  if (btnAiSetupStart) btnAiSetupStart.textContent = t.startPlay;
  if (btnAiSetupCancel) btnAiSetupCancel.textContent = t.cancel;
  if (btnSettingsClose) btnSettingsClose.textContent = t.close;
  if (btnExitZen) btnExitZen.textContent = t.exitZen;
  if (themeSelect && t.themes) {
    Array.from(themeSelect.options).forEach((opt, idx) => {
      if (t.themes[idx]) opt.textContent = t.themes[idx];
    });
  }
  boardUI.render();
  previewBoardUI.render();
  updateStatus();
}

if (btnLang) {
  btnLang.addEventListener('click', () => {
    applyLanguage(currentLang === 'ar' ? 'en' : 'ar');
  });
}

applyLanguage(currentLang);
buildWiki();
boardEl.dataset.theme = themeSelect.value;
refreshAll();
