'use strict';
// Visit recap: the "payoff" card on a finished visit (records, totals, muscles hit, streaks, strength
// index, lifetime milestones, silly comparisons from fun.js). Everything is computed from the log as it
// stood at that visit (earlier visits only), so reopening an old visit shows the same story.
// Loaded before app.js; uses its helpers (S, exOf, doneSets, minR, …) at call time.

const REP_M = 0.5;   // assumed vertical travel per rep (m), for the energy/height fun facts
// reps actually moved: per-side sets count both sides (older per-side sets without r2 count r twice)
const movedReps = (x, ex) => x.r2 != null ? (x.r || 0) + x.r2 : (x.r || 0) * (ex.perSide ? 2 : 1);

function visitTotals(s) {
  const o = { sets: 0, reps: 0, kg: 0, loadedReps: 0, holdS: 0 };
  for (const it of s.items) {
    const ex = exOf(it.ex);
    for (const x of doneSets(it)) {
      o.sets++;
      const n = movedReps(x, ex);
      if (ex.kind === 'hold') { o.holdS += n; continue; }
      o.reps += n;
      if (x.w > 0) { o.kg += x.w * (ex.loads || 1) * n; o.loadedReps += n; }
    }
  }
  return o;
}
// When the visit really ended: the last ticked set before a gap of over 45 min (a set ticked or Finish
// pressed the next day shouldn't make it a 26-hour visit), plus a few minutes.
function visitEnd(s) {
  if (!s.end) return s.end;
  const ats = s.items.flatMap(i => doneSets(i).map(x => x.at || 0)).filter(t => t >= s.start).sort((a, b) => a - b);
  let last = s.start;
  for (const t of ats) { if (t - last > 45 * 60e3) break; last = t; }
  return last > s.start && s.end - last > 45 * 60e3 ? last + 5 * 60e3 : s.end;
}
const visitDur = s => (s.end ? visitEnd(s) : Date.now()) - s.start;

// Per-exercise score for records and the strength index. A visit's exercise is scored by its own
// sets only (never by later history): estimated 1-rep max (Epley) if any set had added weight, else
// best reps (bodyweight), or the longest hold. Records compare like with like (kg vs kg, reps vs reps).
function exScore(sets, ex) {
  const cat = ex.kind === 'hold' ? 'hold' : sets.some(x => x.w > 0 && minR(x) > 0) ? 'kg' : 'reps';
  let b = null;
  for (const x of sets) {
    const r = minR(x) || 0, v = r <= 0 ? 0 : cat === 'kg' ? (x.w > 0 ? x.w * (1 + r / 30) : 0) : r;
    if (v > 0 && (!b || v > b.v)) b = { v, x, cat };
  }
  return b;
}
// an exercise's done sets in a visit (merging a duplicate item, e.g. a forgotten exercise added twice)
const visitSets = (s, exId) => s.items.filter(i => i.ex === exId).flatMap(doneSets);
const bestText = b => b.cat === 'hold' ? `${repsText(b.x)} s` : b.cat === 'reps' ? `${repsText(b.x)} reps` : `${fmtN(b.x.w)} kg × ${repsText(b.x)}`;

// Strength index after each visit: for every exercise (and kind of score), its latest score relative
// to its first, averaged over all exercises done so far, as % above the start.
function strengthSeries() {
  const first = {}, latest = {}, out = [];
  for (const s of S.sessions.filter(x => x.end).sort((a, b) => a.start - b.start)) {
    let any = false;
    for (const exId of new Set(s.items.map(i => i.ex))) {
      const b = exScore(visitSets(s, exId), exOf(exId));
      if (!b) continue;
      const k = exId + '|' + b.cat;
      first[k] ??= b.v; latest[k] = b.v; any = true;
    }
    const ks = Object.keys(first);
    if (any) out.push({ t: s.start, id: s.id, v: Math.round(1000 * (ks.reduce((a, k) => a + latest[k] / first[k], 0) / ks.length - 1)) / 10 });
  }
  return out;
}

