// Omdøbninger af indhold, der er fjernet eller erstattet (bruges af migreringen af gemte spil).
// Is- og koldtvandssvømning blev fjernet: vandtemperatur er kun information på en aktivitet.
export const NO_COLD_VERSION = 1;
export const RENAMES = {
  gear: { neoprenhaette: 'konkurrencebriller', gletsjerbriller: 'sportsbriller' },
  cosmetics: { 'titel-hvalrossen': 'titel-boelgebryderen' },
  skills: { 'kold-blod': 'lang-vejrtraekning' },
  badges: { frostrune: 'boelgebryder' },
  // Byens tal: isbadets tal overføres til havnebadet
  townStats: { coldSwims: 'openSwims' },
  buildings: { isbad: 'havnebad' },
};
