{
const $ = id => document.getElementById(id);
const W = 360, H = 580, TOP = 128, G = 1500, SUB = 8, KEY = 'jalppajin-merge-v2';
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const SHOPS = ['서촌본점', '서순라길점', '을지로점', '성신여대점', '신용산점', '합정점', '송리단길점', '전국 1등점'];
const limit = () => 3.2 - 1.9 * Math.min(1, (ROUND - S.time) / 100); // 놓아야 하는 시간(초). 3.2초에서 1.3초까지 줄어든다
const ROUND = 120, FEVER = 30; // 한 판 2분, 마지막 30초는 점수 2배
const wall = () => 60 * Math.max(0, Math.min(1, (ROUND - S.time - 8) / 97)); // 양쪽 벽이 8초부터 밀려와 1분 45초면 통 폭이 3분의 2가 된다
const PER_SHOP = 3; // 지점마다 받는 주문 수
const GUESTS = ['점심시간 직장인', '골목 산책하던 손님', '막국수 3대 단골', '여행 온 가족', '퇴근길 친구들', '비 오는 날 손님', '첫 데이트 커플', '해장하러 온 손님'];
const cv = $('cv'), g = cv.getContext('2d'), hero = new Image(); hero.src = 'banjuki.png';
const store = { get() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }, set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {} } };
const fmt = n => n.toLocaleString('ko-KR');

let S, best = 0, muted = false, mode = 'title', scale = 1, dpr = 1, aim = W / 2, wait = 0, picking = false, left = 5, warned = 9, fx = [], jolt = 0, combo = 0, comboT = 0, seen = 0, beat = 0;

// ---------- 상태 ----------
// 지점이 늘수록 작은 재료가 줄고 큰 재료가 자주 나온다
const roll = (level = 0) => { const k = Math.min(level, 6) / 6, w = [24 - 10 * k, 24 - 8 * k, 22, 18 + 8 * k, 12 + 10 * k]; let x = Math.random() * 100; return Math.max(0, w.findIndex(v => (x -= v) < 0)); };
const fresh = () => { const s = { balls: [], time: ROUND, score: 0, cur: 0, next: 1, level: 0, done: 0, served: 0, top: 0, shake: 1, pick: 1 }; s.order = makeOrder(s); return s; };
function makeOrder(s) {
  const hi = Math.min(4 + s.level, 8), lo = Math.max(2, hi - 3), a = lo + Math.floor(Math.random() * (hi - lo + 1));
  const items = [{ t: a, n: a < 4 ? 2 : 1, got: 0 }];
  if (s.done > 0) { let b; do b = 2 + Math.floor(Math.random() * (hi - 1)); while (b === a); items.push({ t: b, n: b < 4 ? 2 : 1, got: 0 }); }
  return { who: GUESTS[Math.floor(Math.random() * GUESTS.length)], items };
}
const ball = (t, x, y) => ({ t, x, y, vx: 0, vy: 0, a: 0, w: 0, r: TIERS[t].r, age: 0, over: 0 });
const snapshot = () => ({ best, muted, seen, run: mode === 'play' || mode === 'pause' ? { ...S, balls: S.balls.map(b => [b.t, Math.round(b.x), Math.round(b.y), +b.a.toFixed(2)]) } : null });
const save = () => store.set(snapshot());

