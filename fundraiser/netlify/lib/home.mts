// Home page content the coach edits on the dashboard. Anything not saved here falls back to public/js/home-data.js.
import { clean, cleanUrl, db } from "./core.mts";

const HOME_KEY = "home/content";
const LINKS_KEY = "coach/links";

const str = (v: unknown, max = 200) => clean(v, max);
const url = (v: unknown) => cleanUrl(v);
const list = (v: unknown, max: number) => (Array.isArray(v) ? v.slice(0, max) : []);
const obj = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

export function cleanHome(body: unknown) {
  const b = obj(body);
  const yt = obj(b.youtube), ig = obj(b.instagram), venue = obj(b.venue), rec = obj(b.recruiting);
  return {
    season: str(b.season, 20),
    heroLead: str(b.heroLead, 300),
    slogans: list(b.slogans, 4).map((t) => str(t, 40)).filter(Boolean),
    ticker: list(b.ticker, 8).map((t) => str(t, 80)).filter(Boolean),
    youtube: { channel: url(yt.channel) },
    highlights: list(b.highlights, 6).map((h) => {
      const x = obj(h);
      return { url: url(x.url), title: str(x.title, 80), tag: str(x.tag, 30) };
    }),
    instagram: {
      handle: str(ig.handle, 40).replace(/^@/, "").replace(/[^\w.]/g, ""),
      posts: list(ig.posts, 6).map(url).filter((u) => /instagram\.com\/(p|reel|tv)\//.test(u)),
    },
    schedule: list(b.schedule, 60).map((g) => {
      const x = obj(g);
      return {
        date: /^\d{4}-\d{2}-\d{2}$/.test(String(x.date)) ? String(x.date) : "",
        opponent: str(x.opponent, 60),
        home: !!x.home,
        time: str(x.time, 12),
        location: str(x.location, 80),
        note: str(x.note, 40),
        result: str(x.result, 20),
        neutral: !!x.neutral,
        featured: !!x.featured,
      };
    }).filter((g) => g.date && g.opponent),
    venue: { name: str(venue.name, 80), city: str(venue.city, 60), map: url(venue.map) },
    spotlights: list(b.spotlights, 6).map((s) => {
      const x = obj(s);
      return {
        name: str(x.name, 60), number: str(x.number, 3), position: str(x.position, 30),
        classYear: str(x.classYear, 4), height: str(x.height, 10),
        headline: str(x.headline, 80), bio: str(x.bio, 600), site: url(x.site),
        stats: list(x.stats, 4).map((t) => ({ v: str(obj(t).v, 8), l: str(obj(t).l, 14) })).filter((t) => t.v && t.l),
        links: list(x.links, 4).map((l) => ({ label: str(obj(l).label, 20), url: url(obj(l).url) })).filter((l) => l.label && l.url),
      };
    }).filter((s) => s.name),
    rosterExtras: Object.fromEntries(list(b.roster, 30).map((r) => {
      const x = obj(r);
      return [str(x.name, 60), {
        number: str(x.number, 3), position: str(x.position, 30), classYear: str(x.classYear, 4),
        height: str(x.height, 10), site: url(x.site), maxpreps: url(x.maxpreps),
      }];
    }).filter(([n]) => n)),
    jv: list(b.jv, 30).map((r) => {
      const x = obj(r);
      return { name: str(x.name, 60), number: str(x.number, 3), classYear: str(x.classYear, 4) };
    }).filter((r) => r.name),
    coaches: list(b.coaches, 10).map((c) => {
      const x = obj(c);
      const email = str(x.email, 120);
      return { name: str(x.name, 60), role: str(x.role, 40), bio: str(x.bio, 400), email: /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email) ? email : "" };
    }).filter((c) => c.name),
    recruiting: { email: /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(str(rec.email, 120)) ? str(rec.email, 120) : "", maxpreps: url(rec.maxpreps) },
  };
}

type HomeRecord = { content: ReturnType<typeof cleanHome>; updatedAt: string };

