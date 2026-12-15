import { parentPort, workerData } from 'node:worker_threads';
import { TamerlaneEngine } from '../js/engine.js';
import { StockCamelEngine } from '../js/stockcamel.js';
import { FastBoard, rebuildEvalTables } from '../js/camel-fast.js';
import { COLORS } from '../js/constants.js';

const { pairs, wPlus, wMinus, maxPlies, maxDepth, timeBudget } = workerData;

const scPlus = new StockCamelEngine();
const scMinus = new StockCamelEngine();

function playSingleGame(openingMoves, whiteEngineSc, blackEngineSc) {
  const engine = new TamerlaneEngine('classic');
  for (const om of openingMoves) {
    engine.makeMove(om);
  }

  const bookRecords = [];
  let plies = openingMoves.length;

  while (!engine.gameOver && plies < maxPlies) {
    if (engine.pendingCitadelChoice) {
      engine.resolveCitadelChoice('draw');
      break;
    }
    const activeSc = engine.turn === COLORS.WHITE ? whiteEngineSc : blackEngineSc;
    activeSc.weights = engine.turn === COLORS.WHITE ? whiteEngineSc.weights : blackEngineSc.weights;
    rebuildEvalTables(activeSc.weights);

    const fb = FastBoard.fromEngine(engine);
    const bKey = fb.getBookKey();
    const move = activeSc.chooseBestMove(engine, 'medium', { maxDepth, timeBudget, skipBook: true });
    if (!move) break;

    if (plies < 8) {
      bookRecords.push({
        key: bKey,
        color: engine.turn,
        move: { fromF: move.fromF, fromR: move.fromR, toF: move.toF, toR: move.toR },
        score: activeSc.lastStats.score
      });
    }

    engine.makeMove(move);
    plies++;
  }

  let winner = engine.gameOver && engine.result ? engine.result.winner : null;
  if (!engine.gameOver) {
    const evalW = whiteEngineSc.evaluate(engine, COLORS.WHITE);
    if (evalW > 180) winner = COLORS.WHITE;
    else if (evalW < -180) winner = COLORS.BLACK;
  }

  return { winner, bookRecords };
}

scPlus.weights = { ...wPlus };
scMinus.weights = { ...wMinus };

let plusScore = 0;
let minusScore = 0;
let wWins = 0;
let bWins = 0;
let draws = 0;
const allBook = [];

for (const opening of pairs) {
  // مباراة 1: +delta بالأبيض ضد -delta بالأسود
  const g1 = playSingleGame(opening, scPlus, scMinus);
  if (g1.winner === COLORS.WHITE) { plusScore += 1; wWins++; }
  else if (g1.winner === COLORS.BLACK) { minusScore += 1; bWins++; }
  else { plusScore += 0.5; minusScore += 0.5; draws++; }
  allBook.push({ winner: g1.winner, records: g1.bookRecords });

  // مباراة 2: -delta بالأبيض ضد +delta بالأسود (إلغاء تحيّز اللون الأول)
  const g2 = playSingleGame(opening, scMinus, scPlus);
  if (g2.winner === COLORS.WHITE) { minusScore += 1; wWins++; }
  else if (g2.winner === COLORS.BLACK) { plusScore += 1; bWins++; }
  else { plusScore += 0.5; minusScore += 0.5; draws++; }
  allBook.push({ winner: g2.winner, records: g2.bookRecords });
}

parentPort.postMessage({ plusScore, minusScore, wWins, bWins, draws, allBook });