// ---------- 물리 ----------
function physics(dt) {
  const B = S.balls, h = dt / SUB, L = wall();
  for (const b of B) { b.age += dt; b.r = TIERS[b.t].r * Math.min(1, .55 + b.age * 3); }
  for (let s = 0; s < SUB; s++) {
    for (const b of B) { b.vy += G * h; b.px = b.x; b.py = b.y; b.x += b.vx * h; b.y += b.vy * h; }
    const hits = [];
    for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
      const a = B[i], b = B[j]; if (a.dead || b.dead) continue;
      let dx = b.x - a.x, dy = b.y - a.y, R = a.r + b.r, d2 = dx * dx + dy * dy; if (d2 >= R * R) continue;
      if (a.t === b.t) { merge(a, b); continue; }
      const d = Math.sqrt(d2) || .01, ma = a.r * a.r, mb = b.r * b.r, p = (R - d) / (ma + mb); dx /= d; dy /= d;
      a.x -= dx * p * mb; a.y -= dy * p * mb; b.x += dx * p * ma; b.y += dy * p * ma; hits.push([a, b, dx, dy]);
    }
    for (const b of B) {
      b.x = Math.max(L + b.r, Math.min(W - L - b.r, b.x)); b.floor = b.y > H - b.r; if (b.floor) b.y = H - b.r;
      b.vx = (b.x - b.px) / h; b.vy = (b.y - b.py) / h;
      if (b.floor) { b.vx *= .985; b.w += (b.vx / b.r - b.w) * .3; }
      const v = Math.hypot(b.vx, b.vy); if (v > 900) { b.vx *= 900 / v; b.vy *= 900 / v; }
      b.w *= .995; b.a += b.w * h;
    }
    for (const [a, b, nx, ny] of hits) { // 맞닿은 면의 마찰
      const ma = a.r * a.r, mb = b.r * b.r, t = (b.vx - a.vx) * -ny + (b.vy - a.vy) * nx, k = t * .04 / (ma + mb);
      a.vx += -ny * k * mb; a.vy += nx * k * mb; b.vx -= -ny * k * ma; b.vy -= nx * k * ma;
      const n = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (n > 0) { const q = n * .3 / (ma + mb); a.vx += nx * q * mb; a.vy += ny * q * mb; b.vx -= nx * q * ma; b.vy -= ny * q * ma; }
      const spin = t / (a.r + b.r); a.w += (spin - a.w) * .02; b.w += (spin - b.w) * .02;
    }
    S.balls.push(...born); born = [];
  }
  S.balls = B.filter(b => !b.dead);
}
let born = [];
function merge(a, b) {
  a.dead = b.dead = true; const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, t = a.t + 1, last = t === TIERS.length;
  combo = comboT > 0 ? combo + 1 : 1; comboT = .9;
  const pts = last ? 3000 : t * (t + 1) * 5 * Math.min(combo, 5) * (S.time <= FEVER ? 2 : 1); S.score += pts;
  fx.push({ x, y, text: '+' + fmt(pts), t: 0 }); if (combo > 1) fx.push({ x, y: y - 26, text: combo + '연속!', t: 0, pop: 1 });
  for (let i = 0; i < 8 && !calm; i++) { const q = i * .785; fx.push({ x, y, vx: Math.cos(q) * (60 + a.r * 2), vy: Math.sin(q) * (60 + a.r * 2), t: 0, dot: 3 + a.r / 12 }); }
  tone(t, combo); if (navigator.vibrate) try { navigator.vibrate(12 + t * 3); } catch {}
  if (last) { toast('한상 두 번!', '+3,000점'); hud(); return; }
  const n = ball(t, x, Math.min(y, H - TIERS[t].r)); n.vx = (a.vx + b.vx) / 4; n.vy = (a.vy + b.vy) / 4; n.a = a.a; born.push(n);
  S.top = Math.max(S.top, t);
  if (t > seen) { seen = t; if (t > 4) toast(TIERS[t].name, '새 메뉴 완성!'); chain(); }
  for (const it of S.order.items) if (it.t === t && it.got < it.n) { it.got++; break; }
  if (S.order.items.every(i => i.got >= i.n)) serve();
  hud();
}
function serve() {
  const bonus = S.order.items.reduce((s, i) => s + (i.t + 1) * 40 * i.n, 0); S.score += bonus; S.served++; S.done++;
  const gift = S.served % 2 ? '' : S.served % 4 ? 'shake' : 'pick'; if (gift) S[gift] = Math.min(3, S[gift] + 1); // 아이템은 두 주문에 하나
  if (S.done >= PER_SHOP && S.level < SHOPS.length - 1) { S.level++; S.done = 0; toast(SHOPS[S.level] + ' 오픈!', '주문 보너스 +' + fmt(bonus)); }
  else { S.done %= PER_SHOP; toast('주문 완료!', '+' + fmt(bonus) + (gift ? ' · ' + (gift === 'shake' ? '흔들기' : '젓가락') + ' 충전' : '')); }
  S.order = makeOrder(S); jingle();
}