// One time fixes to saved content. Each runs once, so a coach can still change or remove the result later.
const MIGRATIONS_KEY = "home/migrations";
const MIGRATIONS: { id: string; run: (c: HomeRecord["content"]) => boolean }[] = [
  {
    id: "2026-10-varsity-janiyla-owens",
    run: (c) => {
      if (Object.keys(c.rosterExtras || {}).some((n) => /janiyla/i.test(n))) return false;
      c.rosterExtras = {
        ...c.rosterExtras,
        "Janiyla Owens": {
          number: "4", position: "", classYear: "2028", height: "",
          site: "https://elevateherhoopsreport.com/players/janiyla-owens",
          maxpreps: "https://www.maxpreps.com/fl/orange-park/oakleaf-knights/athletes/janiyla-owens/?careerid=7r7uliehmedue",
        },
      };
      return true;
    },
  },
  {
    id: "2026-10-jv-journey-huntsman",
    run: (c) => {
      const p = (c.jv || []).find((x) => x.name.trim().toLowerCase() === "journey");
      if (!p) return false;
      p.name = "Journey Huntsman";
      return true;
    },
  },
  {
    id: "2026-10-andrea-brady-3",
    run: (c) => {
      const key = Object.keys(c.rosterExtras || {}).find((n) => /^andrea brady$/i.test(n.trim()));
      if (!key) return false;
      c.rosterExtras[key] = { ...c.rosterExtras[key], number: "3", classYear: c.rosterExtras[key].classYear || "2028", site: "https://elevateherhoopsreport.com/players/andrea-brady" };
      return true;
    },
  },
  {
    id: "2026-10-andrea-brady-site-fix",
    run: (c) => {
      let changed = false;
      Object.values(c.rosterExtras || {}).forEach((x) => {
        if (/\/players\/andra-brady\/?$/i.test(x.site)) { x.site = "https://elevateherhoopsreport.com/players/andrea-brady"; changed = true; }
      });
      return changed;
    },
  },
  {
    id: "2026-10-nyla-parsons-no-number",
    run: (c) => {
      const key = Object.keys(c.rosterExtras || {}).find((n) => /^nyla parsons$/i.test(n.trim()));
      if (!key || !c.rosterExtras[key].number) return false;
      c.rosterExtras[key].number = "";
      return true;
    },
  },
  {
    // Jersey numbers as MaxPreps lists them (2026-27). Runs after the older Brady #3 and Nyla no number changes.
    id: "2026-11-numbers-from-maxpreps",
    run: (c) => {
      const want: Record<string, string> = { "janiyla owens": "1", "catherine bodway": "10", "aliyna mccobb": "12", "savanna padgett": "32", "andrea brady": "15", "nyla parsons": "3" };
      let changed = false;
      for (const k of Object.keys(c.rosterExtras || {})) {
        const n = want[k.trim().toLowerCase()];
        if (n && c.rosterExtras[k].number !== n) { c.rosterExtras[k] = { ...c.rosterExtras[k], number: n }; changed = true; }
      }
      return changed;
    },
  },
  {
    // Andrea Brady left the team (December 2026).
    id: "2026-12-andrea-brady-quit",
    run: (c) => {
      let changed = false;
      for (const k of Object.keys(c.rosterExtras || {})) if (/^andrea brady$/i.test(k.trim())) { delete c.rosterExtras[k]; changed = true; }
      const before = (c.spotlights || []).length;
      c.spotlights = (c.spotlights || []).filter((s) => !/^andrea brady$/i.test(String(s.name || "").trim()));
      const sl = (c as any).shortLinks;
      if (sl && sl["Andrea Brady"]) { delete sl["Andrea Brady"]; changed = true; }
      return changed || c.spotlights.length !== before;
    },
  },
  {
    // Mikayla Burns, #21, moves up to varsity. Her Elevate Her site gets added once she has one.
    id: "2026-11-varsity-mikayla-burns",
    run: (c) => {
      const isHer = (n: string) => /^mikayla burns$/i.test(String(n || "").trim());
      const before = (c.jv || []).length;
      c.jv = (c.jv || []).filter((x) => !isHer(x.name));
      if (Object.keys(c.rosterExtras || {}).some(isHer)) return c.jv.length !== before;
      c.rosterExtras = { ...c.rosterExtras, "Mikayla Burns": { number: "21", position: "", classYear: "", height: "", site: "", maxpreps: "" } };
      return true;
    },
  },
  {
    id: "2026-11-burns-forward",
    run: (c) => {
      const key = Object.keys(c.rosterExtras || {}).find((n) => /^mikayla burns$/i.test(n.trim()));
      if (!key || c.rosterExtras[key].position) return false;
      c.rosterExtras[key] = { ...c.rosterExtras[key], position: "Forward" };
      return true;
    },
  },
  {
    id: "2026-10-nyla-parsons-elite",
    run: (c) => {
      const key = Object.keys(c.rosterExtras || {}).find((n) => /^nyla parsons$/i.test(n.trim()));
      if (!key || /\/elite\/nyla-parsons/.test(c.rosterExtras[key].site)) return false;
      c.rosterExtras[key].site = "https://elevateherhoopsreport.com/elite/nyla-parsons";
      return true;
    },
  },
];

