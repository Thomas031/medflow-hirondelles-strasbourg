import { ASSO, firebaseConfig } from "./firebase-config.js?v=3";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { initializeFirestore, getFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc, getDoc, getDocs, query, where, limit, setDoc, serverTimestamp, waitForPendingWrites }
  from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

/* ====================== Utilitaires ====================== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pad2 = n => String(n).padStart(2, "0");
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
const nowT = () => { const d = new Date(); return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
const get = (o, p) => p.split(".").reduce((a, k) => (a == null ? undefined : a[k]), o);
const set = (o, p, v) => { const ks = p.split("."); let a = o; ks.slice(0, -1).forEach(k => { a = a[k] ??= {}; }); if (v === undefined || v === "" || (Array.isArray(v) && !v.length)) delete a[ks.at(-1)]; else a[ks.at(-1)] = v; };
const empty = v => v == null || v === "" || (Array.isArray(v) && !v.length) || (typeof v === "object" && !Array.isArray(v) && !Object.keys(v).length);
const frDate = d => d ? new Date(d + "T00:00").toLocaleDateString("fr-FR", { weekday: "short", day: "2-digit", month: "short", year: "numeric" }) : "";
const toast = (m, err) => { const t = $("#toast"); t.textContent = m; t.className = "toast show" + (err ? " err" : ""); clearTimeout(toast.t); toast.t = setTimeout(() => t.className = "toast", 3200); };

/* ====================== Firebase ====================== */
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
let db, PERSIST = true;
try { db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }); }
catch { PERSIST = false; db = getFirestore(app); }
document.title = `Bilans · ${ASSO.nom} · MedFlow`;
$("#assoNom").textContent = ASSO.nom;

/* ====================== Contenu du bilan ====================== */
const MOTIFS = ["Malaise", "Chute", "Traumatisme", "Plaie / saignement", "Brûlure", "Douleur thoracique", "Difficulté respiratoire", "Réaction allergique", "Alcool / drogue", "Convulsions", "Détresse psychologique", "Piqûre / morsure", "Grossesse / gynéco", "Autre"];
const GESTES = {
  "Respiration / cœur": ["PLS", "Libération des voies aériennes", "Aspiration", "Oxygène", "Ventilation au BAVU", "Massage cardiaque", "DAE", "Désobstruction"],
  "Hémorragie": ["Compression manuelle", "Pansement compressif", "Garrot"],
  "Traumatisme": ["Immobilisation d'un membre", "Collier cervical", "Immobilisation du rachis", "Maintien de la tête"],
  "Plaies / brûlures": ["Nettoyage / désinfection", "Pansement", "Refroidissement de la brûlure", "Application de froid"],
  "Autres": ["Couverture de survie", "Jambes surélevées", "Position semi-assise", "Contrôle de la glycémie", "Resucrage", "Soutien psychologique", "Surveillance continue"]
};
const LESIONS = [["douleur", "Douleur", "#f5b301"], ["plaie", "Plaie", "#d8291a"], ["contusion", "Contusion", "#8a4fd3"], ["brulure", "Brûlure", "#f07a14"], ["fracture", "Fracture / déformation", "#1d6fd6"], ["autre", "Autre", "#2f2f2f"]];
const SECS = [["s-interv", "Intervention"], ["s-vict", "Victime"], ["s-motif", "Motif"], ["s-buv", "Urgence vitale"], ["s-comp", "Complément"], ["s-lesions", "Lésions"], ["s-gestes", "Gestes"], ["s-surv", "Surveillance"], ["s-dec", "Évacuation"], ["s-sig", "Signature"]];

// Schéma corporel : id, libellé face, libellé dos, forme, coordonnées. Les côtés D/G sont ceux du patient.
const REG = [
  ["tete", "Tête", "Tête (arrière)", "e", 100, 32, 22, 26], ["cou", "Cou", "Rachis cervical", "r", 90, 56, 20, 16, 6],
  ["thorax", "Thorax", "Dos (haut)", "r", 68, 72, 64, 56, 8], ["abdo", "Abdomen", "Lombaires", "r", 70, 128, 60, 44, 6],
  ["bassin", "Bassin", "Fessiers", "r", 68, 172, 64, 30, 8],
  ["epD", "Épaule D", "Épaule D", "e", 56, 82, 14, 12], ["epG", "Épaule G", "Épaule G", "e", 144, 82, 14, 12],
  ["brD", "Bras D", "Bras D", "r", 38, 94, 20, 50, 9], ["brG", "Bras G", "Bras G", "r", 142, 94, 20, 50, 9],
  ["avD", "Avant-bras D", "Avant-bras D", "r", 34, 146, 18, 50, 9], ["avG", "Avant-bras G", "Avant-bras G", "r", 148, 146, 18, 50, 9],
  ["maD", "Main D", "Main D", "e", 41, 208, 10, 14], ["maG", "Main G", "Main G", "e", 159, 208, 10, 14],
  ["cuD", "Cuisse D", "Cuisse D", "r", 68, 204, 30, 74, 12], ["cuG", "Cuisse G", "Cuisse G", "r", 102, 204, 30, 74, 12],
  ["geD", "Genou D", "Genou D", "e", 83, 285, 14, 10], ["geG", "Genou G", "Genou G", "e", 117, 285, 14, 10],
  ["jaD", "Jambe D", "Jambe D", "r", 70, 297, 26, 66, 10], ["jaG", "Jambe G", "Jambe G", "r", 104, 297, 26, 66, 10],
  ["piD", "Pied D", "Pied D", "e", 82, 376, 14, 9], ["piG", "Pied G", "Pied G", "e", 118, 376, 14, 9]
];
const regLabel = id => { const [f, k] = id.split(":"); const r = REG.find(x => x[0] === k); return r ? (f === "av" ? r[1] : r[2] + " (dos)").replace(" (arrière) (dos)", " (arrière)") : id; };
const lesCol = t => (LESIONS.find(l => l[0] === t) || [])[2] || "#888";
const lesLab = t => (LESIONS.find(l => l[0] === t) || [])[1] || t;

