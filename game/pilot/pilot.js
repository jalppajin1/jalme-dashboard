// 게임에 매장 기능(이용 기록, 쿠폰)을 붙인다. 서버가 없거나 끊겨도 게임은 그대로 된다.
window.pilot = (() => {
  const K = 'jalppajin-pilot', mem = (() => { try { return JSON.parse(localStorage.getItem(K)) || {}; } catch { return {}; } })();
  const keep = () => { try { localStorage.setItem(K, JSON.stringify(mem)); } catch {} };
  const t = +new URLSearchParams(location.search).get('t'); if (Number.isInteger(t) && t > 0) { mem.t = t; mem.at = Date.now(); keep(); }
  const table = Date.now() - (mem.at || 0) < 3 * 36e5 ? mem.t : undefined; // QR을 찍고 3시간까지만 그 테이블로 본다
  let info = null, rk = null, won = false, passed = 0, asking = false, retry = 0, last = 0, started = Promise.resolve();
  const post = async (path, body) => { const r = await fetch('/api/' + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ table, ...body }), keepalive: true }); return r.json(); };
  const ready = post('event', { kind: 'open' }).then(v => { if (v.goal) info = v; if (v.rank) { rk = v.rank; ranks(); } paint(); }).catch(() => {});
  const dot = d => d.slice(5).replace('-', '월 ').replace(/^0/, '').replace(/월 0/, '월 ') + '일';

  const box = document.createElement('div'); box.id = 'coupon'; document.querySelector('#over .card').insertBefore(box, document.getElementById('go'));
  function paint() {
    box.replaceChildren(); const c = info?.coupon; box.hidden = !c && !info?.offer; if (box.hidden) return;
    const add = (tag, text, cls) => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; box.append(e); };
    if (!c && last && last < info.goal) { add('b', `${info.menu} 쿠폰까지 ${(info.goal - last).toLocaleString('ko-KR')}점 남았어요!`); return; }
    if (!c) { add('b', `${info.goal.toLocaleString('ko-KR')}점 넘으면 ${info.menu} 쿠폰`); return; }
    box.className = c.used ? 'used' : 'have'; add('b', c.menu + (c.trial ? ' 연습용 쿠폰' : ' 쿠폰')); add('strong', c.code);
    add('small', c.used ? '사용한 쿠폰이에요.' : `${dot(c.from)}부터 ${dot(c.to)}까지, 서촌본점에서 식사 주문 시 테이블당 1장. 이 화면을 캡처해 두세요.`);
  }
  // ---------- 랭킹 ----------
  const fmt = n => n.toLocaleString('ko-KR'), $ = id => document.getElementById(id), el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
  const rbox = el('div'); rbox.id = 'rankbox'; rbox.hidden = true; rbox.setAttribute('role', 'status'); $('coupon').before(rbox);
  const btn = el('button', '랭킹 보기'); btn.id = 'rankbtn'; btn.hidden = true; $('alt').after(btn);
  const list = (b, top) => { const u = el('ol', null, 'rank'); let prev = 0; for (const x of b.rows.filter(x => x.n <= top || x.me)) { if (x.n > prev + 1) u.append(el('li', '⋯', 'gap')); prev = x.n; const li = el('li', null, x.me ? 'me' : ''); li.append(el('span', x.n + '등'), el('span', x.name), el('span', fmt(x.score))); u.append(li); } return u; };
  function gift() { const g = rk.gift, d = el('div', null, 'prize' + (g.used ? ' used' : '')); d.append(el('b', (won ? '매장 최고 기록! ' : '최고 기록 선물 ') + g.menu + (g.trial ? ' (연습용)' : '')), el('strong', g.code), el('small', g.used ? '사용한 선물이에요.' : `${dot(g.from)}부터 ${dot(g.to)}까지, 서촌본점 식사 주문 시. 화면을 캡처해 두세요.`)); return d; }
  function ranks() { // 첫 화면은 넘을 기록만, 끝난 화면은 내 순위까지
    rbox.replaceChildren(); btn.hidden = !rk; if (!rk) { rbox.hidden = true; return; } rbox.hidden = false; const me = rk.day.rows.find(x => x.me);
    if (last) { if (me) rbox.append(el('p', `오늘 ${me.n}등! ${rk.name}`, 'top'), list(rk.day, 3)); }
    else if (rk.day.rows[0]) rbox.append(el('p', `오늘 1등 ${rk.day.rows[0].name} ${fmt(rk.day.rows[0].score)}점`));
    if (rk.gift) rbox.append(gift()); else if (rk.prize) rbox.append(el('p', `매장 최고 기록 ${fmt(rk.record)}점을 깨면 ${rk.prize} 선물!`));
  }
  const sheet = el('div', null, 'sheet'); sheet.id = 'ranksheet'; sheet.hidden = true; document.body.append(sheet); let tab = 'day';
  function open() {
    const c = el('div', null, 'card'), tabs = el('div', null, 'tabs'), who = el('div', null, 'who'), re = el('button', '별명 바꾸기'), x = el('button', '닫기', 'big');
    for (const [k, t] of [['day', '오늘'], ['all', '전체']]) { const b = el('button', t); b.setAttribute('aria-pressed', tab === k); b.onclick = () => { tab = k; open(); }; tabs.append(b); }
    re.onclick = async () => { re.disabled = true; try { rk.name = (await post('name', {})).name; for (const b of [rk.day, rk.all]) for (const r of b.rows) if (r.me) r.name = rk.name; ranks(); } catch {} open(); };
    who.append(el('span', '내 별명 ' + rk.name), re); x.onclick = () => { sheet.hidden = true; btn.focus({ preventScroll: true }); };
    c.append(el('h1', '잘빠진 랭킹'), tabs, rk[tab].rows.length ? list(rk[tab], 10) : el('p', '아직 아무도 없어요. 첫 1등이 되어보세요!'), who, x); sheet.replaceChildren(c); sheet.hidden = false;
  }
  btn.onclick = async () => { open(); try { rk = await post('rank', {}); if (!sheet.hidden) open(); ranks(); } catch {} };
  function chase(n) { // 게임 중에 1등을 넘는 순간 알려준다
    if (!rk) return; const top = rk.day.rows[0]?.score || 0;
    if (passed < 2 && n > rk.record) { passed = 2; window.gameToast?.('매장 최고 기록!', '끝까지 버텨요'); } else if (!passed && top && n > top) { passed = 1; window.gameToast?.('오늘 1등!', '더 벌려봐요'); }
  }
  return {
    brag() { const m = rk?.day.rows.find(x => x.me); return m ? `\n오늘 랭킹 ${m.n}등, 이길 수 있어요?` : ''; },
    start() { last = passed = 0; won = false; ranks(); paint(); mem.run = crypto.randomUUID(); keep(); started = ready.then(() => post('event', { kind: 'start', run: mem.run })).catch(() => {}); },
    end(score) { last = score; rbox.hidden = true; paint(); if (mem.run) started.then(() => post('event', { kind: 'end', run: mem.run, score })).then(v => { if (v.rank && last === score) { rk = v.rank; won = v.won; ranks(); } }).catch(() => {}); this.score(score); },
    async score(n) {
      if (!last) chase(n);
      if (!info?.offer || info.coupon || asking || !mem.run || n < info.goal || Date.now() < retry) return;
      asking = true; try { await started; const v = await post('coupon', { run: mem.run, score: n }); if (v.coupon) { info.coupon = v.coupon; paint(); window.gameToast?.('쿠폰 도착!', '일시정지를 누르면 보여요'); } else retry = Date.now() + 15e3; } catch { retry = Date.now() + 15e3; } asking = false;
    },
  };
})();