export async function getHome() {
  const store = db();
  const rec = (await store.get(HOME_KEY, { type: "json" })) as HomeRecord | null;
  if (!rec) return rec;
  const done = ((await store.get(MIGRATIONS_KEY, { type: "json" })) as string[] | null) || [];
  const todo = MIGRATIONS.filter((m) => !done.includes(m.id));
  if (!todo.length) return rec;
  const changed = todo.map((m) => m.run(rec.content)).some(Boolean);
  if (changed) await store.setJSON(HOME_KEY, rec);
  await store.setJSON(MIGRATIONS_KEY, [...done, ...todo.map((m) => m.id)]);
  return rec;
}

export async function saveHome(body: unknown) {
  const rec = { content: cleanHome(body), updatedAt: new Date().toISOString() };
  await db().setJSON(HOME_KEY, rec);
  return rec;
}

export function cleanLinks(body: unknown) {
  return list(obj(body).links, 40).map((l) => {
    const x = obj(l);
    return { group: str(x.group, 40), label: str(x.label, 60), url: url(x.url), note: str(x.note, 120) };
  }).filter((l) => l.label && l.url);
}

export async function getLinks() {
  return ((await db().get(LINKS_KEY, { type: "json" })) as { links: ReturnType<typeof cleanLinks> } | null)?.links || [];
}

export async function saveLinks(body: unknown) {
  const links = cleanLinks(body);
  await db().setJSON(LINKS_KEY, { links });
  return links;
}

// ---------- depth chart (coaches only) ----------
// Only the position designations are stored. Stats and rankings are worked out on the page every time.
const DEPTH_KEY = "coach/depthpositions";
const POSITIONS = ["PG", "SG", "SF", "PF", "C"];

export function cleanDepth(body: unknown) {
  const players = obj(obj(body).players);
  return {
    // Per player: her primary position and any backup positions.
    players: Object.fromEntries(Object.entries(players).slice(0, 40).map(([name, v]) => {
      const x = obj(v);
      const primary = POSITIONS.includes(String(x.primary)) ? String(x.primary) : "";
      const backups = list(x.backups, 4).map(String).filter((p, i, all) => POSITIONS.includes(p) && p !== primary && all.indexOf(p) === i);
      // Out for now: "injured" or "away". She keeps her numbers and spot, with a tag.
      const out = ["injured", "away"].includes(String(x.out)) ? String(x.out) : "";
      return [str(name, 60), { primary, backups, ...(out ? { out } : {}) }];
    }).filter(([n]) => n)),
  };
}

// One time changes to saved designations, so a coach can still change them afterward.
const DEPTH_MIGRATIONS: { id: string; run: (p: ReturnType<typeof cleanDepth>["players"]) => boolean }[] = [
  {
    id: "2026-11-kennedy-backup-sg",
    run: (p) => {
      const k = p["Kennedy Jeffress"];
      if (!k || k.primary === "SG" || k.backups.includes("SG")) return false;
      k.backups = POSITIONS.filter((x) => x === "SG" || k.backups.includes(x));
      return true;
    },
  },
  {
    // Kennedy Jeffress is injured (December 2026): she keeps her spot, tagged out.
    id: "2026-12-kennedy-injured",
    run: (p) => {
      p["Kennedy Jeffress"] = { primary: "PG", backups: ["SG"], ...(p["Kennedy Jeffress"] || {}), out: "injured" };
      return true;
    },
  },
  {
    // Andrea Brady left the team.
    id: "2026-12-andrea-brady-off",
    run: (p) => { if (!p["Andrea Brady"]) return false; delete p["Andrea Brady"]; return true; },
  },
  {
    // Mikayla Burns, new to varsity: power forward with backup minutes at small forward.
    id: "2026-11-burns-pf",
    run: (p) => {
      if (p["Mikayla Burns"]?.primary) return false;
      p["Mikayla Burns"] = { primary: "PF", backups: ["SF"] };
      return true;
    },
  },
];

