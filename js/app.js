// 한 문제씩 푸는 게임 화면. 문제는 data/w*.js 의 window.QUIZ 에 있다.
// t:'mc' = 정답 하나, t:'multi' = 다지선다(정답 여러 개, a 는 배열)
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const shuf = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

const PARTS = [
  ['phys', '물리 & 천체', '1~5주차 · 우주론, 별, 상대론, 양자역학, 전자기력'],
  ['chem', '화학', '6~10주차 · 원자와 결합, 화학반응, 용액·산염기, 나노·고분자, 전기화학·반도체'],
  ['bio', '생명', '11~14주차 · 온실속의 생명, DNA, 미생물, 차세대 생명과학기술'],
];
const partName = p => (PARTS.find(x => x[0] === p) || [p, p])[1];

const CH = (window.QUIZ || []).slice().sort((x, y) => x.week - y.week);
const ALL = [];
for (const c of CH) for (const q of c.qs) ALL.push(Object.assign({ ch: c.short, part: c.part }, q));
const BY_ID = {};
for (const q of ALL) BY_ID[q.id] = q;
const MULTI = ALL.filter(q => q.t === 'multi');

// 묶음 스테이지는 전부 풀지 않고 주차마다 n문제씩 골고루 뽑는다.
// 아직 안 풀어 본 문제를 먼저 뽑아서, 여러 번 풀면 전체를 한 바퀴 돌게 한다.
function pickEven(pool, perWeek) {
  let out = [];
  for (const c of CH) {
    const qs = shuf(pool.filter(q => q.ch === c.short));
    const fresh = qs.filter(q => !save.seen[q.id]);
    const old = qs.filter(q => save.seen[q.id]);
    out = out.concat(fresh.concat(old).slice(0, perWeek));
  }
  return shuf(out);
}

// 시험 후기: 물리는 전부 "모두 고르시오" → 모의고사에서 물리는 다지선다만 뽑는다
const examPool = ALL.filter(q => q.part !== 'phys' || q.t === 'multi');
const partPool = p => examPool.filter(q => q.part === p);

// 스테이지: [id, 이름, 설명, 문제 만드는 함수, 종류(boss/part/wk/etc), 파트, 고정 문제 수(뽑는 스테이지만)]
// 모의고사는 물리·화학·생명이 비슷한 비중 (주차 수가 적은 생명은 주차마다 1문제 더)
const MOCK_PER = { phys: 3, chem: 3, bio: 4 };
const STAGES = [
  ['mock', '전체 실전 모의고사', '물리·화학·생명 비슷한 비중으로 주차마다 골고루 · 물리는 전부 "모두 고르시오"', () => {
    let out = [];
    for (const p of PARTS) out = out.concat(pickEven(partPool(p[0]), MOCK_PER[p[0]]));
    return shuf(out);
  }, 'boss', 'all', 15 + 15 + 16],
];
const PER_PART = { phys: 6, chem: 6, bio: 8 };
for (const p of PARTS) {
  const weeks = CH.filter(c => c.part === p[0]).length, per = PER_PART[p[0]];
  const note = p[0] === 'phys' ? ' · 시험처럼 전부 "모두 고르시오"' : '';
  STAGES.push([p[0], p[1] + ' 모의고사', `${p[2].split(' · ')[0]}에서 주차마다 ${per}문제씩 골고루 · 안 푼 문제 먼저${note}`, () => pickEven(partPool(p[0]), per), 'part', p[0], weeks * per]);
  for (const c of CH.filter(c => c.part === p[0])) {
    const nm = c.qs.filter(q => q.t === 'multi').length;
    STAGES.push([c.id, c.title, `객관식 ${c.qs.length - nm} · 다지선다 ${nm}`, () => shuf(ALL.filter(q => q.ch === c.short)), 'wk', p[0]]);
  }
}
STAGES.push(['jb', '기출 유형', '시험 후기에 나온 유형(학자↔이론, 빛의 근거, 몰질량·한계시약, 유전 방식…)만 · 전부 "모두 고르시오"', () => shuf(ALL.filter(q => q.jb)), 'etc', 'all']);
STAGES.push(['multi', '모두 고르시오 모의고사', '정답이 여러 개인 "모두 고르시오" 문제만, 주차마다 2문제씩 · 안 푼 문제 먼저', () => pickEven(MULTI, 2), 'etc', 'all', CH.length * 2]);
const stageOf = id => STAGES.find(s => s[0] === id);

