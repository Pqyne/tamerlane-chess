import {
  FILES,
  NUM_FILES,
  NUM_RANKS,
  W_CITADEL,
  B_CITADEL,
  getPieceImagePath,
  PIECE_META
} from './constants.js';
import { keyOf, isWhiteCitadel, isBlackCitadel } from './engine.js';

export class BoardUI {
  constructor(containerEl, engine, callbacks, arrowsEl = null) {
    this.container = containerEl;
    this.arrowsEl = arrowsEl;
    this.engine = engine;
    this.callbacks = callbacks;
    this.flipped = false;
    this.selected = null; // { file, rank }
    this.legalForSelected = [];
    this.swapMode = false;
    this.hoverTimer = null;
    this.userArrows = [];
    this.userCircles = new Map();
    this.rightDragStart = null;
    this.currentDrawing = null;
    this.premove = null;
    this.blindfold = false;
    this.coordsMode = 'inside';
    this.legalStyle = 'dots';
    this.lastAnimatedKey = null;
    this.dragState = null;

    window.addEventListener('pointermove', (e) => {
      if (!this.dragState) return;
      const ds = this.dragState;
      const dx = e.clientX - ds.startX;
      const dy = e.clientY - ds.startY;
      if (!ds.active && Math.hypot(dx, dy) > 4) {
        ds.active = true;
        this.selected = { file: ds.file, rank: ds.rank };
        this.legalForSelected = ds.legalForSelected;
        ds.img.style.position = 'fixed';
        ds.img.style.width = `${ds.size}px`;
        ds.img.style.height = `${ds.size}px`;
        ds.img.style.zIndex = '1000';
        ds.img.style.pointerEvents = 'none';
        ds.img.style.transform = 'translate(-50%, -50%) scale(1.12)';
      }
      if (ds.active) {
        ds.img.style.left = `${e.clientX}px`;
        ds.img.style.top = `${e.clientY}px`;
      }
    });

    window.addEventListener('pointerup', (e) => {
      if (!this.dragState) return;
      const ds = this.dragState;
      this.dragState = null;
      if (!ds.active) return;

      ds.img.style.position = '';
      ds.img.style.width = '';
      ds.img.style.height = '';
      ds.img.style.left = '';
      ds.img.style.top = '';
      ds.img.style.zIndex = '';
      ds.img.style.pointerEvents = '';
      ds.img.style.transform = '';

      const els = document.elementsFromPoint(e.clientX, e.clientY);
      const sqEl = els.find((el) => el.classList && el.classList.contains('sq'));
      if (sqEl && sqEl.dataset.file !== undefined && sqEl.dataset.rank !== undefined) {
        const tf = Number(sqEl.dataset.file);
        const tr = Number(sqEl.dataset.rank);
        const move = this.legalForSelected.find((m) => m.toF === tf && m.toR === tr);
        if (move) {
          this.clearSelection();
          this.callbacks.onMove(move);
          return;
        }
      }
      this.render();
    });
    this.container.addEventListener('mouseleave', () => {
      if (this.hoverTimer) {
        clearTimeout(this.hoverTimer);
        this.hoverTimer = null;
      }
    });
    this.container.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (this.selected) {
        this.clearSelection();
        this.render();
      }
    });
  }

  canInteract() {
    if (this.callbacks && typeof this.callbacks.canInteract === 'function') {
      return this.callbacks.canInteract();
    }
    return true;
  }

  clearArrow() {
    if (this.arrowsEl) this.arrowsEl.innerHTML = '';
  }

  drawArrows(items = []) {
    if (!this.arrowsEl) return;
    this.lastEngineArrows = items || [];
    this.renderOverlay();
  }

  renderOverlay() {
    if (!this.arrowsEl) return;
    const engineItems = this.lastEngineArrows || [];
    const allArrows = [
      ...engineItems,
      ...this.userArrows.map((a) => ({ move: a, color: a.color, width: 12 })),
      ...(this.currentDrawing && (this.currentDrawing.fromF !== this.currentDrawing.toF || this.currentDrawing.fromR !== this.currentDrawing.toR)
        ? [{ move: this.currentDrawing, color: this.currentDrawing.color, width: 12 }]
        : [])
    ];
    const circles = Array.from(this.userCircles.entries());
    if (this.currentDrawing && this.currentDrawing.fromF === this.currentDrawing.toF && this.currentDrawing.fromR === this.currentDrawing.toR) {
      circles.push([keyOf(this.currentDrawing.fromF, this.currentDrawing.fromR), this.currentDrawing.color]);
    }

    if (allArrows.length === 0 && circles.length === 0) {
      this.arrowsEl.innerHTML = '';
      return;
    }

    const toSvgXY = (file, rank) => {
      const rowIdx = this.flipped ? rank : NUM_RANKS - 1 - rank;
      let colIdx;
      if (file === -1) colIdx = this.flipped ? 12 : 0;
      else if (file === 11) colIdx = this.flipped ? 0 : 12;
      else colIdx = 1 + (this.flipped ? NUM_FILES - 1 - file : file);
      return { x: colIdx * 100 + 50, y: rowIdx * 100 + 50 };
    };

    const defs = allArrows.map((item, idx) => `
      <marker id="arrow-head-${idx}" markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto">
        <path d="M0,0 L6,3 L0,6 Z" fill="${item.color || 'rgba(21, 120, 27, 0.85)'}" />
      </marker>
    `).join('');

    const circleSvg = circles.map(([k, col]) => {
      const [f, r] = k.split(',').map(Number);
      const p = toSvgXY(f, r);
      return `<circle cx="${p.x}" cy="${p.y}" r="42" fill="none" stroke="${col}" stroke-width="6" />`;
    }).join('');

    const lines = allArrows.map((item, idx) => {
      const p1 = toSvgXY(item.move.fromF, item.move.fromR);
      const p2 = toSvgXY(item.move.toF, item.move.toR);
      const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
      const endX = p2.x - Math.cos(angle) * 18;
      const endY = p2.y - Math.sin(angle) * 18;
      const sw = item.width || 14;
      const col = item.color || 'rgba(21, 120, 27, 0.85)';
      return `<line x1="${p1.x}" y1="${p1.y}" x2="${endX}" y2="${endY}" stroke="${col}" stroke-width="${sw}" stroke-linecap="round" marker-end="url(#arrow-head-${idx})" />`;
    }).join('');

    this.arrowsEl.innerHTML = `<defs>${defs}</defs>${circleSvg}${lines}`;
  }

  drawArrow(move, color = 'rgba(21, 120, 27, 0.85)') {
    if (!move) return;
    this.drawArrows([{ move, color, width: 14 }]);
  }

  setFlipped(flipped) {
    this.flipped = flipped;
    this.render();
  }

  clearSelection() {
    this.selected = null;
    this.legalForSelected = [];
    this.swapMode = false;
    if (this.hoverTimer) {
      clearTimeout(this.hoverTimer);
      this.hoverTimer = null;
    }
  }

  render() {
    if (this.hoverTimer) {
      clearTimeout(this.hoverTimer);
      this.hoverTimer = null;
    }
    this.container.innerHTML = '';
    const legalMoves = this.engine.getLegalMoves(this.engine.turn);
    const inCheckColor = this.engine.isInCheck(this.engine.turn) ? this.engine.turn : null;
    const royalsInCheck = inCheckColor ? this.engine.getRoyals(inCheckColor) : [];
    const attackedRoyals = !inCheckColor && typeof this.engine.getAttackedRoyals === 'function'
      ? this.engine.getAttackedRoyals(this.engine.turn)
      : [];
    const interactive = this.canInteract();

    const isStd = this.engine.variant === 'standard';
    if (isStd) {
      this.container.style.gridTemplateColumns = 'repeat(8, 1fr)';
      this.container.style.aspectRatio = '1 / 1';
    } else {
      this.container.style.gridTemplateColumns = '';
      this.container.style.aspectRatio = '';
    }

    const numRanks = isStd ? 8 : NUM_RANKS;
    const numCols = isStd ? 8 : 13;

    // الصفوف من الأعلى للأسفل
    for (let rowIdx = 0; rowIdx < numRanks; rowIdx++) {
      const rank = this.flipped ? rowIdx : numRanks - 1 - rowIdx;

      for (let colIdx = 0; colIdx < numCols; colIdx++) {
        let file = null;
        let isCitadelSlot = false;
        let citadelOwner = null;

        if (isStd) {
          file = this.flipped ? 7 - colIdx : colIdx;
        } else if (colIdx === 0) {
          isCitadelSlot = true;
          if (!this.flipped && rank === B_CITADEL.rank) {
            file = B_CITADEL.file;
            citadelOwner = 'b';
          } else if (this.flipped && rank === W_CITADEL.rank) {
            file = W_CITADEL.file;
            citadelOwner = 'w';
          }
        } else if (colIdx === 12) {
          isCitadelSlot = true;
          if (!this.flipped && rank === W_CITADEL.rank) {
            file = W_CITADEL.file;
            citadelOwner = 'w';
          } else if (this.flipped && rank === B_CITADEL.rank) {
            file = B_CITADEL.file;
            citadelOwner = 'b';
          }
        } else {
          const boardCol = colIdx - 1;
          file = this.flipped ? NUM_FILES - 1 - boardCol : boardCol;
        }

        const cell = document.createElement('div');
        if (isCitadelSlot && file === null) {
          cell.className = 'sq-spacer';
          this.container.appendChild(cell);
          continue;
        }

        const isLight = (file + rank) % 2 !== 0;
        cell.className = 'sq ' + (isCitadelSlot ? `citadel citadel-${citadelOwner}` : isLight ? 'light' : 'dark');
        cell.dataset.file = String(file);
        cell.dataset.rank = String(rank);

        if (isCitadelSlot) {
          const isEn = typeof document !== 'undefined' && document.documentElement.lang === 'en';
          cell.title = isEn
            ? (citadelOwner === 'w' ? 'White Citadel (Black Sanctuary)' : 'Black Citadel (White Sanctuary)')
            : (citadelOwner === 'w' ? 'حصن الأبيض (ملاذ الأسود)' : 'حصن الأسود (ملاذ الأبيض)');
          const badge = document.createElement('span');
          badge.className = 'citadel-label';
          badge.textContent = isEn
            ? (citadelOwner === 'w' ? 'Cit W' : 'Cit B')
            : (citadelOwner === 'w' ? 'حصن أ' : 'حصن س');
          cell.appendChild(badge);
        }

        // إحداثيات على الحواف
        if (!isCitadelSlot && this.coordsMode !== 'hidden') {
          if (colIdx === 1) {
            const rLabel = document.createElement('span');
            rLabel.className = 'coord coord-rank';
            rLabel.textContent = String(rank + 1);
            cell.appendChild(rLabel);
          }
          if (rowIdx === NUM_RANKS - 1) {
            const fLabel = document.createElement('span');
            fLabel.className = 'coord coord-file';
            fLabel.textContent = FILES[file];
            cell.appendChild(fLabel);
          }
        }

        // تمييز آخر نقلة
        const lm = this.engine.lastMove;
        if (lm && ((lm.fromF === file && lm.fromR === rank) || (lm.toF === file && lm.toR === rank))) {
          cell.classList.add('last-move');
        }

        // تمييز الكش أو تهديد قطعة ملكية إضافية
        if (royalsInCheck.some((r) => r.file === file && r.rank === rank)) {
          cell.classList.add('in-check');
        } else if (attackedRoyals.some((r) => r.file === file && r.rank === rank)) {
          cell.classList.add('royal-threat');
        }

        // تمييز المربع المحدد
        if (this.selected && this.selected.file === file && this.selected.rank === rank) {
          cell.classList.add('selected');
        }

        // علامات النقلات القانونية
        const matchingMoves = this.legalForSelected.filter((m) => m.toF === file && m.toR === rank);
        if (matchingMoves.length > 0 && this.legalStyle !== 'hidden') {
          const targetMove = matchingMoves[0];
          cell.classList.add(this.legalStyle === 'rings' ? 'legal-ring' : 'legal-target');
          if (targetMove.capture) {
            cell.classList.add('legal-capture');
          } else if (targetMove.type === 'king_swap') {
            cell.classList.add('legal-swap');
          } else if (targetMove.type === 'pawn_teleport' || targetMove.type === 'pawn_reset_home') {
            cell.classList.add('legal-teleport');
          }
        }

        // رسم القطعة
        const piece = this.engine.getPiece(file, rank);
        if (piece && !this.blindfold) {
          const img = document.createElement('img');
          img.src = getPieceImagePath(piece.color, piece.type);
          img.alt = PIECE_META[piece.type]?.nameAr || piece.type;
          img.className = 'piece-img';
          if (piece.immune) {
            cell.classList.add('immune-piece');
          }
          img.draggable = false;
          const canMovePiece = interactive && piece.color === this.engine.turn && !this.engine.gameOver;
          if (canMovePiece) img.classList.add('can-drag');
          const animKey = lm ? `${lm.fromF},${lm.fromR}->${lm.toF},${lm.toR}:${this.engine.moveLog.length}` : null;
          if (animKey && animKey !== this.lastAnimatedKey && lm.toF === file && lm.toR === rank) {
            this.lastAnimatedKey = animKey;
            const dx = (lm.fromF - lm.toF) * (this.flipped ? -100 : 100);
            const dy = (lm.fromR - lm.toR) * (this.flipped ? 100 : -100);
            img.style.transform = `translate(${dx}%, ${dy}%)`;
            img.style.transition = 'none';
            requestAnimationFrame(() => {
              requestAnimationFrame(() => {
                img.style.transition = 'transform 0.19s cubic-bezier(0.22, 1, 0.36, 1)';
                img.style.transform = 'translate(0, 0)';
              });
            });
          }
          img.addEventListener('pointerdown', (e) => {
            if (e.button !== 0 || !canMovePiece || !this.canInteract()) return;
            e.preventDefault();
            const rect = img.getBoundingClientRect();
            this.dragState = {
              img,
              file,
              rank,
              legalForSelected: legalMoves.filter((m) => m.fromF === file && m.fromR === rank),
              startX: e.clientX,
              startY: e.clientY,
              size: rect.width || 56,
              active: false
            };
          });
          cell.appendChild(img);
        }

        cell.addEventListener('dragover', (e) => {
          if (this.canInteract()) e.preventDefault();
        });
        cell.addEventListener('drop', (e) => {
          e.preventDefault();
          if (!this.canInteract()) return;
          this.handleSquareClick(file, rank, legalMoves);
        });
        cell.addEventListener('mousedown', (e) => {
          if (e.button === 2) {
            const col = e.shiftKey
              ? 'rgba(204, 51, 51, 0.85)'
              : e.altKey
              ? 'rgba(54, 146, 231, 0.85)'
              : e.ctrlKey
              ? 'rgba(230, 175, 46, 0.85)'
              : 'rgba(21, 120, 27, 0.85)';
            this.rightDragStart = { file, rank };
            this.currentDrawing = { fromF: file, fromR: rank, toF: file, toR: rank, color: col };
            this.renderOverlay();
          } else if (e.button === 0 && (this.userArrows.length > 0 || this.userCircles.size > 0)) {
            this.userArrows = [];
            this.userCircles.clear();
            this.currentDrawing = null;
            this.renderOverlay();
          }
        });
        cell.addEventListener('mouseenter', () => {
          if (this.currentDrawing) {
            this.currentDrawing.toF = file;
            this.currentDrawing.toR = rank;
            this.renderOverlay();
          }
          if (this.hoverTimer) {
            clearTimeout(this.hoverTimer);
            this.hoverTimer = null;
          }
          if (this.selected) return;
          const p = this.engine.getPiece(file, rank);
          if (p && this.callbacks.onInspectPiece) {
            this.hoverTimer = setTimeout(() => {
              this.callbacks.onInspectPiece(p);
            }, 240);
          }
        });
        cell.addEventListener('mouseup', (e) => {
          if (e.button === 2 && this.rightDragStart) {
            const start = this.rightDragStart;
            const col = this.currentDrawing?.color || 'rgba(21, 120, 27, 0.85)';
            this.rightDragStart = null;
            this.currentDrawing = null;

            if (start.file === file && start.rank === rank) {
              const k = keyOf(file, rank);
              if (this.userCircles.has(k)) this.userCircles.delete(k);
              else this.userCircles.set(k, col);
            } else {
              const idx = this.userArrows.findIndex(
                (a) => a.fromF === start.file && a.fromR === start.rank && a.toF === file && a.toR === rank
              );
              if (idx >= 0) this.userArrows.splice(idx, 1);
              else this.userArrows.push({ fromF: start.file, fromR: start.rank, toF: file, toR: rank, color: col });
            }
            this.renderOverlay();
          }
        });
        cell.addEventListener('click', () => {
          this.handleSquareClick(file, rank, legalMoves);
        });
        cell.addEventListener('mouseenter', () => {
          if (this.hoverTimer) {
            clearTimeout(this.hoverTimer);
            this.hoverTimer = null;
          }
          if (this.selected) return;
          const p = this.engine.getPiece(file, rank);
          if (p && this.callbacks.onInspectPiece) {
            this.hoverTimer = setTimeout(() => {
              this.callbacks.onInspectPiece(p);
            }, 240);
          }
        });
        cell.addEventListener('mouseleave', () => {
          if (this.hoverTimer) {
            clearTimeout(this.hoverTimer);
            this.hoverTimer = null;
          }
        });

        this.container.appendChild(cell);
      }
    }
  }

  selectSquare(file, rank, legalMoves) {
    const piece = this.engine.getPiece(file, rank);
    if (!piece || piece.color !== this.engine.turn) return;
    this.selected = { file, rank };
    this.legalForSelected = legalMoves.filter((m) => m.fromF === file && m.fromR === rank);
    if (this.callbacks.onInspectPiece) {
      this.callbacks.onInspectPiece(piece);
    }
    this.render();
  }

  handleSquareClick(file, rank, legalMoves) {
    if (this.engine.gameOver || this.engine.pendingCitadelChoice) return;

    if (!this.canInteract()) {
      const p = this.engine.getPiece(file, rank);
      if (p && this.callbacks.onInspectPiece) {
        this.callbacks.onInspectPiece(p);
      }
      return;
    }

    if (this.selected) {
      if (this.selected.file === file && this.selected.rank === rank) {
        this.clearSelection();
        this.render();
        return;
      }
      const move = this.legalForSelected.find((m) => m.toF === file && m.toR === rank);
      if (move) {
        this.clearSelection();
        this.callbacks.onMove(move);
        return;
      }
    }

    const piece = this.engine.getPiece(file, rank);
    if (piece && piece.color === this.engine.turn) {
      this.selectSquare(file, rank, legalMoves);
    } else {
      if (piece && this.callbacks.onInspectPiece) {
        this.callbacks.onInspectPiece(piece);
      }
      this.clearSelection();
      this.render();
    }
  }
}
