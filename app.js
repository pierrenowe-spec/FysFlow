/* PhysFlow, carte des flux physiques : lit data/*.csv et data/monde.json, dessine la carte en SVG (projection Natural Earth I). */
(async()=>{
/* langue : fr (par défaut) ou en ; choisie dans index.html avant l'affichage. LG('texte français','English text') */
const ISEN=document.documentElement.lang==='en',LANG2=ISEN?'en':'fr',LG=(f,e)=>ISEN?e:f,LOC=ISEN?'en-US':'fr-FR';

const CSV=t=>{const rows=[];let r=[],c='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];
 if(q){if(ch==='"'){if(t[i+1]==='"'){c+='"';i++}else q=false}else c+=ch}
 else if(ch==='"')q=true;else if(ch===','){r.push(c);c=''}else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&t[i+1]==='\n')i++;r.push(c);c='';if(r.length>1||r[0]!=='')rows.push(r);r=[]}else c+=ch}
 if(c!==''||r.length){r.push(c);rows.push(r)}const h=rows.shift();return rows.map(x=>Object.fromEntries(h.map((k,i)=>[k,x[i]??''])))};
const get=(u,j)=>fetch(u,{cache:'no-cache'}).then(r=>{if(!r.ok)throw new Error(u+' '+r.status);return j?r.json():r.text()});
const [tPr,tPts,tSrc,tUn,tFl,tTr,world,tPays,tBiens,tZones,tIdx,tInf]=await Promise.all([get('data/produits.csv'),get('data/points.csv'),get('data/sources.csv'),get('data/unites.csv'),get('data/flux.csv'),get('data/transports.csv'),get('data/monde.json',1),get('data/pays.csv'),get('data/biens.csv'),get('data/zones.csv'),get('data/pays/index.csv').catch(()=>'pays\n'),get('data/infrastructures.csv').catch(()=>'id\n')]);
const tHix=await get('data/historique/index.csv').catch(()=>'pays\n');
/* version anglaise : data/en/*.csv remplace les textes (noms, explications) ligne par ligne, par identifiant ; ce qui manque reste en français */
const ov=n=>ISEN?get('data/en/'+n).then(CSV).catch(()=>[]):Promise.resolve([]);
const [ePr,eTr,ePts,eSrc,eUn,eFl,eZo,eInf,eBi,eCr]=await Promise.all(['produits','transports','points','sources','unites','flux','zones','infrastructures','biens','centres_routiers'].map(n=>ov(n+'.csv')));
const OV=(rows,eRows,key)=>{const m={};for(const e of eRows)m[e[key]]=e;return rows.map(x=>{const e=m[x[key]];if(!e)return x;const y={...x};for(const k in e)if(k!==key&&e[k]!=='')y[k]=e[k];return y;});};
const C={},W={},CP={},CPT={},S={},U={},TR={},UA={};
const css=(k,a,b)=>document.documentElement.style.setProperty('--'+k,`light-dark(${a},${b})`);
for(const p of OV(CSV(tPr),ePr,'id')){C[p.id]={n:p.nom,cat:p.categorie};css(p.id,p.couleur_clair,p.couleur_sombre);}
for(const t of OV(CSV(tTr),eTr,'id')){TR[t.id]={n:t.nom,t:t.explication};css('t-'+t.id,t.couleur_clair,t.couleur_sombre);}
/* cinq mesures qu'on ne mélange jamais : tonnage, valeur, conteneurs, puissance, électricité. k = échelle de l'épaisseur des lignes */
const MES=ISEN?{tonnage:{u:'Mt/yr',s:'Mt',k:1,n:'by weight'},valeur:{u:'$bn/yr',s:'$bn',k:1,n:'by value'},conteneurs:{u:'M TEU/yr',s:'M TEU',k:10,n:'in containers'},puissance:{u:'GW/yr',s:'GW',k:2,n:'in solar panel capacity'},energie:{u:'TWh/yr',s:'TWh',k:4,n:'in electricity'}}
 :{tonnage:{u:'Mt/an',s:'Mt',k:1,n:'en tonnage'},valeur:{u:'Md$/an',s:'Md$',k:1,n:'en valeur'},conteneurs:{u:'M EVP/an',s:'M EVP',k:10,n:'en conteneurs'},puissance:{u:'GW/an',s:'GW',k:2,n:'en puissance de panneaux'},energie:{u:'TWh/an',s:'TWh',k:4,n:'en électricité'}};
const CAT=ISEN?{energie:'Energy',metaux:'Metals and ores',alimentation:'Food and fertilisers',matieres:'Raw materials',manufactures:'Manufactured goods',dechets:'Waste'}
 :{energie:'Énergie',metaux:'Métaux et minerais',alimentation:'Alimentation et engrais',matieres:'Matières premières',manufactures:'Biens manufacturés',dechets:'Déchets'};
const QL={publié:LG('publié','published'),converti:LG('converti','converted'),estimé:LG('estimé','estimated'),extrapolé:LG('extrapolé','extrapolated')};
for(const p of OV(CSV(tPts),ePts,'id')){W[p.id]=[+p.lon,+p.lat];if(p.point_de_passage==='oui'){CP[p.id]=p.nom;CPT[p.id]=p.description;}}
for(const s of OV(CSV(tSrc),eSrc,'id'))S[s.id]=[s.titre,s.url];
for(const u of CSV(tUn))U[u.unite]={m:u.mesure,k:+u.facteur};for(const u of eUn)UA[u.unite]=u.affiche;const ua=u=>UA[u]||u;
const Z={};for(const z of CSV(tZones))Z[z.nom]=z.pays.split(/\s+/).filter(Boolean);const ZN={};for(const z of eZo)ZN[z.nom]=z.en;
const F=OV(CSV(tFl),eFl,'id').map(x=>({id:x.id,pa:Z[x.origine]||[],pb:Z[x.destination]||[],c:x.produit,a:ZN[x.origine]||x.origine,b:ZN[x.destination]||x.destination,v:+x.valeur,u:x.unite,ms:U[x.unite]?.m,mt:+x.valeur*(U[x.unite]?.k??NaN),tr:x.transport.split(/\s+/).filter(Boolean),y:x.annee,q:x.qualite==='publié'?'':QL[x.qualite]||x.qualite,qm:x.methode,m:x.mode,r:x.route.split(/\s+/).filter(Boolean),s:x.sources.split(/\s+/).filter(Boolean),t:x.explication}))
 .filter(f=>{const ok=C[f.c]&&MES[f.ms]&&isFinite(f.mt)&&f.tr.length&&f.tr.every(k=>TR[k])&&f.r.length>1&&f.r.every(k=>W[k])&&f.s.every(k=>S[k]);if(!ok)console.warn('Flux ignoré (données incomplètes) :',f.id);return ok;});
/* infrastructures : câbles, ports, canaux, chantiers de démolition. Une couche à part : ce ne sont pas des flux de marchandises */
const TY=ISEN?{cable:{n:'Submarine cables',t:'Submarine data cable'},port:{n:'Major ports',t:'Container port'},canal:{n:'Canals',t:'Canal'},demolition:{n:'Ship breaking',t:'Ship-breaking yard'}}
 :{cable:{n:'Câbles sous-marins',t:'Câble sous-marin de données'},port:{n:'Grands ports',t:'Port à conteneurs'},canal:{n:'Canaux',t:'Canal'},demolition:{n:'Démolition navale',t:'Chantier de démolition navale'}};
const INF=OV(CSV(tInf),eInf,'id').filter(x=>x.id&&TY[x.type]).map(x=>({id:x.id,ty:x.type,n:x.nom,ll:x.type==='canal'?W[x.passage]:x.lon!==''?[+x.lon,+x.lat]:null,tr:x.trace.split(/\s+/).filter(Boolean).map(t=>t.split('/').map(Number)),cp:x.passage,v:x.valeur===''?null:+x.valeur,u:x.unite,y:x.annee,s:x.sources.split(/\s+/).filter(k=>S[k]),t:x.explication}))
 .filter(x=>x.ty==='cable'?x.tr.length>1:!!x.ll);
const infOn=new Set();
const nv=x=>x.toLocaleString(LOC,{maximumFractionDigits:2});
const nf=(x,d)=>x.toLocaleString(LOC,{maximumFractionDigits:d??(x<1?2:x<10?1:0)});
/* réseau routier européen (data/routes.csv, Eurostat road_go_ia_rc) : une ligne fine par paire de pays et par sens,
   tracée entre deux centres routiers (data/centres_routiers.csv) et légèrement courbée à droite pour séparer l'aller du retour */
const [tRt,tCr]=await Promise.all([get('data/routes.csv'),get('data/centres_routiers.csv')]).catch(e=>{console.warn(e);return['origine\n','iso3\n']});
const NP={};const EN={NLD:'aux',PRT:'au',LUX:'au',GBR:'au',DNK:'au',LIE:'au',MNE:'au',XKX:'au',BLR:'au',GIB:'à',MCO:'à',MLT:'à',CYP:'à',SMR:'à',AND:'en'},en=(i,n)=>`${EN[i]||'en'} ${n}`,dV=n=>/^[AEIOUYÉÈÊÎÔH]/i.test(n)?`d’${n}`:`de ${n}`;const DN=ISEN&&Intl.DisplayNames?new Intl.DisplayNames(['en'],{type:'region'}):null,pn=p=>{if(DN&&p.iso2)try{const n=DN.of(p.iso2);if(n&&n!==p.iso2)return n;}catch(e){}return p.nom;};
for(const p of CSV(tPays))NP[p.iso3]=pn(p);const CR={};for(const c of OV(CSV(tCr),eCr,'iso3'))CR[c.iso3]=c;
const RT=CSV(tRt).filter(x=>CR[x.origine]&&CR[x.destination]&&+x.kt>0&&S[x.source]).sort((a,b)=>b.kt-a.kt);
const RKT=Object.fromEntries(RT.map(x=>[x.origine+x.destination,+x.kt]));
RT.forEach((x,n)=>{const o=x.origine,d=x.destination,A=CR[o],B=CR[d],ax=+A.lon,ay=+A.lat,bx=+B.lon,by=+B.lat,L=Math.hypot(bx-ax,by-ay)||1,h=Math.min(.12*L,1.2);
 for(const[k,c]of[[o,A],[d,B]])W['R'+k]??=[+c.lon,+c.lat];
 const mid=[];for(const t of[.25,.5,.75]){const b=4*t*(1-t)*h;mid.push('R'+o+d+t);W['R'+o+d+t]=[ax+(bx-ax)*t+(by-ay)/L*b,ay+(by-ay)*t-(bx-ax)/L*b];}
 const mt=x.kt/1000,ret=RKT[d+o],a=NP[o]||o,b=NP[d]||d;
 const va=A.ville.split(' (')[0],vb=B.ville.split(' (')[0];
 F.push({id:`route-${o}-${d}`.toLowerCase(),rt:1,pa:[o],pb:[d],c:'frontiere',a,b,v:mt,u:'Mt',ms:'tonnage',mt,tr:['camion'],y:x.annee,q:'',qm:'',m:ISEN?`Trucks, from ${va} to ${vb} (schematic line between two road hubs)`:`Camions, ${dV(A.ville.split(' (')[0])} à ${B.ville.split(' (')[0]} (tracé schématique entre deux centres routiers)`,r:['R'+o,...mid,'R'+d],s:[x.source],
  t:ISEN?`Goods loaded onto a truck in ${a} and unloaded in ${b} in ${x.annee}, all goods combined: ${nf(mt,mt<1?2:1)} million tonnes, the ${n+1}${['th','st','nd','rd'][(n+1)%100>10&&(n+1)%100<14?0:Math.min((n+1)%10,4)%4]||'th'} largest international road link in Europe out of the ${RT.length} on the map.${ret?` In the other direction: ${nf(ret/1000,ret<1000?2:1)} Mt.`:''} Each European country reports what its own trucks carry, wherever they drive, so the figure adds up trucks from every country (German, Polish, Lithuanian…). Trucks registered outside the EU, Norway and Switzerland (Turkish, Ukrainian, British…) are not included.`:`Marchandises chargées sur un camion ${en(o,a)} et déchargées ${en(d,b)} en ${x.annee}, toutes marchandises confondues : ${nf(mt,mt<1?2:1)} millions de tonnes, ${n+1}e liaison routière internationale d’Europe sur les ${RT.length} de la carte.${ret?` Dans l’autre sens : ${nf(ret/1000,ret<1000?2:1)} Mt.`:''} Chaque pays européen déclare ce que transportent ses propres camions, où qu’ils roulent : le chiffre additionne donc les camions de tous les pays (allemands, polonais, lituaniens…). Les camions immatriculés hors de l’UE, de la Norvège et de la Suisse (turcs, ukrainiens, britanniques…) n’y sont pas.`});});
const esc=s=>String(s).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const cv=c=>`var(--${c})`;
const $=id=>document.getElementById(id);
let filt='tous',tfilt='tous',colorBy='produit',showCP=true,sel=null,view={k:1,x:0,y:0},dims={W:0,H:0},cb={x0:0,x1:0,y0:0,y1:0};
const fig=$('fig'),svg=$('map'),panel=$('panel'),tip=$('tip');

