// Advarselsregler for balancen. Grænserne står i TARGETS, så de er nemme at justere.
// Hver regel får alle kørsler og returnerer advarsler: { level: 'red' | 'yellow', rule, run, text }.
export const TARGETS = {
  idleGoldWeeks: 4, // guld over prisen på det dyreste købbare i mere end så mange uger
  noUnlockWeeks: 3, // intet nyt at låse op i mere end så mange uger i træk
  levelGapWeeks: 3, // mere end så mange uger mellem niveauer …
  levelGapAfterWeek: 9, // … efter de første 2 måneder
  eliteUnlockShare: 0.9, eliteUnlockBeforeWeek: 19, // Elite må ikke have låst ≥ 90 % op før uge 19
  beginnerArea2Week: 12,
  bossRate: [0.3, 0.8],
  contractRate: [0.4, 0.9],
  capBeforeWeek: 20, capShare: 0.5, capWindow: 3, // udstyrsbonus når loftet (≥ halvdelen af turene, gns. over 3 uger) før uge 20
  pphRatio: 2, // elites point pr. time højst 2 × nybegynderens
  comebackWeeks: 2, comebackShare: 0.7, // efter en skadespause: point pr. time tilbage på 70 % inden for 2 uger
  noTownWeeks: 3, // mere end så mange uger i træk (med træning) uden noget nyt i byen
  noRewardWeeks: 2, // mere end så mange uger i træk (med træning) uden nogen belønning
  pauseWeeks: 3, // så mange uger i træk uden træning er en pause (fx skade) og tæller ikke med i reglerne om fremdrift
  motionistUnlockWeek: 30, motionistUnlockShare: 0.9, // Motionisten må ikke have låst ≥ 90 % op i uge 30 (ellers intet nyt i sidste tredjedel)
};

/** Uger, der ligger i en pause (mindst `minPause` uger i træk uden træning). Enkelte oversprungne uger er ikke en pause. */
export function pausedWeeks(weeks, minPause = TARGETS.pauseWeeks) {
  const out = new Set();
  let streak = [];
  const flush = () => { if (streak.length >= minPause) for (const w of streak) out.add(w); streak = []; };
  for (const m of weeks) { if (m.hours === 0) streak.push(m.week); else flush(); }
  flush();
  return out;
}

const label = (run) => `${run.profileName} · ${run.policyName}`;
const w = (level, rule, run, text) => ({ level, rule, run: run ? label(run) : 'Alle', text });
const median = (a) => { const v = a.filter((x) => x != null).sort((x, y) => x - y); return v.length ? v[Math.floor(v.length / 2)] : null; };
const longestRun = (weeks, pred) => { let best = 0, cur = 0, end = null; for (const m of weeks) { if (pred(m)) { cur++; if (cur > best) { best = cur; end = m.week; } } else cur = 0; } return { best, end }; };

/** Samlet oplåsningsgrad (udstyr i butikken, områder, cykler, færdigheder) – 0…1. */
export function unlockShare(m, totals = { areas: 5, bikes: 4, skills: 20 }) { // højst 20 færdigheder (én af to i trin 3)
  return (m.shopUnlocked + m.areas.length / totals.areas + m.bikes.length / totals.bikes + Math.min(1, m.skills.learned / totals.skills)) / 4;
}

