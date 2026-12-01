// Træningsbyen. Bygningerne har niveau 0–5 ud fra spillerens træning efter spilstartdatoen.
// req: krav for trin 1–5 (for en 70.3) – ganges med måldistancens skala (scaled: false = ingen skala).
// tiers: navnet på trin 0–5.
export const TOWN = {
  // Måldistancens skala: en sprint-atlet træner mindre, men skal også kunne nå de højeste trin i løbet af en sæson.
  scale: { sprint: 0.35, olympic: 0.6, half: 1, full: 1.5 },
  buildings: [
    { id: 'svoem', name: 'Svømmeanlægget', metric: 'swimKm', unit: 'km svøm', req: [5, 20, 45, 85, 140],
      tiers: ['Tom grund', 'Udendørs bassin', 'Svømmehal', 'Svømmehal med vippe', 'Stor svømmehal', '50 m-bassin med tribune'] },
    { id: 'cykel', name: 'Vejene', metric: 'bikeKm', unit: 'km cykel', req: [100, 450, 1100, 2100, 3400],
      tiers: ['Mark', 'Grusvej', 'Asfaltvej', 'Asfaltveje ud af byen', 'Cykelbane', 'Velodrom'] },
    { id: 'loeb', name: 'Løbeanlægget', metric: 'runKm', unit: 'km løb', req: [25, 100, 250, 480, 800],
      tiers: ['Krat', 'Sti i skoven', 'Oplyst sti', 'Løbebane', 'Atletikanlæg', 'Stadion'] },
    { id: 'hvile', name: 'Haven', metric: 'restDays', unit: 'hviledage', scaled: false, req: [3, 12, 28, 50, 80],
      tiers: ['Tom grund', 'Lille have', 'Have med bænk', 'Park', 'Park med sø', 'Spa'] },
  ],
  // Små figurer i byen: én pr. tur i sportsgrenen den sidste uge, højst `max` pr. sportsgren.
  figures: { days: 7, max: 6 },
  // Årstider (måned 0–11) og tid på dagen (time) til tegningen.
  seasons: { winter: [11, 0, 1], spring: [2, 3, 4], summer: [5, 6, 7], autumn: [8, 9, 10] },
  evening: [18, 22], // fra kl. 18 til 22: aftenlys i vinduerne; derefter og før kl. 6: nat
  dawn: 6,
};

export const buildingById = (id) => TOWN.buildings.find((b) => b.id === id);