const KEY = 'gsn-final-game-v1';
let save = { best: {}, wrong: [], seen: {} };
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { }
save.wrong = save.wrong.filter(id => BY_ID[id]);
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { } };

const GM = document.getElementById('p-game');
let st = null;

function card(s) {
  const [id, nm, d, make, kind, part, fixed] = s;
  const b = save.best[id];
  const n = fixed || make().length;
  const label = kind === 'boss' ? 'FINAL' : kind === 'part' ? 'PART' : kind === 'wk' ? 'STAGE' : 'BONUS';
  const cls = kind === 'boss' ? 'boss' : kind === 'part' ? 'part' : kind === 'wk' ? 'wk' : '';
  return `<button class="stage ${cls} p-${part}" data-s="${id}"><span class="n">${label} · ${n}문제</span><h3>${esc(nm)}</h3><span>${esc(d)}</span><span class="best"><span>${b ? `최고 ${b.right}/${b.n} 정답` : '아직 기록 없음'}</span><span class="rk">${b ? b.rank : '–'}</span></span></button>`;
}

function home() {
  st = null;
  let h = `<div class="stats"><span><b>${ALL.length}</b>문제</span><span><b>${MULTI.length}</b>다지선다</span><span><b>${ALL.filter(q => save.seen[q.id]).length}</b>푼 문제</span><span><b>${save.wrong.length}</b>오답노트</span></div>`;
  h += `<h2 class="sec">전체</h2><div class="grid">${STAGES.filter(s => s[4] === 'boss' || s[4] === 'etc').map(card).join('')}</div>`;
  for (const p of PARTS) {
    h += `<h2 class="sec p-${p[0]}" style="color:var(--pc)">${p[1]}<small>${esc(p[2].split(' · ')[0])}</small></h2>`;
    h += `<div class="grid">${STAGES.filter(s => s[5] === p[0]).map(card).join('')}</div>`;
  }
  h += `<p class="sub">객관식은 숫자 키(1~6)로 골라요. "모두 고르시오" 는 숫자 키로 여러 개 고른 뒤 Enter 로 채점 (정답을 전부, 정확히 골라야 정답). 보기 순서는 매번 바뀌어요.</p>`;
  GM.innerHTML = h;
}

function start(id, list) {
  const name = id === 'retry' ? '오답 다시 풀기' : stageOf(id)[1];
  st = { id, name, qs: list || stageOf(id)[3](), i: 0, score: 0, combo: 0, max: 0, right: 0, wrong: [], done: false, order: [], picked: [] };
  show();
  window.scrollTo(0, 0);
}

function tags(q) {
  let t = `<span class="qtag p-${q.part}">${esc(partName(q.part))}</span><span class="qtag ghost">${esc(q.ch)}</span>`;
  if (/^p\d/.test(q.src || '')) t += `<span class="qtag ghost">${esc(q.src)}</span>`;
  if (q.jb) t += '<span class="qtag jb">기출 유형</span>';
  if (q.t === 'multi') t += '<span class="qtag mul">모두 고르시오</span>';
  return t;
}

function show() {
  const q = st.qs[st.i];
  st.done = false;
  st.picked = [];
  st.order = shuf(q.o.map((_, k) => k));
  let body;
  if (q.t === 'multi') {
    body = `<p class="hint">시험처럼 정답이 몇 개인지는 안 알려 줘요 (2~3개). 모두 고른 뒤 채점하세요.</p>
    <div class="opts">${st.order.map((k, n) => `<button class="opt" data-m="${k}" aria-pressed="false"><kbd>${n + 1}</kbd><span class="ck"></span><span>${esc(q.o[k])}</span></button>`).join('')}</div>
    <div class="row"><button class="btn" id="grade">채점 ↵</button></div>`;
  } else {
    body = `<div class="opts">${st.order.map((k, n) => `<button class="opt" data-k="${k}"><kbd>${n + 1}</kbd><span>${esc(q.o[k])}</span></button>`).join('')}</div>`;
  }
  GM.innerHTML = `<div class="hud"><span><b>${st.score}</b>점</span><span>콤보 <b>${st.combo}</b></span><span class="sub">${esc(st.name)} · ${st.i + 1}/${st.qs.length}</span><span class="quit"><button class="btn ghost sm" id="home">그만하기</button></span></div>
  <div class="bar"><i style="width:${st.i / st.qs.length * 100}%"></i></div>
  <div class="box" id="card"><div class="tags">${tags(q)}</div><p class="q">${esc(q.q)}</p>${body}<div class="fb" id="fb"></div></div>`;
}

