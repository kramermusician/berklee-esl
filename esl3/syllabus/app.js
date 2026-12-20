/* Interactive Syllabus. Renders one kramos-syllabus JSON (built into syllabi-data.js).
   URL flags: ?s=<syllabus id>  ?section=9A  ?today=2026-10-05 (preview any day). */
(() => {
'use strict';
const P = new URLSearchParams(location.search);
const S = (window.SYLLABI || {})[P.get('s') || window.SYLLABUS_DEFAULT];
const app = document.getElementById('app');
if (!S) { app.innerHTML = '<section><h2>No syllabus data</h2><p>Run build.py.</p></section>'; return; }

/* ---------- helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const NEWTAB = '<span class="sr"> (opens in a new tab)</span>';
const linkify = s => esc(s).replace(/(https?:\/\/[^\s,)]+[^\s,).])/g, `<a href="$1" target="_blank" rel="noopener">$1${NEWTAB}</a>`);
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const nice = d => d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
const COLORS = { sage: '#56734f', ocean: '#2f6f8f', earth: '#935f38', rose: '#b14754', gold: '#83671f', ink: '#2b2622', plum: '#7a5c8f', slate: '#56697a' };
const threads = S.threads || [];
const TH = Object.fromEntries(threads.map(t => [t.id, { ...t, hex: COLORS[t.color] || '#888' }]));
const tc = id => (TH[id] || {}).hex || '#736a62';
document.documentElement.style.setProperty('--accent', COLORS[S.course.accent] || COLORS.sage);
document.title = `${S.course.code} ${S.course.semester} · Interactive Syllabus`;
const weeks = S.schedule.weeks;
const asg = (S.assignments || {}).items || [];
const ASG = Object.fromEntries(asg.map(a => [a.id, a]));
if (S.midterm) ASG.midterm = { id: 'midterm', name: S.midterm.name || 'Midterm', thread: S.midterm.thread, due: [S.midterm.week] };
if (S.final) ASG.final = { id: 'final', name: S.final.name || 'Final', thread: S.final.thread };
const aLink = id => id === 'midterm' ? '#blues' : id === 'final' ? '#final' : '#a-' + id;
const hasSec = (S.sections || []).length > 0;
const pts = n => `${n} point${n === 1 ? '' : 's'}`;

const TODAY = P.get('today') ? parse(P.get('today')) : new Date();
const todayIso = iso(TODAY);
function weekOf(dIso) {
  if (dIso < weeks[0].start) return 0;
  for (const w of weeks) if (dIso >= w.start && dIso <= w.end) return w.n;
  const nxt = weeks.find(w => w.start > dIso);
  return nxt ? nxt.n : weeks.length + 1;
}
const CUR = weekOf(todayIso);

/* no-class and alt days from keyDates */
const noClass = new Set(), altDay = {};
for (const k of S.keyDates) {
  if (k.type === 'noclass') { let d = parse(k.date); const e = parse(k.endDate || k.date); while (d <= e) { noClass.add(iso(d)); d.setDate(d.getDate() + 1); } }
  if (k.type === 'alt') { const m = /follow a (\w+) schedule/i.exec(k.label); if (m) altDay[k.date] = m[1]; }
}
function nextMeeting(sec) {
  const d = new Date(TODAY); d.setHours(0, 0, 0, 0);
  for (let i = 0; i < 120; i++) {
    const di = iso(d);
    if (di > S.course.termEnd) return null;
    const dayName = altDay[di] || DAYS[d.getDay()];
    if (di >= S.course.termStart && !noClass.has(di) && sec.days.includes(dayName)) return new Date(d);
    d.setDate(d.getDate() + 1);
  }
  return null;
}
/* a section may meet at different times on different days: sec.times = { Monday: {start, end, location}, ... } */
const dayOf = d => altDay[iso(d)] || DAYS[d.getDay()];
const slot = (sec, d) => Object.assign({ start: sec.start, end: sec.end, location: sec.location }, (sec.times || {})[d ? dayOf(d) : sec.days[0]] || {});
const meetText = sec => sec.times
  ? `${sec.id} meets ` + sec.days.map(day => { const t = Object.assign({ start: sec.start, end: sec.end, location: sec.location }, sec.times[day] || {}); return `${day}s, ${t.start} to ${t.end}, ${t.location}`; }).join('; ')
  : `${sec.id} meets ${sec.days.join(' and ')}s, ${sec.start} to ${sec.end}, ${sec.location}`;

let SEC = hasSec ? (S.sections.find(s => s.id === (P.get('section') || localStorage.getItem('isyl-section'))) || S.sections[0]) : null;
let activeThread = null;

/* ---------- build page ---------- */
const sec = (id, kicker, title, body, lede = '') =>
  `<section id="${id}"><div class="kicker">${kicker}</div><h2>${title}</h2>${lede ? `<p class="lede">${lede}</p>` : ''}${body}</section>`;

const ALL = window.SYLLABI || {};
$('#brand').innerHTML = `${esc(S.course.code)}` + (Object.keys(ALL).length > 1
  ? ` <select id="sylpick" aria-label="Pick a course" style="font:14px var(--sans);border:1px solid var(--line);background:var(--paper);border-radius:8px;padding:2px 6px;margin-left:6px">${Object.values(ALL).map(x => `<option value="${esc(x.id)}" ${x.id === S.id ? 'selected' : ''}>${esc(x.course.semester)}${x.status === 'draft' ? ' (draft)' : ''}</option>`).join('')}</select>`
  : `<small>${esc(S.course.semester)}</small>`);
if ($('#sylpick')) $('#sylpick').onchange = e => { const u = new URL(location.href); u.searchParams.set('s', e.target.value); u.searchParams.delete('section'); location.href = u; };
const html = [];

/* DRAFT BANNER */
if (S.status === 'draft') html.push(`<div class="card" style="margin-top:22px;background:#fff3d6;border-color:#e7cf8f"><b>Draft.</b> ${S.draftNote ? esc(S.draftNote) : `This syllabus is a working draft for ${esc(S.course.semester)}${S.source?.convertedOn ? ', built ' + esc(S.source.convertedOn) : ''}.`} ${S.reviewFlags?.length ? `<a href="#decide">${S.reviewFlags.length} decisions are waiting</a> at the bottom of the page.` : ''}</div>`);

/* HERO + NOW */
html.push(`<div class="hero" id="now">
  <div class="code">${esc(S.course.code)} · ${esc(S.course.semester.toUpperCase())}</div>
  <h1>${esc(S.course.title)}</h1>
  ${hasSec ? `<div class="sections" id="secpick"><span class="muted">Your section:</span>${S.sections.map(s => `<button data-s="${s.id}">${s.id}</button>`).join('')}</div>` : ''}
  <div class="meet" id="meet"></div>
  <div class="now">
    <div class="card" id="thisweek"></div>
    <div class="card" id="nextclass"></div>
  </div>
</div>`);

/* WELCOME */
html.push(sec('welcome', 'Start here', esc(S.welcome.heading),
  `<div class="grid g2">${S.welcome.paragraphs.map(p => `<p class="card" style="margin:0">${esc(p)}</p>`).join('')}</div>
   <div class="card" style="margin-top:18px"><div class="kicker">The one idea</div><p style="font:500 22px/1.45 var(--display);margin:0">${esc(S.howItWorks.bigIdea)}</p></div>
   ${S.howItWorks.rhythm ? `<div class="grid g3 rhythm" style="margin-top:18px">${S.howItWorks.rhythm.map((r, i) => `<div class="card"><div class="kicker">${i + 1}</div><h3>${esc(r.label)}</h3><p style="margin:0">${esc(r.what)}</p></div>`).join('')}</div>` : ''}
   ${S.beforeClass1 ? `<details><summary>Before class 1: ${esc(S.beforeClass1.intro)}</summary><ol>${S.beforeClass1.items.map(i => `<li>${esc(i)}</li>`).join('')}</ol></details>` : ''}`));

/* THREADS */
const projCards = threads.some(t => t.what);
html.push(sec('threads', 'The long threads', esc(S.threadsHeading || `${['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven'][threads.length] || threads.length} threads run through the semester`),
  (projCards
    ? `<div class="grid g3 projs">${threads.map(t => `<button class="thread proj" data-t="${t.id}" style="--c:${tc(t.id)}"><span class="kicker" style="color:inherit;opacity:.8">Weeks ${t.weeks[0]} to ${t.weeks[1]}</span><b>${esc(t.name)}</b>${t.promise ? `<span class="promise">${esc(t.promise)}</span>` : ''}<span class="what">${esc(t.what)}</span></button>`).join('')}</div>
       <div class="threads"><button class="chip" id="clearthread">Show everything</button></div>`
    : `<div class="threads">${threads.map(t => `<button class="thread" data-t="${t.id}" style="--c:${tc(t.id)}"><i></i>${esc(t.name)}</button>`).join('')}
   <button class="chip" id="clearthread">Show everything</button></div>`) + `
   <p class="threadnote" id="threadnote">${projCards ? 'Tap a project. The semester map, the work and the outcomes light up where it runs.' : 'Tap a thread. The semester map, the week list and the outcomes light up where it runs.'}</p>`));

/* MAP */
html.push(sec('map', `${weeks.length} weeks on one page`, 'The semester map',
  `<div class="card" style="padding:14px"><div id="mapsvg"></div></div>
   <div class="card weekdetail" id="weekdetail"></div>
   <p class="muted" style="font-size:15px">${esc(S.schedule.disclaimer)}</p>
   <div class="card"><h3>Key dates</h3><div class="grid g2" id="keydates"></div></div>`,
  'Bars run from the week a piece of work is assigned to the week it is due. Click any week to open it.'));

/* CLASS SHAPE */
const shapeByWeek = !!S.classShape?.beats.some(b => b.weeks);
if (S.classShape) html.push(sec('class', esc(S.classShape.heading), 'Every class has the same shape',
  `<div class="shape" id="shape"></div>
   ${shapeByWeek ? `<div class="slider"><label>Week <b id="shapew"></b></label><input aria-label="Week" type="range" id="shapeweek" min="1" max="${weeks.length}"><span></span></div>` : ''}
   <div class="grid g4">${S.classShape.beats.map(b => `<div class="card"><div class="kicker">${b.n} · ${esc(b.label)}</div><h3>${esc(b.beat)}</h3><p style="margin:0">${esc(b.what)}</p></div>`).join('')}</div>`,
  esc(S.classShape.intro)));

/* GRADE */
const G = S.grading, RQ = S.requiredToPass;
html.push(sec('grade', esc(G.heading), 'Where your grade comes from',
  `${G.totalPoints ? `<div class="kicker">${G.totalPoints} points in all · ${G.totalPoints / 100} points is one percent</div>` : ''}
   <div class="donutwrap"><svg class="donut" id="donut" viewBox="0 0 300 300" width="300" height="300"></svg>
     <ul class="legend" id="legend"></ul></div>
   <p class="lede" style="margin-top:20px">${esc(G.rationale)}</p>
   <div class="grid g2" style="margin-top:24px">
     <div class="card"><h3>Try a what-if</h3><p class="muted" style="margin-top:0">Drag each part. Nothing is saved; this is a calculator.</p>
       <div id="whatif"></div>
       ${RQ ? `<label class="rqcheck"><input type="checkbox" id="rqall" checked> All ${RQ.items.length} required items turned in</label>` : ''}
       <div style="display:flex;gap:20px;align-items:center;margin-top:16px"><div class="letter" id="wl">A</div><div><div style="font:600 26px var(--display)" id="wpct"></div><div class="muted" id="wrange"></div></div></div>
       <div class="scale" id="scale"></div>
       <p id="wdesc" style="font-size:16px"></p>
       <p class="muted" style="font-size:14px">${G.otherMarks.map(m => `${esc(m.mark)}: ${esc(m.meaning)}`).join(' · ')}</p></div>
     <div class="card"><h3>Attendance: ${S.attendance.weight}%, pass or fail</h3><p style="margin-top:0">${esc(S.attendance.intro)}</p>
       <div style="display:flex;gap:28px;flex-wrap:wrap">
         <div><div class="kicker">Absences</div><div class="stepper" data-k="abs"><button>-</button><output>0</output><button>+</button></div></div>
         <div><div class="kicker">Tardies</div><div class="stepper" data-k="tar"><button>-</button><output>0</output><button>+</button></div></div>
       </div>
       <div class="dots" id="absdots"></div>
       <div class="verdict" id="absverdict"></div>
       <p style="font-size:15px">${esc(S.attendance.allEqual)}</p>
       <details><summary>On time, late, and absent</summary><ul>${S.attendance.punctuality.rules.map(r => `<li>${esc(r)}</li>`).join('')}</ul></details>
     </div>
   </div>
   ${RQ ? `<div class="card required" style="margin-top:18px"><h3>${esc(RQ.heading)}</h3><p style="margin-top:0">${esc(RQ.intro)}</p>
     <div class="grid g4">${RQ.items.map(r => `<a class="fact rq" href="${aLink(r.ref)}"><small>Week ${r.week}</small>${esc(r.name)}<div class="muted" style="font-size:14px">${esc(r.why)}</div></a>`).join('')}</div></div>` : ''}
   <div class="grid g2" style="margin-top:18px">
     ${S.participation ? `<div class="card"><h3>Participation: ${S.participation.weight}%</h3>
       <div class="slider"><label>Days present</label><input aria-label="Days present" type="range" id="pdays" min="1" max="15" value="12"><output id="pdaysv"></output></div>
       <div class="slider"><label>Points earned</label><input aria-label="Points earned" type="range" id="ppts" min="0" max="24" value="20"><output id="pptsv"></output></div>
       <div style="font:600 34px var(--display)" id="ppct"></div>
       <p class="muted" style="margin:0 0 8px">${esc(S.participation.formula)}. Up to ${S.participation.pointsPerDay} points a day you are here.</p>
       <details><summary>How the points work</summary><ul>${S.participation.rules.map(r => `<li>${esc(r)}</li>`).join('')}</ul></details></div>` : ''}
     <div class="card"><h3>How to always know where you stand</h3><p>${esc(G.whereYouStand.intro)}</p><ul>${G.whereYouStand.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul></div>
     ${S.lateWork ? `<div class="card"><h3>Late work</h3><p style="margin:0">${esc(S.lateWork)}</p></div>` : ''}
   </div>`));

/* WORK */
const A = S.assignments;
const partRows = a => a.parts ? `<table class="parts-t">${a.parts.map(p => `<tr class="${p.week < CUR ? 'done' : ''}"><td class="wk">Week ${p.week}</td><td>${esc(p.name)}${p.required ? ' <span class="pill rqpill">required to pass</span>' : ''}${p.note ? `<div class="muted" style="font-size:14px">${esc(p.note)}</div>` : ''}<div class="muted" style="font-size:13px">${esc(p.grading)}</div></td><td class="pt">${p.points || (p.required ? 'gate' : 0)}</td></tr>`).join('')}</table>` : '';
html.push(sec('work', `Assignments · ${A.weight}%${A.weightNote ? ' · ' + esc(A.weightNote) : ''}`, 'The work, piece by piece',
  `<div class="grid g2" id="worklist">${asg.map(a => `<div class="card asg" id="a-${a.id}" data-thread="${a.thread}" style="border-left:6px solid ${tc(a.thread)}">
     <div class="kicker">${a.out ? `Out week ${a.out} · ` : ''}Due ${esc(a.dueLabel)}${a.key ? ' · the key assignment' : ''}${a.points ? ` · ${pts(a.points)}` : ''}</div>
     <h3>${esc(a.name)}</h3><p style="margin:0 0 8px" class="muted">${esc(a.short)}</p>
     ${partRows(a)}
     <details><summary>Read the full assignment</summary>${[].concat(a.description).map(d => `<p>${esc(d)}</p>`).join('')}${a.link ? `<a href="${esc(a.link.url)}" target="_blank" rel="noopener">${esc(a.link.label)}</a>` : ''}</details></div>`).join('')}</div>`,
  esc(A.intro)));

/* BLUES */
const M = S.midterm;
if (M) html.push(sec('blues', `Midterm · ${M.weight}% · week ${M.week}`, esc(M.name),
  `<div class="grid g2"><div>${M.paragraphs.map(p => `<p>${esc(p)}</p>`).join('')}</div>
    <div class="card"><h3>Roll it like the midterm</h3><p class="muted" style="margin-top:0">The ${M.rolled.join(', ')} are rolled in front of the room. Practice the roll here, then play along.</p>
      <div class="dice" id="dice"></div>
      <div style="display:flex;gap:10px;margin-top:14px"><button class="btn" id="roll">Roll</button><button class="btn ghost" id="playblues">Play the twelve bars</button></div>
      <div class="bars" id="bars"></div>
      <p class="muted" style="font-size:14px;margin:0">Dashed bars are the turnaround. Lyrics follow the ${esc(M.form.lyricShape)} shape: line A, line A again, then line B answers.</p>
    </div></div>
   <div class="grid g3" style="margin-top:18px">${M.rubric.map((r, i) => `<div class="card rub" style="--c:${['#56734f', '#2f6f8f', '#b14754'][i % 3]}"><h3>${esc(r.criterion)}</h3><p style="margin:0">${esc(r.listeningFor)}</p></div>`).join('')}</div>
   <p class="lede" style="margin-top:18px">${esc(M.note)}</p>`));

/* FINAL */
const F = S.final;
const partColors = ['#2f6f8f', '#935f38', '#56734f', '#b14754'];
if (F) html.push(sec('final', `Final project · ${F.weight}%`, esc(F.name),
  `<div class="grid g2" style="margin-bottom:18px"><div>${F.paragraphs.map(p => `<p>${esc(p)}</p>`).join('')}</div>
    <div class="card"><h3>Make it a loop</h3><p style="margin-top:0">${esc(F.loopTip.text)}</p>
     <div class="slider"><label>Loop length</label><input aria-label="Loop length" type="range" id="loopsec" min="${F.loopTip.loopSeconds[0]}" max="${F.loopTip.loopSeconds[1]}" value="20"><output id="loopv"></output></div>
     <div class="loopviz"><div class="kicker">A loop, on the wall for a ${Math.round(F.loopTip.songSeconds / 60)}-minute song</div><div class="track" id="trkloop"></div>
     <div class="kicker">One long linear animation</div><div class="track" id="trklin"></div>
     <button class="btn ghost" id="loopplay">Play both</button> <span class="muted" id="loopnote"></span></div></div></div>
   <div class="parts">${F.parts.map((p, i) => `<div class="part" style="background:${partColors[i % 4]}"><b>${p.points}</b><h3>${esc(p.name)}</h3><div style="font-size:15px">${esc(p.what)}</div></div>`).join('')}</div>
   <div class="card" style="margin-top:18px"><h3>On the way to ${parse(weeks[weeks.length - 1].start).toLocaleDateString('en-US', { month: 'long' })}</h3><div class="miles">${F.timeline.map(t => `<div class="mile ${t.week < CUR ? 'done' : ''}"><b>Week ${t.week}</b>${esc(t.label)}</div>`).join('')}</div>
   <p class="muted" style="font-size:15px">You get the full rubric in week ${F.rubricOut}.</p></div>`));

/* SPOTLIGHTS */
function widgetHtml(sp) {
  const w = sp.widget; if (!w) return '';
  const c = tc(sp.thread), id = 'wg-' + sp.id;
  let body = '';
  if (w.type === 'sort') body = `<div class="sortgrid" id="${id}">${w.cards.map((k, i) => `<div class="sortcard" data-i="${i}"><p>${esc(k.text)}</p><div class="sortbtns"><button data-a="1">Red flag</button><button data-a="0">Fine</button></div><div class="sortres"></div></div>`).join('')}</div><div class="muted" id="${id}-score" style="margin-top:10px"></div>`;
  if (w.type === 'gates') body = `<div class="check" id="${id}">${w.checks.map((k, i) => `<label><input type="checkbox" data-i="${i}">${esc(k.text)}${k.gate ? ` <span class="pill">gate: ${esc(k.gate)}</span>` : ''}</label>`).join('')}</div><div class="verdict" id="${id}-v"></div><p class="muted" style="font-size:15px;margin-bottom:0">${esc(w.failNote || '')}</p>`;
  if (w.type === 'compound') body = `<div class="grid g2"><div>
      <div class="slider"><label>Saved each month</label><input aria-label="Saved each month" type="range" data-k="m" min="${w.monthly[0]}" max="${w.monthly[1]}" step="25" value="${w.monthly[2]}"><output></output></div>
      <div class="slider"><label>Years</label><input aria-label="Years" type="range" data-k="y" min="${w.years[0]}" max="${w.years[1]}" value="${w.years[2]}"><output></output></div>
      <div class="slider"><label>Growth a year</label><input aria-label="Growth a year" type="range" data-k="r" min="${w.rate[0]}" max="${w.rate[1]}" step="0.5" value="${w.rate[2]}"><output></output></div>
      <div class="bigsum" id="${id}-sum"></div></div><div><svg id="${id}-svg" viewBox="0 0 420 220" width="100%"></svg></div></div>
      <p class="muted" style="font-size:14px;margin-bottom:0">${esc(w.note)}</p>`;
  if (w.type === 'backwards') body = `<ol class="bsteps">${w.steps.map(x => `<li>${esc(x)}</li>`).join('')}</ol>
      <div class="bw" id="${id}"><label class="kicker" for="${id}-end">The end state</label><textarea id="${id}-end" rows="2" placeholder="What do you want to actually happen?"></textarea>
      <div class="kicker" style="margin-top:12px">Goals, and what has to be true for each one</div><div id="${id}-goals"></div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:10px"><button class="btn ghost" data-a="add">Add a goal</button><button class="btn ghost" data-a="ex">Show Kramer's picnic</button><button class="btn ghost" data-a="career">${esc(w.career.split(':')[0])}</button><button class="btn ghost" data-a="clear">Clear</button></div>
      <p class="muted" style="font-size:14px" id="${id}-note">Saved in this browser only.</p></div>`;
  return `<div class="card widget" style="margin-top:18px;border-top:5px solid ${c}"><h3>${esc(w.heading)}</h3>${w.intro ? `<p class="muted" style="margin-top:0">${esc(w.intro)}</p>` : ''}${body}</div>`;
}
for (const sp of S.spotlights || []) {
  html.push(sec('sp-' + sp.id, esc(sp.kicker), esc(sp.title),
    (sp.steps ? `<div class="miles" style="flex-wrap:wrap">${sp.steps.map(st => `<div class="mile ${st.week && st.week < CUR ? 'done' : ''}" style="min-width:140px"><b>${st.when ? esc(st.when) : 'Week ' + st.week}</b><div style="font-weight:600;color:${tc(sp.thread)}">${esc(st.label)}</div><div class="muted" style="font-size:14px;padding:0 8px">${esc(st.what)}</div></div>`).join('')}</div>` : '') + widgetHtml(sp),
    esc(sp.intro)));
}

/* ASK */
html.push(sec('ask', 'Quick answers', 'What happens if...',
  `<div class="faqtools"><input id="faqq" aria-label="Search the what-if questions" placeholder="${esc(S.faq.placeholder || "Type what's on your mind: piano, late, phone, AI, book...")}"></div>
   <div class="faqtools" id="faqtags"></div><div class="faq" id="faq"></div>`, esc(S.faq.intro)));

/* WORDS */
html.push(sec('words', 'The course in words', 'Word cloud',
  `<div class="cloudtools"><button class="chip on" data-m="pinned">Course words</button><button class="chip" data-m="freq">Every word in the syllabus</button><button class="chip" id="reshuffle">Reshuffle</button></div>
   <div class="cloudbox"><canvas id="cloud"></canvas></div>
   <p class="muted" style="font-size:15px">Colors follow the threads. Click a word to search the syllabus for it.</p>`));

/* OUTCOMES */
html.push(sec('outcomes', 'Learning outcomes', 'What you will be able to do',
  `<div class="card" style="overflow-x:auto"><table class="omx"><thead><tr><th></th><th style="text-align:left">${esc(S.outcomes.intro)}</th>${threads.map(t => `<th style="color:${tc(t.id)}">${esc(t.short || t.name.replace(/^The /, ''))}</th>`).join('')}<th>Shows up in</th></tr></thead>
   <tbody>${S.outcomes.items.map((o, i, all) => `${o.group && o.group !== all[i - 1]?.group ? `<tr class="ogroup"><td></td><td colspan="${threads.length + 2}">${esc(o.group)}</td></tr>` : ''}<tr data-threads="${o.threads.join(' ')}"><td class="n">${o.n}</td><td>${esc(o.text)}</td>${threads.map(t => `<td class="dot" style="--c:${tc(t.id)}">${o.threads.includes(t.id) ? '<i></i>' : ''}</td>`).join('')}
   <td>${(o.evidence || []).map(e => ASG[e] ? `<a class="pill" href="${aLink(e)}">${esc(ASG[e].name)}</a>` : `<span class="pill">${esc(e)}</span>`).join(' ')}</td></tr>`).join('')}</tbody></table></div>`));

/* ENGAGED */
const E = S.engagement;
html.push(sec('engaged', esc(E.heading), 'Check yourself on any class day',
  `<div class="grid g2"><div class="card check"><p style="margin-top:0">${esc(E.activeIntro)}</p><div id="checks">${E.active.map((a, i) => `<label><input type="checkbox" data-i="${i}">${esc(a)}</label>`).join('')}</div>
     <div class="meter"><div id="meterbar"></div></div><div id="meternote" class="muted"></div><p style="margin-bottom:0">${esc(E.activeClose)}</p></div>
   <div><div class="card"><p style="font:italic 20px/1.5 var(--display);margin:0">${esc(E.scene)}</p></div>
     <div class="card" style="margin-top:18px"><h3>${esc(E.passiveIntro.replace(/:$/, ''))}</h3><ul>${E.passive.map(p => `<li>${esc(p)}</li>`).join('')}</ul></div>
     ${S.devices ? `<div class="card" style="margin-top:18px;border-left:6px solid var(--rose)"><h3>Phones and laptops</h3><p style="margin-top:0"><b>${esc(S.devices.rule)}</b></p><p class="muted" style="margin-bottom:0">${esc(S.devices.why)}</p></div>` : ''}
     <div class="card" style="margin-top:18px"><h3>AI: ${esc(S.aiPolicy.short)}</h3><p>${esc(S.aiPolicy.course)}</p>
       <div class="grid g3">${S.aiPolicy.disclose.map((d, i) => `<div class="fact"><small>Say ${i + 1}</small>${esc(d)}</div>`).join('')}</div>
       <details><summary>The college-wide AI policy</summary><p>${esc(S.aiPolicy.college)}</p></details></div>
   </div></div>
   <div class="card" style="margin-top:18px"><h3>Bring to class</h3><div class="grid g3">${S.materials.bring.map(b => `<div class="fact"><small>${esc(b.when)}</small>${esc(b.item)}${b.note ? `<div class="muted" style="font-size:14px">${esc(b.note)}</div>` : ''}</div>`).join('')}</div>
     <p>${esc(S.materials.cost)}</p><p>${linkify(S.materials.site)}</p></div>`));

/* PROF */
const I = S.people.instructor, AB = S.aboutInstructor;
html.push(sec('prof', esc(AB.heading), `Meet ${esc(I.name.split(' ')[0])}`,
  `<div class="prof">${I.photoUrl ? `<img src="${esc(I.photoUrl)}" alt="Photo of ${esc(I.title ? I.title + ' ' : '')}${esc(I.name)}">` : '<div></div>'}
   <div><p class="lede" style="margin-top:0">${esc(AB.paragraphs[0])}</p>
    <div class="facts">${AB.quickFacts.map(f => `<div class="fact"><small>${esc(f.label)}</small>${esc(f.value)}</div>`).join('')}</div>
    <div style="display:flex;gap:6px;flex-wrap:wrap">${(AB.instruments || []).map(x => `<span class="pill">${esc(x)}</span>`).join('')}</div>
    <details><summary>Read the whole introduction</summary>${AB.paragraphs.slice(1).map(p => `<p>${esc(p)}</p>`).join('')}</details>
    <div class="grid g2" style="margin-top:12px">
      <div class="card"><div class="kicker">Email</div><a href="mailto:${esc(I.email)}">${esc(I.email)}</a><p class="muted" style="font-size:15px;margin-bottom:0">${esc(S.communication)}</p></div>
      <div class="card"><div class="kicker">Office hours</div>${I.officeHours.map(o => `<div style="font:600 20px var(--display)">${esc(o.day)}s, ${esc(o.start)} to ${esc(o.end)}</div><div class="muted">${esc(o.location)}</div>`).join('')}<div class="muted" style="font-size:15px">Office: ${esc(I.office)}</div>${I.officeHoursNote ? `<div class="muted" style="font-size:14px;font-style:italic">${esc(I.officeHoursNote)}</div>` : ''}
      <div class="muted" style="font-size:15px">Course chair: ${esc(S.people.chair.name)}, <a href="mailto:${esc(S.people.chair.email)}">${esc(S.people.chair.email)}</a></div></div>
    </div></div></div>`));

/* HELP */
const C = S.college;
const svcTags = [...new Set(C.support.flatMap(s => s.tags || []))];
html.push(sec('help', 'Support and policies', 'Help is part of your tuition',
  `<div class="faqtools" id="svctags"><button class="chip on" data-t="">All</button>${svcTags.map(t => `<button class="chip" data-t="${t}">${esc(t)}</button>`).join('')}</div>
   <div class="grid g3" id="svcs">${C.support.map(s => `<div class="card svc" data-tags="${(s.tags || []).join(' ')}"><h3 class="h4">${s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}${NEWTAB}</a>` : esc(s.name)}</h3><div>${esc(s.for)}</div><div class="meta">${[s.location, s.phone && (s.phone + (s.phoneNote ? ' (' + s.phoneNote + ')' : ''))].filter(Boolean).map(esc).join(' · ')}</div></div>`).join('')}</div>
   <div class="grid g2" style="margin-top:18px">
     <div class="card hot"><h3>Mental health hotlines and apps</h3><ul>${C.hotlines.map(h => `<li><b>${esc(h.name)}</b>: ${esc(h.contact)}. ${esc(h.for)}</li>`).join('')}</ul></div>
     <div class="card"><h3>Policies</h3>
       <details><summary>Academic honesty</summary><p>${esc(S.academicHonesty.college)}</p><ul>${S.academicHonesty.links.map(l => `<li>${linkify(l)}</li>`).join('')}</ul>${S.academicHonesty.course.map(p => `<p>${esc(p)}</p>`).join('')}</details>
       ${C.policies.map(p => `<details><summary>${esc(p.title)}</summary><p>${linkify(p.text)}</p></details>`).join('')}
       <details><summary>Department contact</summary><p>${esc(C.department.name)}: ${esc(C.department.chair)}<br>${C.department.phones.map(esc).join(' / ')}<br>${C.department.emails.map(e => `<a href="mailto:${esc(e)}">${esc(e)}</a>`).join(', ')}<br>${C.department.rooms.map(esc).join('; ')}</p></details>
     </div></div>`, esc(C.freeServicesNote)));

if (S.status === 'draft' && S.reviewFlags?.length) html.push(sec('decide', 'For Kramer, not students', 'Decisions waiting',
  `<div class="grid g2">${S.reviewFlags.map((f, i) => `<div class="card"><div class="kicker">${i + 1} · ${esc(f.where)}</div><p style="margin:0">${esc(f.issue)}</p></div>`).join('')}</div>`,
  'This panel only shows while the syllabus is marked draft.'));

app.innerHTML = html.join('');
const NAVL = { now: 'Now', threads: projCards ? 'Projects' : 'Threads', map: 'Semester map', class: 'A class', grade: 'Your grade', work: 'Work', blues: 'Blues', final: 'Final', 'sp-blender': 'Blender', 'sp-tool': 'AI tool', ...Object.fromEntries((S.spotlights || []).filter(sp => sp.nav).map(sp => ['sp-' + sp.id, sp.nav])), ask: 'What if', words: 'Words', outcomes: 'Outcomes', prof: 'Kramer', help: 'Help', decide: 'Decisions' };
$('#nav').innerHTML = Object.entries(NAVL).filter(([id]) => document.getElementById(id)).map(([id, l]) => `<a href="#${id}">${l}</a>`).join('');
$('#foot').textContent = `${I.title} ${I.name} - ${S.course.institution} - ${S.course.department} Dept. · ${S.course.code} ${S.course.semester}`;

/* ---------- tooltip ---------- */
const tip = $('#tip');
const showTip = (e, h) => { tip.innerHTML = h; tip.classList.add('show'); tip.style.left = Math.min(e.clientX + 14, innerWidth - 340) + 'px'; tip.style.top = (e.clientY + 16) + 'px'; };
const hideTip = () => tip.classList.remove('show');

/* ---------- section picker + now ---------- */
function renderNow() {
  if (SEC) {
    $$('#secpick button').forEach(b => b.classList.toggle('on', b.dataset.s === SEC.id));
    $('#meet').textContent = meetText(SEC);
  } else $('#meet').textContent = S.meetingNote || '';
  const wk = weeks.find(w => w.n === CUR);
  const bar = weeks.map(w => `<span data-w="${w.n}" class="${w.n < CUR ? 'past' : w.n === CUR ? 'cur' : ''}" title="Week ${w.n}: ${esc(w.theme)}"></span>`).join('');
  if (wk) {
    $('#thisweek').innerHTML = `<div class="kicker">${todayIso >= wk.start && todayIso <= wk.end ? 'This week' : 'Coming up'} · week ${wk.n} of ${weeks.length} · ${esc(wk.dates)}</div>
      <div class="next-big">${esc(wk.theme)}</div>${wk.notes ? `<div class="muted">${esc(wk.notes)}</div>` : ''}
      <div class="weekbar">${bar}</div>${itemList(wk)}`;
  } else {
    $('#thisweek').innerHTML = `<div class="kicker">${CUR === 0 ? 'Before the semester' : 'The semester is done'}</div><div class="next-big">${CUR === 0 ? 'Classes start ' + nice(parse(S.course.termStart)) : 'Thanks for a great semester'}</div><div class="weekbar">${bar}</div>${CUR === 0 ? `<div class="kicker" style="margin-top:14px">Week 1 · ${esc(weeks[0].theme)}</div>${itemList(weeks[0])}` : ''}`;
  }
  const nm = SEC ? nextMeeting(SEC) : null;
  let nextHtml;
  if (!SEC) {
    // no per-section meeting data: show what is due this week and next, by week
    const isDue = i => i.type === 'due' || i.type === 'exam' || i.type === 'share';
    const ws = weeks.filter(w => w.n > Math.max(CUR, 0) && w.items.some(isDue)).slice(0, 2); // this week's items are already in the left card
    nextHtml = !ws.length ? `<div class="kicker">Due soon</div><div class="next-big">Nothing left to turn in</div><p class="muted">The term ${todayIso > S.course.termEnd ? 'ended' : 'ends'} ${nice(parse(S.course.termEnd))}.</p>`
      : `<div class="kicker">${CUR >= 1 ? 'Coming up after this week' : 'Due first'}</div>${ws.map(w => `<div class="duewk"><div class="next-big" style="font-size:24px">Week ${w.n}</div><div class="muted" style="font-size:15px">${esc(w.dates)}, at your class meeting</div>
        <ul class="itemlist">${w.items.filter(isDue).map(i => `<li data-thread="${(ASG[i.ref] || {}).thread || ''}"><span class="tag ${i.type}">${esc(i.type)}</span><span>${esc(i.text)}${i.ref && ASG[i.ref] ? ` <a href="${aLink(i.ref)}" style="font-size:14px">details</a>` : ''}</span></li>`).join('')}</ul></div>`).join('')}
        <div class="kicker" style="margin-top:12px">Always bring</div><div>${S.materials.bring.filter(b => b.when === 'every class').map(b => esc(b.item)).join(', ')}</div>`;
  } else if (nm) {
    const w = weeks.find(x => x.n === weekOf(iso(nm)));
    const isToday = iso(nm) === todayIso;
    const due = w ? w.items.filter(i => i.type === 'due' || i.type === 'exam') : [];
    const t = slot(SEC, nm);
    nextHtml = `<div class="kicker">${SEC.id} · next class</div><div class="next-big">${isToday ? 'Today' : nice(nm)}, ${esc(t.start)}</div>
      <div class="muted">${esc(t.location)}</div>
      ${due.length ? `<div class="kicker" style="margin-top:16px">Bring or turn in</div><ul class="itemlist">${due.map(i => `<li><span class="tag ${i.type}">${i.type}</span>${esc(i.text)}</li>`).join('')}</ul>` : ''}
      <div class="kicker" style="margin-top:16px">Always bring</div><div>${S.materials.bring.filter(b => b.when === 'every class').map(b => esc(b.item)).join(', ')}</div>`;
  } else nextHtml = `<div class="kicker">${SEC.id}</div><div class="next-big">No more class meetings</div><p class="muted">The term ended ${nice(parse(S.course.termEnd))}.</p>`;
  $('#nextclass').innerHTML = nextHtml;
  $$('#thisweek .weekbar span').forEach(s => s.onclick = () => { openWeek(+s.dataset.w); location.hash = ''; $('#map').scrollIntoView(); });
}
function itemList(w) {
  return `<ul class="itemlist">${w.items.map(i => `<li data-thread="${(ASG[i.ref] || {}).thread || ''}"><span class="tag ${i.type}">${esc(i.type)}</span><span>${esc(i.text)}${i.ref && ASG[i.ref] ? ` <a href="${aLink(i.ref)}" style="font-size:14px">details</a>` : ''}</span></li>`).join('')}</ul>`;
}
if (hasSec) $('#secpick').onclick = e => { const b = e.target.closest('button'); if (!b) return; SEC = S.sections.find(s => s.id === b.dataset.s); localStorage.setItem('isyl-section', SEC.id); renderNow(); };
renderNow();

/* ---------- threads ---------- */
function setThread(id) {
  activeThread = activeThread === id ? null : id;
  $$('.thread').forEach(b => b.classList.toggle('on', b.dataset.t === activeThread));
  $('#threadnote').innerHTML = activeThread ? `<b style="color:${tc(activeThread)}">${esc(TH[activeThread].name)}</b>, weeks ${TH[activeThread].weeks.join(' to ')}. ${esc(TH[activeThread].summary)}` : (projCards ? 'Tap a project. The semester map, the work and the outcomes light up where it runs.' : 'Tap a thread. The semester map, the week list and the outcomes light up where it runs.');
  $$('#mapsvg [data-thread]').forEach(el => el.classList.toggle('dim', !!activeThread && el.dataset.thread !== activeThread));
  $$('#mapsvg .wk').forEach(el => el.classList.toggle('dim', !!activeThread && !(el.dataset.threads || '').split(' ').includes(activeThread)));
  $$('.omx tbody tr[data-threads]').forEach(tr => tr.classList.toggle('dim', !!activeThread && !tr.dataset.threads.split(' ').includes(activeThread)));
  $$('.asg').forEach(c => c.classList.toggle('dim', !!activeThread && c.dataset.thread !== activeThread));
  drawCloud();
}
$$('.thread').forEach(b => b.onclick = () => setThread(b.dataset.t));
$('#clearthread').onclick = () => { activeThread = 'x'; setThread('x'); };

/* ---------- semester map (SVG) ---------- */
function drawMap() {
  const N = weeks.length, L = 190, CW = 62, W = L + N * CW + 10;
  const rows = [];
  for (const t of threads) {
    rows.push({ kind: 'thread', t });
    for (const a of asg.filter(a => a.thread === t.id)) rows.push({ kind: 'asg', a, t });
    if (S.midterm?.thread === t.id) rows.push({ kind: 'exam', a: { id: 'midterm', name: S.midterm.name, due: [S.midterm.week], thread: t.id }, t });
    if (S.final?.thread === t.id) { const pw = S.final.performWeeks || [weeks.length - 1, weeks.length]; rows.push({ kind: 'exam', a: { id: 'final', name: S.final.name + ' performances', due: pw, out: S.final.outWeek || S.final.timeline[0].week, thread: t.id, milestones: S.final.timeline.filter(x => x.week < pw[0]) }, t }); }
  }
  const TOP = 84, RH = 30, H = TOP + rows.length * RH + 16;
  const x = n => L + (n - 1) * CW;
  let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" xmlns="http://www.w3.org/2000/svg" font-family="Avenir Next,Segoe UI,sans-serif">`;
  // stretches
  const sc = ['#e9e1d0', '#dde8d8', '#f1dfd3', '#d8e5ec'];
  S.schedule.stretches.forEach((st, i) => {
    s += `<rect x="${x(st.weeks[0])}" y="0" width="${(st.weeks[1] - st.weeks[0] + 1) * CW - 2}" height="26" rx="8" fill="${sc[i % 4]}"/>
          ${(() => { const bw = (st.weeks[1] - st.weeks[0] + 1) * CW - 10, fits = st.name.length * 6.2 < bw; if (fits) return `<text x="${x(st.weeks[0]) + 8}" y="17" font-size="12" fill="#5b5249">${esc(st.name)}</text>`; const ws = st.name.split(' '), h = Math.ceil(ws.length / 2); return `<text x="${x(st.weeks[0]) + 6}" y="11" font-size="10" fill="#5b5249">${esc(ws.slice(0, h).join(' '))}</text><text x="${x(st.weeks[0]) + 6}" y="22" font-size="10" fill="#5b5249">${esc(ws.slice(h).join(' '))}</text>`; })()}`;
  });
  // week columns
  for (const w of weeks) {
    const hasNo = [...noClass].some(d => d >= w.start && d <= w.end);
    const exam = S.keyDates.some(k => k.type === 'exam' && k.date <= w.end && (k.endDate || k.date) >= w.start);
    s += `<g class="wk" data-w="${w.n}" data-threads="${w.threads.join(' ')}">
      <rect class="col" x="${x(w.n)}" y="32" width="${CW - 4}" height="${H - 36}" rx="8" fill="${w.n === CUR ? '#fff3d6' : w.items.some(i => i.type === 'break') ? 'rgba(160,150,140,.18)' : 'rgba(255,255,255,.45)'}" ${w.n === CUR ? 'stroke="#83671f" stroke-width="2"' : ''}/>
      <text x="${x(w.n) + CW / 2 - 2}" y="52" text-anchor="middle" font-size="16" font-weight="600" fill="#2b2622">${w.n}</text>
      <text x="${x(w.n) + CW / 2 - 2}" y="68" text-anchor="middle" font-size="10" fill="#736a62">${esc(w.dates.split(' to ')[0])}</text>
      ${hasNo ? `<circle cx="${x(w.n) + CW - 14}" cy="44" r="4" fill="#b14754"><title>Holiday this week</title></circle>` : ''}
      ${exam ? `<rect x="${x(w.n) + 6}" y="40" width="8" height="8" fill="#2b2622" transform="rotate(45 ${x(w.n) + 10} 44)"/>` : ''}
    </g>`;
  }
  rows.forEach((r, i) => {
    const y = TOP + i * RH;
    if (r.kind === 'thread') {
      const c = tc(r.t.id);
      s += `<g data-thread="${r.t.id}"><text x="6" y="${y + 20}" font-size="14" font-weight="700" fill="${c}">${esc(r.t.name)}</text>
        <rect x="${x(r.t.weeks[0])}" y="${y + 12}" width="${(r.t.weeks[1] - r.t.weeks[0] + 1) * CW - 4}" height="6" rx="3" fill="${c}" opacity=".35"/></g>`;
      return;
    }
    const a = r.a, c = tc(r.t.id);
    const last = Math.max(...a.due), first = a.out || Math.min(...a.due);
    s += `<g data-thread="${r.t.id}" class="mrow" data-id="${a.id}" style="cursor:pointer">
      <text x="18" y="${y + 19}" font-size="13" fill="#2b2622">${esc(a.name)}</text>`;
    if (a.out) s += `<rect x="${x(first) + 6}" y="${y + 9}" width="${(last - first) * CW}" height="12" rx="6" fill="${c}" opacity=".55"/>`;
    s += `<rect x="${x(first) + 2}" y="${y + 4}" width="${(last - first + 1) * CW - 8}" height="22" fill="transparent"/>`;
    for (const m of a.milestones || []) s += `<rect x="${x(m.week) + CW / 2 - 7}" y="${y + 8}" width="11" height="11" fill="#fffaf0" stroke="${c}" stroke-width="2" transform="rotate(45 ${x(m.week) + CW / 2 - 2} ${y + 14})"><title>${esc(m.label)}</title></rect>`;
    for (const d of a.due) s += r.kind === 'exam'
      ? `<path d="M${x(d) + CW / 2 - 2} ${y + 3} l4 8 9 1 -7 6 2 9 -8 -5 -8 5 2 -9 -7 -6 9 -1z" fill="${c}" stroke="#2b2622" stroke-width="1"/>`
      : `<circle cx="${x(d) + CW / 2 - 2}" cy="${y + 15}" r="8" fill="${c}" stroke="#fffaf0" stroke-width="2"/>`;
    s += '</g>';
  });
  s += '</svg>';
  $('#mapsvg').innerHTML = s;
  $$('#mapsvg .wk').forEach(g => {
    const w = weeks.find(x => x.n === +g.dataset.w);
    g.onclick = () => openWeek(w.n);
    g.onmousemove = e => showTip(e, `<b>Week ${w.n} · ${esc(w.dates)}</b><br>${esc(w.theme)}`);
    g.onmouseleave = hideTip;
  });
  $$('#mapsvg .mrow').forEach(g => {
    const a = ASG[g.dataset.id] || {};
    g.onmousemove = e => { e.stopPropagation(); showTip(e, `<b>${esc(a.name)}</b><br>${esc(a.short || '')}${a.dueLabel ? `<br>Due ${esc(a.dueLabel)}` : ''}`); };
    g.onmouseleave = hideTip;
    g.onclick = e => { e.stopPropagation(); jump(aLink(g.dataset.id)); };
  });
}
let openW = Math.min(Math.max(CUR, 1), weeks.length);
function openWeek(n) {
  openW = n; const w = weeks.find(x => x.n === n);
  $('#weekdetail').innerHTML = `<div class="head"><div><div class="kicker">Week ${w.n} of ${weeks.length} · ${esc(w.dates)}${w.meets ? ' · meets ' + esc(w.meets) : ''}${w.n === CUR ? ' · this week' : ''}</div><h3>${esc(w.theme)}</h3>${w.notes ? `<div class="muted">${esc(w.notes)}</div>` : ''}</div>
    <div class="navbtns"><button data-d="-1">&larr; Week ${Math.max(1, n - 1)}</button> <button data-d="1">Week ${Math.min(weeks.length, n + 1)} &rarr;</button></div></div>
    <div style="display:flex;gap:6px;margin-top:8px">${w.threads.map(t => `<span class="pill" style="border-color:${tc(t)};color:${tc(t)}">${esc(TH[t].name)}</span>`).join('')}</div>${itemList(w)}`;
  $$('#weekdetail .navbtns button').forEach(b => b.onclick = () => openWeek(Math.min(weeks.length, Math.max(1, openW + +b.dataset.d))));
}
drawMap(); openWeek(openW);
$('#keydates').innerHTML = S.keyDates.map(k => {
  const past = (k.endDate || k.date) < todayIso;
  const col = { noclass: '#b14754', exam: '#2b2622', admin: '#2f6f8f', alt: '#83671f', start: '#56734f' }[k.type] || '#736a62';
  // Past dates go grey instead of faded, so the text keeps its contrast.
  return `<div style="display:flex;gap:12px;align-items:baseline;${past ? 'color:var(--soft)' : ''}"><span class="pill" style="background:${past ? '#736a62' : col};color:#fff;border:0;min-width:150px;text-align:center">${nice(parse(k.date))}${k.endDate ? ' to ' + nice(parse(k.endDate)).replace(/^\w+, /, '') : ''}</span><span>${esc(k.label)}${past ? '<span class="sr"> (past)</span>' : ''}</span></div>`;
}).join('');

/* ---------- class shape ---------- */
const beatCol = ['#935f38', '#2f6f8f', '#56734f', '#83671f'];
function drawShape(n) {
  if (!S.classShape) return;
  if ($('#shapew')) $('#shapew').textContent = n;
  $('#shape').innerHTML = S.classShape.beats.map((b, i) => {
    const on = !b.weeks || (n >= b.weeks[0] && n <= b.weeks[1]);
    const jamOn = S.classShape.beats.some(x => x.weeks && n >= x.weeks[0] && n <= x.weeks[1]);
    const mins = b.minutes[0] === b.minutes[1] ? b.minutes[0] : (jamOn ? b.minutes[0] : b.minutes[1]);
    return `<div class="${on ? '' : 'off'}" style="flex:${mins};background:${beatCol[i % 4]}"><b>${esc(b.beat)}</b>${mins} min</div>`;
  }).join('');
  const w = weeks.find(x => x.n === n);
  if ($('#shapeweek')) { $('#shapeweek').nextElementSibling.textContent = ''; $('#shapeweek').title = w.theme; }
}
drawShape(openW);
if ($('#shapeweek')) { $('#shapeweek').value = openW; $('#shapeweek').oninput = e => drawShape(+e.target.value); }

/* ---------- grade donut + what-if ---------- */
const gcol = { attendance: '#83671f', participation: '#935f38', assignments: '#2f6f8f', midterm: '#56734f', final: '#b14754' };
for (const c of G.components) if (c.color && COLORS[c.color]) gcol[c.id] = COLORS[c.color];
// two slices that share a color read as one: shade the later one
{ const seen = new Set(); G.components.forEach(c => { if (seen.has(gcol[c.id])) gcol[c.id] = `color-mix(in srgb, ${gcol[c.id]} 55%, #fff)`; seen.add(gcol[c.id]); }); }
const TP = G.totalPoints;
(function donut() {
  let a0 = -Math.PI / 2, s = '';
  const R = 140, r = 82, cx = 150, cy = 150;
  for (const c of G.components) {
    const a1 = a0 + c.weight / 100 * Math.PI * 2, big = a1 - a0 > Math.PI ? 1 : 0;
    const p = (rad, ang) => `${cx + rad * Math.cos(ang)} ${cy + rad * Math.sin(ang)}`;
    s += `<path data-c="${c.id}" d="M${p(R, a0)} A${R} ${R} 0 ${big} 1 ${p(R, a1)} L${p(r, a1)} A${r} ${r} 0 ${big} 0 ${p(r, a0)}Z" fill="${gcol[c.id] || '#888'}"/>`;
    a0 = a1;
  }
  s += `<text x="150" y="146" text-anchor="middle" font-family="Georgia" font-size="34" font-weight="600" fill="#2b2622" id="dc">100%</text><text x="150" y="172" text-anchor="middle" font-size="13" fill="#6b6259" id="dl">hover a slice</text>`;
  $('#donut').innerHTML = s;
  $('#legend').innerHTML = G.components.map(c => `<li data-c="${c.id}"><i style="background:${gcol[c.id]}"></i><span>${esc(c.name)}${c.detail ? ` <span class="muted">(${esc(c.detail)})</span>` : ''}</span><b>${c.weight}%${TP ? `<small class="muted" style="font-weight:400"> · ${c.weight * TP / 100}</small>` : ''}</b></li>`).join('');
  const hl = id => { $$('#donut path').forEach(p => p.classList.toggle('hl', p.dataset.c === id)); const c = G.components.find(x => x.id === id); $('#dc').textContent = c ? c.weight + '%' : '100%'; $('#dl').textContent = c ? c.name : 'hover a slice'; };
  $$('#donut path, #legend li').forEach(el => { el.onmouseenter = () => hl(el.dataset.c); el.onmouseleave = () => hl(null); });
})();
const wv = {};
$('#whatif').innerHTML = G.components.map(c => {
  wv[c.id] = c.id === 'attendance' ? 100 : 88;
  return c.id === 'attendance'
    ? `<div class="slider"><label>${esc(c.name)}</label><select aria-label="${esc(c.name)}" data-c="${c.id}" style="font:inherit;padding:4px"><option value="100">Pass</option><option value="0">Fail</option></select><span>${c.weight}%</span></div>`
    : `<div class="slider"><label>${esc(c.name)}</label><input aria-label="${esc(c.name)}" type="range" min="0" max="100" value="88" data-c="${c.id}"><output>88</output></div>`;
}).join('');
$('#scale').innerHTML = G.scale.map(g => `<span data-l="${esc(g.letter)}" title="${g.min} to ${g.max}">${esc(g.letter)}</span>`).join('');
function calc() {
  const pct = G.components.reduce((t, c) => t + wv[c.id] * c.weight / 100, 0);
  if (RQ && !$('#rqall').checked) {
    const F = G.scale[G.scale.length - 1];
    $('#wl').textContent = F.letter;
    $('#wpct').textContent = pct.toFixed(1) + '%' + (TP ? ` · ${Math.round(pct * TP / 100)} of ${TP} points` : '');
    $('#wrange').textContent = 'A required item is missing';
    $('#wdesc').textContent = RQ.intro;
    $$('#scale span').forEach(s => s.classList.toggle('on', s.dataset.l === F.letter));
    return;
  }
  const g = G.scale.find(g => Math.round(pct) >= g.min) || G.scale[G.scale.length - 1];
  showGrade(g, pct);
}
function showGrade(g, pct) {
  $('#wl').textContent = g.letter;
  if (pct != null) $('#wpct').textContent = pct.toFixed(1) + '%' + (TP ? ` · ${Math.round(pct * TP / 100)} of ${TP} points` : '');
  $('#wrange').textContent = `${g.letter} is ${g.min} to ${g.max}`;
  $('#wdesc').textContent = g.description;
  $$('#scale span').forEach(s => s.classList.toggle('on', s.dataset.l === g.letter));
}
$('#whatif').oninput = $('#whatif').onchange = e => { const el = e.target; if (!el.dataset.c) return; wv[el.dataset.c] = +el.value; if (el.nextElementSibling && el.tagName === 'INPUT') el.nextElementSibling.textContent = el.value; calc(); };
$$('#scale span').forEach(s => s.onclick = () => showGrade(G.scale.find(g => g.letter === s.dataset.l)));
if (RQ) $('#rqall').onchange = calc;
calc();

/* attendance */
const att = { abs: 0, tar: 0 };
function drawAtt() {
  const per = S.attendance.punctuality.tardiesPerAbsence, eff = att.abs + Math.floor(att.tar / per);
  const band = S.attendance.bands.find(b => eff >= b.minAbsences && (b.maxAbsences == null || eff <= b.maxAbsences));
  const cap = (S.attendance.bands.at(-1).minAbsences) + 1;
  let d = ''; for (let i = 0; i < Math.max(cap, eff); i++) d += `<span class="${i < att.abs ? 'a' : i < eff ? 't' : ''}" title="${i < att.abs ? 'absence' : i < eff ? per + ' tardies' : ''}"></span>`;
  $('#absdots').innerHTML = d;
  $('#absverdict').className = 'verdict ' + band.result;
  $('#absverdict').textContent = `${eff} counted absence${eff === 1 ? '' : 's'}${att.tar ? ` (${att.tar} tard${att.tar === 1 ? 'y' : 'ies'} = ${Math.floor(att.tar / per)})` : ''}: ${band.text}`;
}
$$('.stepper').forEach(st => st.onclick = e => { if (e.target.tagName !== 'BUTTON') return; const k = st.dataset.k; att[k] = Math.max(0, Math.min(15, att[k] + (e.target.textContent === '+' ? 1 : -1))); $('output', st).textContent = att[k]; drawAtt(); });
drawAtt();
function drawPart() {
  const d = +$('#pdays').value, ppd = S.participation.pointsPerDay; const pp = $('#ppts'); pp.max = d * ppd; if (+pp.value > d * ppd) pp.value = d * ppd;
  $('#pdaysv').textContent = d; $('#pptsv').textContent = pp.value;
  $('#ppct').textContent = `${pp.value} / ${d * ppd} = ${(pp.value / (d * ppd) * 100).toFixed(0)}%`;
}
if (S.participation) { $('#pdays').oninput = $('#ppts').oninput = drawPart; drawPart(); }

if (M) {
/* ---------- blues ---------- */
const KEYS = ['C', 'F', 'G', 'B♭', 'D', 'E♭', 'A', 'E'], FEELS = ['Shuffle', 'Straight', 'Slow', 'Funky', 'Swing'];
const roll = { key: 'C', feel: 'Shuffle', tempo: 96 };
const ROLLS = { key: () => KEYS[Math.random() * KEYS.length | 0], feel: () => FEELS[Math.random() * FEELS.length | 0], tempo: () => 70 + (Math.random() * 16 | 0) * 5 };
function drawDice() { $('#dice').innerHTML = M.rolled.map(r => `<div class="die"><small>${esc(r)}</small><b>${esc(roll[r] ?? '')}${r === 'tempo' ? ' bpm' : ''}</b></div>`).join(''); }
const SEMI = { C: 0, 'D♭': 1, D: 2, 'E♭': 3, E: 4, F: 5, 'G♭': 6, G: 7, 'A♭': 8, A: 9, 'B♭': 10, B: 11 };
const NOTE = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
const DEG = { I: 0, IV: 5, V: 7 };
function drawBars(playing = -1) {
  const k = SEMI[roll.key] ?? 0;
  $('#bars').innerHTML = M.form.chords.map((c, i) => `<div class="bar ${c} ${M.form.turnaroundBars.includes(i + 1) ? 'turn' : ''} ${i === playing ? 'play' : ''}"><small>bar ${i + 1}</small>${NOTE[(k + DEG[c]) % 12]}7<span style="font:12px var(--sans);opacity:.8">${c}</span></div>`).join('');
}
$('#roll').onclick = () => { let n = 0; const t = setInterval(() => { for (const r of M.rolled) roll[r] = ROLLS[r] ? ROLLS[r]() : ''; drawDice(); drawBars(); if (++n > 8) clearInterval(t); }, 70); };
let ac, playing = null;
$('#playblues').onclick = () => {
  if (playing) { clearInterval(playing); playing = null; drawBars(); $('#playblues').textContent = 'Play the twelve bars'; return; }
  ac = ac || new (window.AudioContext || window.webkitAudioContext)();
  const k = SEMI[roll.key] ?? 0, beat = 60 / roll.tempo;
  const swing = /shuffle|swing/i.test(roll.feel);
  const t0 = ac.currentTime + .1;
  const tone = (f, at, dur, vol, type = 'triangle') => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + .01); g.gain.exponentialRampToValueAtTime(.0001, at + dur); o.connect(g).connect(ac.destination); o.start(at); o.stop(at + dur + .05); };
  M.form.chords.forEach((c, bar) => {
    const root = 48 + ((k + DEG[c]) % 12); const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
    for (let b = 0; b < 4; b++) {
      const at = t0 + (bar * 4 + b) * beat;
      tone(mtof(root - 12 + [0, 7, 9, 7][b]), at, beat * .9, .18, 'sine');
      [4, 7, 10].forEach(iv => tone(mtof(root + 12 + iv), at + (b % 2 ? (swing ? beat * .66 : beat * .5) : 0), beat * .35, .05));
    }
  });
  let i = 0; drawBars(0);
  playing = setInterval(() => { i++; if (i >= 12) { clearInterval(playing); playing = null; drawBars(); $('#playblues').textContent = 'Play the twelve bars'; return; } drawBars(i); }, beat * 4000);
  $('#playblues').textContent = 'Stop';
};
drawDice(); drawBars();

}
if (F) {
/* ---------- loop vs linear ---------- */
let loopAnim = null;
function drawLoop(head = null) {
  const L = +$('#loopsec').value, song = F.loopTip.songSeconds; $('#loopv').textContent = L + ' s';
  let segs = ''; for (let t = 0, i = 0; t < song; t += L, i++) segs += `<div class="seg" style="left:${t / song * 100}%;width:${Math.min(L, song - t) / song * 100}%;background:${i % 2 ? '#7fa774' : '#56734f'}"></div>`;
  $('#trkloop').innerHTML = segs + (head != null ? `<div class="head" style="left:${head * 100}%"></div>` : '');
  $('#trklin').innerHTML = `<div class="seg" style="left:0;width:${head != null ? head * 100 : 100}%;background:#b14754"></div>` + (head != null ? `<div class="head" style="left:${head * 100}%"></div>` : '');
  $('#loopnote').textContent = `${L} seconds of animation plays ${(song / L).toFixed(1)} times. The linear version needs all ${song} seconds drawn.`;
}
$('#loopsec').oninput = () => drawLoop();
$('#loopplay').onclick = () => { if (loopAnim) cancelAnimationFrame(loopAnim); const st = performance.now(); const f = now => { const h = Math.min(1, (now - st) / 9000); drawLoop(h); if (h < 1) loopAnim = requestAnimationFrame(f); else { loopAnim = null; drawLoop(); } }; loopAnim = requestAnimationFrame(f); };
drawLoop();

}
/* ---------- FAQ ---------- */
const faqTags = [...new Set(S.faq.items.flatMap(f => f.tags || []))];
let faqTag = '';
$('#faqtags').innerHTML = `<button class="chip on" data-t="">All</button>` + faqTags.map(t => `<button class="chip" data-t="${t}">${esc(t)}</button>`).join('');
function drawFaq() {
  const q = $('#faqq').value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const list = S.faq.items.filter(f => (!faqTag || (f.tags || []).includes(faqTag)) && q.every(w => (f.if + ' ' + f.then + ' ' + (f.tags || []).join(' ')).toLowerCase().includes(w)));
  $('#faq').innerHTML = list.length ? list.map(f => `<div class="q"><h3 class="h4">${esc(f.if.replace(/^My /, 'my '))}...</h3><div>${esc(f.then)}</div></div>`).join('') : '<p class="muted">Nothing here yet. Email Kramer; he answers within 48 hours.</p>';
}
$('#faqq').oninput = drawFaq;
$('#faqtags').onclick = e => { const b = e.target.closest('button'); if (!b) return; faqTag = b.dataset.t; $$('#faqtags .chip').forEach(c => c.classList.toggle('on', c === b)); drawFaq(); };
drawFaq();

