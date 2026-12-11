/* 일본어 한입 수업 웹앱 — 수업 내용은 lessons/NNN.json, 목록은 lessons/index.json. 이 파일은 매일 그대로 재사용한다. */
const esc0 = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function render(L, LIST) {
const app = document.getElementById('app');
document.title = `일본어 ${L.day}일차 · ${L.topic}`;
const dayLink = (d, label) => LIST.some(x => x.day === d) ? `<a href="#d${d}">${label}</a>` : `<span>${label}</span>`;
const $ = (s, r = document) => r.querySelector(s);
const esc = esc0;
const RB = /([々㐀-鿿]+)\(([ぁ-ヿ]+)\)/g;
const ruby = s => esc(s).replace(RB, '<ruby>$1<rt>$2</rt></ruby>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
const plain = s => String(s ?? '').replace(RB, '$2').replace(/\*\*/g, '').replace(/[～~]/g, '');
const pad = n => String(n).padStart(2, '0');
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};
const IC = {
  spk: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.6 6a8.6 8.6 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="currentColor"/></svg>',
  prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h2.5v14H6zM19 5.5v13L9.5 12z" fill="currentColor"/></svg>',
  next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.5 5H18v14h-2.5zM5 5.5v13l9.5-6.5z" fill="currentColor"/></svg>',
  x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
  ear: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 14v-2a8 8 0 0 1 16 0v2" fill="none" stroke="currentColor" stroke-width="2.2"/><rect x="3" y="13" width="5" height="7" rx="2" fill="currentColor"/><rect x="16" y="13" width="5" height="7" rx="2" fill="currentColor"/></svg>'
};
const spk = (jp, cls = '') => `<button class="spk ${cls}" data-say="${esc(plain(jp))}" aria-label="발음 듣기">${IC.spk}</button>`;
const txt = (o, mean = true) => `<div><p class="jp">${ruby(o[0])}</p><p class="pron">${esc(o[1])}</p>${mean && o[2] ? `<p class="mean">${esc(o[2])}</p>` : ''}</div>`;

/* ---------- 음성 ---------- */
let voices = [];
const hasTTS = 'speechSynthesis' in window;
const loadV = () => { try { voices = speechSynthesis.getVoices() || []; } catch (e) {} };
if (hasTTS) { loadV(); try { speechSynthesis.onvoiceschanged = () => { loadV(); warnVoice(); }; } catch (e) {} }
let rate = store.get('jp-rate', 0.85);
function say(text, lang = 'ja') {
  return new Promise(res => {
    if (!hasTTS || !text) return res();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang === 'ja' ? 'ja-JP' : 'ko-KR';
    const v = voices.find(v => (v.lang || '').replace('_', '-').toLowerCase().startsWith(lang));
    if (v) u.voice = v;
    u.rate = lang === 'ja' ? rate : 1;
    let done = false;
    const fin = () => { if (!done) { done = true; clearTimeout(t); res(); } };
    const t = setTimeout(fin, 2000 + text.length * (lang === 'ja' ? 420 : 260) / u.rate);
    u.onend = fin; u.onerror = fin;
    try { speechSynthesis.speak(u); } catch (e) { fin(); }
  });
}
const wait = ms => new Promise(r => setTimeout(r, ms));
let seq = 0;
function stopAll() { seq++; D.tok++; try { speechSynthesis.cancel(); } catch (e) {} }

/* ---------- 퀴즈 ---------- */
const qHTML = (q, key, wide) => `<div class="q${wide ? ' wide' : ''}" data-key="${key}" data-a="${q.a}">
  <p class="qs">${q.sec ? `<span class="qsec">${esc(q.sec)}</span>` : ''}${ruby(q.q)}</p>
  ${q.jp ? `<p class="qjp jp">${ruby(q.jp)}</p>` : ''}
  <div class="opts">${q.o.map((o, j) => `<button class="opt" data-j="${j}"><span class="oi">${j + 1}</span><span class="jp">${ruby(o)}</span></button>`).join('')}</div>
  <div class="ans" hidden></div></div>`;

/* ---------- 화면 ---------- */
const sec = (id, no, title, sub, body) => `<section class="band" id="${id}"><div class="in"><header class="sh"><span class="sno">${no}</span><div><h2>${title}</h2>${sub ? `<p class="sub">${sub}</p>` : ''}</div></header>${body}</div></section>`;
const H = L.hero || {};
const W = L.words || [], X = L.expressions || [], G = L.grammar || [], DL = L.dialogue || {lines: []}, Q = L.quiz || [], R = L.review || [];
const qTotal = Q.length + (L.reading ? 1 : 0);
const parts = [];
let no = 0;
const navs = [];
const add = (id, label, html) => { no++; navs.push(`<a href="#${id}"><span>${pad(no)}</span>${label}</a>`); parts.push(html(pad(no))); };

if (R.length) add('review', '어제 단어', n => sec('review', n, '어제 단어 테스트', '어제 외운 단어, 기억나?', `<p class="score" data-g="r">0 <small>/ ${R.length}</small></p><div class="qwrap">${R.map((q, i) => qHTML(q, 'r' + i)).join('')}</div>`));

add('expr', '표현', n => sec('expr', n, '바로 쓰는 회화 표현', `${X.length}개 · 정중체 + 친구끼리 반말`, `<div class="grid">${X.map((x, i) => `<article class="card xc">
  <div class="ch"><span class="n">${pad(i + 1)}</span>${spk(x.jp)}</div>
  <p class="jp xjp">${ruby(x.jp)}</p><p class="pron">${esc(x.ko)}</p><p class="mean">${esc(x.mean)}</p>
  ${x.reply ? `<div class="subl"><span class="tag">대답</span>${txt(x.reply)}${spk(x.reply[0], 'sm')}</div>` : ''}
  ${x.casual ? `<div class="subl"><span class="tag">반말</span>${txt(x.casual)}${spk(x.casual[0], 'sm')}</div>` : ''}
  <p class="when">${ruby(x.when)}</p></article>`).join('')}</div>`));

add('words', '단어', n => sec('words', n, `오늘의 단어 ${W.length}개`, '카드마다 한자 풀이와 예문까지', `<div class="legend">
  <span><b>음독</b> 한자의 중국식 소리 (会社 → かいしゃ)</span><span><b>훈독</b> 뜻으로 읽는 일본 고유 소리 (会う → あう)</span>
  <span><b>발음의 -</b> 앞 소리를 한 박자 길게 (센세- = 센세에)</span><span>조사 <b>は</b>는 '와', 끝의 <b>す</b>는 살짝</span></div>
  <div class="grid">${W.map((w, i) => `<article class="card wc">
  <div class="ch"><span class="n">${pad(i + 1)}</span><span class="pos">${esc(w.pos)}</span>${spk(w.jp)}</div>
  <p class="jp wjp">${ruby(w.jp)}</p><p class="pron">${esc(w.ko)}</p><p class="mean wmean">${esc(w.mean)}</p>
  ${(w.kj || []).length ? `<ul class="kj">${w.kj.map(k => `<li><span class="kc jp">${esc(k[0])}</span><span class="kt"><b>${esc(k[1])}</b><span><span class="jp">${esc(k[2])}</span> ${esc(k[3])}<em class="${k[4] === '음' ? 'on' : 'kun'}">${k[4] === '음' ? '음독' : '훈독'}</em></span></span></li>`).join('')}</ul>` : '<p class="nokj">한자 없이 가나로 쓰는 말</p>'}
  ${w.ex ? `<div class="exl">${spk(w.ex[0], 'sm')}${txt(w.ex)}</div>` : ''}
  ${w.note ? `<p class="note">${ruby(w.note)}</p>` : ''}</article>`).join('')}</div>`));

add('grammar', '문법', n => sec('grammar', n, '오늘의 문법', `${G.length}가지 · 예문은 전부 들어보기`, `<div class="grid">${G.map(g => `<article class="card gc">
  <h3 class="jp">${ruby(g.title)}</h3><p class="gsub">${esc(g.sub)}</p>
  <ul class="rules">${g.rules.map(r => `<li>${ruby(r)}</li>`).join('')}</ul>
  ${g.ex.map(e => `<div class="exl">${spk(e[0], 'sm')}${txt(e)}</div>`).join('')}</article>`).join('')}</div>`));

add('talk', '회화', n => sec('talk', n, '오늘의 회화', esc(DL.scene), `<div class="talk"><div>
  <div class="chat">${DL.lines.map(l => `<div class="msg ${l[0] === 'A' ? 'me' : 'you'}"><span class="who">${esc(l[0] === 'A' ? DL.a : DL.b)}</span><div class="bub">${txt(l.slice(1))}${spk(l[1], 'sm')}</div></div>`).join('')}</div>
  <div class="row"><button class="btn" id="playTalk">${IC.play}대화 전체 듣기</button><button class="btn ghost" id="stopTalk">멈춤</button></div></div>
  <aside class="tipbox"><h3>따라 말하기 포인트</h3><ul>${(DL.tips || []).map(t => `<li>${ruby(t)}</li>`).join('')}</ul></aside></div>`));

add('quiz', '문제', n => sec('quiz', n, '연습문제', '누르면 바로 채점돼', `<p class="score" data-g="m">0 <small>/ ${qTotal}</small></p>
  <div class="qwrap">${Q.map((q, i) => qHTML(q, 'm' + i)).join('')}
  ${L.reading ? `<div class="read wide"><p class="qs"><span class="qsec">독해</span>짧은 글 읽기</p>
    <div class="rtext closed" id="rtext" style="margin-top:10px">${L.reading.lines.map(l => `<p><span class="jp">${ruby(l[0])}</span><span class="pron">${esc(l[1])}</span><span class="mean">${esc(l[2])}</span></p>`).join('')}</div>
    <div class="row" style="margin-top:4px"><button class="btn ghost" id="readShow">발음·해석 보기</button><button class="btn ghost" data-say="${esc(L.reading.lines.map(l => plain(l[0])).join(''))}">${IC.spk}듣기</button></div></div>
    ${qHTML(L.reading.q, 'm' + Q.length, true)}` : ''}
  ${(L.writing || []).map((w, i) => `<div class="q wr"><p class="qs"><span class="qsec">작문 ${i + 1}</span>${esc(w.q)}</p>
    <textarea id="wr-${L.day}-${i}" rows="2" placeholder="일본어로 써봐 (히라가나만 써도 OK)"></textarea>
    <button class="btn ghost" data-reveal>모범답안 보기</button>
    <div class="model" hidden>${w.a.map(a => `<div class="exl">${spk(a[0], 'sm')}<div><p class="jp">${ruby(a[0])}</p><p class="pron">${esc(a[1])}</p>${a[2] ? `<p class="note">${ruby(a[2])}</p>` : ''}</div></div>`).join('')}</div></div>`).join('')}
  </div>`));

add('hw', '숙제', n => sec('hw', n, '오늘의 숙제', '다 하면 체크! 내 문장은 복사해서 채팅으로 보내줘', `<div class="hwgrid">
  <ol class="hw">${(L.homework || []).map((h, i) => `<li><label><input type="checkbox" id="hw-${L.day}-${i}"><span><b>${esc(h[0])}</b><span>${ruby(h[1])}</span></span></label></li>`).join('')}</ol>
  <div class="mine"><label for="mine-${L.day}"><b>내 문장 5개</b><br><span class="sub">오늘 단어 10개 이상 넣어서 나에 관한 문장 5개. 다 쓰면 복사해서 이 채팅에 붙여넣어줘. 하나씩 첨삭해줄게.</span></label>
  <textarea id="mine-${L.day}" rows="7" placeholder="1. 私(わたし)は…"></textarea>
  <button class="btn" id="copyMine">복사하기</button><span class="hint" id="copyMsg"></span></div></div>`));

app.innerHTML = `
<header class="hero" id="top"><div class="hero-in">
  <div><div class="badge"><small>DAY</small><b>${pad(L.day)}</b></div>
    <h1>${esc(L.topic)}</h1><p class="goal">${esc(L.goal)}</p><p class="date">${esc(L.date)} · ${esc(L.level)}</p>
    <label class="pick">지난 수업 <select id="daySel" aria-label="수업 고르기">${LIST.slice().reverse().map(x => `<option value="${x.day}"${x.day === L.day ? ' selected' : ''}>${x.day}일차 · ${esc(x.topic)}</option>`).join('')}</select></label>
    <dl class="stats">${[['단어', W.length], ['표현', X.length], ['문법', G.length], ['문제', qTotal + (L.writing || []).length]].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl></div>
  <figure class="sign"><div class="eki">${spk(H.jp)}
    <p class="eki-jp jp">${ruby(H.jp)}</p><p class="eki-pron">${esc(H.ko)}</p>
    <div class="eki-bar">${esc(H.mean)}</div>
    <div class="eki-next">${dayLink(L.day - 1, '◀ ' + esc(L.prev))}${dayLink(L.day + 1, esc(L.next) + ' ▶')}</div></div>
    <div class="legs"><i></i><i></i></div></figure>
</div></header>
<div class="bar"><div class="bar-in"><nav class="nav" aria-label="목차">${navs.join('')}</nav>
  <div class="tg"><button data-tg="furi">후리가나</button><button data-tg="pron">한글발음</button><button data-tg="mean">뜻</button><button id="rateBtn">속도 ${rate}</button></div></div></div>
${parts.join('')}
<footer class="band end"><div class="in"><div><h3>암기 팁</h3><p>${ruby(L.tip)}</p></div>
  <div class="nextsign"><p class="jp">${ruby(L.nextTitle || L.next)}</p><div>다음 역 · 내일 ${esc(L.next)}</div></div></div></footer>
<button class="fab" id="fab">${IC.ear}듣기 모드</button>
<div class="drive" id="drive" hidden role="dialog" aria-label="듣기 모드">
  <div class="dv-top"><span>듣기 모드</span><button class="dv-x" id="dvClose" aria-label="닫기">${IC.x}</button></div>
  <div class="seg" id="dvList"><button data-l="talk" class="on">표현·회화</button><button data-l="words">단어</button><button data-l="all">전체</button><button data-l="rev">복습(최근 3일)</button></div>
  <div class="dv-main"><p class="dv-tag" id="dvTag"></p><p class="dv-jp jp" id="dvJp"></p><p class="dv-pron" id="dvPron"></p><p class="dv-mean" id="dvMean"></p><p class="dv-phase" id="dvPhase">재생을 누르면 시작해</p></div>
  <div class="dv-prog"><i id="dvBar"></i></div>
  <div class="dv-ctl"><button id="dvPrev" aria-label="이전">${IC.prev}</button><button id="dvPlay" class="big" aria-label="재생">${IC.play}</button><button id="dvNext" aria-label="다음">${IC.next}</button></div>
  <div class="dv-sets"><div class="seg" id="dvRate"><span>속도</span>${[0.7, 0.85, 1].map(r => `<button data-r="${r}">${r}</button>`).join('')}</div>
    <div class="seg" id="dvGap"><span>따라 말할 시간</span>${[2, 3, 5].map(g => `<button data-g="${g}">${g}초</button>`).join('')}</div></div>
  <p class="dv-warn" id="dvWarn" hidden>이 기기에서 일본어 음성을 못 찾았어. 기기의 텍스트 음성 변환(TTS) 설정에서 일본어 음성을 추가하면 들려.</p>
  <p class="dv-note">일본어 → 한국어 뜻 → 따라 말하기 → 한 번 더. 운전 중엔 화면 말고 소리만! 출발 전에 재생 누르고 거치대에 두면 돼.</p>
</div>`;

/* ---------- 보기 설정 ---------- */
const prefs = Object.assign({furi: true, pron: true, mean: true}, store.get('jp-prefs', {}));
function applyPrefs() {
  for (const k of ['furi', 'pron', 'mean']) {
    document.body.classList.toggle('hide-' + k, !prefs[k]);
    const b = $(`[data-tg="${k}"]`); if (b) b.setAttribute('aria-pressed', String(!!prefs[k]));
  }
}
applyPrefs();
const RATES = [0.7, 0.85, 1];
function setRate(r) {
  rate = r; store.set('jp-rate', r);
  $('#rateBtn').textContent = '속도 ' + r;
  document.querySelectorAll('#dvRate button').forEach(b => b.classList.toggle('on', +b.dataset.r === r));
}
setRate(rate);

/* ---------- 듣기 모드 ---------- */
const P = {
  talk: [...X.map((x, i) => ({tag: `표현 ${i + 1}`, jp: x.jp, ko: x.ko, mean: x.mean})),
         ...DL.lines.map((l, i) => ({tag: `회화 ${i + 1} · ${l[0] === 'A' ? DL.a : DL.b}`, jp: l[1], ko: l[2], mean: l[3]}))],
  words: W.map((w, i) => ({tag: `단어 ${i + 1}`, jp: w.jp, ko: w.ko, mean: w.mean}))
};
P.all = [...P.words, ...X.map((x, i) => ({tag: `표현 ${i + 1}`, jp: x.jp, ko: x.ko, mean: x.mean})),
  ...G.flatMap((g, i) => g.ex.map(e => ({tag: `문법 ${i + 1} 예문`, jp: e[0], ko: e[1], mean: e[2]}))), ...P.talk.slice(X.length)];
async function loadRev() {
  if (P.rev) return;
  const days = LIST.filter(x => x.day <= L.day).slice(-3);
  const ls = await Promise.all(days.map(x => x.day === L.day ? L : getJSON(`lessons/${String(x.day).padStart(3, '0')}.json`).catch(() => null)));
  const items = [];
  ls.filter(Boolean).forEach(l => {
    (l.words || []).forEach(w => items.push({tag: `${l.day}일차 단어`, jp: w.jp, ko: w.ko, mean: w.mean}));
    (l.expressions || []).forEach(x => items.push({tag: `${l.day}일차 표현`, jp: x.jp, ko: x.ko, mean: x.mean}));
  });
  for (let i = items.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [items[i], items[j]] = [items[j], items[i]]; }
  P.rev = items;
}
async function pickList(key) {
  stopAll();
  document.querySelectorAll('#dvList button').forEach(b => b.classList.toggle('on', b.dataset.l === key));
  if (key === 'rev' && !P.rev) { phase('복습 목록 불러오는 중…'); await loadRev(); phase('재생을 누르면 시작해'); }
  D.key = key; D.i = 0; dShow();
}
const D = {key: 'talk', i: 0, playing: false, tok: 0, gap: store.get('jp-gap', 3)};
let wl = null;
async function lock() { try { wl = await navigator.wakeLock?.request('screen'); } catch (e) {} }
function unlock() { try { wl?.release(); } catch (e) {} wl = null; }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && D.playing) lock(); });
function dShow() {
  const list = P[D.key], it = list[Math.min(D.i, list.length - 1)];
  if (!it) return;
  $('#dvTag').textContent = `${it.tag} · ${Math.min(D.i, list.length - 1) + 1} / ${list.length}`;
  $('#dvJp').innerHTML = ruby(it.jp);
  $('#dvPron').textContent = it.ko;
  $('#dvMean').textContent = it.mean;
  $('#dvBar').style.width = ((Math.min(D.i, list.length - 1) + 1) / list.length * 100) + '%';
}
const phase = s => { $('#dvPhase').textContent = s; };
function playIcon() { const b = $('#dvPlay'); b.innerHTML = D.playing ? IC.pause : IC.play; b.setAttribute('aria-label', D.playing ? '일시정지' : '재생'); }
async function dRun() {
  const t = ++D.tok, alive = () => D.playing && t === D.tok, list = P[D.key];
  while (alive() && D.i < list.length) {
    dShow(); const it = list[D.i];
    phase('듣기'); await say(plain(it.jp)); if (!alive()) return;
    await wait(350); if (!alive()) return;
    phase('뜻'); await say(String(it.mean).replace(/[~～]/g, ''), 'ko'); if (!alive()) return;
    phase('따라 말해봐!'); await wait(D.gap * 1000); if (!alive()) return;
    phase('한 번 더'); await say(plain(it.jp)); if (!alive()) return;
    await wait(900); if (!alive()) return;
    D.i++;
  }
  if (alive()) { D.playing = false; D.i = 0; playIcon(); unlock(); phase('끝! 다시 들으려면 재생'); }
}
function dToggle() {
  if (D.playing) { D.playing = false; stopAll(); playIcon(); unlock(); phase('일시정지'); }
  else { D.playing = true; playIcon(); lock(); dRun(); }
}
function dMove(step) {
  const list = P[D.key];
  D.i = Math.max(0, Math.min(list.length - 1, D.i + step));
  stopAll(); dShow();
  if (D.playing) dRun(); else phase('');
}
function setGap(g) { D.gap = g; store.set('jp-gap', g); document.querySelectorAll('#dvGap button').forEach(b => b.classList.toggle('on', +b.dataset.g === g)); }
setGap(D.gap);
function warnVoice() { const w = $('#dvWarn'); if (w) w.hidden = !(!hasTTS || (voices.length && !voices.some(v => (v.lang || '').toLowerCase().startsWith('ja')))); }
warnVoice();

