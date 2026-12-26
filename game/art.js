// 합치기 순서와 그림. 모든 그림은 반지름 100짜리 원 안에 그린다.
const INK = '#1b1b1b', DOUGH = '#fffaf3', HAT = '#f0cb3c';
const TIERS = [
  { name: '메밀씨', r: 15 },
  { name: '메밀꽃', r: 20 },
  { name: '메밀반죽', r: 28 },
  { name: '메밀왕만두', r: 36 },
  { name: '메밀전병', r: 44 },
  { name: '수육', r: 54 },
  { name: '물막국수', r: 65 },
  { name: '비빔막국수', r: 75 },
  { name: '들기름막국수', r: 87 },
  { name: '만두전골', r: 100 },
  { name: '잘빠진 한상', r: 115 },
];

const Art = (() => {
  let c, lw;
  const shape = (fill, w = lw) => { if (fill) { c.fillStyle = fill; c.fill(); } if (w) { c.lineWidth = w; c.stroke(); } };
  const oval = (x, y, rx, ry, fill, w, rot = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, 7); shape(fill, w); };
  const disc = (x, y, r, fill, w) => oval(x, y, r, r, fill, w);
  const line = (pts, w = lw, col = INK) => { c.beginPath(); c.moveTo(pts[0], pts[1]); pts.length === 4 ? c.lineTo(pts[2], pts[3]) : c.quadraticCurveTo(...pts.slice(2)); c.strokeStyle = col; c.lineWidth = w; c.stroke(); c.strokeStyle = INK; };
  const at = (x, y, s, rot, f) => { c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s); f(); c.restore(); };
  const shine = () => { c.save(); c.globalAlpha = .55; c.beginPath(); c.arc(0, 0, 80, 3.5, 4.4); c.strokeStyle = '#fff'; c.lineWidth = 9; c.stroke(); c.restore(); c.strokeStyle = INK; };

  // 반죽이 얼굴
  function face(x, y, s) {
    at(x, y, s, 0, () => {
      c.fillStyle = INK;
      c.beginPath(); c.ellipse(-26, -5, 6.5, 10, 0, 0, 7); c.fill();
      c.beginPath(); c.ellipse(26, -5, 6.5, 10, 0, 0, 7); c.fill();
      oval(0, 12, 10, 9, '#ffc92e', 7);
    });
  }
  function noodles(x, y, r, col, dark) {
    disc(x, y, r, col, lw * .7);
    c.save(); c.beginPath(); c.arc(x, y, r - lw * .3, 0, 7); c.clip();
    for (let i = 0; i < 6; i++) { c.beginPath(); c.ellipse(x - r * .15, y + r * .1, r * (.18 + i * .17), r * (.12 + i * .15), -.5, 0, 7); c.strokeStyle = dark; c.lineWidth = r * .055; c.stroke(); }
    c.strokeStyle = INK; c.restore();
  }
  function egg(x, y, s) { at(x, y, s, .3, () => { oval(0, 0, 24, 19, '#fff', lw * .7 / s); disc(1, 0, 10, '#ffb52e', 0); }); }
  function cucumber(x, y, rot) { at(x, y, 1, rot, () => { for (let i = -1; i < 2; i++) oval(i * 13, 0, 5, 20, '#8cc152', lw * .45); }); }
  function bowl(rim, soup) { disc(0, 0, 100 - lw / 2, rim); disc(0, 0, 80, soup, lw * .7); }
  function petals(n, d, r, col, w) { for (let i = 0; i < n; i++) { const a = i / n * 6.283 - 1.57; disc(Math.cos(a) * d, Math.sin(a) * d, r, col, w); } }
  function flower(x, y, s) { at(x, y, s, 0, () => { petals(5, 50, 38, '#fff', lw / s * .7); disc(0, 0, 24, '#f7b9c4', lw / s * .7); }); }
  function dumpling(x, y, s) {
    at(x, y, s, 0, () => {
      disc(0, 0, 92, '#e9dfcf', lw / s * .8);
      for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; line([Math.cos(a) * 82, Math.sin(a) * 82, Math.cos(a + .3) * 50, Math.sin(a + .3) * 50, Math.cos(a + .9) * 26, Math.sin(a + .9) * 26], lw / s * .5, '#8f7f6a'); }
      disc(0, 0, 20, '#d3c4ac', lw / s * .6);
    });
  }

  const draw = [
    () => { // 메밀씨: 세모난 알곡
      c.beginPath(); c.moveTo(0, -94); c.quadraticCurveTo(74, -66, 92, 34); c.quadraticCurveTo(66, 92, 0, 94); c.quadraticCurveTo(-66, 92, -92, 34); c.quadraticCurveTo(-74, -66, 0, -94); c.closePath(); shape('#7a5c43');
      line([0, -70, 34, -40, 40, 0], lw * .6, '#a98663');
      c.fillStyle = '#fff'; c.beginPath(); c.arc(-26, 18, 13, 0, 7); c.arc(26, 18, 13, 0, 7); c.fill();
      c.fillStyle = INK; c.beginPath(); c.arc(-24, 20, 7, 0, 7); c.arc(24, 20, 7, 0, 7); c.fill();
    },
    () => { petals(5, 52, 41, '#fff'); disc(0, 0, 40, '#f9c3cd'); face(0, 0, .8); },
    () => {
      disc(0, 0, 100 - lw / 2, DOUGH);
      const g = c.createLinearGradient(0, -100, 0, 0); g.addColorStop(0, '#b9afa6'); g.addColorStop(1, 'rgba(255,250,243,0)');
      disc(0, 0, 100 - lw, g, 0); face(0, 4, 1.25);
    },
    () => { // 메밀왕만두
      disc(0, 0, 100 - lw / 2, '#e9dfcf');
      for (let i = -2; i < 3; i++) line([i * 8, -72, i * 20, -58, i * 27, -34], lw * .55, '#8f7f6a');
      oval(0, -76, 20, 12, '#d3c4ac', lw * .7);
      c.fillStyle = '#f5b4a5'; c.beginPath(); c.ellipse(-54, 26, 13, 8, 0, 0, 7); c.ellipse(54, 26, 13, 8, 0, 0, 7); c.fill();
      face(0, 14, 1.15);
    },
    () => { // 메밀전병: 접시 위 세 줄
      disc(0, 0, 100 - lw / 2, '#fff'); disc(0, 0, 82, '#f3ead9', lw * .35);
      for (const y of [-40, 0, 40]) at(0, y, 1, -.18, () => {
        const w = y ? 50 : 60;
        c.beginPath(); c.roundRect(-w, -17, w * 2, 34, 17); shape('#b8a282', lw * .8);
        for (let i = -1; i < 2; i++) disc(i * 22 - 6, (i % 2) * 5, 4, '#8d7758', 0);
        oval(w - 6, 0, 10, 16, '#d9481c', lw * .7);
      });
    },
    () => { // 수육과 유자
      disc(0, 0, 100 - lw / 2, '#5d6b73'); disc(0, 0, 80, '#73838c', lw * .3);
      for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; at(Math.cos(a) * 45, Math.sin(a) * 45, 1, a, () => { oval(0, 0, 27, 24, '#f6d3bd', lw * .8); oval(-6, 0, 14, 14, '#c98a70', 0); }); }
      disc(0, 0, 25, '#ffd338', lw * .8); for (let i = 0; i < 6; i++) { const a = i * 1.047; line([0, 0, Math.cos(a) * 17, Math.sin(a) * 17], lw * .35, '#fff6cf'); }
    },
    () => { // 물막국수
      bowl('#f3f1ea', '#e6c98d'); noodles(0, 6, 54, '#a4917a', '#6f5e4b'); egg(-24, -30, 1.1); cucumber(28, -26, .5);
      for (const [x, y] of [[-60, 28], [58, 34], [-8, 70]]) { c.save(); c.translate(x, y); c.rotate(x); c.beginPath(); c.roundRect(-11, -11, 22, 22, 5); shape('#eaf7ff', lw * .5); c.restore(); }
      shine();
    },
    () => { // 비빔막국수
      bowl('#c9a56b', '#efe2c4'); noodles(0, 2, 66, '#a4917a', '#6f5e4b');
      c.beginPath(); c.moveTo(-42, 0); c.bezierCurveTo(-46, -46, 30, -52, 42, -10); c.bezierCurveTo(54, 26, 14, 24, 4, 38); c.bezierCurveTo(-14, 54, -40, 34, -42, 0); shape('#d83a1b', lw * .7);
      egg(-6, -10, 1.15); cucumber(40, 34, -.7); for (const [x, y] of [[-22, 20], [18, 14], [24, -26], [-24, -26]]) oval(x, y, 4, 2.6, '#fff0c2', 0, x);
    },
    () => { // 들기름막국수
      bowl('#2f2b29', '#4a4340'); noodles(0, 0, 68, '#b39a76', '#7d6748');
      c.beginPath(); for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283, r = i % 2 ? 40 : 30; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); shape('#27382c', lw * .6);
      for (let i = 0; i < 11; i++) oval(Math.cos(i * 2.4) * (8 + i * 2.2), Math.sin(i * 2.4) * (8 + i * 2.2), 4.2, 2.8, '#ffe9b0', 0, i);
      for (let i = 0; i < 8; i++) { const a = i * .785 + .3; oval(Math.cos(a) * 55, Math.sin(a) * 55, 4, 2.6, '#fff0c2', 0, a); } shine();
    },
    () => { // 메밀꽃 만두전골
      for (const s of [-1, 1]) { c.beginPath(); c.roundRect(s * 88 - 12, -22, 24, 44, 9); shape('#b98a2f', lw); }
      disc(0, 0, 91, '#e3b04b'); disc(0, 0, 75, '#f1d9a0', lw * .7);
      for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 - 1.57; dumpling(Math.cos(a) * 46, Math.sin(a) * 46, .25); }
      for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 - .94; at(Math.cos(a) * 57, Math.sin(a) * 57, 1, a + 1.57, () => i % 2 ? oval(0, 0, 9, 13, '#7fae4b', lw * .5) : (oval(0, 0, 14, 9, '#a9744a', lw * .5), line([-5, 0, 5, 0], lw * .3, '#fff'))); }
      flower(0, 0, .27);
    },
    () => { // 잘빠진 한상: 앞 음식을 모두 올린 소반
      disc(0, 0, 100 - lw / 2, '#8a5432'); disc(0, 0, 84, '#a86b41', lw * .45);
      const put = (i, x, y, s) => at(x, y, s, 0, () => { const k = lw; lw = k / s * .62; draw[i](); lw = k; });
      put(6, -2, 28, .42); put(7, -41, -25, .33); put(5, 30, -39, .32); put(4, 58, 14, .22); put(3, -57, 27, .18); put(1, -6, -62, .16);
    },
  ];
  const cache = {};
  function sprite(i, px) { // px: 그림 한 변의 실제 픽셀
    px = Math.ceil(px); const k = i + ':' + px; if (cache[k]) return cache[k];
    const v = document.createElement('canvas'); v.width = v.height = px + 4;
    c = v.getContext('2d'); c.translate(px / 2 + 2, px / 2 + 2); c.scale(px / 200, px / 200);
    c.lineJoin = c.lineCap = 'round'; c.strokeStyle = INK; lw = Math.max(7, Math.min(17, 3.4 / TIERS[i].r * 100)); draw[i]();
    return cache[k] = v;
  }
  function icon(i, px = 96) { const v = document.createElement('canvas'); v.width = v.height = px; v.getContext('2d').drawImage(sprite(i, px - 4), 0, 0); return v; }
  return { sprite, icon, clear() { for (const k in cache) delete cache[k]; } };
})();
