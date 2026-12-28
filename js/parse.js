// Szybkie wpisywanie tekstem i odczyt paragonów. Wszystko działa lokalnie, w telefonie.
import { plain, today, addD, ds, dt, isDate, wday, parseAmt } from './core.js';
import { cat } from './calc.js'; import { lines, shotRows } from './shot.js';

const D = [
  ['zywnosc', 'Zakupy spożywcze', 'biedronka|lidl|zabka|auchan|carrefour|kaufland|aldi|dino|lewiatan|stokrotka|netto|delikatesy|spolem|warzyw|piekarni|spozyw|zakupy|frisco'], ['miasto', 'Kawa i przekąski', 'kawa|kawiarnia|cafe|caffe|coffee|espresso|starbucks|costa|cukierni|lody|przekask|ciastk'], ['miasto', 'Jedzenie na wynos', 'pyszne|glovo|uber ?eats|wolt|na wynos|kebab|mcdonald|kfc|burger|subway|pasibus|popeyes|north fish'], ['miasto', 'Restauracje', 'na miescie|restaurac|ramen|pierogarni|bar mleczny|pizz|sushi|obiad|lunch|kolacja|bistro|knajp'],
  ['transport', 'Paliwo', 'paliwo|orlen|shell|circle ?k|benzyna|tankowanie|moya|\\bbp\\b'], ['transport', 'Taksówki', 'uber|bolt|taxi|taksowk|freenow'], ['transport', 'Komunikacja miejska', 'mpk|bilet|tramwaj|autobus|ztm|jakdojade|pkp|intercity|pociag'], ['transport', 'Parkingi', 'parking|parkomat'], ['transport', 'Samochód', 'mechanik|myjnia|opony|przeglad'],
  ['uroda', 'Kosmetyki', 'rossmann|hebe|sephora|douglas|kosmetyk|super-?pharm|notino'], ['uroda', 'Fryzjer', 'fryzjer'], ['uroda', 'Zabiegi', 'paznokcie|manicure|pedicure|kosmetyczk|masaz'], ['zdrowie', 'Leki', 'apteka|leki|doz\\b|gemini'], ['zdrowie', 'Lekarze', 'lekarz|wizyta|medicover|luxmed|lux med|enel'], ['zdrowie', 'Stomatologia', 'dentyst|stomatolog'], ['zdrowie', 'Badania', 'badania|diagnostyka|alab'],
  ['ubrania', '', 'zara|h&m|reserved|mohito|zalando|ccc|deichmann|vinted|buty|sukienk|spodnie|ubrani|sinsay|decathlon'], ['dom', 'Wyposażenie', 'ikea|pepco|jysk|action|homla|leroy|castorama|obi\\b'], ['dom', 'Czynsz', 'czynsz'], ['dom', 'Prąd', 'prad|tauron|enea|energa|pge'], ['dom', 'Gaz', 'gaz\\b|pgnig'], ['dom', 'Internet', 'internet|orange|play\\b|t-mobile|plus gsm'], ['dom', 'Woda', 'woda\\b|wodociag'],
  ['zwierzeta', 'Karma', 'karma|zooplus|maxi zoo|kakadu|zwirek'], ['zwierzeta', 'Weterynarz', 'weterynarz'], ['subskrypcje', '', 'netflix|spotify|hbo|\\bmax\\b|disney|youtube|icloud|apple|chatgpt|claude|audible|legimi|storytel|canva'], ['rozrywka', 'Książki', 'empik|ksiazk|swiat ksiazki|bonito'], ['rozrywka', 'Kultura', 'kino|teatr|muzeum|koncert|multikino|helios|cinema'], ['rozrywka', 'Elektronika', 'media ?expert|rtv|x-kom|media ?markt|morele'], ['prezenty', '', 'prezent|kwiaty|kwiaciarni'], ['podroze', '', 'booking|airbnb|hotel|ryanair|wizz|\\blot\\b|nocleg'], ['edukacja', '', 'kurs|szkoleni|udemy|studia']
].map(([c, s, r]) => [c, s, new RegExp('(^|[^a-z])(' + r + ')')]);
/* sklepy, w których kupuje się wszystko: kategoria nie jest zapamiętywana, wybiera się ją za każdym razem */
export const MIX = /allegro|amazon|amzn|temu\b|aliexpress|\bolx\b|ebay|\berli\b/;
export function guess(S, text) {
  const p = plain(text); if (!p) return null;
  const R = MIX.test(p) ? {} : S.set.rules || {}, own = R[p] || Object.entries(R).filter(([k]) => k.length > 2 && (' ' + p + ' ').includes(' ' + k + ' ')).map(x => x[1])[0];
  if (own && cat(S, own.cat).id !== 'x') return { cat: own.cat, sub: own.sub || '', own: true };
  const d = D.find(x => x[2].test(p)); return d && S.catMap.has(d[0]) ? { cat: d[0], sub: C2(S, d) } : null;
}
const C2 = (S, d) => S.catMap.get(d[0]).subs.includes(d[1]) ? d[1] : '';
const DN = ['poniedzialek', 'wtorek', 'sroda|srode', 'czwartek', 'piatek', 'sobota|sobote', 'niedziela|niedziele'];
export function quick(S, text) {
  return text.split('\n').map(l => l.trim()).filter(Boolean).map(l => {
    let s = ' ' + l + ' ', date = today(), m, w = [];
    const cut = re => { const x = plainKeep(s).match(re); if (!x) return null; s = s.slice(0, x.index) + ' ' + s.slice(x.index + x[0].length); return x; };
    if (cut(/\bprzedwczoraj\b/)) date = addD(today(), -2); else if (cut(/\bwczoraj\b/)) date = addD(today(), -1); else if (cut(/\bdzis(iaj)?\b/)) date = today();
    else if ((m = cut(/\b(\d{1,2})[./](\d{1,2})(?:[./](\d{4}))?(?=\s)(?!\s*zl)/)) && +m[2] <= 12 && +m[1] <= 31 && +m[2] > 0) { let y = +(m[3] || today().slice(0, 4)), d = ds(new Date(y, m[2] - 1, +m[1], 12)); if (!m[3] && d > today()) d = ds(new Date(y - 1, m[2] - 1, +m[1], 12)); date = d; }
    else if (m) s = s + ' ' + m[0].trim();                      // to jednak była kwota, np. 12.50
    else DN.forEach((n, i) => { if (cut(new RegExp('\\b(w |we )?(' + n + ')\\b'))) date = addD(today(), -(((wday(today()) - i + 7) % 7) || 7)); });
    const a = [...s.matchAll(/(\d{1,3}(?:[ \u00a0]\d{3})+|\d+)(?:[.,](\d{1,2}))?\s*(zł|zl|pln)?(?=[\s,;]|$)/gi)], z = a.filter(x => x[3]).pop() || a.pop(); let amt = 0;
    if (z) { amt = parseAmt(z[1] + ',' + (z[2] || '0')); s = s.slice(0, z.index) + ' ' + s.slice(z.index + z[0].length); } else w.push('Nie widzę kwoty.');
    const p = plain(s), type = /\b(zwrot)\b/.test(p) ? 'refund' : /\b(wyplata|pensja|wynagrodzenie|premia|przychod|wplyw)\b/.test(p) ? 'in' : 'out';
    if (type === 'refund') s = s.replace(/zwrot/i, ' '); const shared = /\bwspoln/.test(p); if (shared) s = s.replace(/wspóln\S*|wspoln\S*/i, ' ');
    const name = s.replace(/\s+/g, ' ').replace(/^[\s,;:.-]+|[\s,;:.-]+$/g, ''), g = type === 'in' ? null : guess(S, name); if (type !== 'in' && !g) w.push('Wybierz kategorię.');
    return { type, amt, date, shop: name ? name[0].toUpperCase() + name.slice(1) : '', cat: g?.cat || '', sub: g?.sub || '', pct: shared ? 50 : 100, w };
  });
}
const plainKeep = s => s.toLowerCase().replace(/[ąćęłńóśźż]/g, c => ({ ą: 'a', ć: 'c', ę: 'e', ł: 'l', ń: 'n', ó: 'o', ś: 's', ź: 'z', ż: 'z' })[c]);   // zachowuje długość tekstu