/* ---------- 클릭 처리 ---------- */
document.addEventListener('click', e => {
  const t = e.target;
  const say1 = t.closest('[data-say]');
  if (say1) { stopAll(); say(say1.dataset.say); return; }
  const peek = t.closest('.pron,.mean');
  if (peek && (document.body.classList.contains('hide-pron') || document.body.classList.contains('hide-mean'))) { peek.classList.toggle('peek'); }
  const tg = t.closest('[data-tg]');
  if (tg) { const k = tg.dataset.tg; prefs[k] = !prefs[k]; store.set('jp-prefs', prefs); document.querySelectorAll('.peek').forEach(p => p.classList.remove('peek')); applyPrefs(); return; }
  if (t.closest('#rateBtn')) { setRate(RATES[(RATES.indexOf(rate) + 1) % RATES.length]); return; }
  const opt = t.closest('.opt');
  if (opt) {
    const q = opt.closest('.q'); if (q.classList.contains('done')) return;
    q.classList.add('done');
    const a = +q.dataset.a, j = +opt.dataset.j, key = q.dataset.key;
    const src = key[0] === 'r' ? R[+key.slice(1)] : (+key.slice(1) < Q.length ? Q[+key.slice(1)] : L.reading.q);
    q.querySelectorAll('.opt').forEach(b => { if (+b.dataset.j === a) b.classList.add('right'); });
    if (j !== a) opt.classList.add('wrong'); else q.dataset.ok = '1';
    const ans = q.querySelector('.ans'); ans.hidden = false;
    ans.innerHTML = `<b class="${j === a ? 'ok' : 'ng'}">${j === a ? '정답!' : `아쉬워 — 정답은 ${a + 1}번`}</b> ${ruby(src.ex || '')}`;
    const g = key[0] === 'r' ? 'r' : 'm';
    const box = $(`.score[data-g="${g}"]`);
    if (box) { const ok = document.querySelectorAll(`.q[data-key^="${g}"][data-ok]`).length; box.firstChild.textContent = ok + ' '; }
    return;
  }
  if (t.closest('[data-reveal]')) { const m = t.closest('.wr').querySelector('.model'); m.hidden = !m.hidden; t.closest('[data-reveal]').textContent = m.hidden ? '모범답안 보기' : '모범답안 숨기기'; return; }
  if (t.closest('#readShow')) { const r = $('#rtext'); r.classList.toggle('closed'); t.closest('#readShow').textContent = r.classList.contains('closed') ? '발음·해석 보기' : '발음·해석 숨기기'; return; }
  if (t.closest('#playTalk')) {
    stopAll(); const my = seq;
    (async () => { for (const l of DL.lines) { if (my !== seq) return; await say(plain(l[1])); if (my !== seq) return; await wait(500); } })();
    return;
  }
  if (t.closest('#stopTalk')) { stopAll(); return; }
  if (t.closest('#copyMine')) {
    const v = $(`#mine-${L.day}`).value.trim(), msg = $('#copyMsg');
    if (!v) { msg.textContent = '먼저 문장을 써줘'; return; }
    const ok = () => { msg.textContent = '복사됐어! 채팅에 붙여넣어줘'; };
    const fail = () => { const ta = $(`#mine-${L.day}`); ta.focus(); ta.select(); msg.textContent = '자동 복사가 막혔어. 선택된 글을 길게 눌러 복사해줘'; };
    try { navigator.clipboard.writeText(`[${L.day}일차 숙제]\n` + v).then(ok, fail); } catch (er) { fail(); }
    return;
  }
  if (t.closest('#fab')) { $('#drive').hidden = false; document.body.style.overflow = 'hidden'; dShow(); return; }
  if (t.closest('#dvClose')) { D.playing = false; stopAll(); playIcon(); unlock(); $('#drive').hidden = true; document.body.style.overflow = ''; return; }
  if (t.closest('#dvPlay')) { dToggle(); return; }
  if (t.closest('#dvPrev')) { dMove(-1); return; }
  if (t.closest('#dvNext')) { dMove(1); return; }
  const lb = t.closest('#dvList button');
  if (lb) { const was = D.playing; D.playing = false; playIcon(); pickList(lb.dataset.l).then(() => { if (was) { D.playing = true; playIcon(); dRun(); } }); return; }
  const rb = t.closest('#dvRate button'); if (rb) { setRate(+rb.dataset.r); return; }
  const gb = t.closest('#dvGap button'); if (gb) { setGap(+gb.dataset.g); return; }
});

