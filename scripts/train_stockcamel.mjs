import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { Worker } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { TamerlaneEngine } from '../js/engine.js';
import { StockCamelEngine } from '../js/stockcamel.js';
import { LEARNED_WEIGHTS, LEARNED_BOOK } from '../js/camel-learned.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const LEARNED_PATH = path.join(ROOT, 'js', 'camel-learned.js');
const SIM_WORKER_PATH = path.join(__dirname, 'sim_worker.mjs');

if (process.argv.includes('--bench')) {
  const sc = new StockCamelEngine();
  const engine = new TamerlaneEngine('classic');
  const t0 = Date.now();
  const move = sc.chooseBestMove(engine, 'hard', { skipBook: true });
  const dt = Date.now() - t0;
  console.log('Benchmark Camel v2 (hard):', {
    move: `${move.fromF},${move.fromR}->${move.toF},${move.toR}`,
    depth: sc.lastStats.depth,
    nodes: sc.lastStats.nodes,
    nps: sc.lastStats.nps,
    timeMs: dt
  });
  process.exit(0);
}

function getArg(name, fallback) {
  const idx = process.argv.indexOf(name);
  if (idx !== -1 && process.argv[idx + 1]) {
    const v = Number(process.argv[idx + 1]);
    if (!Number.isNaN(v) && v >= 0) return v;
  }
  return fallback;
}

const TOTAL_GAMES = getArg('--games', 2000);
const TOTAL_ENDGAMES = getArg('--endgames', 400);
const NUM_WORKERS = Math.min(14, Math.max(1, os.cpus().length - 2));

class WorkerPool {
  constructor(size, workerPath) {
    this.workers = Array.from({ length: size }, () => new Worker(workerPath));
  }

  runBatch(tasks) {
    return Promise.all(
      tasks.map((task, idx) => {
        const w = this.workers[idx % this.workers.length];
        return new Promise((resolve, reject) => {
          const onMsg = (msg) => {
            if (msg.id === task.id) {
              w.off('message', onMsg);
              w.off('error', onErr);
              resolve(msg);
            }
          };
          const onErr = (err) => {
            w.off('message', onMsg);
            w.off('error', onErr);
            reject(err);
          };
          w.on('message', onMsg);
          w.on('error', onErr);
          w.postMessage(task);
        });
      })
    );
  }

  async close() {
    await Promise.all(this.workers.map((w) => w.terminate()));
  }
}

function clampWeights(w) {
  w.centerControl = Math.max(8, Math.min(35, Math.round(w.centerControl)));
  w.pawnAdvanceMG = Math.max(5, Math.min(28, Math.round(w.pawnAdvanceMG)));
  w.pawnAdvanceEG = Math.max(8, Math.min(35, Math.round(w.pawnAdvanceEG)));
  w.kingSafety = Math.max(10, Math.min(45, Math.round(w.kingSafety)));
  w.citadelThreat = Math.max(12, Math.min(55, Math.round(w.citadelThreat)));
  w.mopupEdgeWeight = Math.max(12, Math.min(55, Math.round(w.mopupEdgeWeight)));
  w.mopupKingDistWeight = Math.max(8, Math.min(45, Math.round(w.mopupKingDistWeight)));
  w.mopupBoxShrinkWeight = Math.max(18, Math.min(75, Math.round(w.mopupBoxShrinkWeight)));
  w.mopupPieceCloseWeight = Math.max(3, Math.min(20, Math.round(w.mopupPieceCloseWeight)));
  return w;
}

