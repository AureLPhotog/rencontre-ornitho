// « Commencer une liste »: an outing noted species by species (all of them, even those already ticked), like an
// eBird or Faune-France list, then exported to them. The list being made lives on the phone (it survives a closed app
// or no network) and goes to the base only when it is finished.
import { $, $$, esc, cap, uid, plural, todayIso, isFrance, fmtDay, fmtShort, toast, store, unstore, byFr, ORD, ordName } from "./util.js";
import { S, M, go } from "./app.js";
import { nameAt, distKm } from "./geo.js";
import { loadXlsx, download } from "./export.js";
import { LIFERS, VU, PHOTO_FR } from "./model.js";

const KEY = "ro.sortie";
const PROTOS = [
  { v: "itinerant", t: "Itinérante", d: "tu te déplaces : la distance est mesurée", eb: "Traveling" },
  { v: "stationnaire", t: "Stationnaire", d: "d'un point fixe (affût, seawatch, jardin)", eb: "Stationary" },
  { v: "occasionnelle", t: "Occasionnelle", d: "pas une liste complète : quelques espèces en passant", eb: "Incidental" },
];
const proto = (v) => PROTOS.find((p) => p.v === v) || PROTOS[0];
// eBird wants a country code: the overseas departments are countries there
const CC = { guyane: "GF", guadeloupe: "GP", martinique: "MQ", "la réunion": "RE", mayotte: "YT" };