export async function getDepth() {
  const store = db();
  const rec = (await store.get(DEPTH_KEY, { type: "json" })) as (ReturnType<typeof cleanDepth> & { updatedAt: string; migrations?: string[] }) | null;
  if (!rec) return rec;
  const done = rec.migrations || [];
  const todo = DEPTH_MIGRATIONS.filter((m) => !done.includes(m.id));
  if (todo.length) {
    todo.forEach((m) => m.run(rec.players));
    rec.migrations = [...done, ...todo.map((m) => m.id)];
    await store.setJSON(DEPTH_KEY, rec);
  }
  return rec;
}

export async function saveDepth(body: unknown) {
  // Saving keeps the record of one time changes already applied, so they never run again.
  const rec = { ...cleanDepth(body), updatedAt: new Date().toISOString(), migrations: DEPTH_MIGRATIONS.map((m) => m.id) };
  await db().setJSON(DEPTH_KEY, rec);
  return rec;
}

// This season's averages from the MaxPreps stats PDF the coach uploads each week. The newest upload is used;
// the one before it is kept so the depth chart can show who moved.
const DEPTH_STATS_KEY = "coach/depthstats";
const n1 = (v: unknown) => { const n = Number(v); return Number.isFinite(n) && n >= 0 && n < 200 ? Math.round(n * 10) / 10 : 0; };
export function cleanDepthStats(body: unknown) {
  const b = obj(body);
  const players = Object.fromEntries(Object.entries(obj(b.players)).slice(0, 40).map(([name, v]) => {
    const x = obj(v);
    return [str(name, 60), { gp: Math.round(n1(x.gp)), ppg: n1(x.ppg), reb: n1(x.reb), ast: n1(x.ast), stl: n1(x.stl), blk: n1(x.blk) }];
  }).filter(([n]) => n));
  return {
    team: str(b.team, 80), season: str(b.season, 20), asOf: /^\d{4}-\d{2}-\d{2}$/.test(String(b.asOf)) ? String(b.asOf) : new Date().toISOString().slice(0, 10),
    players, notMatched: list(b.notMatched, 40).map((x) => str(x, 60)).filter(Boolean), uploadedAt: new Date().toISOString(),
    // Every player on the PDF, so someone added to varsity later is still found in this upload.
    rows: list(b.rows, 40).map((v) => {
      const x = obj(v), st = obj(x.stats);
      return { name: str(x.name, 60), names: list(x.names, 4).map((n) => str(n, 60)).filter(Boolean), jersey: str(x.jersey, 4), gp: Math.round(n1(x.gp)),
        stats: { ppg: n1(st.ppg), reb: n1(st.reb), ast: n1(st.ast), stl: n1(st.stl), blk: n1(st.blk) } };
    }).filter((r) => r.name),
  };
}
type DepthStats = ReturnType<typeof cleanDepthStats>;
// Season totals through Nov 25, 2026 (5 games): the coach's 2 game MaxPreps Stat Report (Temple Christian and
// Tocoi Creek) plus the Fort White, Lincoln Park and Valdosta game reports. Totals: pts, reb, ast, stl, blk.
const THRU_NOV_25: Record<string, [number, number, number, number, number, number]> = {
  //                  GP  pts reb ast stl blk
  "Janiyla Owens":    [5, 37, 27, 14, 31, 2],
  "Catherine Bodway": [5, 32, 26, 4, 3, 3],
  "Sophia Butler":    [2, 22, 13, 2, 3, 0],
  "Aliyna McCobb":    [5, 11, 6, 1, 9, 0],
  "Kennedy Jeffress": [2, 27, 4, 5, 11, 0],
  "Aiyana Haynes":    [4, 66, 25, 3, 11, 2],
  "Mikayla Burns":    [5, 20, 16, 1, 7, 2],
  "Nyla Parsons":     [5, 67, 16, 7, 10, 1],
  "Savanna Padgett":  [5, 4, 10, 0, 1, 1],
  "Maliya Lassiter":  [3, 12, 3, 2, 3, 0],
};
async function seedThruNov25() {
  const MARK = "migrations/depthstats-thru-2026-11-25";
  if (await db().get(MARK, { type: "text" })) return;
  const old = ((await db().get(DEPTH_STATS_KEY, { type: "json" })) as { current: DepthStats | null; previous: DepthStats | null } | null) || { current: null, previous: null };
  const r1 = (n: number) => Math.round(n * 10) / 10;
  const players = Object.fromEntries(Object.entries(THRU_NOV_25).map(([n, [gp, pts, reb, ast, stl, blk]]) => [n, { gp, ppg: r1(pts / gp), reb: r1(reb / gp), ast: r1(ast / gp), stl: r1(stl / gp), blk: r1(blk / gp) }]));
  const current = { ...cleanDepthStats({ team: "Middleburg", season: "26-27", asOf: "2026-11-25", players }), rows: [] as unknown[] };
  const previous = old.current && old.current.asOf !== "2026-11-25" ? old.current : old.previous;
  await db().setJSON(DEPTH_STATS_KEY, { current, previous });
  await db().set(MARK, new Date().toISOString());
}
export async function getDepthStats() {
  await seedThruNov25();
  return ((await db().get(DEPTH_STATS_KEY, { type: "json" })) as { current: DepthStats | null; previous: DepthStats | null } | null) || { current: null, previous: null };
}
export async function saveDepthStats(body: unknown) {
  const next = cleanDepthStats(body);
  if (!Object.keys(next.players).length) throw new Error("No players were matched, so nothing was saved.");
  const old = await getDepthStats();
  // A second upload on the same day replaces that day's numbers instead of pushing out last week's.
  const previous = old.current && old.current.asOf !== next.asOf ? old.current : old.previous;
  const rec = { current: next, previous };
  await db().setJSON(DEPTH_STATS_KEY, rec);
  return rec;
}
export async function clearDepthStats() {
  await db().setJSON(DEPTH_STATS_KEY, { current: null, previous: null });
  return { current: null, previous: null };
}

