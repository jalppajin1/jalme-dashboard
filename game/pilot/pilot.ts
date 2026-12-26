// 매장 테스트용 서버. "/"는 게임, "/staff"는 쿠폰 확인, "/report"는 결과표.
// 직원·대표 열쇠는 길고 무작위라 해시만 둔다. 열쇠 자체는 저장소에 넣지 않는다.
type Row = Record<string, string | number | null>;
type Stmt = { bind(...v: unknown[]): Stmt; first<T = Row>(): Promise<T | null>; all<T = Row>(): Promise<{ results: T[] }>; run(): Promise<{ meta: { changes: number } }> };
type DB = { prepare(sql: string): Stmt };
export type Pages = { game: string; staff: string; report: string };

const KEYS = { staff: "__STAFF_HASH__", owner: "__OWNER_HASH__" };
const DAYS = 14; // 테스트 기간이자 쿠폰 사용 기간
const DAY = 864e5;
const DEFAULTS = { menu: "메밀왕만두", goal: "15000", cap: "200", prize: "메밀전병", base: "25000", start: "0", stop: "0", teams: "0" };
type Settings = typeof DEFAULTS;

const kst = (ts: number) => new Date(ts + 9 * 36e5).toISOString().slice(0, 10);
const json = (v: unknown, status = 200, cookie?: string) =>
  new Response(JSON.stringify(v), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...(cookie ? { "set-cookie": cookie } : {}) } });
