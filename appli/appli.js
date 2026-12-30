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
const CLE = 'henkin-essai-1', INF = 'henkin-infos-1', PASGARDE = 'henkin-pas-garder';
const CH = [['prenom', 'Prénom', 'given-name'], ['nom', 'Nom', 'family-name'], ['adresse', 'Adresse', 'street-address'], ['cp', 'Code postal', 'postal-code'], ['ville', 'Ville', 'address-level2'], ['mail', 'E-mail', 'email'], ['tel', 'Téléphone', 'tel']];
const PIECES = ['Facture ou ticket', 'Étiquette de la boîte ou numéro de série', 'RIB'];
const RAYONS = { linge: 'Électroménager', cuisine: 'Cuisine', tele: 'Télé et son', tel: 'Téléphone et ordi', brico: 'Bricolage', courses: 'Courses', beaute: 'Beauté et santé', bebe: 'Bébé', animaux: 'Animaux', box: 'Box internet' };
let infos = {}, brouillon = null;
try { infos = JSON.parse(localStorage.getItem(INF)) || {}; } catch {}
const aInfos = () => CH.some(([k]) => infos[k]);
const vide = () => ({ produit: '', magasin: '', date: '', prix: '' });
let S = { ecran: 'accueil', garde: true, achats: [], ouvert: 0, n: 0, f: vide(), brut: '', exact: false, texte: '', err: '', mot: '', rayon: '', offre: -1, cible: -1, vus: 'encours', res: [], exemple: false, ext: false };
let tour = 0, image = '', dl = null, installe = null, av = '';
const garde = () => { try { if (S.garde) { localStorage.setItem(CLE, JSON.stringify({ achats: S.achats, n: S.n })); localStorage.removeItem(PASGARDE); } else { localStorage.removeItem(CLE); localStorage.setItem(PASGARDE, '1'); } } catch {} };
const cour = () => S.achats.find(a => a.id === S.ouvert);
const aRecu = a => a.recu !== undefined;
/* marques dont le règlement lu interdit ou encadre les demandes automatisées */
const MAIN = ['somfy', 'bosch'], main = m => MAIN.includes(Lecture.norme(m));
const dansCadre = (() => { try { return window.top !== window; } catch { return true; } })();
const autonome = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const iphone = /iPhone|iPad/.test(navigator.userAgent);

/* ---------- rappel dans l’agenda ---------- */
const rappel = d => { const j = lu(d), t = lu(AUJ()); j.setDate(j.getDate() - 3); t.setDate(t.getDate() + 1); const x = j < t ? t : j; return x > lu(d) ? null : jour(x); };
const titre = (o, d) => `Remboursement ${o.marque} : demande jusqu’au ${court(d)}`;
const ics = (o, d) => {
  const x = rappel(d).replace(/-/g, ''), t = s => s.replace(/[\\;,]/g, c => '\\' + c);
  const pli = l => { const e = new TextEncoder(); let o = '', n = 0; for (const c of l) { const k = e.encode(c).length; if (n + k > 73) { o += '\r\n '; n = 1; } o += c; n += k; } return o; };
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Henkin//FR', 'BEGIN:VEVENT', `UID:${Date.now()}@henkin`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART:${x}T090000`, `DTEND:${x}T091500`, `SUMMARY:${t(titre(o, d))}`, `URL:${o.source}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Henkin', 'TRIGGER:PT0S', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].map(pli).join('\r\n');
};
const google = (o, d) => { const x = rappel(d).replace(/-/g, ''); return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(titre(o, d)) + `&dates=${x}T090000/${x}T091500&ctz=Europe/Paris`; };

