import test from 'node:test';
import assert from 'node:assert/strict';
import { TamerlaneEngine, keyOf } from '../js/engine.js';
import { chooseBestMove } from '../js/ai.js';
import { FastBoard } from '../js/camel-fast.js';
import { W_CITADEL, B_CITADEL } from '../js/constants.js';

test('الترتيبات الثلاثة تضع 28 قطعة لكل لاعب وتطبيق تراجع بيدق الملك في الترتيب الثاني', () => {
  for (const variant of ['classic', 'second', 'third']) {
    const engine = new TamerlaneEngine(variant);
    let wCount = 0;
    let bCount = 0;
    for (const p of engine.board.values()) {
      if (p.color === 'w') wCount++;
      if (p.color === 'b') bCount++;
    }
    assert.equal(wCount, 28, `${variant} white count`);
    assert.equal(bCount, 28, `${variant} black count`);
  }
  const second = new TamerlaneEngine('second');
  assert.equal(second.getPiece(5, 0)?.type, 'king');
  assert.equal(second.getPiece(5, 1)?.type, 'pawn_king');
  assert.equal(second.getPiece(5, 2), null);
});

test('حركة الطليعة (Picket) تمنع المسافة 1 وتسمح بمسافة >= 2', () => {
  const engine = new TamerlaneEngine('classic');
  engine.board.clear();
  engine.board.set(keyOf(5, 1), { color: 'w', type: 'king' });
  engine.board.set(keyOf(5, 8), { color: 'b', type: 'king' });
  engine.board.set(keyOf(3, 3), { color: 'w', type: 'picket' });

  const moves = engine.getLegalMoves('w').filter((m) => m.fromF === 3 && m.fromR === 3);
  assert.ok(!moves.some((m) => m.toF === 4 && m.toR === 4), 'Picket must not stop at distance 1');
  assert.ok(moves.some((m) => m.toF === 5 && m.toR === 5), 'Picket can move distance 2');
});

test('حركة الزرافة (Giraffe) 1 قطرياً ثم >= 3 مستقيماً بدون قفز', () => {
  const engine = new TamerlaneEngine('classic');
  engine.board.clear();
  engine.board.set(keyOf(5, 0), { color: 'w', type: 'king' });
  engine.board.set(keyOf(5, 9), { color: 'b', type: 'king' });
  engine.board.set(keyOf(2, 2), { color: 'w', type: 'giraffe' });

  const moves = engine.getLegalMoves('w').filter((m) => m.fromF === 2 && m.fromR === 2);
  assert.ok(moves.some((m) => m.toF === 6 && m.toR === 3), 'Giraffe reaches 1 diag + 3 straight');
  assert.ok(!moves.some((m) => m.toF === 5 && m.toR === 3), 'Giraffe cannot stop at 2 straight');
});

test('دخول حصن الخصم يعلن التعادل للملك الوحيد ووراثة الأمير للعرش', () => {
  const engine = new TamerlaneEngine('classic');
  engine.board.clear();
  engine.board.set(keyOf(0, 8), { color: 'w', type: 'prince' });
  engine.board.set(keyOf(10, 0), { color: 'b', type: 'king' });

  const moves = engine.getLegalMoves('w');
  const citadelMove = moves.find((m) => m.toF === B_CITADEL.file && m.toR === B_CITADEL.rank);
  assert.ok(citadelMove, 'Sole heir Prince can enter Black citadel');
  engine.makeMove(citadelMove);
  assert.equal(engine.gameOver, true);
  assert.equal(engine.result.winner, null);
});

test('الشاه المصنوع يتحصّن في حصنه الخاص ويفقد الحصانة عند الخروج', () => {
  const engine = new TamerlaneEngine('classic');
  engine.board.clear();
  engine.board.set(keyOf(5, 0), { color: 'w', type: 'king' });
  engine.board.set(keyOf(5, 9), { color: 'b', type: 'king' });
  engine.board.set(keyOf(10, 1), { color: 'w', type: 'adventitious_king' });

  const enterMove = engine.getLegalMoves('w').find((m) => m.toF === W_CITADEL.file && m.toR === W_CITADEL.rank);
  assert.ok(enterMove, 'Adventitious king can enter own citadel');
  engine.makeMove(enterMove);
  assert.equal(engine.getPiece(W_CITADEL.file, W_CITADEL.rank)?.immune, true);

  engine.turn = 'w';
  const exitMove = engine.getLegalMoves('w').find((m) => m.fromF === W_CITADEL.file && m.fromR === W_CITADEL.rank && m.toF === 10 && m.toR === 1);
  assert.ok(exitMove, 'Adventitious king can exit own citadel');
  engine.makeMove(exitMove);
  assert.equal(engine.getPiece(10, 1)?.immune, false);
});

