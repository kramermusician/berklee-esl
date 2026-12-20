// Interactive Syllabus, overview edition. The whole semester at a glance, one chapter at a time.
// Reads the same syllabi-data.js as app.js (built by build.py from the kramos-syllabus JSON).
// URL: ?s=<syllabus id> picks a course, ?today=YYYY-MM-DD previews a day, #<chapter> opens a chapter.
'use strict';
const P = new URLSearchParams(location.search);
const S = (window.SYLLABI || {})[P.get('s') || window.SYLLABUS_DEFAULT];
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const NEWTAB = '<span class="sr"> (opens in a new tab)</span>';
const linkify = s => esc(s).replace(/(https?:\/\/[^\s,)]+[^\s,).])/g, `<a href="$1" target="_blank" rel="noopener">$1${NEWTAB}</a>`);
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const nice = (s, o = { month: 'short', day: 'numeric' }) => parse(s).toLocaleDateString('en-US', o);
const COLORS = { sage: '#56734f', ocean: '#2f6f8f', earth: '#935f38', rose: '#b14754', gold: '#83671f', ink: '#2b2622', plum: '#7a5c8f', slate: '#56697a' };
// Colors are the AA-safe shades (4.5:1 as text on cream and under white text), 2026-12-19.
const SPARE = ['#2f6f8f', '#935f38', '#56734f', '#b14754', '#83671f', '#7a5c8f', '#56697a'];

const weeks = S.schedule.weeks, NW = weeks.length;
const threads = S.threads || [];
const TH = Object.fromEntries(threads.map(t => [t.id, { ...t, hex: COLORS[t.color] || '#736a62' }]));
const tc = id => (TH[id] || {}).hex || '#736a62';
const asg = (S.assignments || {}).items || [];
const isRange = a => (a.due || []).length === 2 && a.due[1] - a.due[0] > 3;   // "all semester" style work
const shortName = a => a.name.split(':')[0];

const TODAY = P.get('today') ? parse(P.get('today')) : new Date();
const todayIso = iso(TODAY);
const CUR = (() => {
  for (const w of weeks) if (todayIso >= w.start && todayIso <= w.end) return w.n;
  // a weekend between weeks belongs to the week ahead
  for (const w of weeks) if (todayIso < w.start) return todayIso >= S.course.termStart ? w.n : 0;
  return NW + 1;
})();

// Stretches: the semester's chapters. Fall back to one stretch per five weeks.
const stretches = (S.schedule.stretches?.length ? S.schedule.stretches : [...Array(Math.ceil(NW / 5))].map((_, i) => ({ name: `Weeks ${i * 5 + 1} to ${Math.min(NW, i * 5 + 5)}`, weeks: [i * 5 + 1, Math.min(NW, i * 5 + 5)] })))
  .map((st, i) => {
    const [a, b] = st.weeks;
    let best = null, bestO = 0;
    for (const t of threads) {
      if (!t.weeks || t.weeks[1] - t.weeks[0] >= 10) continue;
      const o = Math.min(b, t.weeks[1]) - Math.max(a, t.weeks[0]) + 1;
      if (o > bestO) { bestO = o; best = t; }
    }
    const quiet = /recess|break/i.test(st.name);
    return { ...st, i, hex: quiet ? COLORS.slate : best ? tc(best.id) : SPARE[i % SPARE.length] };
  });
const stretchOf = n => stretches.find(s => n >= s.weeks[0] && n <= s.weeks[1]) || stretches[0];

const wkRange = (a, b) => a === b ? `Week ${a}` : `Weeks ${a} to ${b}`;
const wkDates = (a, b) => { const A = weeks.find(w => w.n === a), B = weeks.find(w => w.n === b); return A && B ? `${nice(A.start)} to ${nice(B.end)}` : ''; };

// ---------- chapters ----------
const CH = [];
const chapter = (id, title, sub, render, extra = {}) => CH.push({ id, title, sub, render, ...extra });
const K = () => 'Chapter ' + CH.indexOf(cur());
const head = (kicker, title, lede = '') => `<header><div class="kicker">${esc(kicker)}</div><h1 tabindex="-1">${esc(title)}</h1>${lede ? `<p class="lede">${esc(lede)}</p>` : ''}</header>`;

