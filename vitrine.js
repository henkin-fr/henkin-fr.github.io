/* Page d’accueil de Henkin. Dans son propre fichier pour que la page refuse tout script ajouté. */
{
const $=i=>document.getElementById(i),esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const RAY={linge:'Électro&shy;ménager',cuisine:'Cuisine',tele:'Télé et son',tel:'Téléphone et ordi',brico:'Bricolage',courses:'Courses',beaute:'Beauté et santé',bebe:'Bébé',animaux:'Animaux',box:'Box internet'};
/* la liste vient de offres.js, refaite chaque matin. Une ligne abîmée est ignorée. */
const jourOk=x=>x===''||/^20\d\d-[01]\d-[0-3]\d$/.test(x),bonne=o=>o&&['marque','montant','produit','au','source'].every(k=>typeof o[k]==='string'&&o[k])&&/^~?\d{1,4}([.,]\d{1,2})? ?[€%]$/.test(o.montant)&&jourOk(o.au)&&jourOk(o.du||'')&&jourOk(o.dossier||'')&&o.source.startsWith('https://');
const n=new Date(),AUJ=[n.getFullYear(),String(n.getMonth()+1).padStart(2,'0'),String(n.getDate()).padStart(2,'0')].join('-');
const O=(Array.isArray(window.OFFRES)?window.OFFRES:[]).filter(bonne).filter(o=>(o.dossier||o.au)>=AUJ);
const fr=(s,an)=>new Date(s+'T12:00').toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:an||s.slice(0,4)!==AUJ.slice(0,4)?'numeric':undefined}).replace(/^1 /,'1er ');
const val=o=>parseFloat(o.montant.replace('~',''))*(o.montant.includes('%')?.1:1),tri=l=>[...l].sort((a,b)=>(b.au>=AUJ)-(a.au>=AUJ)||val(b)-val(a));
const quand=o=>o.au<AUJ?`Déjà acheté ? Demande jusqu’au ${fr(o.dossier)}`:o.du>AUJ?`Achats dès le ${fr(o.du)}`:`Achats jusqu’au ${fr(o.au)}`;
const net=o=>esc(o.montant.replace('~','').replace(' ','\u00a0')),mt=o=>`<strong>${o.montant[0]==='~'?'<small>jusqu’à</small> ':''}${net(o)}</strong>`;
const dessin=k=>`<svg viewBox="0 0 120 120" aria-hidden="true">${DESSIN[k]||DESSIN.courses}</svg>`,motif=o=>dessin(motifDe(o)||o.rayon);
const lien=o=>`href="${esc(o.source)}" target="_blank" rel="noopener"`;
let moteur=null;try{moteur=moteurHenkin(O)}catch(e){console.error(e)}
let mot='',ray='',tout=false,ouvert=false;
const carte=o=>`<li><a ${lien(o)}><span class="vue">${motif(o)}</span><b>${esc(o.marque)}</b><span class="quoi">${esc(o.produit)}</span>${mt(o)}<span class="quand">${quand(o)}</span></a></li>`;
/* trois vraies offres du moment, dans trois rayons */
const vus={tele:'tele',linge:'',cuisine:'cuisine'};
const scene=['tele','linge','cuisine','brico','tel','courses'].map(k=>tri(O.filter(o=>o.rayon===k&&!(o.du>AUJ)&&o.au>=AUJ&&(!vus[k]||(motifDe(o)||o.rayon)===vus[k])))[0]).filter(Boolean).slice(0,3);
$('scene').innerHTML=scene.map(o=>`<a ${lien(o)}>${motif(o)}<span><em>${esc(o.marque)} </em><b>${o.montant[0]==='~'?'jusqu’à ':''}${net(o)}</b></span></a>`).join('');
function montre(){const q=mot.trim(),r=q&&moteur?moteur.cherche(q):null,trouve=r?tri(r.offres.map(i=>O[i])):[],t=$('ticket');
 t.hidden=!q||!ouvert;
 t.innerHTML=!q?'':trouve.length?`<ul>${trouve.slice(0,4).map(o=>`<li><a ${lien(o)}>${motif(o)}<span><b>${esc(o.marque)}</b><span>${esc(o.produit.split('. ')[0])}</span><span>${quand(o)}</span></span>${mt(o)}</a></li>`).join('')}</ul><a class="suite" href="#offres">${trouve.length>1?`Voir les ${trouve.length} offres`:'Voir l’offre'}</a>`:`<p>Rien de repéré pour cet achat. Essayez la marque seule, ou un mot plus simple.<br><a href="appli/#envie=${encodeURIComponent(q)}">Ajouter à « Je veux acheter »</a></p>`;
 $('pistes').innerHTML=(q.length>1?(moteur?.propose(q,4)||[]):['Lave-linge','Téléphone','Machine à café','Couches']).map(x=>`<button type="button" data-m="${esc(x)}">${esc(x)}</button>`).join('');
 const l=q?trouve:tri(O.filter(o=>!ray||o.rayon===ray)),vu=tout?l:l.slice(0,innerWidth<=620?6:innerWidth<=1000?9:8);
 document.querySelectorAll('#rayons button').forEach(b=>b.setAttribute('aria-pressed',!q&&b.dataset.k===ray));
 $('dit').innerHTML=q?`<p class="mene">${r?.mot?esc(r.mot):l.length?`Résultats pour « ${esc(r?.faute?r.texte:q)} »`:`Aucune offre pour « ${esc(q)} » en ce moment.`}</p>`:!l.length?'<p class="mene">Aucune offre repérée dans ce rayon en ce moment.</p>':'';
 $('liste').innerHTML=vu.map(carte).join('');
 $('plus').innerHTML=(l.length>vu.length?`<button class="bouton ligne" type="button" id="suite">Afficher les ${l.length} offres</button>`:'')+`<p>${jourOk(window.OFFRES_MAJ||'-')?`Liste relevée le ${fr(OFFRES_MAJ,1)}. `:''}Chaque offre ouvre la page où elle a été relevée. Certains modèles seulement, le règlement de la marque fait foi.</p>`}
$('rayons').innerHTML=Object.entries(RAY).map(([k,t])=>`<button type="button" data-k="${k}"><i>${dessin(k)}</i><span>${t}</span></button>`).join('');
const ferme=()=>{ouvert=false;const t=$('ticket');if(t)t.hidden=true},descend=()=>{ferme();if(mot.trim())$('offres').querySelector('.bloc').scrollIntoView()};
let frappe=0;$('mot').addEventListener('input',e=>{mot=e.target.value.slice(0,60);tout=false;ouvert=true;clearTimeout(frappe);frappe=setTimeout(montre,180)});
$('mot').addEventListener('focus',()=>{if(mot.trim()){ouvert=true;montre()}});
document.addEventListener('keydown',e=>{if(e.key==='Escape')ferme();else if(e.key==='Enter'&&e.target===$('mot')){clearTimeout(frappe);montre();descend()}});
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!e.target.closest('#case,#pistes')||e.target.closest('.suite'))ferme();const d=document.querySelector('.tiroir');if(d?.open&&!e.target.closest('summary'))d.open=false;
 if(!b)return;if(b.id==='ok'){if(mot.trim()){montre();descend()}else $('mot').focus();return}
 if(b.dataset.m){mot=$('mot').value=b.dataset.m;tout=false;ouvert=true}else if(b.dataset.k){ray=ray===b.dataset.k&&!mot?'':b.dataset.k;mot=$('mot').value='';tout=false}else if(b.id==='suite')tout=true;else return;montre()});
montre();
}
