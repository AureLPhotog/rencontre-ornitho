// Small shared helpers: text, dates, DOM.
// French alphabetical order (much faster than localeCompare in long sorts), and plain order for ISO dates / ids
export const collator = new Intl.Collator("fr");
export const byFr = (a, b) => collator.compare(a, b);
export const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const norm = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[’']/g, " ").replace(/[^a-z0-9]+/g, " ").trim();
export const slug = (s) => norm(s).replace(/ /g, "-").slice(0, 60) || "espece";
export const cap = (s) => { s = String(s ?? "").trim().replace(/\s+/g, " "); return s.charAt(0).toUpperCase() + s.slice(1); };
export const plural = (n, one, many) => (n > 1 ? many || one + "s" : one);
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
export const MOIS_C = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
export const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
export const yearOf = (iso) => (iso ? +iso.slice(0, 4) : null);
export function fmtDay(iso, withYear = true) {
  if (!iso) return "date inconnue";
  const [y, m, d] = iso.split("-").map(Number);
  return `${d === 1 ? "1er" : d} ${MOIS[m - 1]}${withYear ? " " + y : ""}`;
}
// where a tick's date (sd) or place (sl) comes from
export const SOURCES = { trajets: "Vos trajets (Google Maps)", sheet: "Google Sheet", ff: "Faune-France", ebird: "eBird", cocheurs: "cocheurs", appli: "saisie dans l'appli", fixe: "lieu fixe de la liste", claude: "corrigé par Claude", geo: "commune d'après les coordonnées", ign: "lieu-dit IGN d'après les coordonnées", photo: "date de la photo (EXIF)", tel: "GPS d'une photo téléphone (approximatif)", obn: "lieu-dit de l'appli Oiseaux d'Ouessant" };
export const srcName = (k) => SOURCES[k] || (k ? k : "source inconnue");
// photo label (étiquette), one per photo: the photo of a tick (tick.q, shared by the same observation in all its lists)
// and the best-of photo of a species (espece.q); best first
// what the birds on a photo are: sex (none for a species without dimorphism), age, nuptial plumage; several at once
// when a photo holds several birds (a female with her chicks)
export const INDIV = [
  { v: "m", t: "Mâle", g: "sexe" }, { v: "f", t: "Femelle", long: "Femelle ou type femelle", g: "sexe" },
  { v: "juv", t: "Juvénile", g: "age" }, { v: "imm", t: "Immature", g: "age" }, { v: "ad", t: "Adulte", g: "age" },
  { v: "nup", t: "Nuptial", long: "Plumage nuptial", g: "plum" }, { v: "inter", t: "Internuptial", long: "Plumage internuptial", g: "plum" },
];
// what a species has not: no dimorphism (no Mâle / Femelle), the same plumage all year (no nuptial / internuptial)
export const SP_FLAGS = [{ v: "nd", t: "Pas de dimorphisme sur cette espèce", hides: "sexe" }, { v: "pa", t: "Même plumage toute l'année", hides: "plum" }];
// the orders of birds, in the eBird sequence: Latin name, French name, what is in it
export const ORDRES = [["Struthioniformes", "Struthioniformes", "autruches"], ["Casuariiformes", "Casuariiformes", "casoars, émeus"], ["Apterygiformes", "Aptérygiformes", "kiwis"], ["Rheiformes", "Rhéiformes", "nandous"], ["Tinamiformes", "Tinamiformes", "tinamous"], ["Anseriformes", "Ansériformes", "canards, oies, cygnes"], ["Galliformes", "Galliformes", "perdrix, faisans, tétras"], ["Columbiformes", "Columbiformes", "pigeons, tourterelles"], ["Mesitornithiformes", "Mésitornithiformes", "mésites"], ["Pterocliformes", "Ptérocliformes", "gangas"], ["Otidiformes", "Otidiformes", "outardes"], ["Musophagiformes", "Musophagiformes", "touracos"], ["Cuculiformes", "Cuculiformes", "coucous"], ["Caprimulgiformes", "Caprimulgiformes", "engoulevents"], ["Nyctibiiformes", "Nyctibiiformes", "ibijaux"], ["Steatornithiformes", "Stéatornithiformes", "guacharo"], ["Podargiformes", "Podargiformes", "podarges"], ["Aegotheliformes", "Aegothéliformes", "égothèles"], ["Apodiformes", "Apodiformes", "martinets, colibris"], ["Gruiformes", "Gruiformes", "grues, râles, foulques"], ["Charadriiformes", "Charadriiformes", "limicoles, laridés, alcidés"], ["Phoenicopteriformes", "Phœnicoptériformes", "flamants"], ["Podicipediformes", "Podicipédiformes", "grèbes"], ["Opisthocomiformes", "Opisthocomiformes", "hoazin"], ["Eurypygiformes", "Eurypygiformes", "caurale"], ["Phaethontiformes", "Phaéthontiformes", "phaétons"], ["Gaviiformes", "Gaviiformes", "plongeons"], ["Sphenisciformes", "Sphénisciformes", "manchots"], ["Procellariiformes", "Procellariiformes", "puffins, pétrels, albatros"], ["Ciconiiformes", "Ciconiiformes", "cigognes"], ["Suliformes", "Suliformes", "fous, cormorans, frégates"], ["Pelecaniformes", "Pélécaniformes", "hérons, ibis, spatules, pélicans"], ["Cathartiformes", "Cathartiformes", "vautours du Nouveau Monde"], ["Accipitriformes", "Accipitriformes", "aigles, buses, milans, vautours"], ["Strigiformes", "Strigiformes", "chouettes, hiboux"], ["Coliiformes", "Coliiformes", "colious"], ["Leptosomiformes", "Leptosomiformes", "courol"], ["Trogoniformes", "Trogoniformes", "trogons"], ["Bucerotiformes", "Bucérotiformes", "huppes, calaos"], ["Coraciiformes", "Coraciiformes", "martins-pêcheurs, guêpiers, rolliers"], ["Piciformes", "Piciformes", "pics, toucans, barbus"], ["Cariamiformes", "Cariamiformes", "cariamas"], ["Falconiformes", "Falconiformes", "faucons, caracaras"], ["Psittaciformes", "Psittaciformes", "perroquets, perruches"], ["Passeriformes", "Passériformes", "passereaux"]];
export const ORD = Object.fromEntries(ORDRES.map(([v, t, d], i) => [v, { v, t, d, i }]));
export const ordName = (o) => (ORD[o] ? ORD[o].t : o || "");
export const indivName = (v) => (INDIV.find((x) => x.v === v) || {}).t || v;
export const QUALITES = [
  { v: "Photo déjà masterclass", court: "Masterclass", c: "#7A3E9D" },
  { v: "Très bonne photo", court: "Très bonne", c: "#2E7D4F" },
  { v: "Bonne photo", court: "Bonne", c: "#1F7A8C" },
  { v: "Photo Ok", court: "Ok", c: "#6B7280" },
  { v: "Photo à refaire", court: "À refaire", c: "#C2410C" },
];
export const qualite = (q) => QUALITES.find((x) => x.v === q) || null; // « à cocher » is a status, not a quality
// kind "best": the label of the best-of photo (★), else the label of this photo (📷)
export const qTag = (q, kind) => { const x = qualite(q); return x ? `<span class="qtag${kind === "best" ? " best" : ""}" style="--c:${x.c}" title="${kind === "best" ? "Photo best of : " : ""}${x.v}"><span aria-hidden="true">${kind === "best" ? "★" : "📷"} </span>${x.court}</span>` : ""; };
export const fmtShort = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : "—");
export const isFrance = (p) => !p || norm(p) === "france";