/* finding */
const oilSum=F.filter(f=>f.c==='petrole'&&f.ms==='tonnage').reduce((a,f)=>a+f.mt,0),nOil=F.filter(f=>f.c==='petrole').length,fe=F.find(f=>f.id==='au-cn-fer');
const nR=F.filter(f=>f.rt).length,nM=F.length-nR;
$('th2').textContent=ISEN?`The ${nM} major flows${nR?` and ${nR} road links`:''}, with their sources`:`Les ${nM} grands flux${nR?` et ${nR} liaisons routières`:''}, avec leurs sources`;
const bd=F.find(f=>f.id==='bd-eu-vetements');
if(fe&&ISEN)$('lede').innerHTML=`By weight, Australian iron ore shipped to China alone (<b>≈ ${nf(fe.mt)} Mt/yr</b>) ${fe.mt>=oilSum?'outweighs':`amounts to ${Math.round(fe.mt/oilSum*100)}% of`} all ${nOil} crude oil flows on this map combined (<b>≈ ${nf(oilSum)} Mt</b>)${bd?`, while clothing from Bangladesh to Europe weighs only 1.2 Mt for <b>$${nf(bd.mt)} bn</b>`:''}. ${nM} major flows${nR?` and ${nR} road links between European countries`:''}, measured and sourced, drawn along their real routes: click a line or a strait, filter by product or by mode of transport.`;
else if(fe)$('lede').innerHTML=`En tonnage, le seul minerai de fer australien vers la Chine (<b>≈ ${nf(fe.mt)} Mt/an</b>) ${fe.mt>=oilSum?'pèse plus que':`pèse à lui seul ${Math.round(fe.mt/oilSum*100)} % du tonnage de`} l’ensemble des ${nOil} flux de pétrole brut de cette carte (<b>≈ ${nf(oilSum)} Mt</b>)${bd?`, alors que les vêtements du Bangladesh vers l’Europe ne pèsent que 1,2 Mt pour <b>${nf(bd.mt)} Md$</b>`:''}. ${nM} grands flux${nR?` et ${nR} liaisons routières entre pays européens`:''}, chiffrés et sourcés, tracés sur leurs routes réelles : cliquez sur une ligne ou un détroit, filtrez par produit ou par mode de transport.`;

