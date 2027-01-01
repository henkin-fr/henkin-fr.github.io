/* Refait les pages lues par Google depuis offres.js. À lancer après chaque changement de la liste :
     node outils/generer.js
   Recopie aussi offres.js dans appli/. Ne pas modifier à la main les pages de offres/, marques/ et guides/. */
const fs=require('fs'),path=require('path'),R=path.join(__dirname,'..');
const SITE='https://henkin-fr.github.io/';
const lis=f=>fs.readFileSync(path.join(R,f),'utf8'),ecris=(f,t)=>{const p=path.join(R,f);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,t)};
const w={};new Function('window',lis('offres.js')+';')(w);
new Function('window',lis('dessins.js'))(w);
const MAJ=w.OFFRES_MAJ,jour=/^20\d\d-[01]\d-[0-3]\d$/;
if(!jour.test(MAJ)||!Array.isArray(w.OFFRES)||!w.OFFRES.length)throw Error('offres.js illisible');
const bonne=o=>o&&['marque','montant','produit','au','source','rayon'].every(k=>typeof o[k]==='string'&&o[k])&&/^~?\d{1,4}([.,]\d{1,2})? ?[€%]$/.test(o.montant)&&jour.test(o.au)&&[o.du,o.dossier].every(d=>!d||jour.test(d))&&o.source.startsWith('https://');
const rejet=w.OFFRES.filter(o=>!bonne(o));if(rejet.length)console.warn('Lignes ignorées :',rejet.map(o=>o&&o.marque));
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const fr=(s,an=true)=>new Date(s+'T12:00Z').toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:an?'numeric':undefined,timeZone:'UTC'}).replace(/^1 /,'1er ');
const MOIS=new Date(MAJ+'T12:00Z').toLocaleDateString('fr-FR',{month:'long',year:'numeric',timeZone:'UTC'});
const fin=o=>o.dossier&&o.dossier>o.au?o.dossier:o.au;
const val=o=>parseFloat(o.montant.replace('~','').replace(',','.'))*(o.montant.includes('%')?.1:1);
const O=w.OFFRES.filter(bonne).filter(o=>fin(o)>=MAJ).sort((a,b)=>val(b)-val(a)||a.marque.localeCompare(b.marque)||a.au.localeCompare(b.au));
const RAY={
 linge:['electromenager','Électroménager','électroménager','Lave-linge, sèche-linge, réfrigérateur, four, aspirateur : les marques paient souvent selon la référence exacte, pas selon le type d’appareil. Vérifiez la vôtre dans le règlement avant de payer.'],
 cuisine:['cuisine','Cuisine','petit électroménager de cuisine','Machine à café, robot, airfryer, blender : le montant dépend souvent du prix payé ou du modèle. Regardez les seuils, quelques euros d’écart peuvent changer le remboursement.'],
 tele:['tele-son','Télé et son','TV, son et vidéoprojecteurs','Téléviseur, barre de son, écouteurs, vidéoprojecteur : pour une télé, vérifiez la référence et aussi la taille d’écran.'],
 tel:['telephone-informatique','Téléphone et ordi','téléphone et informatique','Smartphone, montre, ordinateur, imprimante : certaines marques demandent d’attendre quelques jours après l’achat avant d’envoyer le dossier. La date limite, elle, ne bouge pas.'],
 brico:['bricolage-jardin','Bricolage','bricolage et jardin','Perceuse, outillage, jardin, entretien de la maison : beaucoup d’offres demandent un montant minimum ou plusieurs outils sur la même facture.'],
 courses:['courses','Courses','courses alimentaires','Ici, il s’agit surtout de « satisfait ou remboursé » : vous goûtez, puis vous demandez le remboursement si le produit ne vous plaît pas. Gardez le ticket de caisse et l’emballage.'],
 beaute:['beaute-sante','Beauté et santé','beauté, hygiène et santé','Rasoir, brosse à dents électrique, épilateur, soins : pour un essai « satisfait ou remboursé », il faut parfois renvoyer l’appareil. Gardez la boîte.'],
 bebe:['bebe','Bébé','pour bébé','Couches, lingettes, biberons : ces offres se limitent en général à un seul produit, avec un prix maximum.'],
 animaux:['animaux','Animaux','pour animaux','Croquettes, litière, friandises pour chien et chat : ce sont surtout des offres « satisfait ou remboursé ».'],
 box:['box-internet','Box internet','box internet et mobile','Frais de résiliation, mise en service, cadeau de bienvenue : l’opérateur rembourse après l’abonnement, sur demande. Gardez votre dernière facture de l’ancien opérateur.']};