/* ---------- checklist ---------- */
const CK = 'isyl-check-' + S.id + '-' + todayIso;
const saved = JSON.parse(localStorage.getItem(CK) || '[]');
$$('#checks input').forEach(c => { c.checked = saved.includes(+c.dataset.i); });
function drawMeter() {
  const on = $$('#checks input').filter(c => c.checked).map(c => +c.dataset.i);
  localStorage.setItem(CK, JSON.stringify(on));
  const n = on.length, t = E.active.length;
  $('#meterbar').style.width = (n / t * 100) + '%';
  $('#meternote').textContent = `${n} of ${t} today. ` + (n > t / 2 ? 'Most of them. That is what an active day looks like.' : 'Saved in this browser for today only.');
}
$('#checks').onchange = drawMeter; drawMeter();


/* ---------- spotlight widgets ---------- */
for (const sp of S.spotlights || []) {
  const w = sp.widget; if (!w) continue;
  const id = 'wg-' + sp.id, root = document.getElementById(id), col = tc(sp.thread);
  if (w.type === 'sort') {
    const score = () => { const done = $$('.sortcard.answered', root), right = done.filter(c => c.classList.contains('right')).length; $('#' + id + '-score').textContent = done.length ? `${right} of ${done.length} matched what I look for${done.length === w.cards.length ? '. That is the whole list.' : '.'}` : ''; };
    root.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      const card = b.closest('.sortcard'), k = w.cards[+card.dataset.i], said = b.dataset.a === '1';
      card.classList.add('answered'); card.classList.toggle('right', said === k.flag); card.classList.toggle('wrong', said !== k.flag);
      $('.sortres', card).innerHTML = `<b>${k.flag ? 'Red flag.' : 'Fine.'}</b> ${esc(k.why)}`;
      score();
    };
  }
  if (w.type === 'gates') {
    const draw = () => {
      const boxes = $$('input', root), failed = [...new Set(w.checks.filter((k, i) => k.gate && !boxes[i].checked).map(k => k.gate))];
      const stranger = w.checks.findIndex(k => !k.gate), strangerOk = stranger < 0 || boxes[stranger].checked;
      const v = $('#' + id + '-v');
      v.className = 'verdict ' + (failed.length ? (failed.length > 1 ? 'fail-course' : 'fail-attendance') : 'pass');
      v.textContent = failed.length ? `Today your site would fail ${failed.length === 1 ? 'the ' + failed[0] + ' gate' : failed.length + ' gates: ' + failed.join(', ')}.` : (strangerOk ? 'All three gates pass, and a stranger knows how to hire you.' : 'All three gates pass. Now try it on a stranger.');
    };
    root.onchange = draw; draw();
  }
  if (w.type === 'compound') {
    const box = root || document.getElementById('sp-' + sp.id);
    const ins = $$('#sp-' + sp.id + ' .widget input[type=range]');
    const money = n => '$' + Math.round(n).toLocaleString('en-US');
    const draw = () => {
      const v = Object.fromEntries(ins.map(i => [i.dataset.k, +i.value]));
      ins.forEach(i => i.nextElementSibling.textContent = i.dataset.k === 'm' ? money(+i.value) : i.dataset.k === 'y' ? i.value + ' yr' : i.value + '%');
      const r = v.r / 100 / 12, N = v.y * 12, pts = [];
      let bal = 0; for (let m = 0; m <= N; m++) { if (m) bal = bal * (1 + r) + v.m; if (m % 12 === 0) pts.push([m / 12, bal, v.m * m]); }
      const put = v.m * N, max = Math.max(bal, 1), X = y => 34 + y / Math.max(v.y, 1) * 376, Y = n => 200 - n / max * 180;
      $('#' + id + '-sum').innerHTML = `<div class="kicker">After ${v.y} years</div><div style="font:600 40px var(--display);color:${col}">${money(bal)}</div><div class="muted">You put in ${money(put)}. Growth added ${money(bal - put)}.</div>`;
      $('#' + id + '-svg').innerHTML = `<line x1="34" y1="200" x2="410" y2="200" stroke="#e4d9c6"/>`
        + `<path d="M${pts.map(p => X(p[0]) + ' ' + Y(p[2])).join(' L')}" fill="none" stroke="#736a62" stroke-width="2" stroke-dasharray="5 4"/>`
        + `<path d="M${pts.map(p => X(p[0]) + ' ' + Y(p[1])).join(' L')} L${X(v.y)} 200 L34 200Z" fill="${col}" opacity=".18"/>`
        + `<path d="M${pts.map(p => X(p[0]) + ' ' + Y(p[1])).join(' L')}" fill="none" stroke="${col}" stroke-width="3"/>`
        + `<text x="36" y="216" font-size="11" fill="#6b6259">now</text><text x="408" y="216" font-size="11" fill="#6b6259" text-anchor="end">${v.y} years</text>`
        + `<text x="40" y="18" font-size="12" fill="${col}">with growth</text><text x="40" y="34" font-size="12" fill="#736a62">what you put in</text>`;
    };
    ins.forEach(i => i.oninput = draw); draw();
  }
  if (w.type === 'backwards') {
    const KEY = 'isyl-bw-' + S.id, end = $('#' + id + '-end'), list = $('#' + id + '-goals');
    let st = JSON.parse(localStorage.getItem(KEY) || 'null') || { end: '', goals: [['', '']] };
    const save = () => { localStorage.setItem(KEY, JSON.stringify(st)); };
    const draw = () => {
      end.value = st.end;
      list.innerHTML = st.goals.map((g, i) => `<div class="bwrow" data-i="${i}"><input data-f="0" aria-label="A goal" placeholder="A goal" value="${esc(g[0])}"><span class="arrow" style="color:${col}">what has to be true?</span><input data-f="1" placeholder="A step you can take" value="${esc(g[1])}"><button class="x" title="Remove">×</button></div>`).join('');
    };
    end.oninput = () => { st.end = end.value; save(); };
    list.oninput = e => { const row = e.target.closest('.bwrow'); if (!row) return; st.goals[+row.dataset.i][+e.target.dataset.f] = e.target.value; save(); };
    list.onclick = e => { if (!e.target.classList.contains('x')) return; st.goals.splice(+e.target.closest('.bwrow').dataset.i, 1); if (!st.goals.length) st.goals.push(['', '']); save(); draw(); };
    root.onclick = e => {
      const a = e.target.dataset?.a; if (!a) return;
      if (a === 'add') st.goals.push(['', '']);
      if (a === 'ex') st = { end: w.example.end, goals: w.example.goals.map(g => [...g]) };
      if (a === 'career') { st = { end: '', goals: [['', ''], ['', ''], ['', '']] }; end.placeholder = w.career; }
      if (a === 'clear') { st = { end: '', goals: [['', '']] }; end.placeholder = 'What do you want to actually happen?'; }
      save(); draw(); if (a === 'career' || a === 'clear') end.focus();
    };
    draw();
  }
}