export const current = () => store(KEY);
const save = (s) => { store(KEY, s); pill(); };
const hhmm = (ms) => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
const dur = (min) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, "0")}`);
const km = (x) => `${(x || 0).toFixed(x < 10 ? 2 : 1).replace(".", ",")} km`;
const nameOf = (x) => (x.e ? M.name(x.e) : x.n || "?");
const total = (s) => s.esp.length;

// ---------- the GPS: where you are (for each species) and the way you walked (for the distance) ----------
let watch = null, last = null, placeTry = 0;
function track() {
  const s = current();
  if (!s || watch != null || !navigator.geolocation) return;
  watch = navigator.geolocation.watchPosition((p) => {
    const s = current(); if (!s) return stopTrack();
    const pt = { lat: +p.coords.latitude.toFixed(6), lon: +p.coords.longitude.toFixed(6), acc: p.coords.accuracy, t: Date.now() };
    last = pt;
    if (s.lat == null) { s.lat = pt.lat; s.lon = pt.lon; save(s); }
    if (!s.cc && Date.now() - placeTry > 60000) { placeTry = Date.now(); placeOf(s); } // the place (again if there was no network)
    if (pt.acc > 60 || s.proto === "occasionnelle") return;
    const tr = s.trace || (s.trace = []), prev = tr[tr.length - 1];
    if (prev) {
      const d = distKm({ lat: prev[0], lon: prev[1] }, pt), h = (pt.t - prev[2]) / 3.6e6;
      if (d < 0.02 || (h > 0 && d / h > 150)) return; // a few metres: the GPS wandering; faster than a car: a jump
      if (s.proto === "itinerant") s.km = +((s.km || 0) + d).toFixed(3);
    }
    tr.push([pt.lat, pt.lon, pt.t]); if (tr.length > 2000) tr.splice(1, 1);
    save(s); const k = $("#so-km"); if (k) k.textContent = km(s.km);
  }, () => {}, { enableHighAccuracy: true, maximumAge: 10000, timeout: 30000 });
}
function stopTrack() { if (watch != null && navigator.geolocation) navigator.geolocation.clearWatch(watch); watch = null; last = null; }
async function placeOf(s) {
  const r = await nameAt(s.lat, s.lon).catch(() => null); if (!r) return;
  const c = current(); if (!c || c.id !== s.id) return;
  const w = r.w || {};
  if (!c.l) c.l = r.l || ""; c.p = r.p || ""; c.reg = w.fr ? w.reg || "" : ""; c.cc = w.fr ? "FR" : CC[String(w.pays || "").toLowerCase()] || (w.cc || "").toUpperCase();
  save(c); const e = $("#so-where"); if (e) e.textContent = whereText(c);
}
const whereText = (s) => (s.l ? s.l + (s.p ? ` (${s.p})` : "") : s.lat != null ? "lieu en cours de recherche…" : "en attente du GPS…");

// ---------- the pill on every screen while a list is open ----------
function pill() {
  let el = document.getElementById("sortie-pill"); const s = current();
  if (!s || /^#\/sortie$/.test(location.hash)) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement("a"); el.id = "sortie-pill"; el.href = "#/sortie"; document.body.appendChild(el); }
  el.innerHTML = `<span class="dot"></span>Liste en cours · ${total(s)} ${plural(total(s), "espèce")} · ${dur(Math.round((Date.now() - s.t0) / 60000))}`;
}
window.addEventListener("hashchange", pill);
setInterval(pill, 30000);
setTimeout(() => { pill(); track(); }, 0);

// the keep-the-screen-on of the list
let lock = null;
async function wake(on) {
  try { if (on && "wakeLock" in navigator) { if (!lock) { lock = await navigator.wakeLock.request("screen"); lock.addEventListener("release", () => { lock = null; }); } } else if (lock) { await lock.release(); lock = null; } } catch (_) { lock = null; }
}
document.addEventListener("visibilitychange", () => { const s = current(); if (document.visibilityState === "visible" && s && s.awake && /^#\/sortie$/.test(location.hash)) wake(true); });
window.addEventListener("hashchange", () => { if (!/^#\/sortie$/.test(location.hash)) wake(false); });

// ---------- what a species would be for you today ----------
function newness() {
  const y = new Date().getFullYear();
  const life = new Set([...(M.db.coches[LIFERS] || []), ...(M.db.coches[VU] || [])].map((t) => t.e));
  const fr = new Set([...(M.db.coches[PHOTO_FR] || []).map((t) => t.e), ...(M.db.coches[VU] || []).filter((t) => isFrance(t.p)).map((t) => t.e)]);
  const ylF = new Set(M.yearList(y, "fr").map((t) => t.e)), ylW = new Set(M.yearList(y, "monde").map((t) => t.e));
  return (x, inFrance) => {
    if (!x.e) return [["lifer", "nouvelle espèce"]];
    const b = [];
    if (!life.has(x.e)) b.push(["lifer", "★ lifer"]);
    else if (inFrance && !fr.has(x.e)) b.push(["fr", "nouvelle France"]);
    if (inFrance ? !ylF.has(x.e) : !ylW.has(x.e)) b.push(["yl", `year list ${y}`]);
    return b;
  };
}
const badges = (bs) => bs.map(([k, t]) => `<span class="so-b so-${k}">${esc(t)}</span>`).join("");
// species in the order of the checklist (orders as eBird, then family, then name)
const taxo = (a, b) => { const ea = M.esp.get(a.e) || {}, eb = M.esp.get(b.e) || {};
  return ((ORD[ea.or] || { i: 99 }).i - (ORD[eb.or] || { i: 99 }).i) || byFr(ea.fa || "~", eb.fa || "~") || byFr(nameOf(a), nameOf(b)); };

// ---------- the screen: start a list, or the list being made ----------
export function screenSortie(view) {
  const s = current();
  if (!s) return startScreen(view);
  track();
  const isNew = newness(), inFr = () => isFrance(current().p);
  view.innerHTML = `<div class="screen so"><h2>${s.edit ? "Liste en modification" : "Liste en cours"}</h2>
    <div class="so-head"><div><b id="so-time">${dur(Math.round((Date.now() - s.t0) / 60000))}</b><small>depuis ${esc(s.h0)}</small></div>
      <div><b id="so-km">${km(s.km)}</b><small>${esc(proto(s.proto).t.toLowerCase())}</small></div><div><b id="so-n">${total(s)}</b><small>${plural(total(s), "espèce")}</small></div></div>
    <p class="cap" id="so-where">${esc(whereText(s))}</p>
    <div class="combo"><input class="field" id="so-sp" placeholder="Une espèce : tape quelques lettres…" autocomplete="off" aria-autocomplete="list" aria-controls="so-sug"><ul id="so-sug" class="sug" role="listbox" hidden></ul></div>
    <ul class="so-list" id="so-list"></ul>
    <label class="chk"><input type="checkbox" id="so-awake" ${s.awake ? "checked" : ""}> Garder l'écran allumé</label>
    <div class="row"><button class="btn btn-primary btn-lg" type="button" id="so-end">Terminer la liste</button><button class="btn" type="button" id="so-drop">${s.edit ? "Annuler les modifications" : "Abandonner"}</button></div>
    <form class="form so-fin" id="so-fin" hidden>
      <label>Lieu<input class="field" id="so-l" value="${esc(s.l || "")}" placeholder="Nom du lieu"></label>
      <label class="chk"><input type="checkbox" id="so-all" ${s.proto !== "occasionnelle" && s.all !== false ? "checked" : ""}> Liste complète : j'ai noté toutes les espèces vues ou entendues</label>
      <label>Observateurs<input class="field" type="number" min="1" id="so-obs" value="${s.obs || 1}"></label>
      <label>Remarque <small>(facultatif)</small><input class="field" id="so-note" value="${esc(s.note || "")}"></label>
      <button class="btn btn-primary btn-lg" type="submit">Enregistrer la liste</button></form></div>`;

  const list = () => {
    const c = current(), fr = inFr();
    $("#so-list").innerHTML = c.esp.slice().reverse().map((x) => `<li data-k="${x.k}"><div class="so-nm"><button type="button" class="lk" data-open>${esc(nameOf(x))}</button>${badges(isNew(x, fr))}<small>${esc(x.h)}${x.t ? " · " + esc(x.t) : ""}</small>
        <div class="so-more" hidden><input class="field" data-t placeholder="Remarque (chant, mâle, en vol…)" value="${esc(x.t || "")}"><div class="row"><button type="button" class="btn btn-sm" data-x>${x.c === "X" ? "Compter" : "Présent, pas compté (X)"}</button><button type="button" class="btn btn-sm danger" data-del>Retirer</button></div></div></div>
      <div class="so-c"><button type="button" data-m aria-label="Un de moins">−</button><button type="button" class="cnt" data-c aria-label="Nombre">${esc(String(x.c))}</button><button type="button" data-p aria-label="Un de plus">+</button></div></li>`).join("")
      || `<li class="muted">Aucune espèce pour l'instant. Tape le nom de la première.</li>`;
    $("#so-n").textContent = total(c); $("#so-n").nextElementSibling.textContent = plural(total(c), "espèce");
  };
  const edit = (k, fn) => { const c = current(), x = c.esp.find((y) => y.k === k); if (!x) return; if (fn(x, c) !== false) save(c); list(); };
  const add = (sid, name) => {
    const c = current(), x = c.esp.find((y) => (sid ? y.e === sid : !y.e && y.n === name));
    if (x) { x.c = x.c === "X" ? "X" : x.c + 1; toast(`${nameOf(x)} : ${x.c}`); }
    else { const pt = last && Date.now() - last.t < 120000 ? last : c.lat != null ? { lat: c.lat, lon: c.lon } : null;
      c.esp.push({ k: uid(), ...(sid ? { e: sid } : { n: name }), c: 1, h: hhmm(Date.now()), ...(pt ? { lat: pt.lat, lon: pt.lon } : {}) }); }
    save(c); list(); spIn.value = ""; sug.hidden = true; spIn.focus();
  };
  list();
  $("#so-list").addEventListener("click", (e) => {
    const li = e.target.closest("li[data-k]"); if (!li) return; const k = li.dataset.k;
    if (e.target.closest("[data-p]")) edit(k, (x) => { x.c = x.c === "X" ? 1 : x.c + 1; });
    else if (e.target.closest("[data-m]")) edit(k, (x) => { if (x.c === "X" || x.c <= 1) return false; x.c--; });
    else if (e.target.closest("[data-c]")) edit(k, (x) => { const v = prompt(`Combien de ${nameOf(x)} ? (un nombre, ou X si présent sans compter)`, String(x.c)); if (v == null) return false; const n = v.trim().toUpperCase() === "X" ? "X" : parseInt(v, 10); if (n !== "X" && !(n > 0)) return false; x.c = n; });
    else if (e.target.closest("[data-x]")) edit(k, (x) => { x.c = x.c === "X" ? 1 : "X"; });
    else if (e.target.closest("[data-del]")) edit(k, (x, c) => { if (!confirm(`Retirer ${nameOf(x)} de la liste ?`)) return false; c.esp = c.esp.filter((y) => y.k !== k); });
    else if (e.target.closest("[data-open]")) { const m = li.querySelector(".so-more"); m.hidden = !m.hidden; }
  });
  $("#so-list").addEventListener("change", (e) => { const t = e.target.closest("[data-t]"); if (t) edit(t.closest("li").dataset.k, (x) => { x.t = t.value.trim() || undefined; }); });

  // the species field (as in « Nouvelle observation »)
  const spIn = $("#so-sp"), sug = $("#so-sug"); let opts = [], act = -1;
  const draw = () => {
    const v = spIn.value.trim(); opts = M.search(v, 8); const fr = inFr();
    sug.innerHTML = opts.map((e, i) => `<li role="option" data-i="${i}" class="${i === act ? "on" : ""}"><b>${esc(e.n)}</b> ${badges(isNew({ e: e.id }, fr))}<small>${esc(e.sc || "")}</small></li>`).join("")
      + (v.length > 2 && !opts.some((e) => e.n.toLowerCase() === v.toLowerCase()) ? `<li role="option" data-new="1" class="${act === opts.length ? "on" : ""}">Autre espèce : <b>${esc(cap(v))}</b></li>` : "");
    sug.hidden = !v;
  };
  spIn.addEventListener("input", () => { act = -1; draw(); });
  spIn.addEventListener("keydown", (e) => {
    const n = sug.querySelectorAll("li").length;
    if (e.key === "ArrowDown") { act = Math.min(n - 1, act + 1); draw(); e.preventDefault(); }
    else if (e.key === "ArrowUp") { act = Math.max(0, act - 1); draw(); e.preventDefault(); }
    else if (e.key === "Enter" && !sug.hidden) { e.preventDefault(); const li = sug.querySelectorAll("li")[Math.max(0, act)]; if (li) li.dispatchEvent(new Event("mousedown", { bubbles: true })); }
  });
  sug.addEventListener("mousedown", (e) => { const li = e.target.closest("li"); if (!li) return; e.preventDefault(); if (li.dataset.new) add(null, cap(spIn.value.trim())); else add(opts[+li.dataset.i].id); });
  spIn.addEventListener("blur", () => setTimeout(() => { sug.hidden = true; }, 150));

  $("#so-awake").addEventListener("change", (e) => { const c = current(); c.awake = e.target.checked; save(c); wake(c.awake); });
  if (s.awake) wake(true);
  const tick = setInterval(() => { const el = $("#so-time"), c = current(); if (!el || !c) return clearInterval(tick); el.textContent = dur(Math.round((Date.now() - c.t0) / 60000)); }, 20000);
  $("#so-drop").addEventListener("click", () => {
    const c = current();
    if (!confirm(c.edit ? "Annuler les modifications ? La liste enregistrée ne change pas." : `Abandonner cette liste (${total(c)} ${plural(total(c), "espèce")}) ? Elle ne sera pas gardée.`)) return;
    unstore(KEY); stopTrack(); wake(false); pill(); go(c.edit ? `#/sortie/${c.id}` : "#/sortie");
  });
  $("#so-end").addEventListener("click", () => { const f = $("#so-fin"); f.hidden = false; f.scrollIntoView({ behavior: "smooth", block: "start" }); });
  $("#so-fin").addEventListener("submit", (e) => {
    e.preventDefault();
    const c = current(); if (!c.esp.length && !confirm("Aucune espèce notée. Enregistrer quand même (liste vide) ?")) return;
    const t1 = c.edit && c.t1 ? c.t1 : Date.now();
    const out = { id: c.id, d: c.d, h0: c.h0, h1: c.edit && c.h1 ? c.h1 : hhmm(t1), min: Math.max(1, Math.round((t1 - c.t0) / 60000)), t0: c.t0, t1, proto: c.proto,
      obs: Math.max(1, parseInt($("#so-obs").value, 10) || 1), all: c.proto !== "occasionnelle" && $("#so-all").checked, l: $("#so-l").value.trim(), p: c.p || "", cc: c.cc || "", reg: c.reg || "",
      lat: c.lat, lon: c.lon, km: c.proto === "itinerant" ? +(c.km || 0).toFixed(2) : 0, note: $("#so-note").value.trim(),
      esp: c.esp.map(({ k, ...x }) => x), trace: (c.trace || []).map(([a, b, t]) => [a, b, Math.round((t - c.t0) / 1000)]) };
    Object.keys(out).forEach((k) => { if (out[k] === "" || out[k] == null) delete out[k]; });
    const label = `Liste du ${fmtShort(c.d)}${out.l ? " · " + out.l : ""} (${total(c)} ${plural(total(c), "espèce")})`;
    if (c.edit) { const patch = { ...out }; delete patch.id; ["l", "note", "p", "cc", "reg", "lat", "lon", "trace"].forEach((k) => { if (!(k in patch)) patch[k] = null; }); S.apply({ kind: "set-sortie", id: c.id, patch }, label); }
    else S.apply({ kind: "add-sortie", sortie: out }, label);
    unstore(KEY); stopTrack(); wake(false); pill(); go(`#/sortie/${c.id}`);
  });
}

