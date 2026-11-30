// Områder: rejsen er delt i fem områder. Hvert område har oplåsningskrav, egne bosser, egne butiksvarer
// (udstyr med unlock.area) og et kapitel i historien. Ugens 3 bosser trækkes fra de områder, du har låst op,
// da ugen startede.
//
// req: { km: { swim, bike, run } (km efter startdatoen), trials (beståede prøvelser), level, mastery: { [sport]: niveau } }
export const AREAS = [
  {
    id: 'vadehavet', name: 'Vadehavet', icon: '🌊', color: '#38bdf8', req: null,
    bosses: ['vadehavet', 'hvalrossen', 'zonemunken', 'morgentrolden', 'isdragen'],
    text: 'Hvor rejsen begynder: vidder, tidevand og kolde morgener.',
    chapter: { title: 'Område 1: Vadehavet', text: 'Tidevandet trækker sig tilbage og efterlader en uendelig flade. Her lærer du at holde rytmen – i vandet, på landevejen og i løbeskoene. Spøgelser lurer i tågen, men hver tur gør dig stærkere.' },
  },
  {
    id: 'skovene', name: 'Skovene', icon: '🌲', color: '#22c55e', req: { km: { run: 100 }, level: 4 },
    bosses: ['langevej', 'skovtrolden'],
    text: 'Snoede stier, rødder og bakker. Løbeskoene bliver testet.',
    chapter: { title: 'Område 2: Skovene', text: 'Stierne snor sig mellem bøgestammerne, og trolden i skoven holder øje med alle, der løber forbi. Gravelcyklen og trailskoene hører hjemme her.' },
  },
  {
    id: 'alperne', name: 'Alperne', icon: '🏔️', color: '#a5b4fc', req: { km: { bike: 500 }, trials: 1, level: 8 },
    bosses: ['bakkekongen', 'pulsfyrsten', 'lavinen'],
    text: 'Pas, serpentiner og tynd luft. Kun de stærkeste ben når toppen.',
    chapter: { title: 'Område 3: Alperne', text: 'Vejen klatrer i hårnålesving mod skyerne. Bakkekongen hersker over passene, og lavinen venter på den, der tøver. TT-cyklen kan købes, når du har set toppene.' },
  },
  {
    id: 'vulkanoeen', name: 'Vulkanøen', icon: '🌋', color: '#f97316', req: { km: { swim: 20, bike: 1000, run: 250 }, level: 12, mastery: { swim: 3 } },
    bosses: ['brickbjornen', 'lavaslangen'],
    text: 'Varmt hav, sort sand og glødende stier. Alt skal kunne kombineres.',
    chapter: { title: 'Område 4: Vulkanøen', text: 'Øen ryger og buldrer. Her er havet varmt, og stierne er af sort sten. Brick-træningen er din bedste ven, når lavaslangen jager dig fra cyklen til løbet.' },
  },
  {
    id: 'kona', name: 'Kona', icon: '🌺', color: '#f43f5e', req: { km: { swim: 40, bike: 2000, run: 500 }, trials: 3, level: 18 },
    bosses: ['konavinden', 'lavamarken'],
    text: 'Den sidste ø. Vind, varme og lavamarker hele vejen til målstregen.',
    chapter: { title: 'Område 5: Kona', text: 'Du står ved havet, hvor de største triatleter har stået før dig. Vinden fra bjergene og varmen fra lavaen tester alt, du har lært. Dette er rejsens sidste kapitel.' },
  },
];

export const areaById = (id) => AREAS.find((a) => a.id === id);