const weekOf = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d.getTime(); };

function recapData(s) {
  const prev = S.sessions.filter(x => x.end && x.id !== s.id && x.start < s.start).sort((a, b) => a.start - b.start);
  const T = visitTotals(s), PT = prev.map(visitTotals);
  const recent = PT.slice(-4), avgKg = recent.length ? recent.reduce((a, x) => a + x.kg, 0) / recent.length : 0;
  const prs = [], fresh = [];
  for (const exId of new Set(s.items.map(i => i.ex))) {
    const cur = exScore(visitSets(s, exId), exOf(exId));
    if (!cur) continue;
    let before = null, seen = false;
    for (const p of prev) {
      const b = exScore(visitSets(p, exId), exOf(exId));
      if (!b) continue;
      seen = true;
      if (b.cat === cur.cat && (!before || b.v > before.v)) before = b;
    }
    if (!seen) fresh.push(exId);
    else if (!before || cur.v > before.v + 1e-9) prs.push({ ex: exId, cur, before });   // no before: first time with added weight
  }
  let on = 0, planned = 0;
  const nailed = [];
  for (const it of s.items) {   // skipped exercises count as missed sets
    const sets = doneSets(it), t = it.target;
    on += Math.min(t.sets, sets.filter(x => (minR(x) ?? 0) >= t.reps && (x.w ?? 0) >= (t.load ?? 0)).length);
    planned += t.sets;
    if (sets.length && hitTarget(sets, t)) nailed.push(it.ex);
  }
  // target raises from this visit's progression prompts (older log entries have no sid: anything
  // until the next visit started)
  const nextStart = Math.min(Infinity, ...S.sessions.filter(x => x.start > s.start).map(x => x.start));
  const raised = S.targetLog.filter(l => ('sid' in l ? l.sid === s.id : l.t >= s.start && l.t < nextStart && s.items.some(i => i.ex === l.ex))
    && ['load', 'reps', 'sets'].includes(l.k) && (l.to ?? 0) > (l.from ?? 0));
  const mus = {};
  for (const it of s.items) {
    const n = doneSets(it).length, ex = exOf(it.ex);
    if (!n) continue;
    (ex.primary || []).forEach(m => { mus[m] = (mus[m] || 0) + n; });
    (ex.secondary || []).forEach(m => { mus[m] = (mus[m] || 0) + n / 2; });
  }
  const upto = [...prev, s], weeks = new Set(upto.map(x => weekOf(x.start)));
  let streak = 0;
  for (let w = weekOf(s.start); Number.isFinite(w) && weeks.has(w) && streak < 1000; w = weekOf(w - 3 * 864e5)) streak++;
  const d0 = new Date(s.start);
  const sum = (arr, k) => arr.reduce((a, x) => a + x[k], 0);
  const ser = strengthSeries(), si = ser.findIndex(p => p.id === s.id);
  const best = k => Math.max(0, ...PT.map(x => x[k]));
  return {
    T, min: Math.round(visitDur(s) / 60000), prevKg: PT.at(-1)?.kg || 0, avgKg, nPrev: prev.length,
    heaviest: prev.length >= 2 && T.kg > best('kg'), mostSets: prev.length >= 2 && T.sets > best('sets'), mostReps: prev.length >= 2 && T.reps > best('reps'),
    prs, fresh, on, planned, nailed, raised, mus,
    streak, weekN: upto.filter(x => weekOf(x.start) === weekOf(s.start)).length,
    monthN: upto.filter(x => { const d = new Date(x.start); return d.getMonth() === d0.getMonth() && d.getFullYear() === d0.getFullYear(); }).length,
    visitNo: prev.length + 1, firstAt: prev[0]?.start || s.start,
    strength: si >= 0 ? { v: ser[si].v, prev: si > 0 ? ser[si - 1].v : null, series: ser.slice(0, si + 1) } : null,
    lifeKg: sum(PT, 'kg') + T.kg, lifeKg0: sum(PT, 'kg'),
    lifeM: (sum(PT, 'loadedReps') + T.loadedReps) * REP_M, lifeM0: sum(PT, 'loadedReps') * REP_M,
    lifeMin: prev.reduce((a, x) => a + visitDur(x), 0) / 60000 + visitDur(s) / 60000,
  };
}