const html = (body: string, secret = false) =>
  new Response(body, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", ...(secret ? { "x-robots-tag": "noindex" } : {}) } });

async function sha(s: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function role(request: Request) {
  const h = await sha(request.headers.get("x-key") ?? "");
  return h === KEYS.owner ? "owner" : h === KEYS.staff ? "staff" : null;
}
async function settings(db: DB): Promise<Settings> {
  const { results } = await db.prepare("SELECT k, v FROM settings").all<{ k: string; v: string }>();
  return { ...DEFAULTS, ...Object.fromEntries(results.map((r) => [r.k, r.v])) };
}
function phase(s: Settings, now: number) {
  const start = +s.start, end = +s.stop || start + DAYS * DAY;
  return !start || now < start ? "trial" : now < end ? "live" : "done";
}
const tableOf = (v: unknown) => (Number.isInteger(v) && (v as number) > 0 && (v as number) < 100 ? (v as number) : null);
// 별명은 정해진 말에서만 뽑는다. 이름이나 나쁜 말이 랭킹에 오르지 않게 하려는 것
const ADJ = ["배고픈", "춤추는", "졸린", "용감한", "수줍은", "신난", "느긋한", "번개 같은", "쫄깃한", "고소한", "씩씩한", "엉뚱한", "행복한", "날쌘", "든든한", "새콤한", "매콤한", "시원한", "바삭한", "통통한"];
const NOUN = ["반죽이", "메밀씨", "메밀꽃", "왕만두", "메밀전병", "수육", "물막국수", "비빔막국수", "들기름막국수", "만두전골", "젓가락", "면발", "육수", "계란지단", "겉절이", "밀짚모자"];
const pick = (a: string[]) => a[crypto.getRandomValues(new Uint32Array(1))[0] % a.length];
// 사람이 낼 수 있는 속도를 넘는 점수는 랭킹과 쿠폰에서 뺀다
const plausible = (score: number, ms: number) => ms >= 2e4 && score <= 4000 + (ms / 1000) * 400;
async function board(db: DB, uid: string, trial: number, day: string | null) {
  const where = day ? "trial = ?1 AND day = ?2" : "trial = ?1 AND ?2 IS NULL";
  const best = `SELECT s.uid, MAX(s.score) score, MIN(s.ts) ts FROM scores s WHERE ${where} GROUP BY s.uid`;
  const { results } = await db.prepare(`WITH b AS (${best}), r AS (SELECT *, ROW_NUMBER() OVER (ORDER BY score DESC, ts) n FROM b) SELECT r.n, r.score, p.name, r.uid = ?3 me, (SELECT COUNT(*) FROM b) total FROM r LEFT JOIN players p ON p.uid = r.uid WHERE r.n <= 10 OR r.uid = ?3 ORDER BY r.n`).bind(trial, day, uid).all();
  return { total: (results[0]?.total as number) ?? 0, rows: results.map((x) => ({ n: x.n, score: x.score, name: x.name ?? "반죽이", me: !!x.me })) };
}
const RUN = /^[0-9a-f-]{36}$/;
const CHARS = "ACDEFGHJKMNPQRTUVWXY34679"; // 헷갈리는 글자는 뺐다
const newCode = () => [...crypto.getRandomValues(new Uint8Array(6))].map((b) => CHARS[b % CHARS.length]).join("");
const view = (c: Row | null) => c && { code: c.code, menu: c.menu, from: c.from_day, to: c.to_day, used: !!c.used_at, trial: !!c.trial };

export async function pilot(request: Request, db: DB | undefined, pages: Pages): Promise<Response | null> {
  const url = new URL(request.url), path = url.pathname, now = Date.now(), today = kst(now);
  if (path === "/") return html(pages.game);
  if (path === "/staff") return html(pages.staff, true);
  if (path === "/report") return html(pages.report, true);
  if (path === "/robots.txt") return new Response("User-agent: *\nDisallow: /staff\nDisallow: /report\n");
  if (!path.startsWith("/api/")) return null;
  if (!db) return json({ error: "저장소가 준비되지 않았어요." }, 503);

  let body: Record<string, unknown> = {};
  if (request.method === "POST") {
    if (+(request.headers.get("content-length") ?? 0) > 2000) return json({ error: "too_large" }, 413);
    try { const v = await request.json(); if (v && typeof v === "object") body = v as Record<string, unknown>; } catch { return json({ error: "bad_json" }, 400); }
  }
  const s = await settings(db), stage = phase(s, now);

  // ---------- 손님 ----------
  if (["/api/event", "/api/coupon", "/api/rank", "/api/name"].includes(path)) {
    if (request.method !== "POST") return json({ error: "method" }, 405);
    const got = /(?:^|;\s*)uid=([0-9a-f-]{36})/.exec(request.headers.get("cookie") ?? "")?.[1];
    const uid = got ?? crypto.randomUUID();
    const cookie = `uid=${uid}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=7776000`;
    const trial = stage === "trial" ? 1 : 0, run = typeof body.run === "string" && RUN.test(body.run) ? body.run : null;
    const score = Number.isFinite(body.score) ? Math.max(0, Math.min(5e6, Math.round(body.score as number))) : 0;
    const mine = () => db.prepare("SELECT * FROM coupons WHERE uid = ? AND trial = ?").bind(uid, trial).first();

    const myPrize = () => db.prepare("SELECT * FROM prizes WHERE uid = ? AND trial = ?").bind(uid, trial).first();
    const record = async () => Math.max(+s.base, (await db.prepare("SELECT MAX(score) n FROM scores WHERE trial = ?").bind(trial).first<{ n: number | null }>())?.n ?? 0);
    const ranks = async () => {
      const [day, all, me, rec, gift, given] = await Promise.all([board(db, uid, trial, today), board(db, uid, trial, null), db.prepare("SELECT name FROM players WHERE uid = ?").bind(uid).first(), record(), myPrize(),
        db.prepare("SELECT COUNT(*) n FROM prizes WHERE trial = ? AND day = ?").bind(trial, today).first<{ n: number }>()]);
      return { day, all, name: me?.name ?? null, record: rec, gift: view(gift), prize: s.prize && stage !== "done" && !gift && !given?.n ? s.prize : "" };
    };
    if (path === "/api/rank") return json(await ranks(), 200, cookie);
    if (path === "/api/name") {
      const name = `${pick(ADJ)} ${pick(NOUN)}`;
      await db.prepare("INSERT INTO players (uid, name) VALUES (?1, ?2) ON CONFLICT (uid) DO UPDATE SET name = ?2").bind(uid, name).run();
      return json({ name }, 200, cookie);
    }
    const beganAt = async () => run ? (await db.prepare("SELECT ts FROM events WHERE uid = ? AND run = ? AND kind = 'start' ORDER BY ts LIMIT 1").bind(uid, run).first<{ ts: number }>())?.ts : undefined;

    if (path === "/api/event") {
      const kind = String(body.kind);
      if (!["open", "start", "end"].includes(kind) || (kind !== "open" && !run)) return json({ error: "bad_event" }, 400);
      if (stage !== "done") {
        // 한 기기가 하루 400건을 넘기면 더 적지 않는다
        await db.prepare("INSERT INTO events (uid, kind, run, tbl, score, ts, day, trial) SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8 WHERE (SELECT COUNT(*) FROM events WHERE uid = ?1 AND day = ?7) < 400")
          .bind(uid, kind, run, tableOf(body.table), kind === "end" ? score : null, now, today, trial).run();
      }
      if (kind === "start") return json({ ok: true }, 200, cookie);
      await db.prepare("INSERT OR IGNORE INTO players (uid, name) VALUES (?, ?)").bind(uid, `${pick(ADJ)} ${pick(NOUN)}`).run();
      if (kind === "end") {
        const at = await beganAt(), fresh = !(await db.prepare("SELECT 1 FROM scores WHERE run = ?").bind(run).first());
        let won = false;
        if (stage !== "done" && fresh && at && score > 0 && plausible(score, now - at)) {
          // 선물은 매장 최고 기록을 깼을 때, 하루 한 명, 기기당 한 번
          if (s.prize && score > (await record())) won = (await db.prepare("INSERT OR IGNORE INTO prizes (code, uid, tbl, score, menu, issued, day, from_day, to_day, trial) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
            .bind(newCode(), uid, tableOf(body.table), score, s.prize, now, today, kst(now + (trial ? 0 : DAY)), kst(now + DAYS * DAY), trial).run()).meta.changes > 0;
          await db.prepare("INSERT OR IGNORE INTO scores (run, uid, tbl, score, ts, day, trial) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(run, uid, tableOf(body.table), score, now, today, trial).run();
        }
        return json({ ok: true, won, rank: await ranks() }, 200, cookie);
      }
      const c = await mine(), n = await db.prepare("SELECT COUNT(*) n FROM coupons WHERE trial = ?").bind(trial).first<{ n: number }>();
      return json({ goal: +s.goal, menu: s.menu, offer: stage !== "done" && !c && (n?.n ?? 0) < +s.cap, coupon: view(c), rank: await ranks() }, 200, cookie);
    }

    const had = await mine();
    if (had) return json({ coupon: view(had) }, 200, cookie);
    if (stage === "done") return json({ error: "이벤트가 끝났어요." }, 409, cookie);
    const at = await beganAt();
    if (!at || score < +s.goal || !plausible(score, now - at)) return json({ error: "아직 쿠폰 조건이 안 됐어요." }, 409, cookie);
    // 실제 테스트에서는 다음 날부터 쓸 수 있어 재방문을 만든다. 연습 쿠폰은 바로 쓸 수 있다.
    const from = kst(now + (trial ? 0 : DAY)), to = kst(now + DAYS * DAY);
    const r = await db.prepare("INSERT OR IGNORE INTO coupons (code, uid, tbl, score, menu, issued, from_day, to_day, trial) SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9 WHERE (SELECT COUNT(*) FROM coupons WHERE trial = ?9) < ?10")
      .bind(newCode(), uid, tableOf(body.table), score, s.menu, now, from, to, trial, +s.cap).run();
    const c = await mine();
    return c ? json({ coupon: view(c), fresh: r.meta.changes > 0 }, 200, cookie) : json({ error: "준비한 쿠폰이 모두 나갔어요." }, 409, cookie);
  }

  // ---------- 직원 ----------
  const who = await role(request);
  if (!who) return json({ error: "열쇠가 맞지 않아요. 받은 링크로 다시 열어주세요." }, 403);

  if (path === "/api/redeem" && request.method === "POST") {
    const code = String(body.code ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
    const table = (await db.prepare("SELECT 1 FROM prizes WHERE code = ?").bind(code).first()) ? "prizes" : "coupons";
    const find = () => db.prepare(`SELECT * FROM ${table} WHERE code = ?`).bind(code).first();
    let done = false;
    if (body.use === true) done = (await db.prepare(`UPDATE ${table} SET used_at = ? WHERE code = ? AND used_at IS NULL AND from_day <= ? AND to_day >= ?`).bind(now, code, today, today).run()).meta.changes > 0;
    const c = await find();
    if (!c) return json({ state: "none", text: "없는 쿠폰 번호예요. 글자를 다시 확인해 주세요." });
    const base = { ...view(c) };
    if (done) return json({ ...base, state: "done", text: "사용 처리했어요." });
    if (c.used_at) return json({ ...base, state: "used", text: `이미 쓴 쿠폰이에요 (${kst(c.used_at as number)}).` });
    if ((c.from_day as string) > today) return json({ ...base, state: "early", text: `${c.from_day}부터 쓸 수 있어요.` });
    if ((c.to_day as string) < today) return json({ ...base, state: "late", text: `${c.to_day}에 기간이 끝났어요.` });
    return json({ ...base, state: "ok", text: "쓸 수 있는 쿠폰이에요." });
  }

  // ---------- 대표 ----------
  if (who !== "owner") return json({ error: "대표용 링크로 열어주세요." }, 403);
  if (path === "/api/settings" && request.method === "POST") {
    const put = (k: keyof Settings, v: string | number) => db.prepare("INSERT INTO settings (k, v) VALUES (?1, ?2) ON CONFLICT (k) DO UPDATE SET v = ?2").bind(k, String(v)).run();
    if (body.action === "start" && !+s.start) await put("start", now);
    else if (body.action === "stop" && stage === "live") await put("stop", now);
    if (typeof body.menu === "string" && body.menu.trim()) await put("menu", body.menu.trim().slice(0, 30));
    if (typeof body.prize === "string") await put("prize", body.prize.trim().slice(0, 30));
    for (const [k, lo, hi] of [["base", 100, 1e6], ["goal", 100, 1e6], ["cap", 0, 5000], ["teams", 0, 1e5]] as const) {
      const v = body[k]; if (Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi) await put(k, v as number);
    }
    return json({ ok: true });
  }
  if (path === "/api/report") {
    const trial = stage === "trial" ? 1 : 0;
    const one = async (sql: string, ...v: unknown[]) => +((await db.prepare(sql).bind(...v).first<{ n: number }>())?.n ?? 0);
    const [opens, players, twice, eligible, again, sittings, plays, issued, used] = await Promise.all([
      one("SELECT COUNT(DISTINCT uid) n FROM events WHERE trial = ? AND kind = 'open'", trial),
      one("SELECT COUNT(DISTINCT uid) n FROM events WHERE trial = ? AND kind = 'start'", trial),
      one("SELECT COUNT(*) n FROM (SELECT uid FROM events WHERE trial = ? AND kind = 'start' GROUP BY uid HAVING COUNT(DISTINCT run) > 1)", trial),
      one("SELECT COUNT(*) n FROM (SELECT uid FROM events WHERE trial = ? AND kind = 'start' GROUP BY uid HAVING MIN(day) < ?)", trial, today),
      one("SELECT COUNT(*) n FROM (SELECT uid FROM events WHERE trial = ? AND kind = 'start' GROUP BY uid HAVING COUNT(DISTINCT day) > 1)", trial),
      // 같은 테이블에서 2시간 안에 시작한 게임은 한 팀으로 본다
      one("SELECT COUNT(DISTINCT tbl || ':' || (ts / 7200000)) n FROM events WHERE trial = ? AND kind = 'start' AND tbl IS NOT NULL", trial),
      one("SELECT COUNT(DISTINCT run) n FROM events WHERE trial = ? AND kind = 'start'", trial),
      one("SELECT COUNT(*) n FROM coupons WHERE trial = ?", trial),
      one("SELECT COUNT(*) n FROM coupons WHERE trial = ? AND used_at IS NOT NULL", trial),
    ]);
    const days = (await db.prepare("SELECT day, COUNT(DISTINCT CASE WHEN kind = 'start' THEN uid END) players, COUNT(DISTINCT CASE WHEN kind = 'start' THEN run END) plays FROM events WHERE trial = ? GROUP BY day ORDER BY day").bind(trial).all()).results;
    return json({ stage, start: +s.start, end: +s.stop || (+s.start ? +s.start + DAYS * DAY : 0), menu: s.menu, goal: +s.goal, cap: +s.cap, teams: +s.teams, prize: s.prize, base: +s.base, record: await one("SELECT COALESCE(MAX(score), 0) n FROM scores WHERE trial = ?", trial), prizes: await one("SELECT COUNT(*) n FROM prizes WHERE trial = ?", trial), prizesUsed: await one("SELECT COUNT(*) n FROM prizes WHERE trial = ? AND used_at IS NOT NULL", trial), opens, players, twice, eligible, again, sittings, plays, issued, used, days });
  }
  return json({ error: "not_found" }, 404);
}
