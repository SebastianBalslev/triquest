// Historie: ét kapitel pr. sæson (låses op, når sæsonen starter) og mentoren "Træneren".
export const MENTOR = { name: 'Træneren', icon: '🧢' };

export const CHAPTERS = [
  {
    id: 'base', season: 'base', title: 'Kapitel 1: Fundamentet',
    text: 'Enhver rejse begynder med et fundament. I de kommende uger bygger du motoren: lange, rolige ture i zone 2, der lærer kroppen at forbrænde fedt og holde længe. Det føles langsomt – men det er her, mestre bliver skabt.',
  },
  {
    id: 'build', season: 'build', title: 'Kapitel 2: Bjergpasset',
    text: 'Fundamentet står. Nu begynder klatringen. Intervaller og hårde pas skærper farten, og bosserne bliver stærkere. Hvil, når du skal – et bjerg bestiges med både mod og omtanke.',
  },
  {
    id: 'peak', season: 'peak', title: 'Kapitel 3: Toppen',
    text: 'Du kan se målet fra toppen. Træningen bliver løbsspecifik: bricks, løbsfart og skift. Hver tur er en generalprøve på den store dag.',
  },
  {
    id: 'taper', season: 'taper', title: 'Kapitel 4: Stilheden før stormen',
    text: 'Det sværeste for en helt: at gøre mindre. Korte, skarpe pas og masser af hvile lader batterierne op. Stol på arbejdet – formen er allerede i dig.',
  },
  {
    id: 'race', season: 'race', title: 'Finale: Løbsdagen',
    text: 'Dagen er kommet. Alt, du har trænet, samles nu i ét løb. Nyd det – du har fortjent at stå på startlinjen.',
  },
];

/** Trænerens beskeder. Den med højest prioritet vises først. {x} erstattes med værdier. */
export const MENTOR_LINES = {
  red: { prio: 100, text: 'Tag det roligt i dag – også helte hviler. Din skaderisiko er rød.' },
  yellowHigh: { prio: 70, text: 'Du har øget belastningen hurtigt. Lad kroppen følge med, før du skruer mere op.' },
  overtrained: { prio: 80, text: 'Din energi er næsten tom. En hviledag fylder den op igen – og giver flere point bagefter.' },
  raceDay: { prio: 95, text: 'Det er løbsdag! Alt arbejdet er gjort. Nyd hvert sekund.' },
  record: { prio: 60, text: 'Ny rekord på {label}! Det er formen, der taler.' },
  trial: { prio: 65, text: 'Flot prøvelse! {test}: {result}. Dine zoner er opdateret.' },
  newChapter: { prio: 75, text: 'Nyt kapitel: {title}. Læs, hvad der venter.' },
  trialWeek: { prio: 55, text: 'Det er prøvelsesuge – vis, hvad du kan. Gennemfør en test, og se din fremgang.' },
  chooseContract: { prio: 40, text: 'Husk at vælge ugens kontrakt – kun ture efter valget tæller.' },
  chooseBoss: { prio: 35, text: 'Tre bosser venter. Vælg din modstander for ugen.' },
  absent: { prio: 50, text: 'Jeg har ikke set dig i {days} dage. En kort, rolig tur tæller også.' },
  chests: { prio: 30, text: 'Du har {n} uåbnede kister. Hvad mon der er i dem?' },
  tips: {
    prio: 10,
    list: [
      'En træning på dit eget gennemsnit giver ca. 100 point. Stabilitet giver bonus – rå mængde gør ikke.',
      'Din svageste disciplin giver +25 % point. Det betaler sig at træne det, du helst undgår.',
      'Hviledage fylder energien op. Mange hårde dage i træk koster point.',
      'Løb inden for 30 min efter en cykeltur giver et combo-kort.',
      'Guld får du af point, bosser, badges, rekorder, prøvelser og kontrakter. Brug det i butikken.',
      'Udstyr virker kun på ture efter, du har taget det på.',
    ],
  },
};