// The depth chart as players see it: published by the coach's dashboard after each calculation and read by the
// Athlete Monitor (with the shared key), which shows each player only her own line.
const DEPTH_SNAPSHOT_KEY = "coach/depthsnapshot";
export function cleanDepthSnapshot(body: unknown) {
  const b = obj(body);
  const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0; };
  const players = list(b.players, 40).map((v) => {
    const x = obj(v), st = obj(x.stats), mv = x.moved ? obj(x.moved) : null;
    return {
      name: str(x.name, 60), rank: Math.round(num(x.rank)), of: Math.round(num(x.of)),
      spots: list(x.spots, 5).map((sp) => { const y = obj(sp); return { code: POSITIONS.includes(String(y.code)) ? String(y.code) : "", order: Math.round(num(y.order)), of: Math.round(num(y.of)), role: y.role === "primary" ? "primary" : "backup" }; }).filter((y) => y.code),
      gp: x.gp == null ? null : Math.round(num(x.gp)), blend: !!x.blend, out: ["injured", "away"].includes(String(x.out)) ? String(x.out) : "",
      stats: { ppg: num(st.ppg), reb: num(st.reb), ast: num(st.ast), stl: num(st.stl), blk: num(st.blk) }, index: num(x.index),
      moved: mv ? { places: Math.round(num(mv.places)), index: num(mv.index) } : null,
      why: str(x.why, 1200), plan: list(x.plan, 8).map((t) => str(t, 600)).filter(Boolean),
    };
  }).filter((p) => p.name);
  return { asOf: /^\d{4}-\d{2}-\d{2}$/.test(String(b.asOf)) ? String(b.asOf) : "", basis: str(b.basis, 200), players };
}
export async function saveDepthSnapshot(body: unknown) {
  const next = cleanDepthSnapshot(body);
  if (!next.players.length) throw new Error("Nothing to publish.");
  const old = (await db().get(DEPTH_SNAPSHOT_KEY, { type: "json" })) as (typeof next & { publishedAt: string }) | null;
  if (old && JSON.stringify({ ...old, publishedAt: undefined }) === JSON.stringify({ ...next, publishedAt: undefined })) return old;
  const rec = { ...next, publishedAt: new Date().toISOString() };
  await db().setJSON(DEPTH_SNAPSHOT_KEY, rec);
  return rec;
}
export async function getDepthSnapshot() {
  return (await db().get(DEPTH_SNAPSHOT_KEY, { type: "json" })) || null;
}

// ---------- YouTube highlights ----------
// Latest uploads from the team channel through YouTube's public feed (no API key). Cached for an hour.
const clip = (s: string) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
  // House style: no hyphens or dashes in page text.
  .replace(/\s*[-‐-―|]+\s*/g, " · ").replace(/^ · | · $/g, "").replace(/\s+/g, " ").trim();