function startScreen(view) {
  const past = (M.db.sorties || []).slice().reverse();
  let pr = store("ro.sortie.proto") || "itinerant";
  view.innerHTML = `<div class="screen so"><h2>Commencer une liste</h2>
    <p class="cap">Comme sur eBird ou Faune-France : pendant ta sortie, tu notes <b>toutes</b> les espèces vues ou entendues, même celles déjà cochées. La durée, la distance et ta position sont prises par le téléphone. À la fin, tu exportes la liste vers eBird ou Faune-France.</p>
    <span class="lab">Type de sortie</span><div class="so-protos">${PROTOS.map((p) => `<button type="button" data-pr="${p.v}" aria-pressed="${p.v === pr}"><b>${p.t}</b><small>${p.d}</small></button>`).join("")}</div>
    <label>Observateurs<input class="field" type="number" min="1" id="so-obs0" value="1"></label>
    <div class="row"><button class="btn btn-primary btn-lg" type="button" id="so-go">Commencer maintenant</button></div>
    <h3>Mes listes <small>${past.length}</small></h3>
    <ul class="ticks so-past">${past.map((o) => `<li><a href="#/sortie/${o.id}"><b>${fmtShort(o.d)} · ${esc(o.l || "lieu inconnu")}</b><small>${esc(o.h0 || "")}${o.min ? " · " + dur(o.min) : ""}${o.km ? " · " + km(o.km) : ""} · ${o.esp.length} ${plural(o.esp.length, "espèce")} · ${proto(o.proto).t.toLowerCase()}</small></a></li>`).join("") || `<li class="muted">Pas encore de liste.</li>`}</ul></div>`;
  $$("[data-pr]").forEach((b) => b.addEventListener("click", () => { pr = b.dataset.pr; store("ro.sortie.proto", pr); $$("[data-pr]").forEach((x) => x.setAttribute("aria-pressed", x.dataset.pr === pr)); }));
  $("#so-go").addEventListener("click", () => {
    const t0 = Date.now();
    save({ id: uid(), d: todayIso(), t0, h0: hhmm(t0), proto: pr, obs: Math.max(1, parseInt($("#so-obs0").value, 10) || 1), km: 0, esp: [], trace: [], awake: false });
    track(); screenSortie(view); scrollTo(0, 0);
  });
}