function bodySVG(lesions = {}, interactive = true) {
  const face = (f, title) => {
    const mirror = f === "ar";
    const shapes = REG.map(([k, , , s, a, b, c, d, rx]) => {
      const side = /[DG]$/.test(k);
      const id = `${f}:${k}`, t = lesions[id];
      const cls = t ? `t-${t}` : "";
      const attrs = `data-region="${id}" class="${cls}"`;
      if (s === "e") { const cx = mirror && side ? 200 - a : a; return `<ellipse ${attrs} cx="${cx}" cy="${b}" rx="${c}" ry="${d}"><title>${esc(regLabel(id))}</title></ellipse>`; }
      const x = mirror && side ? 200 - a - c : a; return `<rect ${attrs} x="${x}" y="${b}" width="${c}" height="${d}" rx="${rx}"><title>${esc(regLabel(id))}</title></rect>`;
    }).join("");
    return `<figure><svg class="body-svg ${interactive ? "" : "ro"}" viewBox="0 0 200 400" role="group" aria-label="${title}">${shapes}<text x="100" y="396" text-anchor="middle">${f === "av" ? "D" : "G"} ◂ ▸ ${f === "av" ? "G" : "D"}</text></svg><figcaption>${title}</figcaption></figure>`;
  };
  return `<div class="bodies">${face("av", "Face")}${face("ar", "Dos")}</div>`;
}

/* ====================== Constructeurs de champs ====================== */
const field = (label, inner, cls = "") => `<div class="f ${cls}"><label>${label}</label>${inner}</div>`;
const txt = (k, label, { type = "text", ph = "", cls = "", mode = "", quick = "" } = {}) =>
  field(label, `<input data-k="${k}" type="${type}" placeholder="${esc(ph)}" autocomplete="off" ${mode ? `inputmode="${mode}"` : ""}>${quick ? `<button type="button" class="quick" data-fill="${k}" data-val="${esc(quick)}">${esc(quick)}</button>` : ""}`, cls);
const area = (k, label, ph = "", cls = "") => field(label, `<textarea data-k="${k}" placeholder="${esc(ph)}"></textarea>`, cls);
const timeF = (k, label, cls = "") => field(label, `<div class="timef"><input data-k="${k}" type="time"><button type="button" class="now" data-now="${k}">Maintenant</button></div>`, cls);
const chips = (k, opts, { multi = false, cls = "" } = {}) => `<div class="chips ${cls}" role="group" data-k="${k}" data-multi="${multi ? 1 : 0}">${opts.map(o => { const [v, l, t] = Array.isArray(o) ? o : [o, o]; return `<button type="button" class="chip ${t || ""}" data-v="${esc(v)}" aria-pressed="false">${esc(l ?? v)}</button>`; }).join("")}</div>`;
const num = (k, label, { unit = "", start = 0, step = 1, dec = 0, cls = "" } = {}) =>
  `<div class="f ${cls}"><label>${label}${unit ? ` <small>(${unit})</small>` : ""}</label><div class="num" data-k="${k}" data-start="${start}" data-step="${step}" data-dec="${dec}"><button type="button" class="dn" aria-label="Diminuer">−</button><input inputmode="decimal" autocomplete="off"><button type="button" class="up" aria-label="Augmenter">+</button></div></div>`;
const sub = t => `<div class="sub-h">${t}</div>`;
const sec = (id, n, title, body, cls = "") => `<section class="sec ${cls}" id="${id}" data-sec="${id}"><h2><span class="n">${n}</span>${title}</h2><div class="sec-b">${body}</div></section>`;