/* ---------- services filter ---------- */
$('#svctags').onclick = e => { const b = e.target.closest('button'); if (!b) return; $$('#svctags .chip').forEach(c => c.classList.toggle('on', c === b)); $$('#svcs .svc').forEach(s => s.style.display = !b.dataset.t || s.dataset.tags.split(' ').includes(b.dataset.t) ? '' : 'none'); };

/* ---------- word cloud ---------- */
const STOP = new Set(('a an the and or but if then than that this these those of to in on at for from by with as is are was were be been being it its it\'s you your you\'re yours i i\'m me my we our us they their them he she his her not no do does did done can will would should could may might must have has had having what which who whom whose when where why how all any each every some more most other such own same so too very just also into over under about after before up down out off one two three four five six seven eight nine ten there here only both while during per via within without because until again further once can\'t don\'t doesn\'t isn\'t won\'t that\'s let\'s student students course class week weeks berklee college www https http edu com org 617 like get got make makes made want way thing things something anything nothing day days time part parts semester full first last whole well even still much many lot ask asks see use used using take').split(' '));
function corpus() {
  const out = [];
  const walk = (v, k) => {
    if (k === 'college' || k === 'source' || k === 'reviewFlags' || k === 'wordCloud' || k === 'academicHonesty' || k === 'grading') return;
    if (typeof v === 'string') { if (!/^https?:|^\d{4}-|^#|\.(md|pdf|jpg)$/.test(v)) out.push(v); }
    else if (Array.isArray(v)) v.forEach(x => walk(x));
    else if (v && typeof v === 'object') for (const [kk, vv] of Object.entries(v)) if (!['id', 'ref', 'type', 'color', 'thread', 'threads', 'tags', 'photo', 'photoUrl', '_label'].includes(kk)) walk(vv, kk);
  };
  walk(S); return out.join(' ');
}
let freqWords = null;
function getFreq() {
  if (freqWords) return freqWords;
  const counts = {};
  for (let w of corpus().toLowerCase().replace(/[’]/g, "'").match(/[a-z][a-z'-]+/g) || []) {
    w = w.replace(/'s$/, '').replace(/^-+|-+$/g, '');
    if (w.length < 3 || STOP.has(w)) continue;
    counts[w] = (counts[w] || 0) + 1;
  }
  const guess = w => { for (const p of S.wordCloud?.pinned || []) if (p.text.toLowerCase().split(' ').includes(w)) return p.thread; return null; };
  freqWords = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 90).map(([text, n]) => ({ text, weight: n, thread: guess(text) }));
  return freqWords;
}
let cloudMode = 'pinned', cloudSeed = 1, placed = [];
function rnd() { cloudSeed = (cloudSeed * 16807) % 2147483647; return cloudSeed / 2147483647; }
function drawCloud() {
  const cv = $('#cloud'); if (!cv) return;
  const dpr = devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
  cv.width = W * dpr; cv.height = H * dpr;
  const ctx = cv.getContext('2d'); ctx.scale(dpr, dpr); ctx.clearRect(0, 0, W, H);
  const words = cloudMode === 'pinned' ? (S.wordCloud?.pinned || []) : getFreq();
  const max = Math.max(...words.map(w => w.weight)), min = Math.min(...words.map(w => w.weight));
  const scale = Math.min(W / 760, 1.3);
  const seedSave = cloudSeed; placed = [];
  const sorted = [...words].sort((a, b) => b.weight - a.weight);
  const pal = ['#2b2622', '#6b6259', '#935f38', '#2f6f8f', '#56734f'];
  for (const w of sorted) {
    const size = (16 + (w.weight - min) / Math.max(1, max - min) * (cloudMode === 'pinned' ? 56 : 62)) * scale;
    ctx.font = `600 ${size}px Iowan Old Style, Palatino, Georgia, serif`;
    const tw = ctx.measureText(w.text).width, th = size * .9;
    const vertical = cloudMode === 'freq' && rnd() < .18 && w.text.length < 9;
    const bw = vertical ? th : tw, bh = vertical ? tw : th;
    let ok = false, x, y;
    const a0 = rnd() * 6.28;
    for (let t = 0; t < 2400; t++) {
      const ang = a0 + t * .1, rad = 3.2 * Math.sqrt(t) * 2.1;
      x = W / 2 + rad * Math.cos(ang) * 1.6 - bw / 2; y = H / 2 + rad * Math.sin(ang) - bh / 2;
      if (x < 6 || y < 6 || x + bw > W - 6 || y + bh > H - 6) continue;
      if (!placed.some(p => x < p.x + p.w + 4 && x + bw + 4 > p.x && y < p.y + p.h + 2 && y + bh + 2 > p.y)) { ok = true; break; }
    }
    if (!ok) continue;
    const dim = activeThread && w.thread !== activeThread;
    ctx.globalAlpha = dim ? .13 : 1;
    ctx.fillStyle = w.thread ? tc(w.thread) : pal[(w.text.length * 7) % pal.length];
    ctx.textBaseline = 'top';
    if (vertical) { ctx.save(); ctx.translate(x + bw, y); ctx.rotate(Math.PI / 2); ctx.fillText(w.text, 0, 0); ctx.restore(); }
    else ctx.fillText(w.text, x, y + size * .05);
    placed.push({ x, y, w: bw, h: bh, text: w.text, n: w.weight });
  }
  ctx.globalAlpha = 1; cloudSeed = seedSave;
}
$('#cloud').onclick = e => { const r = e.target.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; const p = placed.find(p => x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.h); if (p) { $('#q').value = p.text; $('#q').focus(); doSearch(); } };
$('#cloud').onmousemove = e => { const r = e.target.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; const p = placed.find(p => x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.h); if (p && cloudMode === 'freq') showTip(e, `${esc(p.text)}: ${p.n} times`); else if (p) showTip(e, esc(p.text)); else hideTip(); };
$('#cloud').onmouseleave = hideTip;
$$('.cloudtools [data-m]').forEach(b => b.onclick = () => { cloudMode = b.dataset.m; $$('.cloudtools [data-m]').forEach(c => c.classList.toggle('on', c === b)); drawCloud(); });
$('#reshuffle').onclick = () => { cloudSeed = (Math.random() * 1e9 | 0) + 1; drawCloud(); };
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(drawCloud, 150); });
drawCloud();

/* ---------- search ---------- */
const IDX = [];
const add = (where, title, text, anchor, act) => IDX.push({ where, title, text: String(text || ''), anchor, act });
for (const w of weeks) add(`Week ${w.n}`, w.theme, w.notes + ' ' + w.items.map(i => i.text).join('. '), '#map', () => openWeek(w.n));
for (const a of asg) add('Assignment', a.name, a.short + '. ' + [].concat(a.description).join(' ') + ' Due ' + a.dueLabel + '. ' + (a.parts || []).map(p => `${p.name}, week ${p.week}, ${p.points} points`).join('. '), '#a-' + a.id, () => { const d = $(`#a-${a.id} details`); if (d) d.open = true; });
for (const f of S.faq.items) add('What if', 'If ' + f.if, f.then, '#ask', () => { $('#faqq').value = f.if.split(' ').slice(-2).join(' '); drawFaq(); });
add('Grade', 'Grade weights', G.components.map(c => `${c.name} ${c.weight}%`).join(', ') + '. ' + G.rationale, '#grade');
for (const g of G.scale) add('Grade scale', `${g.letter} (${g.min} to ${g.max})`, g.description, '#grade', () => showGrade(g));
add('Attendance', 'Attendance policy', S.attendance.intro + ' ' + S.attendance.bands.map(b => b.text).join(' ') + ' ' + S.attendance.allEqual + ' ' + S.attendance.punctuality.rules.join(' '), '#grade');
if (S.participation) add('Participation', 'Participation points', S.participation.rules.join(' '), '#grade');
if (M) add('Midterm', M.name, M.paragraphs.join(' ') + ' ' + M.rubric.map(r => r.criterion + ': ' + r.listeningFor).join('. ') + ' ' + M.note, '#blues');
if (F) add('Final', F.name, F.paragraphs.join(' ') + ' ' + F.parts.map(p => p.name + ': ' + p.what).join('. ') + ' ' + F.loopTip.text, '#final');
if (RQ) add('Required', RQ.heading, RQ.intro + ' ' + RQ.items.map(r => `${r.name}, week ${r.week}. ${r.why}`).join(' '), '#grade');
if (S.lateWork) add('Late work', 'Late work', S.lateWork, '#grade');
for (const o of S.outcomes.items) add('Outcome', `Outcome ${o.n}`, o.text, '#outcomes');
add('Engagement', 'Active participation', E.active.join(' ') + ' ' + E.passive.join(' '), '#engaged');
add('AI', 'Generative and AI tools', S.aiPolicy.course + ' ' + S.aiPolicy.college, '#engaged');
add('Materials', 'Bring to class', S.materials.bring.map(b => b.item + ' ' + b.when).join(', ') + '. ' + S.materials.cost + ' ' + S.materials.site, '#engaged');
add('Contact', 'Email and office hours', S.communication + ' ' + I.email + ' ' + I.officeHours.map(o => `${o.day} ${o.start} to ${o.end} ${o.location}`).join(' ') + ' ' + I.office, '#prof');
add('About Kramer', 'About your professor', AB.paragraphs.join(' '), '#prof');
add('Honesty', 'Academic honesty', S.academicHonesty.college + ' ' + S.academicHonesty.course.join(' '), '#help');
for (const p of C.policies) add('Policy', p.title, p.text, '#help');
for (const s of C.support) add('Support', s.name, [s.for, s.location, s.phone].filter(Boolean).join('. '), '#help');
for (const h of C.hotlines) add('Hotline', h.name, h.contact + '. ' + h.for, '#help');
for (const k of S.keyDates) add('Key date', k.label, nice(parse(k.date)) + (k.endDate ? ' to ' + nice(parse(k.endDate)) : ''), '#map');
add('Welcome', S.welcome.heading, S.welcome.paragraphs.join(' ') + ' ' + S.howItWorks.bigIdea, '#welcome');
for (const t of threads) add('Thread', t.name, t.summary, '#threads', () => { if (activeThread !== t.id) setThread(t.id); });
for (const sp of S.spotlights || []) add(sp.kicker, sp.title, sp.intro + ' ' + (sp.steps || []).map(x => `${x.when || 'Week ' + x.week}: ${x.label}. ${x.what}`).join(' ') + ' ' + (sp.widget?.cards || []).map(c => c.text + ' ' + c.why).join(' ') + ' ' + (sp.widget?.checks || []).map(c => c.text).join(' '), '#sp-' + sp.id);
if (S.devices) add('Devices', 'Phones and laptops', S.devices.rule + ' ' + S.devices.why, '#engaged');
if (S.beforeClass1) add('Before class 1', 'Before class 1', S.beforeClass1.items.join(' '), '#welcome');

let hits = [], sel = 0;
function snippet(text, words) {
  const low = text.toLowerCase(); let i = Math.max(0, low.indexOf(words[0]) - 50);
  let s = (i > 0 ? '...' : '') + text.slice(i, i + 170) + (text.length > i + 170 ? '...' : '');
  s = esc(s); for (const w of words) s = s.replace(new RegExp('(' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig'), '<mark>$1</mark>');
  return s;
}
function doSearch() {
  const q = $('#q').value.trim().toLowerCase(), words = q.split(/\s+/).filter(Boolean);
  const box = $('#results');
  if (!words.length) { box.classList.remove('show'); return; }
  hits = IDX.map(e => { const hay = (e.title + ' ' + e.text).toLowerCase(); if (!words.every(w => hay.includes(w))) return null; const sc = words.reduce((t, w) => t + (e.title.toLowerCase().includes(w) ? 5 : 0) + hay.split(w).length - 1, 0); return { e, sc }; }).filter(Boolean).sort((a, b) => b.sc - a.sc).slice(0, 14).map(h => h.e);
  sel = 0;
  box.innerHTML = hits.length ? hits.map((h, i) => `<a href="${h.anchor}" data-i="${i}" class="${i === 0 ? 'sel' : ''}"><div class="where">${esc(h.where)}</div><div><b>${esc(h.title)}</b></div><div class="muted" style="font-size:14px">${snippet(h.text, words)}</div></a>`).join('') : '<a class="muted">No match. Try fewer words.</a>';
  box.classList.add('show');
}
function go(h) { $('#results').classList.remove('show'); if (h.act) h.act(); jump(h.anchor); }
function jump(sel) { const el = $(sel); if (!el) return; el.scrollIntoView({ behavior: 'smooth', block: 'start' }); el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }
$('#q').oninput = doSearch;
$('#q').onkeydown = e => {
  const as = $$('#results a[data-i]');
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + as.length) % as.length; as.forEach((a, i) => a.classList.toggle('sel', i === sel)); }
  if (e.key === 'Enter' && hits[sel]) { e.preventDefault(); go(hits[sel]); }
  if (e.key === 'Escape') { $('#results').classList.remove('show'); e.target.blur(); }
};
$('#results').onclick = e => { const a = e.target.closest('a[data-i]'); if (!a) return; e.preventDefault(); go(hits[+a.dataset.i]); };
document.addEventListener('click', e => { if (!e.target.closest('.search')) $('#results').classList.remove('show'); });
document.addEventListener('keydown', e => { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); $('#q').focus(); } });

/* nav highlight */
const obs = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) $$('#nav a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + en.target.id)); }), { rootMargin: '-40% 0px -55% 0px' });
$$('main section, .hero').forEach(s => obs.observe(s));
})();
