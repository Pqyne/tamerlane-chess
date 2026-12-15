import io
import os
import sys
from pathlib import Path
from PIL import Image, ImageDraw

if sys.stdout and hasattr(sys.stdout, "buffer"):
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
if sys.stderr and hasattr(sys.stderr, "buffer"):
    sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding="utf-8", errors="replace")

ROOT = Path(__file__).resolve().parent.parent
PIECES_DIR = ROOT / "assets" / "pieces"
OUT_PATH = ROOT / "assets" / "preview_sheet.png"

PIECE_ORDER = [
    "king", "prince", "adventitious_king", "vizier", "general", "rook",
    "knight", "picket", "giraffe", "dabbaba", "camel", "elephant",
    "pawn", "pawn_pawn", "pawn_king", "pawn_vizier", "pawn_general", "pawn_rook",
    "pawn_knight", "pawn_picket", "pawn_giraffe", "pawn_dabbaba", "pawn_camel", "pawn_elephant"
]

CELL = 110
COLS = 8
ROWS = 6  # 24 pieces * 2 colors = 48 cells
LIGHT = (240, 217, 181)
DARK = (181, 136, 99)

sheet = Image.new("RGB", (COLS * CELL, ROWS * CELL), (40, 40, 40))
draw = ImageDraw.Draw(sheet)

idx = 0
for piece_id in PIECE_ORDER:
    for color in ("w", "b"):
        r = idx // COLS
        c = idx % COLS
        x0 = c * CELL
        y0 = r * CELL
        bg = LIGHT if (r + c) % 2 == 0 else DARK
        draw.rectangle([x0, y0, x0 + CELL, y0 + CELL], fill=bg)

        img_path = PIECES_DIR / f"{color}_{piece_id}.png"
        if img_path.exists():
            piece_img = Image.open(img_path).convert("RGBA").resize((92, 92), Image.Resampling.LANCZOS)
            sheet.paste(piece_img, (x0 + 9, y0 + 4), piece_img)
        draw.text((x0 + 6, y0 + CELL - 15), f"{color}_{piece_id}"[:16], fill=(20, 20, 20))
        idx += 1

sheet.save(OUT_PATH)
print(f"Saved preview sheet to {OUT_PATH} ({idx} pieces)")
