import { parentPort, workerData } from 'node:worker_threads';
import { TamerlaneEngine, keyOf } from '../js/engine.js';
import { FastBoard, rebuildEvalTables, moveFrom, moveTo } from '../js/camel-fast.js';
import { StockCamelEngine } from '../js/stockcamel.js';
import { COLORS, NUM_FILES } from '../js/constants.js';

const engineA = new StockCamelEngine();
const engineB = new StockCamelEngine();

function createEndgameBoard(templateIdx) {
  const ge = new TamerlaneEngine('classic');
  ge.board.clear();
  ge.citadelOccupant = { white: null, black: null };
  ge.turn = COLORS.BLACK;

  if (templateIdx % 3 === 0) {
    // سيناريو +18 نقطة للأسود ضد ملك أبيض وحيد
    ge.board.set(keyOf(5, 1), { type: 'king', color: COLORS.WHITE });
    ge.board.set(keyOf(5, 6), { type: 'king', color: COLORS.BLACK });
    ge.board.set(keyOf(2, 5), { type: 'rook', color: COLORS.BLACK });
    ge.board.set(keyOf(8, 5), { type: 'rook', color: COLORS.BLACK });
    ge.board.set(keyOf(4, 4), { type: 'giraffe', color: COLORS.BLACK });
    ge.board.set(keyOf(6, 4), { type: 'picket', color: COLORS.BLACK });
  } else if (templateIdx % 3 === 1) {
    // ملك + رخان ضد ملك
    ge.board.set(keyOf(5, 2), { type: 'king', color: COLORS.WHITE });
    ge.board.set(keyOf(5, 7), { type: 'king', color: COLORS.BLACK });
    ge.board.set(keyOf(1, 6), { type: 'rook', color: COLORS.BLACK });
    ge.board.set(keyOf(9, 6), { type: 'rook', color: COLORS.BLACK });
  } else {
    // ملك + رخ + زرافة ضد ملك
    ge.board.set(keyOf(4, 3), { type: 'king', color: COLORS.WHITE });
    ge.board.set(keyOf(6, 7), { type: 'king', color: COLORS.BLACK });
    ge.board.set(keyOf(2, 6), { type: 'rook', color: COLORS.BLACK });
    ge.board.set(keyOf(7, 5), { type: 'giraffe', color: COLORS.BLACK });
  }

  return FastBoard.fromEngine(ge);
}

function playFastEndgame(wWeights, templateIdx, maxPlies = 70, depth = 3) {
  const fb = createEndgameBoard(templateIdx);
  engineA.weights = wWeights;
  rebuildEvalTables(wWeights);

  const history = new Set();
  for (let ply = 0; ply < maxPlies; ply++) {
    const status = fb.isGameEnded();
    if (status.ended) {
      if (status.winner === 1) return { win: 1, plies: ply };
      if (status.winner === 0) return { win: -1, plies: ply };
      return { win: 0, plies: ply };
    }
    const key = `${fb.hashLo}:${fb.hashHi}`;
    history.add(key);

    const res = engineA.searchFast(fb, depth, 60, history);
    if (!res.move) break;
    fb.doMove(res.move);
  }
  return { win: 0, plies: maxPlies };
}

function playFastSelfPlay(wWhite, wBlack, seed, maxPlies = 110, depth = 3) {
  const ge = new TamerlaneEngine('classic');
  const fb = FastBoard.fromEngine(ge);
  const history = new Set();
  const bookSamples = [];

  // تنويع الافتتاح في أول نقلتين
  for (let openPly = 0; openPly < 2; openPly++) {
    const legal = fb.getLegalMovesList();
    if (legal.length === 0) break;
    const idx = (seed * 31 + openPly * 17) % legal.length;
    fb.doMove(legal[idx]);
  }

  for (let ply = 2; ply < maxPlies; ply++) {
    const status = fb.isGameEnded();
    if (status.ended) {
      return { winner: status.winner, plies: ply, bookSamples };
    }
    const key = `${fb.hashLo}:${fb.hashHi}`;
    if (history.has(key)) {
      return { winner: -1, plies: ply, bookSamples };
    }
    history.add(key);

    const activeWeights = fb.turn === 0 ? wWhite : wBlack;
    const eng = fb.turn === 0 ? engineA : engineB;
    eng.weights = activeWeights;
    rebuildEvalTables(activeWeights);

    const res = eng.searchFast(fb, depth, 75, history);
    if (!res.move) break;

    if (ply < 10) {
      const fSq = moveFrom(res.move);
      const tSq = moveTo(res.move);
      bookSamples.push({
        bookKey: fb.getBookKey(),
        turn: fb.turn,
        fromF: fSq % NUM_FILES,
        fromR: Math.floor(fSq / NUM_FILES),
        toF: tSq % NUM_FILES,
        toR: Math.floor(tSq / NUM_FILES)
      });
    }
    fb.doMove(res.move);
  }
  const evalEnd = fb.evaluateFast(0, wWhite);
  const winner = evalEnd > 250 ? 0 : evalEnd < -250 ? 1 : -1;
  return { winner, plies: maxPlies, bookSamples };
}

parentPort.on('message', (task) => {
  if (task.type === 'endgame') {
    let score = 0;
    let wins = 0;
    for (let i = 0; i < task.count; i++) {
      const r = playFastEndgame(task.weights, task.offset + i, 70, task.depth || 3);
      if (r.win === 1) {
        wins++;
        score += 1 + Math.max(0, (70 - r.plies) / 70) * 0.5;
      } else if (r.win === -1) {
        score -= 1;
      }
    }
    parentPort.postMessage({ id: task.id, wins, score, count: task.count });
  } else if (task.type === 'selfplay') {
    let plusScore = 0;
    const bookSamples = [];
    for (let i = 0; i < task.count; i++) {
      const swap = (task.offset + i) % 2 === 1;
      const wW = swap ? task.wMinus : task.wPlus;
      const wB = swap ? task.wPlus : task.wMinus;
      const r = playFastSelfPlay(wW, wB, task.offset + i + 1, 100, task.depth || 3);
      if (r.winner === 0) plusScore += swap ? -1 : 1;
      else if (r.winner === 1) plusScore += swap ? 1 : -1;
      for (const s of r.bookSamples) {
        bookSamples.push({ ...s, winner: r.winner });
      }
    }
    parentPort.postMessage({ id: task.id, plusScore, count: task.count, bookSamples });
  }
});
