// 게임에 매장 기능(이용 기록, 쿠폰)을 붙인다. 서버가 없거나 끊겨도 게임은 그대로 된다.
window.pilot = (() => {
  const K = 'jalppajin-pilot', mem = (() => { try { return JSON.parse(localStorage.getItem(K)) || {}; } catch { return {}; } })();
  const keep = () => { try { localStorage.setItem(K, JSON.stringify(mem)); } catch {} };
  const t = +new URLSearchParams(location.search).get('t'); if (Number.isInteger(t) && t > 0) { mem.t = t; mem.at = Date.now(); keep(); }
  const table = Date.now() - (mem.at || 0) < 3 * 36e5 ? mem.t : undefined; // QR을 찍고 3시간까지만 그 테이블로 본다
  let info = null, asking = false, retry = 0, last = 0, started = Promise.resolve();
  const post = async (path, body) => { const r = await fetch('/api/' + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ table, ...body }), keepalive: true }); return r.json(); };
  const ready = post('event', { kind: 'open' }).then(v => { if (v.goal) info = v; paint(); }).catch(() => {});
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
  return {
    start() { last = 0; paint(); mem.run = crypto.randomUUID(); keep(); started = ready.then(() => post('event', { kind: 'start', run: mem.run })).catch(() => {}); },
    end(score) { last = score; paint(); if (mem.run) post('event', { kind: 'end', run: mem.run, score }).catch(() => {}); this.score(score); },
    async score(n) {
      if (!info?.offer || info.coupon || asking || !mem.run || n < info.goal || Date.now() < retry) return;
      asking = true; try { await started; const v = await post('coupon', { run: mem.run, score: n }); if (v.coupon) { info.coupon = v.coupon; paint(); window.gameToast?.('쿠폰 도착!', '일시정지를 누르면 보여요'); } else retry = Date.now() + 15e3; } catch { retry = Date.now() + 15e3; } asking = false;
    },
  };
})();