function nowLine() {
  if (CUR === 0) return `<span class="big">Starts ${esc(nice(S.course.termStart, { weekday: 'long', month: 'long', day: 'numeric' }))}</span><span class="pill">${NW} weeks</span>`;
  if (CUR > NW) return `<span class="big">The semester is over</span>`;
  const w = weeks.find(x => x.n === CUR), st = stretchOf(CUR);
  return `<span class="big">Week ${CUR} of ${NW}</span><span class="pill" style="border-color:${st.hex}">${esc(st.name)}</span><span class="muted">${esc(w.theme || '')}</span>`;
}

chapter('start', 'Start here', 'The course in one page', () => {
  const W = S.welcome || {};
  return `${head(`${S.course.code} · ${S.course.semester}`, S.course.title, '')}
  ${S.status === 'draft' ? `<div class="draft">${esc(S.draftNote || 'This syllabus is a draft and can change.')}</div>` : ''}
  <div class="now">${nowLine()}</div>
  <div class="block">${W.heading ? `<h2>${esc(W.heading)}</h2>` : ''}${(W.paragraphs || []).map(p => `<p>${esc(p)}</p>`).join('')}</div>
  <div class="block"><div class="kicker">Pick a chapter</div><div class="chapter-cards">${CH.slice(1).map((c, i) => `<a href="#${c.id}"><span class="n">${i + 1}</span><b>${esc(c.title)}</b><span>${esc(c.sub)}</span></a>`).join('')}</div></div>`;
});

