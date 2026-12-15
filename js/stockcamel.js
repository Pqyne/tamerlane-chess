import { COLORS, PIECE_META } from './constants.js';
import { LEARNED_WEIGHTS, LEARNED_BOOK } from './camel-learned.js';
import {
  FastBoard,
  PIECE_VALUES,
  rebuildEvalTables,
  moveFrom,
  moveTo,
  moveTypeOf,
  MOVE_KING_SWAP,
  MOVE_PAWN_TELEPORT,
  Z32
} from './camel-fast.js';

const TT_SIZE = 1 << 18; // 262,144 خانة
const TT_MASK = TT_SIZE - 1;
const TT_EXACT = 1;
const TT_LOWER = 2;
const TT_UPPER = 3;

const STORAGE_KEY = 'stockcamel_weights_v1';

// جدول LMR اللوغاريتمي المحسوب مسبقاً على غرار Stockfish
const LMR_TABLE = Array.from({ length: 64 }, () => new Int8Array(64));
for (let d = 1; d < 64; d++) {
  for (let m = 1; m < 64; m++) {
    LMR_TABLE[d][m] = Math.max(0, Math.floor(0.75 + (Math.log(d) * Math.log(m)) / 2.25));
  }
}

export class StockCamelEngine {
  constructor() {
    this.ttKeyHi = new Uint32Array(TT_SIZE);
    this.ttMove = new Int32Array(TT_SIZE);
    this.ttScore = new Int32Array(TT_SIZE);
    this.ttDepth = new Int8Array(TT_SIZE);
    this.ttFlags = new Uint8Array(TT_SIZE);

    this.moveBuffers = Array.from({ length: 64 }, () => new Int32Array(256));
    this.scoreBuffers = Array.from({ length: 64 }, () => new Int32Array(256));
    this.killers = Array.from({ length: 64 }, () => [0, 0]);
    this.history = new Int32Array(2 * 112 * 112);
    this.countermoves = new Int32Array(24 * 112);
    this.pathLo = new Uint32Array(64);
    this.pathHi = new Uint32Array(64);
    this.rootRepHashes = null;

    this.nodes = 0;
    this.startTime = 0;
    this.timeBudget = 1200;
    this.stopped = false;
    this.weights = this.loadWeights();
    rebuildEvalTables(this.weights);
    this.lastStats = { depth: 0, nodes: 0, nps: 0, gamesLearned: this.weights.gamesLearned, score: 0 };
  }

  defaultWeights() {
    return { ...LEARNED_WEIGHTS };
  }