/* chips */
const chip=(f,lab,c)=>`<button class="chip" data-f="${f}" aria-pressed="${f==='tous'}"${c?` style="--c:${c}"><i></i>`:'>'}${lab}</button>`;
const usedTr=Object.keys(TR).filter(k=>F.some(f=>f.tr.includes(k)));
$('chips').innerHTML=`<div class="grp" role="group" aria-label="${LG('Filtrer par produit','Filter by product')}"><span class="lab">${LG('Produits','Products')}</span><div class="opts cats"><div class="crow">${chip('tous',LG('Tout','All'))}</div>${Object.entries(CAT).filter(([ck])=>Object.values(C).some(o=>o.cat===ck)).map(([ck,cn])=>`<div class="crow">${chip('cat:'+ck,cn).replace('class="chip"','class="chip cat"')}${Object.entries(C).filter(([,o])=>o.cat===ck).map(([k,o])=>chip(k,esc(o.n.split(' (')[0]),cv(k))).join('')}</div>`).join('')}</div></div>`;
$('modes').innerHTML=`<div class="grp" role="group" aria-label="${LG('Filtrer par mode de transport','Filter by mode of transport')}"><span class="lab">Transport</span><div class="opts"><button class="chip" data-t="tous" aria-pressed="true">${LG('Tous','All')}</button>${usedTr.map(k=>`<button class="chip" data-t="${k}" aria-pressed="false" style="--c:${cv('t-'+k)}"><i></i>${esc(TR[k].n.split(' (')[0])}</button>`).join('')}</div></div><div class="grp"><span class="lab">${LG('Affichage','Display')}</span><div class="opts"><span class="sub">${LG('Couleur des flux','Colour flows')}</span><div class="seg" role="group" aria-label="${LG('Colorer les flux par','Colour flows by')}"><button data-col="produit" aria-pressed="true">${LG('par produit','by product')}</button><button data-col="transport" aria-pressed="false">${LG('par transport','by transport')}</button></div><label class="tog"><input type="checkbox" id="cpt" checked> ${LG('Points de passage','Chokepoints')}</label></div></div>`;
const setF=v=>{filt=v;document.querySelectorAll('[data-f]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.f===v));};
const setT=v=>{tfilt=v;document.querySelectorAll('[data-t]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.t===v));};
const setCol=v=>{colorBy=v;document.querySelectorAll('[data-col]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.col===v));};
$('chips').addEventListener('click',e=>{const b=e.target.closest('[data-f]');if(!b)return;setF(b.dataset.f);if(sel&&sel.f&&!vis(sel.f))sel=null;render();});
$('modes').addEventListener('click',e=>{const b=e.target.closest('[data-t]'),c=e.target.closest('[data-col]');if(b){setT(b.dataset.t);if(b.dataset.t!=='tous')setCol('transport');if(sel&&sel.f&&!vis(sel.f))sel=null;render();}else if(c){setCol(c.dataset.col);render();}});
$('cpt').addEventListener('change',e=>{showCP=e.target.checked;render();});
const usedTy=Object.keys(TY).filter(t=>INF.some(x=>x.ty===t));
if(usedTy.length)$('infra').innerHTML=`<div class="grp" role="group" aria-label="${LG('Afficher les infrastructures','Show infrastructure')}"><span class="lab">${LG('Infrastructures','Infrastructure')}</span><div class="opts">${usedTy.map(t=>`<button class="chip" data-ty="${t}" aria-pressed="false" style="--c:var(--inf-${t})"><i class="ti-${t}"></i>${TY[t].n}</button>`).join('')}</div></div>`;
$('infra').addEventListener('click',e=>{const b=e.target.closest('[data-ty]');if(!b)return;const t=b.dataset.ty,on=!infOn.has(t);on?infOn.add(t):infOn.delete(t);b.setAttribute('aria-pressed',on);if(!on&&sel&&sel.inf&&INF.find(x=>x.id===sel.inf)?.ty===t)sel=null;render();});

/* projection: Natural Earth I */
const D=Math.PI/180;
const ne=(lon,lat)=>{const l=lon*D,p=lat*D,p2=p*p,p4=p2*p2;return[l*(0.8707-0.131979*p2+p4*(-0.013791+p4*(0.003971*p2-0.001529*p4))),p*(1.007226+p2*(0.015085+p4*(-0.044475+0.028874*p2-0.005916*p4)))]};
const XM=ne(180,0)[0],YT=ne(0,84)[1],YB=ne(0,-58)[1];
let sc=1;
const P=(lon,lat)=>{const q=ne(lon,lat);return[(q[0]+XM)*sc,(YT-q[1])*sc]};

/* route geometry: densify with unwrapped longitudes, split at the antimeridian */
function routeParts(pts){const out=[];let cur=[],prevLon=null;
 for(let i=0;i<pts.length-1;i++){let[a0,a1]=pts[i],[b0,b1]=pts[i+1];let d=b0-a0;if(d>180)d-=360;if(d<-180)d+=360;const n=Math.max(2,Math.ceil(Math.hypot(d,b1-a1)/2));
  for(let j=(i?1:0);j<=n;j++){let lon=a0+d*j/n,lat=a1+(b1-a1)*j/n;if(lon>180)lon-=360;if(lon<-180)lon+=360;
   if(prevLon!==null&&Math.abs(lon-prevLon)>180){const edge=prevLon>0?180:-180;cur.push(P(edge,lat));out.push(cur);cur=[P(-edge,lat)];}
   cur.push(P(lon,lat));prevLon=lon;}}
 out.push(cur);return out;}
const dPath=parts=>parts.map(p=>'M'+p.map(q=>q[0].toFixed(1)+','+q[1].toFixed(1)).join('L')).join('');
const width=f=>1.2+0.48*Math.sqrt(f.mt*MES[f.ms].k);
const visP=f=>filt==='tous'||f.c===filt||filt==='cat:'+C[f.c].cat;
const visT=f=>tfilt==='tous'||f.tr.includes(tfilt);
const vis=f=>visP(f)&&visT(f);
const col=f=>colorBy==='transport'?cv('t-'+(tfilt!=='tous'&&f.tr.includes(tfilt)?tfilt:f.tr[0])):cv(f.c);
const qty=f=>`${nf(f.mt)} ${MES[f.ms].s}`;
const sumBy=list=>{const o={};for(const f of list)o[f.ms]=(o[f.ms]||0)+f.mt;return Object.keys(MES).filter(m=>o[m]).map(m=>`${nf(o[m])} ${MES[m].u}`);};
const through=k=>F.filter(f=>f.r.includes(k));

function draw(){
 if(!world)return;const Wd=fig.clientWidth,Hd=fig.clientHeight;if(!Wd)return;
 const s0=Wd/(2*XM),s1=Hd/(YT-YB),cover=Wd<600;sc=cover?s1:Math.min(s0,s1);dims={W:Wd,H:Hd};
 const ox=cover?0:(Wd-2*XM*sc)/2,oy=(Hd-(YT-YB)*sc)/2;cb={x0:ox,x1:ox+2*XM*sc,y0:oy,y1:oy+(YT-YB)*sc};
 let land='';for(const c of world){let d='';for(const ring of c.r){d+='M'+ring.map(([x,y])=>{const q=P(x,Math.max(-58,Math.min(84,y)));return q[0].toFixed(1)+','+q[1].toFixed(1)}).join('L')+'Z';}land+=`<path class="land" data-iso="${c.i==='-99'?'XKX':c.i}" vector-effect="non-scaling-stroke" fill-rule="evenodd" d="${d}"/>`;}
 let grat='';for(let lon=-180;lon<=180;lon+=30){const pts=[];for(let lat=-58;lat<=84;lat+=4)pts.push(P(lon,lat));grat+='M'+pts.map(q=>q[0].toFixed(1)+','+q[1].toFixed(1)).join('L');}
 for(let lat=-30;lat<=60;lat+=30){const pts=[];for(let lon=-180;lon<=180;lon+=5)pts.push(P(lon,lat));grat+='M'+pts.map(q=>q[0].toFixed(1)+','+q[1].toFixed(1)).join('L');}
 for(const f of F)f.d=dPath(routeParts(f.r.map(k=>W[k])));for(const x of INF)if(x.ty==='cable')x.d=dPath(routeParts(x.tr));
 view={k:1,x:cover?Wd/2-(ox+P(62,0)[0]):0,y:0};clamp();
 svg.setAttribute('viewBox',`0 0 ${Wd} ${Hd}`);
 org={x:ox,y:oy};sizeDots(Wd,Hd);
 svg.innerHTML=`<g id="vp"><g transform="translate(${ox},${oy})"><path class="grat" vector-effect="non-scaling-stroke" d="${grat}"/><g id="land">${land}</g><g id="cables"></g><g id="flows"></g><g id="arcs"></g><g id="infpts"></g><g id="cps"></g></g></g>`;
 render();}

/* les petits points qui défilent le long des flux, dessinés sur un canvas posé sur la carte.
   En SVG, chaque déplacement des points obligeait le navigateur à redessiner toute la carte (pays, centaines de lignes) :
   c'était la principale cause de lenteur. Ici seuls les points sont redessinés, environ 12 fois par seconde,
   et rien du tout quand la carte n'est pas à l'écran, que l'onglet est caché ou que l'utilisateur préfère moins d'animations. */
let org={x:0,y:0},DOTS=[],dotOff=0,dotT=0,dotRaf=0;
const dcv=document.createElement('canvas');dcv.className='dots';dcv.setAttribute('aria-hidden','true');fig.append(dcv);
const dcx=dcv.getContext('2d'),RM=matchMedia('(prefers-reduced-motion: reduce)');
const PC=new Map(),p2d=d=>{let p=PC.get(d);if(!p){p=new Path2D(d);PC.set(d,p);}return p;};
const probe=document.createElement('i');probe.hidden=true;document.body.append(probe);let CC={};
const rgb=c=>CC[c]??=(probe.style.color=c,getComputedStyle(probe).color);
for(const q of['(prefers-color-scheme: dark)','(prefers-reduced-motion: reduce)'])matchMedia(q).addEventListener?.('change',()=>{CC={};setDots(DOTS.src||[]);});
new MutationObserver(()=>{CC={};setDots(DOTS.src||[]);}).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
function sizeDots(Wd,Hd){PC.clear();const r=devicePixelRatio||1;dcv.width=Math.round(Wd*r);dcv.height=Math.round(Hd*r);}
function setDots(list){DOTS=RM.matches?[]:list.map(o=>({p:p2d(o.d),c:rgb(o.c),w:o.w}));DOTS.src=list;paintDots();loopDots();}
/* pendant qu'on fait glisser la carte, le canvas est simplement décalé (sans redessin) ; pv = position au dernier dessin */
let pv={x:0,y:0};
function paintDots(){const r=devicePixelRatio||1,k=view.k;pv={x:view.x,y:view.y};dcv.style.transform='';dcx.setTransform(1,0,0,1,0,0);dcx.clearRect(0,0,dcv.width,dcv.height);if(!DOTS.length)return;
 dcx.setTransform(r*k,0,0,r*k,r*(view.x+k*org.x),r*(view.y+k*org.y));dcx.lineCap='round';dcx.globalAlpha=.9;
 dcx.setLineDash([1/k,9/k]);dcx.lineDashOffset=-dotOff/k;for(const o of DOTS){dcx.strokeStyle=o.c;dcx.lineWidth=o.w/k;dcx.stroke(o.p);}
 /* le rond du pays choisi est redessiné par-dessus les points, comme dans le SVG */
 if(pays&&PAYS[pays]?.ll&&!sel){const[x,y]=P(...PAYS[pays].ll);dcx.setLineDash([]);dcx.globalAlpha=1;dcx.beginPath();dcx.arc(x,y,7/k,0,2*Math.PI);dcx.fillStyle=rgb('var(--imp)');dcx.fill();dcx.lineWidth=2.5/k;dcx.strokeStyle=rgb('var(--bg)');dcx.stroke();}}
function loopDots(){if(dotRaf||!DOTS.length)return;dotRaf=requestAnimationFrame(function tick(t){dotRaf=0;
 if(!DOTS.length||fig.classList.contains('still')||document.hidden)return;
 if(!fig.classList.contains('drag')&&t-dotT>=90){dotT=t;dotOff=(dotOff+20/12)%10;paintDots();}dotRaf=requestAnimationFrame(tick);});}
document.addEventListener('visibilitychange',loopDots);

/* ne remplace le contenu d'un calque que s'il a changé : le navigateur n'a alors rien à reconstruire (curseur d'années, panneau, partage…) */
function setHTML(el,h){if(el._h!==h){el._h=h;el.innerHTML=h;}}
function render(){
 if(!world)return;const g=$('flows');if(!g)return;const k=view.k;
 const list=F.filter(f=>vis(f)&&(!pays||touch(f))).sort((a,b)=>width(b)-width(a));
 const on=f=>sel&&((sel.f&&sel.f===f)||(sel.cp&&f.r.includes(sel.cp)));
 const dots=[];
 setHTML(g,list.map(f=>{const w=width(f),end=P(...W[f.r[f.r.length-1]]),o=on(f)?' on':'',c=col(f),val=f.ms==='valeur';
  return `<path class="fl ${f.ms}${f.rt?' rt':''}${o}" d="${f.d}" stroke="${c}" stroke-width="${w}" vector-effect="non-scaling-stroke"/>`+
  (val?`<path class="fl hollow${o}" d="${f.d}" stroke="var(--bg)" stroke-width="${Math.max(1,w-4)}" vector-effect="non-scaling-stroke"/>`:'')+
  ((f.rt&&f.mt<2&&!o)||(sel?!o:pays)?'':(dots.push({d:f.d,c:val?c:'var(--bg)',w:Math.max(1,w*.35)}),''))+
  (f.rt?'':`<circle class="dest" cx="${end[0]}" cy="${end[1]}" r="${(w/2+1.5)/k}" fill="${c}" stroke-width="${1.5/k}"/>`)+
  `<path class="hit" data-id="${f.id}" d="${f.d}" vector-effect="non-scaling-stroke"/>`}).join(''));
 svg.classList.toggle('sel',!!sel);svg.classList.toggle('paysmode',!!pays);
 setHTML($('arcs'),pays&&PAYS[pays]?.ll?arcsSVG(k,sel?null:dots):(ARCS=[],''));setDots(dots);landClasses();renderPaysTable();
 renderInfra(k);
 const cg=$('cps');
 setHTML(cg,showCP&&!pays?Object.keys(CP).filter(c=>through(c).some(vis)).map(c=>{const[x,y]=P(...W[c]);const right=!['MAL','LOM','BAB','GIB'].includes(c),dy={SUE:-6,ORM:16,BOS:-4}[c]??4;
  return `<g class="cp${sel&&sel.cp===c?' on':''}" data-cp="${c}"><circle cx="${x}" cy="${y}" r="${6/k}" stroke-width="${2.5/k}"/><text x="${x+(right?10:-10)/k}" y="${y+dy/k}" font-size="${13/k}" stroke-width="${3.5/k}" text-anchor="${right?'start':'end'}">${esc(CP[c])}</text></g>`}).join(''):'');
 const vp=$('vp');vp.setAttribute('transform',`translate(${view.x},${view.y}) scale(${k})`);
 fig.classList.toggle('zoomed',k>1.01);
 renderPanel(list);syncHash();}

function renderInfra(k){const on=x=>infOn.has(x.ty),is=x=>sel&&sel.inf===x.id?' on':'';
 setHTML($('cables'),INF.filter(x=>x.ty==='cable'&&on(x)).map(x=>`<path class="cab${is(x)}" d="${x.d}" vector-effect="non-scaling-stroke"/><path class="hit" data-inf="${x.id}" d="${x.d}" vector-effect="non-scaling-stroke"/>`).join(''));
 const mxp=Math.max(1,...INF.filter(x=>x.ty==='port').map(x=>x.v||0));
 setHTML($('infpts'),INF.filter(x=>x.ty!=='cable'&&on(x)).map(x=>{const[cx,cy]=P(...x.ll);
  if(x.ty==='port'){const r=(3+9*Math.sqrt((x.v||0)/mxp))/k;return `<circle class="port${is(x)}" data-inf="${x.id}" cx="${cx}" cy="${cy}" r="${r}" stroke-width="${1.5/k}"/>`;}
  if(x.ty==='canal'){const r=9/k;return `<path class="canal${sel&&sel.cp===x.cp?' on':''}" data-inf="${x.id}" d="M${cx},${cy-r}L${cx+r},${cy}L${cx},${cy+r}L${cx-r},${cy}Z" stroke-width="${2/k}"/>`;}
  const r=6/k;return `<rect class="demo${is(x)}" data-inf="${x.id}" x="${cx-r}" y="${cy-r}" width="${2*r}" height="${2*r}" stroke-width="${1.5/k}"/>`;}).join(''));}
const infVal=x=>x.v==null?'':`${nf(x.v,x.v<100?2:0)} ${esc(ua(x.u))}`;
const infSub=x=>ISEN?(x.ty==='cable'?`${x.v!=null?'design capacity · ':''}in service since ${esc(x.y)}`:x.ty==='port'?`containers handled in ${esc(x.y)}`:x.ty==='canal'?`ship transits · ${esc(x.y)}`:`ships broken up in ${esc(x.y)}`)
 :x.ty==='cable'?`${x.v!=null?'capacité théorique · ':''}en service depuis ${esc(x.y)}`:x.ty==='port'?`conteneurs manutentionnés en ${esc(x.y)}`:x.ty==='canal'?`passages de navires · ${esc(x.y)}`:`navires démolis en ${esc(x.y)}`;
const infSrc=x=>x.s.map(k=>`<li><a href="${esc(S[k][1])}" target="_blank" rel="noopener">${esc(S[k][0])}</a></li>`).join('');
function infList(){if(!infOn.size)return '';return `<h4>${LG('Infrastructures','Infrastructure')}</h4><div class="sub">${LG('Des équipements fixes, pas des flux : leur taille ne se compare pas à celle des lignes.','Fixed facilities, not flows: their size cannot be compared with the lines.')}</div>`+[...infOn].map(ty=>{const l=INF.filter(x=>x.ty===ty).sort((a,b)=>(b.v||0)-(a.v||0)),mx=Math.max(1,...l.map(x=>x.v||0));
 return `<div class="sub mh">${TY[ty].n}</div><div class="rows">`+l.map(x=>`<button class="row" data-inf="${x.id}" style="--c:var(--inf-${ty})"><span>${esc(x.n)}</span><span class="v">${infVal(x)}</span>${ty==='cable'?'':`<span class="tr"><span style="width:${((x.v||0)/mx*100).toFixed(1)}%"></span></span>`}</button>`).join('')+`</div>`;}).join('');}
/* barres : une échelle par mesure, jamais de tonnes comparées à des dollars */
function bars(list){return Object.keys(MES).map(m=>{const l=list.filter(f=>f.ms===m);if(!l.length)return'';const mx=Math.max(...l.map(f=>f.mt));
 return `<div class="sub mh">${MES[m].n} (${MES[m].u})</div><div class="rows">`+l.slice(0,30).map(f=>`<button class="row" data-id="${f.id}" style="--c:${col(f)}"><span>${esc(f.a)} → ${esc(f.b)}</span><span class="v">${qty(f)}</span><span class="tr"><span style="width:${(f.mt/mx*100).toFixed(1)}%"></span></span></button>`).join('')+`</div>`+(l.length>30?`<div class="sub">${LG(`… et ${l.length-30} flux plus petits, visibles sur la carte (survolez une ligne).`,`… and ${l.length-30} smaller flows, visible on the map (hover over a line).`)}</div>`:'');}).join('');}
/* poids de chaque mode de transport : un flux qui combine deux modes compte dans chacun */
function modeBars(list){return Object.keys(MES).map(m=>{const l=list.filter(f=>f.ms===m);if(!l.length)return'';
 const t=usedTr.map(k=>[k,l.filter(f=>f.tr.includes(k)).reduce((a,f)=>a+f.mt,0)]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);const mx=t[0][1];
 return `<div class="sub mh">${MES[m].n} (${MES[m].u})</div><div class="rows">`+t.map(([k,v])=>`<button class="row" data-mode="${k}" style="--c:${cv('t-'+k)}"><span>${esc(TR[k].n)}</span><span class="v">${nf(v)} ${MES[m].s}</span><span class="tr"><span style="width:${(v/mx*100).toFixed(1)}%"></span></span></button>`).join('')+`</div>`;}).join('');}
const trTags=f=>f.tr.map(k=>`<span class="tag" style="--c:${cv('t-'+k)}"><i></i>${esc(TR[k].n)}</span>`).join(' ');
function srcs(f){return f.s.map(k=>`<li><a href="${esc(S[k][1])}" target="_blank" rel="noopener">${esc(S[k][0])}</a></li>`).join('');}
function renderPanel(list){
 if(sel&&sel.inf){const x=INF.find(i=>i.id===sel.inf);
  panel.innerHTML=`<button class="back" data-back>${LG('← Tous les flux','← All flows')}</button><div class="tag" style="--c:var(--inf-${x.ty})"><i></i>${TY[x.ty].t}</div><h3>${esc(x.n)}</h3>${x.v!=null?`<div class="big">${infVal(x)}</div>`:''}<div class="sub">${infSub(x)}</div><p>${esc(x.t)}</p>${x.ty==='cable'?`<p class="sub">${LG('Tracé schématique. Environ 600 câbles sous-marins sont en service dans le monde ; ils portent plus de 99 % du trafic de données entre continents, loin devant les satellites.','Schematic route. About 600 submarine cables are in service worldwide; they carry over 99% of intercontinental data traffic, far ahead of satellites.')}</p>`:''}<div class="sub">Sources</div><ul>${infSrc(x)}${x.ty==='cable'?infSrc({s:['tgNb','tg99'].filter(k=>S[k]&&!x.s.includes(k))}):''}</ul>`;return;}
 if(sel&&sel.f){const f=sel.f;const cps=f.r.filter(k=>CP[k]);
  panel.innerHTML=`<button class="back" data-back>${LG('← Tous les flux','← All flows')}</button><div class="tag" style="--c:${cv(f.c)}"><i></i>${C[f.c].n} · ${CAT[C[f.c].cat]}</div><h3>${esc(f.a)} → ${esc(f.b)}</h3>
  <div class="big">${nv(f.v)} ${esc(ua(f.u))}</div><div class="sub">${f.ms==='tonnage'?`≈ ${nf(f.mt)} ${MES.tonnage.u}`:f.ms==='valeur'?LG('valeur par an, pas un tonnage','value per year, not weight'):f.ms==='puissance'?LG('puissance de panneaux par an, pas un tonnage','panel capacity per year, not weight'):f.ms==='energie'?LG('électricité par an, pas un tonnage','electricity per year, not weight'):LG('conteneurs par an','containers per year')} · ${esc(f.y)}${f.q?` <span class="q e" title="${esc(f.qm)}">${esc(f.q)}</span>`:` <span class="q">${QL['publié']}</span>`}</div>
  ${f.qm?`<div class="sub" style="margin-top:4px">${esc(f.qm)}</div>`:''}
  <div class="sub" style="margin-top:12px">${LG('Transport : ','Transport: ')}${esc(f.m)}</div><div class="trs">${trTags(f)}</div>
  <p>${esc(f.t)}</p>${cps.length?`<div class="sub">${LG('Passe par','Goes through')}</div><div class="pass">${cps.map(c=>`<button data-cp="${c}">${esc(CP[c])}</button>`).join('')}</div>`:''}
  <div class="sub">Sources</div><ul>${srcs(f)}</ul>`;return;}
 if(sel&&sel.cp){const c=sel.cp,fl=through(c).sort((a,b)=>width(b)-width(a));
  panel.innerHTML=`<button class="back" data-back>${LG('← Tous les flux','← All flows')}</button><div class="tag" style="--c:var(--pt)"><i></i>${LG('Point de passage','Chokepoint')}</div><h3>${esc(CP[c])}</h3><p>${esc(CPT[c])}</p>${INF.filter(x=>x.ty==='canal'&&x.cp===c).map(x=>`<div class="big">${infVal(x)}</div><div class="sub">${infSub(x)}</div><p>${esc(x.t)}</p><div class="sub">Sources</div><ul>${infSrc(x)}</ul><h4>${LG('Les flux de cette carte','Flows on this map')}</h4>`).join('')}
  <div class="big">${sumBy(fl).join('<br>')}</div><div class="sub">${LG(`pour les ${fl.length} flux de cette carte qui y passent (une partie seulement du trafic réel)`,`for the ${fl.length} flows on this map that pass through it (only part of the real traffic)`)}</div>${bars(fl)}`;return;}
 if(pays)return renderPays(list);
 const fn=filt==='tous'?LG('Tous produits','All products'):filt.startsWith('cat:')?CAT[filt.slice(4)]:C[filt].n,tn=tfilt==='tous'?'':' · '+TR[tfilt].n;
 if(!list.length){panel.innerHTML=`<div class="sub">${esc(fn+tn)}</div><p>${LG('Aucun flux de cette carte ne correspond à ce filtre.','No flow on this map matches this filter.')}</p>${infList()}`;return;}
 const tot=sumBy(list);
 panel.innerHTML=`<div class="sub">${esc(fn+tn)} · ${list.length} ${LG('flux','flows')}</div><div class="big tot">${tot.join('<br>')}</div><div class="sub">${LG('cumul des flux affichés ; tonnes, dollars, conteneurs, gigawatts et TWh ne s’additionnent pas','total of the flows shown; tonnes, dollars, containers, gigawatts and TWh are never added together')}</div>
 <h4>${LG('Par mode de transport','By mode of transport')}</h4><div class="sub">${LG('Cliquez pour filtrer. Un flux qui combine deux modes compte dans chacun.','Click to filter. A flow that combines two modes counts in each.')}</div>${modeBars(list)}
 <h4>${LG('Flux, du plus gros au plus petit','Flows, largest to smallest')}</h4>${bars(list)}${infList()}`;}

/* ---- Mon pays : ce qui entre et ce qui sort d'un pays ---- */
const PAYS={};for(const p of CSV(tPays))PAYS[p.iso3]={n:pn(p),i2:p.iso2,ll:p.lon!==''?[+p.lon,+p.lat]:null};
const BIENS={};for(const b of OV(CSV(tBiens),eBi,'code')){BIENS[b.code]={n:b.nom,g:b.groupe,t:b.explication,p:C[b.produit]?b.produit:''};if(!BIENS[b.code].p&&b.couleur_clair)css('b-'+b.code,b.couleur_clair,b.couleur_sombre||b.couleur_clair);}
/* couleur d'un produit suivi : celle du produit de la carte (produits.csv) s'il existe, sinon la sienne (biens.csv) */
const bcol=c=>BIENS[c].p?cv(BIENS[c].p):`var(--b-${c},var(--imp))`;
const GCAT={energie:'energie',alimentation:'alimentation',metaux:'metaux',industrie:'manufactures'};
const bvis=c=>{const b=BIENS[c];if(filt==='tous'||(b.p&&filt===b.p))return true;return filt==='cat:'+(b.p?C[b.p].cat:GCAT[b.g]);};
const GRP=ISEN?{energie:'Energy',alimentation:'Food',metaux:'Ores and metals',industrie:'Manufactured goods'}:{energie:'Énergie',alimentation:'Alimentation',metaux:'Minerais et métaux',industrie:'Biens manufacturés'};
const IDX={};for(const r of CSV(tIdx))if(r.pays)IDX[r.pays]={an:r.annee,imp:+r.import_total_meur,exp:+r.export_total_meur,dep:r.dependance_energetique===''?null:+r.dependance_energetique,ane:r.annee_energie,mir:r.methode==='miroir'};
const UE=new Set(Z['Union européenne']||[]);
const UNI=ISEN?{'M€':'€M','kt':'thousand tonnes','Mm3':'million m³'}:{'M€':'M€','kt':'milliers de tonnes','Mm3':'millions de m³'};
let pays=null,pdir='import',pbien=null;const PD={};
const nomP=i=>PAYS[i]?.n||i;
const de=n=>/^[AEIOUYÉÈÊÎÔH]/i.test(n)?`d’${n}`:`de ${n}`;
const eur=m=>ISEN?(m>=1000?`€${nf(m/1000,m>=1e4?0:1)}bn`:`€${nf(m,m<10?1:0)}M`):m>=1000?`${nf(m/1000,m>=1e4?0:1)} Md€`:`${nf(m,m<10?1:0)} M€`;
const touch=f=>f.pa.includes(pays)||f.pb.includes(pays);
function buildPD(rows){const d={};
 for(const r of rows){if(!BIENS[r.produit])continue;const o=d[r.produit]??={import:{},export:{},origine:{}};const x=o[r.sens]??={};
  if(r.partenaire==='MONDE'||r.partenaire==='HORS_UE')x[r.partenaire]={v:+r.valeur,u:r.unite,t:+r.tonnes,y:r.annee,s:r.source};
  else(x.p??=[]).push({i:r.partenaire,v:+r.valeur,u:r.unite,t:+r.tonnes});}
 return d;}
async function loadPays(iso){if(!IDX[iso])return null;if(!PD[iso])PD[iso]=IDX[iso].old?(await loadHist(iso))?.[IDX[iso].an]||{}:buildPD(CSV(await get(`data/pays/${iso}.csv`)));return PD[iso];}
/* ---- années passées (data/historique/, scripts/maj_historique.py) : curseur d'années et évolution ----
   pan = année choisie (null = la plus récente, celle de data/pays/) ; PDY[iso][année] = mêmes données que PD[iso] */
const HIX={};for(const r of CSV(tHix))if(r.pays&&r.annee)(HIX[r.pays]??={})[r.annee]={an:r.annee,imp:+r.import_total_meur,exp:+r.export_total_meur,dep:r.dependance_energetique===''?null:+r.dependance_energetique,ane:r.annee};
/* pays sans année récente (pas de déclaration en 2023-2024) mais avec des années passées : on montre la dernière connue */
for(const iso in HIX)if(!IDX[iso]){const y=Object.keys(HIX[iso]).sort().at(-1);IDX[iso]={...HIX[iso][y],old:1};}
let pan=null,play=null;const PDY={};
const yrs=iso=>[...new Set([...Object.keys(HIX[iso]||{}),...(IDX[iso]?[IDX[iso].an]:[])])].sort();
const curY=()=>pan&&yrs(pays).includes(pan)?pan:IDX[pays]?.an;
async function loadHist(iso){if(!HIX[iso])return null;if(!PDY[iso]){const by={};for(const r of CSV(await get(`data/historique/${iso}.csv`)))(by[r.annee]??=[]).push(r);
 PDY[iso]=Object.fromEntries(Object.entries(by).map(([y,rows])=>[y,buildPD(rows)]));}return PDY[iso];}
/* données et index de l'année choisie ; null tant que le fichier n'est pas chargé */
const dataY=y=>y===IDX[pays]?.an?PD[pays]:PDY[pays]?.[y];
const pdat=()=>pays?dataY(curY())||null:null;
const pix=()=>{const y=curY();return y===IDX[pays]?.an?IDX[pays]:HIX[pays]?.[y]||IDX[pays];};
function stopPlay(){if(play){clearInterval(play);play=null;}}
function setYear(y){if(!pays)return;pan=y===IDX[pays]?.an?null:y;render();}
/* curseur sous la carte, à côté du choix du pays ; construit une fois par pays pour ne pas casser le glissement */
function renderYears(){const el=$('yrs'),Y=pays?yrs(pays):[];if(Y.length<2){el.hidden=true;el.dataset.iso='';return;}el.hidden=false;
 if(el.dataset.iso!==pays){el.dataset.iso=pays;el.innerHTML=`<label class="lab" for="yr">${LG('Année','Year')}</label><div class="opts"><button class="chip" id="yplay"></button><input type="range" id="yr" min="0" max="${Y.length-1}" step="1" aria-valuetext=""><output id="yout" for="yr"></output><span class="sub">${LG(`de ${Y[0]} à ${Y.at(-1)} : faites glisser pour voir les flux changer`,`${Y[0]} to ${Y.at(-1)}: drag to watch the flows change`)}</span></div>`;}
 const y=curY(),i=Y.indexOf(y),r=$('yr');if(+r.value!==i)r.value=i;r.setAttribute('aria-valuetext',y);$('yout').textContent=y+(pdat()?'':' …');
 const b=$('yplay');b.textContent=play?'❚❚':'▶';b.setAttribute('aria-label',play?'Pause':LG('Faire défiler les années','Play through the years'));b.setAttribute('aria-pressed',!!play);}
$('paysbar').addEventListener('input',e=>{if(e.target.id!=='yr')return;stopPlay();setYear(yrs(pays)[+e.target.value]);});
$('paysbar').addEventListener('click',e=>{if(!e.target.closest('#yplay'))return;if(play){stopPlay();return renderYears();}
 const Y=yrs(pays);if(curY()===Y.at(-1))setYear(Y[0]);play=setInterval(()=>{const Y=yrs(pays),i=Y.indexOf(curY());if(!pays||i>=Y.length-1){stopPlay();return renderYears();}setYear(Y[i+1]);if(i+1>=Y.length-1){stopPlay();renderYears();}},1400);renderYears();});
/* évolution d'un produit : une rangée de barres par année pour le total, puis pour chaque grand partenaire (part du total) */
function evoRow(lab,Y,vals,mx,c,fmt,cy){return `<span class="n" title="${esc(lab)}">${esc(lab)}</span><span class="bs">${Y.map((y,j)=>{const v=vals[j];
 return `<button class="yb${y===cy?' on':''}" data-yr="${y}" style="--c:${c}" title="${esc(`${lab} · ${y} · ${v==null?LG('pas de donnée','no data'):fmt(v)}`)}" aria-label="${esc(`${lab}, ${y} : ${v==null?'—':fmt(v)}`)}"><span style="height:${v>0?Math.max(6,v/mx*100).toFixed(0):0}%"></span></button>`;}).join('')}</span><span class="v">${vals.at(-1)==null?'—':fmt(vals.at(-1))}</span>`;}
function evo(code){const Y=yrs(pays);if(Y.length<2)return '';if(!PDY[pays])return `<p class="sub">${LG('Chargement des années passées…','Loading past years…')}</p>`;const cy=curY(),c=bcol(code);let h='';
 for(const dir of pdir==='tous'?['import','export']:[pdir]){const per=Y.map(y=>{const d=dataY(y);return d?parts(d,code,dir):null;});if(per.filter(Boolean).length<2)continue;
  const best={};for(const pp of per)if(pp)for(const q of [...pp.p].sort((a,b)=>b.sh-a.sh).slice(0,4))if(q.i!==pays)best[q.i]=Math.max(best[q.i]||0,q.sh);
  const top=Object.keys(best).sort((a,b)=>best[b]-best[a]).slice(0,6),mxS=Math.max(...top.map(i=>best[i]),.01),orig=per.some(pp=>pp?.orig);
  h+=`<h4>${dir==='import'?LG(`Importations de ${Y[0]} à ${Y.at(-1)}`,`Imports, ${Y[0]} to ${Y.at(-1)}`):LG(`Exportations de ${Y[0]} à ${Y.at(-1)}`,`Exports, ${Y[0]} to ${Y.at(-1)}`)}</h4><div class="evo">`+
   evoRow(LG('Total (valeur)','Total (value)'),Y,per.map(pp=>pp?pp.tot:null),Math.max(...per.map(pp=>pp?.tot||0)),c,eur,cy)+
   top.map(i=>evoRow(nomP(i)+(UE.has(pays)&&UE.has(i)&&dir==='import'?' *':''),Y,per.map(pp=>pp?(pp.p.find(q=>q.i===i)?.sh??0):null),mxS,c,v=>pc(v*100),cy)).join('')+
   `<span></span><span class="ax"><span>${Y[0]}</span><span>${Y.at(-1)}</span></span><span></span></div><div class="sub">${LG(`Une barre par année. Sous le total, part de chaque pays${orig?' (pays d’origine pour l’énergie, d’après Eurostat)':''} ; en fin de ligne, la dernière année. Cliquez sur une barre pour voir cette année sur la carte. Euros de chaque année, non corrigés de l’inflation : les parts se comparent mieux que les montants.`,`One bar per year. Below the total, each country’s share${orig?' (country of origin for energy, from Eurostat)':''}; at the end of the line, the latest year. Click a bar to see that year on the map. Euros of each year, not adjusted for inflation: shares compare better than amounts.`)}</div>`;}
 return h;}
/* dans la vue du pays : dépendance énergétique et total importé, année par année */
function evoDep(){const Y=yrs(pays);if(Y.length<2)return '';const cy=curY(),ix=y=>y===IDX[pays]?.an?IDX[pays]:HIX[pays]?.[y];
 const dep=Y.map(y=>ix(y)?.dep??null),imp=Y.map(y=>ix(y)?.imp||null);
 return `<h4>${LG(`D’une année à l’autre, de ${Y[0]} à ${Y.at(-1)}`,`Year by year, ${Y[0]} to ${Y.at(-1)}`)}</h4><div class="evo">`+
  (dep.some(v=>v!=null)?evoRow(LG('Énergie importée','Imported energy'),Y,dep,Math.max(100,...dep.filter(v=>v!=null)),'var(--imp)',v=>pc(v),cy):'')+
  evoRow(LG('Importations','Total imports'),Y,imp,Math.max(...imp.filter(Boolean),1),'var(--imp)',eur,cy)+
  `<span></span><span class="ax"><span>${Y[0]}</span><span>${Y.at(-1)}</span></span><span></span></div><div class="sub">${LG('Énergie importée : part de l’énergie consommée qui vient de l’étranger (Eurostat). Importations : tous produits, en euros de chaque année. Cliquez sur une barre, ou utilisez le curseur « Année » sous la carte, pour revoir les flux de cette année. Ouvrez un produit pour voir ses fournisseurs année par année.','Imported energy: share of the energy used that comes from abroad (Eurostat). Total imports: all goods, in euros of each year. Click a bar, or use the “Year” slider below the map, to see that year’s flows. Open a product to see its suppliers year by year.')}</div>`;}
/* partenaires d'un produit dans un sens ; pour l'énergie importée, pays d'origine réels (Eurostat énergie) */
function parts(d,code,dir){const o=d[code];if(!o)return null;const x=o[dir];if(!x||!x.MONDE)return null;
 const og=dir==='import'&&o.origine?.MONDE&&o.origine.p?.length?o.origine:null;
 const tot=x.MONDE.v,src=og||x,base=src.MONDE.v;
 return {tot,hors:x.HORS_UE?.v,unit:src.MONDE.u,orig:!!og,y:x.MONDE.y,yo:og?.MONDE.y,s:og?og.MONDE.s:x.MONDE.s,
  p:(src.p||[]).map(q=>({i:q.i,sh:q.v/base,v:q.v,u:q.u,eu:og?(tot*q.v/base):q.v,ue:dir==='import'&&!og&&UE.has(pays)&&UE.has(q.i)})).filter(q=>q.sh>=.005)};}
const pc=x=>ISEN?`${nf(x,0)}%`:`${nf(x,0)} %`;
function partList(pp,n){return pp.p.slice(0,n).map(q=>`${esc(nomP(q.i))}${q.ue?'*':''} ${pc(q.sh*100)}`).join(', ');}
/* arcs : un par produit et par pays partenaire, de la couleur du produit, depuis le pays de provenance
   (en M€ ; énergie importée répartie selon les pays d'origine réels). Les 6 premiers partenaires de chaque produit,
   puis les 90 plus gros arcs (40 pour un seul produit) : au-delà, la carte devient illisible */
const NARC=90,NPART=6;
function arcData(d){const dirs=pdir==='tous'?['import','export']:[pdir];const L=[];
 for(const dir of dirs)for(const code of Object.keys(BIENS)){if(pbien?code!==pbien:!bvis(code))continue;const pp=parts(d,code,dir);if(!pp)continue;
  pp.p.filter(q=>q.i!==pays&&PAYS[q.i]?.ll).slice(0,pbien?40:NPART).forEach(q=>L.push({i:q.i,dir,code,v:q.eu,ue:q.ue,est:pp.orig}));}
 const out=L.sort((a,b)=>b.v-a.v).slice(0,pbien?40:NARC),n={};
 for(const a of out){const k=a.dir+a.i;a.j=n[k]=(n[k]??-1)+1;}
 return out;}
function arcPath(a){const[p0,p1]=[PAYS[a.i].ll,PAYS[pays].ll];let A=P(...p0),B=P(...p1);if(a.dir==='export')[A,B]=[B,A];
 const dx=B[0]-A[0],dy=B[1]-A[1],L=Math.hypot(dx,dy)||1,h=Math.min(.22*L,100)*(.55+.22*Math.min(a.j||0,6));const cx=(A[0]+B[0])/2-dy/L*h,cy=(A[1]+B[1])/2+dx/L*h;
 return `M${A[0].toFixed(1)},${A[1].toFixed(1)}Q${cx.toFixed(1)},${cy.toFixed(1)} ${B[0].toFixed(1)},${B[1].toFixed(1)}`;}
let ARCS=[];
function arcsSVG(k,dots){const d=pdat();if(!d)return '';ARCS=arcData(d);const mx=ARCS[0]?.v||1;
 /* ARCS est trié du plus gros au plus petit : les petits sont dessinés par-dessus et restent visibles */
 return ARCS.map((a,j)=>{const w=1.2+10*Math.sqrt(a.v/mx),dd=arcPath(a),c=bcol(a.code),end=a.dir==='export'?P(...PAYS[a.i].ll):null;
  return `<path class="arc${a.ue?' ue':''}" d="${dd}" stroke="${c}" stroke-width="${w.toFixed(1)}" vector-effect="non-scaling-stroke"/>${dots?(dots.push({d:dd,c:'var(--bg)',w:Math.max(1,w*.3)}),''):''}${end?`<circle class="dest" cx="${end[0]}" cy="${end[1]}" r="${(w/2+1.5)/k}" fill="${c}" stroke-width="${1.5/k}"/>`:''}<path class="hit" data-arc="${j}" d="${dd}" vector-effect="non-scaling-stroke"/>`}).join('')+
  (()=>{const[x,y]=P(...PAYS[pays].ll);return `<circle class="me" cx="${x}" cy="${y}" r="${7/k}" stroke-width="${2.5/k}"/>`})();}
function arcTip(a){const mir=IDX[pays]?.mir;
 return `${mir?'≈ ':''}${a.dir==='import'?`${nomP(a.i)} → ${nomP(pays)}`:`${nomP(pays)} → ${nomP(a.i)}`} · ${BIENS[a.code].n} · ${a.est?'≈ ':''}${eur(a.v)}${a.est?LG(' (pays d’origine)',' (country of origin)'):''}${a.ue?LG(' · pays de l’UE par où la marchandise est passée',' · EU country the goods passed through'):''}${mir?LG(' · estimation d’après les déclarations des partenaires',' · estimate from partners’ reports'):''}`;}
function landClasses(){const part=new Set(ARCS.map(a=>a.i));document.querySelectorAll('#land path').forEach(p=>{const i=p.dataset.iso;p.classList.toggle('me',i===pays);p.classList.toggle('pt',!!pays&&part.has(i));});}

/* ---- Vulnérabilité des approvisionnements, par produit importé ----
   concentration des fournisseurs : indice de Herfindahl-Hirschman (HHI) = somme des carrés des parts (en %) de chaque fournisseur, de 0 à 10 000 ;
   dépendance : part des importations que le pays ne compense pas par ses propres exportations = (importé − exporté) / importé ;
   score (0 à 100) = HHI / 100 × dépendance. Seuils : HHI 1 500 et 2 500 (lignes directrices américaines sur les concentrations, reprises partout),
   donc score ≥ 25 élevé, 15 à 25 moyen, < 15 faible. Esprit : Commission européenne, « dépendances stratégiques » (SWD(2022) 41). */
const VSEUIL=[25,15];
function vuln(d,c){const pp=parts(d,c,'import');if(!pp||!pp.tot)return null;const sup=pp.p.filter(q=>q.i!==pays);if(!sup.length)return null;
 const hhi=sup.reduce((a,q)=>a+(q.sh*100)**2,0),X=parts(d,c,'export')?.tot||0,dep=Math.max(0,(pp.tot-X)/pp.tot),sc=Math.round(hhi/100*dep);
 return {c,hhi:Math.round(hhi),dep,sc,niv:sc>=VSEUIL[0]?2:sc>=VSEUIL[1]?1:0,top:sup[0],tot:pp.tot,X,orig:pp.orig,transit:!pp.orig&&!!sup[0].ue};}
const NIV=ISEN?['low','medium','high']:['faible','moyen','élevé'];
const vbadge=v=>`<span class="vb v${v.niv}" title="${LG('Score de vulnérabilité','Vulnerability score')}">${v.sc}</span>`;
function vulnHow(){return `<details class="how"><summary>${LG('Comment ce score est-il calculé ?','How is this score calculated?')}</summary>${LG(
 `<p>Il combine deux questions simples, pour chaque produit importé.</p><p><b>1. Les fournisseurs sont-ils peu nombreux ?</b> On mesure la <b>concentration</b> avec l’indice de Herfindahl-Hirschman (HHI) : on additionne le carré de la part de chaque pays fournisseur. Un seul fournisseur (100 %) donne 10 000 ; dix fournisseurs à 10 % donnent 1 000. Au-dessus de 2 500, les autorités de la concurrence parlent de marché « très concentré », en dessous de 1 500 de marché « peu concentré ».</p><p><b>2. Le pays pourrait-il s’en passer ?</b> On mesure la <b>dépendance</b> : la part des importations qui n’est pas compensée par ce que le pays exporte du même produit. Un pays qui importe 100 et n’exporte rien dépend à 100 % ; un pays qui revend presque tout ce qu’il achète (une plaque tournante comme Anvers ou Rotterdam) dépend peu.</p><p><b>Score = HHI ÷ 100 × dépendance</b>, de 0 à 100. À partir de 25 (un marché « très concentré » sans production locale pour compenser), le risque est jugé <b>élevé</b> ; de 15 à 25 <b>moyen</b> ; en dessous, <b>faible</b>.</p><p><b>Ce que le score ne dit pas.</b> Il ne tient pas compte de la stabilité politique des fournisseurs, des stocks, de la facilité à changer de fournisseur, ni de l’importance du produit pour l’économie. Pour un pays de l’UE, un pays voisin peut apparaître comme fournisseur alors qu’il n’est qu’un port de transit (*). Un petit montant importé peut aussi donner un score élevé : regardez la valeur.</p>`,
 `<p>It combines two simple questions, for each imported product.</p><p><b>1. Are there only a few suppliers?</b> <b>Concentration</b> is measured with the Herfindahl-Hirschman Index (HHI): add up the square of each supplier country’s share. A single supplier (100%) gives 10,000; ten suppliers at 10% each give 1,000. Above 2,500, competition authorities call a market “highly concentrated”; below 1,500, “unconcentrated”.</p><p><b>2. Could the country do without it?</b> <b>Dependence</b> is the share of imports not offset by the country’s own exports of the same product. A country that imports 100 and exports nothing is 100% dependent; a country that re-sells almost everything it buys (a hub like Antwerp or Rotterdam) is barely dependent.</p><p><b>Score = HHI ÷ 100 × dependence</b>, from 0 to 100. From 25 up (a “highly concentrated” market with no local production to offset it) the risk is rated <b>high</b>; 15 to 25 <b>medium</b>; below that, <b>low</b>.</p><p><b>What the score does not tell you.</b> It ignores the political stability of suppliers, stocks, how easy it is to switch suppliers, and how important the product is to the economy. For an EU country, a neighbour may show up as a supplier when it is only a transit port (*). A small import value can also give a high score: check the amount.</p>`)}<div class="sub">${LG('Sources de la méthode : ','Method sources: ')}${['hhiDoj','ceDep'].filter(k=>S[k]).map(k=>`<a href="${esc(S[k][1])}" target="_blank" rel="noopener">${esc(S[k][0])}</a>`).join(' ; ')}</div></details>`;}
function vulnSec(d){const V=Object.keys(BIENS).map(c=>vuln(d,c)).filter(Boolean).sort((a,b)=>b.sc-a.sc||b.tot-a.tot);if(!V.length)return '';
 const nh=V.filter(v=>v.niv===2).length,nm=V.filter(v=>v.niv===1).length,top=V.filter(v=>v.niv>0).slice(0,8);
 return `<h4>${LG('Vulnérabilité des approvisionnements','Supply vulnerability')}</h4><p class="hl">${LG(`Sur ${V.length} produits importés, <b>${nh}</b> présentent un risque <b class="vt2">élevé</b> et <b>${nm}</b> un risque <b class="vt1">moyen</b> : peu de pays fournisseurs, et pas assez de production locale pour compenser.`,`Of ${V.length} imported products, <b>${nh}</b> carry a <b class="vt2">high</b> risk and <b>${nm}</b> a <b class="vt1">medium</b> risk: few supplier countries, and not enough local production to offset them.`)}</p>`+
 (top.length?`<div class="rows">${top.map(v=>`<button class="row prow vrow" data-pbien="${v.c}" style="--c:${bcol(v.c)}"><span><i class="sw"></i>${esc(BIENS[v.c].n)}</span><span class="v">${vbadge(v)}</span><span class="who">${esc(nomP(v.top.i))}${v.transit?'*':''} ${pc(v.top.sh*100)} ${LG('des achats','of purchases')} · ${LG('dépendance','dependence')} ${pc(v.dep*100)} · ${eur(v.tot)}</span><span class="tr"><span style="width:${v.sc}%;background:var(--vc${v.niv})"></span></span></button>`).join('')}</div>`:'')+
 `<div class="sub">${LG('Score de 0 à 100. Cliquez sur un produit pour le détail.','Score from 0 to 100. Click a product for details.')}</div>`+vulnHow();}
function vulnCard(d,c){const v=vuln(d,c);if(!v)return '';
 return `<div class="vcard"><div class="sub mh">${LG('Vulnérabilité de l’approvisionnement','Supply vulnerability')}</div><div class="big tot">${vbadge(v)} <span class="vt${v.niv}">${ISEN?NIV[v.niv]+' risk':'risque '+NIV[v.niv]}</span></div>
 <ul class="ex"><li>${LG('Concentration des fournisseurs (HHI)','Supplier concentration (HHI)')}${LG(' : ',': ')}<b>${nf(v.hhi,0)}</b> / ${nf(10000,0)} — ${v.hhi>2500?LG('très concentré','highly concentrated'):v.hhi>=1500?LG('modérément concentré','moderately concentrated'):LG('diversifié','diversified')}</li>
 <li>${LG('Premier fournisseur','Top supplier')}${LG(' : ',': ')}<b>${esc(nomP(v.top.i))}${v.transit?' *':''}</b>, ${pc(v.top.sh*100)}</li>
 <li>${LG('Dépendance','Dependence')}${LG(' : ',': ')}<b>${pc(v.dep*100)}</b> ${LG(`(importé ${eur(v.tot)}, exporté ${eur(v.X)})`,`(imported ${eur(v.tot)}, exported ${eur(v.X)})`)}</li></ul>${vulnHow()}</div>`;}
function headline(d,ix){const B=Object.keys(BIENS).filter(c=>d[c]?.import?.MONDE);
 const ex=(ISEN?[['2709','Crude oil'],['0901','Coffee'],['1801','Cocoa'],['8517','Phones'],['8542','Chips'],['64','Shoes']]:[['2709','Pétrole brut'],['0901','Café'],['1801','Cacao'],['8517','Téléphones'],['8542','Puces'],['64','Chaussures']]).map(([c,l])=>{const pp=parts(d,c,'import');if(!pp)return '';const hp=pp.p.filter(q=>!q.ue&&q.i!==pays).slice(0,3);return hp.length?`<li><b>${l}</b>${LG(' : ',': ')}${esc(hp.map(q=>nomP(q.i)).join(', '))}</li>`:''}).filter(Boolean).slice(0,5);
 const net=B.filter(c=>(d[c].import.MONDE.v)>(d[c].export?.MONDE?.v||0)).length;
 const sup=new Set();for(const c of B){const pp=parts(d,c,'import');for(const q of pp.p)if(q.i!==pays)sup.add(q.i);}
 if(ISEN)return `${ix.dep!=null&&ix.dep>0?`<div class="big tot">${pc(ix.dep)}</div><div class="sub">of the energy used in the country is imported (Eurostat, ${esc(ix.ane)})</div>`:''}<p class="hl">${ix.mir?'According to its partners, of':'Of'} the ${Object.keys(BIENS).length} essential products tracked here, <b>${B.length}</b> are bought abroad, and for <b>${net}</b> of them the country buys more than it sells. Its main suppliers are in <b>${sup.size} countries</b>.</p>${ex.length?`<div class="sub mh">Where do they come from…</div><ul class="ex">${ex.join('')}</ul>`:''}`;
 return `${ix.dep!=null&&ix.dep>0?`<div class="big tot">${nf(ix.dep,0)} %</div><div class="sub">de l’énergie consommée dans le pays est importée (Eurostat, ${esc(ix.ane)})</div>`:''}<p class="hl">${ix.mir?'D’après ses partenaires, sur':'Sur'} les ${Object.keys(BIENS).length} produits essentiels suivis ici, <b>${B.length}</b> sont achetés à l’étranger, et pour <b>${net}</b> d’entre eux le pays en achète plus qu’il n’en vend. Les principaux fournisseurs se trouvent dans <b>${sup.size} pays</b>.</p>${ex.length?`<div class="sub mh">D’où viennent…</div><ul class="ex">${ex.join('')}</ul>`:''}`;}
/* pays reconstitués par données miroir (scripts/maj_miroir.py) : toujours signalés comme estimations */
const MIRN=()=>`<div class="warn"><b>${LG('Estimation','Estimate')}</b> · ${LG(`Ce pays ne déclare plus son commerce à l’ONU. Ces chiffres sont reconstitués à partir de ce que ses partenaires déclarent lui acheter et lui vendre (« données miroir »). Ils sont incomplets : le commerce avec d’autres pays qui ne déclarent pas non plus est invisible, et la marchandise passée par un pays tiers peut être attribuée à ce pays.`,`This country no longer reports its trade to the UN. These figures are rebuilt from what its partners report buying from it and selling to it (“mirror data”). They are incomplete: trade with other countries that do not report either is invisible, and goods passing through a third country may be attributed to that country.`)}</div>`;
function renderPays(list){const n=nomP(pays),ix=pix(),d=pdat(),mine=list;
 const seg=`<div class="seg" role="group" aria-label="${LG('Sens des échanges','Direction of trade')}">${(ISEN?[['import','Coming in'],['export','Going out'],['tous','Both']]:[['import','Ce qui entre'],['export','Ce qui sort'],['tous','Les deux']]).map(([k,l])=>`<button data-pdir="${k}" aria-pressed="${pdir===k}">${l}</button>`).join('')}</div>`;
 const flows=mine.length?`<h4>${LG('Grands flux de la carte qui concernent ce pays','Major flows on the map involving this country')}</h4><div class="sub">${LG('Directement ou parce que le pays fait partie de la zone de destination (Europe, UE…).','Directly, or because the country is part of the destination area (Europe, EU…).')}</div>${bars(mine)}`:'';
 let h=`<button class="back" data-back>${LG('← Tous les flux','← All flows')}</button><div class="tag" style="--c:var(--imp)"><i></i>${LG('Mon pays','My country')}</div><h3>${esc(n)}</h3>${ix?.mir?MIRN():''}`;
 if(!ix){panel.innerHTML=h+`<p>${LG('Pas encore de données détaillées pour ce pays : PhysFlow couvre en détail les 27 pays de l’Union européenne (Eurostat) et les pays qui déclarent leur commerce à l’ONU (UN Comtrade).','No detailed data for this country yet: PhysFlow covers in detail the 27 European Union countries (Eurostat) and the countries that report their trade to the UN (UN Comtrade).')}</p>${flows||`<p>${LG('Aucun des grands flux de la carte ne le concerne directement.','None of the major flows on the map involves it directly.')}</p>`}`;return;}
 if(!d){panel.innerHTML=h+`<p class="sub">${LG('Chargement…','Loading…')}</p>`;return;}
 if(pbien){const b=BIENS[pbien];h+=`<button class="back" data-pbien="">${LG('← Tous les produits','← All products')}</button><div class="tag" style="--c:${bcol(pbien)}"><i></i>${GRP[b.g]}</div><h3>${esc(b.n)}</h3><p>${esc(b.t)}</p>`+(pdir!=='export'?vulnCard(d,pbien):'');
  for(const dir of pdir==='tous'?['import','export']:[pdir]){const pp=parts(d,pbien,dir);if(!pp){h+=`<p class="sub">${dir==='import'?LG('Aucune importation enregistrée.','No imports recorded.'):LG('Aucune exportation enregistrée.','No exports recorded.')}</p>`;continue;}
   const mx=pp.p[0]?.sh||1;
   h+=ISEN?`<div class="sub mh">${dir==='import'?'Imported':'Exported'} in ${esc(pp.y)}</div><div class="big tot">${eur(pp.tot)}</div>${pp.hors!=null&&!pp.orig?`<div class="sub">of which ${pc(pp.hors/pp.tot*100)} ${dir==='import'?'directly from':'to'} non-EU countries</div>`:''}
   <div class="sub mh">${pp.orig?`By country of origin (${esc(UNI[pp.unit]||pp.unit)}, ${esc(pp.yo)})`:dir==='import'?'Main suppliers':'Main customers'}</div>`:`<div class="sub mh">${dir==='import'?'Importé':'Exporté'} en ${esc(pp.y)}</div><div class="big tot">${eur(pp.tot)}</div>${pp.hors!=null&&!pp.orig?`<div class="sub">dont ${nf(pp.hors/pp.tot*100,0)} % ${dir==='import'?'en provenance directe de pays':'vers des pays'} hors UE</div>`:''}
   <div class="sub mh">${pp.orig?`Par pays d’origine (${esc(UNI[pp.unit]||pp.unit)}, ${esc(pp.yo)})`:dir==='import'?'Principaux fournisseurs':'Principaux clients'}</div>`;h+=`<div class="rows">${pp.p.map(q=>`<div class="row" style="--c:${bcol(pbien)}"><span>${esc(nomP(q.i))}${q.ue?' *':''}</span><span class="v">${pc(q.sh*100)} · ${pp.orig?`${nf(q.v)} ${esc(pp.unit==='Mm3'?'Mm³':pp.unit)}`:eur(q.v)}</span><span class="tr"><span style="width:${(q.sh/mx*100).toFixed(1)}%"></span></span></div>`).join('')}</div>`;}
  h+=evo(pbien);
  h+=`<p class="sub">${LG('* Pays de l’Union européenne : pour le commerce entre pays de l’UE, la statistique indique le pays d’où la marchandise a été expédiée, pas celui où elle a été produite. Du café brésilien débarqué à Rotterdam compte ainsi comme venant des Pays-Bas.','* European Union country: for trade between EU countries, statistics record the country the goods were shipped from, not where they were produced. Brazilian coffee unloaded in Rotterdam therefore counts as coming from the Netherlands.')}</p>`;
  panel.innerHTML=h;return;}
 h+=seg+`<div class="sub">${LG(`Sur la carte, un trait par produit et par pays partenaire, de la couleur du produit, partant du pays de provenance ; épaisseur selon la valeur.${UE.has(pays)?' ┅ via un autre pays de l’UE.':''} Les boutons Produits filtrent aussi ces traits.`,`On the map, one line per product and partner country, in the product’s colour, starting from where it comes from; thickness shows value.${UE.has(pays)?' ┅ via another EU country.':''} The Products buttons filter these lines too.`)}</div>`+headline(d,ix)+evoDep()+vulnSec(d);
 for(const[g,gn]of Object.entries(GRP)){const rows=Object.keys(BIENS).filter(c=>BIENS[c].g===g).map(c=>{const dirs=pdir==='tous'?['import','export']:[pdir];const ps=dirs.map(dir=>[dir,parts(d,c,dir)]).filter(x=>x[1]);return ps.length?[c,ps]:null}).filter(Boolean);
  if(!rows.length)continue;h+=`<h4>${gn}</h4><div class="rows">`+rows.map(([c,ps])=>`<button class="row prow" data-pbien="${c}" style="--c:${bcol(c)}"><span><i class="sw"></i>${esc(BIENS[c].n)}</span><span class="v">${ps.map(([dir,pp])=>`<span class="${dir}">${dir==='import'?'↓':'↑'} ${eur(pp.tot)}</span>`).join(' ')}</span><span class="who">${ps.map(([dir,pp])=>`${dir==='import'?LG('de','from'):LG('vers','to')} ${partList(pp,3)}`).join(' · ')}</span></button>`).join('')+`</div>`;}
 h+=`<p class="sub">${LG(`↓ importé, ↑ exporté, en ${esc(ix.an)}. Cliquez sur un produit pour voir tous ses fournisseurs. * pays de l’UE par où la marchandise est passée (voir la note sous la carte).`,`↓ imported, ↑ exported, in ${esc(ix.an)}. Click a product to see all its suppliers. * EU country the goods passed through (see the note below the map).`)}</p>`+flows;
 panel.innerHTML=h;}
function renderPaysTable(){renderYears();const sec=$('paysSec');if(!pays||!pdat()){sec.hidden=true;return;}const d=pdat(),n=nomP(pays),ix=pix();sec.hidden=false;
 $('paysH2').textContent=(ISEN?`Everything coming into and going out of ${n} in ${ix.an}`:`Tout ce qui entre en ${n} et tout ce qui en sort, en ${ix.an}`)+(ix.mir?LG(' (estimation)',' (estimate)'):'');
 $('paysTbl').querySelector('tbody').innerHTML=Object.entries(GRP).map(([g,gn])=>{const cs=Object.keys(BIENS).filter(c=>BIENS[c].g===g&&d[c]);if(!cs.length)return '';
  return `<tr class="grp-h"><th colspan="5">${gn}</th></tr>`+cs.map(c=>{const pi=parts(d,c,'import'),pe=parts(d,c,'export');return `<tr data-pbien="${c}"><td data-l="${LG('Produit','Product')}">${esc(BIENS[c].n)}</td><td class="n" data-l="${LG('Importé','Imported')}">${pi?eur(pi.tot):'—'}</td><td data-l="${LG('D’où','From')}">${pi?partList(pi,5)+(pi.orig?` <span class="q">${LG('pays d’origine','country of origin')}</span>`:''):''}</td><td class="n" data-l="${LG('Exporté','Exported')}">${pe?eur(pe.tot):'—'}</td><td data-l="${LG('Vers où','To')}">${pe?partList(pe,5):''}</td></tr>`}).join('');}).join('');
 const srcs=new Set();for(const c in d)for(const k of ['import','export','origine'])if(d[c][k]?.MONDE)srcs.add(d[c][k].MONDE.s);const usd=srcs.has('comtrade')||srcs.has('comtradeMiroir');if(ix.dep!=null)srcs.add('nrgIndId');
 $('paysSrc').innerHTML=`${LG(`Valeurs en euros de ${esc(ix.an)}${usd?' (converties depuis le dollar au cours moyen annuel de la BCE)':''}, pourcentages en part de la valeur (ou du volume pour l’énergie). ${ix.mir?' Estimation : chiffres déclarés par les partenaires du pays, pas par le pays lui-même ; les importations sont comptées par les pays vendeurs, les exportations par les pays acheteurs (prix rendu, un peu plus élevé).':''} Sources : `,`Values in ${esc(ix.an)} euros${usd?' (converted from US dollars at the ECB annual average rate)':''}, percentages as a share of value (or of volume for energy).${ix.mir?' Estimate: figures reported by the country’s partners, not by the country itself; imports are counted by the selling countries, exports by the buying countries (delivered price, slightly higher).':''} Sources: `)}${[...srcs].filter(k=>S[k]).map(k=>`<a href="${esc(S[k][1])}" target="_blank" rel="noopener">${esc(S[k][0])}</a>`).join(' ; ')}.`;}
async function setPays(iso){pays=iso||null;pbien=null;sel=null;$('pq').value=pays?nomP(pays):'';$('pclear').hidden=!pays;closeList();
 if(!pays||!yrs(pays).includes(pan))stopPlay(),pan=null;
 render();if(pays&&IDX[pays]&&!PD[pays]){try{await loadPays(pays)}catch(e){console.error(e)}if(pays===iso)render();}
 if(pays&&HIX[pays]&&!PDY[pays]){try{await loadHist(pays)}catch(e){console.error(e)}if(pays===iso)render();}}
/* liste déroulante avec recherche */
const norm=s=>s.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
const MAPISO=new Set(world.map(c=>c.i==='-99'?'XKX':c.i));
const CHOIX=Object.keys(PAYS).filter(i=>IDX[i]||MAPISO.has(i)).sort((a,b)=>nomP(a).localeCompare(nomP(b),LANG2));
$('paysbar').innerHTML=`<div class="grp"><label class="lab" for="pq">${LG('Mon pays','My country')}</label><div class="opts"><div class="combo"><input id="pq" type="text" role="combobox" aria-expanded="false" aria-controls="pl" aria-autocomplete="list" autocomplete="off" spellcheck="false" placeholder="${LG('Choisir un pays, par ex. Belgique','Choose a country, e.g. Belgium')}"><button class="cbt" id="pbt" tabindex="-1" aria-label="${LG('Ouvrir la liste des pays','Open the list of countries')}">▾</button><ul id="pl" role="listbox" hidden></ul></div><button class="chip" id="pclear" hidden>${LG('Retirer ✕','Clear ✕')}</button><span class="sub">${LG('ou cliquez sur un pays de la carte : ce qui y entre, ce qui en sort, et d’où.','or click a country on the map: what comes in, what goes out, and from where.')}</span></div></div><div class="grp yrs" id="yrs" hidden></div>`;
const pq=$('pq'),pl=$('pl');let act=-1;
function openList(){const q=norm(pq.value.trim());const m=CHOIX.filter(i=>!q||norm(nomP(i)).includes(q)||(pays&&pq.value===nomP(pays)));
 const a=m.filter(i=>IDX[i]&&UE.has(i)),a2=m.filter(i=>IDX[i]&&!UE.has(i)&&!IDX[i].mir),a3=m.filter(i=>IDX[i]?.mir),b=m.filter(i=>!IDX[i]),li=l=>l.map(i=>`<li role="option" data-iso="${i}">${esc(nomP(i))}</li>`).join('');
 pl.innerHTML=(a.length?`<li class="gh" role="presentation">${LG('Union européenne : données détaillées','European Union: detailed data')}</li>`+li(a):'')+(a2.length?`<li class="gh" role="presentation">${LG('Reste du monde : données détaillées (ONU)','Rest of the world: detailed data (UN)')}</li>`+li(a2):'')+(a3.length?`<li class="gh" role="presentation">${LG('Pays qui ne déclarent pas : estimations d’après leurs partenaires','Countries that do not report: estimates from their partners')}</li>`+li(a3):'')+(b.length?`<li class="gh" role="presentation">${LG('Autres pays : grands flux seulement','Other countries: major flows only')}</li>`+b.map(i=>`<li role="option" data-iso="${i}">${esc(nomP(i))}</li>`).join(''):'')||`<li class="gh">${LG('Aucun pays ne correspond','No matching country')}</li>`;
 pl.hidden=false;pq.setAttribute('aria-expanded','true');act=-1;}
function closeList(){pl.hidden=true;pq.setAttribute('aria-expanded','false');}
pq.addEventListener('focus',()=>{pq.select();openList();});pq.addEventListener('input',openList);
$('pbt').addEventListener('click',()=>{if(pl.hidden){pq.focus();}else closeList();});
pq.addEventListener('keydown',e=>{const o=[...pl.querySelectorAll('[role=option]')];
 if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(pl.hidden)openList();act=Math.max(0,Math.min(o.length-1,act+(e.key==='ArrowDown'?1:-1)));o.forEach((x,j)=>x.setAttribute('aria-selected',j===act));o[act]?.scrollIntoView({block:'nearest'});}
 else if(e.key==='Enter'){e.preventDefault();const x=o[act>=0?act:0];if(x)setPays(x.dataset.iso);}
 else if(e.key==='Escape'){closeList();}});
pl.addEventListener('mousedown',e=>{const x=e.target.closest('[role=option]');if(x){e.preventDefault();setPays(x.dataset.iso);pq.blur();}});
pq.addEventListener('blur',()=>setTimeout(()=>{closeList();if(pq.value!==(pays?nomP(pays):''))pq.value=pays?nomP(pays):'';},150));
$('pclear').addEventListener('click',()=>setPays(null));
$('paysTbl').addEventListener('click',e=>{const r=e.target.closest('tr[data-pbien]');if(r){pbien=r.dataset.pbien;render();panel.scrollIntoView({behavior:'smooth',block:'start'});}});

/* interactions */
function pick(id){const f=F.find(x=>x.id===id);if(!f)return;sel={f};if(!visP(f))setF('tous');if(!visT(f))setT('tous');render();if(innerWidth<900)panel.scrollIntoView({behavior:'smooth',block:'start'});}
function pickInf(id){const x=INF.find(i=>i.id===id);if(!x)return;if(x.ty==='canal')return pickCP(x.cp);sel={inf:id};render();if(innerWidth<900)panel.scrollIntoView({behavior:'smooth',block:'start'});}
function pickCP(c){sel={cp:c};render();if(innerWidth<900)panel.scrollIntoView({behavior:'smooth',block:'start'});}
function clear(){sel=null;render();}
panel.addEventListener('click',e=>{const yb=e.target.closest('[data-yr]');if(yb){stopPlay();return setYear(yb.dataset.yr);}const pd=e.target.closest('[data-pdir]');if(pd){pdir=pd.dataset.pdir;return render();}const pb=e.target.closest('[data-pbien]');if(pb){pbien=pb.dataset.pbien||null;return render();}if(pays&&!sel&&e.target.closest('[data-back]'))return setPays(null);const ib=e.target.closest('[data-inf]');if(ib)return pickInf(ib.dataset.inf);const r=e.target.closest('[data-id]');if(r)return pick(r.dataset.id);const md=e.target.closest('[data-mode]');if(md){setT(md.dataset.mode);setCol('transport');return render();}const c=e.target.closest('[data-cp]');if(c)return pickCP(c.dataset.cp);if(e.target.closest('[data-back]'))clear();});
$('tbl').addEventListener('click',e=>{if(e.target.closest('a'))return;const r=e.target.closest('tr[data-id]');if(r){pick(r.dataset.id);fig.scrollIntoView({behavior:'smooth',block:'start'});}});
let drag=null,moved=false;
svg.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,vx:view.x,vy:view.y};moved=false;});
addEventListener('pointermove',e=>{
 if(drag){const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.hypot(dx,dy)>4){moved=true;fig.classList.add('drag');}if(moved){view.x=drag.vx+dx;view.y=drag.vy+dy;clamp();$('vp').setAttribute('transform',`translate(${view.x},${view.y}) scale(${view.k})`);dcv.style.transform=`translate(${view.x-pv.x}px,${view.y-pv.y}px)`;}tip.style.display='none';return;}
 const h=e.target.closest&&e.target.closest('#map .hit, #map .cp, #map [data-inf], #map #land path');
 if(h){const t=h.dataset.id?F.find(f=>f.id===h.dataset.id):null;const ix=h.dataset.inf?INF.find(x=>x.id===h.dataset.inf):null;tip.textContent=ix?`${ix.n}${ix.v!=null?' · '+infVal(ix).replace(/&#39;/g,"'"):''} · ${TY[ix.ty].t.toLowerCase()}`:h.dataset.arc!=null?arcTip(ARCS[+h.dataset.arc]):h.dataset.iso?nomP(h.dataset.iso)+(IDX[h.dataset.iso]?(IDX[h.dataset.iso].mir?LG(' · estimation',' · estimate'):'')+LG(' · cliquez pour voir ce qui entre et sort',' · click to see what comes in and goes out'):''):t?`${t.a} → ${t.b} · ${C[t.c].n} · ${t.tr.map(k=>TR[k].n.split(' (')[0]).join(' + ')} · ≈ ${nf(t.mt)} ${MES[t.ms].u}`:CP[h.dataset.cp];tip.style.display='block';const x=Math.min(e.clientX+14,innerWidth-270);tip.style.left=x+'px';tip.style.top=(e.clientY+14)+'px';}else tip.style.display='none';});
addEventListener('pointerup',()=>{if(drag&&moved)paintDots();drag=null;fig.classList.remove('drag');});
addEventListener('pointercancel',()=>{if(drag)paintDots();drag=null;moved=false;fig.classList.remove('drag');});
svg.addEventListener('click',e=>{if(moved){moved=false;return;}const ih=e.target.closest('[data-inf]');if(ih)return pickInf(ih.dataset.inf);const h=e.target.closest('.hit');if(h&&h.dataset.arc!=null){const a=ARCS[+h.dataset.arc];if(!a)return;if(pbien===a.code&&IDX[a.i])return setPays(a.i);pbien=a.code;return render();}if(h)return pick(h.dataset.id);const ld=e.target.closest('#land path');if(ld&&PAYS[ld.dataset.iso]){if(ld.dataset.iso===pays&&!sel)return;return setPays(ld.dataset.iso);}const c=e.target.closest('.cp');if(c)return pickCP(c.dataset.cp);if(sel)clear();});
function clamp(){const{W:Wd,H:Hd}=dims,k=view.k;let a=Wd-k*cb.x1,b=-k*cb.x0;view.x=a>b?(a+b)/2:Math.min(b,Math.max(a,view.x));a=Hd-k*cb.y1;b=-k*cb.y0;view.y=a>b?(a+b)/2:Math.min(b,Math.max(a,view.y));}
function zoomAt(f,cx,cy){const k0=view.k,k=Math.max(1,Math.min(8,k0*f));view.x=cx-(cx-view.x)*k/k0;view.y=cy-(cy-view.y)*k/k0;view.k=k;clamp();$('vp').setAttribute('transform',`translate(${view.x},${view.y}) scale(${k})`);paintDots();if(!zraf)zraf=requestAnimationFrame(()=>{zraf=0;render();});}
let zraf=0;
$('zin').onclick=()=>zoomAt(1.6,dims.W/2,dims.H/2);$('zout').onclick=()=>zoomAt(1/1.6,dims.W/2,dims.H/2);$('zre').onclick=()=>draw();
svg.addEventListener('wheel',e=>{if(!(e.ctrlKey||e.metaKey))return;e.preventDefault();const b=svg.getBoundingClientRect();zoomAt(e.deltaY<0?1.25:0.8,e.clientX-b.left,e.clientY-b.top);},{passive:false});
addEventListener('keydown',e=>{if(e.key!=='Escape'||e.target===$('pq'))return;if(sel)clear();else if(pbien){pbien=null;render();}else if(pays)setPays(null);});

/* table */
const RTOP=new Set(F.filter(f=>f.rt).slice(0,20));
$('tbl').querySelector('tbody').innerHTML=F.filter(f=>!f.rt||RTOP.has(f)).sort((a,b)=>a.c===b.c?width(b)-width(a):Object.keys(C).indexOf(a.c)-Object.keys(C).indexOf(b.c)).map(f=>`<tr data-id="${f.id}"><td data-l="${LG('Flux','Flow')}">${esc(f.a)} → ${esc(f.b)}</td><td data-l="${LG('Produit','Product')}"><span class="tag" style="--c:${cv(f.c)}"><i></i>${C[f.c].n}</span></td><td class="n" data-l="${LG('Volume publié','Published volume')}">${nv(f.v)} ${esc(ua(f.u))}${f.q?` <span class="q e">${esc(f.q)}</span>`:''}</td><td class="n" data-l="${LG('Mesure commune','Common measure')}">${nf(f.mt)} ${MES[f.ms].u}</td><td data-l="Transport">${f.tr.map(k=>`<span class="tag" style="--c:${cv('t-'+k)}"><i></i>${esc(TR[k].n.split(' (')[0])}</span>`).join('<br>')}</td><td data-l="${LG('Année','Year')}">${esc(f.y)}</td><td class="src" data-l="Source">${f.s.map(k=>`<a href="${esc(S[k][1])}" target="_blank" rel="noopener">${esc(S[k][0].split(/ ?: /)[0])}</a>`).join('')}</td></tr>`).join('')+(nR>20&&ISEN?`<tr><td colspan="7" class="sub">… and ${nR-20} more road links between European countries, from ${nf(Math.min(...F.filter(f=>f.rt).map(f=>f.mt)),2)} to ${nf([...F.filter(f=>f.rt)][20].mt)} Mt/yr: all on the map (Truck filter) and in the file <a href="data/routes.csv">data/routes.csv</a>.</td></tr>`:nR>20?`<tr><td colspan="7" class="sub">… et ${nR-20} autres liaisons routières entre pays européens, de ${nf(Math.min(...F.filter(f=>f.rt).map(f=>f.mt)),2)} à ${nf([...F.filter(f=>f.rt)][20].mt)} Mt/an : toutes sur la carte (filtre Camion) et dans le fichier <a href="data/routes.csv">data/routes.csv</a>.</td></tr>`:'');

/* partage : l'adresse suit ce qu'on regarde, pour envoyer un lien direct vers un pays, un produit ou un flux.
   Format : #pays=BEL&produit=petrole&transport=camion&bien=cafe&sens=export&flux=sa-cn-petrole (ou &passage=ORM, &infra=…).
   Les anciens liens (#sa-cn-petrole, #pays=BEL) marchent toujours. */
let lastHash=null,hashReady=false;
function stateHash(){const q=[],a=(k,v)=>q.push(k+'='+encodeURIComponent(v).replace(/%3A/g,':'));
 if(pays)a('pays',pays);if(filt!=='tous')a('produit',filt);if(tfilt!=='tous')a('transport',tfilt);
 if(pays&&pbien)a('bien',pbien);if(pays&&pdir!=='import')a('sens',pdir);if(pays&&pan)a('an',pan);
 if(sel?.f)a('flux',sel.f.id);else if(sel?.cp)a('passage',sel.cp);else if(sel?.inf)a('infra',sel.inf);
 return q.length?'#'+q.join('&'):'';}
function syncHash(){if(!hashReady)return;const h=stateHash();if(h===lastHash)return;lastHash=h;try{history.replaceState(null,'',location.pathname+location.search+h)}catch(e){}}
async function applyHash(){const raw=decodeURIComponent(location.hash.slice(1));
 if(raw&&!raw.includes('=')){if(F.some(f=>f.id===raw))pick(raw);return;}
 const q=new URLSearchParams(raw),g=k=>q.get(k)||'';sel=null;
 const f=g('produit'),t=g('transport');
 setF(f==='tous'||C[f]||(f.startsWith('cat:')&&CAT[f.slice(4)])?f:'tous');
 setT(usedTr.includes(t)?t:'tous');if(usedTr.includes(t))setCol('transport');
 const ix=INF.find(x=>x.id===g('infra'));if(ix&&!infOn.has(ix.ty)){infOn.add(ix.ty);document.querySelector(`[data-ty="${ix.ty}"]`)?.setAttribute('aria-pressed','true');}
 if(['import','export','tous'].includes(g('sens')))pdir=g('sens');
 const p=PAYS[g('pays')]?g('pays'):null;
 stopPlay();pan=/^\d{4}$/.test(g('an'))&&g('an')!==IDX[p]?.an?g('an'):null;
 if(p!==pays)await setPays(p);else{pbien=null;if(!yrs(pays).includes(pan))pan=null;}
 if(pays&&BIENS[g('bien')]){pbien=g('bien');render();}
 if(F.some(x=>x.id===g('flux')))pick(g('flux'));else if(CP[g('passage')])pickCP(g('passage'));else if(ix)pickInf(ix.id);else render();}

/* ce que montre la carte, en une phrase : titre du lien partagé et de l'image */
function shareTitle(){
 if(sel?.f){const f=sel.f;return `${f.a} → ${f.b} · ${C[f.c].n.split(' (')[0]}`;}
 if(sel?.cp)return CP[sel.cp];
 if(sel?.inf)return INF.find(x=>x.id===sel.inf)?.n||'';
 const prod=filt==='tous'?'':filt.startsWith('cat:')?CAT[filt.slice(4)]:C[filt]?.n.split(' (')[0],tr=tfilt==='tous'?'':TR[tfilt]?.n.split(' (')[0];
 if(pays){const n=nomP(pays),b=pbien&&BIENS[pbien]?BIENS[pbien].n:prod;
  const dir=ISEN?{import:'what comes in',export:'what goes out',tous:'what comes in and goes out'}[pdir]:{import:'ce qui entre',export:'ce qui sort',tous:'ce qui entre et ce qui sort'}[pdir];
  return `${n} · ${dir}${b?` · ${b}`:''}${pan?` · ${pan}`:''}`;}
 const parts=[prod,tr].filter(Boolean);
 return parts.length?parts.join(' · '):LG('Les grands flux de matières et de biens entre pays','The main flows of materials and goods between countries');}
const shareURL=()=>location.origin+location.pathname+stateHash();

/* image de la carte : copie le SVG avec ses styles calculés, puis le dessine dans un PNG avec un titre et l'adresse du site */
const STY=['fill','fill-opacity','fill-rule','stroke','stroke-width','stroke-opacity','stroke-dasharray','stroke-linecap','stroke-linejoin','opacity','display','visibility','paint-order','font-family','font-size','font-weight','text-anchor'];
async function mapPNG(){
 const W=dims.W,H=dims.H,R=2,pad=24,hd=86,ft=46,cs=getComputedStyle(document.body),bg=cs.backgroundColor,ink=cs.color,mut=getComputedStyle(document.querySelector('.hint')||document.body).color;
 const cl=svg.cloneNode(true),src=svg.querySelectorAll('*'),dst=cl.querySelectorAll('*');
 src.forEach((el,i)=>{const c=getComputedStyle(el),d=dst[i];d.setAttribute('style',STY.map(k=>`${k}:${c.getPropertyValue(k)}`).join(';'));d.removeAttribute('class');});
 cl.querySelectorAll('[data-id],[data-arc]').forEach(x=>{if(x.getAttribute('style').includes('stroke: transparent')||x.getAttribute('style').includes('rgba(0, 0, 0, 0)'))x.remove();});
 cl.setAttribute('xmlns','http://www.w3.org/2000/svg');cl.setAttribute('width',W);cl.setAttribute('height',H);cl.removeAttribute('class');cl.setAttribute('style',`background:${bg}`);
 const img=new Image();img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(cl));await img.decode();
 const cv2=document.createElement('canvas');cv2.width=W*R;cv2.height=(H+hd+ft)*R;const x=cv2.getContext('2d');x.scale(R,R);
 x.fillStyle=bg;x.fillRect(0,0,W,H+hd+ft);x.drawImage(img,0,hd,W,H);x.drawImage(dcv,0,hd,W,H);
 try{await document.fonts.ready}catch(e){}const fam='"Hanken Grotesk",system-ui,sans-serif';
 const fit=(t,w)=>{if(x.measureText(t).width<=w)return t;while(t.length>1&&x.measureText(t+'…').width>w)t=t.slice(0,-1);return t+'…';};
 x.fillStyle=ink;x.textBaseline='alphabetic';x.font=`700 30px ${fam}`;x.fillText('PhysFlow',pad,44);const bw=x.measureText('PhysFlow ').width;
 x.font=`400 22px ${fam}`;x.fillStyle=mut;x.fillText('· Physical Flows',pad+bw,44);
 x.fillStyle=ink;x.font=`600 19px ${fam}`;x.fillText(fit(shareTitle(),W-2*pad),pad,74);
 x.strokeStyle=mut;x.globalAlpha=.3;x.beginPath();x.moveTo(0,hd-.5);x.lineTo(W,hd-.5);x.moveTo(0,hd+H+.5);x.lineTo(W,hd+H+.5);x.stroke();x.globalAlpha=1;
 x.fillStyle=mut;x.font=`400 14px ${fam}`;const url=location.host+location.pathname.replace(/\/$/,'');
 x.fillText(fit(LG('Sources et détails : ','Sources and details: ')+url,W*.62),pad,hd+H+29);
 x.textAlign='right';x.fillText(fit(LG('Fond de carte : Natural Earth','Base map: Natural Earth'),W*.34),W-pad,hd+H+29);
 return new Promise((ok,ko)=>cv2.toBlob(b=>b?ok(b):ko(new Error('toBlob')),'image/png'));}