// ---------- body map ----------
// Stylised front + back figure; each region lights up by the sets that hit its muscles today.
const MUSCLE_REGIONS = {
  'Front delts': ['fdelt'], 'Side delts': ['fdelt', 'rdelt'], 'Rear delts': ['rdelt'], 'Rotator cuff': ['cuff'],
  Chest: ['chest'], Biceps: ['bic'], Triceps: ['tri'], Serratus: ['serr'],
  'Rectus abdominis': ['abs'], 'Transverse abdominis': ['abs', 'obl'], Core: ['abs', 'obl', 'lowback'], Obliques: ['obl'],
  'Upper traps': ['utrap'], 'Mid traps': ['mtrap'], 'Lower traps': ['ltrap'], Rhomboids: ['rhomb'], Lats: ['lats'], 'Teres major': ['teres'],
  'Quadratus lumborum': ['lowback'], 'Lower back': ['lowback'], 'Erector spinae': ['lowback'],
  Glutes: ['glute'], 'Glute med': ['gmed'], 'Hip rotators': ['glute'], 'Hip flexors': ['hipflex'],
  Quads: ['quad'], Adductors: ['add', 'addb'], Hamstrings: ['ham'], Calves: ['calf', 'shin'], 'Foot arch': ['foot'],
};
// left half of each figure (mirrored for the right); x = 50 is the midline
const BODY_FRONT = [
  ['', '<circle cx="50" cy="16" r="10"/><rect x="45.5" y="24" width="9" height="10" rx="3"/>'],
  ['fdelt', '<ellipse cx="31" cy="42" rx="7.5" ry="7.5"/>'],
  ['chest', '<path d="M50 37 L37 37 Q32 42 33.5 52 Q42 57 50 54 Z"/>'],
  ['serr', '<ellipse cx="35.5" cy="61" rx="2.6" ry="5"/>'],
  ['abs', '<rect x="43" y="57" width="6.5" height="33" rx="3"/>'],
  ['obl', '<path d="M38.5 58 L42 59 L42 88 L37.5 84 Q36 70 38.5 58 Z"/>'],
  ['bic', '<ellipse cx="25.5" cy="58" rx="5" ry="11" transform="rotate(8 25.5 58)"/>'],
  ['', '<ellipse cx="21.5" cy="83" rx="4" ry="11" transform="rotate(8 21.5 83)"/><circle cx="19.5" cy="98" r="3.6"/>'],
  ['hipflex', '<ellipse cx="42" cy="96" rx="4" ry="5"/>'],
  ['quad', '<ellipse cx="39.5" cy="122" rx="8" ry="20"/>'],
  ['add', '<ellipse cx="47" cy="113" rx="2.6" ry="11"/>'],
  ['', '<circle cx="40" cy="145" r="4.5"/>'],
  ['shin', '<ellipse cx="40" cy="166" rx="4.6" ry="15"/>'],
  ['foot', '<ellipse cx="38.5" cy="186" rx="6" ry="3.4"/>'],
];
const BODY_BACK = [
  ['', '<circle cx="50" cy="16" r="10"/>'],
  ['utrap', '<path d="M50 25 L45 27 L34 36 L50 40 Z"/>'],
  ['rdelt', '<ellipse cx="31" cy="42" rx="7.5" ry="7.5"/>'],
  ['mtrap', '<rect x="45.5" y="40" width="4.5" height="14" rx="2"/>'],
  ['ltrap', '<path d="M50 54 L45.5 54 L50 68 Z"/>'],
  ['rhomb', '<ellipse cx="42" cy="47" rx="3" ry="6"/>'],
  ['cuff', '<ellipse cx="36.5" cy="49" rx="3" ry="4.5"/>'],
  ['teres', '<ellipse cx="34.5" cy="57" rx="2.8" ry="2.8"/>'],
  ['lats', '<path d="M36.5 61 Q34 72 40.5 86 L45 86 L45 64 Q41 61 36.5 61 Z"/>'],
  ['lowback', '<rect x="45.5" y="70" width="4.5" height="20" rx="2"/>'],
  ['tri', '<ellipse cx="25.5" cy="58" rx="5" ry="11" transform="rotate(8 25.5 58)"/>'],
  ['', '<ellipse cx="21.5" cy="83" rx="4" ry="11" transform="rotate(8 21.5 83)"/><circle cx="19.5" cy="98" r="3.6"/>'],
  ['gmed', '<ellipse cx="37" cy="92" rx="5" ry="4"/>'],
  ['glute', '<ellipse cx="42.5" cy="101" rx="7.5" ry="8.5"/>'],
  ['ham', '<ellipse cx="40.5" cy="128" rx="7" ry="17"/>'],
  ['addb', '<ellipse cx="47.5" cy="118" rx="2.4" ry="9"/>'],
  ['calf', '<ellipse cx="40" cy="164" rx="5.8" ry="13"/>'],
  ['', '<ellipse cx="40" cy="186" rx="4.5" ry="3.4"/>'],
];
function heat(v) {
  if (!v) return '#e2e8e4';
  const t = Math.min(1, v / 6);
  return `hsl(${Math.round(48 - 44 * t)} 92% ${Math.round(68 - 22 * t)}%)`;
}
function bodyMap(mus) {
  const reg = {};
  for (const [m, v] of Object.entries(mus)) for (const r of MUSCLE_REGIONS[m] || []) reg[r] = (reg[r] || 0) + v;
  const fig = parts => {
    const half = parts.map(([id, d]) => `<g fill="${heat(reg[id])}"${id ? ` class="m"` : ''}>${d}</g>`).join('');
    return `<g>${half}</g><g transform="translate(100 0) scale(-1 1)">${half}</g>`;
  };
  return `<svg class="body" viewBox="0 0 210 196" role="img" aria-label="muscles worked">
    <g>${fig(BODY_FRONT)}</g><g transform="translate(110 0)">${fig(BODY_BACK)}</g>
    <text x="50" y="196" text-anchor="middle">front</text><text x="160" y="196" text-anchor="middle">back</text></svg>`;
}

