// Træningsbyen. Den vokser over flere sæsoner: byens tal (km, hviledage, bricks …) lægges sammen på tværs af sæsoner.
//
// Kernebygninger (core): trin 0–10. req = krav for trin 1–10 (for en 70.3), ganges med måldistancens skala
// (scaled: false = ingen skala). Trin 1–5 har fælles navne (tiers); ved trin 5 vælger spilleren én af to
// retninger (branches) med eget navn og udseende for trin 6–10. Uden valg står bygningen på trin 5.
// Efter højeste trin: uendelig pynt – en ny detalje for hver `ornament.base` (stigende med `ornament.growth`).
//
// Præstationsbygninger (extra): låses op, når kravet til trin 1 er nået, og ligger i et kvarter (quarter).
export const TOWN = {
  scale: { sprint: 0.35, olympic: 0.6, half: 1, full: 1.5 },
  buildings: [
    {
      id: 'svoem', name: 'Svømmeanlægget', metric: 'swimKm', unit: 'km svøm',
      req: [5, 20, 45, 85, 140, 210, 300, 410, 540, 700],
      tiers: ['Tom grund', 'Udendørs bassin', 'Svømmehal', 'Svømmehal med vippe', 'Stor svømmehal', '50 m-bassin med tribune'],
      branches: [
        { id: 'konkurrence', name: 'Konkurrencebassinet', text: 'Startskamler, resultattavle og tribuner til mesterskaber.', tiers: ['Resultattavle', 'Ekstra tribune', 'Buet tag', 'Mesterskabsflag', 'Olympisk arena'] },
        { id: 'wellness', name: 'Wellnessbadet', text: 'Varme kilder, palmer og en vandrutsjebane.', tiers: ['Palmer', 'Udendørs varmtvandsbassin', 'Glaskuppel', 'Vandrutsjebane', 'Guldtag og kilde'] },
      ],
      ornament: { base: 25, kinds: ['flag', 'lamp', 'spectators', 'banner'] },
    },
    {
      id: 'cykel', name: 'Vejene', metric: 'bikeKm', unit: 'km cykel',
      req: [100, 450, 1100, 2100, 3400, 5000, 6900, 9200, 11900, 15000],
      tiers: ['Mark', 'Grusvej', 'Asfaltvej', 'Asfaltveje ud af byen', 'Cykelbane', 'Velodrom'],
      branches: [
        { id: 'bane', name: 'Banecykling', text: 'Et overdækket velodrom med lysshow og tilskuere.', tiers: ['Tilskuerpladser', 'Lysrampe', 'Overdækning', 'Storskærm', 'Verdensbane'] },
        { id: 'landevej', name: 'Landevejsbyen', text: 'Veje ud i landskabet, bjergpas-skilte og en målportal.', tiers: ['Vejskilte', 'Serviceposter', 'Bjergpasvej', 'Målportal', 'Grand Tour-by'] },
      ],
      ornament: { base: 400, kinds: ['flag', 'spectators', 'lamp', 'tree'] },
    },
    {
      id: 'loeb', name: 'Løbeanlægget', metric: 'runKm', unit: 'km løb',
      req: [25, 100, 250, 480, 800, 1150, 1600, 2150, 2800, 3600],
      tiers: ['Krat', 'Sti i skoven', 'Oplyst sti', 'Løbebane', 'Atletikanlæg', 'Stadion'],
      branches: [
        { id: 'atletik', name: 'Atletikstadionet', text: 'Overdækkede tribuner, projektører og en olympisk ild.', tiers: ['Projektører', 'Overdækket tribune', 'Resultattavle', 'Olympisk ild', 'Mesterskabsstadion'] },
        { id: 'trail', name: 'Trailcentret', text: 'Skovstier, udsigtstårn og hytter i bakkerne.', tiers: ['Skovsti', 'Udsigtstårn', 'Hytter', 'Hængebro', 'Ultra-base'] },
      ],
      ornament: { base: 100, kinds: ['tree', 'bench', 'flag', 'spectators'] },
    },
    {
      id: 'hvile', name: 'Haven', metric: 'restDays', unit: 'hviledage', scaled: false,
      req: [3, 12, 28, 50, 80, 115, 155, 200, 250, 310],
      tiers: ['Tom grund', 'Lille have', 'Have med bænk', 'Park', 'Park med sø', 'Spa'],
      branches: [
        { id: 'botanisk', name: 'Den botaniske have', text: 'Drivhuse, sjældne planter og en japansk bro.', tiers: ['Blomsterbede', 'Drivhus', 'Japansk bro', 'Palmehus', 'Verdenshave'] },
        { id: 'spa', name: 'Spa-resortet', text: 'Saunaer, varme kar og et hotel ved søen.', tiers: ['Varme kar', 'Saunahytte', 'Hotel', 'Infinity-pool', 'Luksusresort'] },
      ],
      ornament: { base: 8, kinds: ['tree', 'bench', 'lamp', 'flowers'] },
    },
  ],
  // Præstationsbygninger: låses op af præstationer og ligger i et kvarter.
  extra: [
    { id: 'havnebad', name: 'Havnebadet', quarter: 'havn', metric: 'openSwims', unit: 'svømmeture i åbent vand', scaled: false, req: [1, 6, 15, 30, 50],
      tiers: ['Lukket', 'Badebro', 'Bøjebane', 'Klubhus', 'Åbent vand-klub', 'Havnebad med stævner'] },
    { id: 'vaerksted', name: 'Cykelværkstedet', quarter: 'havn', metric: 'upgrades', unit: 'cykelopgraderinger', scaled: false, req: [1, 4, 10, 18, 28],
      tiers: ['Lukket', 'Værktøjsskur', 'Værksted', 'Værksted med butik', 'Cykelfabrik', 'Mesterværksted'] },
    { id: 'bjergbane', name: 'Bjergbanen', quarter: 'bjerg', metric: 'ascentKm', unit: 'km højdemeter', req: [3, 10, 25, 50, 85],
      tiers: ['Lukket', 'Bakkesti', 'Kabelbane', 'Bjergstation', 'Alpebane', 'Tinde-ekspressen'] },
    { id: 'vandrerhjem', name: 'Vandrerhjemmet', quarter: 'bjerg', metric: 'cells', unit: 'udforskede felter', scaled: false, req: [100, 500, 1500, 3500, 7000],
      tiers: ['Lukket', 'Telt', 'Hytte', 'Vandrerhjem', 'Bjerghotel', 'Eventyrerlogen'] },
    { id: 'skiftezone', name: 'Skiftezonen', quarter: 'strand', metric: 'bricks', unit: 'bricks', scaled: false, req: [1, 5, 12, 25, 45],
      tiers: ['Lukket', 'Cykelstativ', 'Skiftetelt', 'Skifteområde', 'Triatlonzone', 'Mesterskabszone'] },
    { id: 'museum', name: 'Museet', quarter: 'strand', metric: 'badges', unit: 'badges', scaled: false, req: [3, 8, 13, 18, 23],
      tiers: ['Lukket', 'Montre', 'Lille museum', 'Museum', 'Stort museum', 'Hall of Fame-museet'] },
  ],
  // Kvarterer: Centrum er der fra start; de andre låses op af spillerens niveau.
  quarters: [
    { id: 'centrum', name: 'Centrum', level: 1 },
    { id: 'havn', name: 'Havnen', level: 15 },
    { id: 'bjerg', name: 'Bjergkvarteret', level: 25 },
    { id: 'strand', name: 'Strandkvarteret', level: 40 },
  ],
  // Uendelig pynt: detalje n kræver base × growth^(n−1) ekstra (efter højeste trin).
  ornamentGrowth: 1.15,
  // Byggeplads: halvvejs mod næste trin rejses stillads og en kran (så der sker noget i byen mellem trinene).
  constructionAt: 0.5,
  rechoosePrice: 3000, // at skifte retning koster meget guld
  // Haven: lette restitutionsdage (kun zone 1, under maxMin min i alt) tæller med `weight` som hviledag.
  lightRest: { zone: 1, maxMin: 45, weight: 0.5 },
  // Indbyggere: start + perStableWeek pr. uge med stabil træning (mindst minActivities ture eller minHours timer).
  residents: { start: 10, perStableWeek: 4, minActivities: 3, minHours: 3, milestones: [50, 100, 250, 500, 1000], chest: 'rare' },
  figures: { days: 7, max: 6 },
  // Vinterpynt: hver uge med mindst minActivities aktiviteter i december–februar (efter startdatoen) giver næste stykke
  // pynt i fast rækkefølge. Pynten vises kun om vinteren, overføres ved Ny sæson+ og kommer igen næste vinter.
  winterDecor: {
    months: [11, 0, 1], minActivities: 3,
    pieces: [
      { id: 'lyskaede', name: 'Lyskæde over torvet' },
      { id: 'juletrae', name: 'Juletræ på torvet' },
      { id: 'lanterner', name: 'Lanterner langs vejene' },
      { id: 'snemand', name: 'Snemand' },
      { id: 'skoejtebane', name: 'Skøjtebane' },
      { id: 'julemarked', name: 'Julemarked' },
      { id: 'sneskulptur', name: 'Sneskulptur' },
      { id: 'kane', name: 'Kane med rensdyr' },
      { id: 'gloegg', name: 'Gløggbod' },
      { id: 'stjerne', name: 'Stjerne over byen' },
      { id: 'snefort', name: 'Snebold-fort' },
      { id: 'lyshjerte', name: 'Lysende hjerte' },
      { id: 'karrusel', name: 'Julekarrusel' },
      { id: 'fyrvaerkeri', name: 'Nytårsfyrværkeri' },
    ],
  },
  seasons: { winter: [11, 0, 1], spring: [2, 3, 4], summer: [5, 6, 7], autumn: [8, 9, 10] },
  evening: [18, 22],
  dawn: 6,
};

export const buildingById = (id) => TOWN.buildings.find((b) => b.id === id) ?? TOWN.extra.find((b) => b.id === id);
export const quarterById = (id) => TOWN.quarters.find((q) => q.id === id);