function buildForm() {
  const s = [];
  s.push(sec("s-interv", 1, "Intervention", `
    <div class="grid">
      ${txt("interv.numero", "N° de fiche")}
      ${txt("interv.date", "Date", { type: "date" })}
      ${timeF("interv.hAppel", "Heure d'appel")}
      ${timeF("interv.hArrivee", "Prise en charge de la victime")}
      ${txt("interv.lieu", "Lieu / dispositif", { ph: "Ex : Marché de Noël – poste 2", cls: "span2" })}
      ${txt("interv.chef", "Chef d'équipe")}
      ${txt("interv.equipiers", "Équipiers")}
    </div>`));

  s.push(sec("s-vict", 2, "Victime", `
    <div class="f"><div class="lab">Identité</div>${chips("vict.inconnue", [["oui", "Identité inconnue"]], { multi: false })}</div>
    <div class="grid">
      ${txt("vict.nom", "Nom")}
      ${txt("vict.prenom", "Prénom")}
      ${field("Sexe", chips("vict.sexe", ["Femme", "Homme", "Autre"]))}
      <div class="f"><label for="x">Date de naissance <output data-age></output></label><input data-k="vict.naissance" type="date"></div>
      ${num("vict.ageApprox", "Âge approximatif (si inconnu)", { unit: "ans", start: 30 })}
      ${txt("vict.tel", "Téléphone", { type: "tel", mode: "tel" })}
      ${txt("vict.adresse", "Adresse", { cls: "span2" })}
      ${txt("vict.contact", "Personne à prévenir (nom, téléphone)", { cls: "span2" })}
    </div>`));

  s.push(sec("s-motif", 3, "Motif et circonstances", `
    <div class="f"><div class="lab">Motif d'intervention (plusieurs choix possibles)</div>${chips("motif.liste", MOTIFS, { multi: true })}</div>
    ${area("motif.circ", "Circonstances, mécanisme, ce que disent la victime et les témoins", "Ex : chute de sa hauteur sur le trottoir, pas de perte de connaissance")}`));

  s.push(sec("s-buv", 4, "Bilan d'urgence vitale", `
    <button type="button" class="bigbtn" id="buvOk">✓ Aucune détresse vitale : tout est normal</button>
    ${sub("Hémorragie")}
    ${chips("buv.hemo", [["Aucune", "Aucune", "ok"], ["Externe contrôlée", "Externe contrôlée", "warn"], ["Externe non contrôlée", "Externe non contrôlée", "bad"], ["Interne suspectée", "Interne suspectée", "bad"]])}
    ${sub("Conscience")}
    ${chips("buv.conscience", [["Consciente", "Consciente, répond", "ok"], ["Répond à la voix", "Répond à la voix", "warn"], ["Réagit à la douleur", "Réagit à la douleur", "bad"], ["Inconsciente", "Inconsciente", "bad"]])}
    ${sub("Respiration")}
    ${chips("buv.resp", [["Normale", "Normale", "ok"], ["Difficile", "Difficile", "warn"], ["Anormale", "Anormale (gasps)", "bad"], ["Absente", "Absente", "bad"]])}
    <div class="grid g2" style="margin-top:12px">
      ${num("buv.fr", "Fréquence resp.", { unit: "/min", start: 16 })}
      ${num("buv.spo2", "SpO₂", { unit: "%", start: 98 })}
    </div>
    ${sub("Circulation")}
    <div class="grid g2">
      ${num("buv.fc", "Pouls", { unit: "/min", start: 80 })}
      ${field("Rythme", chips("buv.rythme", [["Régulier", "Régulier", "ok"], ["Irrégulier", "Irrégulier", "warn"], ["Imperceptible", "Imperceptible", "bad"]]))}
    </div>
    <div class="f"><div class="lab">Signes associés</div>${chips("buv.signes", ["Pâleur", "Sueurs", "Cyanose", "Marbrures", "Peau froide"], { multi: true })}</div>
    <div class="grid g2">
      ${num("buv.tas", "Tension systolique", { unit: "mmHg", start: 120, step: 5 })}
      ${num("buv.tad", "Tension diastolique", { unit: "mmHg", start: 80, step: 5 })}
      ${num("buv.temp", "Température", { unit: "°C", start: 37, step: 0.1, dec: 1 })}
    </div>`, "vital"));

  const evaBtns = [...Array(11).keys()].map(i => `<button type="button" class="chip" data-v="${i}" aria-pressed="false" style="--c:hsl(${120 - i * 12} 65% 38%)">${i}</button>`).join("");
  s.push(sec("s-comp", 5, "Bilan complémentaire", `
    ${area("comp.sympt", "Plaintes et signes constatés", "Ex : douleur à la cheville droite, gonflement, ne peut pas poser le pied")}
    ${sub("Douleur")}
    <div class="f"><div class="lab">Intensité (0 = aucune, 10 = maximale)</div><div class="eva chips" data-k="comp.eva" data-multi="0" role="group">${evaBtns}</div><div class="eva-l"><span>Aucune</span><span>Maximale</span></div></div>
    <div class="grid">${txt("comp.dloc", "Localisation")}${txt("comp.ddepuis", "Depuis quand")}</div>
    ${sub("Antécédents")}
    <div class="grid">
      ${txt("comp.allergies", "Allergies", { quick: "Aucune connue" })}
      ${txt("comp.medic", "Traitements en cours", { quick: "Aucun" })}
      ${txt("comp.atcd", "Antécédents médicaux", { quick: "Aucun" })}
      ${txt("comp.repas", "Dernier repas / boisson")}
    </div>
    ${sub("Neurologique")}
    <div class="gcs">
      <div class="gcs-r"><b>Yeux</b>${chips("gcs.y", [["4", "4 spontanée"], ["3", "3 voix"], ["2", "2 douleur"], ["1", "1 aucune"]])}</div>
      <div class="gcs-r"><b>Verbal</b>${chips("gcs.v", [["5", "5 orientée"], ["4", "4 confuse"], ["3", "3 mots"], ["2", "2 sons"], ["1", "1 aucune"]])}</div>
      <div class="gcs-r"><b>Moteur</b>${chips("gcs.m", [["6", "6 obéit"], ["5", "5 oriente"], ["4", "4 évite"], ["3", "3 flexion"], ["2", "2 extension"], ["1", "1 aucune"]])}</div>
      <div class="gcs-t">Glasgow : <span data-gcs>—</span></div>
    </div>
    <div class="f"><div class="lab">Pupilles</div>${chips("comp.pupilles", [["Réactives", "Réactives", "ok"], ["Symétriques", "Symétriques", "ok"], ["Aréactives", "Aréactives", "bad"], ["Inégales", "Inégales", "bad"], ["Serrées", "Serrées", "warn"], ["Dilatées", "Dilatées", "warn"]], { multi: true })}</div>
    <div class="f"><div class="lab">Signes d'AVC</div>${chips("comp.avc", [["Visage asymétrique", "Visage asymétrique", "bad"], ["Faiblesse d'un bras", "Faiblesse d'un bras", "bad"], ["Trouble de la parole", "Trouble de la parole", "bad"]], { multi: true })}</div>
    <div class="grid">
      ${timeF("comp.avcH", "Heure de début des signes")}
      ${num("comp.gly", "Glycémie", { unit: "g/L", start: 1, step: 0.1, dec: 2 })}
    </div>`));

  s.push(sec("s-lesions", 6, "Lésions : où ?", `
    <div class="lt chips" id="ltypes" role="group" aria-label="Type de lésion">${LESIONS.map(([v, l, c], i) => `<button type="button" class="chip" data-t="${v}" style="--c:${c}" aria-pressed="${i === 0}">${l}</button>`).join("")}</div>
    <p class="note" style="margin:0 0 8px">Choisissez le type, puis touchez la zone du corps. Touchez à nouveau pour l'enlever. D et G = droite et gauche du patient.</p>
    <div id="bodyHost"></div>
    <div class="lesion-list" id="lesionList"></div>`));

  s.push(sec("s-gestes", 7, "Gestes réalisés", `
    ${Object.entries(GESTES).map(([g, l]) => `${sub(g)}${chips("gestes.liste", l, { multi: true })}`).join("")}
    <div class="grid" style="margin-top:12px">
      <div class="f" data-showif="gestes.liste:Oxygène">${num("gestes.o2", "Débit d'oxygène", { unit: "L/min", start: 15 }).replace(/^<div class="f ">|<\/div>$/g, "")}</div>
      <div class="f" data-showif="gestes.liste:DAE">${num("gestes.chocs", "Chocs délivrés", { unit: "", start: 1 }).replace(/^<div class="f ">|<\/div>$/g, "")}</div>
      <div data-showif="gestes.liste:Garrot">${timeF("gestes.garrotH", "Heure de pose du garrot")}</div>
    </div>
    ${sub("Régulation médicale")}
    <div class="grid">${timeF("reg.h", "Heure d'appel du 15 / 18")}${txt("reg.avis", "Avis / consignes reçus")}</div>
    ${area("gestes.note", "Autres gestes ou remarques")}`));

  s.push(sec("s-surv", 8, "Surveillance", `
    <p class="note" style="margin-top:0">Notez une mesure à chaque contrôle. Les valeurs hors repères adultes passent en orange.</p>
    <div id="survRows"></div>
    <button type="button" class="btn" id="addSurv" style="width:100%">＋ Ajouter une mesure</button>
    <div style="height:12px"></div>`));

  s.push(sec("s-dec", 9, "Décision et évacuation", `
    <div class="f"><div class="lab">Décision</div>${chips("dec.type", ["Laissé sur place", ["Refus de soins / transport", "Refus de soins / transport", "warn"], "Évacuation vers un hôpital"], { cls: "col" })}</div>
    <div data-showif="dec.type=Évacuation vers un hôpital">
      <div class="f"><div class="lab">Évacuation par</div>${chips("dec.vecteur", ["Sapeurs-pompiers", "SAMU / SMUR", "Ambulance privée", "Moyens de l'association", "Moyens propres"])}</div>
      <div class="grid">${txt("dec.dest", "Destination", { ph: "Ex : NHC Strasbourg" })}${txt("dec.transmis", "Bilan transmis à")}${timeF("dec.hDepart", "Heure de départ")}${timeF("dec.hArrivee", "Heure d'arrivée")}</div>
    </div>
    <div data-showif="dec.type=Laissé sur place">${area("dec.consignes", "Consignes données à la victime")}</div>`));

  s.push(sec("s-sig", 10, "Signatures", `
    ${txt("sig.nomSec", "Nom du secouriste qui signe le bilan")}
    <div class="f"><div class="lab">Signature du secouriste</div><canvas class="pad" data-pad="sec"></canvas><div class="pad-b"><span>Signez avec le doigt</span><button type="button" class="btn ghost small" data-clear="sec">Effacer</button></div></div>
    <div data-showif="dec.type=Refus de soins / transport">
      ${area("dec.refus", "Refus : la victime déclare refuser les soins ou le transport malgré les informations données.", "Précisions éventuelles")}
      <div class="f"><div class="lab">Signature de la victime (décharge)</div><canvas class="pad" data-pad="vict"></canvas><div class="pad-b"><span>La victime signe ici</span><button type="button" class="btn ghost small" data-clear="vict">Effacer</button></div></div>
    </div>`));

  return s.join("");
}