/* marques qui ont plusieurs offres dans l'année : leur page reste, même vide, pour garder son adresse */
const MARQ={Samsung:'samsung',Hisense:'hisense',"De'Longhi":'delonghi',Braun:'braun'};
const COCHE='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';

const mt=o=>`<strong>${o.montant[0]==='~'?'<small>jusqu’à</small>':''}${esc(o.montant.replace('~','').replace(' ','\u00a0'))}</strong>`;
const quand=o=>o.au<MAJ?`Achat terminé le ${fr(o.au)}`:o.du>MAJ?`Achats du ${fr(o.du)} au ${fr(o.au)}`:`Achats jusqu’au ${fr(o.au)}`;
const dessin=k=>`<svg viewBox="0 0 120 120" aria-hidden="true">${w.DESSIN[k]}</svg>`;
const ligne=(o,im)=>`<li data-fin="${fin(o)}"><a href="${esc(o.source)}" target="_blank" rel="noopener">${im===true?dessin(w.motifDe(o)||o.rayon):''}<span><b>${esc(o.marque)}</b><span>${esc(o.produit)}</span><span>${quand(o)}${o.dossier?`. Demande jusqu’au ${fr(o.dossier)} au plus tard`:''}</span></span>${mt(o)}</a></li>`;
const liste=l=>`<ul class="liste">${l.map(o=>ligne(o,true)).join('\n')}</ul>`;

const ld=x=>`<script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org',...x}).replace(/</g,'\\u003c')}</script>`;
const LIENS=[["#offres","Offres"],["#comment","Comment ça marche"],["guides/demande-de-remboursement-odr/","Guide"],["#questions","Questions"]];
const logo=r=>`<a class="logo" href="${r||'./'}"><img src="${r}icone.svg" alt="" width="36" height="36">Henkin</a>`;
const TETE=r=>{const l=LIENS.map(([u,t])=>`<a href="${r+u}">${t}</a>`).join('');return `<header class="haut"><div class="in">${logo(r)}<nav aria-label="Principal">${l}</nav><details class="tiroir"><summary aria-label="Menu"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></summary><div>${l}</div></details><a class="bouton" href="${r}appli/">Ouvrir l’appli</a></div></header>`};
const PIED=r=>{const c=(t,l)=>`<nav aria-label="${t}"><h2>${t}</h2><ul>${l.map(([u,x])=>`<li><a href="${r}${u}">${esc(x)}</a></li>`).join('')}</ul></nav>`,ra=Object.values(RAY).map(x=>['offres/'+x[0]+'/',x[1]]);
 return `<footer class="pied"><div class="in"><div class="cols"><div>${logo(r)}</div>${c('Rayons',ra.slice(0,5))}${c('Autres rayons',ra.slice(5))}${c('Marques',Object.entries(MARQ).map(([n,u])=>['marques/'+u+'/',n]))}${c('Aide',[['guides/demande-de-remboursement-odr/','Faire sa demande'],['guides/odr-refusee/','Demande refusée'],['appli/','L’appli'],['mentions.html','Mentions légales et données personnelles']])}</div><div class="avis"><p>Henkin n’est lié à aucune des marques citées et ne garantit pas le remboursement : c’est la marque qui décide, selon son règlement.</p></div></div></footer>`};