// ---------- a finished list: what it brings, the species, the exports ----------
export function screenSortieView(view, id) {
  const o = (M.db.sorties || []).find((x) => x.id === id);
  if (!o) { view.innerHTML = `<div class="screen"><h2>Liste introuvable</h2><p><a href="#/sortie">← Mes listes</a></p></div>`; return; }
  const fr = isFrance(o.p), isNew = newness(), sp = o.esp.slice().sort(taxo);
  const news = sp.filter((x) => x.e && isNew(x, fr).length);
  const nb = (x) => (x.c === "X" ? "X" : x.c);
  view.innerHTML = `<div class="screen so"><p><a class="back" href="#/sortie">← Mes listes</a></p><h2>Liste du ${esc(fmtDay(o.d))}</h2>
    <p class="cap">${esc(o.l || "lieu inconnu")}${o.p ? ` (${esc(o.p)})` : ""}<br>${esc(o.h0 || "")}${o.h1 ? "–" + esc(o.h1) : ""}${o.min ? ` (${dur(o.min)})` : ""}${o.km ? " · " + km(o.km) : ""} · ${esc(proto(o.proto).t.toLowerCase())} · ${o.obs || 1} ${plural(o.obs || 1, "observateur")} · ${o.all ? "liste complète" : "liste incomplète"}${o.note ? `<br>${esc(o.note)}` : ""}</p>
    <div class="so-head"><div><b>${o.esp.length}</b><small>${plural(o.esp.length, "espèce")}</small></div><div><b>${o.esp.reduce((a, x) => a + (x.c === "X" ? 0 : x.c), 0)}</b><small>oiseaux comptés</small></div><div><b>${news.length}</b><small>${plural(news.length, "nouvelle coche", "nouvelles coches")}</small></div></div>
    ${news.length ? `<h3>À cocher dans tes listes</h3><p class="cap">Ces espèces ne sont pas encore dans tes listes (lifers, France, year list). « Cocher » ouvre la nouvelle observation déjà remplie.</p>
      <ul class="ticks so-new">${news.map((x) => `<li><span><b>${esc(nameOf(x))}</b> ${badges(isNew(x, fr))}</span><a class="btn btn-sm" href="#/ajout?${new URLSearchParams({ e: x.e, d: o.d, ...(x.lat != null ? { lat: x.lat, lon: x.lon } : o.lat != null ? { lat: o.lat, lon: o.lon } : {}), ...(o.l ? { l: o.l } : {}), t: [x.c === "X" ? "" : `${x.c} ind.`, x.t || ""].filter(Boolean).join(", ") })}">Cocher</a></li>`).join("")}</ul>` : ""}
    <h3>Exporter</h3>
    <div class="row wrap"><button class="btn" type="button" id="so-eb">eBird (.csv)</button><button class="btn" type="button" id="so-ff">Faune-France (Excel)</button><button class="btn" type="button" id="so-cp">Copier la liste</button></div>
    <details class="so-help"><summary>Comment importer ?</summary>
      <p><b>eBird</b> : sur ordinateur, va sur <a href="https://ebird.org/import/upload.form" target="_blank" rel="noopener">ebird.org → Envoyer des observations → Importer des données</a>, choisis le fichier et le format « eBird Record Format (Extended) ». eBird te fait ensuite vérifier le lieu et les noms d'espèces avant d'enregistrer la liste.</p>
      <p><b>Faune-France</b> : l'import de fichier n'est ouvert qu'aux comptes qui en ont le droit (à demander à l'administrateur de ton site local, la LPO de ta région). Avec ce droit, importe le fichier Excel et fais correspondre les colonnes. Sinon, « Copier la liste » te donne la liste à ressaisir dans NaturaList ou sur le site.</p></details>
    <h3>Les espèces <small>${o.esp.length}</small></h3>
    <ul class="ticks so-done">${sp.map((x) => `<li><span class="so-nm">${x.e ? `<a href="#/espece/${esc(x.e)}">${esc(nameOf(x))}</a>` : esc(nameOf(x))}<small>${esc(x.h || "")}${x.t ? " · " + esc(x.t) : ""}</small></span><b class="cnt">${nb(x)}</b></li>`).join("")}</ul>
    <div class="row"><button class="btn" type="button" id="so-mod">Modifier la liste</button><button class="btn danger" type="button" id="so-del">Supprimer</button></div></div>`;

  $("#so-eb").addEventListener("click", () => {
    const bad = o.esp.filter((x) => !x.e || !(M.esp.get(x.e) || {}).eb).map(nameOf);
    download(`ebird-${o.d}-${(o.l || "liste").replace(/[^\w-]+/g, "_").slice(0, 40)}.csv`, new Blob([ebirdCsv(o)], { type: "text/csv" }));
    toast(bad.length ? `Fichier prêt. ${bad.length} espèce(s) sans nom eBird, à choisir dans eBird : ${bad.join(", ")}` : "Fichier eBird prêt.");
  });
  $("#so-ff").addEventListener("click", async () => { try { await fauneXlsx(o); } catch (e) { toast(e.message, "error"); } });
  $("#so-cp").addEventListener("click", async () => {
    const txt = [`Liste du ${fmtShort(o.d)}${o.l ? ", " + o.l : ""}, ${o.h0 || ""}${o.h1 ? "-" + o.h1 : ""}${o.km ? ", " + km(o.km) : ""} : ${o.esp.length} ${plural(o.esp.length, "espèce")}`, ...sp.map((x) => `${nameOf(x)} : ${nb(x)}${x.t ? " (" + x.t + ")" : ""}`)].join("\n");
    try { await navigator.clipboard.writeText(txt); toast("Liste copiée."); } catch (_) { prompt("Copie la liste :", txt); }
  });
  $("#so-mod").addEventListener("click", () => {
    if (current()) { toast("Une liste est déjà en cours : termine-la d'abord.", "error"); return; }
    store(KEY, { ...o, edit: true, esp: o.esp.map((x) => ({ ...x, k: uid() })), trace: (o.trace || []).map(([a, b, s]) => [a, b, o.t0 + s * 1000]), awake: false });
    go("#/sortie");
  });
  $("#so-del").addEventListener("click", () => {
    if (!confirm(`Supprimer la liste du ${fmtShort(o.d)} (${o.esp.length} ${plural(o.esp.length, "espèce")}) ? Tu pourras l'annuler juste après avec « Annuler ».`)) return;
    S.apply({ kind: "del-sortie", id: o.id }, `Liste du ${fmtShort(o.d)} supprimée`); go("#/sortie");
  });
}

