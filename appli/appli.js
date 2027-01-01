/* Henkin, l’appli. Tout se passe dans le navigateur : rien n’est envoyé. */
{
const $ = i => document.getElementById(i);
const L = window.OFFRES || [];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

/* ---------- dates et montants ---------- */
const jour = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const AUJ = () => jour(new Date());
const lu = s => { const [a, m, j] = s.split('-'); return new Date(+a, m - 1, +j); };
const fr = s => s ? lu(s).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: s.slice(0, 4) === AUJ().slice(0, 4) ? undefined : 'numeric' }).replace(/^1 /, '1er ') : '';
const court = s => s ? lu(s).toLocaleDateString('fr-FR') : '';
const jours = d => Math.round((lu(d) - lu(AUJ())) / 864e5);
const reste = d => { const n = jours(d); return n < 0 ? 'Date dépassée' : n === 0 ? "Dernier jour aujourd’hui" : n === 1 ? 'Plus que 1 jour' : `Plus que ${n} jours`; };
const net = o => o.montant.replace('~', '').replace(' ', '\u00a0');
const max = o => o.montant[0] === '~';
const euros = o => /€/.test(o.montant) ? parseFloat(o.montant.replace('~', '').replace(',', '.')) : 0;
const eur = n => n.toLocaleString('fr-FR', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }) + '\u00a0€';
/* date limite : la plus proche entre celle de l’offre et « sous N jours après l’achat » */
function limite(o, achat) {
  const n = /dossier sous (\d+) jours/i.exec(o.produit), l = [o.dossier || ''];
  if (n && achat) { const d = lu(achat); d.setDate(d.getDate() + +n[1]); l.push(jour(d)); }
  return l.filter(Boolean).sort()[0] || '';
}
const fini = o => (o.dossier || o.au) < AUJ();

/* ---------- données gardées sur l’appareil ---------- */
const FAM = 'henkin-famille-1', ENV = 'henkin-envies-1', VUES = 'henkin-vues-1', GUIDE = 'henkin-guide-1', PARTVU = 'henkin-partage-vu', ADRESSE = 'https://henkin-fr.github.io/appli/';
const CLE = 'henkin-essai-1', INF = 'henkin-infos-1', PASGARDE = 'henkin-pas-garder';
const CH = [['prenom', 'Prénom', 'given-name'], ['nom', 'Nom', 'family-name'], ['adresse', 'Adresse', 'street-address'], ['cp', 'Code postal', 'postal-code'], ['ville', 'Ville', 'address-level2'], ['mail', 'E-mail', 'email'], ['tel', 'Téléphone', 'tel']];
const PIECES = [[0, 'J’ai la facture ou le ticket'], [1, 'J’ai une photo de l’étiquette de la boîte'], [2, 'J’ai mon RIB'], [3, 'Mon modèle exact est dans le règlement']];
/* une seule prochaine action par dossier */
const GESTES = [[1, 'Gardez la boîte, photographiez l’étiquette'], [0, 'Retrouvez la facture ou le ticket'], [3, 'Vérifiez votre modèle dans le règlement'], [2, 'Préparez votre RIB']];
const FAITS = ['Facture retrouvée', 'Étiquette gardée', 'RIB prêt', 'Modèle vérifié'];
const sansBoite = o => o.rayon === 'box';
const RAYONS = { linge: 'Électroménager', cuisine: 'Cuisine', tele: 'Télé et son', tel: 'Téléphone et ordi', brico: 'Bricolage', courses: 'Courses', beaute: 'Beauté et santé', bebe: 'Bébé', animaux: 'Animaux', box: 'Box internet' };
let infos = {}, brouillon = null;
try { infos = JSON.parse(localStorage.getItem(INF)) || {}; } catch {}
const infosDe = a => a.qui ? S.famille.find(p => p.id === a.qui)?.i || {} : infos;
const aInfos = () => CH.some(([k]) => infos[k]);
const vide = () => ({ produit: '', magasin: '', date: '', prix: '' });
let S = { ecran: 'accueil', garde: true, achats: [], ouvert: 0, n: 0, f: vide(), brut: '', exact: false, texte: '', err: '', mot: '', rayon: '', offre: -1, cible: -1, vus: 'encours', res: [], exemple: false, ext: false, envies: [], pas: 0, app: '', sorti: 0, partvu: false, famille: [], qui: 0 };
let tour = 0, image = '', dl = null, installe = null, av = '';
const gardeEnv = () => { try { S.garde && S.envies.length ? localStorage.setItem(ENV, JSON.stringify(S.envies)) : localStorage.removeItem(ENV); } catch {} };
const garde = () => { gardeEnv(); try { if (S.garde) { localStorage.setItem(CLE, JSON.stringify({ achats: S.achats, n: S.n })); localStorage.removeItem(PASGARDE); } else { localStorage.removeItem(CLE); localStorage.setItem(PASGARDE, '1'); } } catch {} };
const cour = () => S.achats.find(a => a.id === S.ouvert);
const aRecu = a => a.recu !== undefined;
/* marques dont le règlement lu interdit ou encadre les demandes automatisées */
const MAIN = ['somfy', 'bosch'], main = m => MAIN.includes(Lecture.norme(m));
const dansCadre = (() => { try { return window.top !== window; } catch { return true; } })();
const autonome = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const iphone = /iPhone|iPad/.test(navigator.userAgent), android = /Android/.test(navigator.userAgent);