const slug=()=>('physflow-'+(sel?.f?sel.f.id:[pays,pbien,filt!=='tous'&&filt.replace('cat:',''),tfilt!=='tous'&&tfilt].filter(Boolean).join('-')||'carte')).toLowerCase();
async function saveImage(){const b=await mapPNG(),u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download=slug()+'.png';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);}

/* bouton « Partager » et son menu */
const shb=$('shareBtn'),shm=$('shareMenu'),toast=$('toast');let toastT;
const say=t=>{toast.textContent=t;toast.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>toast.hidden=true,2600);};
const enc=encodeURIComponent,canNative=!!navigator.share;
function openShare(){const u=shareURL(),t=`PhysFlow · ${shareTitle()}`;
 const net=[['WhatsApp',`https://wa.me/?text=${enc(t+' '+u)}`],['LinkedIn',`https://www.linkedin.com/sharing/share-offsite/?url=${enc(u)}`],['Facebook',`https://www.facebook.com/sharer/sharer.php?u=${enc(u)}`],['Bluesky',`https://bsky.app/intent/compose?text=${enc(t+' '+u)}`],['X',`https://x.com/intent/post?text=${enc(t)}&url=${enc(u)}`],[LG('E-mail','Email'),`mailto:?subject=${enc(t)}&body=${enc(u)}`]];
 shm.innerHTML=`<p class="sm-t">${esc(shareTitle())}</p><div class="sm-u"><input id="shareUrl" readonly value="${esc(u)}" aria-label="${LG('Lien direct','Direct link')}"><button class="chip" data-sh="copy">${LG('Copier','Copy')}</button></div>`+
  `<div class="sm-r">${canNative?`<button class="chip" data-sh="native">${LG('Partager…','Share…')}</button>`:''}${net.map(([n,h])=>`<a class="chip" href="${esc(h)}" target="_blank" rel="noopener">${esc(n)}</a>`).join('')}</div>`+
  `<div class="sm-r"><button class="chip" data-sh="img">${LG('⤓ Télécharger l’image de la carte','⤓ Download the map as an image')}</button></div><p class="sub">${LG('Le lien ouvre la carte telle que vous la voyez : pays, produit, mode de transport ou flux choisi.','The link opens the map just as you see it: chosen country, product, mode of transport or flow.')}</p>`;
 shm.hidden=false;shb.setAttribute('aria-expanded','true');$('shareUrl').select();}