function page({url,titre,desc,h1,intro,corps,fil,index=true,type='website',plus=[],dess=''}){const r='../../';
 ecris(url+'index.html',`<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(titre)}</title>
<meta name="description" content="${esc(desc)}">
${index?`<link rel="canonical" href="${SITE}${url}">`:'<meta name="robots" content="noindex,follow">'}
<meta name="theme-color" content="#4a03b8">
<meta property="og:type" content="${type}"><meta property="og:site_name" content="Henkin"><meta property="og:locale" content="fr_FR">
<meta property="og:title" content="${esc(titre)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${SITE}${url}">
<meta property="og:image" content="${SITE}partage.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="Henkin, les offres de remboursement des marques"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${r}icone.svg" type="image/svg+xml"><link rel="icon" href="${r}appli/icone-192.png" type="image/png" sizes="192x192"><link rel="apple-touch-icon" href="${r}appli/icone-180.png">
<link rel="preload" as="font" type="font/woff2" href="${r}titre.woff2" crossorigin><link rel="preload" as="font" type="font/woff2" href="${r}texte.woff2" crossorigin>
<link rel="stylesheet" href="${r}pages.css">
${[{'@type':'BreadcrumbList',itemListElement:[['Henkin',''],[fil,url]].map(([name,u],i)=>({'@type':'ListItem',position:i+1,name,item:SITE+u}))},...plus].map(ld).join('\n')}
</head>
<body>
${TETE(r)}
<main class="in"><p class="fil"><a href="${r}">Accueil</a> <span aria-hidden="true">/</span> ${esc(fil)}</p>
<div class="tete${dess?'':' seul'}"><div><h1>${h1}</h1><p class="dit">${intro}</p></div>${dess?dessin(dess):''}</div>
${corps}</main>
${PIED(r)}
</body>
</html>
`);return index}

const urls=[];const ajoute=(u,d,ok=true)=>{if(ok)urls.push([u,d])};
ajoute('',MAJ);
const CACHE='<script src="../../pages.js"></script>';
function offres({url,nom,l,titre,desc,h1,intro,quoi,dess}){
 const ach=l.filter(o=>o.au>=MAJ),tard=l.filter(o=>o.au<MAJ);
 const corps=`<div class="deuxcol"><div>${ach.length?`<h2>Offres en cours</h2>${liste(ach)}`:`<p>Aucune offre ${quoi} repérée en ce moment.</p>`}
${tard.length?`<h2>Déjà acheté ? Vous pouvez encore demander</h2><p>L’achat devait être fait avant ces dates, mais le dossier est encore accepté.</p>${liste(tard)}`:''}
<p class="maj">Liste relevée le ${fr(MAJ)}. Certains modèles seulement : le règlement de la marque fait foi. Offres classées par montant, sans aucune marque payante. <a href="../../mentions.html#classement">Comment la liste est faite</a></p></div>
<aside><section class="boite"><h2>Vous avez déjà la facture ?</h2><p>Prenez-la en photo dans l’appli : elle cherche l’offre, calcule la date limite et prépare votre dossier. C’est gratuit, sans compte, et la facture reste sur votre appareil.</p><p><a class="bouton" href="../../appli/">Ouvrir l’appli</a></p></section></aside></div>${CACHE}`;
 ajoute(url,MAJ,page({url,titre,desc,h1,intro,corps,fil:nom,dess,index:l.length>1}))}
const haut=l=>{const e=l.filter(o=>o.montant.includes('€')&&o.au>=MAJ);return e.length?Math.max(...e.map(o=>parseFloat(o.montant.replace('~','').replace(',','.')))):0};
const marques=l=>[...new Set(l.map(o=>o.marque))];
const et=l=>l.length>1?l.slice(0,-1).join(', ')+' et '+l[l.length-1]:l[0]||'';
for(const[k,[u,nom,long,intro]]of Object.entries(RAY)){const l=O.filter(o=>o.rayon===k),m=marques(l).slice(0,4),h=haut(l);
 offres({url:`offres/${u}/`,nom,l,dess:k,quoi:long,titre:`Offres de remboursement ${long} (${MOIS})`,h1:`Offres de remboursement ${esc(long)}`,intro:esc(intro),
  desc:l.length?`${l.length} offre${l.length>1?'s':''} de remboursement ${long} : ${et(m)}.${h>=30?` Jusqu’à ${h} € remboursés.`:''} Dates d’achat, date limite et lien vers l’offre.`:`Les offres de remboursement ${long}, avec leurs dates limites.`})}