chapter('semester', 'The semester', `${NW} weeks in ${stretches.length} parts`, () => {
  const pick = +(location.hash.split('/')[1] ?? (CUR >= 1 && CUR <= NW ? stretchOf(CUR).i : 0));
  const st = stretches[pick] || stretches[0];
  const pct = n => ((n - 1) / NW * 100).toFixed(2);
  const ganttRows = threads.map(t => {
    const [a, b] = t.weeks || [1, NW];
    const dots = asg.filter(x => x.thread === t.id && !isRange(x)).flatMap(x => x.due || []);
    const inSt = !(b < st.weeks[0] || a > st.weeks[1]);
    return `<div class="lab ${inSt ? '' : 'dim'}" style="color:${tc(t.id)}">${esc(t.short || t.name)}</div>
      <div class="track ${inSt ? '' : 'dim'}" style="--n:${NW}"><div class="span" style="left:${pct(a)}%;width:${((b - a + 1) / NW * 100).toFixed(2)}%;background:${tc(t.id)}"></div>
      ${[...new Set(dots)].map(d => `<div class="dot" title="Due week ${d}" style="left:${(+pct(d) + 50 / NW).toFixed(2)}%;border-color:${tc(t.id)}"></div>`).join('')}
      ${CUR >= 1 && CUR <= NW ? `<div class="now" style="left:${(+pct(CUR) + 50 / NW).toFixed(2)}%"></div>` : ''}</div>`;
  }).join('');
  const ongoing = asg.filter(isRange);
  const rows = weeks.filter(w => w.n >= st.weeks[0] && w.n <= st.weeks[1]).map(w => {
    const due = asg.filter(a => !isRange(a) && (a.due || []).includes(w.n));
    const starts = asg.filter(a => a.out === w.n && !(a.due || []).includes(w.n) && !isRange(a));
    const chips = [...starts.map(a => `<span class="chip out" style="--c:${tc(a.thread)}">${esc(shortName(a))} starts</span>`),
      ...due.map(a => `<span class="chip" style="--c:${tc(a.thread)}"><span class="sr">Due: </span>${esc(shortName(a))}</span>`)].join('');
    return `<li class="${w.n === CUR ? 'cur' : ''}"><div class="w">Week ${w.n}${w.n === CUR ? '<span class="sr"> (this week)</span>' : ''}<small>${esc(w.dates || nice(w.start))}</small></div>
      <div>${esc(w.theme || '')}${chips ? `<div class="chips">${chips}</div>` : ''}</div></li>`;
  }).join('');
  const kd = (S.keyDates || []).filter(k => k.type !== 'admin' || /begin|end|withdraw/i.test(k.label));
  return `${head(K(), 'The semester', 'The whole term on one screen. Tap a part to see its weeks.')}
  <div class="now">${nowLine()}</div>
  <div class="wkscale" aria-hidden="true">${weeks.map(w => `<span class="${w.n === CUR ? 'cur' : ''}">${w.n}</span>`).join('')}</div>
  <div class="ribbon" role="group" aria-label="Parts of the semester">${stretches.map(s => `<button aria-pressed="${s.i === st.i}" class="${s.i === st.i ? 'on' : ''}" style="--w:${s.weeks[1] - s.weeks[0] + 1};--c:${s.hex}" data-st="${s.i}"><b>${esc(s.name)}</b><small>${esc(wkRange(...s.weeks))}</small></button>`).join('')}</div>
  <div class="card block stretch" style="--c:${st.hex}">
    <div class="kicker">${esc(wkRange(...st.weeks))} · ${esc(wkDates(...st.weeks))}</div>
    <h2>${esc(st.name)}</h2>
    <ul class="weeks">${rows}</ul>
    ${ongoing.length ? `<p class="muted" style="margin:12px 0 0;font-size:15px">All semester: ${ongoing.map(a => esc(a.name)).join(', ')}.</p>` : ''}
  </div>
  <div class="block"><h2 class="h3">Every project, start to finish</h2><p class="muted" style="font-size:15px">Bars show when each project runs. Dots are due dates${CUR >= 1 && CUR <= NW ? ', and the line is this week' : ''}.</p>
    <div class="gantt" aria-hidden="true">${ganttRows}</div>
    <ul class="sr">${threads.map(t => { const [a, b] = t.weeks || [1, NW]; const d = [...new Set(asg.filter(x => x.thread === t.id && !isRange(x)).flatMap(x => x.due || []))].sort((x, y) => x - y); return `<li>${esc(t.name)}: ${esc(wkRange(a, b).toLowerCase())}${d.length ? `, due ${d.length > 1 ? 'weeks ' + d.slice(0, -1).join(', ') + ' and ' + d.at(-1) : 'week ' + d[0]}` : ''}.</li>`; }).join('')}</ul></div>
  ${kd.length ? `<div class="block"><h2 class="h3">Dates to know</h2><ul class="dates">${kd.map(k => `<li class="${esc(k.type)}"><span class="d">${esc(nice(k.date))}${k.endDate ? ' to ' + esc(nice(k.endDate)) : ''}</span><span>${esc(k.label)}</span></li>`).join('')}</ul></div>` : ''}
  ${S.schedule.disclaimer ? `<p class="muted" style="font-size:14px">${esc(S.schedule.disclaimer)}</p>` : ''}`;
}, {
  subs: () => stretches.map(s => [`semester/${s.i}`, s.name]),
  after: () => document.querySelectorAll('.ribbon button').forEach(b => b.onclick = () => { history.replaceState(null, '', '#semester/' + b.dataset.st); show(false); $(`.ribbon button[data-st="${b.dataset.st}"]`)?.focus(); })
});

if (threads.length) chapter('projects', 'What you make', S.threadsHeading || 'The projects', () => {
  const G = S.grading?.components || [];
  const weightOf = t => G.filter(c => c.thread === t.id || c.name === t.name || asg.some(a => a.thread === t.id && (a.id === c.id || a.name === c.name))).reduce((s, c) => s + c.weight, 0);
  return `${head(K(), 'What you make', S.threadsHeading || '')}
  <div class="grid g2">${threads.map(t => {
    const T = TH[t.id], items = asg.filter(a => a.thread === t.id), w = weightOf(t);
    return `<div class="card proj" style="--c:${T.hex}">${w ? `<span class="weight">${w}%</span>` : ''}
      <div class="when">${t.weeks ? esc(wkRange(...t.weeks)) : ''}</div><h2 class="h3">${esc(t.name)}</h2>
      ${t.promise ? `<div class="promise">${esc(t.promise)}</div>` : ''}<p>${esc(t.what || t.summary || '')}</p>
      ${items.length ? `<ul>${items.map(a => `<li><b>${esc(shortName(a))}</b>${a.dueLabel ? ` <span class="muted">· ${esc(a.dueLabel)}</span>` : ''}</li>`).join('')}</ul>` : ''}</div>`;
  }).join('')}</div>
  ${S.assignments?.intro ? `<p class="muted block" style="font-size:16px">${esc(S.assignments.intro)}</p>` : ''}`;
});

