// Klasser ud fra fordelingen af træningstid de sidste 4 uger.
export const CLASSES = {
  shark: { id: 'shark', name: 'Hajen', icon: '🦈', sport: 'swim', text: 'Hjemme i vandet. Svømning fylder mest i din træning.' },
  rider: { id: 'rider', name: 'Rytteren', icon: '🚴', sport: 'bike', text: 'Kilometerslugeren. Cyklen fylder mest i din træning.' },
  gazelle: { id: 'gazelle', name: 'Gazellen', icon: '🦌', sport: 'run', text: 'Let på tå. Løb fylder mest i din træning.' },
  allrounder: { id: 'allrounder', name: 'Allrounderen', icon: '⚖️', sport: null, text: 'Jævnt fordelt mellem alle tre discipliner.' },
};

/** Allrounder, hvis ingen disciplin har over 45 % og alle har mindst 20 % af tiden. */
export const ALLROUNDER = { maxShare: 0.45, minShare: 0.2 };
