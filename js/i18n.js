export const I18N = {
  ar: {
    brand: 'شطرنج تيمورلنك (الشطرنج الكبير)',
    navHome: 'الرئيسية',
    navPlay: 'ساحة اللعب',
    navPuzzles: 'الألغاز والتدريب',
    navStats: 'الإحصائيات',
    navWiki: 'موسوعة القطع والقواعد',
    zen: 'تركيز',
    flip: 'قلب الرقعة',
    mute: 'كتم الصوت',
    unmute: 'تشغيل الصوت',
    homeTitle: 'شطرنج تيمورلنك الكبير',
    homeSubtitle: 'الرقعة التاريخية 11×10 مع الحصنين ومحرك جمل',
    resumeGame: 'متابعة المباراة الجارية',
    playAI: 'اللعب ضد جمل',
    playPvP: 'لعب محلي (لاعبان)',
    selfPlay: 'شاهد جمل ضد نفسه',
    analyzeBoard: 'لوحة التحليل (Analyze)',
    newGame: 'لعبة جديدة',
    takeback: 'طلب Takeback',
    offerDraw: 'طلب تعادل',
    resign: 'استسلام',
    analyze: 'تحليل',
    kingSwap: 'تبديل الملك',
    turnWhite: 'دور الأبيض',
    turnBlack: 'دور الأسود',
    aiThinking: 'جمل يفكر...',
    check: 'كش!',
    captured: 'القطع المأسورة',
    moveLogTitle: 'سجل النقلات والتحليل',
    settings: 'إعدادات المباراة',
    startPlay: 'ابدأ اللعب',
    cancel: 'إلغاء',
    close: 'إغلاق',
    exitZen: 'خروج من وضع التركيز (Esc)',
    themes: ['خشبي (Lichess)', 'أخضر (Lichess)', 'أزرق (Lichess)', 'تيموري ذهبي', 'تيموري تقليدي'],
    langBtn: 'EN'
  },
  en: {
    brand: 'Tamerlane Chess (Great Chess)',
    navHome: 'Home',
    navPlay: 'Play',
    navPuzzles: 'Puzzles & Learn',
    navStats: 'Stats',
    navWiki: 'Pieces & Rules',
    zen: 'Zen',
    flip: 'Flip Board',
    mute: 'Mute',
    unmute: 'Unmute',
    homeTitle: 'Tamerlane Great Chess',
    homeSubtitle: 'Historic 11×10 board with citadels & Camel engine',
    resumeGame: 'Resume Current Game',
    playAI: 'Play vs Camel',
    playPvP: 'Local 2 Players',
    selfPlay: 'Watch Camel vs Itself',
    analyzeBoard: 'Analysis Board',
    newGame: 'New Game',
    takeback: 'Takeback',
    offerDraw: 'Offer Draw',
    resign: 'Resign',
    analyze: 'Analyze',
    kingSwap: 'King Swap',
    turnWhite: 'White to move',
    turnBlack: 'Black to move',
    aiThinking: 'Camel thinking...',
    check: 'Check!',
    captured: 'Captured Pieces',
    moveLogTitle: 'Move List & Analysis',
    settings: 'Match Settings',
    startPlay: 'Start Game',
    cancel: 'Cancel',
    close: 'Close',
    exitZen: 'Exit Zen (Esc)',
    themes: ['Lichess Brown', 'Lichess Green', 'Lichess Blue', 'Timurid Gold', 'Timurid Plain'],
    langBtn: 'عربي'
  }
};

export function getSavedLang() {
  try {
    return localStorage.getItem('tamerlane_lang') || 'ar';
  } catch {
    return 'ar';
  }
}

export function saveLang(lang) {
  try {
    localStorage.setItem('tamerlane_lang', lang);
  } catch {
    // ignore
  }
}
