// Figurens egenskaber (0–99). Bygges af træningsdata; prøvelser giver ekstra niveauer.
export const ATTRIBUTES = [
  { id: 'endurance', name: 'Udholdenhed', icon: '🫁', text: 'Din gennemsnitlige ugentlige belastning og din længste tur.' },
  { id: 'speed', name: 'Fart', icon: '⚡', text: 'Din bedste 5 km på løb.' },
  { id: 'power', name: 'Kraft', icon: '🚴', text: 'Din bedste 20 min på cykel (watt eller fart).' },
  { id: 'water', name: 'Vandfølelse', icon: '🌊', text: 'Din bedste 400 m svømning.' },
  { id: 'heart', name: 'Hjerte', icon: '❤️', text: 'Lav pulsdrift og stigende aerob effektivitet.' },
  { id: 'discipline', name: 'Disciplin', icon: '📅', text: 'Antal uger med stabil træning (mindst 3 aktiviteter eller 3 timer).' },
];
export const ATTRIBUTE_MAX = 99;
// Disciplin = factor × √(stabile uger). Kun uger efter spillets startdato (og overførte uger fra tidligere sæsoner)
// tæller fuldt; forhistorien (træning før start) giver højst historyMax point.
export const DISCIPLINE = { factor: 11, historyMax: 30 };