function pickOpt(k) {
  if (!st || st.done) return;
  const q = st.qs[st.i];
  GM.querySelectorAll('.opt').forEach(b => {
    b.disabled = true;
    const v = +b.dataset.k;
    b.classList.add(v === q.a ? 'right' : v === k ? 'wrong' : 'dim');
  });
  finish(k === q.a);
}

function toggle(k) {
  if (!st || st.done) return;
  const i = st.picked.indexOf(k);
  if (i >= 0) st.picked.splice(i, 1); else st.picked.push(k);
  const b = GM.querySelector(`.opt[data-m="${k}"]`);
  b.classList.toggle('pick', i < 0);
  b.setAttribute('aria-pressed', i < 0);
}

function gradeMulti() {
  if (!st || st.done) return;
  const q = st.qs[st.i];
  let ok = st.picked.length === q.a.length;
  for (const k of st.picked) if (!q.a.includes(k)) ok = false;
  GM.querySelectorAll('.opt').forEach(b => {
    b.disabled = true;
    const v = +b.dataset.m, isAns = q.a.includes(v), mine = st.picked.includes(v);
    b.classList.remove('pick');
    if (isAns && mine) { b.classList.add('right'); b.insertAdjacentHTML('beforeend', '<span class="mk">정답</span>'); }
    else if (isAns) { b.classList.add('miss'); b.insertAdjacentHTML('beforeend', '<span class="mk">놓침</span>'); }
    else if (mine) { b.classList.add('wrong'); b.insertAdjacentHTML('beforeend', '<span class="mk">오답</span>'); }
    else b.classList.add('dim');
  });
  document.getElementById('grade').disabled = true;
  finish(ok);
}

function answerText(q) {
  if (q.t === 'multi') return q.a.map(k => esc(q.o[k])).join(' · ');
  return esc(q.o[q.a]);
}

function finish(ok) {
  st.done = true;
  const q = st.qs[st.i];
  save.seen[q.id] = 1;
  if (ok) {
    st.combo++; st.max = Math.max(st.max, st.combo); st.right++;
    st.score += (q.t === 'multi' ? 150 : 100) + Math.min(st.combo - 1, 9) * 20;
    save.wrong = save.wrong.filter(id => id !== q.id);
  } else {
    st.combo = 0; st.wrong.push(q);
    if (!save.wrong.includes(q.id)) save.wrong.unshift(q.id);
  }
  store();
  const hb = GM.querySelectorAll('.hud b');
  hb[0].textContent = st.score; hb[1].textContent = st.combo;
  const cd = document.getElementById('card');
  cd.classList.remove('shake', 'pop'); void cd.offsetWidth; cd.classList.add(ok ? 'pop' : 'shake');
  const last = st.i === st.qs.length - 1, fb = document.getElementById('fb');
  fb.innerHTML = `<span class="stamp ${ok ? 'ok' : 'no'}">${ok ? '정답!' : '땡!'}</span>${ok && st.combo > 1 ? `<span class="combo">${st.combo} COMBO</span>` : ''}
   ${!ok ? `<p class="right-ans">정답: <b>${answerText(q)}</b></p>` : ''}
   <div class="why">${esc(q.e || '')}</div>
   <div class="row"><button class="btn" id="next">${last ? '결과 보기' : '다음 문제'} ↵</button></div>`;
  fb.classList.add('on');
  document.getElementById('next').focus({ preventScroll: true });
  fb.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
}

function next() {
  if (!st || !st.done) return;
  if (st.i === st.qs.length - 1) return result();
  st.i++; show(); window.scrollTo(0, 0);
}