/* ====================== État & brouillon ====================== */
const blank = () => ({ interv: { date: today() }, surv: [], lesions: {}, sig: {} });
let started = false;
let S = blank(), user = null, lesionType = "douleur", lastSaved = null;
const dKey = () => `medflow:draft:${ASSO.id}:${user?.uid}`;
let dT;
function flushDraft() {
  clearTimeout(dT); if (!user || !started) return;
  try { localStorage.setItem(dKey(), JSON.stringify({ t: Date.now(), S })); $("#draftState").textContent = `Brouillon enregistré à ${nowT()}`; } catch { $("#draftState").textContent = "Brouillon non sauvegardé sur cet appareil"; }
}
function saveDraft() { clearTimeout(dT); dT = setTimeout(flushDraft, 350); }
// L'application peut être fermée ou mise en arrière-plan à tout moment : on sauvegarde aussitôt.
addEventListener("pagehide", flushDraft);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flushDraft(); });
const clearDraft = () => { try { localStorage.removeItem(dKey()); } catch { } };
function hasContent(st) { const c = JSON.parse(JSON.stringify(st || {})); if (c.interv) delete c.interv.date; return Object.values(c).some(v => !empty(v)); }

/* ====================== Repères (affichage uniquement) ====================== */
const FLAG = { "buv.fc": v => v < 50 || v > 120, "buv.fr": v => v < 10 || v > 25, "buv.spo2": v => v < 94, "buv.tas": v => v < 90 || v > 180, "buv.temp": v => v < 35.5 || v > 38, "comp.gly": v => v < 0.7 || v > 1.8 };
const ROWFLAG = { fc: FLAG["buv.fc"], fr: FLAG["buv.fr"], spo2: FLAG["buv.spo2"] };
function ageOf(st) {
  const b = st.vict?.naissance; if (b) { const d = new Date(b), n = new Date(st.interv?.date || today()); let a = n.getFullYear() - d.getFullYear(); if (n < new Date(n.getFullYear(), d.getMonth(), d.getDate())) a--; return a >= 0 ? a : null; }
  return st.vict?.ageApprox ? Number(st.vict.ageApprox) : null;
}
const adult = () => { const a = ageOf(S); return a == null || a >= 15; };

