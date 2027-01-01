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
const mt=o=>`<strong>${o.montant[0]==='~'?"<small>jusqu’à</small>":''}${esc(o.montant.replace('~','').replace(' ','\u00a0'))}</strong>`;
let moteur=null;try{moteur=moteurHenkin(O)}catch(e){console.error(e)}
let mot='',ray='',tout=false,avant='';
/* sans recherche : la meilleure offre de cinq rayons différents */
const vitrine=()=>['linge','tele','brico','cuisine','tel'].map(k=>tri(O.filter(o=>o.rayon===k&&!(o.du>AUJ)&&o.au>=AUJ))[0]).filter(Boolean);
function montre(){const q=mot.trim(),r=q&&moteur?moteur.cherche(q):null,trouve=r?tri(r.offres.map(i=>O[i])):[];
 const t=q?trouve.slice(0,4):vitrine(),cle=t.map(o=>o.source).join();
 $('ticket').innerHTML=`<header><b>${q?(r?.faute?esc(r.texte):esc(q)):'Offres du moment'}</b>${jourOk(window.OFFRES_MAJ||'-')?'Liste relevée le '+fr(OFFRES_MAJ,1):''}</header>`+(t.length?`<ul>${t.map(o=>`<li><b>${esc(o.marque)}</b>${mt(o)}<p>${esc(o.produit.split('. ')[0])}<br>${quand(o)}</p></li>`).join('')}</ul>`:`<p class="vide">Rien de repéré pour cet achat.<br>Essayez la marque seule, ou un mot plus simple.<br><a href="appli/#envie=${encodeURIComponent(q)}">Ajouter à « Je veux acheter »</a></p>`)+`<footer>${!q||trouve.length?`<a href="#offres">${q?(trouve.length>1?`Voir les ${trouve.length} offres`:"Voir l’offre"):`Voir les ${O.length} offres`}</a>`:''}<p>Certains modèles seulement. Le règlement de la marque fait foi.</p></footer>`;
 if(cle!==avant&&avant!==''){const s=$('sort');s.classList.remove('imprime');void s.offsetWidth;s.classList.add('imprime')}avant=cle||'-';
 $('pistes').innerHTML=(q.length>1?(moteur?.propose(q,4)||[]):['Lave-linge','Téléphone','Machine à café','Couches']).map(x=>`<button type="button" data-m="${esc(x)}">${esc(x)}</button>`).join('');
 const l=q?trouve:tri(O.filter(o=>!ray||o.rayon===ray)),vu=tout?l:l.slice(0,innerWidth<820?6:10);
 document.querySelectorAll('#rayons button').forEach(b=>b.setAttribute('aria-pressed',!q&&b.dataset.k===ray));
 $('dit').innerHTML=q?`<p class="mene">${r?.mot?esc(r.mot):l.length?`Résultats pour « ${esc(r?.faute?r.texte:q)} »`:`Aucune offre pour « ${esc(q)} » en ce moment.`}</p>`:'';
 $('liste').innerHTML=vu.map(o=>`<li><a href="${esc(o.source)}" target="_blank" rel="noopener"><span><b>${esc(o.marque)}</b><span>${esc(o.produit)}</span><span>${quand(o)}</span></span>${mt(o)}</a></li>`).join('');
 $('plus').innerHTML=(l.length>vu.length?`<button class="bouton" type="button" id="suite">Afficher les ${l.length} offres</button>`:'')+`<p>Chaque ligne ouvre la page où l’offre a été relevée.</p>`}
$('rayons').innerHTML=Object.entries(RAY).map(([k,t])=>`<button type="button" class="r-${k}" data-k="${k}"><svg viewBox="0 0 120 120" aria-hidden="true">${DESSIN[k]}</svg><span>${t}</span></button>`).join('');
let frappe=0;$('mot').addEventListener('input',e=>{mot=e.target.value.slice(0,60);tout=false;clearTimeout(frappe);frappe=setTimeout(montre,180)});
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.m){mot=$('mot').value=b.dataset.m;tout=false}else if(b.dataset.k){ray=ray===b.dataset.k&&!mot?'':b.dataset.k;mot=$('mot').value='';tout=false}else if(b.id==='suite')tout=true;else return;montre()});
const papier='<path d="M22 8h76v104l-9.5-7-9.5 7-9.5-7-9.5 7-9.5-7-9.5 7-9.5-7-9.5 7Z" fill="#fff" stroke="#4a03b8" stroke-width="6" stroke-linejoin="round"/><path d="M38 32h30M38 50h44" stroke="#4a03b8" stroke-width="7" stroke-linecap="round"/><path d="M38 70h44" stroke="#ff7a2e" stroke-width="12" stroke-linecap="round"/>',envoi='<path d="M8 56 112 12 82 108 54 74Z" fill="#fff" stroke="#4a03b8" stroke-width="6" stroke-linejoin="round"/><path d="M54 74 112 12 48 98Z" fill="#ff7a2e" stroke="#4a03b8" stroke-width="6" stroke-linejoin="round"/>',piece='<circle cx="60" cy="60" r="48" fill="#fff" stroke="#4a03b8" stroke-width="6"/><circle cx="60" cy="60" r="35" fill="#ff7a2e"/><path d="M76 45a20 20 0 1 0 0 30M36 55h28M36 66h26" fill="none" stroke="#4a03b8" stroke-width="7" stroke-linecap="round"/>';
document.querySelectorAll('#roles li').forEach((l,i)=>l.insertAdjacentHTML('afterbegin',`<svg viewBox="0 0 120 120" aria-hidden="true">${[papier,envoi,piece][i]}</svg>`));
montre();
}