$('#daySel').addEventListener('change', e => { location.hash = 'd' + e.target.value; });
if (location.hash === '#review') { $('#drive').hidden = false; document.body.style.overflow = 'hidden'; pickList('rev'); }

/* ---------- 저장(내 기기에만) ---------- */
document.querySelectorAll('textarea[id], .hw input[id]').forEach(el => {
  const k = 'jp-' + el.id, v = store.get(k, null);
  if (v != null) { if (el.type === 'checkbox') el.checked = v; else el.value = v; }
  el.addEventListener(el.type === 'checkbox' ? 'change' : 'input', () => store.set(k, el.type === 'checkbox' ? el.checked : el.value));
});
}

/* ---------- 시작 ---------- */
const getJSON = u => fetch(u, {cache: 'no-store'}).then(r => { if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); });
async function boot() {
  try {
    const list = (await getJSON('lessons/index.json')).sort((a, b) => a.day - b.day);
    const m = location.hash.match(/^#d(\d+)$/);
    let day = m ? +m[1] : list[list.length - 1].day;
    if (!list.some(x => x.day === day)) day = list[list.length - 1].day;
    const L = await getJSON(`lessons/${String(day).padStart(3, '0')}.json`);
    render(L, list);
  } catch (e) {
    document.getElementById('app').innerHTML = `<div style="padding:40px 20px;font-size:17px">수업을 못 불러왔어. 인터넷 연결을 확인하고 다시 열어줘.<br><small style="color:#888">${esc0(e.message)}</small></div>`;
  }
}
window.addEventListener('hashchange', () => { if (/^#(d\d+|review)$/.test(location.hash)) location.reload(); });
boot();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