/* ====================== Rendu / synchronisation UI ====================== */
const form = $("#form");
function sync() {
  const focused = document.activeElement;
  $$("[data-k]", form).forEach(el => {
    const k = el.dataset.k, v = get(S, k);
    if (el.classList.contains("chips")) {
      const cur = Array.isArray(v) ? v : (v == null ? [] : [String(v)]);
      $$(".chip", el).forEach(b => b.setAttribute("aria-pressed", cur.includes(b.dataset.v)));
    } else if (el.classList.contains("num")) {
      const i = $("input", el); if (i !== focused) i.value = v ?? "";
      el.classList.toggle("warn", !!(FLAG[k] && v !== undefined && v !== "" && adult() && FLAG[k](Number(v))));
    } else if (el !== focused) el.value = v ?? "";
  });
  // Affichage conditionnel
  $$("[data-showif]", form).forEach(el => {
    const c = el.dataset.showif; let ok;
    if (c.includes(":")) { const [p, val] = c.split(":"); ok = (get(S, p) || []).includes(val); }
    else { const [p, val] = c.split("="); ok = get(S, p) === val; }
    el.hidden = !ok;
  });
  // Calculs
  const a = ageOf(S); const o = $("[data-age]", form); if (o) o.textContent = S.vict?.naissance && a != null ? `${a} ans` : "";
  const { y, v, m } = S.gcs || {}; $("[data-gcs]", form).textContent = y && v && m ? `${+y + +v + +m} / 15` : (y || v || m ? "incomplet" : "—");
  // Lésions
  $("#bodyHost").innerHTML = bodySVG(S.lesions, true);
  $("#lesionList").innerHTML = Object.entries(S.lesions).map(([id, t]) => `<span class="pill" style="--c:${lesCol(t)}"><i></i>${esc(lesLab(t))} · ${esc(regLabel(id))}<button type="button" data-unles="${id}" aria-label="Retirer">✕</button></span>`).join("");
  $$("#ltypes .chip").forEach(b => b.setAttribute("aria-pressed", b.dataset.t === lesionType));
  initPads();
  navDone();
}
function renderSurv() {
  $("#survRows").innerHTML = S.surv.map((r, i) => `<div class="srow" data-i="${i}">
    <div class="srow-h"><b>Mesure ${i + 1}</b><input type="time" data-f="h" value="${esc(r.h || "")}"><button type="button" class="now btn small" data-snow="${i}">Maintenant</button><span class="sp"></span><button type="button" class="btn ghost small danger" data-sdel="${i}" aria-label="Supprimer la mesure">✕</button></div>
    <div class="sgrid">
      <div><label>Conscience</label><select data-f="c"><option value="">—</option>${["Consciente", "Voix", "Douleur", "Inconsciente"].map(o => `<option ${r.c === o ? "selected" : ""}>${o}</option>`).join("")}</select></div>
      ${[["fc", "Pouls"], ["fr", "FR"], ["spo2", "SpO₂"], ["ta", "Tension"], ["eva", "Douleur"]].map(([f, l]) => `<div><label>${l}</label><input data-f="${f}" inputmode="${f === "ta" ? "text" : "numeric"}" value="${esc(r[f] || "")}" class="${r[f] && ROWFLAG[f] && adult() && ROWFLAG[f](Number(r[f])) ? "warn" : ""}"></div>`).join("")}
    </div></div>`).join("") || `<p class="empty" style="padding:12px">Aucune mesure pour l'instant.</p>`;
}
function navDone() {
  $$("#secnav a").forEach(a => {
    const id = a.dataset.id, sec = document.getElementById(id);
    let has = $$("[data-k]", sec).some(el => { const k = el.dataset.k; if (k === "interv.date") return false; return !empty(get(S, k)); });
    if (id === "s-lesions") has = !empty(S.lesions);
    if (id === "s-surv") has = S.surv.length > 0;
    if (id === "s-sig") has = has || !empty(S.sig);
    a.classList.toggle("has", has);
  });
}

/* ====================== Événements du formulaire ====================== */
const change = () => { sync(); saveDraft(); };
form.addEventListener("input", e => {
  const t = e.target;
  if (t.matches("[data-f]")) { // ligne de surveillance
    const i = +t.closest(".srow").dataset.i, f = t.dataset.f; S.surv[i][f] = t.value;
    if (ROWFLAG[f]) t.classList.toggle("warn", !!(t.value && adult() && ROWFLAG[f](Number(t.value))));
    saveDraft(); navDone(); return;
  }
  const n = t.closest(".num");
  if (n) { const v = t.value.replace(",", ".").trim(); set(S, n.dataset.k, v === "" || isNaN(v) ? undefined : v); }
  else if (t.dataset.k) set(S, t.dataset.k, t.value);
  else return;
  change();
});
form.addEventListener("click", e => {
  const t = e.target;
  let b;
  if ((b = t.closest(".chips .chip[data-v]"))) {
    const g = b.closest(".chips"), k = g.dataset.k, v = b.dataset.v;
    if (g.dataset.multi === "1") { const c = [...(get(S, k) || [])]; const i = c.indexOf(v); i < 0 ? c.push(v) : c.splice(i, 1); set(S, k, c); }
    else set(S, k, get(S, k) === v ? undefined : v);
    return change();
  }
  if ((b = t.closest(".num button"))) {
    const n = b.closest(".num"), k = n.dataset.k, st = +n.dataset.step, dec = +n.dataset.dec, cur = parseFloat(get(S, k));
    const nv = isNaN(cur) ? +n.dataset.start : Math.max(0, cur + (b.classList.contains("up") ? st : -st));
    set(S, k, nv.toFixed(dec)); return change();
  }
  if ((b = t.closest("[data-now]"))) { set(S, b.dataset.now, nowT()); return change(); }
  if ((b = t.closest("[data-fill]"))) { set(S, b.dataset.fill, b.dataset.val); return change(); }
  if (t.closest("#buvOk")) { set(S, "buv.hemo", "Aucune"); set(S, "buv.conscience", "Consciente"); set(S, "buv.resp", "Normale"); set(S, "buv.rythme", "Régulier"); toast("Urgence vitale : aucune détresse"); return change(); }
  if ((b = t.closest("#ltypes .chip"))) { lesionType = b.dataset.t; return sync(); }
  if ((b = t.closest("[data-region]"))) { const id = b.dataset.region; if (S.lesions[id] === lesionType) delete S.lesions[id]; else S.lesions[id] = lesionType; return change(); }
  if ((b = t.closest("[data-unles]"))) { delete S.lesions[b.dataset.unles]; return change(); }
  if (t.closest("#addSurv")) { S.surv.push({ h: nowT() }); renderSurv(); saveDraft(); navDone(); return; }
  if ((b = t.closest("[data-sdel]"))) { S.surv.splice(+b.dataset.sdel, 1); renderSurv(); saveDraft(); navDone(); return; }
  if ((b = t.closest("[data-snow]"))) { S.surv[+b.dataset.snow].h = nowT(); renderSurv(); saveDraft(); return; }
  if ((b = t.closest("[data-clear]"))) { clearPad(b.dataset.clear); return; }
});