chapter('work', 'How we work', 'When we meet and what class feels like', () => {
  const H = S.howItWorks || {}, CS = S.classShape, secs = S.sections || [];
  const meet = secs.map(s => {
    const days = s.times ? Object.entries(s.times).map(([d, t]) => `${d}, ${t.start} to ${t.end}, ${t.location}`) : [`${s.days.join(' and ')}, ${s.start} to ${s.end}, ${s.location}`];
    return `<div class="card"><b>Section ${esc(s.id)}</b><ul style="margin:6px 0 0;padding-left:18px;font-size:15px">${days.map(d => `<li>${esc(d)}</li>`).join('')}</ul></div>`;
  }).join('');
  const bc = ['#935f38', '#2f6f8f', '#56734f', '#83671f', '#7a5c8f'];
  return `${head(K(), H.heading || 'How we work', H.bigIdea || '')}
  ${meet ? `<div class="block"><h2 class="h3">When we meet</h2><div class="grid g2">${meet}</div>${S.meetingNote ? `<p class="muted">${esc(S.meetingNote)}</p>` : ''}</div>` : ''}
  ${H.rhythm?.length ? `<div class="block grid g3">${H.rhythm.map(r => `<div class="card"><h2 class="h3">${esc(r.label)}</h2><p style="margin:0">${esc(r.what)}</p></div>`).join('')}</div>` : ''}
  ${CS?.beats?.length ? `<div class="block"><h2 class="h3">${esc(CS.heading || 'A class')}</h2>${CS.intro ? `<p class="muted">${esc(CS.intro)}</p>` : ''}
    <div class="shape" aria-hidden="true">${CS.beats.map((b, i) => `<div style="--m:${b.minutes[1]};--c:${bc[i % bc.length]}"><b>${esc(b.beat)}</b>${esc(b.label || '')}</div>`).join('')}</div>
    <div class="grid g2" style="font-size:15px">${CS.beats.map(b => `<div><b>${esc(b.beat)}${b.minutes ? `<span class="sr"> (${b.minutes[0] === b.minutes[1] ? b.minutes[0] : b.minutes[0] + ' to ' + b.minutes[1]} minutes)</span>` : ''}.</b> ${esc(b.what)}</div>`).join('')}</div></div>` : ''}
  ${S.engagement?.scene ? `<div class="block card"><h2 class="h3">${esc(S.engagement.heading || 'A good day')}</h2><p style="margin:0">${esc(S.engagement.scene)}</p></div>` : ''}
  ${S.devices ? `<div class="block"><h2 class="h3">Phones and laptops</h2><p>${esc(S.devices.rule)}</p>${S.devices.why ? `<p class="muted">${esc(S.devices.why)}</p>` : ''}</div>` : ''}`;
});

