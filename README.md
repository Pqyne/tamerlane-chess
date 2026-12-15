# Tamerlane Chess (Great Chess)

An interactive web platform dedicated to reviving **Tamerlane Chess (Shatranj al-Kabir)** — the historic 14th-century chess variant from Central Asia, renowned as one of the deepest and richest forms of chess ever created.

## What is Tamerlane Chess?
Tamerlane Chess is played on an expanded **11x10 board (110 squares)** with two additional side squares known as **Citadels**, where each player commands **28 pieces** (56 pieces in total).

### Historic Pieces & Rules
- **King:** Moves one square in any direction. Entering the opponent's Citadel can declare a draw when lone or pass the throne to a royal successor.
- **Prince & Adventitious King:** Royal pieces that can inherit the throne or emerge through pawn promotion.
- **Giraffe:** Moves one square diagonally, then 3 or more squares orthogonally without jumping.
- **Picket:** Slides diagonally 2 or more squares (cannot move just 1 square).
- **Dabbaba:** Jumps 2 squares orthogonally.
- **Camel:** Jumps in an extended (1x3) L-shape.
- **Elephant, Vizier & General:** Classical pieces with traditional movement rules.
- **Ten-Pawn System:** Each piece type has its own dedicated pawn that promotes to it upon reaching the last rank, including the special Pawn of Pawns multi-stage cycle.

## Camel AI Engine
The project features **Camel**, a dedicated search engine built for Tamerlane Chess using Principal Variation Search (PVS), Aspiration Windows, Late Move Reductions (LMR), Quiescence Search + SEE, Citadel defense, and parallel SPSA self-play training.

## Quick Start (Windows)
1. Double-click `start_game.bat` and open `http://127.0.0.1:8080`.
2. To run parallel self-play training for Camel AI, launch `train_camel.bat`.

## CLI Commands
```bash
# Run Tamerlane Chess unit tests
npm test

# Benchmark Camel AI search speed
node scripts/train_stockcamel.mjs --bench
```