/* ====================== Signatures ====================== */
function padCtx(c) { const x = c.getContext("2d"); return x; }
function whiten(c) { const x = padCtx(c); x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.restore(); }
function initPads() {
  $$("canvas.pad", form).forEach(c => {
    if (c.dataset.init || !c.clientWidth) return;
    c.dataset.init = 1;
    const k = c.dataset.pad, dpr = Math.min(window.devicePixelRatio || 1, 2), w = c.clientWidth, h = c.clientHeight;
    c.width = w * dpr; c.height = h * dpr;
    const x = padCtx(c); x.scale(dpr, dpr); x.lineWidth = 2.4; x.lineCap = "round"; x.lineJoin = "round"; x.strokeStyle = "#111";
    whiten(c);
    if (S.sig?.[k]) { const im = new Image(); im.onload = () => x.drawImage(im, 0, 0, w, h); im.src = S.sig[k]; }
    let drawing = false;
    const pos = e => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    c.addEventListener("pointerdown", e => { drawing = true; c.setPointerCapture(e.pointerId); const [a, b] = pos(e); x.beginPath(); x.moveTo(a, b); x.lineTo(a + .1, b + .1); x.stroke(); });
    c.addEventListener("pointermove", e => { if (!drawing) return; const [a, b] = pos(e); x.lineTo(a, b); x.stroke(); });
    const end = () => { if (!drawing) return; drawing = false; (S.sig ??= {})[k] = c.toDataURL("image/jpeg", 0.7); saveDraft(); navDone(); };
    c.addEventListener("pointerup", end); c.addEventListener("pointercancel", end);
  });
}
function clearPad(k) { const c = $(`canvas[data-pad="${k}"]`, form); if (!c) return; whiten(c); delete S.sig?.[k]; saveDraft(); navDone(); }

/* ====================== Navigation sections ====================== */
function buildNav() {
  $("#secnav").innerHTML = SECS.map(([id, l]) => `<a href="#${id}" data-id="${id}"><i></i>${l}</a>`).join("");
  $("#secnav").addEventListener("click", e => { const a = e.target.closest("a"); if (!a) return; e.preventDefault(); document.getElementById(a.dataset.id).scrollIntoView({ behavior: "smooth", block: "start" }); });
  const io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { $$("#secnav a").forEach(a => a.classList.toggle("on", a.dataset.id === en.target.id)); const nav = $("#secnav"), p = $(`#secnav a[data-id="${en.target.id}"]`); if (p) nav.scrollTo({ left: p.offsetLeft - nav.clientWidth / 2 + p.clientWidth / 2, behavior: "smooth" }); } }), { rootMargin: "-30% 0px -65% 0px" });
  $$(".sec", form).forEach(s => io.observe(s));
}

