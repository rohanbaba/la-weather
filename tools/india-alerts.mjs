/* Copies India's official alerts (SACHET, run by NDMA) into one small JSON file the app can read.
   Browsers can't read that feed directly. Usage: node tools/india-alerts.mjs out.json */
import { writeFile } from 'node:fs/promises';

const BASE = process.env.SACHET_BASE || 'https://sachet.ndma.gov.in/cap_public_website', OUT = process.argv[2] || 'india.json', DAY = 864e5;

async function text(url, tries = 3) {
  for (let k = 1; ; k++) try {
    const r = await fetch(url, { signal: AbortSignal.timeout(30000), headers: { 'user-agent': 'rimjhim-alerts (+https://github.com/rohanbaba/rimjhim)' } });
    if (!r.ok) throw Error(`${r.status} for ${url}`); return await r.text();
  } catch (e) { if (k >= tries) throw e; await new Promise(r => setTimeout(r, 2000 * k)); }
}
const plain = s => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&amp;/g, '&').trim();
const all = (x, tag) => [...x.matchAll(new RegExp(`<(?:\\w+:)?${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:\\w+:)?${tag}>`, 'g'))].map(m => plain(m[1]));
const one = (x, tag) => all(x, tag)[0] || '';

// Drop points that sit within about 1 km of the line between their neighbors (Douglas-Peucker), then store
// hundredths of a degree as whole numbers: [lat, lon, lat, lon, ...].
function simplify(p, tol = .01) {
  const keep = new Uint8Array(p.length), stack = [[0, p.length - 1]]; keep[0] = keep[p.length - 1] = 1;
  while (stack.length) {
    const [a, b] = stack.pop(); let far = 0, at = -1; const dx = p[b][0] - p[a][0], dy = p[b][1] - p[a][1], n = Math.hypot(dx, dy);
    for (let i = a + 1; i < b; i++) { const d = n ? Math.abs(dx * (p[i][1] - p[a][1]) - dy * (p[i][0] - p[a][0])) / n : Math.hypot(p[i][0] - p[a][0], p[i][1] - p[a][1]); if (d > far) { far = d; at = i; } }
    if (far > tol) { keep[at] = 1; stack.push([a, at], [at, b]); }
  }
  return p.filter((_, i) => keep[i]);
}
function outline(xml) {
  return all(xml, 'polygon').map(s => s.split(/\s+/).map(q => q.split(',').map(Number)).filter(q => q.length === 2 && q.every(Number.isFinite))).filter(p => p.length > 3).map(p => simplify(p).flatMap(q => q.map(v => Math.round(v * 100))));
}

async function read(id, now) {
  const x = await text(`${BASE}/FetchXMLFile?identifier=${id}`), infos = all(x, 'info'); if (one(x, 'status') !== 'Actual' || one(x, 'msgType') === 'Cancel' || !infos.length) return null;
  const until = Math.max(...infos.map(i => Date.parse(one(i, 'expires'))).filter(Number.isFinite)); if (!(until > now)) return null;
  const said = {}; infos.forEach(i => { const l = one(i, 'language').slice(0, 2).toLowerCase(), h = one(i, 'headline') || one(i, 'description'); if (l && h && !said[l]) said[l] = h; });
  let area = outline(x); if (!area.length) area = outline(await text(`${BASE}/FetchPolygonXMLFile?identifier=${id}`)); if (!area.length) throw Error('no outline for ' + id);
  return { id, event: one(infos[0], 'event'), severity: one(infos[0], 'severity'), from: one(x, 'sender').replace(/-/g, ' '), until, text: said, area };
}

const now = Date.now(), feed = await text(`${BASE}/rss/rss_india.xml`), items = all(feed, 'item'); if (!/<rss|<channel/.test(feed)) throw Error('The feed is not RSS');
const ids = [...new Set(items.filter(i => !(Date.parse(one(i, 'pubDate')) < now - 5 * DAY)).map(i => (i.match(/identifier=(\d+)/) || [])[1]).filter(Boolean))], alerts = []; let failed = 0;
const next = ids.slice(); await Promise.all(Array.from({ length: 5 }, async () => { while (next.length) { const id = next.shift(); try { const a = await read(id, now); if (a) alerts.push(a); } catch (e) { failed++; console.error(String(e)); } } }));
// Never publish a list that is missing many warnings as if it were complete.
if (failed > Math.max(2, ids.length * .1)) throw Error(`${failed} of ${ids.length} alerts could not be read`);
await writeFile(OUT, JSON.stringify({ updated: now, source: 'SACHET, National Disaster Management Authority, Government of India', alerts }));
console.log(`${alerts.length} active of ${ids.length} listed, ${failed} unreadable`);