/* ---------- paragon ---------- */
let ocr = null;
const load = () => ocr || (ocr = (async () => { if (!window.Tesseract) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'ocr/tesseract.min.js'; s.onload = ok; s.onerror = () => { s.remove(); no(new Error()); }; document.head.append(s); }); const u = new URL('ocr/', location.href).href; return window.Tesseract.createWorker(['pol', 'eng'], 1, { workerPath: u + 'worker.min.js', corePath: u.slice(0, -1), langPath: u.slice(0, -1), workerBlobURL: false, gzip: true }); })().catch(e => { ocr = null; throw e; }));
const SH = [['biedronk|jeronimo', 'Biedronka'], ['lidl', 'Lidl'], ['zabka', 'Żabka'], ['auchan', 'Auchan'], ['carrefour', 'Carrefour'], ['kaufland', 'Kaufland'], ['\\baldi\\b', 'Aldi'], ['\\bdino\\b', 'Dino'], ['lewiatan', 'Lewiatan'], ['stokrotka', 'Stokrotka'], ['rossmann', 'Rossmann'], ['\\bhebe\\b', 'Hebe'], ['sephora', 'Sephora'], ['ikea', 'IKEA'], ['pepco', 'Pepco'], ['leroy', 'Leroy Merlin'], ['castorama', 'Castorama'], ['apteka', 'Apteka'], ['orlen', 'Orlen'], ['\\bshell\\b', 'Shell'], ['empik', 'Empik'], ['hennes|h ?& ?m', 'H&M'], ['\\bzara\\b', 'Zara'], ['reserved', 'Reserved'], ['decathlon', 'Decathlon']];
export function receipt(txt) {
  const A = l => [...l.matchAll(/(\d{1,3}(?:[ .]\d{3})+|\d+)\s?[,.]\s?(\d{2})(?!\d)/g)].map(m => +(m[1].replace(/\D/g, '') + m[2])).filter(v => v > 0 && v < 5e6), L = txt.split('\n').map(l => l.trim()).filter(Boolean), sc = new Map(), hit = (v, p) => sc.set(v, Math.max(sc.get(v) || 0, p));
  L.forEach((l, i) => { const a = A(l), q = plain(l), bad = /ptu|podat|opod|rabat|opust|reszta|gotowka|nip/.test(q); a.forEach(v => hit(v, bad ? 0 : 1)); const p = /do\s*zap[l1t]a[tc]|[s5]u[mn][a4]\s*(pln|p[l1]n|z[l1])/.test(q) ? 9 : /[s5]u[mn][a4]/.test(q) ? 7 : /razem/.test(q) ? 6 : /kart[ay]/.test(q) ? 5 : 0; if (p && !/ptu|podat|opod|rabat/.test(q)) { const b = a.length ? a : A(L[i + 1] || ''); if (b.length) hit(b.at(-1), p); } });
  const r = [...sc].filter(x => x[1] > 0).sort((a, b) => b[1] - a[1] || b[0] - a[0]), o = { amt: r[0]?.[0] || 0, sure: r[0]?.[1] >= 5, cand: r.slice(0, 4).map(x => x[0]) };
  let m = txt.match(/(20\d\d)[-./](\d\d)[-./](\d\d)/), d = m && `${m[1]}-${m[2]}-${m[3]}`; if (!d && (m = txt.match(/(\d\d)[-./](\d\d)[-./](20\d\d)/))) d = `${m[3]}-${m[2]}-${m[1]}`; if (d && isDate(d) && d <= today() && d > addD(today(), -366)) o.date = d;
  const q = plain(txt), s = SH.find(x => new RegExp(x[0]).test(q)); if (s) o.shop = s[1]; return o;
}
/* pełny odczyt obrazu: tekst oraz położenie słów (potrzebne przy listach transakcji) */
export async function look(file, list) {
  const w = await load(), b = await createImageBitmap(file), long = b.height / b.width > 1.6 || b.width > b.height, want = list || long ? Math.max(b.width, Math.min(1500, b.width * 2)) : b.width, k = Math.min(want / b.width, list || long ? Math.sqrt(9e6 / (b.width * b.height)) : 2000 / Math.max(b.width, b.height), list || long ? 9 : 1), c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k);
  const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(b, 0, 0, c.width, c.height); b.close?.(); const d = x.getImageData(0, 0, c.width, c.height), p = d.data, col = new Uint8ClampedArray(p); let s = 0;
  for (let i = 0; i < p.length; i += 4) { const g = .3 * p[i] + .59 * p[i + 1] + .11 * p[i + 2]; s += g; p[i] = p[i + 1] = p[i + 2] = g; } if (s / (p.length / 4) < 110) for (let i = 0; i < p.length; i += 4) p[i] = p[i + 1] = p[i + 2] = 255 - p[i];   // ciemny motyw
  x.putImageData(d, 0, 0); const go = async m => { await w.setParameters({ tessedit_pageseg_mode: m }); return (await w.recognize(c, {}, { text: true, blocks: true })).data; }, green = (x0, y0, x1, y1) => { let n = 0; for (let Y = Math.max(0, y0 | 0); Y < y1 && Y < c.height; Y += 2) for (let X = Math.max(0, x0 | 0); X < x1 && X < c.width; X += 2) { const i = (Y * c.width + X) * 4; if (col[i + 1] - col[i] > 45 && col[i + 1] - col[i + 2] > 15) n++; } return n > 12; };
  return { go, green };
}
const words = D => (D.blocks || []).flatMap(b => b.paragraphs.flatMap(p => p.lines.flatMap(l => l.words.map(w => ({ s: w.text, c: w.confidence, x0: w.bbox.x0, y0: w.bbox.y0, x1: w.bbox.x1, y1: w.bbox.y1 })))));
const isReceipt = t => (plain(t).match(/paragon|fiskaln|\bptu\b|\bnip\b|sprzedaz opod|suma pln|do zaplaty|reszta/g) || []).length > 1;
/* zdjęcie z listą transakcji; pusta lista oznacza, że to coś innego */
export async function scanList(file) { const v = await look(file, true), D = await v.go('11'), r = shotRows(lines(words(D), v.green)); return { ...r, text: D.text, receipt: isReceipt(D.text) }; }
export async function scan(file) {
  const v = await look(file), D = await v.go('3'), r = receipt(D.text); if (isReceipt(D.text)) return r;
  const l = await scanList(file); return { ...r, list: !l.receipt && l.rows.length > 1 ? l : null };
}