async function channelId(handle: string) {
  const r = await fetch(`https://www.youtube.com/@${encodeURIComponent(handle)}`, { headers: { "accept-language": "en-US,en;q=0.9", "user-agent": "Mozilla/5.0 (compatible; mhsladybroncos.com)" } });
  const html = await r.text();
  const m = /"(?:externalId|channelId)":"(UC[\w-]{22})"/.exec(html) || /youtube\.com\/channel\/(UC[\w-]{22})/.exec(html);
  if (!m) throw new Error(`No channel id for @${handle} (${r.status})`);
  return m[1];
}

export async function youtubeFeed(ref: string) {
  const handle = /^@?([\w.-]{3,40})$/.exec(ref)?.[1] || "";
  const direct = /^UC[\w-]{22}$/.test(ref) ? ref : "";
  if (!handle && !direct) return { videos: [] };
  const key = `cache/youtube/${(direct || handle).toLowerCase()}`;
  const store = db();
  const cached = (await store.get(key, { type: "json" }).catch(() => null)) as { at: number; id: string; videos: unknown[] } | null;
  if (cached && Date.now() - cached.at < 60 * 60 * 1000) return { videos: cached.videos };
  try {
    const id = direct || cached?.id || (await channelId(handle));
    const r = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${id}`);
    if (!r.ok) throw new Error(`YouTube feed ${r.status}`);
    const xml = await r.text();
    const videos = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, e]) => ({
      id: /<yt:videoId>([\w-]{11})<\/yt:videoId>/.exec(e)?.[1] || "",
      title: clip(/<title>([\s\S]*?)<\/title>/.exec(e)?.[1] || ""),
      at: /<published>([^<]+)<\/published>/.exec(e)?.[1] || "",
    })).filter((v) => v.id);
    await store.setJSON(key, { at: Date.now(), id, videos });
    return { videos };
  } catch (err) {
    console.error("youtube", err);
    return { videos: cached?.videos || [] };
  }
}

// ---------- Elevate Her player profiles ----------
// Reads each player's public page on elevateherhoopsreport.com/players/<slug> (vitals, newest season stats,
// film links and accolades) so the home page cards match what is on her profile. Cached for an hour.
const ent = (s: string) => s.replace(/&#8599;/g, "").replace(/&#9733;/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"')
  .replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim();

export function parseElevate(html: string, base = "") {
  const vitals: Record<string, string> = {};
  for (const [, k, v] of html.matchAll(/<div class="info-row"><span>([^<]+)<\/span><span>([^<]*)<\/span><\/div>/g)) vitals[ent(k)] = ent(v);
  // Elite pages list vitals as vitals-row and put position and class in the profile badge.
  for (const [, k, v] of html.matchAll(/<div class="vitals-row"><span>([^<]+)<\/span><span>([^<]*)<\/span><\/div>/g)) vitals[ent(k)] = vitals[ent(k)] || ent(v);
  const badge = (/<div class="hpb-sub">([^<]*)<\/div>/.exec(html)?.[1] || "").split(/&middot;|·/).map((t) => ent(t)).filter(Boolean);
  if (!vitals["Position"] && badge[0] && !/^Class of/i.test(badge[0])) vitals["Position"] = badge[0];
  if (!vitals["Class Of"]) vitals["Class Of"] = vitals["Graduation Year"] || (/Class of (\d{4})/.exec(badge.join(" ")) || [])[1] || "";
  const statsBlock = /<h4>Season Stats<\/h4>([\s\S]*?)<\/table>/.exec(html)?.[1] || "";
  const seasons = [...statsBlock.matchAll(/<tr><td>(Freshman|Sophomore|Junior|Senior)<\/td>((?:<td>[^<]*<\/td>){6})<\/tr>/g)].map(([, season, cells]) => {
    const [ppg, reb, stl, blk, ast, pts] = [...cells.matchAll(/<td>([^<]*)<\/td>/g)].map((m) => ent(m[1]));
    return { season, ppg, reb, stl, blk, ast, pts };
  });
  // Elite pages: PPG, Rebounds, Steals, Blocks, Assists, with no total points column.
  const eliteBlock = /<table class="stats">([\s\S]*?)<\/table>/.exec(html)?.[1] || "";
  for (const [, season, cells] of eliteBlock.matchAll(/<tr><td>(Freshman|Sophomore|Junior|Senior)<\/td>((?:<td>[^<]*<\/td>){5})<\/tr>/g)) {
    const [ppg, reb, stl, blk, ast] = [...cells.matchAll(/<td>([^<]*)<\/td>/g)].map((m) => ent(m[1]));
    if (!seasons.some((x) => x.season === season)) seasons.push({ season, ppg, reb, stl, blk, ast, pts: "" });
  }
  const links = [
    ...[...html.matchAll(/<a class="film-link" href="([^"]+)"[^>]*><span class="dot"><\/span>([^<]+)<\/a>/g)].map(([, href, label]) => [href, label]),
    // Elite pages: only her profile links, not marketing kit downloads.
    ...[...html.matchAll(/<a class="link-pill" href="([^"]+)"[^>]*>([^<&]+)/g)].map(([, href, label]) => [href, label])
      .filter(([, label]) => /^(Instagram|X \/ Twitter|YouTube|Hudl|Field Level|MaxPreps|Prep Girls Hoops)$/.test(label.trim())),
  ]
    .map(([href, label]) => ({ label: ent(label).trim().replace(/^X(, | \/ )Twitter$/, "X"), url: ent(href) }))
    .filter((l, i, all) => /^https?:\/\//.test(l.url) && all.findIndex((x) => x.url === l.url) === i);
  const accolades = [...html.matchAll(/<li><span class="star">&#9733;<\/span>([^<]+)<\/li>/g)].map(([, t]) => ent(t)).filter(Boolean);
  // Profile photo: the portrait on custom sites (unless it is the template's placeholder), otherwise the
  // link preview image, skipping the generic Elevate Her card.
  const portrait = ent(/<img id="portraitImg" src="([^"]+)"/.exec(html)?.[1] || /<div class="hero-profile-badge"><img src="([^"]+)"/.exec(html)?.[1] || "");
  const og = ent(/<meta property="og:image" content="([^"]+)"/.exec(html)?.[1] || "");
  const pick = [portrait && portrait !== "media/photos/portrait.jpg" ? portrait : "", og]
    .find((src) => src && !/elevate-her-og|\/assets\//.test(src)) || "";
  let photo = "";
  try { photo = pick ? new URL(pick, base || "https://elevateherhoopsreport.com/").toString() : ""; } catch { photo = ""; }
  return {
    photo,
    number: vitals["Jersey Number"] || "",
    position: vitals["Position"] || "",
    classYear: vitals["Class Of"] || "",
    height: vitals["Height"] || "",
    // The most recent season she has played, by name, whatever order the table lists them in.
    season: ["Senior", "Junior", "Sophomore", "Freshman"].map((n) => seasons.find((x) => x.season === n && (x.ppg || x.reb || x.ast || x.pts))).find(Boolean) || null,
    links,
    accolades: accolades.slice(0, 4),
  };
}

// paths are page paths on elevateherhoopsreport.com: /players/<slug> or a custom site like /aiyana-haynes/.
export async function elevateProfiles(paths: string[]) {
  const list = [...new Set(paths.map((p) => p.trim().toLowerCase().replace(/\/+$/, ""))
    .filter((p) => /^\/((?:players|elite)\/)?[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p) && p.length <= 80))].slice(0, 30);
  const store = db();
  const out: Record<string, ReturnType<typeof parseElevate>> = {};
  await Promise.all(list.map(async (path) => {
    const key = `cache/elevate${path}`;
    const cached = (await store.get(key, { type: "json" }).catch(() => null)) as { at: number; data: ReturnType<typeof parseElevate> | null } | null;
    if (cached && Date.now() - cached.at < 60 * 60 * 1000) { if (cached.data) out[path] = cached.data; return; }
    try {
      const pageUrl = `https://elevateherhoopsreport.com${path}${/^\/(players|elite)\//.test(path) ? "" : "/"}`;
      const r = await fetch(pageUrl, { headers: { "user-agent": "mhsladybroncos.com" } });
      const data = r.ok ? parseElevate(await r.text(), r.url || pageUrl) : null;
      await store.setJSON(key, { at: Date.now(), data });
      if (data) out[path] = data;
    } catch (err) {
      console.error("elevate", path, err);
      if (cached?.data) out[path] = cached.data;
    }
  }));
  return { players: out };
}
