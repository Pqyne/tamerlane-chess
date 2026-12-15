import { TamerlaneEngine } from './engine.js';
import { stockCamel } from './stockcamel.js';
import { rebuildEvalTables } from './camel-fast.js';

self.onmessage = (e) => {
  const { id, cmd, boardEntries, turn, kingSwapUsed, citadelSwapUsed, variantId, level, weights } = e.data;
  if (weights) {
    stockCamel.weights = { ...stockCamel.weights, ...weights };
    rebuildEvalTables(stockCamel.weights);
  }

  const engine = new TamerlaneEngine(variantId || 'classic');
  engine.board = new Map(boardEntries);
  engine.turn = turn;
  engine.kingSwapUsed = kingSwapUsed || { w: false, b: false };
  engine.citadelSwapUsed = citadelSwapUsed || { w: false, b: false };
  engine.gameOver = false;
  engine.result = null;

  if (cmd === 'bestmove' || cmd === 'analyze') {
    const move = stockCamel.chooseBestMove(engine, level || 'medium');
    self.postMessage({
      id,
      move,
      stats: stockCamel.lastStats
    });
  }
};