for(const[n,u]of Object.entries(MARQ)){const l=O.filter(o=>o.marque===n),h=haut(l),pr=[...new Set(l.map(o=>o.produit.split(/[.,:]/)[0].trim()))];
 offres({url:`marques/${u}/`,nom:n,l,dess:{samsung:'tele',hisense:'projo',delonghi:'cuisine',braun:'fer'}[u],quoi:n,titre:`ODR ${n} : offres de remboursement (${MOIS})`,h1:`Offres de remboursement ${esc(n)}`,
  intro:l.length?`${l.length} offre${l.length>1?'s':''} repérée${l.length>1?'s':''} chez ${esc(n)} : ${esc(et(pr.map(x=>/^.[A-Z\d]/.test(x)?x:x[0].toLowerCase()+x.slice(1))))}. Le montant dépend du modèle exact et de la date d’achat.`:`Les offres de remboursement de ${esc(n)} s’affichent ici dès qu’elles sont repérées.`,
  desc:`ODR ${n} : ${l.length?`${l.length} offre${l.length>1?'s':''} en cours ou encore à demander.`:'les offres du moment.'}${h>=30?` Jusqu’à ${h} € remboursés.`:''} Produits concernés, dates et lien vers l’offre.`})}

/* ---------- guides : chaque fait vient d'une source citée en bas de page ou de notre liste ---------- */
const QC='https://www.quechoisir.org/conseils-offres-de-remboursement-odr-bien-remplir-les-conditions-ou-contester-un-refus-n62398/',DY='https://www.darty.com/darty-et-vous/de-vous-nous/nos-promos/comment-demander-un-remboursement-avec-une-odr',BY='https://www.economie.gouv.fr/particuliers/mes-droits-conso/mediateur-de-la-consommation-comment-le-saisir-et-dans-quels-delais';
const src=l=>`<h2>Sources</h2><ul class="puces">${l.map(([u,t])=>`<li><a href="${u}" target="_blank" rel="noopener">${t}</a></li>`).join('')}</ul>`;
const court=O.filter(o=>/sous 15 jours/.test(o.produit)),DATEG='2027-01-01';
const guide=(url,titre,desc,h1,intro,fil,corps)=>{page({url,titre,desc,h1,intro,fil,corps:`<div class="deuxcol"><article class="texte">${corps}</article><aside><section class="boite"><h2>Une facture à vérifier ?</h2><p>L’appli cherche l’offre et prépare le dossier. Gratuit et sans compte.</p><p><a class="bouton" href="../../appli/">Ouvrir l’appli</a></p></section></aside></div>`,type:'article',plus:[{'@type':'Article',headline:titre,description:desc,inLanguage:'fr',datePublished:DATEG,dateModified:DATEG,mainEntityOfPage:SITE+url,image:SITE+'partage.png',author:{'@type':'Organization',name:'Henkin',url:SITE},publisher:{'@type':'Organization',name:'Henkin',url:SITE}}]});ajoute(url,DATEG)};
guide('guides/demande-de-remboursement-odr/','Offre de remboursement (ODR) : comment faire sa demande','Vérifier la référence, respecter les dates, envoyer les bonnes pièces : les étapes d’une demande de remboursement à une marque, et comment éviter un refus.','Offre de remboursement : comment faire sa demande','Une offre de remboursement, ou ODR, rend une partie du prix après l’achat. Vous payez le prix complet, vous envoyez un dossier, puis la marque vous rembourse.','Guide de la demande',`
<h2>1. Avant d’acheter, vérifiez la référence</h2><p>L’offre vise des modèles précis. Comparez la référence exacte du produit avec la liste du règlement. Pour une télé, vérifiez aussi la taille d’écran. Un modèle presque identique peut être exclu.</p>
<h2>2. Repérez les deux dates</h2><p>Il y a la période d’achat et la date limite pour envoyer le dossier. Elles sont souvent différentes, et un dossier en retard est refusé.</p><p>Attention aux délais courts${court.length>1?` : dans notre liste du ${fr(MAJ)}, ${court.length} offres demandent le dossier sous 15 jours, par exemple ${et(marques(court).slice(0,3).map(esc))}`:''}.</p>
<h2>3. Gardez tout, surtout la boîte</h2><p>Les pièces changent d’une offre à l’autre. On vous demande le plus souvent :</p><ul class="puces"><li>la facture ou le ticket de caisse, avec la date et le prix ;</li><li>le code-barres, parfois découpé sur l’emballage ;</li><li>la référence ou le numéro de série du produit ;</li><li>un RIB, pour recevoir l’argent.</li></ul><p>Ne jetez pas l’emballage avant d’avoir été payé, et photographiez-le avant de le découper.</p>
<h2>4. Suivez la consigne à la lettre</h2><p>Si le règlement demande d’entourer le prix, entourez-le, ne le surlignez pas. Ce genre de détail sert parfois de motif de refus.</p>
<h2>5. Envoyez et gardez une preuve</h2><p>En ligne, gardez le mail de confirmation et le numéro de dossier. Par courrier, gardez une copie complète et une preuve d’envoi.</p>
<h2>6. Attendez, puis relancez</h2><p>Le délai est écrit dans le règlement. Comptez souvent plus de 8 semaines, parfois plus de 10. Le délai peut partir de la fin de l’offre, et non du jour de votre envoi.</p><p>Rien reçu, ou un refus ? Voyez <a href="../odr-refusee/">que faire si la demande est refusée</a>.</p>
<h2>Les pièges à connaître</h2><ul class="puces"><li>Une seule demande par foyer est souvent acceptée.</li><li>Certaines offres s’arrêtent après un nombre de dossiers fixé.</li><li>« Jusqu’à 300 € » est le maximum, pour le modèle le plus cher. Le vôtre peut donner droit à beaucoup moins.</li><li>« Satisfait ou 100 % remboursé » n’est pas une remise : il faut parfois donner une raison ou renvoyer le produit.</li></ul>
${src([[QC,'UFC-Que Choisir : bien remplir les conditions ou contester un refus'],[DY,'Darty : comment demander un remboursement avec une ODR']])}`);
guide('guides/odr-refusee/','ODR refusée ou jamais payée : que faire ?','Votre offre de remboursement est refusée ou ne vous est jamais payée ? Réclamation écrite, médiateur gratuit, délais : les étapes dans l’ordre.','ODR refusée ou jamais payée : que faire ?','Un refus n’est pas toujours définitif. Commencez par une réclamation écrite. Si elle échoue, le médiateur de la consommation est gratuit.','Demande refusée',`
<h2>1. Trouvez la vraie raison</h2><p>Les motifs les plus courants : une pièce manquante, une consigne mal suivie, un dossier en retard, un produit ou un magasin jugé hors de l’offre. Relisez le règlement en vigueur le jour de votre achat et comparez.</p>
<h2>2. Réclamez par écrit, pas par téléphone</h2><p>Écrivez au gestionnaire de l’offre et à la marque. Leurs coordonnées sont sur le bulletin, dans votre espace en ligne ou dans le mail de confirmation. Joignez des copies, jamais vos seuls originaux. Gardez une trace datée : elle sera demandée pour la suite.</p>
<div class="boite"><h3>Modèle à recopier</h3><p>Bonjour,<br>J’ai envoyé le [date] une demande pour votre offre de remboursement [nom de l’offre], dossier n° [numéro].<br>Elle a été refusée pour le motif suivant : [motif]. / Je n’ai reçu aucun paiement à ce jour.<br>Mon achat du [date], référence [référence], respecte pourtant les conditions du règlement. Vous trouverez en copie la facture, le code-barres et la preuve d’envoi.<br>Je vous demande de réexaminer mon dossier et de me verser [montant] €, ou de m’indiquer le point précis du règlement qui justifie votre refus.<br>Cordialement,<br>[Nom, adresse]</p></div>
<h2>3. Saisissez le médiateur de la consommation</h2><p>Vous pouvez le faire si la réponse ne vous convient pas, ou sans réponse deux mois après votre réclamation écrite.</p><ul class="puces"><li>C’est gratuit, hors frais de courrier par exemple.</li><li>Vous avez un an à partir de la date de votre réclamation écrite.</li><li>C’est l’entreprise qui désigne son médiateur. Cherchez-le sur son site ou dans ses conditions de vente.</li><li>Il a 90 jours pour traiter le dossier, plus si le litige est complexe.</li><li>L’entreprise peut refuser la médiation, et chacun reste libre d’accepter ou non la solution proposée.</li></ul>
<h2>4. Si rien ne bouge</h2><p>Vous pouvez signaler le problème à la direction départementale de la protection des populations (DDPP) et demander l’aide d’une association de consommateurs. Selon la somme en jeu, une action en justice est possible : renseignez-vous avant, car cette page donne une information générale, pas un conseil juridique.</p>
<h2>Éviter le refus la prochaine fois</h2><p>Référence exacte, deux dates et emballage gardé : voyez <a href="../demande-de-remboursement-odr/">comment faire sa demande</a>.</p>
${src([[BY,'Ministère de l’Économie : saisir le médiateur de la consommation'],[QC,'UFC-Que Choisir : contester un refus']])}`);