// ---------- rendering ----------
let recapRoll = 0;   // 🎲 rerolls the jokes (not persisted)
const pct = (a, b) => b > 0 ? Math.round(100 * (a - b) / b) : null;
const delta = (p, what) => p == null ? '' : `<span class="${p >= 0 ? 'up' : 'down'}">${p >= 0 ? '▲' : '▼'} ${Math.abs(p)}%</span> ${what}`;

function vRecap(s) {
  const d = recapData(s), r = FUN.rng(s.id + ':' + recapRoll), T = d.T;
  if (!T.sets) return '';
  const name = id => h(exOf(id).name);
  const sec = (icon, title, body) => `<div class="rsec"><div class="rt">${icon} ${title}</div>${body}</div>`;
  const facts = FUN.facts(r, { kg: T.kg, repM: REP_M, vm: T.loadedReps * REP_M, min: d.min, reps: T.reps, loadedReps: T.loadedReps, holdS: T.holdS });
  let o = `<div class="card recap" id="recap">
    <div class="hype">${h(FUN.hype(r))}</div>
    <div class="bigkg"><b data-count="${Math.round(T.kg)}">${Math.round(T.kg).toLocaleString('en')}</b> kg lifted</div>
    ${T.kg ? `<div class="herocmp">${h(FUN.hero(r, T.kg))}</div>` : ''}
    <div class="rstats"><div><b>${d.min}</b><small>min</small></div><div><b>${T.sets}</b><small>sets</small></div>
      <div><b>${T.reps}</b><small>reps</small></div>${T.holdS ? `<div><b>${T.holdS}</b><small>s held</small></div>` : ''}</div>`;
  const cmp = [d.nPrev >= 2 ? delta(pct(T.kg, d.avgKg), `vs your ${Math.min(4, d.nPrev)}-visit average`) : '', d.nPrev ? delta(pct(T.kg, d.prevKg), 'vs last visit') : ''].filter(Boolean);
  if (cmp.length) o += `<div class="rcmp">${cmp.join(' · ')}</div>`;
  const badges = [d.heaviest && '🥇 Heaviest visit ever', d.mostSets && '📚 Most sets ever', d.mostReps && '🔁 Most reps ever'].filter(Boolean);
  if (badges.length) o += `<div class="badges">${badges.map(b => `<span class="chip hi">${b}</span>`).join('')}</div>`;

  if (d.prs.length || d.fresh.length) o += sec('🏆', d.prs.length ? `${d.prs.length} personal record${d.prs.length > 1 ? 's' : ''}` : 'New moves', `<ul class="prs">
    ${d.prs.map(p => `<li><b>${name(p.ex)}</b> ${h(bestText(p.cur))} <small>${p.before ? `was ${h(bestText(p.before))}${p.cur.cat === 'kg' ? ` · est. 1RM +${Math.round(100 * (p.cur.v / p.before.v - 1))}%` : ''}` : 'first time with added weight'}</small></li>`).join('')}
    ${d.fresh.map(id => `<li>🆕 <b>${name(id)}</b> <small>first time: baseline set</small></li>`).join('')}</ul>`);

  if (d.planned) o += sec('🎯', `${d.on}/${d.planned} sets on target`, `<div class="tbar"><i style="width:${100 * d.on / d.planned}%"></i></div>
    ${d.nailed.length ? `<small>Nailed every set: ${d.nailed.map(name).join(', ')}</small>` : ''}
    ${d.raised.length ? `<div><small>📈 Raised: ${d.raised.map(l => `${name(l.ex)} ${l.k === 'load' ? `${fmtN(l.from ?? 0)}→${fmtN(l.to)} kg` : `${l.from ?? '–'}→${l.to} ${l.k}`}`).join(', ')}</small></div>` : ''}`);

  const top = Object.entries(d.mus).sort((a, b) => b[1] - a[1]);
  if (top.length) o += sec('🔥', 'Muscles worked', `${bodyMap(d.mus)}<small class="mlist">${top.slice(0, 8).map(([m, v]) => `${h(m)} <b>${fmtN(v)}</b>`).join(' · ')}</small>`);

  o += sec('📅', d.streak > 1 ? `${d.streak}-week streak` : 'Consistency', `<small>Visit #${d.visitNo}${d.weekN > 1 ? ` · ${ord(d.weekN)} this week` : ''} · ${ord(d.monthN)} in ${new Date(s.start).toLocaleDateString('en', { month: 'long' })}
    ${d.streak > 1 ? ` · trained ${d.streak} weeks in a row 🔗` : ''} · ${dur(d.lifeMin * 60000)} in the gym all-time</small>`);

  if (d.strength && d.strength.series.length > 1) {
    const st = d.strength, dv = st.prev == null ? null : Math.round(10 * (st.v - st.prev)) / 10;
    o += sec('💪', `Strength index ${st.v >= 0 ? '+' : ''}${st.v}%`, `<small>vs your first visit (${fmtD(d.firstAt)})${dv ? ` · <span class="${dv > 0 ? 'up' : 'down'}">${dv > 0 ? '▲' : '▼'} ${Math.abs(dv)} pts</span> since last visit` : ''}.
      Average of each exercise's estimated 1-rep max (or best reps / hold) relative to its first log.</small>${spark(st.series.map(p => p.v))}`);
  }

  const L = FUN.ladder(d.lifeKg0, d.lifeKg), C = FUN.climb(d.lifeM0, d.lifeM);
  o += sec('🌍', `Lifetime: ${FUN.kg(d.lifeKg)}`, `
    ${L.crossed ? `<div class="milestone">🎉 New milestone today: you've now lifted ${L.crossed[1]} ${L.crossed[0]}!</div>` : ''}
    ${L.top ? `<small>That's ${L.times >= 2 ? `${FUN.count(L.times)}× ` : ''}${L.top[1]} ${L.top[0]}.</small>` : ''}
    ${L.next ? `<div class="tbar"><i style="width:${L.pct}%"></i></div><small>Next: ${L.next[1]} ${L.next[0]} (${FUN.kg(L.next[2])}) · ${FUN.kg(L.next[2] - d.lifeKg)} to go</small>` : ''}
    <div class="climb"><small>🧗 The weights have travelled ${FUN.meters(d.lifeM)} up${C.top ? `, higher than ${C.top[1]} ${C.top[0]}` : ''}${C.crossed ? ' (passed today!)' : ''}.
      ${C.next ? `Next: ${C.next[1]} ${C.next[0]} at ${FUN.meters(C.next[2])}.` : ''}</small></div>`);

  if (facts.length) o += sec('🤓', 'Meanwhile, in nerd units', `<small>(assuming the weight travels ~${REP_M} m per rep)</small><ul class="facts">${facts.slice(0, 3).map(f => `<li>${h(f)}</li>`).join('')}</ul>`);

  const groups = [...new Set(s.items.filter(i => doneSets(i).length).map(i => exOf(i.ex).group))].join(',');
  o += `<div class="commit"><code>${FUN.commit(s.id)} feat(${h(groups)}): ${T.sets} sets · ${h(FUN.kg(T.kg))}${d.prs.length ? ` · 🏆×${d.prs.length}` : ''}</code></div>`;
  const latest = !S.sessions.some(x => x.start > s.start);
  if (latest && !VIEW) {
    const gs = groupStats(), due = CATALOG.groups.map(g => ({ g, st: gs[g.id] || { w: 0, last: 0 } })).sort((a, b) => a.st.w - b.st.w || a.st.last - b.st.last)[0];
    if (due && due.st.w === 0) o += `<div class="nextup">➡️ Next visit: <b>${h(due.g.name.replace(/ \(.*/, ''))}</b> is due (last ${ago(due.st.last)})</div>`;
  }
  o += `<button class="btn sm ghost" data-a="reroll" data-ro>🎲 More nonsense</button></div>`;
  return o;
}
const ord = n => n + (n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th');
function spark(vs) {
  const W = 300, H = 46, lo = Math.min(0, ...vs), hi = Math.max(1, ...vs);
  const x = i => 4 + (W - 8) * i / Math.max(1, vs.length - 1), y = v => H - 4 - (H - 8) * (v - lo) / (hi - lo);
  return `<svg class="spark" viewBox="0 0 ${W} ${H}"><line x1="0" x2="${W}" y1="${y(0)}" y2="${y(0)}"/>
    <polyline points="${vs.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')}"/><circle cx="${x(vs.length - 1)}" cy="${y(vs.at(-1))}" r="3.5"/></svg>`;
}

// ---------- celebration ----------
function celebrate() {
  const n = $('[data-count]');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (n) {
    const target = +n.dataset.count, t0 = performance.now();
    const step = now => { const p = Math.min(1, (now - t0) / 1400), e = 1 - (1 - p) ** 3; n.textContent = Math.round(target * e).toLocaleString('en'); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  const box = document.createElement('div');
  box.className = 'confetti';
  const em = ['💪', '🎉', '🏋️', '⭐', '🔥', '✨', '🏆', '🥇', '🦾', '🚀'];
  for (let i = 0; i < 46; i++) {
    const c = document.createElement('i');
    c.textContent = em[i % em.length];
    c.style.cssText = `left:${Math.random() * 100}%;animation-delay:${Math.random() * .6}s;animation-duration:${1.8 + Math.random() * 1.6}s;font-size:${1 + Math.random() * 1.2}rem;--rot:${Math.round(Math.random() * 720 - 360)}deg`;
    box.appendChild(c);
  }
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 4200);
}