async function main() {
  const tStart = Date.now();
  const pool = new WorkerPool(NUM_WORKERS, SIM_WORKER_PATH);
  let weights = { ...LEARNED_WEIGHTS };
  const book = { ...LEARNED_BOOK };

  console.log(`Starting parallel Camel training on ${NUM_WORKERS} workers...`);
  console.log(`Endgame drills: ${TOTAL_ENDGAMES}, Self-play games: ${TOTAL_GAMES}`);

  // المرحلة 1: تدريب SPSA على نهايات الكش مات (Mop-Up KXK)
  const endgameKeys = ['mopupEdgeWeight', 'mopupKingDistWeight', 'mopupBoxShrinkWeight', 'mopupPieceCloseWeight'];
  const egBatchSize = 56;
  const egSteps = Math.max(1, Math.ceil(TOTAL_ENDGAMES / egBatchSize));

  for (let step = 0; step < egSteps; step++) {
    const delta = {};
    const wPlus = { ...weights };
    const wMinus = { ...weights };
    for (const k of endgameKeys) {
      delta[k] = Math.random() < 0.5 ? 3 : -3;
      wPlus[k] += delta[k];
      wMinus[k] -= delta[k];
    }
    clampWeights(wPlus);
    clampWeights(wMinus);

    const perWorker = Math.max(1, Math.ceil(egBatchSize / NUM_WORKERS));
    const plusTasks = Array.from({ length: NUM_WORKERS }, (_, i) => ({
      id: `eg_p_${step}_${i}`,
      type: 'endgame',
      weights: wPlus,
      count: perWorker,
      offset: step * 100 + i * perWorker,
      depth: 3
    }));
    const minusTasks = Array.from({ length: NUM_WORKERS }, (_, i) => ({
      id: `eg_m_${step}_${i}`,
      type: 'endgame',
      weights: wMinus,
      count: perWorker,
      offset: step * 100 + i * perWorker,
      depth: 3
    }));

    const [plusRes, minusRes] = await Promise.all([pool.runBatch(plusTasks), pool.runBatch(minusTasks)]);
    const plusScore = plusRes.reduce((s, r) => s + r.score, 0);
    const minusScore = minusRes.reduce((s, r) => s + r.score, 0);
    const plusWins = plusRes.reduce((s, r) => s + r.wins, 0);
    const totalCount = plusRes.reduce((s, r) => s + r.count, 0);

    const diff = plusScore - minusScore;
    if (diff !== 0) {
      const lr = 0.35;
      for (const k of endgameKeys) {
        weights[k] += lr * Math.sign(diff) * delta[k];
      }
      clampWeights(weights);
    }
    console.log(`Endgame step ${step + 1}/${egSteps}: checkmate rate ${plusWins}/${totalCount}`);
  }

  // المرحلة 2: تدريب SPSA عبر مباريات كاملة متوازية + تحديث كتاب الافتتاحيات
  const spKeys = ['centerControl', 'pawnAdvanceMG', 'pawnAdvanceEG', 'kingSafety', 'citadelThreat'];
  const spBatchSize = 140;
  const spSteps = Math.max(1, Math.ceil(TOTAL_GAMES / spBatchSize));
  const bookAgg = new Map();

  for (let step = 0; step < spSteps; step++) {
    const delta = {};
    const wPlus = { ...weights };
    const wMinus = { ...weights };
    for (const k of spKeys) {
      delta[k] = Math.random() < 0.5 ? 2 : -2;
      wPlus[k] += delta[k];
      wMinus[k] -= delta[k];
    }
    clampWeights(wPlus);
    clampWeights(wMinus);

    const perWorker = Math.max(1, Math.ceil(spBatchSize / NUM_WORKERS));
    const tasks = Array.from({ length: NUM_WORKERS }, (_, i) => ({
      id: `sp_${step}_${i}`,
      type: 'selfplay',
      wPlus,
      wMinus,
      count: perWorker,
      offset: step * 200 + i * perWorker,
      depth: 3
    }));

    const results = await pool.runBatch(tasks);
    const netScore = results.reduce((s, r) => s + r.plusScore, 0);
    const played = results.reduce((s, r) => s + r.count, 0);
    weights.gamesLearned += played;

    if (netScore !== 0) {
      const lr = 0.25;
      for (const k of spKeys) {
        weights[k] += lr * Math.sign(netScore) * delta[k];
      }
      clampWeights(weights);
    }

    for (const r of results) {
      for (const s of r.bookSamples) {
        if (s.winner === -1) continue;
        const winForMover = s.winner === s.turn ? 1 : 0;
        const moveKey = `${s.fromF},${s.fromR}->${s.toF},${s.toR}`;
        if (!bookAgg.has(s.bookKey)) bookAgg.set(s.bookKey, new Map());
        const m = bookAgg.get(s.bookKey);
        const cur = m.get(moveKey) || { fromF: s.fromF, fromR: s.fromR, toF: s.toF, toR: s.toR, wins: 0, total: 0 };
        cur.wins += winForMover;
        cur.total += 1;
        m.set(moveKey, cur);
      }
    }

    console.log(`Self-play step ${step + 1}/${spSteps}: played ${played} games (total learned: ${weights.gamesLearned})`);
  }

  // تحديث LEARNED_BOOK بأفضل النقلات المجربة
  for (const [bKey, movesMap] of bookAgg.entries()) {
    let best = null;
    let bestRate = -1;
    for (const entry of movesMap.values()) {
      if (entry.total < 3) continue;
      const rate = entry.wins / entry.total;
      if (rate > bestRate) {
        bestRate = rate;
        best = entry;
      }
    }
    if (best) {
      book[bKey] = {
        fromF: best.fromF,
        fromR: best.fromR,
        toF: best.toF,
        toR: best.toR,
        score: Math.round(bestRate * 100)
      };
    }
  }

  await pool.close();

  const out = `// المعرفة المتعلّمة لمحرك جمل (تُحدَّث تلقائياً بواسطة scripts/train_stockcamel.mjs)
export const LEARNED_WEIGHTS = ${JSON.stringify(weights, null, 2)};

export const LEARNED_BOOK = ${JSON.stringify(book, null, 2)};
`;
  fs.writeFileSync(LEARNED_PATH, out, 'utf8');

  const elapsed = ((Date.now() - tStart) / 1000).toFixed(1);
  console.log(`Training complete in ${elapsed}s! Saved to js/camel-learned.js (gamesLearned=${weights.gamesLearned}, book=${Object.keys(book).length})`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