/* ---------- accueil : liste, liens et questions écrits en dur, le script de la page les reprend ensuite ---------- */
const FAQ=[['Pourquoi une marque rendrait de l’argent ?','Pour vendre plus. Elle affiche « 80 € remboursés » et une partie des acheteurs ne fait jamais la demande.'],['C’est quoi une ODR ?','Une offre de remboursement : vous payez le prix complet, puis la marque vous rend une partie sur dossier. <a href="guides/demande-de-remboursement-odr/">Voir comment faire sa demande</a>.'],['Ça coûte combien ?','Rien. Il n’y a ni abonnement, ni carte bancaire, ni compte.'],['Où va ma facture ?','Nulle part. Elle est lue par votre navigateur, sur votre appareil. C’est vous qui l’envoyez ensuite à la marque.'],['Je suis sûr d’être remboursé ?','Non. La marque décide, selon son règlement. Seules certaines références sont concernées, alors lisez-le avant d’acheter. <a href="guides/odr-refusee/">Que faire après un refus</a>.'],['L’appli est sur l’App Store ou Google Play ?','Non. Elle s’ouvre dans le navigateur. Sur Android, Chrome propose de l’installer. Sur iPhone, ouvrez-la dans Safari, touchez Partager, puis « Sur l’écran d’accueil ».']];
let h=lis('index.html');const met=(nom,t)=>{const re=new RegExp(`(<!--${nom}-->)[\\s\\S]*?(<!--/${nom}-->)`);if(!re.test(h))throw Error('repère absent : '+nom);h=h.replace(re,(_,a,b)=>a+t+b)};
met('liste',O.map(o=>ligne(o)).join('\n'));
met('haut',TETE(''));met('pied',PIED(''));
met('faq',FAQ.map((q,i)=>`<details class="q"${i?'':' open'}><summary>${q[0]}${COCHE}</summary><p>${q[1]}</p></details>`).join('\n'));
ecris('index.html',h);
h=lis('mentions.html');met('haut',TETE('').replace(/href="#/g,'href="./#'));met('pied',PIED(''));ecris('mentions.html',h);
h=lis('404.html');met('haut',TETE('/'));met('pied',PIED('/'));ecris('404.html',h);
ajoute('appli/',DATEG);
ecris('sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(([u,d])=>`<url><loc>${SITE}${u}</loc><lastmod>${d}</lastmod></url>`).join('\n')}\n</urlset>\n`);
ecris('robots.txt',`User-agent: *\nAllow: /\n\nSitemap: ${SITE}sitemap.xml\n`);
fs.copyFileSync(path.join(R,'offres.js'),path.join(R,'appli/offres.js'));
console.log(`${O.length} offres, ${urls.length} adresses dans le plan du site`);
