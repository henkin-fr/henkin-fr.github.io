/* Lecture d'une facture dans le navigateur : aucune donnée ne sort de l'appareil. */
const Lecture=(()=>{
const MOIS={janvier:1,janv:1,fevrier:2,fevr:2,fev:2,mars:3,avril:4,avr:4,mai:5,juin:6,juillet:7,juil:7,aout:8,septembre:9,sept:9,octobre:10,oct:10,novembre:11,nov:11,decembre:12,dec:12};
const MAG=['Amazon','Boulanger','Darty','Fnac','Cdiscount','Leroy Merlin','Castorama','Brico Dépôt','Bricomarché','ManoMano','Auchan','Carrefour','E.Leclerc','Intermarché','Super U','Lidl','Conforama','But','Ubaldi','Electro Dépôt','Rue du Commerce','LDLC','Rakuten','Veepee','Costco','Monoprix','Zooplus','Back Market'];
const VIDE=new Set('jusqu selon modele modeles dossier satisfait rembourse remboursement certains appareils appareil maximum achat achats apres jours seul produit offre pour avec dans dont sous les des une plus premiers dossiers renvoyer foyer demande par petit equipement recu code noel'.split(' '));
const norme=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/œ/g,'oe').replace(/[^a-z0-9]+/g,' ').trim();
const rac=m=>m.length>3?m.replace(/[sx]$/,''):m;
function ecart(a,b){let p=[...Array(b.length+1).keys()];for(let i=1;i<=a.length;i++){const l=[i];for(let j=1;j<=b.length;j++)l[j]=Math.min(p[j]+1,l[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=l}return p[b.length]}
const iso=(a,m,j)=>{a=+a;if(a<100)a+=2000;m=+m;j=+j;const d=new Date(a,m-1,j);return d.getMonth()===m-1&&d.getDate()===j&&m>0?`${a}-${String(m).padStart(2,'0')}-${String(j).padStart(2,'0')}`:null};
function date(t,auj){const c=[];const min=(+auj.slice(0,4)-2)+auj.slice(4);
 t.split('\n').forEach((l,i)=>{const n=l.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,''),pds=(/command|achat|factur|date|ticket/.test(n)?2:0)-(/livr|garanti|echeance|retour|expir|valable|naiss/.test(n)?4:0);
  const met=d=>d&&d<=auj&&d>=min&&c.push({d,p:pds,i});
  for(const m of n.matchAll(/(?<!\d)(\d{1,2})\s?[\/.\-]\s?(\d{1,2})\s?[\/.\-]\s?(20\d\d|\d\d)(?!\d)/g))met(iso(m[3],m[2],m[1]));
  for(const m of n.matchAll(/(?<!\d)(20\d\d)-(\d\d)-(\d\d)(?!\d)/g))met(iso(m[1],m[2],m[3]));
  for(const m of n.matchAll(/(?<!\d)(\d{1,2})(?:er)?\s+([a-z]{3,9})\.?\s+(20\d\d)/g))if(MOIS[m[2]])met(iso(m[3],MOIS[m[2]],m[1]))});
 return c.sort((a,b)=>b.p-a.p||a.i-b.i)[0]?.d||''}
const sommes=l=>[...l.matchAll(/(?<![\d,.])(\d{1,3}(?:[ .\u00a0\u202f]\d{3})+|\d+)\s?([,.€])\s?(\d{2})(?!\d|[\/.\-]\d)/g)].map(m=>+(m[1].replace(/\D/g,'')+'.'+m[3])).concat([...l.matchAll(/(?<![\d,.])(\d{1,3}(?:[ .\u00a0\u202f]\d{3})+|\d+)\s?€(?!\s?\d)/g)].map(m=>+m[1].replace(/\D/g,'')));
function prix(t){let b=null;t.split('\n').forEach((l,i)=>{const s=sommes(l);if(!s.length)return;const n=norme(l),p=/sous total|\bht\b|tva|livraison|remise|rendu/.test(n)?0:/total ttc|net a payer|montant ttc|total paye|total de la commande/.test(n)?4:/\btotal\b|a payer/.test(n)?3:/\bcb\b|carte|paye/.test(n)?2:1,v=Math.max(...s);if(!b||p>b.p||(p===b.p&&v>b.v))b={p,v}});return b&&b.p?b.v.toFixed(2).replace('.',','):''}
function magasin(t){const n=' '+norme(t)+' ';let r='',k=1e9;for(const m of MAG){if(m==='But'||m==='Super U'){if(!new RegExp('(^|\\n)\\s*'+m+'\\b').test(t))continue}const i=n.indexOf(' '+norme(m)+' ');if(i>=0&&i<k){k=i;r=m}}return r}
/* Offres dont la marque apparaît dans le texte, la plus probable d'abord.
   On lit ligne par ligne : sur une facture de plusieurs produits, chaque offre est rattachée à sa ligne.
   libre : texte tapé par la personne, donc sans prix à côté. */
const FLOU=new Set(['president','google','kb','stanley','venus','roundup']);
/* mots courants trop proches d'une marque (hier et Haier, brun et Braun, façon et Facom) */
const COURANT=new Set('haie haies hair haler hier rosiere rosiers archer marcher bran brun brune facon candi candie candida cardia pampero pression'.split(' '));
const HORS=/\b(rue|avenue|av|boulevard|bd|place|quai|allee|route|google pay|samsung pay|google play)\b/;
function marque(l,nom){const b=norme(nom),k=b.split(' ').length,n=norme(l);if(!b)return 0;if((' '+n+' ').includes(' '+b+' '))return 10;if(FLOU.has(b)||b.length<5)return 0;
 const mots=n.split(' '),max=b.length>8?2:1;for(let x=0;x+k<=mots.length;x++){const g=mots.slice(x,x+k).join(' ');if(!COURANT.has(g)&&Math.abs(g.length-b.length)<=max&&ecart(g,b)<=max)return 6}
 return k>1&&b.length>5&&n.replace(/ /g,'').includes(b.replace(/ /g,''))?8:0}
function offres(t,LISTE,auj,libre){const ls=t.split('\n').filter(l=>l.trim()),tout=new Set(norme(t).split(' ').map(rac)),out=[];
 LISTE.forEach((o,i)=>{if((o.dossier||o.au)<auj||(o.du&&o.du>auj))return;const noms=o.marque.split(',').map(x=>x.trim()).filter(Boolean),propres=new Set(noms.flatMap(x=>norme(x).split(' ').map(rac)));
  const cl=new Set(norme(o.mots+' '+o.produit).split(' ').filter(m=>(m.length>2||m==='tv'||m==='pc')&&!/^\d+$/.test(m)&&!VIDE.has(m)).map(rac).filter(m=>!propres.has(m)));
  const compte=x=>{let c=0;cl.forEach(m=>x.has(m)&&c++);return c};let b=null;
  ls.forEach((l,y)=>{if(!libre&&HORS.test(norme(l)))return;for(const nom of noms){const m=marque(l,nom);if(!m)continue;const c=compte(new Set(norme(l).split(' ').map(rac)));
   if(!libre&&FLOU.has(norme(nom))&&!c&&!sommes(l).length&&!(ls[y+1]&&/^[\s\d.,x€eur*]+$/i.test(ls[y+1])&&sommes(ls[y+1]).length))continue;
   const s=m+Math.min(c,5)*2;if(!b||s>b.s)b={s,c,l,m}}});
  if(b)out.push({i,s:b.s,c:b.c,sur:b.m===10&&b.c>0,l:propre(b.l),m:o.marque})});
 /* même marque : on écarte les autres types de produit quand l'un d'eux correspond vraiment */
 const par={};for(const x of out){const g=par[x.m]??=[];x.c||=0;g.push(x)}
 const gens=Object.values(par).flatMap(g=>{if(!g.some(x=>x.c))g.forEach(x=>{let c=0;const o=LISTE[x.i];norme(o.mots).split(' ').forEach(m=>(m.length>2||m==='tv'||m==='pc')&&tout.has(rac(m))&&c++);x.c=c});return g.some(x=>x.c)?g.filter(x=>x.c):g});
 return gens.sort((a,b)=>b.s-a.s)}
const propre=l=>l.replace(/\s+\d[\d \u00a0\u202f.]*\s?€(?!\s?\d).*$/,'').replace(/(\s+x?\d+)?\s+\d[\d \u00a0\u202f.]*[,.€]\s?\d{2}\s*(€|eur)?.*$/i,'').replace(/^\s*(\d+\s*x\s+|\d\s+(?=\p{L}{3})|(\d{1,2}\s+)?[^\p{L}\d]+)/iu,'').replace(/[^\p{L}\d)+"”]+$/u,'').replace(/^(article|produit|designation|désignation)\s*:?\s*/i,'').trim().slice(0,90);
/* nom du produit : la ligne d'une marque connue, sinon l'article le plus cher */
const PAS=/total|\bht\b|tva|ttc|livraison|remise|rendu|payer|paye|\bcb\b|carte|montant|especes|eco part|sac caisse|garantie|solde|monnaie/;
function produit(t,LISTE,auj){let b=null;const ls=t.split('\n');ls.forEach(l=>{if(l.trim().length<4||/@|www|http/i.test(l))return;const r=offres(l,LISTE,auj)[0];if(r&&(!b||r.s>b.s))b={s:r.s,l}});
 if(!b)ls.forEach((l,y)=>{if(/@|www|http/i.test(l)||PAS.test(norme(l)))return;const s=sommes(l);if(!s.length)return;let q=propre(l);if(norme(q).replace(/\beur\b|[^a-z]/g,'').length<4&&y)q=PAS.test(norme(ls[y-1]))?'':propre(ls[y-1]);if(norme(q).replace(/\beur\b|[^a-z]/g,'').length<4||!/\p{L}{3}/u.test(q))return;const v=Math.max(...s);if(!b||v>b.v)b={v,l:q}});
 return b?propre(b.l):''}
/* Est-ce une facture ? Il faut un prix et des mots de facture, pas seulement du texte. */
const SIGNES='total ttc tva ticket facture montant commande payer paye siret caisse rendu especes article quantite livraison bancaire achat vendeur net remise reglement receipt invoice cash achete'.split(' ');
function facture(t,exact){const n=norme(t),m=[...new Set(n.split(' '))],prixLu=/\d[.,]\d{2}(?!\d)|\d\s?(€|eur\b)/i.test(t);let k=m.filter(x=>SIGNES.some(s=>x===s||x===s+'s'||(!exact&&s.length>4&&Math.abs(x.length-s.length)<2&&ecart(x,s)<2))).length;
 if(/releve de compte|releve d identite|iban|curriculum|\bsolde\b.*\bvir\b|\bvir\b.*\bsolde\b/.test(n)&&!/facture|ticket|total ttc|commande/.test(n))return false;
 const d=/\d{1,2}\s?[\/.\-]\s?\d{1,2}\s?[\/.\-]\s?(20)?\d\d|\b\d{1,2}(er)?\s+(janv|fevr|mars|avr|mai|juin|juil|aout|sept|octo|nove|dece)/i.test(t.normalize('NFD').replace(/[\u0300-\u036f]/g,''));
 return prixLu&&(k>1||(k>0&&(exact||d||!!magasin(t))))}
const analyse=(t,L,auj)=>({produit:produit(t,L,auj),date:date(t,auj),prix:prix(t),magasin:magasin(t)});

/* PDF : le texte est déjà dedans, donc lecture exacte */
async function pdf(f,dit){const P=await import(new URL('pdf.js',document.baseURI));P.GlobalWorkerOptions.workerSrc=new URL('pdf-worker.js',document.baseURI).href;
 const d=await P.getDocument({data:await f.arrayBuffer(),isEvalSupported:false}).promise;let t='';
 for(let p=1;p<=Math.min(d.numPages,4);p++){const g=await d.getPage(p),l=[];for(const x of (await g.getTextContent()).items){if(!x.str.trim())continue;const y=x.transform[5],q=l.find(r=>Math.abs(r.y-y)<4);q?q.m.push(x):l.push({y,m:[x]})}
  t+=l.sort((a,b)=>b.y-a.y).map(r=>r.m.sort((a,b)=>a.transform[4]-b.transform[4]).map(x=>x.str).join(' ')).join('\n')+'\n'}
 if(norme(t).length>30)return{t,exact:true};
 const g=await d.getPage(1),v=g.getViewport({scale:2}),c=document.createElement('canvas');c.width=v.width;c.height=v.height;await g.render({canvasContext:c.getContext('2d'),viewport:v}).promise;return{t:await image(c,dit),exact:false}}
/* Image : gris, fond éclairci (ombres), puis lecture */
function nettoie(im){const w=im.width,h=im.height,e=Math.min(3,Math.max(1700/Math.max(w,1),w>h?1:2000/h)),k=Math.max(w,h)*e>2600?2600/Math.max(w,h):e;
 const c=document.createElement('canvas');c.width=Math.round(w*k);c.height=Math.round(h*k);const x=c.getContext('2d',{willReadFrequently:true});x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.imageSmoothingQuality='high';x.drawImage(im,0,0,c.width,c.height);
 const D=x.getImageData(0,0,c.width,c.height),a=D.data,W=c.width,H=c.height,B=32,bw=Math.ceil(W/B),bh=Math.ceil(H/B),fond=new Float32Array(bw*bh);let s=0;
 for(let i=0;i<a.length;i+=4){a[i]=a[i]*.3+a[i+1]*.59+a[i+2]*.11;s+=a[i]}
 let cl=0,fo=0;for(let by=0;by<bh;by++)for(let bx=0;bx<bw;bx++){const v=[];for(let y=by*B;y<Math.min(H,by*B+B);y+=4)for(let z=bx*B;z<Math.min(W,bx*B+B);z+=4)v.push(a[(y*W+z)*4]);v.sort((p,q)=>p-q);const m=v[v.length>>1],h=v[Math.floor(v.length*.97)]-m,l=m-v[Math.floor(v.length*.03)];if(h-l>40)cl++;else if(l-h>25)fo++}
 if(s/(W*H)<105&&cl>fo)for(let i=0;i<a.length;i+=4)a[i]=255-a[i];
 for(let by=0;by<bh;by++)for(let bx=0;bx<bw;bx++){const v=[];for(let y=by*B;y<Math.min(H,by*B+B);y+=3)for(let z=bx*B;z<Math.min(W,bx*B+B);z+=3)v.push(a[(y*W+z)*4]);v.sort((p,q)=>p-q);fond[by*bw+bx]=v[Math.floor(v.length*.85)]||255}
 const F=(X,Y)=>fond[Math.min(bh-1,Math.max(0,Y))*bw+Math.min(bw-1,Math.max(0,X))];
 for(let y=0;y<H;y++)for(let z=0;z<W;z++){const u=z/B-.5,v=y/B-.5,X=Math.floor(u),Y=Math.floor(v),p=u-X,q=v-Y,f=(F(X,Y)*(1-p)+F(X+1,Y)*p)*(1-q)+(F(X,Y+1)*(1-p)+F(X+1,Y+1)*p)*q,i=(y*W+z)*4;a[i]=a[i+1]=a[i+2]=Math.min(255,a[i]/Math.max(f,40)*255);a[i+3]=255}
 x.putImageData(D,0,0);return c}
let W=null;
async function moteur(dit){if(W)return W;W=(async()=>{const u=n=>new URL(n,document.baseURI).href;
 if(!window.Tesseract)await new Promise((ok,non)=>{const s=document.createElement('script');s.src=u('ocr.js');s.onload=ok;s.onerror=()=>non(Error('ocr'));document.head.append(s)});
 const j=await (await fetch(u('ocr-fra.json'))).json(),b=atob(j[0].d),d=Uint8Array.from(b,c=>c.charCodeAt(0));
 const [core,src]=await Promise.all(['ocr-coeur.js','ocr-worker.js'].map(async n=>(await fetch(u(n))).blob()));
 return new Promise((ok,non)=>{const fin=setTimeout(()=>non(Error('ocr trop long')),90000);Tesseract.createWorker([{code:'fra',data:d}],1,{workerPath:URL.createObjectURL(new Blob([core,'\n;',src],{type:'text/javascript'})),workerBlobURL:false,cacheMethod:'none',logger:m=>m.status==='recognizing text'&&dit(m.progress),errorHandler:non}).then(w=>{clearTimeout(fin);ok(w)},non)})})();W.catch(()=>W=null);return W}
/* photo penchée ou couchée : angle où les lignes de texte ressortent le mieux */
function angle(c){const e=700/Math.max(c.width,c.height),p=document.createElement('canvas');p.width=Math.round(c.width*e);p.height=Math.round(c.height*e);const x=p.getContext('2d',{willReadFrequently:true});x.imageSmoothingQuality='high';x.drawImage(c,0,0,p.width,p.height);
 /* on ne garde que les taches de la taille d'une lettre : les bords du papier et la table fausseraient l'angle */
 const a=x.getImageData(0,0,p.width,p.height).data,w=p.width,h=p.height,vu=new Uint8Array(w*h),P=[];for(let i=0;i<w*h;i++)if(a[i*4]>=165)vu[i]=1;
 for(let i=0;i<w*h;i++){if(vu[i])continue;const q=[i];vu[i]=1;let x0=w,x1=0,y0=h,y1=0;for(let k=0;k<q.length;k++){const c=q[k],X=c%w,Y=(c-X)/w;if(X<x0)x0=X;if(X>x1)x1=X;if(Y<y0)y0=Y;if(Y>y1)y1=Y;for(const[n,ok]of[[c-1,X],[c+1,X<w-1],[c-w,Y],[c+w,Y<h-1]])if(ok&&!vu[n]){vu[n]=1;q.push(n)}}
  if(q.length>5&&Math.max(x1-x0,y1-y0)<60)for(const c of q)P.push(c%w,Math.floor(c/w))}
 if(P.length<800)return 0;
 const pas=Math.max(1,Math.floor(P.length/2/16000))*2,note=d=>{const r=d*Math.PI/180,co=Math.cos(r),si=Math.sin(r),h=new Float32Array(2200);for(let i=0;i<P.length;i+=pas)h[Math.round(P[i]*si+P[i+1]*co)+1100]++;let s=0;for(let i=1;i<2200;i++)s+=(h[i]-h[i-1])**2;return s};
 let b=0,m=note(0)*1.15;const voir=d=>{const s=note(d);if(s>m){m=s;b=d}};for(let d=-44;d<=44;d+=2){if(d)voir(d)}{const k=m;m*=1.15;const g0=b;for(let d=46;d<=134;d+=2)voir(d);if(b===g0)m=k}const g=b;if(g)for(let d=g-1.5;d<=g+1.5;d+=.5)voir(d);return Math.abs(b)<1.5?0:b}
function tourne(c,d){const r=d*Math.PI/180,co=Math.abs(Math.cos(r)),si=Math.abs(Math.sin(r)),k=document.createElement('canvas');k.width=Math.round(c.width*co+c.height*si);k.height=Math.round(c.width*si+c.height*co);const x=k.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,k.width,k.height);x.translate(k.width/2,k.height/2);x.rotate(r);x.drawImage(c,-c.width/2,-c.height/2);return k}
async function image(src,dit){const m=await moteur(dit),lit=async c=>(await m.recognize(c,{rotateAuto:true})).data.text;let c=nettoie(src);const d=angle(c);if(d)c=tourne(c,d);
 const t0=Date.now(),t=await lit(c);if(facture(t)||Date.now()-t0>9000)return t;
 /* rien d'une facture : on essaie la photo à l'envers, une seule fois */
 const u=await lit(tourne(c,180));return facture(u)?u:t}
async function lis(f,dit){if(f.type==='application/pdf'||/\.pdf$/i.test(f.name))return pdf(f,dit);const b=await createImageBitmap(f);return{t:await image(b,dit),exact:false}}
return{lis,analyse,offres,norme,facture}})();
