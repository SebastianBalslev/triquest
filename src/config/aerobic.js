// Aerob udvikling.
export const AEROBIC = {
  minZone2Sec: 300, // mindst 5 min i zone 2 på en tur, før den tæller med i "tempo ved samme puls"
  weeks: 12, // antal uger i graferne
  drift: { good: 5, ok: 8 }, // pulsdrift i %: under 5 = god grundform, 5–8 = på vej, over 8 = kan forbedres
  minPowerRides: 3, // så mange ture med wattmåler, før cykel-effektivitet vises i watt i stedet for fart
};

export const DRIFT_STATUS = {
  good: { label: 'God grundform', icon: '🟢', color: 'var(--good)', text: 'Pulsen holder sig stabil gennem lange ture.' },
  ok: { label: 'På vej', icon: '🟡', color: 'var(--warn)', text: 'Pulsen stiger lidt sidst på lange ture. Mere rolig zone 2-træning hjælper.' },
  high: { label: 'Kan forbedres', icon: '🟠', color: 'var(--bike)', text: 'Pulsen stiger meget i anden halvdel. Byg grundformen op med flere lange, rolige ture.' },
};