/* ====================== Enregistrement ====================== */
function review() {
  const v = S.vict || {}, w = [];
  if (!v.nom && !v.prenom && !v.inconnue) w.push("Identité de la victime non renseignée");
  if (empty(S.motif?.liste) && !S.motif?.circ) w.push("Motif d'intervention non renseigné");
  if (!S.buv?.conscience || !S.buv?.resp) w.push("Bilan d'urgence vitale incomplet");
  if (!S.dec?.type) w.push("Décision non renseignée");
  if (!S.sig?.sec) w.push("Signature du secouriste manquante");
  if (S.dec?.type === "Refus de soins / transport" && !S.sig?.vict) w.push("Signature de la victime manquante (refus)");
  return w;
}
$("#saveBtn").onclick = () => {
  const w = review(), d = $("#dlg");
  d.innerHTML = `<h2>Enregistrer le bilan ?</h2>
    <p><b>${esc([S.vict?.nom?.toUpperCase(), S.vict?.prenom].filter(Boolean).join(" ") || (S.vict?.inconnue ? "Victime non identifiée" : "Victime sans nom"))}</b>${S.interv?.lieu ? " · " + esc(S.interv.lieu) : ""}</p>
    ${w.length ? `<p class="chk-w">À vérifier :</p><ul>${w.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : `<p class="chk-ok">✓ Le bilan est complet.</p>`}
    <p class="note">Un bilan enregistré ne peut plus être modifié.</p>
    <div class="row"><button class="btn" value="no">Revenir au bilan</button><button class="btn primary" value="yes">Enregistrer</button></div>`;
  d.querySelectorAll("button").forEach(b => b.onclick = () => { d.close(); if (b.value === "yes") save(); });
  d.showModal();
};
async function save() {
  const btn = $("#saveBtn"); btn.disabled = true;
  const bilan = JSON.parse(JSON.stringify(S)), v = bilan.vict || {};
  const ref = doc(collection(db, "bilans"));
  const payload = {
    schema: 2, asso: ASSO.id, auteurUid: user.uid, auteurEmail: user.email, creeLe: serverTimestamp(),
    date: bilan.interv?.date || today(), heure: bilan.interv?.hArrivee || bilan.interv?.hAppel || "",
    nom: v.nom || "", prenom: v.prenom || "", lieu: bilan.interv?.lieu || "", numero: bilan.interv?.numero || "",
    motif: bilan.motif?.liste || [], decision: bilan.dec?.type || "", bilan
  };
  let synced = false, failed = null;
  const p = setDoc(ref, payload).then(() => { synced = true; }).catch(e => { failed = e; });
  await Promise.race([p, new Promise(r => setTimeout(r, 3500))]);
  btn.disabled = false;
  if (failed) { console.error(failed); toast("Échec de l'enregistrement. Le bilan reste en brouillon.", true); return; }
  if (!synced && !PERSIST) { toast("Pas de connexion : le bilan reste en brouillon sur cet appareil.", true); return; }
  clearDraft();
  showDone({ id: ref.id, ...payload, creeLe: null }, synced);
  if (!synced) waitForPendingWrites(db).then(() => toast("Bilan synchronisé")).catch(() => { });
}
function showDone(d, synced) {
  $("#formView").hidden = true; $("#bar").hidden = true; $("#doneView").hidden = false;
  $("#doneView").innerHTML = `<div class="done"><div class="big-ok">✓</div><h2>Bilan enregistré</h2>
    <p>${synced ? "Il est dans la liste des bilans de l'association." : "Pas de réseau : il sera envoyé automatiquement dès que la connexion revient."}</p>
    <div class="row"><button class="btn primary big" id="newB">Nouveau bilan</button><button class="btn big" id="seeB">Voir la fiche</button></div></div>`;
  $("#newB").onclick = () => newBilan(true);
  $("#seeB").onclick = () => { setTab("list"); openDetail(d); };
  window.scrollTo(0, 0);
}
function newBilan(force) {
  if (!force && hasContent(S) && !confirm("Effacer le bilan en cours et en commencer un nouveau ?")) return;
  S = blank(); clearDraft(); $("#doneView").hidden = true; setTab("new"); renderSurv(); resetPads(); sync(); $("#draftBanner").hidden = true; window.scrollTo(0, 0);
}
function resetPads() { $$("canvas.pad", form).forEach(c => { if (c.dataset.init) whiten(c); }); }

/* ====================== Liste & fiche ====================== */
let cache = [], range = "jour";
function setTab(w) {
  const isList = w === "list";
  $("#tabNew").setAttribute("aria-selected", !isList); $("#tabList").setAttribute("aria-selected", isList);
  $("#listView").hidden = !isList;
  const done = !$("#doneView").hidden;
  $("#formView").hidden = isList || done; $("#bar").hidden = isList || done;
  if (!isList && done) { $("#doneView").hidden = false; }
  if (isList) { $("#doneView").hidden = true; $("#detail").hidden = true; $("#list").hidden = false; $(".listbar").hidden = false; loadList(); }
  window.scrollTo(0, 0);
}
$("#tabNew").onclick = () => { $("#doneView").hidden = true; setTab("new"); };
$("#tabList").onclick = () => setTab("list");
async function loadList() {
  $("#list").innerHTML = `<p class="empty">Chargement…</p>`;
  try {
    const snap = await getDocs(query(collection(db, "bilans"), where("asso", "==", ASSO.id), limit(300)));
    cache = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (`${b.date || ""}${b.heure || ""}`).localeCompare(`${a.date || ""}${a.heure || ""}`));
    renderList();
  } catch (e) { console.error(e); $("#list").innerHTML = `<div class="msg err">Impossible de charger les bilans. Vérifiez la connexion.</div>`; }
}
function renderList() {
  const q = $("#search").value.toLowerCase().trim(), t = today();
  const lim = range === "jour" ? t : range === "semaine" ? new Date(Date.now() - 6 * 864e5).toISOString().slice(0, 10) : "";
  const items = cache.filter(b => (!lim || (b.date || "") >= lim) && (!q || [b.nom, b.prenom, b.lieu, b.numero].join(" ").toLowerCase().includes(q)));
  $("#list").innerHTML = items.length ? items.map(b => `<button class="item" data-id="${esc(b.id)}">
    <h3>${esc((b.nom || "").toUpperCase())} ${esc(b.prenom || "")}${!b.nom && !b.prenom ? "Victime non identifiée" : ""}</h3>
    <div class="m">${esc(frDate(b.date))} ${esc(b.heure || "")}${b.lieu ? " · " + esc(b.lieu) : ""}${b.numero ? " · fiche " + esc(b.numero) : ""}</div>
    <div class="tags">${(b.motif || []).map(m => `<span class="tag">${esc(m)}</span>`).join("")}${b.decision ? `<span class="tag ${/Refus/.test(b.decision) ? "hot" : ""}">${esc(b.decision)}</span>` : ""}</div></button>`).join("") : `<p class="empty">Aucun bilan sur cette période.</p>`;
}
$("#search").addEventListener("input", renderList);
$("#range").addEventListener("click", e => { const b = e.target.closest(".chip"); if (!b) return; range = b.dataset.v; $$("#range .chip").forEach(x => x.setAttribute("aria-pressed", x === b)); renderList(); });
$("#list").addEventListener("click", e => { const it = e.target.closest(".item"); if (it) openDetail(cache.find(b => b.id === it.dataset.id)); });

const kv = (l, v, wide) => { if (Array.isArray(v)) v = v.join(", "); return v ? `<div class="kv ${wide ? "wide" : ""}"><span>${esc(l)}</span><b>${esc(v)}</b></div>` : ""; };
const blk = (t, inner, cls = "") => inner.trim() ? `<section class="fb ${cls}"><h3>${t}</h3><div class="kvs">${inner}</div></section>` : "";
function ficheHTML(d) {
  const b = d.bilan || {}, i = b.interv || {}, v = b.vict || {}, u = b.buv || {}, c = b.comp || {}, g = b.gcs || {}, ge = b.gestes || {}, de = b.dec || {};
  const age = ageOf(b);
  const gcs = g.y && g.v && g.m ? `${+g.y + +g.v + +g.m}/15 (Y${g.y} V${g.v} M${g.m})` : "";
  const les = Object.entries(b.lesions || {}).map(([id, t]) => `${lesLab(t)} : ${regLabel(id)}`).join("\n");
  return `<article class="fiche">
    <div class="fiche-h"><div><h2>Fiche bilan secouriste</h2><div class="m">${esc(ASSO.nom)} · MedFlow</div></div>
    <div class="m" style="text-align:right">${esc(frDate(i.date || d.date))}<br>${i.numero ? "Fiche n° " + esc(i.numero) : ""}</div></div>
    ${blk("Intervention", kv("Lieu / dispositif", i.lieu) + kv("Heure d'appel", i.hAppel) + kv("Prise en charge", i.hArrivee) + kv("Chef d'équipe", i.chef) + kv("Équipiers", i.equipiers))}
    ${blk("Victime", kv("Nom", [v.nom?.toUpperCase(), v.prenom].filter(Boolean).join(" ") || (v.inconnue ? "Identité inconnue" : "")) + kv("Sexe", v.sexe) + kv("Naissance", v.naissance ? frDate(v.naissance) : "") + kv("Âge", age != null ? age + " ans" + (v.naissance ? "" : " (approx.)") : "") + kv("Adresse", v.adresse) + kv("Téléphone", v.tel) + kv("Personne à prévenir", v.contact))}
    ${blk("Motif et circonstances", kv("Motif", b.motif?.liste) + kv("Circonstances", b.motif?.circ, 1))}
    ${blk("Bilan d'urgence vitale", kv("Hémorragie", u.hemo) + kv("Conscience", u.conscience) + kv("Respiration", u.resp) + kv("Fréq. respiratoire", u.fr && u.fr + " /min") + kv("SpO₂", u.spo2 && u.spo2 + " %") + kv("Pouls", u.fc && u.fc + " /min") + kv("Rythme", u.rythme) + kv("Signes associés", u.signes) + kv("Tension", u.tas && (u.tas + "/" + (u.tad || "?") + " mmHg")) + kv("Température", u.temp && u.temp + " °C"), "vital")}
    ${blk("Bilan complémentaire", kv("Plaintes / signes", c.sympt, 1) + kv("Douleur", c.eva != null ? c.eva + "/10" : "") + kv("Localisation douleur", c.dloc) + kv("Depuis", c.ddepuis) + kv("Allergies", c.allergies) + kv("Traitements", c.medic) + kv("Antécédents", c.atcd) + kv("Dernier repas", c.repas) + kv("Glasgow", gcs) + kv("Pupilles", c.pupilles) + kv("Signes d'AVC", c.avc) + kv("Début signes AVC", c.avcH) + kv("Glycémie", c.gly && c.gly + " g/L"))}
    ${Object.keys(b.lesions || {}).length ? `<section class="fb"><h3>Lésions</h3>${bodySVG(b.lesions, false)}<div class="kvs">${kv("Détail", les, 1)}</div></section>` : ""}
    ${blk("Gestes réalisés", kv("Gestes", ge.liste, 1) + kv("Débit O₂", ge.o2 && ge.o2 + " L/min") + kv("Chocs DAE", ge.chocs) + kv("Garrot posé à", ge.garrotH) + kv("Appel 15/18", b.reg?.h) + kv("Avis / consignes", b.reg?.avis) + kv("Remarques", ge.note, 1))}
    ${(b.surv || []).length ? `<section class="fb"><h3>Surveillance</h3><div style="overflow-x:auto"><table class="ftable"><tr><th>Heure</th><th>Conscience</th><th>Pouls</th><th>FR</th><th>SpO₂</th><th>Tension</th><th>Douleur</th></tr>${b.surv.map(r => `<tr><td>${esc(r.h)}</td><td>${esc(r.c)}</td><td>${esc(r.fc)}</td><td>${esc(r.fr)}</td><td>${esc(r.spo2)}</td><td>${esc(r.ta)}</td><td>${esc(r.eva)}</td></tr>`).join("")}</table></div></section>` : ""}
    ${blk("Décision et évacuation", kv("Décision", de.type) + kv("Évacuation par", de.vecteur) + kv("Destination", de.dest) + kv("Transmis à", de.transmis) + kv("Départ", de.hDepart) + kv("Arrivée", de.hArrivee) + kv("Consignes", de.consignes, 1) + kv("Refus", de.refus, 1))}
    <section class="fb"><h3>Signatures</h3><div class="kvs">${kv("Secouriste", b.sig?.nomSec)}
      ${b.sig?.sec ? `<div class="kv"><span>Signature du secouriste</span><img class="sigimg" alt="Signature" src="${esc(b.sig.sec)}"></div>` : ""}
      ${b.sig?.vict ? `<div class="kv"><span>Signature de la victime</span><img class="sigimg" alt="Signature victime" src="${esc(b.sig.vict)}"></div>` : ""}</div></section>
    <p class="note">Saisi par ${esc(d.auteurEmail || "")}.</p></article>`;
}
function openDetail(d) {
  $("#list").hidden = true; $(".listbar").hidden = true; $("#detail").hidden = false;
  $("#detail").innerHTML = `<div class="actions"><button class="btn" id="back">← Retour à la liste</button><button class="btn primary" id="print">Imprimer / PDF</button></div>${ficheHTML(d)}`;
  $("#back").onclick = () => { $("#detail").hidden = true; $("#list").hidden = false; $(".listbar").hidden = false; };
  $("#print").onclick = () => window.print();
  window.scrollTo(0, 0);
}

/* ====================== Connexion ====================== */
$("#showPwd").onclick = () => { const p = $("#pwd"); const h = p.type === "password"; p.type = h ? "text" : "password"; $("#showPwd").textContent = h ? "Masquer" : "Afficher"; };
const showMsg = (t) => $("#loginMsg").innerHTML = t ? `<div class="msg err">${esc(t)}</div>` : "";
$("#loginForm").addEventListener("submit", async e => {
  e.preventDefault(); showMsg(""); const b = $("#loginBtn"); b.disabled = true; b.textContent = "Connexion…";
  try { await signInWithEmailAndPassword(auth, $("#email").value.trim(), $("#pwd").value); }
  catch (err) {
    const c = err.code || "";
    showMsg(c.includes("network") ? "Pas de connexion internet." : c.includes("too-many") ? "Trop d'essais. Réessayez dans quelques minutes." : c.includes("api-key") || c.includes("invalid-api") ? "Configuration Firebase invalide." : "Email ou mot de passe incorrect.");
    console.error(err.code);
  }
  b.disabled = false; b.textContent = "Se connecter";
});
$("#logout").onclick = () => signOut(auth);

function netState() { $("#net").hidden = navigator.onLine; }
addEventListener("online", netState); addEventListener("offline", netState); netState();

onAuthStateChanged(auth, async u => {
  user = u;
  const on = !!u;
  $("#login").hidden = on; $("#app").hidden = !on; $("#logout").hidden = !on; $("#who").hidden = !on;
  if (!u) { $("#bar").hidden = true; return; }
  $("#who").textContent = u.email;
  let prof = null;
  try { prof = await getDoc(doc(db, "users", u.uid)); } catch (e) { console.error(e); }
  if (!prof?.exists() || prof.data().asso !== ASSO.id) { await signOut(auth); showMsg("Ce compte n'a pas accès à cet espace."); return; }
  if (!started) { started = true; form.innerHTML = buildForm(); buildNav(); }
  // Brouillon
  S = blank();
  try { const raw = localStorage.getItem(dKey()); if (raw) { const o = JSON.parse(raw); if (hasContent(o.S)) { S = { ...blank(), ...o.S }; const bn = $("#draftBanner"); bn.hidden = false; bn.innerHTML = `<span>Brouillon repris (${new Date(o.t).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })})</span><button class="btn small" id="dropDraft">Nouveau bilan</button>`; $("#dropDraft").onclick = () => newBilan(false); } } } catch { }
  $("#doneView").hidden = true; setTab("new"); renderSurv(); sync();
  document.documentElement.style.setProperty("--topH", $(".top").offsetHeight + "px");
});
