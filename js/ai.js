import { stockCamel } from './stockcamel.js';

let worker = null;
let reqSeq = 0;
const pending = new Map();

function ensureWorker() {
  if (worker || typeof Worker === 'undefined') return worker;
  try {
    worker = new Worker(new URL('./camel-worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = (e) => {
      const { id, move, stats } = e.data;
      if (stats) stockCamel.lastStats = stats;
      const resolver = pending.get(id);
      if (resolver) {
        pending.delete(id);
        resolver({ move, stats });
      }
    };
    worker.onerror = () => {
      worker = null;
    };
  } catch {
    worker = null;
  }
  return worker;
}

export function cancelWorkerSearch() {
  for (const [, resolve] of pending.entries()) {
    resolve(null);
  }
  pending.clear();
}

export function chooseBestMoveAsync(engine, level = 'hard') {
  const w = ensureWorker();
  if (!w) {
    const move = stockCamel.chooseBestMove(engine, level);
    return Promise.resolve({ move, stats: stockCamel.lastStats });
  }
  const id = ++reqSeq;
  return new Promise((resolve) => {
    pending.set(id, resolve);
    w.postMessage({
      id,
      cmd: 'bestmove',
      boardEntries: Array.from(engine.board.entries()),
      turn: engine.turn,
      kingSwapUsed: engine.kingSwapUsed,
      citadelSwapUsed: engine.citadelSwapUsed,
      variantId: engine.variantId,
      level,
      weights: stockCamel.weights
    });
  });
}

export function analyzePositionAsync(engine, level = 'hard') {
  return chooseBestMoveAsync(engine, level);
}

export function ponderPosition(engine, level = 'hard') {
  const w = ensureWorker();
  if (!w || engine.gameOver) return;
  w.postMessage({
    id: -1,
    cmd: 'bestmove',
    boardEntries: Array.from(engine.board.entries()),
    turn: engine.turn,
    kingSwapUsed: engine.kingSwapUsed,
    citadelSwapUsed: engine.citadelSwapUsed,
    variantId: engine.variantId,
    level,
    weights: stockCamel.weights
  });
}

export function evaluateBoard(engine, perspectiveColor) {
  return stockCamel.evaluate(engine, perspectiveColor);
}

export function chooseBestMove(engine, level = 'hard') {
  return stockCamel.chooseBestMove(engine, level);
}

export function getMultiPV(engine, count = 3, depth = 2) {
  return stockCamel.getMultiPV(engine, count, depth);
}

export function learnFromGame(winnerColor, aiColor) {
  stockCamel.learnFromGame(winnerColor, aiColor);
}

export function resetStockCamelWeights() {
  stockCamel.resetWeights();
}

export function getStockCamelStats() {
  return stockCamel.lastStats || { depth: 0, nodes: 0, nps: 0, gamesLearned: stockCamel.weights.gamesLearned, score: 0 };
}
