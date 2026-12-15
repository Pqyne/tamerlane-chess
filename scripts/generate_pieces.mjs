import { Resvg } from '@resvg/resvg-js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SVG_DIR = path.join(ROOT, 'assets', 'svg');
const PNG_DIR = path.join(ROOT, 'assets', 'pieces');

fs.mkdirSync(SVG_DIR, { recursive: true });
fs.mkdirSync(PNG_DIR, { recursive: true });

function palette(isWhite) {
  return {
    fill: isWhite ? '#ffffff' : '#1e1e1e',
    shade: isWhite ? '#e9e4d9' : '#303030',
    stroke: '#000000',
    detail: isWhite ? '#000000' : '#f2f2f2',
    accent: isWhite ? '#2c2c2c' : '#e6e6e6',
    badgeBg: isWhite ? '#1e1e1e' : '#ffffff',
    badgeFg: isWhite ? '#ffffff' : '#1e1e1e'
  };
}

function wrapSvg(body) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 45 45" width="256" height="256">
  <g fill-rule="evenodd" stroke-linecap="round" stroke-linejoin="round">
    ${body}
  </g>
</svg>`;
}

// 1. King (الشاه) - Lichess cburnett style with Timurid crescent finial
function drawKing(p) {
  return `
    <path d="M22.5,11.63 L22.5,6" fill="none" stroke="${p.stroke}" stroke-width="1.5"/>
    <path d="M20,8 L25,8" fill="none" stroke="${p.stroke}" stroke-width="1.5"/>
    <path d="M22.5,25 C22.5,25 27,17.5 25.5,14.5 C25.5,14.5 24.5,12 22.5,12 C20.5,12 19.5,14.5 19.5,14.5 C18,17.5 22.5,25 22.5,25" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.5"/>
    <path d="M11.5,37 C17,40.5 27,40.5 32.5,37 L32.5,30 C32.5,30 41.5,25.5 38.5,19.5 C34.5,13 25,16 22.5,23.5 L22.5,27 L22.5,23.5 C19,16 9.5,13 6.5,19.5 C3.5,25.5 11.5,29.5 11.5,29.5 L11.5,37 z" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.5"/>
    <path d="M11.5,30 C17,27 27,27 32.5,30" fill="none" stroke="${p.detail}" stroke-width="1.4"/>
    <path d="M11.5,33.5 C17,30.5 27,30.5 32.5,33.5" fill="none" stroke="${p.detail}" stroke-width="1.4"/>
    <path d="M11.5,37 C17,34 27,34 32.5,37" fill="none" stroke="${p.detail}" stroke-width="1.4"/>
  `;
}

// 2. Prince (الأمير / الشاهزاده) - 3-peaked royal coronet with central jewel
function drawPrince(p) {
  return `
    <circle cx="12" cy="14" r="2" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.4"/>
    <circle cx="22.5" cy="10.5" r="2.2" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.4"/>
    <circle cx="33" cy="14" r="2" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.4"/>
    <path d="M10.5,30 L9,16.5 L16.5,22 L22.5,13 L28.5,22 L36,16.5 L34.5,30 z" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.5"/>
    <path d="M10.5,30 L34.5,30 L33.5,34.5 C27,37 18,37 11.5,34.5 z" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.5"/>
    <path d="M10,36.5 L35,36.5 L35,39.5 L10,39.5 z" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.5"/>
    <circle cx="22.5" cy="24.5" r="2.2" fill="${p.detail}" stroke="${p.detail}" stroke-width="0.6"/>
    <path d="M11.5,33 C18,31.2 27,31.2 33.5,33" fill="none" stroke="${p.detail}" stroke-width="1.3"/>
  `;
}

// 3. Adventitious King (الشاه المصنوع) - Fortified citadel-crowned king
function drawAdventitiousKing(p) {
  return `
    <polygon points="22.5,5.5 24,8.8 27.5,9.2 24.8,11.5 25.6,15 22.5,13.1 19.4,15 20.2,11.5 17.5,9.2 21,8.8" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.3"/>
    <path d="M11.5,30 L11.5,20 L15,20 L15,23 L19,23 L19,17.5 L26,17.5 L26,23 L30,23 L30,20 L33.5,20 L33.5,30 z" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.5"/>
    <path d="M10,30 L35,30 L35,34.5 C27,37.5 18,37.5 10,34.5 z" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.5"/>
    <path d="M9.5,36.5 L35.5,36.5 L35.5,39.5 L9.5,39.5 z" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.5"/>
    <path d="M20.5,29.5 L20.5,24.5 C20.5,23.2 24.5,23.2 24.5,24.5 L24.5,29.5" fill="none" stroke="${p.detail}" stroke-width="1.4"/>
    <path d="M11,33.2 C18,31.4 27,31.4 34,33.2" fill="none" stroke="${p.detail}" stroke-width="1.3"/>
  `;
}

// 4. Vizier (الوزير) - Orthogonal 4-point advisor crown
function drawVizier(p) {
  return `
    <path d="M22.5,7 L25.5,14 L32.5,17 L25.5,20 L22.5,27 L19.5,20 L12.5,17 L19.5,14 z" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.5"/>
    <circle cx="22.5" cy="17" r="2.2" fill="${p.detail}" stroke="${p.detail}" stroke-width="0.6"/>
    <path d="M13,30.5 C16,27.5 29,27.5 32,30.5 L33.5,35.5 L11.5,35.5 z" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.5"/>
    <path d="M10,35.5 L35,35.5 L35,39.5 L10,39.5 z" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.5"/>
    <path d="M13,32.8 L32,32.8" fill="none" stroke="${p.detail}" stroke-width="1.3"/>
  `;
}

// 5. General / Ferz (الفرز) - Diagonal X-star commander crest
function drawGeneral(p) {
  return `
    <path d="M13,10 L20,15 L22.5,9 L25,15 L32,10 L27,18 L33,24 L25,22 L22.5,28 L20,22 L12,24 L18,18 z" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.5"/>
    <circle cx="22.5" cy="18.2" r="2" fill="${p.detail}" stroke="${p.detail}" stroke-width="0.6"/>
    <path d="M12.5,31 C17,28.5 28,28.5 32.5,31 L34,35.5 L11,35.5 z" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.5"/>
    <path d="M10,35.5 L35,35.5 L35,39.5 L10,39.5 z" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.5"/>
    <path d="M12.5,33.2 L32.5,33.2" fill="none" stroke="${p.detail}" stroke-width="1.3"/>
  `;
}

// 6. Rook (الرخ) - Classic Lichess cburnett rook
function drawRook(p) {
  return `
    <path d="M9,39 L36,39 L36,36 L9,36 L9,39 z" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.5"/>
    <path d="M12,36 L12,32 L33,32 L33,36 L12,36 z" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.5"/>
    <path d="M11,14 L11,9 L15,9 L15,11 L20,11 L20,9 L25,9 L25,11 L30,11 L30,9 L34,9 L34,14" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.5"/>
    <path d="M34,14 L31,17 L14,17 L11,14" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.5"/>
    <path d="M31,17 L31,29.5 L14,29.5 L14,17" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.5"/>
    <path d="M31,29.5 L32.5,32 L12.5,32 L14,29.5" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.5"/>
    <path d="M11,14 L34,14" fill="none" stroke="${p.detail}" stroke-width="1.3"/>
    <path d="M14,17 L31,17" fill="none" stroke="${p.detail}" stroke-width="1.2"/>
    <path d="M14,29.5 L31,29.5" fill="none" stroke="${p.detail}" stroke-width="1.2"/>
  `;
}

// 7. Knight (الحصان) - Classic Lichess cburnett knight
function drawKnight(p) {
  return `
    <path d="M22,10 C32.5,11 38.5,18 38,39 L15,39 C15,30 25,32.5 23,18" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.5"/>
    <path d="M24,18 C24.38,20.91 18.45,25.37 16,27 C13,29 13.18,31.34 11,31 C9.958,30.06 12.41,27.96 11,28 C10,28 11.19,29.23 10,30 C9,30 5.997,31 6,26 C6,24 12,14 12,14 C12,14 13.89,12.1 14,10.5 C13.27,9.506 13.5,8.5 13.5,7.5 C14.5,6.5 16.5,10 16.5,10 L18.5,10 C18.5,10 19.28,8.008 21,7 C22,7 22,10 22,10" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.5"/>
    <circle cx="15" cy="15.5" r="0.9" fill="${p.detail}" stroke="${p.detail}" stroke-width="0.5"/>
    <path d="M9.5,25.5 A0.5,0.5 0 1 1 8.5,25.5" fill="${p.detail}" stroke="${p.detail}" stroke-width="0.8"/>
    <path d="M24.55,10.4 L24.1,11.85 L24.6,12 C27.75,13 30.25,14.49 32.5,18.75 C34.75,23.01 35.75,29.06 35.25,39 L35.2,39.5 L37.45,39.5 L37.5,39 C38,28.94 36.62,22.15 34.25,17.66 C31.88,13.17 28.46,11.02 25.06,10.5 L24.55,10.4 z" fill="${p.detail}" stroke="none"/>
  `;
}

// 8. Picket / Scout (الطليعة) - Lichess bishop-inspired diagonal scout spear
function drawPicket(p) {
  return `
    <g fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.5">
      <path d="M9,36 C12.39,35.03 19.11,36.43 22.5,34 C25.89,36.43 32.61,35.03 36,36 C36,36 37.65,36.54 39,38 C38.32,38.97 37.35,38.99 36,38.5 C32.61,37.53 25.89,38.96 22.5,37.5 C19.11,38.96 12.39,37.53 9,38.5 C7.646,38.99 6.677,38.97 6,38 C7.354,36.06 9,36 9,36 z"/>
      <path d="M15,32 C17.5,34.5 27.5,34.5 30,32 C30.5,30.5 30,30 30,30 C30,27.5 27.5,26 27.5,26 C33,24.5 33.5,14.5 22.5,10.5 C11.5,14.5 12,24.5 17.5,26 C17.5,26 15,27.5 15,30 C15,30 14.5,30.5 15,32 z"/>
      <circle cx="22.5" cy="8" r="2.5"/>
    </g>
    <path d="M17.5,26 L27.5,26 M15,30 L30,30 M22.5,15.5 L22.5,20.5 M20,18 L25,18" fill="none" stroke="${p.detail}" stroke-width="1.4"/>
  `;
}

// 9. Giraffe (الزرافة) - Long-necked giraffe bust with ossicones & geometric spots
function drawGiraffe(p) {
  return `
    <path d="M12,39 L33,39 L33,35.5 L12,35.5 z" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.5"/>
    <path d="M19,10.5 L18,6.5 M23,10 L23.5,6" fill="none" stroke="${p.stroke}" stroke-width="1.5"/>
    <circle cx="18" cy="6" r="1.1" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.2"/>
    <circle cx="23.5" cy="5.5" r="1.1" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.2"/>
    <path d="M14,35.5 C15,28 19,22 18.5,15.5 C16,15 13,14.5 12,13 C11.5,11.5 13.5,10 17,10 L23.5,9.5 C26.5,10 27.5,12.5 26,15 C25,17 25.5,25 30,35.5 z" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.5"/>
    <circle cx="17.5" cy="12" r="0.9" fill="${p.detail}"/>
    <polygon points="21,18 23.5,17.5 23,20.5 20.5,20.5" fill="${p.detail}"/>
    <polygon points="18.5,23.5 21.5,23 21,26.5 18,26" fill="${p.detail}"/>
    <polygon points="22.5,28.5 25.5,28 26,31.5 22.5,31.5" fill="${p.detail}"/>
  `;
}

// 10. Dabbaba / War Engine (الدبابة) - Armored siege engine on wheels
function drawDabbaba(p) {
  return `
    <path d="M9,39 L36,39 L36,36 L9,36 z" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.5"/>
    <path d="M11,29 L11,19 C11,11.5 34,11.5 34,19 L34,29 z" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.5"/>
    <path d="M22.5,12.5 L22.5,8.5 M19.5,10 L25.5,10" fill="none" stroke="${p.stroke}" stroke-width="1.5"/>
    <path d="M8,22 L11,22 M34,22 L37,22" fill="none" stroke="${p.stroke}" stroke-width="2"/>
    <circle cx="16.5" cy="31.5" r="3.5" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.5"/>
    <circle cx="28.5" cy="31.5" r="3.5" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.5"/>
    <circle cx="16.5" cy="31.5" r="1.1" fill="${p.detail}"/>
    <circle cx="28.5" cy="31.5" r="1.1" fill="${p.detail}"/>
    <path d="M15,21 L30,21 M15,25 L30,25" fill="none" stroke="${p.detail}" stroke-width="1.3"/>
  `;
}

// 11. Camel (الجمل) - Distinct S-curved neck and saddle hump
function drawCamel(p) {
  return `
    <path d="M10,39 L35,39 L35,35.5 L10,35.5 z" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.5"/>
    <path d="M14,35.5 C13,29 14.5,24 14.5,20 C14.5,16 11,15.5 9.5,13.5 C8.5,12 10,9.5 13,9.5 C16,9.5 18.5,12 19,16 C19.5,20 20.5,23 22.5,23 C24.5,23 26.5,14 30,14 C33.5,14 35,21 33.5,27 C32.5,31 32,33 32,35.5 z" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.5"/>
    <circle cx="13" cy="12" r="0.9" fill="${p.detail}"/>
    <path d="M27,18.5 C28.5,17 31,17 32,19" fill="none" stroke="${p.detail}" stroke-width="1.3"/>
    <path d="M16,28 C20,26.5 26,26.5 30,28" fill="none" stroke="${p.detail}" stroke-width="1.3"/>
  `;
}

// 12. Elephant (الفيل) - War elephant with curved trunk, tusks, and howdah
function drawElephant(p) {
  return `
    <path d="M11,39 L34,39 L34,35.5 L11,35.5 z" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.5"/>
    <path d="M15,12 L15,8 L30,8 L30,12 z" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.5"/>
    <path d="M14,35.5 L14,25 C11,25 8.5,23 8.5,19 C8.5,14 12.5,12 17,12 L28,12 C33,12 36,16 35,21.5 C34.5,24.5 32,26 30,26.5 L30,35.5 z" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.5"/>
    <path d="M10.5,22 C8.5,25.5 8.5,30 11,32 C12.5,33 14,32 13.5,30 C13,28.5 12,27.5 13,24.5" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.5"/>
    <path d="M13,24 L9,27.5 L12.5,26.5" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.3"/>
    <path d="M23,15.5 C27.5,15 31,18.5 29,23 C27.5,26 23.5,26 22,23" fill="none" stroke="${p.detail}" stroke-width="1.4"/>
    <circle cx="15.5" cy="17.5" r="1" fill="${p.detail}"/>
  `;
}

// 13. Base Pawn + Specialized Pawn Badges
function drawPawnBase(p, badgeSvg = '') {
  return `
    <path d="M22.5,9 C20.29,9 18.5,10.79 18.5,13 C18.5,13.89 18.79,14.71 19.28,15.38 C17.33,16.5 16,18.59 16,21 C16,23.03 16.94,24.84 18.41,26.03 C15.41,27.09 11,31.58 11,39.5 L34,39.5 C34,31.58 29.59,27.09 26.59,26.03 C28.06,24.84 29,23.03 29,21 C29,18.59 27.67,16.5 25.72,15.38 C26.21,14.71 26.5,13.89 26.5,13 C26.5,10.79 24.71,9 22.5,9 z" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.5"/>
    ${badgeSvg}
  `;
}

function badgeCircle(p, inner) {
  return `
    <circle cx="22.5" cy="32.5" r="5" fill="${p.badgeBg}" stroke="${p.stroke}" stroke-width="1"/>
    <g fill="${p.badgeFg}" stroke="${p.badgeFg}" stroke-width="0.9">
      ${inner}
    </g>
  `;
}

const PAWN_BADGES = {
  pawn: () => '',
  pawn_pawn: (p) => badgeCircle(p, `<polygon points="22.5,29 23.5,31.3 26,31.5 24.1,33.1 24.7,35.6 22.5,34.2 20.3,35.6 20.9,33.1 19,31.5 21.5,31.3"/>`),
  pawn_king: (p) => badgeCircle(p, `<path d="M19.2,34.8 L19.2,31.2 L21,32.6 L22.5,30.2 L24,32.6 L25.8,31.2 L25.8,34.8 z"/>`),
  pawn_vizier: (p) => badgeCircle(p, `<path d="M22.5,29.2 L22.5,35.8 M19.2,32.5 L25.8,32.5" fill="none" stroke-width="1.6"/>`),
  pawn_general: (p) => badgeCircle(p, `<path d="M19.8,29.8 L25.2,35.2 M25.2,29.8 L19.8,35.2" fill="none" stroke-width="1.6"/>`),
  pawn_rook: (p) => badgeCircle(p, `<path d="M19.7,35 L19.7,30.5 L21,30.5 L21,31.7 L22,31.7 L22,30.5 L23,30.5 L23,31.7 L24,31.7 L24,30.5 L25.3,30.5 L25.3,35 z"/>`),
  pawn_knight: (p) => badgeCircle(p, `<path d="M20.5,35.2 L20.5,31.5 L22.5,29.7 L24.8,30.8 L24.8,35.2 z"/>`),
  pawn_picket: (p) => badgeCircle(p, `<polygon points="22.5,29.3 25.3,32.5 22.5,35.7 19.7,32.5"/>`),
  pawn_giraffe: (p) => badgeCircle(p, `<path d="M20.5,35.2 L22.2,29.8 L24.5,30.3 L23.5,35.2 z"/>`),
  pawn_dabbaba: (p) => badgeCircle(p, `<rect x="19.8" y="30.2" width="5.4" height="4.4" rx="1"/>`),
  pawn_camel: (p) => badgeCircle(p, `<path d="M19.5,34.8 C19.5,32 21,30 22.5,32 C24,30 25.5,32 25.5,34.8 z"/>`),
  pawn_elephant: (p) => badgeCircle(p, `<path d="M19.8,34.8 L19.8,30.8 C19.8,29.8 25.2,29.8 25.2,30.8 L25.2,34.8 L23.5,34.8 L23.5,32.5 L21.5,32.5 L21.5,34.8 z"/>`)
};

const PIECE_GENERATORS = {
  king: drawKing,
  prince: drawPrince,
  adventitious_king: drawAdventitiousKing,
  vizier: drawVizier,
  general: drawGeneral,
  rook: drawRook,
  knight: drawKnight,
  picket: drawPicket,
  giraffe: drawGiraffe,
  dabbaba: drawDabbaba,
  camel: drawCamel,
  elephant: drawElephant,
  ...Object.fromEntries(
    Object.entries(PAWN_BADGES).map(([name, badgeFn]) => [
      name,
      (p) => drawPawnBase(p, badgeFn(p))
    ])
  )
};

let count = 0;
for (const [pieceId, drawFn] of Object.entries(PIECE_GENERATORS)) {
  for (const color of ['w', 'b']) {
    const isWhite = color === 'w';
    const p = palette(isWhite);
    const svg = wrapSvg(drawFn(p));
    const fileName = `${color}_${pieceId}`;
    fs.writeFileSync(path.join(SVG_DIR, `${fileName}.svg`), svg, 'utf8');

    const resvg = new Resvg(svg, {
      fitTo: { mode: 'width', value: 256 },
      background: 'rgba(0,0,0,0)'
    });
    const pngBuffer = resvg.render().asPng();
    fs.writeFileSync(path.join(PNG_DIR, `${fileName}.png`), pngBuffer);
    count++;
  }
}

console.log(`Generated ${count} SVG and PNG pieces in assets/pieces/`);