// UTF-8 safe base64, for the GitHub API
export function b64encode(str) {
  const bytes = new TextEncoder().encode(str); let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
export function b64decode(b64) {
  const bin = atob(String(b64).replace(/\s+/g, "")); const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

// one record per line, so a commit shows exactly which ticks changed
export function stringifyRows(head, key, rows) {
  const h = JSON.stringify(head).slice(0, -1);
  return `${h}${Object.keys(head).length ? "," : ""}"${key}":[\n${rows.map((r) => JSON.stringify(r)).join(",\n")}\n]}\n`;
}

export function store(key, value) { try { if (value === undefined) return JSON.parse(localStorage.getItem(key) || "null"); localStorage.setItem(key, JSON.stringify(value)); } catch (_) { return null; } }
export function unstore(key) { try { localStorage.removeItem(key); } catch (_) {} }

export function toast(text, kind = "") {
  const t = document.createElement("div"); t.className = "toast " + kind; t.textContent = text; t.setAttribute("role", "status");
  document.body.appendChild(t); requestAnimationFrame(() => t.classList.add("in"));
  setTimeout(() => { t.classList.remove("in"); setTimeout(() => t.remove(), 300); }, kind === "error" ? 6000 : 3200);
}

// Search tolerant of typos, as in Oiseaux d'Ouessant: the typed text may appear anywhere in the name with a few
// mistakes (letter added, missing, replaced or swapped), about one per 4 letters (Sellers' algorithm).
export function distanceInText(p, t) {
  const m = p.length; if (!m || t.includes(p)) return 0;
  let prev = new Array(m + 1), cur = new Array(m + 1), prev2 = new Array(m + 1);
  for (let i = 0; i <= m; i++) prev[i] = i;
  let best = prev[m];
  for (let j = 1; j <= t.length; j++) {
    cur[0] = 0; // the match may start anywhere
    for (let i = 1; i <= m; i++) {
      const cost = p[i - 1] === t[j - 1] ? 0 : 1;
      let v = Math.min(prev[i] + 1, cur[i - 1] + 1, prev[i - 1] + cost);
      if (i > 1 && j > 1 && p[i - 1] === t[j - 2] && p[i - 2] === t[j - 1]) v = Math.min(v, prev2[i - 2] + 1); // swapped letters
      cur[i] = v;
    }
    if (cur[m] < best) best = cur[m];
    [prev2, prev, cur] = [prev, cur, prev2];
  }
  return best;
}
export const maxErrors = (q, ratio = 0.25) => (q.length < 4 ? 0 : Math.max(1, Math.floor(q.length * ratio)));
// does the typed text (already normalised) match this text, typos allowed? returns the number of mistakes, or -1
export function fuzzyIn(q, text) { const d = distanceInText(q, norm(text)); return d <= maxErrors(q) ? d : -1; }