/* ---------- petits morceaux d’interface ---------- */
const IC = {
  accueil: '<path d="M4 11.5 12 4l8 7.5V20h-5.5v-5h-5v5H4z"/>', offres: '<path d="M4 4h8l8.5 8.5-8 8L4 12z"/><path d="M8.2 8.2h.01" stroke-width="3"/>',
  dossiers: '<path d="M3.5 6h6l2 2.5h9V19h-17z"/>', profil: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c.6-4 3.6-6 7.5-6s6.9 2 7.5 6z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', retour: '<path d="m15 5-7 7 7 7"/>', loupe: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>', ok: '<path d="m5 12.5 4.5 4.500L19 7.5"/>', droite: '<path d="m9 5 7 7-7 7"/>',
  photo: '<path d="M3.5 8h4l1.7-2.500h5.600L16.5 8h4v11h-17z"/><circle cx="12" cy="13.2" r="3.3"/>', fichier: '<path d="M6 3.500h8l4 4v13H6z"/><path d="M13.5 3.500V8H18M9 12.500h6M9 16h4"/>', mail: '<path d="M3.5 6h17v12h-17z"/><path d="m4 7 8 6 8-6"/>', crayon: '<path d="m4.5 19.5 1-4.500L16 4.5 19.5 8 9 18.500z"/>',
  copie: '<path d="M9 9h10.500v10.500H9z"/><path d="M5.5 15h-1V4.500H15v1"/>', garde: '<path d="M6 10.500h12v9H6z"/><path d="M8.5 10.500V8a3.5 3.5 0 0 1 7 0v2.5"/>', ordi: '<path d="M4 5h16v11H4zM2.5 19.500h19"/>', tel: '<path d="M7 3h10v18H7z"/><path d="M11 18h2"/>', poubelle: '<path d="M4.5 7h15M9 7V4h6v3M6.5 7l1 13h9l1-13"/>', livre: '<path d="M12 8v5M12 16.500h.01"/><circle cx="12" cy="12" r="8.5"/>'
};
const ic = k => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>`;
const dessin = k => `<svg viewBox="0 0 120 120" aria-hidden="true">${window.DESSIN?.[k] || window.DESSIN?.courses || ''}</svg>`;
const motif = (o, t) => dessin(window.motifDe?.(o, t) || o.rayon);
const tuile = (o, t) => `<span class="tuile r-${esc(o.rayon)}">${motif(o, t)}</span>`;
const sous = t => `<header class="tete sous"><button class="rond" type="button" id="ret" data-f="retour" aria-label="Retour">${ic('retour')}</button><h1>${t}</h1></header>`;
const erreur = () => S.err ? `<p class="note erreur" role="alert">${esc(S.err)}</p>` : '';
const montant = o => `<span class="mt">${max(o) ? '<small>jusqu’à</small>' : ''}${net(o)}</span>`;

const ligneAchat = a => {
  const o = a.o, d = limite(o, a.f.date);
  const etat = aRecu(a) ? ['Remboursé', 'bon'] : a.envoye ? ['Demande envoyée', 'bon'] : d ? [reste(d), jours(d) < 8 ? 'presse' : ''] : ['Date limite à vérifier', ''];
  return `<li><button class="ligne" type="button" id="a${a.id}" data-f="ouvre" data-v="${a.id}">${tuile(o, a.f.produit)}<span><b>${esc(a.f.produit || o.marque)}</b><small class="${etat[1]}">${etat[0]}</small>${a.ex ? '<span class="essai">Exemple</span>' : ''}</span>${aRecu(a) ? `<span class="mt bon">${a.recu ? '+ ' + eur(a.recu) : 'Reçu'}</span>` : montant(o)}</button></li>`;
};
const quand = o => { const t = AUJ(); return o.du > t ? `Achats dès le ${fr(o.du)}` : o.au < t ? `Déjà acheté ? Demande jusqu’au ${fr(o.dossier)}` : `Achats jusqu’au ${fr(o.au)}`; };
const ligneOffre = i => { const o = L[i]; return `<li><button class="ligne" type="button" id="l${i}" data-f="voir" data-v="${i}">${tuile(o)}<span><b>${esc(o.marque)}</b><small>${esc(o.produit)}</small><small>${quand(o)}</small></span>${montant(o)}</button></li>`; };

/* ---------- recherche d’offres ---------- */
const ouvertes = L.map((o, i) => i).filter(i => !fini(L[i]));
let moteur = null; try { moteur = window.moteurHenkin(ouvertes.map(i => ({ marque: L[i].marque, produit: L[i].produit, mots: L[i].mots, rayon: L[i].rayon }))); } catch (e) { console.error(e); }
const tri = l => l.sort((a, b) => (L[a].au < AUJ()) - (L[b].au < AUJ()) || euros(L[b]) - euros(L[a]));
function listeOffres() {
  const q = S.mot.trim();
  if (q) {
    const r = moteur?.cherche(q), l = r ? r.offres.map(i => ouvertes[i]) : [];
    const dit = r?.faute ? `Résultats pour « ${esc(r.texte)} »` : r?.mot ? esc(r.mot) : '';
    return (dit ? `<p class="note">${dit}</p>` : '') + (l.length ? `<ul class="grille">${l.map(ligneOffre).join('')}</ul>` : `<div class="rien">${dessin('courses')}<h2>Aucune offre pour « ${esc(q)} »</h2><p>Essayez la marque seule, ou un mot plus simple comme « lave-linge ».</p></div>`);
  }
  return `<ul class="grille">${tri(ouvertes.filter(i => !S.rayon || L[i].rayon === S.rayon)).map(ligneOffre).join('')}</ul>`;
}

/* ---------- les écrans ---------- */
const tri2 = l => [...l].sort((a, b) => { const k = a => (limite(a.o, a.f.date) || '9'); return k(a) < k(b) ? -1 : 1; });
const V = {
accueil() {
  const af = tri2(S.achats.filter(a => !a.envoye && !aRecu(a))), at = S.achats.filter(a => a.envoye && !aRecu(a)), re = S.achats.filter(aRecu);
  const possible = af.filter(a => { const d = limite(a.o, a.f.date); return !d || jours(d) >= 0; });
  const tot = l => l.reduce((s, a) => s + euros(a.o), 0), a = tot(possible), encours = [...af, ...at];
  const haut = `<div class="salut"><span>${infos.prenom ? 'Bonjour ' + esc(infos.prenom) : 'Bonjour'}</span><button class="avatar mobile" type="button" id="av" data-f="va" data-v="profil" aria-label="Mon profil">${infos.prenom ? esc(infos.prenom[0].toUpperCase()) : ic('profil')}</button></div>`;
  const bientot = ouvertes.filter(i => L[i].au >= AUJ() && !(L[i].du > AUJ()) && euros(L[i]) >= 50).sort((x, y) => L[x].au < L[y].au ? -1 : L[x].au > L[y].au ? 1 : euros(L[y]) - euros(L[x])).slice(0, 6);
  const solde = !S.achats.length
    ? `<div><h1>Ajoutez une facture, on cherche le remboursement</h1><p class="sous">Des marques rendent une partie du prix à ceux qui le demandent à temps.</p></div>`
    : `<div>${a ? `<p class="dit">Vous pouvez demander jusqu’à</p><p class="somme">${eur(a)}</p>` : `<h1>${possible.length ? possible.length + (possible.length > 1 ? ' demandes à faire' : ' demande à faire') : 'Aucune demande à faire'}</h1>`}<dl class="duos"><div><dt>En attente</dt><dd>${tot(at) ? 'max. ' + eur(tot(at)) : at.length ? at.length + ' demande' + (at.length > 1 ? 's' : '') : '0\u00a0€'}</dd></div><div><dt>Déjà reçu</dt><dd>${eur(re.reduce((s, a) => s + (+a.recu || 0), 0))}</dd></div></dl></div>`;
  return `<section class="solde"><div>${haut}${solde}<div class="droite"><button class="bouton rose" type="button" id="aj" data-f="va" data-v="ajouter">${ic('photo')}Ajouter un achat</button></div></div></section>
  <div class="page cote"><section class="bloc">${encours.length ? `<header><h2>En cours</h2>${encours.length > 4 ? '<button class="lien" type="button" id="tous" data-f="va" data-v="dossiers">Tout voir</button>' : ''}</header><ul>${encours.slice(0, 4).map(ligneAchat).join('')}</ul>` : `<header><h2>Comment ça marche</h2></header><ul>${[['photo', 'Prenez votre ticket en photo', 'Ou choisissez un PDF, un mail de commande.'], ['offres', "Vérifiez l’offre trouvée", 'Le montant, les dates, le règlement de la marque.'], ['fichier', 'Envoyez votre demande', 'Vos réponses sont prêtes à recopier sur le site de la marque.']].map(([i, t, d]) => `<li><div class="ligne"><span class="tuile">${ic(i)}</span><span><b>${t}</b><small>${d}</small></span></div></li>`).join('')}</ul>`}
  ${aInfos() ? '' : `<button class="source" type="button" id="versinfos" data-f="va" data-v="infos" style="margin-top:16px">${ic('profil')}<span><b>Remplissez vos infos une fois</b><small>Elles seront prêtes dans chaque dossier.</small></span></button>`}</section>
  ${bientot.length ? `<section class="bloc"><header><h2>Bientôt terminées</h2><button class="lien" type="button" id="voirof" data-f="va" data-v="offres">Toutes les offres</button></header><ul class="vignettes">${bientot.map(i => { const o = L[i]; return `<li><button type="button" class="r-${esc(o.rayon)}" id="b${i}" data-f="voir" data-v="${i}">${motif(o)}<b>${esc(o.marque)}</b><em>${net(o)}</em><small>${max(o) ? 'au maximum, ' : ''}${jours(o.au) ? 'achat jusqu’au ' + fr(o.au) : "dernier jour aujourd’hui"}</small></button></li>`; }).join('')}</ul></section>` : ''}</div>`;
},
offres() {
  return `<header class="tete"><h1>Offres du moment</h1></header><div class="page"><div class="cherche">${ic('loupe')}<input type="search" id="mot" data-c="mot" value="${esc(S.mot)}" placeholder="Produit ou marque" aria-label="Produit ou marque" autocomplete="off" enterkeyhint="search"></div>
  <div class="rayons" role="group" aria-label="Rayons">${[['', 'Tout'], ...Object.entries(RAYONS)].map(([k, t]) => `<button type="button" id="r-${k || 'tout'}" data-f="rayon" data-v="${k}" aria-pressed="${S.rayon === k && !S.mot}">${t}</button>`).join('')}</div><div id="listeof" style="margin-top:8px">${listeOffres()}</div>
  <p class="petit doux" style="margin-top:16px">${window.OFFRES_MAJ ? 'Liste mise à jour le ' + fr(window.OFFRES_MAJ) + '. ' : ''}Certaines références seulement : le règlement de la marque fait foi.</p></div>`;
},
offre() {
  const o = L[S.offre]; if (!o) { S.ecran = 'offres'; return V.offres(); }
  return sous('Offre ' + esc(o.marque)) + `<div class="page cote fiche"><section><div class="fiche-haut r-${esc(o.rayon)}">${motif(o)}<p>${esc(o.marque)} rembourse${max(o) ? " jusqu’à" : ''}</p><p class="gros">${net(o)}</p><p>${esc(o.produit)}</p></div></section>
  <section><dl class="infos"><div><dt>Achat</dt><dd>${o.du ? `du ${fr(o.du)} au ${fr(o.au)}` : `jusqu’au ${fr(o.au)}`}</dd></div><div><dt>Demande</dt><dd>${o.dossier ? `jusqu’au ${fr(o.dossier)}` : "date à vérifier sur la page de l’offre"}</dd></div></dl><p class="petit doux" style="margin-top:12px">Vérifiez votre référence dans le règlement avant d’acheter. C’est la marque qui décide du remboursement.</p>
  <div class="boutons">${o.du > AUJ() ? '' : '<button class="bouton" type="button" id="jai" data-f="jai">J’ai acheté ce produit</button>'}<a class="bouton clair" id="lien" href="${lienOffre(o)}" target="_blank" rel="noopener">Ouvrir la page de l’offre</a></div></section></div>`;
},
ajouter() {
  const o = L[S.cible];
  return sous('Ajouter un achat') + `<div class="page">${erreur()}${o ? `<p class="note" style="margin:0 0 14px">Pour l’offre ${esc(o.marque)}, ${max(o) ? "jusqu’à " : ''}${net(o)}.</p>` : ''}<div class="cote"><div>
  <label class="zone ordi">${ic('fichier')}<b>Glissez votre facture ici</b><span class="doux">ou cliquez pour choisir une image ou un PDF</span><input type="file" id="fichier3" accept="image/*,application/pdf" aria-label="Choisir une facture"></label>
  <div class="sources"><label class="source fort mobile">${ic('photo')}<span><b>Prendre en photo</b><small>Ticket ou facture, bien à plat</small></span><input type="file" id="fichier" accept="image/*" capture="environment" aria-label="Prendre en photo"></label>
  <label class="source mobile">${ic('fichier')}<span><b>Choisir une image ou un PDF</b><small>Capture d’écran, facture reçue</small></span><input type="file" id="fichier2" accept="image/*,application/pdf" aria-label="Choisir une image ou un PDF"></label>
  <button class="source" type="button" id="coller" data-f="va" data-v="coller">${ic('mail')}<span><b>Coller un mail de commande</b><small>Copiez le texte, collez-le ici</small></span></button>
  <button class="source" type="button" id="main" data-f="main">${ic('crayon')}<span><b>Remplir à la main</b><small>Produit, magasin, date, prix</small></span></button></div></div>
  <div><section class="bloc" style="margin-top:22px"><h2>Pas de facture sous la main ?</h2><p class="doux">Essayez avec un faux achat.</p><div class="exemples">${[['pdf', 'Écouteurs, en PDF'], ['img', 'Lave-linge, en photo'], ['mail', 'Perceuse, par mail'], ['rien', 'Achat sans offre']].map(([k, t]) => `<button type="button" id="x-${k}" data-f="exemple" data-v="${k}">${t}</button>`).join('')}</div></section>
  <p class="petit doux" style="margin-top:22px">La facture est lue sur votre appareil. Elle n’est envoyée nulle part.</p></div></div></div>`;
},
coller() { return sous('Mail de commande') + `<div class="page"><div class="etroit"><label class="champ" style="margin-top:4px"><span>Texte du mail</span><textarea id="texte" data-c="texte" placeholder="Commande du…">${esc(S.texte)}</textarea></label>${erreur()}<div class="boutons"><button class="bouton" type="button" id="lire" data-f="lireTexte">Chercher une offre</button></div></div></div>`; },
lecture() { return `<div class="page lecture"><div class="papier"><svg viewBox="0 0 120 150" aria-hidden="true"><path d="M10 6h100v134l-10-8-10 8-10-8-10 8-10-8-10 8-10-8-10 8-10-8-10 8z" fill="#ece6ff"/><path d="M26 30h40M26 52h68M26 70h68M26 88h46M26 110h68" stroke="#4a03b8" stroke-width="6" stroke-linecap="round"/></svg></div><h1>Lecture de la facture</h1><p class="doux" id="phase" style="margin-top:8px">La première fois, environ 6 Mo à charger.</p><div class="barre"><i id="jauge"></i></div><button class="lien" type="button" id="annule" data-f="annule">Annuler</button></div>`; },
verif() {
  const c = (k, t, x = '') => `<label class="champ"><span>${t}${S.brut && !S.f[k] ? '<em>non trouvé</em>' : ''}</span><input id="c-${k}" data-c="${k}" value="${esc(S.f[k])}" class="${S.brut && !S.f[k] ? 'abs' : ''}" autocomplete="off" ${x}></label>`;
  return sous(S.brut ? 'Vérifiez votre achat' : 'Votre achat') + `<div class="page"><div class="etroit">${image ? `<img class="apercu" src="${image}" alt="Votre facture">` : ''}${S.brut ? `<p class="doux">${S.exact ? 'Texte récupéré directement. Corrigez si besoin.' : 'Une photo peut être mal lue. Comparez avec votre facture.'}</p>` : ''}${c('produit', 'Produit et marque')}${c('magasin', 'Magasin')}<div class="deux">${c('date', "Date d’achat", `type="date" max="${AUJ()}"`)}${c('prix', 'Total payé (€)', 'inputmode="decimal"')}</div>${erreur()}<div class="boutons"><button class="bouton" type="button" id="cherche" data-f="cherche">Chercher une offre</button></div></div></div>`;
},
resultats() {
  const l = S.res;
  const q = o => { const d = S.f.date; return !d ? ["Date d’achat à préciser", 0] : (o.du && d < o.du) || d > o.au ? [`Hors dates : achat ${o.du ? 'du ' + fr(o.du) + ' au ' : "jusqu’au "}${fr(o.au)}`, 0] : limite(o, d) && limite(o, d) < AUJ() ? ['Délai de demande dépassé', 0] : ["Votre date d’achat correspond", 1]; };
  return sous(l.length ? (l.length > 1 ? l.length + ' offres à vérifier' : 'Une offre à vérifier') : 'Aucune offre trouvée') + `<div class="page"><div class="etroit"><div class="resume"><span><b>${esc(S.f.produit || 'Produit non trouvé')}</b><span class="doux">${[S.f.magasin, S.f.date ? 'acheté le ' + court(S.f.date) : 'date non trouvée', S.f.prix && S.f.prix + '\u00a0€'].filter(Boolean).map(esc).join(', ')}</span></span><button class="lien" type="button" id="corr" data-f="va" data-v="verif">Corriger</button></div>${S.brut && !S.exact ? '<p class="note">Lu sur votre photo : comparez avec votre facture.</p>' : ''}
  ${l.length ? `<ul class="props">${l.map(i => { const o = L[i], [t, ok] = q(o), d = limite(o, S.f.date); return `<li><div class="haut">${tuile(o)}<div><span>${esc(o.marque)}${max(o) ? ", jusqu’à" : ''}</span><strong>${net(o)}</strong></div></div><div class="corps"><p>${esc(o.produit)}</p><p class="${ok ? 'bon' : 'non'}">${t}</p>${d ? `<p class="doux">Demande jusqu’au ${fr(d)}</p>` : ''}</div>${ok ? `<button class="bouton" type="button" id="o${i}" data-f="choisis" data-v="${i}">C’est mon produit</button>` : ''}</li>`; }).join('')}</ul>` : `<div class="rien">${dessin('courses')}<h2>Rien pour cet achat aujourd’hui</h2><p>Vérifiez que la marque est bien écrite. ${ouvertes.length} offres sont dans la liste.</p><button class="bouton clair" type="button" id="versof" data-f="va" data-v="offres">Voir toutes les offres</button></div>`}</div></div>`;
},
dossiers() {
  const enc = tri2(S.achats.filter(a => !aRecu(a))).sort((a, b) => !!a.envoye - !!b.envoye), ter = S.achats.filter(aRecu), l = S.vus === 'encours' ? enc : ter;
  return `<header class="tete"><h1>Mes dossiers</h1></header><div class="page"><div class="rayons" role="group" aria-label="Filtrer" style="margin-top:0"><button type="button" id="v1" data-f="vus" data-v="encours" aria-pressed="${S.vus === 'encours'}">En cours (${enc.length})</button><button type="button" id="v2" data-f="vus" data-v="finis" aria-pressed="${S.vus !== 'encours'}">Remboursés (${ter.length})</button></div>
  ${l.length ? `<ul class="grille" style="margin-top:8px">${l.map(ligneAchat).join('')}</ul>` : `<div class="rien">${dessin('linge')}<h2>${S.vus === 'encours' ? 'Aucun dossier en cours' : 'Aucun remboursement noté'}</h2><p>${S.vus === 'encours' ? 'Ajoutez une facture pour chercher une offre.' : "Quand l’argent arrive, notez-le dans le dossier."}</p>${S.vus === 'encours' ? '<button class="bouton" type="button" id="aj2" data-f="va" data-v="ajouter" style="max-width:320px;margin-inline:auto">Ajouter un achat</button>' : ''}</div>`}</div>`;
},
dossier() {
  const a = cour(); if (!a) { S.ecran = 'accueil'; return V.accueil(); }
  const o = a.o, f = a.f, d = limite(o, f.date), x = d && !a.envoye && rappel(d);
  const li = [['Produit', f.produit], ['Magasin', f.magasin], ["Date d’achat", court(f.date)], ['Total payé', f.prix && f.prix + ' €'], ...CH.map(([k, t]) => [t, infos[k]])].filter(x => x[1]);
  const pas = [['À envoyer', 1], ['Envoyée', a.envoye || aRecu(a)], ['Remboursée', aRecu(a)]], la = pas.filter(p => p[1]).length;
  const suivi = `<ol class="suivi">${pas.map(([t, ok], i) => { const k = aRecu(a) || i < la - 1 || (i === 1 && a.envoye) ? 'fait' : i === la - 1 ? 'la' : ''; return `<li class="${k}"><i>${ic('ok')}</i>${t}</li>`; }).join('')}</ol>`;
  const action = aRecu(a) ? `<p class="note">${a.recu ? `Vous avez noté ${eur(a.recu)} reçus.` : 'Vous avez noté ce dossier comme remboursé.'}</p><button class="lien" type="button" id="pasrecu" data-f="pasRecu">Corriger</button>`
    : a.envoye ? `<label class="champ"><span>Montant reçu (€)</span><input id="recu" inputmode="decimal" autocomplete="off" placeholder="Par exemple 50"></label>${erreur()}<div class="boutons"><button class="bouton" type="button" id="okrecu" data-f="recu">J’ai reçu l’argent</button><button class="bouton clair" type="button" id="env" data-f="envoye">Demande pas encore envoyée</button></div>`
    : `<div class="boutons"><a class="bouton" id="lien" href="${lienOffre(o)}" target="_blank" rel="noopener">Ouvrir la page de l’offre</a><button class="bouton clair" type="button" id="env" data-f="envoye">J’ai envoyé ma demande</button></div>`;
  return sous(esc(f.produit || o.marque)) + `<div class="page cote fiche"><section><div class="fiche-haut r-${esc(o.rayon)}">${motif(o, f.produit)}<p>${esc(o.marque)} rembourse${max(o) ? " jusqu’à" : ''}</p><p class="gros">${net(o)}</p><p>${a.envoye ? '' : d ? `<b>${reste(d)}</b>, demande jusqu’au ${fr(d)}` : "Date limite à vérifier sur la page de l’offre"}${a.ex ? ' <span class="essai">Exemple</span>' : ''}</p></div>
  ${suivi}${action}${x ? `<section class="bloc"><h2>Me le rappeler le ${fr(x)}</h2><div class="agenda">${!dansCadre || dl ? '<button class="bouton clair" type="button" id="ics" data-f="ics">Mon agenda</button>' : ''}<a class="bouton clair" id="gcal" href="${esc(google(o, d))}" target="_blank" rel="noopener">Google Agenda</a></div></section>` : ''}</section>
  <section><section class="bloc"><h2>À préparer</h2><div class="coches">${PIECES.map((p, i) => `<label><input type="checkbox" id="p${i}" data-p="${i}" ${a.p[i] ? 'checked' : ''}>${p}</label>`).join('')}</div><p class="petit doux">Pièces souvent demandées. La liste exacte est sur la page de l’offre.</p></section>
  <section class="bloc"><header><h2>Réponses à recopier</h2><button class="lien" type="button" id="tout" data-f="tout">Tout copier</button></header><ul class="copies">${li.map(([t, v], i) => `<li><span><small>${t}</small><b>${esc(v)}</b></span><button class="rond" type="button" id="k${i}" data-f="copie" data-v="${esc(v)}" aria-label="Copier ${t}">${ic('copie')}</button></li>`).join('')}</ul>${aInfos() ? '' : '<button class="bouton clair" type="button" id="versinfos" data-f="va" data-v="infos">Ajouter mes infos</button>'}${main(o.marque) ? '<p class="note">Le règlement de cette marque encadre les demandes automatisées. Recopiez et envoyez vous-même.</p>' : S.ext ? '<button class="bouton clair ordi" type="button" id="ext" data-f="ext">Copier pour l’extension</button>' : ''}</section>
  <button class="danger" type="button" id="sup" data-f="supprime" style="margin-top:20px">Supprimer ce dossier</button></section></div>`;
},
infos() {
  const f = brouillon || infos;
  return sous('Mes infos') + `<div class="page"><div class="etroit"><p class="doux">Henkin les remet dans chaque dossier. Elles restent sur cet appareil.</p>${CH.map(([k, t, a]) => `<label class="champ"><span>${t}</span><input id="i-${k}" data-i="${k}" autocomplete="${a}" ${k === 'mail' ? 'type="email"' : k === 'tel' ? 'type="tel"' : k === 'cp' ? 'inputmode="numeric"' : ''} value="${esc(f[k])}"></label>`).join('')}<p class="note">Votre RIB n’est pas demandé ici. Vous le donnez seulement à la marque.</p><div class="boutons"><button class="bouton" type="button" id="okinfos" data-f="okinfos">Enregistrer</button></div>${aInfos() ? '<button class="danger" type="button" id="supinfos" data-f="supinfos">Effacer mes infos</button>' : ''}</div></div>`;
},
profil() {
  const r = (id, f, i, t, d, on) => `<button type="button" role="switch" id="${id}" aria-checked="${on}" data-f="${f}">${ic(i)}<span><b>${t}</b><small>${d}</small></span><i class="inter"></i></button>`;
  const b = (id, f, v, i, t, d) => `<button type="button" id="${id}" data-f="${f}" data-v="${v}">${ic(i)}<span><b>${t}</b>${d ? `<small>${d}</small>` : ''}</span>${ic('droite')}</button>`;
  const inst = autonome || dansCadre ? '' : installe ? `<li>${b('inst', 'installe', '', 'tel', "Installer l’appli", 'Gratuit, sans passer par un magasin')}</li>` : iphone ? `<li><button type="button" id="inst2" data-f="rien">${ic('tel')}<span><b>Installer l’appli</b><small>Dans Safari, touchez Partager, puis « Sur l’écran d’accueil ».</small></span><span></span></button></li>` : '';
  return `<header class="tete"><h1>${infos.prenom ? esc((infos.prenom + ' ' + (infos.nom || '')).trim()) : 'Profil'}</h1></header><div class="page"><div class="etroit"><ul class="reglages"><li>${b('mesinfos', 'va', 'infos', 'profil', 'Mes infos', aInfos() ? 'Remises dans chaque dossier' : 'À remplir une seule fois')}</li>${inst}<li>${r('r-garde', 'garder', 'garde', 'Garder mes dossiers', 'Sur cet appareil seulement. Désactivé, ils disparaissent quand vous fermez Henkin.', S.garde)}</li><li class="ordi" style="display:none">${r('r-ext', 'avecExt', 'ordi', "J’utilise l’extension", "Version d’essai. Ajoute un bouton dans vos dossiers.", S.ext)}</li>${dansCadre ? '' : `<li><a href="../mentions.html">${ic('livre')}<span><b>Mentions et données personnelles</b></span>${ic('droite')}</a></li>`}<li>${b('efface', 'efface', '', 'poubelle', 'Effacer tous mes dossiers', '')}</li></ul><p class="petit doux" style="margin-top:18px">Pas de compte, donc pas de copie ailleurs : si vous changez de téléphone ou videz votre navigateur, vos dossiers ne suivent pas.</p></div></div>`;
}
};
const lienOffre = o => esc(/^https:\/\//.test(o.source) ? o.source : '#');

/* ---------- affichage ---------- */
const PARENT = { offre: 'offres', dossier: 'dossiers', infos: 'profil', coller: 'ajouter', lecture: 'ajouter', verif: 'ajouter', resultats: 'ajouter' };
function menu() {
  const on = PARENT[S.ecran] || S.ecran, nb = S.achats.filter(a => !a.envoye && !aRecu(a)).length;
  $('menu').innerHTML = '<div class="marque"><img src="icone.svg" alt="">Henkin</div>' + [['accueil', 'Accueil'], ['offres', 'Offres'], ['ajouter', 'Ajouter un achat'], ['dossiers', 'Dossiers'], ['profil', 'Profil']].map(([v, t]) => `<button type="button" id="n-${v}" class="${v === 'ajouter' ? 'plus' : ''}" data-f="va" data-v="${v}" ${on === v ? 'aria-current="page"' : ''}>${ic(v === 'ajouter' ? 'plus' : v)}<span>${t}</span>${v === 'dossiers' && nb ? `<span class="nb" aria-label="${nb} à envoyer">${nb}</span>` : ''}</button>`).join('') + '<p class="bas">Vos factures et vos infos restent sur cet appareil.</p>';
}
const haut = {};
function rendu() {
  const id = document.activeElement?.id;
  $('vue').innerHTML = V[S.ecran]();
  const k = S.ecran + S.ouvert + '/' + S.offre;
  if (k !== av) scrollTo(0, haut.revient === k ? haut.y : 0);
  menu();
  document.querySelector('meta[name=theme-color]').content = S.ecran === 'accueil' ? '#4a03b8' : '#ffffff';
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
  t = t.replace(/\r\n?/g, '\n'); S.brut = t; S.exact = exact; S.f = { ...vide(), ...Lecture.analyse(t, L, AUJ()) }; S.lu = S.f.produit;
  S.err = Lecture.norme(t).length < 12 ? "Presque rien n’a été lu. Reprenez la photo à plat et de près, ou remplissez à la main." : '';
  if (S.ecran === 'lecture') S.ecran = 'verif'; else vers('verif');
  if (!S.err && S.f.produit && S.f.date) F.cherche();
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

/* ---------- actions ---------- */
const F = {
  va(v) { tour++; S.err = ''; if (v !== 'infos') brouillon = null; if (v === 'ajouter' && S.ecran !== 'coller') { S.cible = -1; S.exemple = false; } vers(v); },
  retour() { if (pile.length && histoire) { try { history.back(); return false; } catch {} } recule(); },
  annule() { F.retour(); return false; }, rien() {}, defaire() { annuler?.(); annuler = null; $('toast').classList.remove('vu'); },
  rayon(v) { S.rayon = v; S.mot = ''; }, vus(v) { S.vus = v; },
  voir(i) { pile.push({ ...etat(), y: scrollY }); S.offre = +i; S.ecran = 'offre'; pousse(); },
  jai() { S.cible = S.offre; S.exemple = false; S.err = ''; vers('ajouter'); },
  main() { S.f = vide(); if (L[S.cible]) S.f.produit = L[S.cible].marque + ' '; S.brut = ''; image = ''; S.err = ''; vers('verif'); },
  lireTexte() { if (S.texte.trim()) { image = ''; recu(S.texte, true); S.texte = ''; } else S.err = 'Collez le texte du mail dans la case.'; },
  async exemple(v) {
    S.exemple = true; S.cible = -1; if (MAILS[v]) { tour++; image = ''; recu(MAILS[v](), true); return; }
    const n = v === 'pdf' ? 'exemple-facture.pdf' : 'exemple-ticket.jpg', g = ++tour;
    try { const b = await (await fetch(n)).blob(); if (g === tour) lire(new File([b], n, { type: v === 'pdf' ? 'application/pdf' : 'image/jpeg' })); } catch { S.err = "L’exemple n’a pas pu être chargé."; rendu(); }
  },
  cherche() {
    if (!S.f.produit.trim() && !S.brut) { S.err = 'Indiquez au moins la marque et le produit.'; return; }
    S.err = ''; const a = Lecture.offres(S.f.produit, L, AUJ()), b = S.brut && S.f.produit === S.lu ? Lecture.offres(S.brut, L, AUJ()) : [];
    let l = [...new Set([...a, ...b].map(x => x.i))]; if (l.includes(S.cible)) l = [S.cible, ...l.filter(i => i !== S.cible)];
    S.res = l.slice(0, 6); if (S.brut && S.ecran === 'verif' && pile.at(-1)?.e !== 'resultats') { vers('resultats'); } else if (pile.at(-1)?.e === 'resultats') { pile.pop(); S.ecran = 'resultats'; } else vers('resultats');
  },
  choisis(i) { const a = { id: ++S.n, o: { ...L[i] }, f: { ...S.f, produit: S.f.produit.trim() }, p: [!!S.brut, false, false], envoye: false }; if (S.exemple) a.ex = true; S.achats.unshift(a); S.cible = -1; pile.length = 0; pile.push({ e: 'accueil', o: 0, f: -1, y: 0 }); S.ouvert = a.id; S.ecran = 'dossier'; pousse(); garde(); dit('Dossier créé.'); },
  ouvre(v) { pile.push({ ...etat(), y: scrollY }); S.ouvert = +v; S.err = ''; S.ecran = 'dossier'; pousse(); },
  copie(v) { copie(v, 'Copié : ' + v); },
  tout() { copie([...document.querySelectorAll('.copies li')].map(l => l.querySelector('small').textContent + ' : ' + l.querySelector('b').textContent).join('\n'), 'Tout est copié.'); },
  ext() { const a = cour(); copie('HENKIN1:' + JSON.stringify({ marque: a.o.marque, produit: a.f.produit, magasin: a.f.magasin, date: a.f.date, prix: a.f.prix, ...infos }), "Copié. Ouvrez l’extension sur la page de la marque et collez."); },
  async ics() {
    const a = cour(), t = ics(a.o, limite(a.o, a.f.date)), n = 'rappel-henkin.ics';
    try { if (dl) await dl.save({ filename: n, data: t }); else { const u = URL.createObjectURL(new Blob([t], { type: 'text/calendar' })), l = document.createElement('a'); l.href = u; l.download = n; l.click(); setTimeout(() => URL.revokeObjectURL(u), 9e3); } dit('Ouvrez le fichier pour ajouter le rappel.'); } catch { dit("Le rappel n’a pas été enregistré."); }
  },
  okinfos() { const b = brouillon || infos, n = {}; for (const [k] of CH) if ((b[k] || '').trim()) n[k] = b[k].trim(); infos = n; brouillon = null; try { localStorage.setItem(INF, JSON.stringify(infos)); dit('Infos enregistrées.'); } catch { dit("Infos gardées jusqu’à la fermeture."); } return F.retour(); },
  supinfos() { const g = infos; infos = {}; brouillon = null; const ecrit = () => { try { aInfos() ? localStorage.setItem(INF, JSON.stringify(infos)) : localStorage.removeItem(INF); } catch {} }; ecrit(); dit('Infos effacées.', () => { infos = g; ecrit(); }); },
  async installe() { const i = installe; installe = null; await i.prompt(); },
  envoye() { const a = cour(); a.envoye = !a.envoye; S.err = ''; garde(); dit(a.envoye ? 'Demande notée comme envoyée.' : 'Demande remise à envoyer.'); },
  recu() { const v = $('recu').value.trim().replace(/\s|€/g, '').replace(',', '.'); if (v && !(+v > 0)) { S.err = 'Écrivez un montant en chiffres, par exemple 50.'; return; } const a = cour(); a.recu = v ? +v : 0; S.err = ''; garde(); dit('Remboursement noté.'); },
  pasRecu() { delete cour().recu; garde(); },
  supprime() { const l = S.achats; S.achats = l.filter(a => a.id !== S.ouvert); garde(); dit('Dossier supprimé.', () => { S.achats = l; garde(); }); return F.retour(); },
  efface() { const l = S.achats; if (!l.length) { dit('Aucun dossier à effacer.'); return; } S.achats = []; garde(); dit('Dossiers effacés.', () => { S.achats = l; garde(); }); },
  avecExt() { S.ext = !S.ext; try { S.ext ? localStorage.setItem('henkin-ext', '1') : localStorage.removeItem('henkin-ext'); } catch {} },
  garder() { S.garde = !S.garde; garde(); }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (!b) return; if (b.dataset.f !== 'defaire') $('toast').classList.remove('vu'); if (F[b.dataset.f](b.dataset.v) !== false) rendu(); });
document.addEventListener('input', e => {
  const c = e.target.dataset;
  if (c.c === 'mot') { S.mot = e.target.value.slice(0, 60); $('listeof').innerHTML = listeOffres(); document.querySelectorAll('.rayons button').forEach(b => b.setAttribute('aria-pressed', !S.mot && b.dataset.v === S.rayon)); }
  else if (c.c === 'texte') S.texte = e.target.value;
  else if (c.i) (brouillon ??= { ...infos })[c.i] = e.target.value;
  else if (c.c) S.f[c.c] = e.target.value;
  else if (c.p) { cour().p[c.p] = e.target.checked; garde(); }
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
  try { S.garde = !localStorage.getItem(PASGARDE); const g = JSON.parse(localStorage.getItem(CLE)); if (g && Array.isArray(g.achats)) { S.achats = g.achats; S.n = g.n; } S.ext = !!localStorage.getItem('henkin-ext'); } catch {}
  if (!V[S.ecran] || S.ecran === 'lecture') S.ecran = 'accueil';
  try { history.replaceState(etat(), ''); } catch {}
  rendu(); partage();
};
const h = window.claude?.hot; h?.snapshot?.(() => S); h?.ready ? h.ready(go) : go(h?.data);
}