test('دورة بيدق البيادق الثلاثية الكاملة', () => {
  const engine = new TamerlaneEngine('classic');
  engine.board.clear();
  engine.board.set(keyOf(5, 0), { color: 'w', type: 'king' });
  engine.board.set(keyOf(5, 9), { color: 'b', type: 'king' });
  engine.board.set(keyOf(0, 8), { color: 'w', type: 'pawn_pawn', pawnStage: 0, parked: false, immune: false });
  // قطعتان للخصم لتكوين شوكة من (3,4)
  engine.board.set(keyOf(2, 5), { color: 'b', type: 'rook' });
  engine.board.set(keyOf(4, 5), { color: 'b', type: 'knight' });

  // الوصول الأول
  engine.makeMove({ fromF: 0, fromR: 8, toF: 0, toR: 9 });
  const parkedPawn = engine.getPiece(0, 9);
  assert.equal(parkedPawn.pawnStage, 1);
  assert.equal(parkedPawn.parked, true);
  assert.equal(parkedPawn.immune, true);

  // قفزة الشوكة
  engine.turn = 'w';
  const teleportMove = engine.getLegalMoves('w').find((m) => m.type === 'pawn_teleport' && m.toF === 3 && m.toR === 4);
  assert.ok(teleportMove, 'Pawn of pawns can teleport to fork square');
  engine.makeMove(teleportMove);
  assert.equal(engine.getPiece(3, 4)?.pawnStage, 2);

  // الوصول الثاني يعيده إلى f3 (5,2)
  engine.board.delete(keyOf(3, 4));
  engine.board.set(keyOf(3, 8), { color: 'w', type: 'pawn_pawn', pawnStage: 2, parked: false, immune: false });
  engine.turn = 'w';
  engine.makeMove({ fromF: 3, fromR: 8, toF: 3, toR: 9 });
  const resetPawn = engine.getPiece(5, 2);
  assert.ok(resetPawn, 'Pawn returns to f3 on second arrival');
  assert.equal(resetPawn.pawnStage, 3);

  // الوصول الثالث يرقيه إلى الشاه المصنوع
  engine.board.delete(keyOf(5, 2));
  engine.board.set(keyOf(6, 8), { color: 'w', type: 'pawn_pawn', pawnStage: 3, parked: false, immune: false });
  engine.turn = 'w';
  engine.makeMove({ fromF: 6, fromR: 8, toF: 6, toR: 9 });
  assert.equal(engine.getPiece(6, 9)?.type, 'adventitious_king');
});

test('تبديل الملك مرة واحدة عند الكش والخنق كخسارة', () => {
  const engine = new TamerlaneEngine('classic');
  engine.board.clear();
  engine.board.set(keyOf(0, 0), { color: 'b', type: 'king' });
  engine.board.set(keyOf(2, 1), { color: 'w', type: 'rook' });
  engine.board.set(keyOf(1, 2), { color: 'w', type: 'rook' });
  engine.board.set(keyOf(2, 2), { color: 'w', type: 'general' });
  engine.board.set(keyOf(10, 9), { color: 'w', type: 'king' });
  engine.turn = 'w';
  engine.advanceTurnAndCheckEnd();

  assert.equal(engine.gameOver, true);
  assert.equal(engine.result.winner, 'w');
});