function result() {
  const n = st.qs.length, pct = Math.round(st.right / n * 100);
  const rank = pct >= 90 ? 'S' : pct >= 75 ? 'A' : pct >= 60 ? 'B' : 'C';
  if (stageOf(st.id)) {
    const b = save.best[st.id];
    if (!b || st.right / n > b.right / b.n) save.best[st.id] = { right: st.right, n, rank };
  }
  store();
  GM.innerHTML = `<div class="box res"><p class="rank">${rank}</p><div><h2 class="h2" style="margin:0 0 6px">${esc(st.name)} 결과</h2>
   <p>정답 ${st.right}/${n} (${pct}%) · 점수 ${st.score} · 최대 콤보 ${st.max}</p>
   <div class="row">${st.id !== 'retry' ? `<button class="btn" data-s="${st.id}">다시 풀기</button>` : ''}${st.wrong.length ? '<button class="btn ghost" id="redo">이번 오답만 다시</button>' : ''}<button class="btn ghost" id="home">처음으로</button></div></div></div>
   ${st.wrong.length ? `<h2 class="h2">이번에 틀린 문제</h2><ul class="wl">${st.wrong.map(wli).join('')}</ul>` : ''}`;
  window.scrollTo(0, 0);
}

const wli = q => `<li><div class="tags">${tags(q)}</div><div class="qq">${esc(q.q)}</div><div class="aa">정답: <b>${answerText(q)}</b></div><div class="why">${esc(q.e || '')}</div></li>`;

function wrongs() {
  const W = document.getElementById('p-wrongs');
  W.innerHTML = save.wrong.length
    ? `<div class="row" style="margin:0 0 14px"><button class="btn" id="wplay">오답 ${save.wrong.length}문제 다시 풀기</button><button class="btn ghost sm" id="wclear">비우기</button></div><ul class="wl">${save.wrong.map(id => wli(BY_ID[id])).join('')}</ul>`
    : '<div class="box"><h2 class="h2" style="margin:0">오답노트가 비어 있어요</h2><p class="sub">틀린 문제가 정답·해설과 함께 여기 모이고, 다시 맞히면 빠져요.</p></div>';
}

function tab(p) {
  document.querySelectorAll('.tab').forEach(t => t.setAttribute('aria-selected', t.dataset.p === p));
  document.querySelectorAll('.panel').forEach(x => x.classList.toggle('on', x.id === 'p-' + p));
  if (p === 'wrongs') wrongs();
  if (p === 'game' && !st) home();
}

let clearArmed = false;
document.addEventListener('click', e => {
  const t = e.target.closest('button');
  if (!t) return;
  if (t.classList.contains('tab')) return tab(t.dataset.p);
  if (t.dataset.s) return start(t.dataset.s);
  if (t.dataset.m !== undefined) return toggle(+t.dataset.m);
  if (t.dataset.k !== undefined) return pickOpt(+t.dataset.k);
  if (t.id === 'grade') return gradeMulti();
  if (t.id === 'next') return next();
  if (t.id === 'home') return home();
  if (t.id === 'redo') return start('retry', shuf(st.wrong));
  if (t.id === 'wplay') { tab('game'); return start('retry', shuf(save.wrong.map(id => BY_ID[id]))); }
  if (t.id === 'wclear') {
    if (!clearArmed) { clearArmed = true; t.textContent = '한 번 더 누르면 비워져요'; return; }
    clearArmed = false; save.wrong = []; store(); return wrongs();
  }
});

document.addEventListener('keydown', e => {
  if (!st || !GM.classList.contains('on') || e.ctrlKey || e.altKey || e.metaKey) return;
  const q = st.qs[st.i];
  if (st.done) {
    if (e.key === 'Enter' && document.activeElement.id !== 'next') { e.preventDefault(); next(); }
    return;
  }
  const n = +e.key;
  if (n >= 1 && n <= st.order.length) {
    if (q.t === 'multi') toggle(st.order[n - 1]); else pickOpt(st.order[n - 1]);
  }
  if (q.t === 'multi' && e.key === 'Enter') { e.preventDefault(); gradeMulti(); }
});

home();