export const RULES = [
  {
    id: 'idle-gold', text: 'Guld bliver liggende',
    check(runs, T) {
      return runs.flatMap((run) => {
        const r = longestRun(run.weeks, (m) => m.maxBuyable > 0 && m.gold.balance > m.maxBuyable);
        const never = run.weeks.at(-1).maxBuyable === 0 && run.weeks.at(-1).gold.balance > 1000;
        if (r.best > T.idleGoldWeeks) return [w(r.best > 2 * T.idleGoldWeeks ? 'red' : 'yellow', this.id, run, `Saldoen lå over prisen på det dyreste købbare i ${r.best} uger i træk (til uge ${r.end}).`)];
        if (never) return [w('yellow', this.id, run, `Intet tilbage at købe ved årets slut, men ${run.weeks.at(-1).gold.balance.toLocaleString('da-DK')} guld på kontoen.`)];
        return [];
      });
    },
  },
  {
    id: 'no-unlock', text: 'Intet nyt at låse op',
    check(runs, T) {
      return runs.flatMap((run) => {
        // Pauser (fx en skadespause) tæller ikke – det er ikke spillets skyld. Enkelte oversprungne uger tæller.
        const paused = pausedWeeks(run.weeks, T.pauseWeeks);
        const r = longestRun(run.weeks.slice(1).filter((m) => !paused.has(m.week)), (m) => m.unlocks === 0);
        return r.best > T.noUnlockWeeks ? [w(r.best > 2 * T.noUnlockWeeks ? 'red' : 'yellow', this.id, run, `${r.best} uger i træk uden noget nyt (udstyr, område, færdighed, badge eller niveau) – til uge ${r.end}.`)] : [];
      });
    },
  },
  {
    id: 'no-town', text: 'Intet nyt i byen',
    check(runs, T) {
      return runs.flatMap((run) => {
        if (run.weeks.every((m) => m.townNews == null)) return [];
        const paused = pausedWeeks(run.weeks, T.pauseWeeks);
        const r = longestRun(run.weeks.slice(1).filter((m) => !paused.has(m.week)), (m) => (m.townNews ?? 1) === 0);
        return r.best > T.noTownWeeks ? [w(r.best > 2 * T.noTownWeeks ? 'red' : 'yellow', this.id, run, `${r.best} uger i træk uden noget nyt i byen (trin, byggeplads, bygning, retning, kvarter, pynt, vinterpynt eller byfest) – til uge ${r.end}.`)] : [];
      });
    },
  },
  {
    id: 'town-maxed', text: 'Hele byen udbygget i første sæson',
    check(runs) {
      // Målet: ingen profil har alle bygninger på højeste trin inden for den første sæson.
      return runs.flatMap((run) => {
        const m = run.weeks.find((x) => x.townMax && Object.keys(x.townMax).every((id) => (x.town?.[id] ?? 0) >= x.townMax[id]));
        const core = run.weeks.find((x) => ['svoem', 'cykel', 'loeb', 'hvile'].every((id) => (x.town?.[id] ?? 0) >= 10));
        if (m) return [w('red', this.id, run, `Alle bygninger på højeste trin allerede i uge ${m.week} – byen skal kunne vokse over flere sæsoner.`)];
        if (core) return [w('yellow', this.id, run, `Alle fire kernebygninger på trin 10 allerede i uge ${core.week}.`)];
        return [];
      });
    },
  },
  {
    id: 'no-reward', text: 'Uger uden nogen belønning',
    check(runs, T) {
      // Belønning = niveau, delbelønning, kiste, badge, boss, kontrakt, rekord eller ny oplåsning (ikke det almindelige guld pr. kort).
      return runs.flatMap((run) => {
        if (run.weeks.every((m) => m.rewards == null)) return [];
        const paused = pausedWeeks(run.weeks, T.pauseWeeks);
        const r = longestRun(run.weeks.slice(1).filter((m) => !paused.has(m.week)), (m) => (m.rewards ?? 1) === 0);
        return r.best > T.noRewardWeeks ? [w(r.best > 2 * T.noRewardWeeks ? 'red' : 'yellow', this.id, run, `${r.best} uger i træk uden nogen belønning (niveau, delbelønning, kiste, badge, boss, kontrakt, rekord eller oplåsning) – til uge ${r.end}.`)] : [];
      });
    },
  },
  {
    id: 'level-gap', text: 'Lang tid mellem niveauer',
    check(runs, T) {
      return runs.flatMap((run) => {
        // Kun rigtige pauser (≥ pauseWeeks uger i træk uden træning) trækkes fra – en enkelt oversprunget uge tæller med.
        const paused = pausedWeeks(run.weeks, T.pauseWeeks);
        let last = run.weeks[0]; let worst = { gap: 0, at: null }; let idle = 0;
        for (const m of run.weeks) {
          if (m.level > last.level) { last = m; idle = 0; }
          if (paused.has(m.week)) idle++;
          const gap = m.week - last.week - idle;
          if (m.week > T.levelGapAfterWeek && gap > worst.gap) worst = { gap, at: m.week };
        }
        return worst.gap > T.levelGapWeeks ? [w(worst.gap > 2 * T.levelGapWeeks ? 'red' : 'yellow', this.id, run, `${worst.gap} uger uden nyt niveau (omkring uge ${worst.at}).`)] : [];
      });
    },
  },
  {
    id: 'elite-unlock', text: 'Elite låser for meget op for tidligt',
    check(runs, T) {
      return runs.filter((r) => r.profile === 'elite').flatMap((run) => {
        const m = run.weeks.find((x) => x.week < T.eliteUnlockBeforeWeek && unlockShare(x) >= T.eliteUnlockShare);
        return m ? [w('yellow', this.id, run, `Over ${Math.round(T.eliteUnlockShare * 100)} % låst op allerede i uge ${m.week}.`)] : [];
      });
    },
  },
  {
    id: 'motionist-unlock', text: 'Motionisten har låst næsten alt op før sidste tredjedel',
    check(runs, T) {
      return runs.filter((r) => r.profile === 'motionist').flatMap((run) => {
        const m = run.weeks.find((x) => x.week === T.motionistUnlockWeek);
        return m && unlockShare(m) >= T.motionistUnlockShare ? [w('yellow', this.id, run, `${Math.round(unlockShare(m) * 100)} % låst op allerede i uge ${T.motionistUnlockWeek} – der er næsten intet nyt at låse op i sidste tredjedel af sæsonen.`)] : [];
      });
    },
  },
  {
    id: 'beginner-area', text: 'Nybegynderen når ikke område 2',
    check(runs, T) {
      return runs.filter((r) => r.profile === 'nybegynder').flatMap((run) => {
        const m = run.weeks[Math.min(run.weeks.length, T.beginnerArea2Week) - 1];
        if (!m || m.areas.length >= 2) return [];
        const first = run.weeks.find((x) => x.areas.length >= 2);
        return [w('red', this.id, run, `Kun ${m.areas.length} område efter ${T.beginnerArea2Week} uger${first ? ` (område 2 først i uge ${first.week})` : ' – og aldrig i løbet af året'}.`)];
      });
    },
  },
  {
    id: 'motionist-areas', text: 'Motionisten når ikke alle områder inden løbsdagen',
    check(runs) {
      return runs.filter((r) => r.profile === 'motionist').flatMap((run) => {
        const m = run.weeks.at(-1);
        return m.areas.length < 5 ? [w('red', this.id, run, `${m.areas.length} af 5 områder låst op ved løbsdagen.`)] : [];
      });
    },
  },
  {
    id: 'boss-rate', text: 'Boss-sejrsrate uden for målet',
    check(runs, T) {
      return runs.flatMap((run) => {
        const m = run.weeks.at(-1);
        if (!m.bosses.total) return [];
        const rate = m.bosses.defeated / m.bosses.total;
        return rate < T.bossRate[0] || rate > T.bossRate[1] ? [w('yellow', this.id, run, `Besejrede ${Math.round(rate * 100)} % af ugens bosser (mål ${Math.round(T.bossRate[0] * 100)}–${Math.round(T.bossRate[1] * 100)} %).`)] : [];
      });
    },
  },
  {
    id: 'contract-rate', text: 'Kontrakter klares for sjældent eller for tit',
    check(runs, T) {
      return runs.flatMap((run) => {
        const m = run.weeks.at(-1);
        if (!m.contracts.chosen) return [];
        const rate = m.contracts.completed / m.contracts.chosen;
        return rate < T.contractRate[0] || rate > T.contractRate[1] ? [w('yellow', this.id, run, `Klarede ${Math.round(rate * 100)} % af de valgte kontrakter (mål ${Math.round(T.contractRate[0] * 100)}–${Math.round(T.contractRate[1] * 100)} %).`)] : [];
      });
    },
  },
  {
    id: 'gear-cap', text: 'Udstyrsbonus når loftet for tidligt',
    check(runs, T) {
      return runs.flatMap((run) => {
        // Glidende gennemsnit over capWindow uger: én uge med mange betingede bonusser (fx trail + tidlig start) er ikke et loft.
        const avg = (i) => { const ws = run.weeks.slice(Math.max(0, i - T.capWindow + 1), i + 1); return ws.reduce((s, x) => s + x.capShare, 0) / ws.length; };
        const i = run.weeks.findIndex((x, k) => x.week < T.capBeforeWeek && k >= T.capWindow - 1 && avg(k) >= T.capShare);
        const m = run.weeks[i];
        return m ? [w('yellow', this.id, run, `Udstyr, cykel og færdigheder ramte loftet (+${Math.round(m.gearCap * 100)} %) på ${Math.round(avg(i) * 100)} % af turene (gns. over ${T.capWindow} uger) allerede i uge ${m.week}.`)] : [];
      });
    },
  },
  {
    id: 'pph-fair', text: 'Point pr. time er ikke fair på tværs af niveauer',
    check(runs, T) {
      const out = [];
      for (const pol of new Set(runs.map((r) => r.policy))) {
        const e = runs.find((r) => r.profile === 'elite' && r.policy === pol);
        const n = runs.find((r) => r.profile === 'nybegynder' && r.policy === pol);
        if (!e || !n) continue;
        const pe = median(e.weeks.map((m) => m.pph)), pn = median(n.weeks.map((m) => m.pph));
        if (pe && pn && pe / pn > T.pphRatio) out.push(w('red', this.id, e, `Elite får ${(pe / pn).toFixed(1).replace('.', ',')} × så mange point pr. time som Nybegynderen (${Math.round(pe)} mod ${Math.round(pn)}).`));
      }
      return out;
    },
  },
  {
    id: 'comeback', text: 'Svært at komme i gang efter en skadespause',
    check(runs, T) {
      return runs.filter((r) => r.injury).flatMap((run) => {
        const { week, weeks } = run.injury;
        const before = median(run.weeks.filter((m) => m.week > week - 8 && m.week <= week).map((m) => m.pph));
        const back = run.weeks.filter((m) => m.week > week + weeks && m.week <= week + weeks + T.comebackWeeks && m.pph != null);
        if (!before || !back.length) return [];
        const best = Math.max(...back.map((m) => m.pph));
        return best < before * T.comebackShare ? [w('red', this.id, run, `Efter pausen gav træningen kun ${Math.round((best / before) * 100)} % af de tidligere point pr. time i de første ${T.comebackWeeks} uger.`)] : [];
      });
    },
  },
];

/** Kør alle regler. targets kan overskrive grænserne. */
export function evaluate(runs, targets = {}) {
  const T = { ...TARGETS, ...targets };
  return RULES.flatMap((rule) => rule.check(runs, T)).sort((a, b) => (a.level === b.level ? 0 : a.level === 'red' ? -1 : 1));
}
