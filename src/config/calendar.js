// Kalender-heatmap.
export const CALENDAR = {
  weeks: 52,
  levels: 4, // farvetrin ud over "ingen træning"
  // Grænserne for farvetrinene sættes ud fra spillerens egne dage (percentiler af dage med træning),
  // så kalenderen giver mening for både motionister og eliteatleter.
  percentiles: [0.25, 0.5, 0.75],
};
