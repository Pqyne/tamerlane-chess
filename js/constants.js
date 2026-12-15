export const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k'];
export const NUM_FILES = 11;
export const NUM_RANKS = 10;

export const W_CITADEL = { file: 11, rank: 1 }; // يمين k2
export const B_CITADEL = { file: -1, rank: 8 }; // يسار a9

export const COLORS = {
  WHITE: 'w',
  BLACK: 'b'
};

export const PIECE_META = {
  king: {
    id: 'king',
    nameAr: 'الشاه (الملك)',
    nameEn: 'Shah (King)',
    value: 10000,
    isRoyal: true,
    moveDesc: 'يتحرك خطوة واحدة في أي اتجاه (أفقياً أو عمودياً أو قطرياً). لا يوجد تبييت. يحق له دخول حصن الخصم لطلب التعادل أو التبديل.'
  },
  prince: {
    id: 'prince',
    nameAr: 'الأمير (الشاهزاده)',
    nameEn: 'Prince',
    value: 500,
    isRoyal: true,
    moveDesc: 'ينتج من ترقية بيدق الملك. يتحرك كالملك خطوة واحدة في أي اتجاه، ويُعامل كقطعة ملكية إضافية.'
  },
  adventitious_king: {
    id: 'adventitious_king',
    nameAr: 'الشاه المصنوع',
    nameEn: 'Adventitious King',
    value: 600,
    isRoyal: true,
    moveDesc: 'ينتج من الترقية الثالثة لبيدق البيادق. يتحرك كالملك، وهو القطعة الوحيدة المسموح لها بدخول حصنها الخاص للتحصّن ومنع الخصم من دخوله.'
  },
  vizier: {
    id: 'vizier',
    nameAr: 'الوزير',
    nameEn: 'Vizier (Wazir)',
    value: 200,
    isRoyal: false,
    moveDesc: 'يتحرك خطوة واحدة فقط أفقياً أو عمودياً.'
  },
  general: {
    id: 'general',
    nameAr: 'الفرز (القائد)',
    nameEn: 'General (Ferz)',
    value: 180,
    isRoyal: false,
    moveDesc: 'يتحرك خطوة واحدة فقط قطرياً.'
  },
  rook: {
    id: 'rook',
    nameAr: 'الرخ (القلعة)',
    nameEn: 'Rook',
    value: 550,
    isRoyal: false,
    moveDesc: 'يتحرك أي عدد من المربعات أفقياً أو عمودياً دون القفز فوق القطع.'
  },
  knight: {
    id: 'knight',
    nameAr: 'الحصان (الفرس)',
    nameEn: 'Knight',
    value: 320,
    isRoyal: false,
    moveDesc: 'يقفز على شكل حرف L (مربعان في اتجاه ومربع عمودي عليه)، ويتخطى القطع.'
  },
  picket: {
    id: 'picket',
    nameAr: 'الطليعة (الكشاف)',
    nameEn: 'Picket (Scout)',
    value: 360,
    isRoyal: false,
    moveDesc: 'ينزلق قطرياً لأي مسافة مثل الفيل الحديث، بشرط أن يقطع مربعين على الأقل (لا يتوقف على المسافة 1).'
  },
  giraffe: {
    id: 'giraffe',
    nameAr: 'الزرافة',
    nameEn: 'Giraffe',
    value: 430,
    isRoyal: false,
    moveDesc: 'تتحرك خطوة واحدة قطرياً (يجب أن يكون مربعها فارغاً)، ثم تواصل للخارج 3 مربعات على الأقل في خط مستقيم (أفقي أو عمودي) دون قفز.'
  },
  dabbaba: {
    id: 'dabbaba',
    nameAr: 'الدبابة (آلة الحرب)',
    nameEn: 'Dabbaba (War Engine)',
    value: 230,
    isRoyal: false,
    moveDesc: 'تقفز مربعين بالضبط أفقياً أو عمودياً، وتتخطى القطع الواقفة في المنتصف.'
  },
  camel: {
    id: 'camel',
    nameAr: 'الجمل (الشتر)',
    nameEn: 'Camel',
    value: 260,
    isRoyal: false,
    moveDesc: 'يقفز قفزة طويلة على شكل (3 × 1)، ويتخطى القطع في طريقه.'
  },
  elephant: {
    id: 'elephant',
    nameAr: 'الفيل',
    nameEn: 'Elephant',
    value: 190,
    isRoyal: false,
    moveDesc: 'يقفز مربعين بالضبط قطرياً، ويتخطى القطع في المنتصف.'
  },
  pawn_pawn: {
    id: 'pawn_pawn',
    nameAr: 'بيدق البيادق',
    nameEn: 'Pawn of Pawns',
    value: 110,
    promotesTo: 'adventitious_king',
    moveDesc: 'يمر بدورة ترقية من 3 مراحل: عند الوصول الأول يتوقف محصّناً ويقفز لتنفيذ شوكة أو أسر قطعة محاصرة، وعند الثاني يعود لخانة بداية بيدق الملك، وعند الثالث يترقى إلى الشاه المصنوع.'
  },
  pawn_dabbaba: {
    id: 'pawn_dabbaba',
    nameAr: 'بيدق الدبابات',
    nameEn: 'Pawn of War Engines',
    value: 100,
    promotesTo: 'dabbaba',
    moveDesc: 'يتحرك خطوة للأمام ويأسر خطوة قطرية للأمام. يترقى عند الصف الأخير إلى دبابة.'
  },
  pawn_camel: {
    id: 'pawn_camel',
    nameAr: 'بيدق الجمال',
    nameEn: 'Pawn of Camels',
    value: 100,
    promotesTo: 'camel',
    moveDesc: 'يتحرك خطوة للأمام ويأسر خطوة قطرية للأمام. يترقى عند الصف الأخير إلى جمل.'
  },
  pawn_elephant: {
    id: 'pawn_elephant',
    nameAr: 'بيدق الفيلة',
    nameEn: 'Pawn of Elephants',
    value: 100,
    promotesTo: 'elephant',
    moveDesc: 'يتحرك خطوة للأمام ويأسر خطوة قطرية للأمام. يترقى عند الصف الأخير إلى فيل.'
  },
  pawn_general: {
    id: 'pawn_general',
    nameAr: 'بيدق الفرز',
    nameEn: 'Pawn of General',
    value: 100,
    promotesTo: 'general',
    moveDesc: 'يتحرك خطوة للأمام ويأسر خطوة قطرية للأمام. يترقى عند الصف الأخير إلى فرز.'
  },
  pawn_king: {
    id: 'pawn_king',
    nameAr: 'بيدق الملك',
    nameEn: 'Pawn of King',
    value: 130,
    promotesTo: 'prince',
    moveDesc: 'يتحرك خطوة للأمام ويأسر خطوة قطرية للأمام. يترقى عند الصف الأخير إلى أمير (قطعة ملكية).'
  },
  pawn_vizier: {
    id: 'pawn_vizier',
    nameAr: 'بيدق الوزير',
    nameEn: 'Pawn of Vizier',
    value: 100,
    promotesTo: 'vizier',
    moveDesc: 'يتحرك خطوة للأمام ويأسر خطوة قطرية للأمام. يترقى عند الصف الأخير إلى وزير.'
  },
  pawn_giraffe: {
    id: 'pawn_giraffe',
    nameAr: 'بيدق الزرافات',
    nameEn: 'Pawn of Giraffes',
    value: 115,
    promotesTo: 'giraffe',
    moveDesc: 'يتحرك خطوة للأمام ويأسر خطوة قطرية للأمام. يترقى عند الصف الأخير إلى زرافة.'
  },
  pawn_picket: {
    id: 'pawn_picket',
    nameAr: 'بيدق الطلائع',
    nameEn: 'Pawn of Pickets',
    value: 110,
    promotesTo: 'picket',
    moveDesc: 'يتحرك خطوة للأمام ويأسر خطوة قطرية للأمام. يترقى عند الصف الأخير إلى طليعة.'
  },
  pawn_knight: {
    id: 'pawn_knight',
    nameAr: 'بيدق الأحصنة',
    nameEn: 'Pawn of Knights',
    value: 110,
    promotesTo: 'knight',
    moveDesc: 'يتحرك خطوة للأمام ويأسر خطوة قطرية للأمام. يترقى عند الصف الأخير إلى حصان.'
  },
  pawn_rook: {
    id: 'pawn_rook',
    nameAr: 'بيدق الرخاخ',
    nameEn: 'Pawn of Rooks',
    value: 120,
    promotesTo: 'rook',
    moveDesc: 'يتحرك خطوة للأمام ويأسر خطوة قطرية للأمام. يترقى عند الصف الأخير إلى رخ.'
  },
  queen: {
    id: 'queen',
    nameAr: 'الوزير (الشطرنج الاعتيادية)',
    nameEn: 'Queen',
    value: 900,
    moveDesc: 'يتحرك في جميع الاتجاهات المستقيمة والقطرية لأي عدد من المربعات.'
  },
  bishop: {
    id: 'bishop',
    nameAr: 'الفيل (الشطرنج الاعتيادية)',
    nameEn: 'Bishop',
    value: 330,
    moveDesc: 'يتحرك قطرياً لأي عدد من المربعات.'
  },
  pawn: {
    id: 'pawn',
    nameAr: 'البيدق',
    nameEn: 'Pawn',
    value: 100,
    moveDesc: 'يتحرك خطوة للأمام (أو خطوتين في بدايته) ويأسر قطرياً.'
  }
};