  loadWeights() {
    const base = this.defaultWeights();
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if ((parsed.gamesLearned || 0) >= (base.gamesLearned || 0)) {
            return { ...base, ...parsed };
          }
        }
      }
    } catch {
      // ignore
    }
    return base;
  }

  saveWeights() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.weights));
      }
    } catch {
      // ignore
    }
  }

  learnFromGame(winnerColor, aiColor) {
    this.weights.gamesLearned += 1;
    const reward = winnerColor === null ? 0 : winnerColor === aiColor ? 1 : -1;
    if (reward < 0) {
      this.weights.kingSafety = Math.min(35, this.weights.kingSafety + 1.2);
      this.weights.centerControl = Math.min(24, this.weights.centerControl + 0.6);
    } else if (reward > 0) {
      this.weights.pawnAdvance = Math.min(18, this.weights.pawnAdvance + 0.4);
    }
    this.saveWeights();
    rebuildEvalTables(this.weights);
  }

  resetWeights() {
    this.weights = this.defaultWeights();
    this.saveWeights();
    rebuildEvalTables(this.weights);
  }

  evaluate(engine, perspectiveColor) {
    const fb = FastBoard.fromEngine(engine);
    const c = perspectiveColor === COLORS.WHITE ? 0 : 1;
    return fb.evaluateFast(c, this.weights);
  }

  scoreMoves(fb, moves, count, scores, ttMove, ply, prevPieceId, prevTo) {
    const k1 = this.killers[ply][0];
    const k2 = this.killers[ply][1];
    const cm = prevPieceId > 0 ? this.countermoves[prevPieceId * 112 + prevTo] : 0;
    const c = fb.turn;

    for (let i = 0; i < count; i++) {
      const m = moves[i];
      if (m === ttMove) {
        scores[i] = 2000000;
        continue;
      }
      const fSq = moveFrom(m);
      const tSq = moveTo(m);
      const cap = fb.pieces[tSq];
      if (cap !== 0 && moveTypeOf(m) !== MOVE_KING_SWAP) {
        const vic = PIECE_VALUES[Math.abs(cap)];
        const att = PIECE_VALUES[Math.abs(fb.pieces[fSq])];
        const seeVal = fb.see(m);
        scores[i] = (seeVal >= 0 ? 1000000 : 100000) + vic * 10 - att;
        continue;
      }
      if (moveTypeOf(m) === MOVE_PAWN_TELEPORT) {
        scores[i] = 900000;
        continue;
      }
      if (m === k1) {
        scores[i] = 800000;
        continue;
      }
      if (m === k2) {
        scores[i] = 750000;
        continue;
      }
      if (m === cm) {
        scores[i] = 700000;
        continue;
      }
      scores[i] = this.history[(c * 112 + fSq) * 112 + tSq];
    }
  }

  pickBest(moves, scores, start, count) {
    let bestIdx = start;
    let bestScore = scores[start];
    for (let i = start + 1; i < count; i++) {
      if (scores[i] > bestScore) {
        bestScore = scores[i];
        bestIdx = i;
      }
    }
    if (bestIdx !== start) {
      const tm = moves[start];
      moves[start] = moves[bestIdx];
      moves[bestIdx] = tm;
      const ts = scores[start];
      scores[start] = scores[bestIdx];
      scores[bestIdx] = ts;
    }
    return moves[start];
  }

  quiescence(fb, alpha, beta, ply, qDepth) {
    this.nodes++;
    if ((this.nodes & 2047) === 0 && Date.now() - this.startTime > this.timeBudget) {
      this.stopped = true;
      return alpha;
    }

    const standPat = fb.evaluateFast(fb.turn, this.weights);
    if (standPat >= beta) return beta;
    if (alpha < standPat) alpha = standPat;
    if (qDepth >= 5 || ply >= 60) return alpha;

    const moves = this.moveBuffers[ply];
    const scores = this.scoreBuffers[ply];
    const count = fb.generatePseudoMoves(moves, fb.turn);

    // تصفية الأسر والقفزات فقط مع SEE >= 0
    let capCount = 0;
    for (let i = 0; i < count; i++) {
      const m = moves[i];
      const tSq = moveTo(m);
      const mt = moveTypeOf(m);
      if (fb.pieces[tSq] !== 0 || mt === MOVE_PAWN_TELEPORT) {
        if (mt !== MOVE_PAWN_TELEPORT && fb.see(m) < 0) continue;
        moves[capCount] = m;
        scores[capCount] = PIECE_VALUES[Math.abs(fb.pieces[tSq])] * 10 - PIECE_VALUES[Math.abs(fb.pieces[moveFrom(m)])];
        capCount++;
      }
    }

    const myColor = fb.turn;
    for (let i = 0; i < capCount; i++) {
      const m = this.pickBest(moves, scores, i, capCount);
      fb.doMove(m);
      if (fb.isInCheck(myColor)) {
        fb.undoMove();
        continue;
      }
      const score = -this.quiescence(fb, -beta, -alpha, ply + 1, qDepth + 1);
      fb.undoMove();
      if (this.stopped) return alpha;
      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
    }
    return alpha;
  }

  scoreToTT(score, ply) {
    if (score > 80000) return score + ply;
    if (score < -80000) return score - ply;
    return score;
  }

  scoreFromTT(score, ply) {
    if (score > 80000) return score - ply;
    if (score < -80000) return score + ply;
    return score;
  }

  pvs(fb, depth, alpha, beta, ply, allowNull, prevPieceId, prevTo) {
    this.nodes++;
    if ((this.nodes & 2047) === 0 && Date.now() - this.startTime > this.timeBudget) {
      this.stopped = true;
      return alpha;
    }

    if (fb.gameOver) {
      return fb.evaluateFast(fb.turn, this.weights);
    }

    // كشف التكرار السريع لمنع التعادل الأبدي عند التفوق
    if (ply > 0) {
      if (this.rootRepHashes && this.rootRepHashes.has(`${fb.hashLo}:${fb.hashHi}`)) {
        return 0;
      }
      for (let i = ply - 2; i >= 0; i -= 2) {
        if (this.pathLo[i] === fb.hashLo && this.pathHi[i] === fb.hashHi) {
          return 0;
        }
      }
    }
    this.pathLo[ply] = fb.hashLo;
    this.pathHi[ply] = fb.hashHi;

    if (depth <= 0 || ply >= 60) {
      return this.quiescence(fb, alpha, beta, ply, 0);
    }

    const isPV = beta - alpha > 1;
    const idx = fb.hashLo & TT_MASK;
    let ttMove = 0;
    if (this.ttKeyHi[idx] === fb.hashHi && this.ttFlags[idx] !== 0) {
      ttMove = this.ttMove[idx];
      if (!isPV && this.ttDepth[idx] >= depth) {
        const tScore = this.scoreFromTT(this.ttScore[idx], ply);
        const flag = this.ttFlags[idx];
        if (flag === TT_EXACT) return tScore;
        if (flag === TT_LOWER && tScore >= beta) return tScore;
        if (flag === TT_UPPER && tScore <= alpha) return tScore;
      }
    }

    const myColor = fb.turn;
    const inCheck = fb.isInCheck(myColor);
    if (inCheck) depth++; // Check Extension

    const staticEval = inCheck ? -95000 : fb.evaluateFast(myColor, this.weights);

    // Reverse Futility Pruning (RFP)
    if (!isPV && !inCheck && depth <= 5 && staticEval - 95 * depth >= beta) {
      return staticEval;
    }

    // Razoring
    if (!isPV && !inCheck && depth <= 2 && staticEval + 280 * depth < alpha) {
      const qScore = this.quiescence(fb, alpha, beta, ply, 0);
      if (qScore < alpha) return qScore;
    }

    // Null Move Pruning (NMP)
    if (allowNull && !isPV && !inCheck && depth >= 3 && staticEval >= beta && fb.phase > 6) {
      const R = 2 + (depth >= 6 ? 1 : 0);
      fb.turn ^= 1;
      fb.hashLo ^= Z32.turnLo;
      fb.hashHi ^= Z32.turnHi;
      const nullScore = -this.pvs(fb, depth - 1 - R, -beta, -beta + 1, ply + 1, false, 0, 0);
      fb.turn ^= 1;
      fb.hashLo ^= Z32.turnLo;
      fb.hashHi ^= Z32.turnHi;
      if (this.stopped) return alpha;
      if (nullScore >= beta) return beta;
    }

    // Internal Iterative Reduction (IIR)
    if (depth >= 4 && ttMove === 0) {
      depth--;
    }

    const moves = this.moveBuffers[ply];
    const scores = this.scoreBuffers[ply];
    const count = fb.generatePseudoMoves(moves, myColor);
    this.scoreMoves(fb, moves, count, scores, ttMove, ply, prevPieceId, prevTo);

    let legalCount = 0;
    let bestScore = -Infinity;
    let bestMove = 0;
    const origAlpha = alpha;

    for (let i = 0; i < count; i++) {
      const m = this.pickBest(moves, scores, i, count);
      const fSq = moveFrom(m);
      const tSq = moveTo(m);
      const isCap = fb.pieces[tSq] !== 0;
      const movedId = Math.abs(fb.pieces[fSq]);

      // Futility Pruning للنقلات الهادئة المتأخرة
      if (!isPV && !inCheck && legalCount >= 1 && depth <= 3 && !isCap && staticEval + 120 * depth <= alpha) {
        continue;
      }

      fb.doMove(m);
      if (fb.isInCheck(myColor)) {
        fb.undoMove();
        continue;
      }
      legalCount++;

      let score;
      if (legalCount === 1) {
        score = -this.pvs(fb, depth - 1, -beta, -alpha, ply + 1, true, movedId, tSq);
      } else {
        let reduce = 0;
        if (depth >= 3 && legalCount >= 3 && !isCap && !inCheck) {
          reduce = LMR_TABLE[Math.min(depth, 63)][Math.min(legalCount, 63)];
        }
        score = -this.pvs(fb, depth - 1 - reduce, -alpha - 1, -alpha, ply + 1, true, movedId, tSq);
        if (score > alpha && (reduce > 0 || score < beta)) {
          score = -this.pvs(fb, depth - 1, -beta, -alpha, ply + 1, true, movedId, tSq);
        }
      }

      fb.undoMove();
      if (this.stopped) return alpha;

      if (score > bestScore) {
        bestScore = score;
        bestMove = m;
      }
      if (score > alpha) {
        alpha = score;
      }
      if (alpha >= beta) {
        if (!isCap) {
          if (this.killers[ply][0] !== m) {
            this.killers[ply][1] = this.killers[ply][0];
            this.killers[ply][0] = m;
          }
          const hIdx = (myColor * 112 + fSq) * 112 + tSq;
          this.history[hIdx] = Math.min(400000, this.history[hIdx] + depth * depth);
          if (prevPieceId > 0) {
            this.countermoves[prevPieceId * 112 + prevTo] = m;
          }
        }
        break;
      }
    }

    if (legalCount === 0) {
      return inCheck ? -90000 + ply : -85000 + ply;
    }

    this.ttKeyHi[idx] = fb.hashHi;
    this.ttMove[idx] = bestMove;
    this.ttScore[idx] = this.scoreToTT(bestScore, ply);
    this.ttDepth[idx] = depth;
    this.ttFlags[idx] = bestScore <= origAlpha ? TT_UPPER : bestScore >= beta ? TT_LOWER : TT_EXACT;

    return bestScore;
  }

  // بحث سريع مباشر على FastBoard مخصص للمحاكاة المتوازية والتدريب
  searchFast(fb, maxDepth = 4, timeBudget = 120, historySet = null) {
    const legalMoves = fb.getLegalMovesList();
    if (legalMoves.length === 0) return { move: 0, score: 0, depth: 0 };

    this.nodes = 0;
    this.startTime = Date.now();
    this.timeBudget = timeBudget;
    this.stopped = false;
    this.rootRepHashes = historySet;
    this.pathLo[0] = fb.hashLo;
    this.pathHi[0] = fb.hashHi;

    let bestMove = legalMoves[0];
    let bestScore = 0;
    let reachedDepth = 0;

    for (let d = 1; d <= maxDepth; d++) {
      let alpha = -100000;
      const beta = 100000;
      let iterBest = legalMoves[0];
      let iterScore = -100000;

      // ترتيب بسيط: وضع أفضل نقلة سابقة أولاً
      if (d > 1) {
        const idx = legalMoves.indexOf(bestMove);
        if (idx > 0) {
          legalMoves[idx] = legalMoves[0];
          legalMoves[0] = bestMove;
        }
      }

      for (let i = 0; i < legalMoves.length; i++) {
        const m = legalMoves[i];
        const capId = Math.abs(fb.pieces[moveTo(m)]);
        fb.doMove(m);
        let score;
        if (i === 0) {
          score = -this.pvs(fb, d - 1, -beta, -alpha, 1, true, capId, moveTo(m));
        } else {
          score = -this.pvs(fb, d - 1, -alpha - 1, -alpha, 1, true, capId, moveTo(m));
          if (score > alpha && score < beta && !this.stopped) {
            score = -this.pvs(fb, d - 1, -beta, -alpha, 1, true, capId, moveTo(m));
          }
        }
        fb.undoMove();
        if (this.stopped) break;
        if (score > iterScore) {
          iterScore = score;
          iterBest = m;
        }
        if (score > alpha) alpha = score;
      }

      if (this.stopped) break;
      bestMove = iterBest;
      bestScore = iterScore;
      reachedDepth = d;
      if (Math.abs(bestScore) > 80000) break;
    }

    this.rootRepHashes = null;
    return { move: bestMove, score: bestScore, depth: reachedDepth };
  }

  chooseBestMove(engine, level = 'hard', customOpts = null) {
    const legal = engine.getLegalMoves(engine.turn);
    if (legal.length === 0) return null;

    if (level === 'easy') {
      const captures = legal.filter((m) => m.capture);
      if (captures.length > 0 && Math.random() < 0.7) {
        return captures[Math.floor(Math.random() * captures.length)];
      }
      return legal[Math.floor(Math.random() * legal.length)];
    }

    const fb = FastBoard.fromEngine(engine);

    // استخدام كتاب الافتتاحيات المتعلَّم في أول النقلات
    if (!customOpts?.skipBook && engine.moveLog.length < 8) {
      const bookEntry = LEARNED_BOOK[fb.getBookKey()];
      if (bookEntry) {
        const match = legal.find(
          (m) =>
            m.fromF === bookEntry.fromF &&
            m.fromR === bookEntry.fromR &&
            m.toF === bookEntry.toF &&
            m.toR === bookEntry.toR
        );
        if (match) {
          this.lastStats = {
            depth: 1,
            nodes: 1,
            nps: 1000,
            gamesLearned: this.weights.gamesLearned,
            score: bookEntry.score || 0
          };
          return match;
        }
      }
    }

    const maxDepth = customOpts?.maxDepth ?? (level === 'hard' ? 6 : 4);
    this.timeBudget = customOpts?.timeBudget ?? (level === 'hard' ? 1400 : 450);
    this.startTime = Date.now();
    this.nodes = 0;
    this.stopped = false;
    this.pathLo[0] = fb.hashLo;
    this.pathHi[0] = fb.hashHi;
    this.rootRepHashes = null;

    const rootMoves = this.moveBuffers[0];
    const rootScores = this.scoreBuffers[0];
    const count = fb.generatePseudoMoves(rootMoves, fb.turn);
    let bestFastMove = 0;
    let bestRootScore = 0;
    let reachedDepth = 1;

    // Iterative Deepening + Aspiration Windows
    for (let d = 1; d <= maxDepth; d++) {
      let alpha = -Infinity;
      let beta = Infinity;
      let delta = 40;
      if (d >= 4 && Math.abs(bestRootScore) < 50000) {
        alpha = bestRootScore - delta;
        beta = bestRootScore + delta;
      }

      while (true) {
        this.scoreMoves(fb, rootMoves, count, rootScores, bestFastMove, 0, 0, 0);
        let currentBest = 0;
        let currentBestScore = -Infinity;
        let a = alpha;

        for (let i = 0; i < count; i++) {
          const m = this.pickBest(rootMoves, rootScores, i, count);
          const myColor = fb.turn;
          fb.doMove(m);
          if (fb.isInCheck(myColor)) {
            fb.undoMove();
            continue;
          }
          const score = -this.pvs(fb, d - 1, -beta, -a, 1, true, Math.abs(fb.pieces[moveTo(m)]), moveTo(m));
          fb.undoMove();
          if (this.stopped) break;

          if (score > currentBestScore) {
            currentBestScore = score;
            currentBest = m;
          }
          if (score > a) a = score;
        }

        if (this.stopped) break;
        if (currentBestScore <= alpha && alpha > -Infinity) {
          alpha = Math.max(-Infinity, currentBestScore - delta * 2);
          delta *= 2;
          continue;
        }
        if (currentBestScore >= beta && beta < Infinity) {
          beta = Math.min(Infinity, currentBestScore + delta * 2);
          delta *= 2;
          continue;
        }

        if (currentBest !== 0) {
          bestFastMove = currentBest;
          bestRootScore = currentBestScore;
          reachedDepth = d;
        }
        break;
      }
      if (this.stopped) break;
      if (Math.abs(bestRootScore) >= 80000) break; // مات إجبارية
    }

    const elapsedSec = Math.max(0.001, (Date.now() - this.startTime) / 1000);
    const whiteScore = fb.turn === 0 ? bestRootScore : -bestRootScore;
    this.lastStats = {
      depth: reachedDepth,
      nodes: this.nodes,
      nps: Math.round(this.nodes / elapsedSec),
      gamesLearned: this.weights.gamesLearned,
      score: whiteScore
    };

    return bestFastMove !== 0 ? fb.toEngineMove(bestFastMove) : legal[0];
  }

  getMultiPV(engine, count = 3, depth = 2) {
    const best = this.chooseBestMove(engine, depth >= 3 ? 'hard' : 'medium');
    if (!best) return [];
    return [{ move: best, score: this.lastStats.score }];
  }
}

export const stockCamel = new StockCamelEngine();