const closeShare=()=>{shm.hidden=true;shb.setAttribute('aria-expanded','false');};
shb.addEventListener('click',()=>shm.hidden?openShare():closeShare());
shm.addEventListener('click',async e=>{const b=e.target.closest('[data-sh]');if(!b)return;const k=b.dataset.sh;
 if(k==='copy'){const u=$('shareUrl').value;try{await navigator.clipboard.writeText(u)}catch(er){$('shareUrl').select();document.execCommand('copy');}say(LG('Lien copié','Link copied'));closeShare();}
 else if(k==='native'){try{await navigator.share({title:'PhysFlow',text:shareTitle(),url:shareURL()});closeShare();}catch(er){}}
 else if(k==='img'){b.disabled=true;try{await saveImage();say(LG('Image enregistrée','Image saved'));closeShare();}catch(er){console.error(er);say(LG('L’image n’a pas pu être créée','The image could not be created'));}b.disabled=false;}});
addEventListener('click',e=>{if(!shm.hidden&&!e.target.closest('#shareMenu,#shareBtn'))closeShare();});
addEventListener('keydown',e=>{if(e.key==='Escape'&&!shm.hidden){closeShare();shb.focus();e.stopImmediatePropagation();}},true);

/* la carte n'est pas à l'écran (on lit le tableau plus bas) : on arrête l'animation des flux */
if('IntersectionObserver'in window)new IntersectionObserver(es=>{for(const e of es)fig.classList.toggle('still',!e.isIntersecting);loopDots();}).observe(fig);
let lastW=0;const ro=new ResizeObserver(()=>{if(fig.clientWidth===lastW)return;lastW=fig.clientWidth;draw();});
$('loading').remove();ro.observe(fig);draw();await applyHash();hashReady=true;syncHash();addEventListener('hashchange',()=>{if(location.hash!==lastHash)applyHash();});
renderPanel(F.filter(f=>vis(f)&&(!pays||touch(f))).sort((a,b)=>width(b)-width(a)));
})().catch(e=>{console.error(e);const l=document.getElementById('loading');if(l)l.textContent=document.documentElement.lang==='en'?'The data could not be loaded.':'Les données n’ont pas pu être chargées.';});