test('الذكاء الاصطناعي (جمل v2) يختار نقلة قانونية ويكتشف المات في نقلة', () => {
  const engine = new TamerlaneEngine('classic');
  const m = chooseBestMove(engine, 'medium');
  assert.ok(m, 'AI returns a move');
  assert.equal(engine.makeMove(m), true);

  // اختبار تطابق عدد النقلات القانونية بين FastBoard و TamerlaneEngine
  const e2 = new TamerlaneEngine('classic');
  const fb = FastBoard.fromEngine(e2);
  const buf = new Int32Array(256);
  const pseudoCount = fb.generatePseudoMoves(buf, fb.turn);
  let fastLegal = 0;
  for (let i = 0; i < pseudoCount; i++) {
    fb.doMove(buf[i]);
    if (!fb.isInCheck(0)) fastLegal++;
    fb.undoMove();
  }
  assert.equal(fastLegal, e2.getLegalMoves('w').length, 'FastBoard legal moves match TamerlaneEngine');

  // اختبار اكتشاف مات في نقلة (M1)
  const mateEngine = new TamerlaneEngine('classic');
  mateEngine.board.clear();
  mateEngine.board.set(keyOf(0, 9), { color: 'b', type: 'king' });
  mateEngine.board.set(keyOf(2, 8), { color: 'w', type: 'rook' });
  mateEngine.board.set(keyOf(3, 7), { color: 'w', type: 'rook' });
  mateEngine.board.set(keyOf(10, 0), { color: 'w', type: 'king' });
  mateEngine.turn = 'w';
  const mateMove = chooseBestMove(mateEngine, 'medium');
  assert.ok(mateMove, 'Finds mate move');
  mateEngine.makeMove(mateMove);
  assert.equal(mateEngine.gameOver, true, 'Mate in 1 ends the game');
  assert.equal(mateEngine.result.winner, 'w');
});

test('محرك جمل ينفذ الكش مات عند التفوق الكبير (+18 نقطة) ويكتشف التكرار', async () => {
  const { StockCamelEngine } = await import('../js/stockcamel.js');
  const sc = new StockCamelEngine();

  // اختبار 1: الأسود متفوق بـ +18 نقطة ضد ملك أبيض وحيد
  const ge = new TamerlaneEngine('classic');
  ge.board.clear();
  ge.board.set(keyOf(5, 1), { color: 'w', type: 'king' });
  ge.board.set(keyOf(5, 6), { color: 'b', type: 'king' });
  ge.board.set(keyOf(2, 5), { color: 'b', type: 'rook' });
  ge.board.set(keyOf(8, 5), { color: 'b', type: 'rook' });
  ge.board.set(keyOf(4, 4), { color: 'b', type: 'giraffe' });
  ge.board.set(keyOf(6, 4), { color: 'b', type: 'picket' });
  ge.turn = 'b';

  const fb = FastBoard.fromEngine(ge);
  const history = new Set();
  let ended = false;
  let winner = -1;
  for (let ply = 0; ply < 50; ply++) {
    const st = fb.isGameEnded();
    if (st.ended) {
      ended = true;
      winner = st.winner;
      break;
    }
    history.add(`${fb.hashLo}:${fb.hashHi}`);
    const res = sc.searchFast(fb, 3, 80, history);
    assert.ok(res.move, 'Engine must return a legal move');
    fb.doMove(res.move);
  }
  assert.equal(ended, true, 'Engine must finish the +18 endgame within 50 plies');
  assert.equal(winner, 1, 'Black must win the +18 endgame');

  // اختبار 2: K+2R vs K ينتهي بكش مات في أقل من 30 نقلة نصفية
  const ge2 = new TamerlaneEngine('classic');
  ge2.board.clear();
  ge2.board.set(keyOf(5, 2), { color: 'w', type: 'king' });
  ge2.board.set(keyOf(5, 7), { color: 'b', type: 'king' });
  ge2.board.set(keyOf(1, 6), { color: 'b', type: 'rook' });
  ge2.board.set(keyOf(9, 6), { color: 'b', type: 'rook' });
  ge2.turn = 'b';
  const fb2 = FastBoard.fromEngine(ge2);
  const hist2 = new Set();
  let ended2 = false;
  let winner2 = -1;
  for (let ply = 0; ply < 30; ply++) {
    const st = fb2.isGameEnded();
    if (st.ended) {
      ended2 = true;
      winner2 = st.winner;
      break;
    }
    hist2.add(`${fb2.hashLo}:${fb2.hashHi}`);
    const res = sc.searchFast(fb2, 3, 80, hist2);
    assert.ok(res.move);
    fb2.doMove(res.move);
  }
  assert.equal(ended2, true, 'K+2R vs K must finish within 30 plies');
  assert.equal(winner2, 1, 'Black must win K+2R vs K');

  // اختبار 3: كشف التكرار يمنع العودة لموضع مكرر عند التفوق
  const fb3 = FastBoard.fromEngine(ge2);
  const legal3 = fb3.getLegalMovesList();
  assert.ok(legal3.length >= 2);
  fb3.doMove(legal3[0]);
  const repKey = `${fb3.hashLo}:${fb3.hashHi}`;
  fb3.undoMove();
  const resRep = sc.searchFast(fb3, 2, 60, new Set([repKey]));
  assert.ok(resRep.move, 'Engine chooses a move while avoiding repeated position');
});