// ---------- the exports ----------
// eBird Record Format (Extended): no header row, one line per species, the effort repeated on each line; no quotes
// nor line breaks in the text
const clean = (v) => String(v ?? "").replace(/["\r\n]+/g, " ").replace(/,/g, ";").trim();
export function ebirdCsv(o) {
  const [y, m, d] = o.d.split("-"), miles = o.proto === "itinerant" ? Math.max(0.01, (o.km || 0) / 1.609344).toFixed(2) : "";
  const p = proto(o.proto), inc = p.v === "occasionnelle";
  return o.esp.slice().sort(taxo).map((x) => {
    const e = M.esp.get(x.e) || {}, sci = (e.eb || e.sc || "").split(" ");
    return [e.en || nameOf(x), sci[0] || "", sci.slice(1).join(" "), x.c === "X" ? "X" : x.c, x.t || "", o.l || "", o.lat ?? "", o.lon ?? "", `${m}/${d}/${y}`, o.h0 || "",
      o.cc === "FR" || !o.cc ? o.reg || "" : "", o.cc || "FR", p.eb, o.obs || 1, inc ? "" : o.min || "", inc ? "N" : o.all ? "Y" : "N", miles, "", `${o.note || ""} (Rencontre Ornitho)`.trim()].map(clean).join(",");
  }).join("\n") + "\n";
}
// Faune-France (Biolovision): an Excel file, a line per species with its own point, and the list (formulaire) it belongs to
async function fauneXlsx(o) {
  const X = await loadXlsx();
  const rows = o.esp.slice().sort(taxo).map((x) => { const e = M.esp.get(x.e) || {}; return {
    "Espèce": nameOf(x), "Nom scientifique": e.sc || e.eb || "", "Date": fmtShort(o.d), "Heure": x.h || o.h0 || "", "Nombre": x.c === "X" ? "" : x.c, "Estimation": x.c === "X" ? "présent" : "exact",
    "Latitude": x.lat ?? o.lat ?? "", "Longitude": x.lon ?? o.lon ?? "", "Lieu": o.l || "", "Remarque": x.t || "",
    "Liste complète": o.all ? "oui" : "non", "Heure de début du formulaire": o.h0 || "", "Heure de fin du formulaire": o.h1 || "", "ID de regroupement": o.id }; });
  const ws = X.utils.json_to_sheet(rows), wb = X.utils.book_new(); X.utils.book_append_sheet(wb, ws, "Liste");
  ws["!cols"] = [28, 26, 11, 7, 8, 10, 11, 11, 30, 30, 13, 14, 14, 14].map((w) => ({ wch: w }));
  const buf = X.write(wb, { bookType: "xlsx", type: "array" });
  download(`faune-france-${o.d}-${(o.l || "liste").replace(/[^\w-]+/g, "_").slice(0, 40)}.xlsx`, new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
}
