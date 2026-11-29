// Sæsoner ud fra antal uger til løbsdagen. Hver fase har sin egen bonus.
// `bonus(a, ctx)` får en beriget aktivitet (med zone, isBrick m.m.) og returnerer true, hvis bonussen gælder.
export const SEASONS = [
  {
    id: 'taper', name: 'Nedtrapning', icon: '🍃', maxWeeks: 2,
    text: 'Hvil og skarphed. Korte, lette pas og hviledage belønnes – hviledage fylder ekstra energi.',
    bonus: { label: 'Skarp og kort', pct: 0.15, test: (a) => a.duration <= 3600 && (a.zone ?? 2) <= 3 },
  },
  {
    id: 'peak', name: 'Top', icon: '🏔️', maxWeeks: 6,
    text: 'Løbsspecifikt. Brick-træning giver ekstra point.',
    bonus: { label: 'Brick i Top', pct: 0.25, test: (a) => a.isBrick },
  },
  {
    id: 'build', name: 'Opbygning', icon: '🔨', maxWeeks: 14,
    text: 'Kvalitet. Intervaller og hård træning (zone 4–5) belønnes.',
    bonus: { label: 'Intervaller', pct: 0.2, test: (a, ctx) => (a.zone ?? 0) >= 4 || ((a.zone ?? 0) >= 3 && a.maxHr && a.maxHr >= 0.9 * ctx.maxHr) },
  },
  {
    id: 'base', name: 'Base', icon: '🧱', maxWeeks: Infinity,
    text: 'Fundamentet. Rolig træning i zone 2 giver bonus.',
    bonus: { label: 'Zone 2-fundament', pct: 0.2, test: (a) => a.zone === 2 && a.duration >= 30 * 60 },
  },
];