export function isPawnType(type) {
  return type.startsWith('pawn_');
}

export function isRoyalType(type) {
  return type === 'king' || type === 'prince' || type === 'adventitious_king';
}

export function getPieceImagePath(color, type) {
  if (type === 'queen') return `assets/pieces/${color}_general.png`;
  if (type === 'bishop') return `assets/pieces/${color}_elephant.png`;
  if (type === 'pawn') return `assets/pieces/${color}_pawn_king.png`;
  return `assets/pieces/${color}_${type}.png`;
}

export const PAWN_ROW_TYPES = [
  'pawn_pawn',
  'pawn_dabbaba',
  'pawn_camel',
  'pawn_elephant',
  'pawn_general',
  'pawn_king',
  'pawn_vizier',
  'pawn_giraffe',
  'pawn_picket',
  'pawn_knight',
  'pawn_rook'
];

export const SETUP_VARIANTS = {
  classic: {
    id: 'classic',
    nameAr: 'الترتيب القياسي (الأول)',
    rank1: { 0: 'elephant', 2: 'camel', 4: 'dabbaba', 6: 'dabbaba', 8: 'camel', 10: 'elephant' },
    rank2: ['rook', 'knight', 'picket', 'giraffe', 'general', 'king', 'vizier', 'giraffe', 'picket', 'knight', 'rook'],
    kingPawnRank: 2
  },
  second: {
    id: 'second',
    nameAr: 'الترتيب التاريخي الثاني',
    rank1: { 0: 'elephant', 2: 'camel', 4: 'dabbaba', 6: 'dabbaba', 8: 'camel', 10: 'elephant' },
    rank2: ['rook', 'knight', 'giraffe', 'picket', 'general', 'king', 'vizier', 'picket', 'giraffe', 'knight', 'rook'],
    kingPawnRank: 1
  },
  third: {
    id: 'third',
    nameAr: 'الترتيب التاريخي الثالث',
    rank1: { 0: 'dabbaba', 2: 'camel', 4: 'elephant', 6: 'elephant', 8: 'camel', 10: 'dabbaba' },
    rank2: ['rook', 'knight', 'picket', 'giraffe', 'general', 'king', 'vizier', 'giraffe', 'picket', 'knight', 'rook'],
    kingPawnRank: 2
  }
};