if (S.grading) chapter('grade', 'Your grade', 'What counts, and how much', () => {
  const G = S.grading, comps = G.components.map((c, i) => ({ ...c, hex: COLORS[c.color] || (c.thread ? tc(c.thread) : SPARE[i % SPARE.length]) }));
  return `${head(K(), G.heading || 'Your grade', G.rationale || '')}
  <div class="stack" aria-hidden="true">${comps.map(c => `<div style="flex:${c.weight};--c:${c.hex}" title="${esc(c.name)}: ${c.weight}%"></div>`).join('')}</div>
  <ul class="glist">${comps.map(c => `<li><i aria-hidden="true" style="--c:${c.hex}"></i><span>${esc(c.name)}${c.detail ? `<small>${esc(c.detail)}</small>` : ''}</span><b>${c.weight}%</b></li>`).join('')}</ul>
  ${G.scale ? `<div class="block"><h2 class="h3">Letter grades</h2><div class="scale">${G.scale.map(s => `<span><b>${esc(s.letter)}</b>${s.min}${s.max != null && s.max !== s.min ? ' to ' + Math.floor(s.max) : ''}</span>`).join('')}</div></div>` : ''}
  ${G.whereYouStand ? `<div class="block card"><h2 class="h3">Where you stand</h2><p>${esc(G.whereYouStand.intro)}</p><ul style="margin:0;padding-left:18px">${G.whereYouStand.items.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
  ${S.lateWork ? `<div class="block"><h2 class="h3">Late work</h2><p>${esc(S.lateWork)}</p></div>` : ''}`;
});

if (S.attendance) chapter('here', 'Showing up', 'Attendance and participation', () => {
  const A = S.attendance, bandCol = { pass: COLORS.sage, 'fail-attendance': COLORS.gold, 'fail-course': COLORS.rose };
  const P2 = S.participation;
  return `${head(K(), 'Showing up', A.intro || '')}
  ${A.bands ? `<div class="bands">${A.bands.map(b => `<div style="background:${bandCol[b.result] || COLORS.slate}"><b>${b.maxAbsences == null ? b.minAbsences + ' or more' : b.minAbsences === b.maxAbsences ? b.minAbsences : b.minAbsences + ' to ' + b.maxAbsences} absences</b>${esc(b.text)}</div>`).join('')}</div>` : ''}
  ${A.allEqual ? `<p>${esc(A.allEqual)}</p>` : ''}
  ${A.punctuality?.rules ? `<div class="block"><h2 class="h3">Being on time</h2><ul>${A.punctuality.rules.map(r => `<li>${esc(r)}</li>`).join('')}</ul></div>` : ''}
  ${P2 ? `<div class="block card"><h2 class="h3">Participation</h2><ul style="margin:0;padding-left:18px">${(P2.rules || []).map(r => `<li>${esc(r)}</li>`).join('')}</ul></div>` : ''}`;
});

if (S.aiPolicy) chapter('ai', 'AI and honesty', S.aiPolicy.short || 'How to use AI here', () => {
  const AI = S.aiPolicy, AH = S.academicHonesty;
  return `${head(K(), 'AI and honesty', AI.short || '')}
  <div class="card"><p>${esc(AI.course)}</p>${AI.disclose?.length ? `<b>When you use AI, tell me:</b><ul style="margin:6px 0 0">${AI.disclose.map(d => `<li>${esc(d)}</li>`).join('')}</ul>` : ''}</div>
  <div class="block">${AI.college ? `<details><summary>The college AI policy</summary><p>${esc(AI.college)}</p></details>` : ''}
  ${AH ? `<details><summary>Academic honesty</summary>${AH.college ? `<p>${esc(AH.college)}</p>` : ''}${(AH.course || []).map(p => `<p>${esc(p)}</p>`).join('')}${AH.links?.length ? `<ul>${AH.links.map(l => `<li>${linkify(l)}</li>`).join('')}</ul>` : ''}</details>` : ''}</div>`;
});

if (S.materials || S.beforeClass1) chapter('bring', 'What to bring', 'Supplies, apps and the first day', () => {
  const M = S.materials || {}, B = S.beforeClass1;
  return `${head(K(), 'What to bring')}
  ${M.bring ? `<div class="grid g2">${M.bring.map(b => `<div class="card"><b>${esc(b.item)}</b><div class="muted" style="font-size:15px">${esc(b.when || '')}${b.note ? ', ' + esc(b.note) : ''}</div></div>`).join('')}</div>` : ''}
  ${M.cost ? `<p class="block">${linkify(M.cost)}</p>` : ''}${M.site ? `<p>${linkify(M.site)}</p>` : ''}
  ${B ? `<div class="block card"><h2 class="h3">Before our first class</h2>${B.intro ? `<p>${esc(B.intro)}</p>` : ''}<ul style="margin:0;padding-left:18px">${B.items.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
  ${S.communication ? `<div class="block"><h2 class="h3">How to reach me</h2><p>${esc(S.communication)}</p></div>` : ''}`;
});

chapter('prof', 'Your professor', S.people.instructor.name, () => {
  const I = S.people.instructor, AB = S.aboutInstructor || {};
  return `${head(K(), AB.heading || 'Your professor')}
  <div class="prof">${I.photoUrl ? `<img src="${esc(I.photoUrl)}" alt="Photo of ${esc(I.title ? I.title + ' ' : '')}${esc(I.name)}">` : '<div></div>'}
  <div>${(AB.paragraphs || []).map(p => `<p>${esc(p)}</p>`).join('')}
  ${AB.quickFacts ? `<ul class="facts">${AB.quickFacts.map(f => `<li><span>${esc(f.label)}</span>${esc(f.value)}</li>`).join('')}</ul>` : ''}
  <div class="card block" style="font-size:16px"><b>${esc(I.title || '')} ${esc(I.name)}</b><br><a href="mailto:${esc(I.email)}">${esc(I.email)}</a><br>${esc(I.office || '')}<br><span class="muted">${esc(I.officeHoursNote || (I.officeHours || []).join(', '))}</span></div></div></div>`;
});

if (S.outcomes) chapter('outcomes', 'What you will be able to do', 'The course outcomes', () =>
  `${head(K(), 'What you will be able to do', S.outcomes.intro || '')}
  <ol class="grid" style="padding-left:22px">${S.outcomes.items.map(o => `<li><p style="margin:0">${esc(o.text)}</p>${o.threads?.length ? `<div class="chips">${o.threads.filter(t => TH[t]).map(t => `<span class="chip" style="--c:${tc(t)}">${esc(TH[t].short || TH[t].name)}</span>`).join('')}</div>` : ''}</li>`).join('')}</ol>`);

chapter('help', 'Help and policies', 'What if, support and college policies', () => {
  const C = S.college || {}, F = S.faq;
  return `${head(K(), 'Help and policies')}
  ${F?.items?.length ? `<div class="block"><h2 class="h3">What if</h2>${F.intro ? `<p class="muted">${esc(F.intro)}</p>` : ''}${F.items.map(f => `<details><summary>${esc(f.if)}</summary><p style="margin:0">${linkify(f.then)}</p></details>`).join('')}</div>` : ''}
  ${C.support?.length ? `<div class="block"><h2 class="h3">${esc(C.freeServicesNote || 'Support')}</h2><div class="grid g2">${C.support.map(s => `<div class="card svc"><b>${s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}${NEWTAB}</a>` : esc(s.name)}</b>${esc(s.for || '')}${s.location ? `<div class="muted">${esc(s.location)}</div>` : ''}</div>`).join('')}</div></div>` : ''}
  ${C.hotlines?.length ? `<div class="block"><h2 class="h3">Any time, day or night</h2><ul>${C.hotlines.map(h => `<li><b>${esc(h.name)}</b>: ${esc(h.contact)}${h.for ? ` <span class="muted">(${esc(h.for)})</span>` : ''}</li>`).join('')}</ul></div>` : ''}
  ${C.policies?.length ? `<div class="block"><h2 class="h3">College and department policies</h2>${C.policies.map(p => `<details><summary>${esc(p.title)}</summary>${(Array.isArray(p.text) ? p.text : [p.text]).map(t => `<p>${linkify(t)}</p>`).join('')}</details>`).join('')}</div>` : ''}
  ${C.department ? `<p class="muted" style="font-size:15px">${esc(C.department.name)} Department, ${esc(C.department.chair || '')}${C.department.emails ? ', ' + C.department.emails.map(esc).join(', ') : ''}</p>` : ''}`;
});

// ---------- shell ----------
document.title = `${S.course.code} ${S.course.semester} Syllabus`;
document.documentElement.style.setProperty('--accent', COLORS[S.course.accent] || COLORS.ocean);
$('#brand').innerHTML = `${esc(S.course.code)} <small>${esc(S.course.title)} · ${esc(S.course.semester)}</small>`;
const drawer = $('#drawer'), scrim = $('#scrim'), btn = $('#menuBtn');
// The menu is a modal dialog: focus moves in, Tab stays inside, Escape or Close returns focus to Menu.
const focusables = () => [...drawer.querySelectorAll('a[href], button')].filter(x => x.offsetParent !== null);
const openMenu = (on, restore = true) => {
  if (on === !drawer.hidden) return;
  drawer.hidden = scrim.hidden = !on; btn.setAttribute('aria-expanded', on);
  for (const el of [$('#app'), $('#pager'), $('.bar'), $('.skip')]) el && (el.inert = on);
  if (on) (drawer.querySelector('[aria-current]') || focusables()[0])?.focus({ preventScroll: true });
  else if (restore) btn.focus({ preventScroll: true });
};
btn.onclick = () => openMenu(drawer.hidden);
// Skip link moves focus without touching the hash (the hash is the chapter router).
$('.skip').onclick = e => { e.preventDefault(); ($('#app h1') || $('#app')).focus(); };
$('#closeBtn').onclick = scrim.onclick = () => openMenu(false);
drawer.addEventListener('keydown', e => {
  if (e.key !== 'Tab') return;
  const f = focusables(), first = f[0], last = f[f.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
});
addEventListener('keydown', e => {
  if (e.key === 'Escape' && !drawer.hidden) { openMenu(false); return; }
  // Arrow keys turn pages only when nothing interactive has focus, so they never fight a screen reader or a control.
  if (!drawer.hidden || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
  if (e.target.closest?.('a, button, input, select, textarea, summary, [contenteditable]')) return;
  const i = CH.indexOf(cur());
  if (e.key === 'ArrowRight' && CH[i + 1]) location.hash = CH[i + 1].id;
  if (e.key === 'ArrowLeft' && CH[i - 1]) location.hash = CH[i - 1].id;
});

const cur = () => CH.find(c => c.id === location.hash.slice(1).split('/')[0]) || CH[0];
const BASE_TITLE = document.title;
function show(top = true, focus = top) {
  const c = cur(), i = CH.indexOf(c);
  $('#app').innerHTML = `<article class="chap">${c.render()}</article>`;
  c.after?.();
  document.title = i ? `${c.title}, ${BASE_TITLE}` : BASE_TITLE;
  const sub = location.hash.slice(1);
  $('#toc').innerHTML = CH.map((x, j) => `<li><a href="#${x.id}"${x === c ? ' class="on" aria-current="page"' : ''}><span class="n" aria-hidden="true">${j === 0 ? '·' : j}</span><span><span class="t">${esc(x.title)}</span><span class="s">${esc(x.sub)}</span></span></a>
    ${x.subs ? `<div class="sub" role="group" aria-label="${esc(x.title)}, jump to">${x.subs().map(([h, l]) => `<a href="#${h}"${h === sub ? ' aria-current="true"' : ''}>${esc(l)}</a>`).join('')}</div>` : ''}</li>`).join('');
  $('#toc').querySelectorAll('a').forEach(a => a.addEventListener('click', () => {
    const same = a.getAttribute('href') === location.hash || (a.getAttribute('href') === '#start' && !location.hash);
    openMenu(false, false);
    if (same) setTimeout(() => $('#app h1')?.focus({ preventScroll: true }));
  }));
  const prev = CH[i - 1], next = CH[i + 1];
  $('#pager').innerHTML = `<nav class="pager-in" aria-label="Chapter pages">${prev ? `<a href="#${prev.id}"><small>Back<span class="sr">:</span></small> <b>${esc(prev.title)}</b></a>` : '<span class="gap"></span>'}${next ? `<a class="next" href="#${next.id}"><small>Next<span class="sr">:</span></small> <b>${esc(next.title)}</b></a>` : '<span class="gap"></span>'}</nav>`;
  $('#prog').style.width = ((i + 1) / CH.length * 100) + '%';
  if (top) scrollTo({ top: 0 });
  // A new chapter moves focus to its heading, so a screen reader reads the new title instead of staying silent.
  if (focus) $('#app h1')?.focus({ preventScroll: true });
}
if (window.HAS_FULL !== false) fetch('full.html', { method: 'HEAD' }).then(r => { if (r.ok) $('.drawer-in').insertAdjacentHTML('beforeend', `<p class="muted" style="font-size:14px;margin:18px 10px 0">Need every detail? <a href="full.html${location.search}">Week-by-week version</a></p>`); }).catch(() => {});
addEventListener('hashchange', () => show(true));
show(false);
