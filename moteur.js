/* ---------- Recherche tolerante : mots-cles, fautes, propositions ---------- */
window.moteurHenkin=(()=>{
const nu=t=>String(t||'').toLowerCase().replace(/œ/g,'oe').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const jetons=t=>nu(t).slice(0,160).split(/[^a-z0-9]+/).filter(Boolean).slice(0,14);
const sg=x=>x.length>3?x.replace(/[sx]$/,''):x,cle=l=>l.map(sg).join('');
const GROS='|gros electromenager|^electromenager',PETIT='|petit electromenager';
/* nom | rayon | ce que les gens tapent | ce qu'on cherche dans le produit */
const THEMES=[
['Lave-linge','linge','lave linge,machine a laver,machine,linge,laveuse,machine laver,machine linge','lave-linge'+GROS],
['Sèche-linge','linge','seche linge,sechoir,seche','seche-linge'+GROS],
['Lave-vaisselle','linge','lave vaisselle,vaisselle,machine vaisselle,machine a vaisselle','lave-vaisselle'+GROS],
['Réfrigérateur','linge','refrigerateur,frigo,frigidaire,frigo americain,combine','frigo|refriger'+GROS],
['Congélateur','linge','congelateur,congelo,congel,freezer','congel'+GROS],
['Four','linge','four,cuisiniere,gaziniere,cuisson','\\bfour\\b|cuisson'+GROS],
['Plaque de cuisson','linge','plaque,plaque induction,plaque a induction,induction,vitroceramique,table de cuisson,plaque de cuisson','plaque|cuisson'+GROS],
['Micro-ondes','linge','micro onde,micro','micro-?onde'],
['Hotte','linge','hotte,hotte aspirante','hotte'+GROS],
['Électroménager','linge','electromenager,gros electromenager,petit electromenager,electro,menager','electromenager|lave-linge|frigo'],
['Aspirateur','linge','aspirateur,aspi,aspirateur balai,balai,aspirateur robot,robot aspirateur','aspirat'],
['Nettoyeur','linge','nettoyeur,haute pression,nettoyeur haute pression,nettoyeur vapeur,shampouineuse,nettoyage','nettoyeur'],
['Fer à repasser','cuisine','fer,fer a repasser,centrale vapeur,repassage,defroisseur','\\bfers?\\b|centrale|defroiss'+PETIT],
['Machine à café','cuisine','cafe,cafetiere,machine a cafe,machine cafe,machine,expresso,espresso,dosette,capsule,percolateur','cafe|expresso'],
['Robot de cuisine','cuisine','robot,robot cuisine,robot de cuisine,robot patissier,patissier,multifonction,cuiseur,cuisine','robot'+PETIT],
['Mixeur','cuisine','mixeur,mixer,mixeur plongeant,blender,batteur,extracteur,extracteur de jus,smoothie','mixeur|blender'+PETIT],
['Friteuse','cuisine','friteuse,air fryer,friteuse sans huile','friteuse|air fryer'+PETIT],
['Bouilloire','cuisine','bouilloire,grille pain,toaster,theiere','bouilloire|grille'+PETIT],
['Machine à soda','cuisine','machine a soda,machine soda,eau gazeuse,gazeuse','machines? a soda'],
['Télé','tele','tele,tv,television,televiseur,smart tv,ecran plat,ecran,oled,qled,teloche','televis'],
['Vidéoprojecteur','tele','videoprojecteur,projecteur,retroprojecteur,video projecteur,home cinema','projecteur'],
['Barre de son','tele','barre de son,barre son,enceinte,son,hifi,chaine hifi,ampli,home cinema,musique','^barres? de son|enceinte'],
['Écouteurs','tele','ecouteur,casque,casque audio,oreillette,ecouteur sans fil,casque sans fil,ecouteur bluetooth','ecouteur|casque'],
['Téléphone','tel','telephone,tel,telephone portable,portable,smartphone,mobile,telephone mobile,gsm,android,phone,fone,telephone tactile','telephones?\\b(?! fixe)'],
['Téléphone fixe','tel','telephone fixe,fixe,telephone maison,telephone sans fil','telephones? fixe'],
['Ordinateur','tel','ordinateur,ordi,pc,laptop,pc portable,ordinateur portable,ordi portable,portable,notebook,pc gamer,informatique','ordinateur'],
['Tablette','tel','tablette,tablette tactile','tablette'],
['Imprimante','tel','imprimante,encre,cartouche,cartouche encre,scanner,impression','imprimante'],
['Appareil photo','tel','appareil photo,photo,camera,objectif,reflex,camescope,appareil','photo'],
['Montre connectée','tel','montre,montre connectee,smartwatch,bracelet connecte','montre'],
['Accessoires','tel','accessoire,chargeur,coque,cable,batterie externe,powerbank','accessoire'],
['Clavier, souris, écran PC','tel','clavier,souris,ecran pc,moniteur,disque dur,cle usb,carte sd,webcam','clavier|souris|moniteur|disque|carte'],
['Outils de bricolage','brico','outil,outillage,bricolage,brico,perceuse,visseuse,perceuse visseuse,marteau,tournevis,meuleuse,ponceuse,scie,scie sauteuse,scie circulaire,perforateur,boite a outils,caisse a outils,compresseur,rabot,cle','\\boutil'],
['Outils de jardin','brico','tondeuse a gazon,tondeuse gazon,tondeuse,gazon,pelouse,taille haie,debroussailleuse,tronconneuse,souffleur,outil jardin,outil de jardin','(outil|bricolage).*jardin'],
['Jardin','brico','jardin,jardinage,terreau,compost,engrais,plante,fleur,potager,desherbant,mauvaise herbe','jardin|compost|desherb|terreau|engrais'],
['Anti-nuisibles','brico','piege,rat,piege a rat,moustique,insecte,cafard,fourmi,anti moustique,nuisible','piege|insect'],
['Humidité','brico','humidite,absorbeur,absorbeur humidite,deshumidificateur,moisissure','humid'],
['Chauffage','brico','chauffage,radiateur,poele a bois,convecteur,climatisation,climatiseur,clim,ventilateur','radiateur|climat|chauff|ventil'],
['Peinture','brico','peinture,colle,mastic,enduit,papier peint','peinture|colle|mastic'],
['Pneus','brico','pneu,roue,voiture,auto,moto,garage,huile moteur,batterie voiture','pneu'],
['Courses','courses','course,alimentation,nourriture,supermarche,epicerie,aliment','lait|beurre|pack|tranches|chocolat|yaourt'],
['Lait et fromage','courses','lait,yaourt,fromage,beurre,creme fraiche,laitage,oeuf','\\blait\\b|beurre|yaourt|fromage'],
['Boissons','courses','boisson,soda,jus,biere,vin,eau,cola,limonade,sirop','coca|boisson|\\bjus\\b|biere'],
['Viande et végé','courses','viande,jambon,vege,vegetarien,vegan,charcuterie,poulet,steak','vege|jambon|viande'],
['Chocolat et biscuits','courses','chocolat,biscuit,gateau,bonbon,cereale,petit dejeuner,confiture','chocolat|biscuit|cereale'],
['Lessive','courses','lessive,adoucissant,produit menager,liquide vaisselle,eponge,detachant','lessive|adoucissant'],
['Stylos et école','courses','stylo,fourniture,fourniture scolaire,ecole,cahier,feutre,crayon,rentree,papeterie','stylo|cahier|feutre'],
['Rasoir et tondeuse','beaute','rasoir,lame,rasage,barbe,tondeuse,tondeuse barbe,tondeuse a barbe,tondeuse cheveux','rasoir|tondeuse'],
['Épilateur','beaute','epilateur,epilation,cire,lumiere pulsee','epilat'],
['Brosse à dents','beaute','brosse a dent,brosse dent,dent,dentifrice,brosse a dent electrique,brosse electrique,brosse','dents'],
['Cheveux','beaute','cheveux,cheveu,shampoing,shampooing,coloration,teinture,seche cheveux,lisseur,coiffure,fer a lisser','coloration|cheveux|shamp'],
['Soins et beauté','beaute','soin,creme,gel douche,savon,deodorant,beaute,hygiene,cosmetique,parfum,maquillage,visage','\\bsoins?\\b|creme|parfum'],
['Pharmacie','beaute','parapharmacie,pharmacie,vitamine,complement alimentaire,medicament,sante','pharmacie|vitamine'],
['Massage','beaute','massage,masseur,pistolet de massage','massage'],
['Couches','bebe','couche,couche bebe,lange,lingette,change bebe','couches|lingette'],
['Biberon','bebe','biberon,tetine,allaitement,tire lait,lait bebe,lait infantile','biberon|tetine'],
['Bébé','bebe','bebe,naissance,enfant,nourrisson,poussette,siege auto,puericulture','couches|biberon|poussette|siege auto'],
['Chien','animaux','chien,chiot,croquette chien,croquette pour chien,nourriture chien,patee','\\bchiens?\\b'],
['Chat','animaux','chat,chaton,litiere,croquette chat,croquette pour chat,nourriture chat','\\bchats?\\b|litiere'],
['Animaux','animaux','animal,animaux,croquette,lapin,oiseau','\\bchiens?\\b|\\bchats?\\b|croquette'],
['Box internet','box','box,internet,box internet,wifi,fibre,adsl,operateur,connexion','bbox|operateur|internet|fibre'],
['Forfait mobile','box','forfait,forfait mobile,forfait telephone,carte sim,sim,abonnement','forfait|carte sim'],
['Console de jeu','box','console,console de jeu,jeu video,manette,gaming,gamer','console|manette'],
['Vélo et trottinette','','velo,velo electrique,trottinette,trottinette electrique','velo|trottinette'],
['Jouets','','jouet,jeu,poupee,jeu de societe,peluche,puzzle','jouet|poupee|peluche'],
['Vêtements','','vetement,chaussure,basket,pantalon,tee shirt,veste,robe,manteau,pull,slip,boxer','vetement|chaussure|slips|boxers'],
['Meubles','','meuble,canape,matelas,lit,table,chaise,armoire,bureau,deco,decoration','meuble|matelas|canape'],
['Sport','','sport,musculation,tapis de course,fitness,ballon','sport|fitness']
].map(([nom,rayon,s,c])=>({nom,rayon,saisies:s.split(','),re:new RegExp(c)}));
/* marques et modeles connus, meme sans offre en ce moment : on oriente quand meme */
const CONNUS={'Téléphone':'iPhone,Oppo,Honor,Huawei,Motorola,Nokia,OnePlus,Nothing Phone,Fairphone','Tablette':'iPad','Ordinateur':'Apple,MacBook,HP,Lenovo,Asus,Acer,Dell,MSI','Écouteurs':'AirPods,JBL,Bose,Marshall,Sennheiser','Montre connectée':'Apple Watch,Garmin,Fitbit','Appareil photo':'Canon,Nikon,GoPro,Fujifilm','Clavier, souris, écran PC':'Logitech','Télé':'LG','Lave-linge':'Miele,Siemens,Electrolux,Candy,Indesit,Brandt','Réfrigérateur':'Liebherr','Aspirateur':'Dyson,Rowenta,Shark,Roomba,Hoover','Robot de cuisine':'Moulinex,Seb,Tefal,Thermomix,Cookeo,Companion,Smeg,KitchenAid','Machine à café':'Nespresso,Senseo,Tassimo,Krups,Dolce Gusto','Friteuse':'Ninja','Outils de bricolage':'Makita,DeWalt,Milwaukee','Outils de jardin':'Gardena,Stihl,Husqvarna','Pneus':'Michelin,Bridgestone,Goodyear','Boissons':'Pepsi,Orangina,Oasis','Lait et fromage':'Danone,Yoplait,Lactel','Chocolat et biscuits':'Nestlé,Milka,Lindt,Nutella,Kinder','Lessive':'Ariel,Skip','Soins et beauté':"Nivea,L'Oréal,Garnier,Dove,Mixa",'Brosse à dents':'Colgate,Signal','Animaux':'Whiskas,Friskies,Sheba,Pedigree','Box internet':'Orange,SFR,Free,Livebox,Freebox','Console de jeu':'PlayStation,PS5,Xbox,Nintendo,Switch','Jouets':'Lego,Playmobil','Vêtements':'Nike,Adidas,DIM','Meubles':'Ikea,Emma'};
const VIDE=new Set('de des du la le les l d et en ou un une a au aux avec sans pour par dans sur mon ma mes ton ta je j cherche veux voudrais achete acheter acquis ai offre offres promo promotion reduction remboursement rembourse remboursee remboursements odr cashback bon plan pas cher neuf nouveau nouvelle marque modele produit euro euros prix type genre comme qui que est c ce cette quel quelle svp stp bonjour'.split(' '));
/* comment ca se prononce : telefone = telephone */
const son=k=>k.replace(/ph/g,'f').replace(/ch/g,'S').replace(/sh/g,'S').replace(/h/g,'').replace(/qu|q|ck/g,'k').replace(/c(?=[eiy])/g,'s').replace(/c/g,'k').replace(/g(?=[eiy])/g,'j').replace(/z/g,'s').replace(/y/g,'i').replace(/eau|au/g,'o').replace(/ai|ei/g,'e').replace(/(er|ez|et|ee)$/,'e').replace(/[ae][nm](?![aeiou])/g,'A').replace(/(.)\1+/g,'$1').replace(/[etdp]$/,'');
/* nombre de lettres a changer, inverser, ajouter ou enlever */
function ecart(a,b,max){if(Math.abs(a.length-b.length)>max)return 99;let p2=[],p=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){const c=[i];let m=i;for(let j=1;j<=b.length;j++){let v=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]!==b[j-1]));if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])v=Math.min(v,p2[j-2]+1);c[j]=v;if(v<m)m=v}if(m>max)return 99;p2=p;p=c}return p[b.length]}
return offres=>{
 const V=new Map(),pose=(k,x)=>{if(!k)return;const e=V.get(k)||{k,s:son(k),l:[]};if(!e.l.some(y=>y.nom===x.nom))e.l.push(x);V.set(k,e)};
 THEMES.forEach(t=>t.saisies.forEach(s=>pose(cle(jetons(s)),{nom:t.nom,theme:t})));
 for(const t in CONNUS)CONNUS[t].split(',').forEach(m=>pose(cle(jetons(m)),{nom:m,marque:cle(jetons(m)),vers:THEMES.find(x=>x.nom===t)}));
 const fiches=offres.map((o,i)=>{const p=nu(o.produit),ms=String(o.marque).split(/, /);return{i,rayon:o.rayon,p:nu(o.marque)+' '+p,seul:p,marques:ms.map(m=>cle(jetons(m))),noms:ms,mots:new Set([...jetons(o.marque+' '+o.produit),...jetons(o.mots)].map(sg))}});
 fiches.forEach(f=>f.noms.forEach((m,n)=>{const k=f.marques[n],x=V.get(k)?.l.find(y=>y.marque===k);if(x)return;pose(k,{nom:m,marque:k});const mt=jetons(m);if(mt.length>1&&mt[0].length>4&&!V.has(sg(mt[0])))pose(sg(mt[0]),{nom:m,marque:k})}));
 /* surnoms et fautes trop loin du vrai nom */
 const ALIAS={'xiaomi':'chaomi,shaomi,siaomi,mi','bouyguetelecom':'bouig,bouyg,bouygue,buig','cocacola':'coca,koka','iphone':'aifone,ifone,i phone','sodastream':'soda stream','blackdecker':'black decker,black et decker','lorbarista':'l or,barista'};
 Object.entries(ALIAS).forEach(([k,l])=>{const e=V.get(k);e&&l.split(',').forEach(a=>e.l.forEach(x=>pose(cle(jetons(a)),x)))});
 /* a quels themes appartient chaque offre : le motif, sinon les mots que les gens tapent */
 fiches.forEach(f=>{f.th=THEMES.filter(t=>t.re.test(f.seul)||(t.nom==='Boissons'&&t.re.test(f.p)));if(f.th.length)return;const t=jetons(f.seul);for(let n=4;n>0&&!f.th.length;n--)for(let i=0;i+n<=t.length;i++)(V.get(cle(t.slice(i,i+n)))?.l||[]).forEach(x=>x.theme&&!f.th.includes(x.theme)&&f.th.push(x.theme))});
 const mots=new Set(fiches.flatMap(f=>[...f.mots])),va=(f,t)=>f.th.includes(t),deT=t=>fiches.filter(f=>va(f,t)),tout=[...V.values()];
 /* le mot connu le plus proche, ou rien */
 function proche(k){if(k.length<4||/^\d+$/.test(k))return null;const s=son(k),n=k.length;let b=null,q=9;for(const e of tout){const m=Math.max(n,e.k.length);if(e.k.length<4)continue;const max=m<6?1:m<8?1:m<11?2:3;let d=ecart(k,e.k,max);if(d>max){if(s.length>3&&e.s===s)d=1;else if(m>5&&s.length>4&&ecart(s,e.s,1)<=1&&ecart(k,e.k,max+1)<=max+1)d=max+.5;else continue}if(e.s===s)d-=.6;if(k[0]!==e.k[0])d+=.5;const v=d/m;if(v<q){q=v;b=e}}return q<.3?b:null}
 function comprend(q){const t=jetons(q),br=String(q||'').slice(0,160).toLowerCase().split(/[^\p{L}\p{N}\p{M}]+/u).filter(Boolean).slice(0,14),vu=br.length===t.length?br:t,pris=Array(t.length).fill(null),libre=(i,n)=>{for(let x=i;x<i+n;x++)if(pris[x])return false;return true},prend=(i,n,e,g)=>{for(let x=i;x<i+n;x++)pris[x]=x===i?{e,g,n}:{}};
  for(let n=Math.min(5,t.length);n>0;n--)for(let i=0;i+n<=t.length;i++)if(libre(i,n)&&!(n===1&&VIDE.has(t[i]))){const e=V.get(cle(t.slice(i,i+n)));if(e){prend(i,n,e,'');continue}if(n>1&&!VIDE.has(t[i])&&!VIDE.has(t[i+n-1])&&!t.slice(i,i+n).every(x=>VIDE.has(x)||V.has(sg(x))||mots.has(sg(x)))){const k=cle(t.slice(i,i+n)),f=k.length>7&&proche(k);if(f&&(f.s===son(k)||(k.length>9&&ecart(k,f.k,2)<3)))prend(i,n,f,'faute')}}
  const restes=[];
  for(let n=Math.min(5,t.length);n>0;n--)for(let i=0;i+n<=t.length;i++){if(!libre(i,n)||VIDE.has(t[i])||VIDE.has(t[i+n-1]))continue;const k=cle(t.slice(i,i+n));
   if(n===1){if(k.length>1&&mots.has(k)){pris[i]={mot:k};continue}
    if(k.length>2){const d=tout.filter(e=>e.k.startsWith(k)).sort((a,b)=>a.k.length-b.k.length)[0];if(d&&(i===t.length-1||k.length>4)){prend(i,1,d,'debut');continue}if(k.length>3&&[...mots].some(m=>m.startsWith(k))){pris[i]={mot:k};continue}}}
   const e=proche(k);if(e)prend(i,n,e,'faute');else if(n===1)restes.push(t[i])}
  const l=pris.filter(x=>x?.e),faute=l.some(x=>x.g==='faute'),noms=l.map(x=>x.e.l),th=[],ma=[];
  noms.flat().forEach(x=>{if(x.theme){if(!th.includes(x.theme))th.push(x.theme)}else if(!ma.some(y=>y.marque===x.marque))ma.push(x)});
  const texte=vu.map((x,i)=>!pris[i]?x:pris[i].e?pris[i].g==='faute'?(pris[i].e.l[0].theme?pris[i].e.l[0].nom.toLowerCase():pris[i].e.l[0].nom):vu.slice(i,i+pris[i].n).join(' '):pris[i].mot?x:'').filter(Boolean).join(' ');
  return{themes:th,marques:ma,libres:pris.filter(x=>x?.mot).map(x=>x.mot),restes,faute,texte}}
 function cherche(q){const c=comprend(q),{themes:T,marques:M,libres:L}=c,rend=(l,sur,mot)=>({...c,offres:[...new Set(l)].map(f=>f.i),sur,mot:mot||'',rayons:[...new Set([...T,...M.map(m=>m.vers).filter(Boolean)].map(t=>t.rayon).filter(Boolean))]});
  const affine=l=>{if(!L.length)return l;const n=f=>L.filter(w=>[...f.mots].some(m=>m===w||(w.length>3&&m.startsWith(w)))).length,x=l.filter(f=>n(f)===L.length);return x.length?x:l};
  const deM=fiches.filter(f=>M.some(m=>f.marques.includes(m.marque)||f.mots.has(m.marque))),parT=T.flatMap(deT);
  if(T.length&&M.length){const deux=parT.filter(f=>deM.includes(f)),nm=M.map(m=>m.nom).join(', '),rien='Rien pour '+T[0].nom.toLowerCase()+' '+nm+' en ce moment. ';if(deux.length)return rend(affine(deux),true);
   return rend(parT.length?parT:deM,false,parT.length?rien+'Voici les autres marques.':deM.length?rien+'Voici les autres offres '+nm+'.':'')}
  if(T.length)return rend(affine(parT),true);
  if(M.length){if(deM.length)return rend(affine(deM),true);const v=M.flatMap(m=>m.vers?deT(m.vers):[]);return rend(v,false,v.length?"Pas d'offre "+M.map(m=>m.nom).join(', ')+' en ce moment. Voici la même famille de produits.':'')}
  if(L.length){const x=affine(fiches);return rend(x.length<fiches.length?x:fiches.filter(f=>L.some(w=>f.mots.has(w))),true)}
  return rend([],true)}
 /* propositions sous la case */
 function propose(q,n=5){const t=jetons(q);if(!t.length)return[];const k=cle(t),out=[],a=x=>{if(out.length<n&&!out.includes(x)&&nu(x)!==nu(q).trim())out.push(x)};
  if(k.length>1)tout.filter(e=>e.k.startsWith(k)).sort((x,y)=>x.k.length-y.k.length).forEach(e=>e.l.forEach(x=>(x.theme||fiches.some(f=>f.marques.includes(x.marque)))&&a(x.nom)));
  const c=comprend(q);c.themes.forEach(x=>a(x.nom));
  c.themes.slice(0,2).forEach(x=>!c.marques.length&&deT(x).forEach(f=>a(x.nom+' '+f.noms[0])));
  c.marques.forEach(m=>{if(m.vers)a(m.vers.nom);fiches.filter(f=>f.marques.includes(m.marque)).forEach(f=>{const x=f.th[0];x&&a(x.nom+' '+m.nom)})});return out}
 return{cherche,propose,comprend}}})();