/* ---------- rappel dans l’agenda ---------- */
const rappel = d => { const j = lu(d), t = lu(AUJ()); j.setDate(j.getDate() - 3); t.setDate(t.getDate() + 1); const x = j < t ? t : j; return x > lu(d) ? null : jour(x); };
const titre = (o, d) => `Remboursement ${o.marque} : demande jusqu’au ${court(d)}`;
const ics = l => {
  const t = s => s.replace(/[\\;,]/g, c => '\\' + c);
  const pli = l => { const e = new TextEncoder(); let o = '', n = 0; for (const c of l) { const k = e.encode(c).length; if (n + k > 73) { o += '\r\n '; n = 1; } o += c; n += k; } return o; };
  const un = ([o, d], i) => { const x = rappel(d).replace(/-/g, ''); return ['BEGIN:VEVENT', `UID:${Date.now()}-${i}@henkin`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART:${x}T090000`, `DTEND:${x}T091500`, `SUMMARY:${t(titre(o, d))}`, `URL:${o.source}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Henkin', 'TRIGGER:PT0S', 'END:VALARM', 'END:VEVENT']; };
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Henkin//FR', ...l.flatMap(un), 'END:VCALENDAR', ''].map(pli).join('\r\n');
};
const google = (o, d) => { const x = rappel(d).replace(/-/g, ''); return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(titre(o, d)) + `&dates=${x}T090000/${x}T091500&ctz=Europe/Paris`; };

/* ---------- petits morceaux d’interface ---------- */
const IC = {
  accueil: '<path d="M4 11.5 12 4l8 7.5V20h-5.5v-5h-5v5H4z"/>', offres: '<path d="M4 4h8l8.5 8.5-8 8L4 12z"/><path d="M8.2 8.2h.01" stroke-width="3"/>',
  dossiers: '<path d="M3.5 6h6l2 2.5h9V19h-17z"/>', profil: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c.6-4 3.6-6 7.5-6s6.9 2 7.5 6z"/>',
  partager: '<circle cx="6.5" cy="12" r="2.8"/><circle cx="17.5" cy="6" r="2.8"/><circle cx="17.5" cy="18" r="2.8"/><path d="m9 10.700 6-3.300M9 13.300l6 3.300"/>', cloche: '<path d="M6 17V11a6 6 0 0 1 12 0v6l1.500 1.500h-15zM10 21h4"/>', croix: '<path d="m6.500 6.500 11 11M17.500 6.500l-11 11"/>', etoile: '<path d="M12 4v16M4 12h16M6.500 6.500l11 11M17.500 6.500l-11 11"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', retour: '<path d="m15 5-7 7 7 7"/>', loupe: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>', ok: '<path d="m5 12.5 4.5 4.500L19 7.5"/>', droite: '<path d="m9 5 7 7-7 7"/>',
  photo: '<path d="M3.5 8h4l1.7-2.500h5.600L16.5 8h4v11h-17z"/><circle cx="12" cy="13.2" r="3.3"/>', fichier: '<path d="M6 3.500h8l4 4v13H6z"/><path d="M13.5 3.500V8H18M9 12.500h6M9 16h4"/>', mail: '<path d="M3.5 6h17v12h-17z"/><path d="m4 7 8 6 8-6"/>', crayon: '<path d="m4.5 19.5 1-4.500L16 4.5 19.5 8 9 18.500z"/>',
  copie: '<path d="M9 9h10.500v10.500H9z"/><path d="M5.5 15h-1V4.500H15v1"/>', garde: '<path d="M6 10.500h12v9H6z"/><path d="M8.5 10.500V8a3.5 3.5 0 0 1 7 0v2.5"/>', ordi: '<path d="M4 5h16v11H4zM2.5 19.500h19"/>', tel: '<path d="M7 3h10v18H7z"/><path d="M11 18h2"/>', poubelle: '<path d="M4.5 7h15M9 7V4h6v3M6.5 7l1 13h9l1-13"/>', livre: '<path d="M12 8v5M12 16.500h.01"/><circle cx="12" cy="12" r="8.5"/>'
};
const ic = k => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>`;
const dessin = k => `<svg viewBox="0 0 120 120" aria-hidden="true">${window.DESSIN?.[k] || window.DESSIN?.courses || ''}</svg>`;
const motif = (o, t) => dessin(window.motifDe?.(o, t) || o.rayon);
const tuile = (o, t) => `<span class="tuile r-${esc(o.rayon)}">${motif(o, t)}</span>`;
const sous = t => `<header class="tete sous"><button class="rond" type="button" id="ret" data-f="retour" aria-label="Retour">${ic('retour')}</button><h1>${t}</h1></header>`;
const avatar = () => `<button class="avatar mobile" type="button" id="av" data-f="va" data-v="profil" aria-label="Mon profil">${infos.prenom ? esc(infos.prenom[0].toUpperCase()) : ic('profil')}</button>`;
const tete = t => `<header class="tete"><h1>${t}</h1>${avatar()}</header>`;
const erreur = () => S.err ? `<p class="note erreur" role="alert">${esc(S.err)}</p>` : '';
const montant = o => `<span class="mt">${max(o) ? '<small>jusqu’à</small>' : ''}${net(o)}</span>`;

const ligneAchat = a => {
  const o = a.o, d = limite(o, a.f.date);
  const etat = aRecu(a) ? ['Remboursé', 'bon'] : a.envoye ? ['Envoyée' + (a.envoyeLe ? ' le ' + fr(a.envoyeLe) : ''), 'bon'] : d ? [reste(d), jours(d) < 8 ? 'presse' : ''] : ['Date limite à vérifier', ''];
  return `<li><button class="ligne" type="button" id="a${a.id}" data-f="ouvre" data-v="${a.id}">${tuile(o, a.f.produit)}<span><b>${esc(a.f.produit || o.marque)}</b><small class="${etat[1]}">${etat[0]}</small>${a.ex ? '<span class="essai">Exemple</span>' : ''}</span>${aRecu(a) ? `<span class="mt bon">${a.recu ? '+ ' + eur(a.recu) : 'Reçu'}</span>` : montant(o)}</button></li>`;
};
const quand = o => { const t = AUJ(); return o.du > t ? `Achats dès le ${fr(o.du)}` : o.au < t ? `Déjà acheté ? Demande jusqu’au ${fr(o.dossier)}` : `Achats jusqu’au ${fr(o.au)}`; };
const ligneOffre = i => { const o = L[i]; return `<li><button class="ligne" type="button" id="l${i}" data-f="voir" data-v="${i}">${tuile(o)}<span><b>${esc(o.marque)}</b><small>${esc(o.produit)}</small><small>${quand(o)}</small></span>${montant(o)}</button></li>`; };

/* ---------- recherche d’offres ---------- */
const ouvertes = L.map((o, i) => i).filter(i => !fini(L[i]));
let moteur = null; try { moteur = window.moteurHenkin(ouvertes.map(i => ({ marque: L[i].marque, produit: L[i].produit, mots: L[i].mots, rayon: L[i].rayon }))); } catch (e) { console.error(e); }
const tri = l => l.sort((a, b) => (L[a].au < AUJ()) - (L[b].au < AUJ()) || euros(L[b]) - euros(L[a]));
/* offres apparues depuis la dernière visite : on compare à la liste déjà vue sur cet appareil */
const bientotFini = i => L[i].au >= AUJ() && jours(L[i].au) <= 7 && !(L[i].du > AUJ());
const cleO = o => { if (o.cle) return o.cle; let h = 5381; for (const c of o.source + '|' + o.marque + '|' + o.montant) h = (h * 33 ^ c.charCodeAt(0)) >>> 0; return h.toString(36); };
let neuves = new Set(), depuis = '';
function regarde() {
  const la = ouvertes.map(i => cleO(L[i])); let g = null; try { g = JSON.parse(localStorage.getItem(VUES)); } catch {}
  if (!g || !Array.isArray(g.vues)) g = { jour: AUJ(), avant: null, vues: la };
  else if (g.jour !== AUJ()) g = { jour: AUJ(), avant: g.vues, depuis: g.jour, vues: la };
  if (g.avant) { const a = new Set(g.avant); neuves = new Set(ouvertes.filter(i => !a.has(cleO(L[i])))); depuis = g.depuis; }
  g.vues = la; try { localStorage.setItem(VUES, JSON.stringify(g)); } catch {}
}
/* « Je veux acheter » : offres où l’achat est encore possible, seulement si le produit correspond vraiment */
function offresPour(e, finies) {
  let l; if (e.k) l = ouvertes.filter(i => cleO(L[i]) === e.k); else { const r = moteur?.cherche(e.t); l = r && r.sur && !r.restes.length ? r.offres.map(i => ouvertes[i]) : []; }
  return tri(l.filter(i => finies || L[i].au >= AUJ()));
}
function ligneEnvie(e) {
  const l = offresPour(e), m = Math.max(0, ...l.map(i => euros(L[i]))), o = L[l[0]], neuf = l.some(i => neuves.has(i));
  const t = !l.length ? (e.k ? 'Cette offre est terminée' : 'Pas d’offre pour l’instant') : l.length === 1 ? `${e.k ? '' : esc(o.marque) + ' : '}${max(o) ? 'jusqu’à ' : ''}${net(o)}, ${o.du > AUJ() ? 'achat dès le ' + fr(o.du) : 'achat jusqu’au ' + fr(o.au)}` : `${l.length} offres${m ? ', jusqu’à ' + eur(m) : ''}`;
  return { n: l.length, h: `<li><button type="button" class="vers" id="e${e.id}" data-f="envie" data-v="${e.id}"><b>${esc(e.t)}</b><span class="${l.length ? 'oui' : ''}">${t}</span>${neuf ? '<em>Nouveau</em>' : ''}</button><button type="button" class="rond" id="s${e.id}" data-f="oteEnvie" data-v="${e.id}" aria-label="Retirer ${esc(e.t)}">${ic('croix')}</button></li>` };
}
const blocEnvies = () => { const l = S.envies.map(ligneEnvie).sort((a, b) => !!b.n - !!a.n); return `<section class="bloc envies"><h2>Je veux acheter</h2>${l.length ? '' : '<p>Notez un produit. À chaque ouverture, Henkin vérifie s’il existe un remboursement.</p>'}${l.length ? `<ul>${l.map(x => x.h).join('')}</ul>` : ''}<div class="note-envie"><input id="envie" maxlength="60" autocomplete="off" enterkeyhint="done" placeholder="Ex. aspirateur" aria-label="Produit que je veux acheter"><button type="button" id="okenvie" data-f="noteEnvie">Ajouter</button></div></section>`; };
function ajouteEnvie(t, k) {
  t = t.trim().slice(0, 60); if (!t) return false;
  if (S.envies.some(e => k ? e.k === k : !e.k && Lecture.norme(e.t) === Lecture.norme(t))) { dit('Déjà dans « Je veux acheter ».'); return false; }
  if (S.envies.length >= 20) { dit('20 produits au maximum. Retirez-en un.'); return false; }
  const e = { id: Math.max(0, ...S.envies.map(e => e.id)) + 1, t }; if (k) e.k = k; S.envies.unshift(e); garde(); return true;
}
const suite = a => { const d = limite(a.o, a.f.date), g = GESTES.find(([i]) => !a.p[i] && !(i === 1 && sansBoite(a.o))), i = g ? g[0] : -1; return d && jours(d) < 0 ? { t: 'Date limite dépassée, à vérifier' } : i >= 0 ? { t: g[1], i } : { t: 'Envoyez votre demande', fort: 1 }; };
/* vérifications avant l’envoi : ce que Henkin peut contrôler seul, puis ce que seule la personne peut confirmer */
function controle(a) {
  const o = a.o, f = a.f, d = limite(o, f.date), l = [];
  l.push(!f.date ? [0, 'Date d’achat manquante', 'corrige'] : (o.du && f.date < o.du) || f.date > o.au ? [0, `Achat le ${fr(f.date)}, hors des dates de l’offre`, 'corrige'] : [1, `Acheté le ${fr(f.date)}, dans les dates de l’offre`]);
  l.push(!d ? [0, 'Date limite inconnue, à lire dans le règlement'] : jours(d) < 0 ? [0, `Date limite dépassée depuis le ${fr(d)}`] : [1, `Demande possible jusqu’au ${fr(d)}`]);
  if (!infosDe(a).nom || !infosDe(a).adresse) l.push([0, 'Nom ou adresse à compléter', 'infosDossier']);
  const p = PIECES.filter(([i]) => !(i === 1 && sansBoite(o))), pret = l.every(x => x[0]) && p.every(([i]) => a.p[i]);
  return `<section class="bloc verifie"><h2>Vérifiez avant d’envoyer</h2><ul class="auto">${l.map(([ok, t, f]) => `<li class="${ok ? '' : 'non'}">${ic(ok ? 'ok' : 'livre')}<span>${t}</span>${f ? `<button class="lien" type="button" id="z-${f}" data-f="${f}">Corriger</button>` : ''}</li>`).join('')}</ul><div class="coches">${p.map(([i, t]) => `<label><input type="checkbox" id="p${i}" data-p="${i}" ${a.p[i] ? 'checked' : ''}>${t}</label>`).join('')}</div>${pret ? `<p class="calme">${ic('ok')}Tout est prêt pour l’envoi.</p>` : ''}<p class="petit doux">Papiers souvent demandés. La liste exacte est dans le règlement de la marque.</p></section>`;
}
const joursDepuis = d => -jours(d);
const enRetard = a => a.envoye && !aRecu(a) && a.envoyeLe && a.delai && joursDepuis(a.envoyeLe) > a.delai * 7;
const messageRelance = a => { const p = infosDe(a); return `Bonjour,\n\nJ’ai envoyé ${a.envoyeLe ? 'le ' + fr(a.envoyeLe) : 'il y a quelque temps'} une demande de remboursement pour votre offre ${a.o.marque} (${max(a.o) ? 'jusqu’à ' : ''}${net(a.o)}).\n\nProduit : ${a.f.produit}${a.f.date ? `\nAcheté le : ${court(a.f.date)}` : ''}${a.f.magasin ? `\nMagasin : ${a.f.magasin}` : ''}${a.num ? `\nNuméro de dossier : ${a.num}` : ''}\n\nSauf erreur de ma part, je n’ai pas encore reçu le paiement. Pouvez-vous me dire où en est mon dossier ?\n\nMerci d’avance,\n${[p.prenom, p.nom].filter(Boolean).join(' ')}`.trim(); };
const ligneFaire = a => {
  const s = suite(a), d = limite(a.o, a.f.date), p = d && jours(d) < 8;
  return `<li class="faire"><button class="ligne" type="button" id="a${a.id}" data-f="ouvre" data-v="${a.id}">${tuile(a.o, a.f.produit)}<span><b>${s.t}</b><small>${a.qui && infosDe(a).prenom ? 'Pour ' + esc(infosDe(a).prenom) + ' : ' : ''}${esc(a.f.produit || a.o.marque)}, ${max(a.o) ? 'jusqu’à ' : ''}${net(a.o)}</small><small class="${p ? 'presse' : ''}">${d ? reste(d) : 'Date limite à vérifier'}</small>${a.ex ? '<span class="essai">Exemple</span>' : ''}</span></button>${s.i >= 0 ? `<button type="button" class="geste" id="f${a.id}" data-f="fait" data-v="${a.id}">${ic('ok')}<span>Fait</span></button>` : `<button type="button" class="geste fort" id="f${a.id}" data-f="ouvre" data-v="${a.id}"><span>Ouvrir</span></button>`}</li>`;
};
const sansRappel = () => S.achats.filter(a => { const d = limite(a.o, a.f.date); return !a.envoye && !aRecu(a) && !a.rappel && d && rappel(d); });
const gesteUnique = (id, i, t, d, f, v) => `<li><button class="ligne" type="button" id="${id}" data-f="${f}" data-v="${v}"><span class="tuile">${ic(i)}</span><span><b>${t}</b><small>${d}</small></span>${ic('droite')}</button></li>`;
/* d’abord ce qu’on peut encore acheter, puis ce qui reste seulement à réclamer */
function parAchat(l) {
  const a = l.filter(i => L[i].au >= AUJ()), f = l.filter(i => L[i].au < AUJ()), u = x => x.length ? `<ul class="grille">${x.map(ligneOffre).join('')}</ul>` : '';
  return u(a) + (f.length ? `<h2 class="apres">Achat terminé, demande encore possible</h2>${u(f)}` : '');
}
function listeOffres() {
  const q = S.mot.trim();
  if (q) {
    const r = moteur?.cherche(q), l = r ? r.offres.map(i => ouvertes[i]) : [];
    const dit = r?.faute ? `Résultats pour « ${esc(r.texte)} »` : r?.mot ? esc(r.mot) : '';
    const suivre = q.length > 2 && !S.envies.some(e => !e.k && Lecture.norme(e.t) === Lecture.norme(q)) ? `<button class="source suivre" type="button" id="suivre" data-f="suivre">${ic('cloche')}<span><b>Ajouter à « Je veux acheter »</b><small>Henkin revérifie à chaque ouverture.</small></span></button>` : '';
    return (dit ? `<p class="note">${dit}</p>` : '') + (l.length ? parAchat(l) : `<div class="rien">${dessin('courses')}<h2>Aucune offre pour « ${esc(q)} »</h2><p>Essayez la marque seule, ou un mot plus simple comme « lave-linge ».</p></div>`) + suivre;
  }
  return parAchat(tri(ouvertes.filter(i => !S.rayon || (S.rayon === 'neuves' ? neuves.has(i) : S.rayon === 'bientot' ? bientotFini(i) : L[i].rayon === S.rayon))));
}

/* ---------- les écrans ---------- */
const tri2 = l => [...l].sort((a, b) => { const k = a => (limite(a.o, a.f.date) || '9'); return k(a) < k(b) ? -1 : 1; });
const relance = a => `<section class="bloc"><h2>Toujours rien reçu ?</h2>${enRetard(a) ? '<p class="note">Le délai que vous avez noté est dépassé.</p>' : ''}<div class="deux"><label class="champ"><span>Numéro de dossier</span><input data-d="num" id="d-num" autocomplete="off" value="${esc(a.num)}"></label><label class="champ"><span>Délai, en semaines</span><input data-d="delai" id="d-delai" inputmode="numeric" autocomplete="off" value="${esc(a.delai || '')}"></label></div><p class="petit doux" style="margin-top:8px">Le délai est écrit dans le règlement. Notez-le, et l’accueil vous dira quand relancer.</p><button class="bouton jaune" type="button" id="relance" data-f="va" data-v="relance" style="margin-top:14px">Préparer un message de relance</button></section>`;
const V = {
relance() {
  const a = cour(); if (!a) { S.ecran = 'accueil'; return V.accueil(); }
  const t = messageRelance(a);
  return sous('Message de relance') + `<div class="page"><div class="etroit"><p class="doux">Relisez, corrigez, puis envoyez-le au contact indiqué dans le règlement ${esc(a.o.marque)}.</p><label class="champ"><span>Message</span><textarea id="msg" style="min-height:360px">${esc(t)}</textarea></label><div class="boutons"><button class="bouton" type="button" id="cprel" data-f="copieRelance">Copier le message</button><a class="bouton clair" id="mailrel" href="mailto:?subject=${encodeURIComponent('Demande de remboursement ' + a.o.marque)}&amp;body=${encodeURIComponent(t)}">Ouvrir dans mes mails</a></div></div></div>`;
},
famille() {
  return sous('Ma famille') + `<div class="page"><div class="etroit"><p class="doux">Préparez les demandes d’un proche, avec son accord. Ses infos restent sur cet appareil.</p><ul class="reglages"><li><button type="button" id="q-0" data-f="proche" data-v="0">${ic('profil')}<span><b>${esc([infos.prenom, infos.nom].filter(Boolean).join(' ') || 'Moi')}</b><small>Mes infos</small></span>${ic('droite')}</button></li>${S.famille.map(p => `<li><button type="button" id="q-${p.id}" data-f="proche" data-v="${p.id}">${ic('profil')}<span><b>${esc([p.i.prenom, p.i.nom].filter(Boolean).join(' '))}</b><small>${S.achats.filter(a => a.qui === p.id).length || 'Aucun'} dossier${S.achats.filter(a => a.qui === p.id).length > 1 ? 's' : ''}</small></span>${ic('droite')}</button></li>`).join('')}</ul><div class="boutons"><button class="bouton" type="button" id="plusproche" data-f="proche" data-v="-1">${ic('plus')}Ajouter un proche</button></div><p class="note">Beaucoup d’offres se limitent à une demande par foyer (même adresse). Le règlement de la marque fait foi : une demande en trop peut être refusée.</p></div></div>`;
},
image() {
  const a = cour(); if (!a || !a.recu) { S.ecran = 'accueil'; return V.accueil(); }
  return sous('Mon image') + `<div class="page"><div class="etroit"><canvas id="toile" width="1080" height="1920" role="img" aria-label="J’ai récupéré ${eur(a.recu)}"></canvas><div class="boutons"><button class="bouton" type="button" id="envimg" data-f="donneImage">${ic('partager')}Partager l’image</button></div><p class="petit doux" style="margin-top:12px">Seul le montant que vous avez noté apparaît. Ni votre nom, ni la marque, ni le produit.</p></div></div>`;
},
accueil() {
  const af = tri2(S.achats.filter(a => !a.envoye && !aRecu(a))), at = S.achats.filter(a => a.envoye && !aRecu(a)), re = S.achats.filter(aRecu);
  const possible = af.filter(a => { const d = limite(a.o, a.f.date); return !d || jours(d) >= 0; });
  const tot = l => l.reduce((s, a) => s + euros(a.o), 0), a = tot(possible);
  const haut = `<div class="salut"><span>${infos.prenom ? 'Bonjour ' + esc(infos.prenom) : 'Bonjour'}</span>${avatar()}</div>`;
  const presque = ouvertes.filter(bientotFini), bientot = [...presque].sort((x, y) => L[x].au < L[y].au ? -1 : L[x].au > L[y].au ? 1 : euros(L[y]) - euros(L[x])).slice(0, 6);
  const solde = !S.achats.length
    ? `<div><h1>Ajoutez une facture, on cherche le remboursement</h1><p class="sous">Des marques rendent une partie du prix à ceux qui le demandent à temps.</p></div>`
    : `<div>${a ? `<p class="dit">Vous pouvez demander jusqu’à</p><p class="somme">${eur(a)}</p>` : `<h1>${possible.length ? possible.length + (possible.length > 1 ? ' demandes à faire' : ' demande à faire') : 'Aucune demande à faire'}</h1>`}<dl class="duos"><div><dt>En attente</dt><dd>${tot(at) ? 'max. ' + eur(tot(at)) : at.length ? at.length + ' demande' + (at.length > 1 ? 's' : '') : '0\u00a0€'}</dd></div><div><dt>Déjà reçu</dt><dd>${eur(re.reduce((s, a) => s + (+a.recu || 0), 0))}</dd></div></dl></div>`;
  const nbR = !dansCadre || dl ? sansRappel().length : 0;
  const faire = at.filter(enRetard).map(a => gesteUnique('t' + a.id, 'mail', 'Relancez ' + esc(a.o.marque), 'Le délai que vous avez noté est dépassé.', 'relancer', a.id)).join('') + af.map(ligneFaire).join('')
    + (nbR ? gesteUnique('rappels', 'cloche', nbR > 1 ? `Mettez les ${nbR} rappels dans votre agenda` : 'Mettez le rappel dans votre agenda', 'En une fois, avant la date limite.', 'rappels', '') : '')
    + (aInfos() ? '' : gesteUnique('versinfos', 'profil', 'Remplissez vos infos', 'Une seule fois, puis elles sont dans chaque dossier.', 'va', 'infos'))
    + (S.partvu ? '' : gesteUnique('verspart', 'partager', 'Envoyez une facture en un geste', 'Depuis vos photos ou vos mails.', 'va', 'partager'));
  const bFaire = `<section class="bloc"><header><h2>À faire</h2></header>${faire ? `<ul>${faire}</ul>` : `<p class="calme">${ic('ok')}Rien à faire pour l’instant.</p>`}</section>`;
  const bAtt = at.length ? `<section class="bloc"><header><h2>Demandes envoyées</h2></header><ul>${at.map(ligneAchat).join('')}</ul></section>` : '';
  const bNeuf = neuves.size ? `<button class="source neuf" type="button" id="neuves" data-f="nouvelles">${ic('etoile')}<span><b>${neuves.size > 1 ? neuves.size + ' nouvelles offres' : 'Une nouvelle offre'}</b><small>Depuis votre visite du ${fr(depuis)}.</small></span></button>` : '';
  const bBientot = bientot.length ? `<section class="bloc"><header><h2>Bientôt fini</h2><button class="lien" type="button" id="voirof" data-f="finissent">${presque.length > 6 ? `Voir les ${presque.length}` : 'Voir la liste'}</button></header><p class="doux">Dernier jour d’achat dans la semaine.</p><ul class="vignettes">${bientot.map(i => { const o = L[i]; return `<li><button type="button" class="r-${esc(o.rayon)}" id="b${i}" data-f="voir" data-v="${i}">${motif(o)}<b>${esc(o.marque)}</b><em>${net(o)}</em><small>${max(o) ? 'au maximum, ' : ''}${jours(o.au) ? 'achat jusqu’au ' + fr(o.au) : "dernier jour aujourd’hui"}</small></button></li>`; }).join('')}</ul></section>` : '';
  return `<section class="solde"><div>${haut}${solde}<div class="droite"><button class="bouton rose" type="button" id="aj" data-f="va" data-v="ajouter">${ic('photo')}Ajouter un achat</button></div></div></section>
  <div class="page cote accueil"><div>${S.achats.length ? bFaire + bAtt + blocEnvies() : blocEnvies() + bFaire}</div><div>${bNeuf}${bBientot}</div></div>`;
},
offres() {
  return `${tete('Offres du moment')}<div class="page"><div class="cherche">${ic('loupe')}<input type="search" id="mot" data-c="mot" value="${esc(S.mot)}" placeholder="Produit ou marque" aria-label="Produit ou marque" autocomplete="off" enterkeyhint="search"></div>
  <div class="rayons" role="group" aria-label="Rayons">${[['', 'Tout'], ...(ouvertes.some(bientotFini) ? [['bientot', 'Bientôt fini']] : []), ...(neuves.size ? [['neuves', `Nouvelles (${neuves.size})`]] : []), ...Object.entries(RAYONS)].map(([k, t]) => `<button type="button" id="r-${k || 'tout'}" data-f="rayon" data-v="${k}" aria-pressed="${S.rayon === k && !S.mot}">${t}</button>`).join('')}</div><div id="listeof" style="margin-top:8px">${listeOffres()}</div>
  <p class="petit doux" style="margin-top:16px">${window.OFFRES_MAJ ? 'Liste mise à jour le ' + fr(window.OFFRES_MAJ) + '. ' : ''}Classées par montant, sans aucune marque payante, et la liste n’est pas complète. Certaines références seulement : le règlement de la marque fait foi.</p></div>`;
},
offre() {
  const o = L[S.offre]; if (!o) { S.ecran = 'offres'; return V.offres(); }
  return sous('Offre ' + esc(o.marque)) + `<div class="page cote fiche"><section><div class="fiche-haut r-${esc(o.rayon)}">${motif(o)}<p>${esc(o.marque)} rembourse${max(o) ? " jusqu’à" : ''}</p><p class="gros">${net(o)}</p><p>${esc(o.produit)}</p></div></section>
  <section><dl class="infos"><div><dt>Achat</dt><dd>${o.du ? `du ${fr(o.du)} au ${fr(o.au)}` : `jusqu’au ${fr(o.au)}`}</dd></div><div><dt>Demande</dt><dd>${o.dossier ? `jusqu’au ${fr(o.dossier)}` : "date à vérifier sur la page de l’offre"}</dd></div></dl><p class="petit doux" style="margin-top:12px">Vérifiez votre référence dans le règlement avant d’acheter. C’est la marque qui décide du remboursement.</p>
  ${o.au < AUJ() ? `<p class="note">L’achat est terminé. Si vous avez déjà ce produit, la demande reste possible jusqu’au ${fr(o.dossier)}.</p>` : ''}<div class="boutons">${o.du > AUJ() ? '' : '<button class="bouton" type="button" id="jai" data-f="jai">J’ai acheté ce produit</button>'}${o.au >= AUJ() ? (S.envies.some(e => e.k === cleO(o)) ? `<p class="calme">${ic('ok')}Dans « Je veux acheter »</p>` : '<button class="bouton jaune" type="button" id="veux" data-f="veux">Je veux l’acheter</button>') : ''}<div class="deux"><button class="bouton clair" type="button" id="pof" data-f="partageOffre" data-v="${S.offre}">${ic('partager')}Partager</button><a class="bouton clair" id="lien" href="${lienOffre(o)}" target="_blank" rel="noopener">Voir l’offre</a></div></div></section></div>`;
},
partager() {
  const app = S.app || (iphone ? 'iphone' : android ? 'android' : 'ordi'), oui = i => L[i].au >= AUJ() && !(L[i].du > AUJ());
  const E = {
    android: [[autonome ? '' : installe ? 'Installez Henkin, c’est gratuit.<button class="bouton" type="button" id="inst" data-f="installe">Installer</button>' : 'Installez Henkin : dans Chrome, ouvrez le menu, puis « Ajouter à l’écran d’accueil ».', 'Ouvrez votre facture, photo ou PDF, et touchez Partager.', 'Choisissez Henkin. La lecture démarre toute seule.'], 'Marche avec Chrome et Samsung Internet, une fois Henkin installé.'],
    iphone: [['Copiez la photo de la facture, ou le texte du mail.', 'Revenez ici et touchez Coller.<button class="bouton" type="button" id="colle" data-f="colleVite">Coller</button>'], 'L’iPhone ne propose pas Henkin dans son menu Partager. Pour un PDF, passez par « Ajouter un achat ».'],
    ordi: [['Copiez l’image de la facture, ou le texte du mail.', 'Collez avec Ctrl + V ou Cmd + V, n’importe où dans Henkin.<button class="bouton" type="button" id="colle" data-f="colleVite">Coller</button>'], 'Vous pouvez aussi glisser un PDF ou une image dans la page.']
  }[app];
  const l = [...new Set([...S.envies.flatMap(offresPour), ...tri(ouvertes.filter(oui))])].filter(oui).slice(0, 5);
  return `${tete('Partager')}<div class="page cote"><section class="envoyer"><h2>Envoyer une facture à Henkin</h2><div class="choix" role="group" aria-label="Votre appareil">${[['android', 'Android'], ['iphone', 'iPhone'], ['ordi', 'Ordinateur']].map(([k, t]) => `<button type="button" id="app-${k}" data-f="app" data-v="${k}" aria-pressed="${app === k}">${t}</button>`).join('')}</div><ol class="etapes">${E[0].filter(Boolean).map(t => `<li><div>${t}</div></li>`).join('')}</ol><p class="petit">${E[1]}</p></section>
  <section class="bloc proche"><header><h2>Envoyer une offre à un proche</h2></header><ul>${l.map(i => { const o = L[i]; return `<li class="faire"><button class="ligne" type="button" id="l${i}" data-f="voir" data-v="${i}">${tuile(o)}<span><b>${esc(o.marque)}</b><small>${max(o) ? 'jusqu’à ' : ''}${net(o)}, ${quand(o).toLowerCase()}</small></span></button><button type="button" class="geste fort" id="q${i}" data-f="partageOffre" data-v="${i}" aria-label="Partager l’offre ${esc(o.marque)}">${ic('partager')}</button></li>`; }).join('')}</ul><button class="lien" type="button" id="voirof" data-f="va" data-v="offres">Choisir une autre offre</button><p class="petit doux">Le message contient seulement l’offre. Rien sur vous ni sur vos achats.</p></section></div>`;
},
guide() {
  const P = [
    ['Dites ce que vous voulez acheter', 'Henkin vérifie à chaque ouverture si une marque rembourse une partie du prix.', '<rect x="26" y="34" width="68" height="74" rx="10" fill="#fff"/><path d="M44 34v-6a16 16 0 0 1 32 0v6" fill="none" stroke="#fff" stroke-width="8"/><path d="m42 70 13 13 25-27" fill="none" stroke="#ff8a3d" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/><path d="M104 20l8-8M108 34h10M94 12V2" stroke="#ffc021" stroke-width="6" stroke-linecap="round"/>'],
    ['Envoyez la facture en un geste', iphone ? 'Copiez la photo ou le mail, puis touchez Coller dans l’onglet Partager.' : android ? 'Depuis vos photos ou vos mails : Partager, puis Henkin.' : 'Glissez le fichier dans la page, ou collez-le.', '<path d="M30 12h60v96l-7.500-6-7.500 6-7.500-6-7.500 6-7.500-6-7.500 6-7.500-6-7.500 6Z" fill="#fff"/><path d="M44 34h24M44 50h32" stroke="#4a03b8" stroke-width="6" stroke-linecap="round"/><path d="M60 92V66M48 77l12-12 12 12" fill="none" stroke="#ff8a3d" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 40H2M14 56l-9 5M14 24 6 18" stroke="#ffc021" stroke-width="6" stroke-linecap="round"/>'],
    ['Faites une seule chose à la fois', 'L’accueil montre la prochaine étape de chaque dossier. Vos nom et adresse se remplissent une seule fois.', '<rect x="14" y="16" width="92" height="26" rx="9" fill="#fff"/><rect x="14" y="50" width="92" height="26" rx="9" fill="#ffc021"/><rect x="14" y="84" width="92" height="26" rx="9" fill="#fff" opacity=".35"/><path d="m24 29 6 6 11-12" fill="none" stroke="#0b7440" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path d="M28 63h50m-11-9 11 9-11 9" fill="none" stroke="#4a03b8" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>']
  ], p = P[S.pas] || P[0], fin = S.pas >= 2;
  return `<div class="guide"><div class="hautg"><span class="points" role="img" aria-label="Étape ${S.pas + 1} sur 3">${P.map((_, i) => `<i class="${i === S.pas ? 'la' : ''}"></i>`).join('')}</span><button type="button" id="passe" data-f="finGuide">${fin ? '' : 'Passer'}</button></div><svg viewBox="0 0 120 120" aria-hidden="true">${p[2]}</svg><div><h1>${p[0]}</h1><p>${p[1]}</p></div><div class="boutons">${fin && !aInfos() ? '<button class="bouton rose" type="button" id="ginfos" data-f="finGuide" data-v="infos">Remplir mes infos</button><button class="bouton nu" type="button" id="gfin" data-f="finGuide">Plus tard</button>' : `<button class="bouton rose" type="button" id="gsuite" data-f="${fin ? 'finGuide' : 'pasGuide'}">${fin ? 'Commencer' : 'Suivant'}</button>`}</div></div>`;
},
ajouter() {
  const o = L[S.cible];
  return sous('Ajouter un achat') + `<div class="page">${erreur()}${o ? `<p class="note" style="margin:0 0 14px">Pour l’offre ${esc(o.marque)}, ${max(o) ? "jusqu’à " : ''}${net(o)}.</p>` : ''}<div class="cote"><div>
  <label class="zone ordi">${ic('fichier')}<b>Glissez votre facture ici</b><span class="doux">ou cliquez pour choisir une image ou un PDF</span><input type="file" id="fichier3" accept="image/*,application/pdf" aria-label="Choisir une facture"></label>
  <div class="sources"><label class="source fort mobile">${ic('photo')}<span><b>Prendre en photo</b><small>Ticket ou facture, bien à plat</small></span><input type="file" id="fichier" accept="image/*" capture="environment" aria-label="Prendre en photo"></label>
  <label class="source mobile">${ic('fichier')}<span><b>Choisir une image ou un PDF</b><small>Capture d’écran, facture reçue</small></span><input type="file" id="fichier2" accept="image/*,application/pdf" aria-label="Choisir une image ou un PDF"></label>
  <button class="source" type="button" id="coller" data-f="colleVite">${ic('mail')}<span><b>Coller ce que j’ai copié</b><small>Le texte d’un mail ou une image</small></span></button>
  <button class="source" type="button" id="main" data-f="main">${ic('crayon')}<span><b>Remplir à la main</b><small>Produit, magasin, date, prix</small></span></button></div></div>
  <div><section class="bloc" style="margin-top:22px"><h2>Pas de facture sous la main ?</h2><p class="doux">Essayez avec un faux achat.</p><div class="exemples">${[['pdf', 'Écouteurs, en PDF'], ['img', 'Lave-linge, en photo'], ['mail', 'Perceuse, par mail'], ['rien', 'Achat sans offre']].map(([k, t]) => `<button type="button" id="x-${k}" data-f="exemple" data-v="${k}">${t}</button>`).join('')}</div></section>
  <p class="petit doux" style="margin-top:22px">La facture est lue sur votre appareil. Elle n’est envoyée nulle part.</p></div></div></div>`;
},
coller() { return sous('Mail de commande') + `<div class="page"><div class="etroit"><label class="champ" style="margin-top:4px"><span>Texte du mail</span><textarea id="texte" data-c="texte" placeholder="Commande du…">${esc(S.texte)}</textarea></label>${erreur()}<div class="boutons"><button class="bouton" type="button" id="lire" data-f="lireTexte">Chercher une offre</button></div></div></div>`; },
lecture() { return `<div class="page lecture"><div class="papier"><svg viewBox="0 0 120 150" aria-hidden="true"><path d="M10 6h100v134l-10-8-10 8-10-8-10 8-10-8-10 8-10-8-10 8-10-8-10 8z" fill="#ece6ff"/><path d="M26 30h40M26 52h68M26 70h68M26 88h46M26 110h68" stroke="#4a03b8" stroke-width="6" stroke-linecap="round"/></svg></div><h1>Lecture de la facture</h1><p class="doux" id="phase" style="margin-top:8px">La première fois, environ 6 Mo à charger.</p><div class="barre"><i id="jauge"></i></div><button class="lien" type="button" id="annule" data-f="annule">Annuler</button></div>`; },
verif() {
  if (S.doute) return sous('Facture non reconnue') + `<div class="page"><div class="etroit">${image ? `<img class="apercu" src="${image}" alt="L’image choisie">` : ''}<p class="note erreur" role="alert"><b>Henkin ne reconnaît pas une facture ici.</b> Il faut voir le magasin, la date, le produit et le prix. Rien n’a été enregistré.</p><p class="doux" style="margin-top:12px">${image ? 'Si c’est bien un ticket, reprenez la photo à plat, de près et avec de la lumière.' : 'Si c’est bien un achat, vérifiez le fichier ou le texte choisi.'}</p><div class="boutons"><button class="bouton" type="button" id="autre" data-f="autre">Choisir une autre facture</button><button class="bouton clair" type="button" id="forcer" data-f="forcer">Remplir moi-même</button></div></div></div>`;
  const c = (k, t, x = '') => `<label class="champ"><span>${t}${S.brut && !S.f[k] ? '<em>non trouvé</em>' : ''}</span><input id="c-${k}" data-c="${k}" value="${esc(S.f[k])}" class="${S.brut && !S.f[k] ? 'abs' : ''}" autocomplete="off" ${x}></label>`;
  return sous(S.brut ? 'Vérifiez votre achat' : 'Votre achat') + `<div class="page"><div class="etroit">${image ? `<img class="apercu" src="${image}" alt="Votre facture">` : ''}${S.brut ? `<p class="doux">${S.exact ? 'Texte récupéré directement. Corrigez si besoin.' : 'Une photo peut être mal lue. Comparez avec votre facture.'}</p>` : ''}${c('produit', 'Produit et marque')}${c('magasin', 'Magasin')}<div class="deux">${c('date', "Date d’achat", `type="date" max="${AUJ()}"`)}${c('prix', 'Total payé (€)', 'inputmode="decimal"')}</div>${erreur()}<div class="boutons"><button class="bouton" type="button" id="cherche" data-f="cherche">${S.corrige ? 'Enregistrer' : 'Chercher une offre'}</button></div></div></div>`;
},
resultats() {
  const l = S.res;
  const q = o => { const d = S.f.date; return !d ? ["Date d’achat à préciser", 0] : (o.du && d < o.du) || d > o.au ? [`Hors dates : achat ${o.du ? 'du ' + fr(o.du) + ' au ' : "jusqu’au "}${fr(o.au)}`, 0] : limite(o, d) && limite(o, d) < AUJ() ? ['Délai de demande dépassé', 0] : ["Votre date d’achat correspond", 1]; };
  const deja = i => S.achats.some(a => !a.ex && cleO(a.o) === cleO(L[i]));
  return sous(l.length ? (l.length > 1 ? l.length + ' offres à vérifier' : 'Une offre à vérifier') : 'Aucune offre trouvée') + `<div class="page"><div class="etroit"><div class="resume"><span><b>${esc(S.f.produit || 'Produit non trouvé')}</b><span class="doux">${[S.f.magasin, S.f.date ? 'acheté le ' + court(S.f.date) : 'date non trouvée', S.f.prix && S.f.prix + '\u00a0€'].filter(Boolean).map(esc).join(', ')}</span></span><button class="lien" type="button" id="corr" data-f="va" data-v="verif">Corriger</button></div>${S.brut && !S.exact ? '<p class="note">Lu sur votre photo : comparez avec votre facture.</p>' : ''}
  ${l.length ? `<ul class="props">${l.map(i => { const o = L[i], [t, ok] = q(o), d = limite(o, S.f.date); return `<li><div class="haut">${tuile(o)}<div><span>${esc(o.marque)}${max(o) ? ", jusqu’à" : ''}</span><strong>${net(o)}</strong></div></div><div class="corps">${S.lignes?.[i] && S.lignes[i] !== S.f.produit ? `<p><b>${esc(S.lignes[i])}</b></p>` : ''}<p>${esc(o.produit)}</p><p class="${ok ? 'bon' : 'non'}">${t}</p>${S.autre?.includes(i) ? '<p class="note">Même marque, mais peut-être pas le même produit. Comparez avant de choisir.</p>' : ''}${d ? `<p class="doux">Demande jusqu’au ${fr(d)}</p>` : ''}${deja(i) ? '<p class="note">Vous avez déjà un dossier pour cette offre. Vérifiez la limite par foyer dans le règlement avant d’en faire un autre.</p>' : ''}</div>${ok ? `<button class="bouton" type="button" id="o${i}" data-f="choisis" data-v="${i}">C’est mon produit</button>` : ''}</li>`; }).join('')}</ul>` : `<div class="rien">${dessin('courses')}<h2>Rien pour cet achat aujourd’hui</h2><p>Vérifiez que la marque est bien écrite. ${ouvertes.length} offres sont dans la liste.</p><button class="bouton clair" type="button" id="versof" data-f="va" data-v="offres">Voir toutes les offres</button></div>`}</div></div>`;
},
dossiers() {
  const enc = tri2(S.achats.filter(a => !aRecu(a))).sort((a, b) => !!a.envoye - !!b.envoye), ter = S.achats.filter(aRecu), l = S.vus === 'encours' ? enc : ter;
  return `${tete('Mes dossiers')}<div class="page"><div class="rayons" role="group" aria-label="Filtrer" style="margin-top:0"><button type="button" id="v1" data-f="vus" data-v="encours" aria-pressed="${S.vus === 'encours'}">En cours (${enc.length})</button><button type="button" id="v2" data-f="vus" data-v="finis" aria-pressed="${S.vus !== 'encours'}">Remboursés (${ter.length})</button></div>
  ${l.length ? `<ul class="grille" style="margin-top:8px">${l.map(ligneAchat).join('')}</ul>` : `<div class="rien">${dessin('linge')}<h2>${S.vus === 'encours' ? 'Aucun dossier en cours' : 'Aucun remboursement noté'}</h2><p>${S.vus === 'encours' ? 'Ajoutez une facture pour chercher une offre.' : "Quand l’argent arrive, notez-le dans le dossier."}</p>${S.vus === 'encours' ? '<button class="bouton" type="button" id="aj2" data-f="va" data-v="ajouter" style="max-width:320px;margin-inline:auto">Ajouter un achat</button>' : ''}</div>`}</div>`;
},
dossier() {
  const a = cour(); if (!a) { S.ecran = 'accueil'; return V.accueil(); }
  const o = a.o, f = a.f, d = limite(o, f.date), x = d && !a.envoye && rappel(d);
  const li = [['Produit', f.produit], ['Magasin', f.magasin], ["Date d’achat", court(f.date)], ['Total payé', f.prix && f.prix + ' €'], ...CH.map(([k, t]) => [t, infosDe(a)[k]])].filter(x => x[1]);
  const pas = [['À envoyer', 1], ['Envoyée', a.envoye || aRecu(a)], ['Remboursée', aRecu(a)]], la = pas.filter(p => p[1]).length;
  const suivi = `<ol class="suivi">${pas.map(([t, ok], i) => { const k = aRecu(a) || i < la - 1 || (i === 1 && a.envoye) ? 'fait' : i === la - 1 ? 'la' : ''; return `<li class="${k}"><i>${ic('ok')}</i>${t}</li>`; }).join('')}</ol>`;
  const action = aRecu(a) ? `<p class="note">${a.recu ? `Vous avez noté ${eur(a.recu)} reçus.` : 'Vous avez noté ce dossier comme remboursé.'}</p>${a.recu ? `<div class="boutons"><button class="bouton jaune" type="button" id="vimg" data-f="va" data-v="image">${ic('partager')}Créer mon image à partager</button></div>` : ''}<button class="lien" type="button" id="pasrecu" data-f="pasRecu">Corriger</button>`
    : a.envoye ? `<label class="champ"><span>Montant reçu (€)</span><input id="recu" inputmode="decimal" autocomplete="off" placeholder="Par exemple 50"></label>${erreur()}<div class="boutons"><button class="bouton" type="button" id="okrecu" data-f="recu">J’ai reçu l’argent</button><button class="bouton clair" type="button" id="env" data-f="envoye">Demande pas encore envoyée</button></div>`
    : S.sorti === a.id ? `<div class="retour"><h2>Demande envoyée ?</h2><div class="deux"><button class="bouton" type="button" id="env" data-f="envoye">Oui</button><button class="bouton clair" type="button" id="pasenv" data-f="pasEnvoye">Pas encore</button></div></div>`
    : `<div class="boutons"><a class="bouton" id="lien" data-sort="${a.id}" href="${lienOffre(o)}" target="_blank" rel="noopener">Ouvrir la page de l’offre</a><button class="bouton clair" type="button" id="env" data-f="envoye">J’ai envoyé ma demande</button></div>`;
  return sous(esc(f.produit || o.marque)) + `<div class="page cote fiche"><section><div class="fiche-haut r-${esc(o.rayon)}">${motif(o, f.produit)}<p>${esc(o.marque)} rembourse${max(o) ? " jusqu’à" : ''}</p><p class="gros">${net(o)}</p><p>${a.envoye ? '' : d ? `<b>${reste(d)}</b>, demande jusqu’au ${fr(d)}` : "Date limite à vérifier sur la page de l’offre"}${a.ex ? ' <span class="essai">Exemple</span>' : ''}</p></div>
  ${suivi}${!a.envoye && !aRecu(a) && !a.p[1] && !sansBoite(o) ? `<div class="boite"><svg viewBox="0 0 120 120" aria-hidden="true"><path d="M60 20 108 40 60 62 12 40Z" fill="#f0d3aa"/><path d="M12 40 60 62v50L12 90Z" fill="#e3bb85"/><path d="M108 40 60 62v50l48-22Z" fill="#cf9f63"/><path d="m36 30 48 21v14l-12 5V56L24 35Z" fill="#fff" opacity=".75"/><path d="m80 84 20-9v13l-20 9Z" fill="#ff8a3d"/></svg><div><h2>Gardez la boîte</h2><p>Certaines marques demandent une photo de l’étiquette. Ne jetez rien avant le remboursement.</p><button class="lien" type="button" id="boite" data-f="fait1">Étiquette photographiée</button></div></div>` : ''}${a.envoye || aRecu(a) ? '' : controle(a)}${action}${a.envoye && !aRecu(a) ? relance(a) : ''}${x ? `<section class="bloc"><h2>Me le rappeler le ${fr(x)}</h2><div class="agenda">${!dansCadre || dl ? '<button class="bouton clair" type="button" id="ics" data-f="ics">Mon agenda</button>' : ''}<a class="bouton clair" id="gcal" href="${esc(google(o, d))}" target="_blank" rel="noopener">Google Agenda</a></div></section>` : ''}</section>
  <section>
  <section class="bloc"><header><h2>Réponses à recopier</h2><button class="lien" type="button" id="tout" data-f="tout">Tout copier</button></header><ul class="copies">${li.map(([t, v], i) => `<li><span><small>${t}</small><b>${esc(v)}</b></span><button class="rond" type="button" id="k${i}" data-f="copie" data-v="${esc(v)}" aria-label="Copier ${t}">${ic('copie')}</button></li>`).join('')}</ul>${S.famille.length ? `<div class="pourqui"><span id="pq">Demande au nom de</span><div class="exemples" role="group" aria-labelledby="pq">${[{ id: 0, i: { prenom: infos.prenom || 'Moi' } }, ...S.famille].map(p => `<button type="button" id="w${p.id}" data-f="pour" data-v="${p.id}" aria-pressed="${(a.qui || 0) === p.id}">${esc(p.i.prenom)}</button>`).join('')}</div></div>` : ''}${CH.some(([k]) => infosDe(a)[k]) ? '' : '<button class="bouton clair" type="button" id="versinfos" data-f="infosDossier">Ajouter les infos</button>'}${main(o.marque) ? '<p class="note">Le règlement de cette marque encadre les demandes automatisées. Recopiez et envoyez vous-même.</p>' : S.ext ? '<button class="bouton clair ordi" type="button" id="ext" data-f="ext">Copier pour l’extension</button>' : ''}</section>
  <button class="danger" type="button" id="sup" data-f="supprime" style="margin-top:20px">Supprimer ce dossier</button></section></div>`;
},
infos() {
  const p = S.famille.find(p => p.id === S.qui), f = brouillon || (S.qui ? p?.i || {} : infos);
  return sous(S.qui ? p ? 'Infos de ' + esc(p.i.prenom) : 'Ajouter un proche' : 'Mes infos') + `<div class="page"><div class="etroit"><p class="doux">${S.qui ? 'Avec son accord. ' : ''}Henkin les remet dans chaque dossier. Elles restent sur cet appareil.</p>${CH.map(([k, t, a]) => `<label class="champ"><span>${t}</span><input id="i-${k}" data-i="${k}" autocomplete="${a}" ${k === 'mail' ? 'type="email"' : k === 'tel' ? 'type="tel"' : k === 'cp' ? 'inputmode="numeric"' : ''} value="${esc(f[k])}"></label>`).join('')}<p class="note">Le RIB n’est pas demandé ici. Il se donne seulement à la marque.</p>${erreur()}<div class="boutons"><button class="bouton" type="button" id="okinfos" data-f="okinfos">Enregistrer</button></div>${S.qui ? p ? '<button class="danger" type="button" id="suppro" data-f="supProche">Retirer ce proche</button>' : '' : aInfos() ? '<button class="danger" type="button" id="supinfos" data-f="supinfos">Effacer mes infos</button>' : ''}</div></div>`;
},
profil() {
  const r = (id, f, i, t, d, on) => `<button type="button" role="switch" id="${id}" aria-checked="${on}" data-f="${f}">${ic(i)}<span><b>${t}</b><small>${d}</small></span><i class="inter"></i></button>`;
  const b = (id, f, v, i, t, d) => `<button type="button" id="${id}" data-f="${f}" data-v="${v}">${ic(i)}<span><b>${t}</b>${d ? `<small>${d}</small>` : ''}</span>${ic('droite')}</button>`;
  const inst = autonome || dansCadre ? '' : installe ? `<li>${b('inst', 'installe', '', 'tel', "Installer l’appli", 'Gratuit, sans passer par un magasin')}</li>` : iphone ? `<li><button type="button" id="inst2" data-f="rien">${ic('tel')}<span><b>Installer l’appli</b><small>Dans Safari, touchez Partager, puis « Sur l’écran d’accueil ».</small></span><span></span></button></li>` : '';
  return `<header class="tete"><h1>${infos.prenom ? esc((infos.prenom + ' ' + (infos.nom || '')).trim()) : 'Profil'}</h1></header><div class="page"><div class="etroit"><ul class="reglages"><li>${b('mesinfos', 'va', 'infos', 'profil', 'Mes infos', aInfos() ? 'Remises dans chaque dossier' : 'À remplir une seule fois')}</li><li>${b('fam', 'va', 'famille', 'accueil', 'Ma famille', 'Gérer aussi les demandes d’un proche')}</li>${inst}<li>${r('r-garde', 'garder', 'garde', 'Garder mes dossiers', 'Sur cet appareil seulement. Désactivé, ils disparaissent quand vous fermez Henkin.', S.garde)}</li><li class="ordi" style="display:none">${r('r-ext', 'avecExt', 'ordi', "J’utilise l’extension", "Version d’essai. Ajoute un bouton dans vos dossiers.", S.ext)}</li>${dansCadre ? '' : `<li><a href="../mentions.html">${ic('livre')}<span><b>Mentions et données personnelles</b></span>${ic('droite')}</a></li>`}<li>${b('presente', 'revoirGuide', '', 'livre', 'Revoir la présentation', '')}</li><li>${b('efface', 'efface', '', 'poubelle', 'Effacer tous mes dossiers', '')}</li><li>${b('toutefface', 'toutEffacer', '', 'poubelle', 'Tout effacer', 'Dossiers, infos, famille et produits notés sur cet appareil')}</li></ul><p class="petit doux" style="margin-top:18px">Pas de compte, donc pas de copie ailleurs : si vous changez de téléphone ou videz votre navigateur, vos dossiers ne suivent pas.</p></div></div>`;
}
};
const lienOffre = o => esc(/^https:\/\//.test(o.source) ? o.source : '#');

/* ---------- affichage ---------- */
const PARENT = { relance: 'dossiers', image: 'dossiers', famille: 'profil', offre: 'offres', dossier: 'dossiers', infos: 'profil', coller: 'ajouter', lecture: 'ajouter', verif: 'ajouter', resultats: 'ajouter' };
function menu() {
  const on = PARENT[S.ecran] || S.ecran, nb = S.achats.filter(a => !a.envoye && !aRecu(a)).length;
  $('menu').innerHTML = '<div class="marque"><img src="icone.svg" alt="">Henkin</div>' + [['accueil', 'Accueil'], ['offres', 'Offres'], ['ajouter', 'Ajouter un achat'], ['dossiers', 'Dossiers'], ['partager', 'Partager'], ['profil', 'Profil']].map(([v, t]) => `<button type="button" id="n-${v}" class="${v === 'ajouter' ? 'plus' : v === 'profil' ? 'ordi' : ''}" data-f="va" data-v="${v}" ${on === v ? 'aria-current="page"' : ''}>${ic(v === 'ajouter' ? 'plus' : v)}<span>${t}</span>${v === 'dossiers' && nb ? `<span class="nb" aria-label="${nb} à envoyer">${nb}</span>` : ''}</button>`).join('') + '<p class="bas">Vos factures et vos infos restent sur cet appareil.</p>';
}
const haut = {};
function rendu() {
  const id = document.activeElement?.id;
  $('vue').innerHTML = V[S.ecran]();
  const k = S.ecran + S.ouvert + '/' + S.offre;
  if (k !== av) scrollTo(0, haut.revient === k ? haut.y : 0);
  if (S.ecran === 'image') peint();
  menu(); document.body.classList.toggle('presente', S.ecran === 'guide');
  document.querySelector('meta[name=theme-color]').content = S.ecran === 'accueil' || S.ecran === 'guide' ? '#4a03b8' : '#ffffff';
  const e = id && $(id); if (e) e.focus({ preventScroll: true }); else if (av && k !== av) $('vue').focus({ preventScroll: true });
  av = k;
}
/* le bouton retour du téléphone marche comme dans une appli */
const etat = () => ({ e: S.ecran, o: S.ouvert, f: S.offre });
const pile = [];
let histoire = false;
function pousse() { try { history.pushState(etat(), ''); histoire = true; } catch { histoire = false; } }
function vers(e) { if (e === S.ecran) return; pile.push({ ...etat(), y: scrollY }); S.ecran = e; pousse(); }
function recule() {
  let p = pile.pop(); while (p && (p.e === 'lecture' || (p.e === 'dossier' && !S.achats.some(a => a.id === p.o)))) p = pile.pop();
  p ||= { e: 'accueil', o: 0, f: -1, y: 0 }; tour++; S.err = '';
  if (S.ecran === 'infos') brouillon = null;
  S.ecran = p.e; S.ouvert = p.o; S.offre = p.f; haut.revient = p.e + p.o + '/' + p.f; haut.y = p.y;
}
addEventListener('popstate', () => { recule(); rendu(); });

let minuteur = 0, annuler = null;
function dit(t, defaire) { annuler = defaire || null; $('toast').innerHTML = `<span>${esc(t)}</span>${defaire ? '<button type="button" data-f="defaire">Annuler</button>' : ''}`; $('toast').classList.add('vu'); clearTimeout(minuteur); minuteur = setTimeout(() => $('toast').classList.remove('vu'), defaire ? 7000 : 3200); }

/* ---------- lecture des factures ---------- */
function recu(t, exact) {
  S.corrige = 0;
  t = t.replace(/\r\n?/g, '\n'); S.brut = t; S.exact = exact; S.lignes = {}; S.doute = !Lecture.facture(t, exact);
  /* pas une facture : on le dit, et on ne devine ni produit, ni date, ni offre */
  S.f = S.doute ? vide() : { ...vide(), ...Lecture.analyse(t, L, AUJ()) }; S.lu = S.f.produit; S.err = '';
  if (S.ecran === 'lecture') S.ecran = 'verif'; else vers('verif');
  if (!S.doute && S.f.produit && S.f.date) F.cherche();
}
const copie = (t, ok) => navigator.clipboard.writeText(t).then(() => dit(ok), () => dit('Copie impossible ici, sélectionnez le texte.'));
async function lire(f) {
  const n = ++tour; if (image) URL.revokeObjectURL(image); image = ''; S.err = ''; vers('lecture'); rendu();
  try {
    const r = await Lecture.lis(f, p => { if (n === tour && $('jauge')) { $('phase').textContent = 'On cherche le produit, la date et le prix.'; $('jauge').style.width = Math.max(4, p * 100) + '%'; } });
    if (n !== tour) return; if (f.type.startsWith('image/')) image = URL.createObjectURL(f); recu(r.t, r.exact);
  } catch (e) { console.error(e); if (n !== tour) return; S.err = "Ce fichier n’a pas pu être lu. Collez le texte ou remplissez à la main."; S.ecran = 'ajouter'; }
  rendu();
}
const recent = n => { const d = new Date(); d.setDate(d.getDate() - n); return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }); };
const MAILS = {
  mail: () => `Boutique Exemple\nMerci pour votre commande\nCommande du ${recent(2)}\n1 x Perceuse visseuse Ryobi ONE+ 18V   189,00 €\nLivraison 0,00 €\nTotal TTC 189,00 €`,
  rien: () => `Boutique Exemple\nCommande du ${recent(2)}\n1 x Câble USB-C 2 m   9,90 €\nTotal TTC 9,90 €`
};

async function rappelle(l) {
  const t = ics(l.map(a => [a.o, limite(a.o, a.f.date)])), n = 'rappel-henkin.ics';
  try { if (dl) await dl.save({ filename: n, data: t }); else { const u = URL.createObjectURL(new Blob([t], { type: 'text/calendar' })), k = document.createElement('a'); k.href = u; k.download = n; k.click(); setTimeout(() => URL.revokeObjectURL(u), 9e3); } l.forEach(a => { a.rappel = true; }); garde(); rendu(); dit(l.length > 1 ? 'Ouvrez le fichier pour ajouter les rappels.' : 'Ouvrez le fichier pour ajouter le rappel.'); } catch { dit("Le rappel n’a pas été enregistré."); }
}

const ecritFamille = () => { try { S.famille.length ? localStorage.setItem(FAM, JSON.stringify(S.famille)) : localStorage.removeItem(FAM); } catch {} };
/* image à partager : le montant noté par la personne, rien d’autre */
async function peint() {
  const c = $('toile'), a = cour(); if (!c || !a) return; const x = c.getContext('2d'), n = new Image(); n.src = 'icone.svg';
  await Promise.all([document.fonts.load('800 100px Titre'), document.fonts.load('600 60px Texte'), n.decode().catch(() => {})]);
  x.fillStyle = '#4a03b8'; x.fillRect(0, 0, 1080, 1920);
  x.fillStyle = '#ffc021'; x.beginPath(); x.moveTo(0, 1390); x.lineTo(1080, 1170); x.lineTo(1080, 1920); x.lineTo(0, 1920); x.fill();
  x.fillStyle = '#ff8a3d'; x.beginPath(); x.moveTo(0, 1390); x.lineTo(1080, 1170); x.lineTo(1080, 1230); x.lineTo(0, 1450); x.fill();
  x.textBaseline = 'alphabetic'; x.fillStyle = '#fff'; x.font = '800 92px Titre'; x.fillText('J’ai récupéré', 90, 640);
  const m = eur(a.recu); let t = 300; do { x.font = `800 ${t}px Titre`; t -= 10; } while (x.measureText(m).width > 900); x.fillText(m, 82, 930);
  x.font = '600 50px Texte'; x.fillStyle = '#e9e0ff'; x.fillText('en demandant le remboursement', 90, 1030); x.fillText('d’une marque.', 90, 1096);
  if (a.ex) { x.fillStyle = '#ffc021'; x.fillText('Exemple, faux achat', 90, 300); }
  if (n.naturalWidth) x.drawImage(n, 90, 1530, 170, 170);
  x.fillStyle = '#1c0a45'; x.font = '800 84px Titre'; x.fillText('Henkin', 290, 1615); x.font = '600 44px Texte'; x.fillText('henkin-fr.github.io', 292, 1682);
}

/* ---------- actions ---------- */
const F = {
  va(v) { tour++; S.err = ''; brouillon = null; if (v === 'infos') S.qui = 0; S.corrige = 0; if (v === 'partager' && !S.partvu) { S.partvu = true; try { localStorage.setItem(PARTVU, '1'); } catch {} } if (v === 'offres') { S.mot = ''; if (/^(neuves|bientot)$/.test(S.rayon)) S.rayon = ''; } if (v === 'ajouter' && S.ecran !== 'coller') { S.cible = -1; S.exemple = false; } vers(v); },
  retour() { if (pile.length && histoire) { try { history.back(); return false; } catch {} } recule(); },
  annule() { F.retour(); return false; }, rien() {}, defaire() { annuler?.(); annuler = null; $('toast').classList.remove('vu'); },
  rayon(v) { S.rayon = v; S.mot = ''; }, vus(v) { S.vus = v; },
  voir(i) { pile.push({ ...etat(), y: scrollY }); S.offre = +i; S.ecran = 'offre'; pousse(); },
  noteEnvie() { const t = $('envie').value; if (!t.trim()) { $('envie').focus(); return false; } if (ajouteEnvie(t)) { const n = offresPour(S.envies[0]).length; dit(n ? (n > 1 ? n + ' offres trouvées.' : 'Une offre trouvée.') : 'Noté. Henkin revérifie à chaque ouverture.'); } },
  suivre() { if (ajouteEnvie(S.mot)) dit('Ajouté à « Je veux acheter ».'); },
  veux() { const o = L[S.offre]; if (ajouteEnvie(o.marque + ', ' + o.produit.split(/[.,(]/)[0], cleO(o))) dit('Ajouté à « Je veux acheter ».'); },
  envie(v) { const e = S.envies.find(e => e.id === +v), l = offresPour(e); if (l.length === 1) return F.voir(l[0]); if (e.k) { dit('Cette offre est terminée.'); return; } vers('offres'); S.mot = e.t; S.rayon = ''; },
  oteEnvie(v) { const g = S.envies; S.envies = g.filter(e => e.id !== +v); garde(); dit('Produit retiré.', () => { S.envies = g; garde(); }); },
  finissent() { F.va('offres'); S.rayon = 'bientot'; },
  nouvelles() { F.va('offres'); S.rayon = 'neuves'; },
  fait(v) { const a = S.achats.find(a => a.id === +v), i = suite(a).i; if (i === undefined) return; a.p[i] = true; garde(); dit(FAITS[i] + '.', () => { a.p[i] = false; garde(); }); },
  app(v) { S.app = v; },
  async partageOffre(v) {
    const o = L[v], t = `${o.marque} rembourse ${max(o) ? 'jusqu’à ' : ''}${net(o)} : ${o.produit.replace(/\.$/, '')}. ${o.du > AUJ() ? `Achat du ${fr(o.du)} au ${fr(o.au)}` : o.au < AUJ() ? `Demande jusqu’au ${fr(o.dossier)}` : `Achat jusqu’au ${fr(o.au)}`}. Vérifiez le modèle dans le règlement.`, u = dansCadre ? o.source : (/^https:/.test(location.protocol) ? location.origin + location.pathname : ADRESSE) + '#offre=' + cleO(o);
    if (navigator.share && !dansCadre) { try { await navigator.share({ title: 'Offre ' + o.marque, text: t, url: u }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    copie(t + '\n' + u, 'Message copié. Collez-le à votre proche.');
  },
  async colleVite() {
    try {
      for (const x of await navigator.clipboard.read()) {
        const k = x.types.find(t => t.startsWith('image/')); S.cible = S.ecran === 'ajouter' ? S.cible : -1; S.exemple = false;
        if (k) { lire(new File([await x.getType(k)], 'facture', { type: k })); return; }
        if (x.types.includes('text/plain')) { const t = await (await x.getType('text/plain')).text(); if (t.trim().length > 20) { image = ''; recu(t, true); rendu(); return; } }
      }
    } catch {}
    vers('coller'); rendu();
  },
  pasGuide() { S.pas++; }, revoirGuide() { S.pas = 0; vers('guide'); },
  finGuide(v) { try { localStorage.setItem(GUIDE, '1'); } catch {} S.pas = 0; S.ecran = 'accueil'; pile.length = 0; if (v) vers(v); },
  jai() { S.cible = S.offre; S.exemple = false; S.err = ''; vers('ajouter'); },
  main() { S.corrige = 0; S.doute = false; S.f = vide(); if (L[S.cible]) S.f.produit = L[S.cible].marque + ' '; S.brut = ''; image = ''; S.err = ''; vers('verif'); },
  autre() { S.doute = false; S.brut = ''; vers('ajouter'); },
  forcer() { S.doute = false; S.brut = ''; S.f = vide(); if (L[S.cible]) S.f.produit = L[S.cible].marque + ' '; },
  lireTexte() { if (S.texte.trim()) { image = ''; recu(S.texte, true); S.texte = ''; } else S.err = 'Collez le texte du mail dans la case.'; },
  async exemple(v) {
    S.exemple = true; S.cible = -1; if (MAILS[v]) { tour++; image = ''; recu(MAILS[v](), true); return; }
    const n = v === 'pdf' ? 'exemple-facture.pdf' : 'exemple-ticket.jpg', g = ++tour;
    try { const b = await (await fetch(n)).blob(); if (g === tour) lire(new File([b], n, { type: v === 'pdf' ? 'application/pdf' : 'image/jpeg' })); } catch { S.err = "L’exemple n’a pas pu être chargé."; rendu(); }
  },
  cherche() {
    if (S.corrige) { const a = S.achats.find(a => a.id === S.corrige); S.corrige = 0; if (a) { a.f = { ...S.f, produit: S.f.produit.trim() }; garde(); dit('Achat corrigé.'); } return F.retour(); }
    if (!S.f.produit.trim() && !S.brut) { S.err = 'Indiquez au moins la marque et le produit.'; return; }
    S.err = ''; const a = Lecture.offres(S.f.produit, L, AUJ(), true), b = S.brut && S.f.produit === S.lu ? Lecture.offres(S.brut, L, AUJ()) : [];
    S.lignes = Object.fromEntries(b.map(x => [x.i, x.l])); S.autre = a.concat(b).filter(x => !x.c).map(x => x.i).filter(i => !a.concat(b).some(x => x.i === i && x.c));
    let l = [...new Set([...a, ...b].map(x => x.i))]; if (l.includes(S.cible)) l = [S.cible, ...l.filter(i => i !== S.cible)];
    S.res = l.slice(0, 6); if (S.brut && S.ecran === 'verif' && pile.at(-1)?.e !== 'resultats') { vers('resultats'); } else if (pile.at(-1)?.e === 'resultats') { pile.pop(); S.ecran = 'resultats'; } else vers('resultats');
  },
  choisis(i) { const a = { id: ++S.n, o: { ...L[i] }, f: { ...S.f, produit: (S.lignes?.[i] || S.f.produit).trim() }, p: [!!S.brut, false, S.achats.some(a => a.p[2] && !a.ex && !a.qui), false], envoye: false }; if (S.exemple) a.ex = true; S.achats.unshift(a); if (!a.ex) S.envies = S.envies.filter(e => e.k ? e.k !== cleO(a.o) : !offresPour(e, true).includes(+i)); S.cible = -1; pile.length = 0; pile.push({ e: 'accueil', o: 0, f: -1, y: 0 }); S.ouvert = a.id; S.ecran = 'dossier'; pousse(); garde(); dit('Dossier créé.'); },
  ouvre(v) { pile.push({ ...etat(), y: scrollY }); S.ouvert = +v; S.err = ''; S.ecran = 'dossier'; pousse(); },
  copie(v) { copie(v, 'Copié : ' + v); },
  tout() { copie([...document.querySelectorAll('.copies li')].map(l => l.querySelector('small').textContent + ' : ' + l.querySelector('b').textContent).join('\n'), 'Tout est copié.'); },
  ext() { const a = cour(); copie('HENKIN1:' + JSON.stringify({ marque: a.o.marque, produit: a.f.produit, magasin: a.f.magasin, date: a.f.date, prix: a.f.prix, ...infosDe(a) }), "Copié. Ouvrez l’extension sur la page de la marque et collez."); },
  ics() { return rappelle([cour()]); }, rappels() { return rappelle(sansRappel()); },
  okinfos() { const p = S.famille.find(p => p.id === S.qui), b = brouillon || (S.qui ? p?.i || {} : infos), n = {}; for (const [k] of CH) if ((b[k] || '').trim()) n[k] = b[k].trim();
    if (S.qui) { if (!n.prenom) { S.err = 'Écrivez au moins le prénom.'; return; } if (p) p.i = n; else S.famille.push({ id: Math.max(0, ...S.famille.map(p => p.id), ...S.achats.map(a => a.qui || 0)) + 1, i: n }); brouillon = null; S.err = ''; ecritFamille(); dit('Infos enregistrées.'); return F.retour(); }
    infos = n; brouillon = null; try { localStorage.setItem(INF, JSON.stringify(infos)); dit('Infos enregistrées.'); } catch { dit("Infos gardées jusqu’à la fermeture."); } return F.retour(); },
  proche(v) { S.qui = +v; brouillon = null; vers('infos'); },
  supProche() { const g = S.famille; S.famille = g.filter(p => p.id !== S.qui); ecritFamille(); dit('Proche retiré.', () => { S.famille = g; ecritFamille(); }); return F.retour(); },
  pour(v) { const a = cour(); if (+v) a.qui = +v; else delete a.qui; garde(); },
  infosDossier() { S.qui = S.famille.some(p => p.id === cour().qui) ? cour().qui : 0; vers('infos'); },
  corrige() { const a = cour(); S.doute = false; S.f = { ...a.f }; S.brut = ''; image = ''; S.corrige = a.id; vers('verif'); },
  fait1() { cour().p[1] = true; garde(); dit('Étiquette gardée.'); },
  relancer(v) { F.ouvre(v); vers('relance'); },
  copieRelance() { copie($('msg').value, 'Message copié.'); return false; },
  async donneImage() {
    const c = $('toile'), b = await new Promise(ok => c.toBlob(ok, 'image/png')), f = new File([b], 'henkin-remboursement.png', { type: 'image/png' });
    if (!dansCadre && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    try { if (dl) await dl.save({ filename: f.name, data: b }); else { const u = URL.createObjectURL(b), k = document.createElement('a'); k.href = u; k.download = f.name; k.click(); setTimeout(() => URL.revokeObjectURL(u), 9e3); } dit('Image enregistrée.'); } catch { dit('L’image n’a pas été enregistrée.'); }
  },
  supinfos() { const g = infos; infos = {}; brouillon = null; const ecrit = () => { try { aInfos() ? localStorage.setItem(INF, JSON.stringify(infos)) : localStorage.removeItem(INF); } catch {} }; ecrit(); dit('Infos effacées.', () => { infos = g; ecrit(); }); },
  async installe() { const i = installe; installe = null; await i.prompt(); },
  envoye() { const a = cour(); a.envoye = !a.envoye; S.sorti = 0; if (a.envoye) a.envoyeLe = AUJ(); else delete a.envoyeLe; S.err = ''; garde(); dit(a.envoye ? 'Demande notée comme envoyée.' : 'Demande remise à envoyer.'); },
  pasEnvoye() { S.sorti = 0; },
  recu() { const v = $('recu').value.trim().replace(/\s|€/g, '').replace(',', '.'); if (v && !(+v > 0)) { S.err = 'Écrivez un montant en chiffres, par exemple 50.'; return; } const a = cour(); a.recu = v ? +v : 0; S.err = ''; garde(); dit('Remboursement noté.'); },
  pasRecu() { delete cour().recu; garde(); },
  supprime() { const l = S.achats; S.achats = l.filter(a => a.id !== S.ouvert); garde(); dit('Dossier supprimé.', () => { S.achats = l; garde(); }); return F.retour(); },
  efface() { const l = S.achats; if (!l.length) { dit('Aucun dossier à effacer.'); return; } S.achats = []; garde(); dit('Dossiers effacés.', () => { S.achats = l; garde(); }); },
  toutEffacer() {
    const cles = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('henkin-')) cles.push([k, localStorage.getItem(k)]); } cles.forEach(([k]) => localStorage.removeItem(k)); } catch {}
    try { caches.delete('henkin-partage').catch(() => {}); } catch {}
    const s = S, i = infos, v = neuves; infos = {}; brouillon = null; neuves = new Set(); if (image) URL.revokeObjectURL(image); image = '';
    S = { ...S, garde: true, achats: [], n: 0, ouvert: 0, f: vide(), brut: '', lu: '', texte: '', mot: '', res: [], envies: [], famille: [], qui: 0, ext: false, partvu: false };
    dit('Tout est effacé de cet appareil.', () => { S = { ...s, ecran: S.ecran }; infos = i; neuves = v; try { cles.forEach(([k, x]) => localStorage.setItem(k, x)); } catch {} });
  },
  avecExt() { S.ext = !S.ext; try { S.ext ? localStorage.setItem('henkin-ext', '1') : localStorage.removeItem('henkin-ext'); } catch {} },
  garder() { S.garde = !S.garde; garde(); }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (!b) return; if (b.dataset.f !== 'defaire') $('toast').classList.remove('vu'); if (F[b.dataset.f](b.dataset.v) !== false) rendu(); });
document.addEventListener('click', e => { const l = e.target.closest('[data-sort]'); if (l) { S.sorti = +l.dataset.sort; setTimeout(() => { if (S.ecran === 'dossier') rendu(); }, 400); } });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'envie') { e.preventDefault(); F.noteEnvie(); rendu(); } });
document.addEventListener('input', e => {
  const c = e.target.dataset;
  if (c.c === 'mot') { S.mot = e.target.value.slice(0, 60); $('listeof').innerHTML = listeOffres(); document.querySelectorAll('.rayons button').forEach(b => b.setAttribute('aria-pressed', !S.mot && b.dataset.v === S.rayon)); }
  else if (c.c === 'texte') S.texte = e.target.value;
  else if (c.i) (brouillon ??= { ...(S.qui ? S.famille.find(p => p.id === S.qui)?.i : infos) })[c.i] = e.target.value;
  else if (c.d) { const a = cour(); if (c.d === 'num') a.num = e.target.value.slice(0, 40); else a.delai = Math.min(60, parseInt(e.target.value, 10) || 0); garde(); }
  else if (c.c) S.f[c.c] = e.target.value;
  else if (c.p) { cour().p[c.p] = e.target.checked; garde(); rendu(); }
});
document.addEventListener('change', e => { if (e.target.type === 'file' && e.target.files[0]) { S.exemple = false; lire(e.target.files[0]); } });
/* coller une image ou un texte, glisser un fichier */
const bon = f => f && /^image\/|pdf$/.test(f.type);
document.addEventListener('paste', e => { if (e.target.closest?.('input,textarea')) return; const f = [...e.clipboardData.files].find(bon), t = e.clipboardData.getData('text/plain'); S.exemple = false; if (f) lire(f); else if (t.trim().length > 20) { image = ''; recu(t, true); rendu(); } });
let glisse = 0;
document.addEventListener('dragover', e => { e.preventDefault(); if ([...e.dataTransfer.types].includes('Files')) { $('depot').classList.add('vu'); clearTimeout(glisse); glisse = setTimeout(() => $('depot').classList.remove('vu'), 250); } });
document.addEventListener('drop', e => { e.preventDefault(); $('depot').classList.remove('vu'); const f = [...e.dataTransfer.files].find(bon); if (f) { S.exemple = false; lire(f); } else if (e.dataTransfer.files.length) dit('Choisissez une image ou un PDF.'); });

/* appli installée : réception par « Partager » (Android) */
async function partage() {
  if (!new URLSearchParams(location.search).has('partage')) return;
  history.replaceState(etat(), '', location.pathname);
  const rate = t => { S.err = t; vers('ajouter'); rendu(); };
  try {
    const c = await caches.open('henkin-partage'), f = await c.match('fichier'), t = await c.match('texte'); await caches.delete('henkin-partage');
    if (f) { const b = await f.blob(); lire(new File([b], decodeURIComponent(f.headers.get('x-nom') || 'facture'), { type: b.type })); } else if (t) { image = ''; recu(await t.text(), true); rendu(); } else rate("Rien n’a été reçu. Ajoutez la facture ici.");
  } catch { rate("Le partage n’a pas marché. Ajoutez la facture ici."); }
}
if (!dansCadre && 'serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  const m = document.createElement('link'); m.rel = 'manifest'; m.href = 'manifest.webmanifest'; document.head.append(m);
  navigator.serviceWorker.register('sw.js').catch(() => {});
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); installe = e; if (S.ecran === 'profil') rendu(); });
}
if (dansCadre) window.claude?.use?.('downloads').then(d => { if (d) { dl = d; if (S.ecran === 'dossier') rendu(); } }).catch(() => {});

const go = d => {
  if (d && d.f && Array.isArray(d.achats)) S = { ...S, ...d };
  try { S.garde = !localStorage.getItem(PASGARDE); const g = JSON.parse(localStorage.getItem(CLE)); if (g && Array.isArray(g.achats)) { S.achats = g.achats; S.n = g.n; } S.ext = !!localStorage.getItem('henkin-ext'); S.partvu ||= autonome || !!localStorage.getItem(PARTVU); const w = JSON.parse(localStorage.getItem(ENV)); if (Array.isArray(w)) S.envies = w.filter(e => e && typeof e.t === 'string' && e.id); } catch {}
  try { const w = JSON.parse(localStorage.getItem(FAM)); if (Array.isArray(w)) S.famille = w.filter(p => p && p.id && p.i); } catch {}
  regarde();
  if (!V[S.ecran] || S.ecran === 'lecture') S.ecran = 'accueil';
  /* liens reçus : une offre envoyée par un proche, ou un produit noté depuis la vitrine */
  const m = /^#(offre|envie)=(.+)$/.exec(location.hash); let lien = '';
  if (m) { try { lien = decodeURIComponent(m[2]); } catch {} try { history.replaceState(null, '', location.pathname); } catch {} }
  let vu = true; try { vu = !!localStorage.getItem(GUIDE); } catch {}
  if (!vu && !m && !S.achats.length && !S.envies.length && !location.search.includes('partage') && S.ecran === 'accueil') S.ecran = 'guide';
  try { history.replaceState(etat(), ''); } catch {}
  if (lien && m[1] === 'offre') { const i = ouvertes.find(i => cleO(L[i]) === lien); if (i === undefined) { vers('offres'); dit('Cette offre n’est plus dans la liste.'); } else F.voir(i); }
  if (lien && m[1] === 'envie') { S.ecran = 'accueil'; if (ajouteEnvie(lien)) dit('Ajouté à « Je veux acheter ».'); }
  rendu(); partage();
};
const h = window.claude?.hot; h?.snapshot?.(() => S); h?.ready ? h.ready(go) : go(h?.data);
}