// ---------- 소리 ----------
let ac;
function beep(f, at = 0, len = .18, vol = .16, type = 'triangle') {
  if (muted || !ac) return; const o = ac.createOscillator(), v = ac.createGain(), t = ac.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(f, t); v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(v).connect(ac.destination); o.start(t); o.stop(t + len);
}
const SCALE = [0, 2, 4, 7, 9]; // 5음계
const note = n => 262 * 2 ** (Math.floor(n / 5) + SCALE[n % 5] / 12);
const tone = (t, c) => { beep(note(t + c), 0); beep(note(t + c + 2), .07); };
const jingle = () => [4, 6, 7, 9].forEach((n, i) => beep(note(n), .15 + i * .09, .25));
const wake = () => { try { ac ||= new (window.AudioContext || webkitAudioContext)(); if (ac.state === 'suspended') ac.resume().catch(() => {}); } catch {} };

// ---------- 조작 ----------
const clampAim = x => { const r = TIERS[S.cur].r + wall(); return Math.max(r, Math.min(W - r, x)); };
function drop() {
  if (mode !== 'play') return;
  if (wait > 0) { queued = true; return; } queued = false; // 빠른 연타도 놓치지 않게 하나는 기억
  aim = clampAim(aim); const b = ball(S.cur, aim, 98); b.age = 1; b.vy = 120; S.balls.push(b);
  combo = 0; S.cur = S.next; S.next = roll(S.level); wait = .4; left = limit(); warned = 9; beep(180, 0, .08, .12, 'sine'); hud(); save();
}
const mmss = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
function roundClock(dt) { // 5분이 다 되면 끝. 1분, 10초 남았을 때 알려준다
  const a = Math.ceil(S.time), b = Math.ceil(S.time -= dt); if (a === b) return false;
  $('time').textContent = mmss(S.time); $('clock').classList.toggle('hot', b <= FEVER); document.body.classList.toggle('fever', b <= FEVER);
  if (b === FEVER) { toast('막판 스퍼트!', '30초 동안 점수 2배'); jingle(); } else if (b % 30 === 0 && b > 0) rush(Math.min(4, 1 + (ROUND - b) / 30)); else if (b === 10) toast('10초 남았어요', '마지막 주문 서둘러요');
  if (b > 0 && b <= 10) beep(880, 0, .06, .1);
  if (b > 0) return false; finish(true); return true;
}
function tempo(dt) { // 시간이 갈수록 빨라지는 박자
  beat -= dt; if (beat > 0) return; const p = 1 - S.time / ROUND; beat = .62 - .36 * p; S.beat = (S.beat || 0) + 1;
  beep(S.beat % 2 ? 98 : 147, 0, .07, .07 + .05 * p); if (p > .4) beep(1400, beat / 2, .02, .02, 'square');
}
function rush(n) { // 30초마다 단체 손님이 와서 아무 재료나 우르르 떨어진다
  for (let i = 0; i < n; i++) { const t = 1 + Math.floor(Math.random() * 4), r = TIERS[t].r + wall(), b = ball(t, r + (W - 2 * r) * Math.random(), 60 - i * 70); b.age = .5; S.balls.push(b); }
  toast('단체 손님!', `재료 ${n}개가 쏟아지고 통도 좁아져요`); beep(200, 0, .3, .2, 'square'); beep(260, .15, .3, .2, 'square');
}
function countdown(dt) { // 시간이 다 되면 아무 데나 떨어진다
  left -= dt; const n = Math.ceil(left);
  if (left <= 2 && n < warned && n > 0) { warned = n; beep(700, 0, .07, .12, 'square'); }
  if (left > 0) return;
  aim = Math.random() * W; fx.push({ x: W / 2, y: TOP + 90, text: '시간 초과!', t: 0, pop: 1 }); beep(150, 0, .2, .18, 'square'); down = false; drop();
}
const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
let down = false, queued = false;
cv.addEventListener('pointerdown', e => {
  wake(); if (mode !== 'play') return; const [x, y] = pos(e);
  if (picking) {
    const b = S.balls.find(b => Math.hypot(b.x - x, b.y - y) < b.r + 6); setPick(false);
    if (b) { S.balls.splice(S.balls.indexOf(b), 1); S.pick--; fx.push({ x: b.x, y: b.y, text: '냠!', t: 0, pop: 1 }); beep(520, 0, .1); beep(390, .08, .12); hud(); save(); }
    return;
  }
  down = true; aim = x; try { cv.setPointerCapture(e.pointerId); } catch {}
});
cv.addEventListener('pointermove', e => { if (mode === 'play' && !picking && (down || e.pointerType === 'mouse')) aim = pos(e)[0]; });
cv.addEventListener('pointerup', () => { if (down) { down = false; drop(); } });
cv.addEventListener('pointercancel', () => down = false);
const keys = {};
addEventListener('keydown', e => {
  if (mode !== 'play' || (e.target.tagName === 'BUTTON' && e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { keys[e.key] = 1; e.preventDefault(); }
  if (e.key === ' ' || e.key === 'ArrowDown') { e.preventDefault(); if (!e.repeat) { wake(); drop(); } }
  if (e.key === 'Escape') picking ? setPick(false) : pause();
});
addEventListener('keyup', e => delete keys[e.key]);
const setPick = v => { picking = v; $('pick').classList.toggle('on', v); if (v) toast('집을 것을 눌러요', '젓가락으로 하나를 빼요'); };
$('pick').onclick = () => { wake(); if (S.pick && S.balls.length) setPick(!picking); };
$('shake').onclick = () => {
  wake(); if (!S.shake || !S.balls.length || mode !== 'play') return; S.shake--; jolt = .5;
  for (const b of S.balls) { b.vx += (Math.random() - .5) * 900; b.vy -= 250 + Math.random() * 350; b.over = 0; } beep(120, 0, .3, .2, 'square'); hud(); save();
};
$('mute').onclick = () => { muted = !muted; wake(); hud(); save(); };
$('menu').onclick = () => pause();

// ---------- 화면 ----------
const ICON = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
$('menu').innerHTML = ICON('<path d="M8 5v14M16 5v14"/>');
function hud() {
  if (S.score > best) best = S.score;
  $('score').textContent = fmt(S.score); $('time').textContent = mmss(S.time); $('clock').classList.toggle('hot', S.time <= FEVER); document.body.classList.toggle('fever', S.time <= FEVER && mode !== 'over'); if (mode === 'play') window.pilot?.score(S.score);
  $('mute').innerHTML = ICON('<path d="M4 9v6h4l5 4V5L8 9z"/>' + (muted ? '<path d="M17 9l5 6M22 9l-5 6"/>' : '<path d="M17 9q2 3 0 6M20 6q4 6 0 12"/>')); $('mute').ariaLabel = muted ? '소리 켜기' : '소리 끄기';
  $('shop').textContent = SHOPS[S.level]; $('dots').innerHTML = [0, 1, 2].map(i => `<i class="${i < S.done ? 'on' : ''}"></i>`).join('');
  $('who').textContent = S.order.who;
  $('items').replaceChildren(...S.order.items.map(i => { const s = document.createElement('span'); s.className = i.got >= i.n ? 'ok' : ''; s.title = TIERS[i.t].name; s.append(Art.icon(i.t), `${i.got}/${i.n}`); s.firstChild.setAttribute('aria-label', TIERS[i.t].name); return s; }));
  for (const k of ['shake', 'pick']) { $(k).disabled = !S[k]; $(k).querySelector('b').textContent = S[k]; }
  const n = $('nx').getContext('2d'); n.clearRect(0, 0, 96, 96); const px = 44 + S.next * 12; n.drawImage(Art.sprite(S.next, px), 48 - px / 2, 48 - px / 2);
}
function chain() {
  $('chain').replaceChildren(...TIERS.map((t, i) => { const d = document.createElement('div'), s = document.createElement('span'), v = Art.icon(i); if (i > Math.max(4, seen)) v.className = 'no'; s.textContent = i > Math.max(4, seen) ? '???' : t.name; d.title = s.textContent; d.append(v, s); return d; }));
}
let toastT; window.gameToast = (a, b) => toast(a, b);
function toast(a, b) { const t = $('toast'), s = document.createElement('small'); s.textContent = b; t.replaceChildren(a, s); t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 1300); }
function sheet({ face, title, msg, res, go, alt }) {
  $('face').src = face || 'banjuki.png'; $('face').classList.toggle('small', !!res); $('ttl').textContent = title; $('msg').textContent = msg; $('res').hidden = !res;
  if (res) $('res').replaceChildren(...res.map(([k, v]) => { const d = document.createElement('div'), t = document.createElement('dt'), w = document.createElement('dd'); t.textContent = k; w.textContent = v; d.append(t, w); return d; }));
  $('go').textContent = go[0]; $('go').onclick = () => { wake(); go[1](); }; $('alt').hidden = !alt; if (alt) { $('alt').textContent = alt[0]; $('alt').onclick = () => { wake(); alt[1](); }; }
  $('over').hidden = false; $('go').focus({ preventScroll: true });
}
function play() { mode = 'play'; $('over').hidden = true; down = queued = false; wait = .25; last = 0; hud(); cv.focus({ preventScroll: true }); }
function start() { window.pilot?.start(); S = fresh(); left = limit(); warned = 9; fx = []; combo = 0; aim = W / 2; setPick(false); play(); save(); }
function pause() { if (mode !== 'play') return; setPick(false); mode = 'pause'; save(); sheet({ title: '잠깐 쉬는 중', msg: '하던 판은 그대로 있어요.', go: ['이어하기', play], alt: ['처음부터 다시', start] }); }
function finish(timeUp) {
  mode = 'over'; document.body.classList.remove('fever'); window.pilot?.end(S.score); const record = S.score > 0 && S.score >= best; save(); [7, 5, 4, 2].forEach((n, i) => beep(note(n), i * .14, .3));
  const text = `잘빠진 합치기 ${fmt(S.score)}점!\n${SHOPS[S.level]}까지 열고 ${TIERS[S.top].name}까지 만들었어요.`;
  sheet({ face: 'cloud.png', title: record ? '최고 기록!' : timeUp ? '2분 영업 끝' : '통이 넘쳤어요', msg: `${SHOPS[S.level]}까지 열었어요. 내 최고 점수는 ${fmt(best)}점!`, res: [['점수', fmt(S.score)], ['받은 주문', S.served + '건'], ['최고 메뉴', TIERS[S.top].name]], go: ['한 판 더', start],
    alt: ['점수 자랑하기', async () => { const more = window.pilot?.brag?.() || '', url = /claude/.test(location.hostname) ? '' : '\n' + location.origin + (window.pilot ? '/' : location.pathname); if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ text: text + more + url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
      try { await navigator.clipboard.writeText(text + more + url); $('alt').textContent = '복사했어요'; } catch { $('alt').textContent = text; } }] });
}
function resize() {
  const r = $('stage').getBoundingClientRect(), k = Math.min(r.width / W, r.height / H); dpr = Math.min(devicePixelRatio || 1, 3);
  cv.style.width = W * k + 'px'; cv.style.height = H * k + 'px'; cv.width = Math.round(W * k * dpr); cv.height = Math.round(H * k * dpr); scale = cv.width / W; Art.clear();
  $('next').style.right = Math.max(0, (r.width - W * k) / 2) + 2 + 'px'; $('next').style.top = Math.max(0, (r.height - H * k) / 2) + 'px'; if (S) hud();
}
function put(t, x, y, r, a = 0) { const s = Art.sprite(t, TIERS[t].r * 2 * scale), k = r / TIERS[t].r, d = s.width / scale * k; g.save(); g.translate(x, y); g.rotate(a); g.drawImage(s, -d / 2, -d / 2, d, d); g.restore(); }
function render(now) {
  g.setTransform(scale, 0, 0, scale, 0, 0); g.clearRect(0, 0, W, H);
  if (jolt > 0 && !calm) g.translate(Math.sin(now / 18) * 5 * jolt, 0);
  // 메밀 반죽통. 처음 폭은 점선으로 남겨 얼마나 좁아졌는지 보인다
  const L = wall(), R = W - L;
  if (L > 3) { g.save(); g.setLineDash([4, 9]); g.lineWidth = 3; g.strokeStyle = '#b98a1c'; g.beginPath(); g.moveTo(2.5, TOP); g.lineTo(2.5, H - 4); g.moveTo(W - 2.5, TOP); g.lineTo(W - 2.5, H - 4); g.stroke(); g.restore(); }
  g.lineJoin = 'round'; g.strokeStyle = INK; g.fillStyle = '#fffcf5'; g.beginPath(); g.roundRect(L + 2, TOP, R - L - 4, H - TOP - 2, [0, 0, 26, 26]); g.fill();
  g.fillStyle = '#f1e6cd'; g.beginPath(); g.roundRect(L + 2, H - 60, R - L - 4, 58, [0, 0, 26, 26]); g.fill();
  const danger = S.balls.some(b => b.over > .4);
  g.save(); g.setLineDash([9, 9]); g.lineWidth = 3; g.strokeStyle = danger ? '#e05c14' : '#cfbb8e'; g.beginPath(); g.moveTo(L + 6, TOP + 2); g.lineTo(R - 6, TOP + 2); g.stroke(); g.restore();
  if (mode === 'play') {
    const x = clampAim(aim);
    if (hero.complete && hero.naturalWidth) { const h = 92, w = h * hero.width / hero.height, shiver = left < 2 && !calm ? Math.sin(now / 22) * 2.5 : 0, hx = Math.max(-4, Math.min(W - w - 52, x - w * .5)); g.drawImage(hero, hx + shiver, Math.sin(now / 420) * (calm ? 0 : 1.5), w, h); }
    if (wait <= 0) { g.save(); g.setLineDash([3, 10]); g.lineCap = 'round'; g.lineWidth = 3; g.strokeStyle = '#d9c391'; g.beginPath(); g.moveTo(x, 98); g.lineTo(x, H - 8); g.stroke(); g.restore(); put(S.cur, x, 98, TIERS[S.cur].r); }
    const p = Math.max(0, Math.min(1, left / limit())), hot = left < 2; // 남은 시간 막대
    g.fillStyle = '#fffcf5'; g.lineWidth = 3; g.strokeStyle = INK; g.beginPath(); g.roundRect(L + 12, TOP + 10, R - L - 24, 13, 7); g.fill();
    if (p > .02) { g.fillStyle = hot ? '#e05c14' : '#ffd650'; g.beginPath(); g.roundRect(L + 12, TOP + 10, (R - L - 24) * p, 13, 7); g.fill(); }
    g.beginPath(); g.roundRect(L + 12, TOP + 10, R - L - 24, 13, 7); g.stroke();
    if (hot && left > 0) { g.font = '44px Jua, sans-serif'; g.textAlign = 'center'; g.lineWidth = 7; g.strokeText(Math.ceil(left), W / 2, TOP + 72); g.fillStyle = '#ffd650'; g.fillText(Math.ceil(left), W / 2, TOP + 72); }
  }
  for (const b of S.balls) { put(b.t, b.x, b.y, b.r, b.a); if (picking) { g.lineWidth = 3; g.strokeStyle = '#e05c14'; g.setLineDash([6, 6]); g.beginPath(); g.arc(b.x, b.y, b.r + 2, 0, 7); g.stroke(); g.setLineDash([]); } }
  g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); g.moveTo(L + 2.5, TOP - 8); g.lineTo(L + 2.5, H - 28); g.arcTo(L + 2.5, H - 2.5, L + 28, H - 2.5, 26); g.lineTo(R - 28, H - 2.5); g.arcTo(R - 2.5, H - 2.5, R - 2.5, H - 28, 26); g.lineTo(R - 2.5, TOP - 8); g.stroke();
  g.textAlign = 'center';
  for (const f of fx) {
    g.globalAlpha = Math.max(0, 1 - f.t / .8);
    if (f.dot) { g.fillStyle = '#ffd650'; g.lineWidth = 2; g.beginPath(); g.arc(f.x + f.vx * f.t, f.y + f.vy * f.t, f.dot, 0, 7); g.fill(); g.stroke(); }
    else { g.font = `${f.pop ? 27 : 22}px Jua, sans-serif`; g.lineWidth = 6; g.strokeStyle = INK; const x = Math.max(45, Math.min(W - 45, f.x)), y = f.y - f.t * 45; g.strokeText(f.text, x, y); g.fillStyle = f.pop ? '#ffd650' : '#fff'; g.fillText(f.text, x, y); }
  }
  g.globalAlpha = 1;
}
function tick(dt) {
  wait -= dt; if (queued && wait <= 0) drop(); if (wait <= 0 && !picking) countdown(dt); if (roundClock(dt)) return; tempo(dt); comboT -= dt; jolt -= dt; if (keys.ArrowLeft) aim = clampAim(aim - 260 * dt); if (keys.ArrowRight) aim = clampAim(aim + 260 * dt);
  physics(dt); for (const f of fx) f.t += dt; fx = fx.filter(f => f.t < .8);
  for (const b of S.balls) { b.over = b.age > 1 && b.y - b.r < TOP ? b.over + dt : 0; if (b.over > 2) { finish(); return; } }
}
let last = 0, acc = 0;
function frame(now) {
  if (mode === 'play') { acc += Math.min(.05, last ? (now - last) / 1000 : 0); while (acc >= 1 / 60 && mode === 'play') { acc -= 1 / 60; tick(1 / 60); } } last = now;
  render(now); requestAnimationFrame(frame);
}
function boot(d) {
  const old = d && 'best' in d ? d : store.get(); best = old.best || 0; muted = !!old.muted; seen = old.seen || 0; S = fresh();
  if (old.run?.balls && old.run.order) { S = { ...S, ...old.run, balls: old.run.balls.map(([t, x, y, a]) => Object.assign(ball(t, x, y), { a, age: 1 })) }; mode = 'pause'; sheet({ title: '잘빠진 합치기', msg: `${SHOPS[S.level]}에서 하던 판이 있어요.`, go: ['이어하기', play], alt: ['처음부터 다시', start] }); }
  else $('go').onclick = () => { wake(); start(); };
  for (const [k, d] of [['shake', '<path d="M7 5h10v14H7zM3 9v6M21 9v6"/>'], ['pick', '<path d="M4 20L18 3M8 21L21 6"/>']]) $(k).querySelector('i').outerHTML = `<svg viewBox="0 0 24 24" width="24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true">${d}</svg>`;
  chain(); new ResizeObserver(resize).observe($('stage')); resize(); requestAnimationFrame(frame);
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); save(); } }); addEventListener('pagehide', save);
window.game = { get state() { return S; }, get mode() { return mode; }, tick, drop, aim: x => aim = x, get left() { return left; }, get lim() { return limit(); }, get wall() { return wall(); }, ready: () => wait = 0 }; // 자동 점검용
const hot = window.claude?.hot; hot?.snapshot?.(snapshot); hot?.ready ? hot.ready(boot) : boot(hot?.data);
}
