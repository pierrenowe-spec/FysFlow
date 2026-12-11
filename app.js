/* PhysFlow, carte des flux physiques : lit data/*.csv et data/monde.json, dessine la carte en SVG (projection Natural Earth I). */
(async()=>{

const CSV=t=>{const rows=[];let r=[],c='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];
 if(q){if(ch==='"'){if(t[i+1]==='"'){c+='"';i++}else q=false}else c+=ch}
 else if(ch==='"')q=true;else if(ch===','){r.push(c);c=''}else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&t[i+1]==='\n')i++;r.push(c);c='';if(r.length>1||r[0]!=='')rows.push(r);r=[]}else c+=ch}
 if(c!==''||r.length){r.push(c);rows.push(r)}const h=rows.shift();return rows.map(x=>Object.fromEntries(h.map((k,i)=>[k,x[i]??''])))};
const get=(u,j)=>fetch(u,{cache:'no-cache'}).then(r=>{if(!r.ok)throw new Error(u+' '+r.status);return j?r.json():r.text()});
const [tPr,tPts,tSrc,tUn,tFl,tTr,world,tPays,tBiens,tZones,tIdx,tInf]=await Promise.all([get('data/produits.csv'),get('data/points.csv'),get('data/sources.csv'),get('data/unites.csv'),get('data/flux.csv'),get('data/transports.csv'),get('data/monde.json',1),get('data/pays.csv'),get('data/biens.csv'),get('data/zones.csv'),get('data/pays/index.csv').catch(()=>'pays\n'),get('data/infrastructures.csv').catch(()=>'id\n')]);
const C={},W={},CP={},CPT={},S={},U={},TR={};
const css=(k,a,b)=>document.documentElement.style.setProperty('--'+k,`light-dark(${a},${b})`);
for(const p of CSV(tPr)){C[p.id]={n:p.nom,cat:p.categorie};css(p.id,p.couleur_clair,p.couleur_sombre);}
for(const t of CSV(tTr)){TR[t.id]={n:t.nom,t:t.explication};css('t-'+t.id,t.couleur_clair,t.couleur_sombre);}
/* cinq mesures qu'on ne mélange jamais : tonnage, valeur, conteneurs, puissance, électricité. k = échelle de l'épaisseur des lignes */
const MES={tonnage:{u:'Mt/an',s:'Mt',k:1,n:'en tonnage'},valeur:{u:'Md$/an',s:'Md$',k:1,n:'en valeur'},conteneurs:{u:'M EVP/an',s:'M EVP',k:10,n:'en conteneurs'},puissance:{u:'GW/an',s:'GW',k:2,n:'en puissance de panneaux'},energie:{u:'TWh/an',s:'TWh',k:4,n:'en électricité'}};
const CAT={energie:'Énergie',metaux:'Métaux et minerais',alimentation:'Alimentation et engrais',matieres:'Matières premières',manufactures:'Biens manufacturés',dechets:'Déchets'};
for(const p of CSV(tPts)){W[p.id]=[+p.lon,+p.lat];if(p.point_de_passage==='oui'){CP[p.id]=p.nom;CPT[p.id]=p.description;}}
for(const s of CSV(tSrc))S[s.id]=[s.titre,s.url];
for(const u of CSV(tUn))U[u.unite]={m:u.mesure,k:+u.facteur};
const Z={};for(const z of CSV(tZones))Z[z.nom]=z.pays.split(/\s+/).filter(Boolean);
const F=CSV(tFl).map(x=>({id:x.id,pa:Z[x.origine]||[],pb:Z[x.destination]||[],c:x.produit,a:x.origine,b:x.destination,v:+x.valeur,u:x.unite,ms:U[x.unite]?.m,mt:+x.valeur*(U[x.unite]?.k??NaN),tr:x.transport.split(/\s+/).filter(Boolean),y:x.annee,q:x.qualite==='publié'?'':x.qualite,qm:x.methode,m:x.mode,r:x.route.split(/\s+/).filter(Boolean),s:x.sources.split(/\s+/).filter(Boolean),t:x.explication}))
 .filter(f=>{const ok=C[f.c]&&MES[f.ms]&&isFinite(f.mt)&&f.tr.length&&f.tr.every(k=>TR[k])&&f.r.length>1&&f.r.every(k=>W[k])&&f.s.every(k=>S[k]);if(!ok)console.warn('Flux ignoré (données incomplètes) :',f.id);return ok;});
/* infrastructures : câbles, ports, canaux, chantiers de démolition. Une couche à part : ce ne sont pas des flux de marchandises */
const TY={cable:{n:'Câbles sous-marins',t:'Câble sous-marin de données'},port:{n:'Grands ports',t:'Port à conteneurs'},canal:{n:'Canaux',t:'Canal'},demolition:{n:'Démolition navale',t:'Chantier de démolition navale'}};
const INF=CSV(tInf).filter(x=>x.id&&TY[x.type]).map(x=>({id:x.id,ty:x.type,n:x.nom,ll:x.type==='canal'?W[x.passage]:x.lon!==''?[+x.lon,+x.lat]:null,tr:x.trace.split(/\s+/).filter(Boolean).map(t=>t.split('/').map(Number)),cp:x.passage,v:x.valeur===''?null:+x.valeur,u:x.unite,y:x.annee,s:x.sources.split(/\s+/).filter(k=>S[k]),t:x.explication}))
 .filter(x=>x.ty==='cable'?x.tr.length>1:!!x.ll);
const infOn=new Set();
const nv=x=>x.toLocaleString('fr-FR',{maximumFractionDigits:2});
const nf=(x,d)=>x.toLocaleString('fr-FR',{maximumFractionDigits:d??(x<1?2:x<10?1:0)});
/* réseau routier européen (data/routes.csv, Eurostat road_go_ia_rc) : une ligne fine par paire de pays et par sens,
   tracée entre deux centres routiers (data/centres_routiers.csv) et légèrement courbée à droite pour séparer l'aller du retour */
const [tRt,tCr]=await Promise.all([get('data/routes.csv'),get('data/centres_routiers.csv')]).catch(e=>{console.warn(e);return['origine\n','iso3\n']});
const NP={};const EN={NLD:'aux',PRT:'au',LUX:'au',GBR:'au',DNK:'au',LIE:'au',MNE:'au',XKX:'au',BLR:'au',GIB:'à',MCO:'à',MLT:'à',CYP:'à',SMR:'à',AND:'en'},en=(i,n)=>`${EN[i]||'en'} ${n}`,dV=n=>/^[AEIOUYÉÈÊÎÔH]/i.test(n)?`d’${n}`:`de ${n}`;for(const p of CSV(tPays))NP[p.iso3]=p.nom;const CR={};for(const c of CSV(tCr))CR[c.iso3]=c;
const RT=CSV(tRt).filter(x=>CR[x.origine]&&CR[x.destination]&&+x.kt>0&&S[x.source]).sort((a,b)=>b.kt-a.kt);
const RKT=Object.fromEntries(RT.map(x=>[x.origine+x.destination,+x.kt]));
RT.forEach((x,n)=>{const o=x.origine,d=x.destination,A=CR[o],B=CR[d],ax=+A.lon,ay=+A.lat,bx=+B.lon,by=+B.lat,L=Math.hypot(bx-ax,by-ay)||1,h=Math.min(.12*L,1.2);
 for(const[k,c]of[[o,A],[d,B]])W['R'+k]??=[+c.lon,+c.lat];
 const mid=[];for(const t of[.25,.5,.75]){const b=4*t*(1-t)*h;mid.push('R'+o+d+t);W['R'+o+d+t]=[ax+(bx-ax)*t+(by-ay)/L*b,ay+(by-ay)*t-(bx-ax)/L*b];}
 const mt=x.kt/1000,ret=RKT[d+o],a=NP[o]||o,b=NP[d]||d;
 F.push({id:`route-${o}-${d}`.toLowerCase(),rt:1,pa:[o],pb:[d],c:'frontiere',a,b,v:mt,u:'Mt',ms:'tonnage',mt,tr:['camion'],y:x.annee,q:'',qm:'',m:`Camions, ${dV(A.ville.split(' (')[0])} à ${B.ville.split(' (')[0]} (tracé schématique entre deux centres routiers)`,r:['R'+o,...mid,'R'+d],s:[x.source],
  t:`Marchandises chargées sur un camion ${en(o,a)} et déchargées ${en(d,b)} en ${x.annee}, toutes marchandises confondues : ${nf(mt,mt<1?2:1)} millions de tonnes, ${n+1}e liaison routière internationale d’Europe sur les ${RT.length} de la carte.${ret?` Dans l’autre sens : ${nf(ret/1000,ret<1000?2:1)} Mt.`:''} Chaque pays européen déclare ce que transportent ses propres camions, où qu’ils roulent : le chiffre additionne donc les camions de tous les pays (allemands, polonais, lituaniens…). Les camions immatriculés hors de l’UE, de la Norvège et de la Suisse (turcs, ukrainiens, britanniques…) n’y sont pas.`});});
const esc=s=>String(s).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const cv=c=>`var(--${c})`;
const $=id=>document.getElementById(id);
let filt='tous',tfilt='tous',colorBy='produit',showCP=true,sel=null,view={k:1,x:0,y:0},dims={W:0,H:0},cb={x0:0,x1:0,y0:0,y1:0};
const fig=$('fig'),svg=$('map'),panel=$('panel'),tip=$('tip');

/* finding */
const oilSum=F.filter(f=>f.c==='petrole'&&f.ms==='tonnage').reduce((a,f)=>a+f.mt,0),nOil=F.filter(f=>f.c==='petrole').length,fe=F.find(f=>f.id==='au-cn-fer');
const nR=F.filter(f=>f.rt).length,nM=F.length-nR;
$('th2').textContent=`Les ${nM} grands flux${nR?` et ${nR} liaisons routières`:''}, avec leurs sources`;
const bd=F.find(f=>f.id==='bd-eu-vetements');
if(fe)$('lede').innerHTML=`En tonnage, le seul minerai de fer australien vers la Chine (<b>≈ ${nf(fe.mt)} Mt/an</b>) ${fe.mt>=oilSum?'pèse plus que':`pèse à lui seul ${Math.round(fe.mt/oilSum*100)} % du tonnage de`} l’ensemble des ${nOil} flux de pétrole brut de cette carte (<b>≈ ${nf(oilSum)} Mt</b>)${bd?`, alors que les vêtements du Bangladesh vers l’Europe ne pèsent que 1,2 Mt pour <b>${nf(bd.mt)} Md$</b>`:''}. ${nM} grands flux${nR?` et ${nR} liaisons routières entre pays européens`:''}, chiffrés et sourcés, tracés sur leurs routes réelles : cliquez sur une ligne ou un détroit, filtrez par produit ou par mode de transport.`;

/* chips */
const chip=(f,lab,c)=>`<button class="chip" data-f="${f}" aria-pressed="${f==='tous'}"${c?` style="--c:${c}"><i></i>`:'>'}${lab}</button>`;
const usedTr=Object.keys(TR).filter(k=>F.some(f=>f.tr.includes(k)));
$('chips').innerHTML=`<div class="grp" role="group" aria-label="Filtrer par produit"><span class="lab">Produits</span><div class="opts cats"><div class="crow">${chip('tous','Tout')}</div>${Object.entries(CAT).filter(([ck])=>Object.values(C).some(o=>o.cat===ck)).map(([ck,cn])=>`<div class="crow">${chip('cat:'+ck,cn).replace('class="chip"','class="chip cat"')}${Object.entries(C).filter(([,o])=>o.cat===ck).map(([k,o])=>chip(k,esc(o.n.split(' (')[0]),cv(k))).join('')}</div>`).join('')}</div></div>`;
$('modes').innerHTML=`<div class="grp" role="group" aria-label="Filtrer par mode de transport"><span class="lab">Transport</span><div class="opts"><button class="chip" data-t="tous" aria-pressed="true">Tous</button>${usedTr.map(k=>`<button class="chip" data-t="${k}" aria-pressed="false" style="--c:${cv('t-'+k)}"><i></i>${esc(TR[k].n.split(' (')[0])}</button>`).join('')}</div></div><div class="grp"><span class="lab">Affichage</span><div class="opts"><span class="sub">Couleur des flux</span><div class="seg" role="group" aria-label="Colorer les flux par"><button data-col="produit" aria-pressed="true">par produit</button><button data-col="transport" aria-pressed="false">par transport</button></div><label class="tog"><input type="checkbox" id="cpt" checked> Points de passage</label></div></div>`;
const setF=v=>{filt=v;document.querySelectorAll('[data-f]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.f===v));};
const setT=v=>{tfilt=v;document.querySelectorAll('[data-t]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.t===v));};
const setCol=v=>{colorBy=v;document.querySelectorAll('[data-col]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.col===v));};
$('chips').addEventListener('click',e=>{const b=e.target.closest('[data-f]');if(!b)return;setF(b.dataset.f);if(sel&&sel.f&&!vis(sel.f))sel=null;render();});
$('modes').addEventListener('click',e=>{const b=e.target.closest('[data-t]'),c=e.target.closest('[data-col]');if(b){setT(b.dataset.t);if(b.dataset.t!=='tous')setCol('transport');if(sel&&sel.f&&!vis(sel.f))sel=null;render();}else if(c){setCol(c.dataset.col);render();}});
$('cpt').addEventListener('change',e=>{showCP=e.target.checked;render();});
const usedTy=Object.keys(TY).filter(t=>INF.some(x=>x.ty===t));
if(usedTy.length)$('infra').innerHTML=`<div class="grp" role="group" aria-label="Afficher les infrastructures"><span class="lab">Infrastructures</span><div class="opts">${usedTy.map(t=>`<button class="chip" data-ty="${t}" aria-pressed="false" style="--c:var(--inf-${t})"><i class="ti-${t}"></i>${TY[t].n}</button>`).join('')}</div></div>`;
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
 svg.innerHTML=`<g id="vp"><g transform="translate(${ox},${oy})"><path class="grat" vector-effect="non-scaling-stroke" d="${grat}"/><g id="land">${land}</g><g id="cables"></g><g id="flows"></g><g id="arcs"></g><g id="infpts"></g><g id="cps"></g></g></g>`;
 render();}

function render(){
 if(!world)return;const g=$('flows');if(!g)return;const k=view.k;
 const list=F.filter(f=>vis(f)&&(!pays||touch(f))).sort((a,b)=>width(b)-width(a));
 const on=f=>sel&&((sel.f&&sel.f===f)||(sel.cp&&f.r.includes(sel.cp)));
 g.innerHTML=list.map(f=>{const w=width(f),end=P(...W[f.r[f.r.length-1]]),o=on(f)?' on':'',c=col(f),val=f.ms==='valeur';
  return `<path class="fl ${f.ms}${f.rt?' rt':''}${o}" d="${f.d}" stroke="${c}" stroke-width="${w}" vector-effect="non-scaling-stroke"/>`+
  (val?`<path class="fl hollow${o}" d="${f.d}" stroke="var(--bg)" stroke-width="${Math.max(1,w-4)}" vector-effect="non-scaling-stroke"/>`:'')+
  (f.rt&&f.mt<2&&!o?'':`<path class="fl anim${o}" d="${f.d}" stroke="${val?c:'var(--bg)'}" stroke-width="${Math.max(1,w*.35)}" vector-effect="non-scaling-stroke"/>`)+
  (f.rt?'':`<circle class="dest" cx="${end[0]}" cy="${end[1]}" r="${(w/2+1.5)/k}" fill="${c}" stroke-width="${1.5/k}"/>`)+
  `<path class="hit" data-id="${f.id}" d="${f.d}" vector-effect="non-scaling-stroke"/>`}).join('');
 svg.classList.toggle('sel',!!sel);svg.classList.toggle('paysmode',!!pays);
 $('arcs').innerHTML=pays&&PAYS[pays]?.ll?arcsSVG(k):(ARCS=[],'');landClasses();renderPaysTable();
 renderInfra(k);
 const cg=$('cps');
 cg.innerHTML=showCP&&!pays?Object.keys(CP).filter(c=>through(c).some(vis)).map(c=>{const[x,y]=P(...W[c]);const right=!['MAL','LOM','BAB','GIB'].includes(c),dy={SUE:-6,ORM:16,BOS:-4}[c]??4;
  return `<g class="cp${sel&&sel.cp===c?' on':''}" data-cp="${c}"><circle cx="${x}" cy="${y}" r="${6/k}" stroke-width="${2.5/k}"/><text x="${x+(right?10:-10)/k}" y="${y+dy/k}" font-size="${13/k}" stroke-width="${3.5/k}" text-anchor="${right?'start':'end'}">${esc(CP[c])}</text></g>`}).join(''):'';
 const vp=$('vp');vp.setAttribute('transform',`translate(${view.x},${view.y}) scale(${k})`);
 fig.classList.toggle('zoomed',k>1.01);
 renderPanel(list);}

function renderInfra(k){const on=x=>infOn.has(x.ty),is=x=>sel&&sel.inf===x.id?' on':'';
 $('cables').innerHTML=INF.filter(x=>x.ty==='cable'&&on(x)).map(x=>`<path class="cab${is(x)}" d="${x.d}" vector-effect="non-scaling-stroke"/><path class="hit" data-inf="${x.id}" d="${x.d}" vector-effect="non-scaling-stroke"/>`).join('');
 const mxp=Math.max(1,...INF.filter(x=>x.ty==='port').map(x=>x.v||0));
 $('infpts').innerHTML=INF.filter(x=>x.ty!=='cable'&&on(x)).map(x=>{const[cx,cy]=P(...x.ll);
  if(x.ty==='port'){const r=(3+9*Math.sqrt((x.v||0)/mxp))/k;return `<circle class="port${is(x)}" data-inf="${x.id}" cx="${cx}" cy="${cy}" r="${r}" stroke-width="${1.5/k}"/>`;}
  if(x.ty==='canal'){const r=9/k;return `<path class="canal${sel&&sel.cp===x.cp?' on':''}" data-inf="${x.id}" d="M${cx},${cy-r}L${cx+r},${cy}L${cx},${cy+r}L${cx-r},${cy}Z" stroke-width="${2/k}"/>`;}
  const r=6/k;return `<rect class="demo${is(x)}" data-inf="${x.id}" x="${cx-r}" y="${cy-r}" width="${2*r}" height="${2*r}" stroke-width="${1.5/k}"/>`;}).join('');}
const infVal=x=>x.v==null?'':`${nf(x.v,x.v<100?2:0)} ${x.u==='M EVP'?'M EVP':esc(x.u)}`;
const infSub=x=>x.ty==='cable'?`${x.v!=null?'capacité théorique · ':''}en service depuis ${esc(x.y)}`:x.ty==='port'?`conteneurs manutentionnés en ${esc(x.y)}`:x.ty==='canal'?`passages de navires · ${esc(x.y)}`:`navires démolis en ${esc(x.y)}`;
const infSrc=x=>x.s.map(k=>`<li><a href="${esc(S[k][1])}" target="_blank" rel="noopener">${esc(S[k][0])}</a></li>`).join('');
function infList(){if(!infOn.size)return '';return `<h4>Infrastructures</h4><div class="sub">Des équipements fixes, pas des flux : leur taille ne se compare pas à celle des lignes.</div>`+[...infOn].map(ty=>{const l=INF.filter(x=>x.ty===ty).sort((a,b)=>(b.v||0)-(a.v||0)),mx=Math.max(1,...l.map(x=>x.v||0));
 return `<div class="sub mh">${TY[ty].n}</div><div class="rows">`+l.map(x=>`<button class="row" data-inf="${x.id}" style="--c:var(--inf-${ty})"><span>${esc(x.n)}</span><span class="v">${infVal(x)}</span>${ty==='cable'?'':`<span class="tr"><span style="width:${((x.v||0)/mx*100).toFixed(1)}%"></span></span>`}</button>`).join('')+`</div>`;}).join('');}
/* barres : une échelle par mesure, jamais de tonnes comparées à des dollars */
function bars(list){return Object.keys(MES).map(m=>{const l=list.filter(f=>f.ms===m);if(!l.length)return'';const mx=Math.max(...l.map(f=>f.mt));
 return `<div class="sub mh">${MES[m].n} (${MES[m].u})</div><div class="rows">`+l.slice(0,30).map(f=>`<button class="row" data-id="${f.id}" style="--c:${col(f)}"><span>${esc(f.a)} → ${esc(f.b)}</span><span class="v">${qty(f)}</span><span class="tr"><span style="width:${(f.mt/mx*100).toFixed(1)}%"></span></span></button>`).join('')+`</div>`+(l.length>30?`<div class="sub">… et ${l.length-30} flux plus petits, visibles sur la carte (survolez une ligne).</div>`:'');}).join('');}
/* poids de chaque mode de transport : un flux qui combine deux modes compte dans chacun */
function modeBars(list){return Object.keys(MES).map(m=>{const l=list.filter(f=>f.ms===m);if(!l.length)return'';
 const t=usedTr.map(k=>[k,l.filter(f=>f.tr.includes(k)).reduce((a,f)=>a+f.mt,0)]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);const mx=t[0][1];
 return `<div class="sub mh">${MES[m].n} (${MES[m].u})</div><div class="rows">`+t.map(([k,v])=>`<button class="row" data-mode="${k}" style="--c:${cv('t-'+k)}"><span>${esc(TR[k].n)}</span><span class="v">${nf(v)} ${MES[m].s}</span><span class="tr"><span style="width:${(v/mx*100).toFixed(1)}%"></span></span></button>`).join('')+`</div>`;}).join('');}
const trTags=f=>f.tr.map(k=>`<span class="tag" style="--c:${cv('t-'+k)}"><i></i>${esc(TR[k].n)}</span>`).join(' ');
function srcs(f){return f.s.map(k=>`<li><a href="${esc(S[k][1])}" target="_blank" rel="noopener">${esc(S[k][0])}</a></li>`).join('');}
function renderPanel(list){
 if(sel&&sel.inf){const x=INF.find(i=>i.id===sel.inf);
  panel.innerHTML=`<button class="back" data-back>← Tous les flux</button><div class="tag" style="--c:var(--inf-${x.ty})"><i></i>${TY[x.ty].t}</div><h3>${esc(x.n)}</h3>${x.v!=null?`<div class="big">${infVal(x)}</div>`:''}<div class="sub">${infSub(x)}</div><p>${esc(x.t)}</p>${x.ty==='cable'?`<p class="sub">Tracé schématique. Environ 600 câbles sous-marins sont en service dans le monde ; ils portent plus de 99 % du trafic de données entre continents, loin devant les satellites.</p>`:''}<div class="sub">Sources</div><ul>${infSrc(x)}${x.ty==='cable'?infSrc({s:['tgNb','tg99'].filter(k=>S[k]&&!x.s.includes(k))}):''}</ul>`;return;}
 if(sel&&sel.f){const f=sel.f;const cps=f.r.filter(k=>CP[k]);
  panel.innerHTML=`<button class="back" data-back>← Tous les flux</button><div class="tag" style="--c:${cv(f.c)}"><i></i>${C[f.c].n} · ${CAT[C[f.c].cat]}</div><h3>${esc(f.a)} → ${esc(f.b)}</h3>
  <div class="big">${nv(f.v)} ${esc(f.u)}</div><div class="sub">${f.ms==='tonnage'?`≈ ${nf(f.mt)} Mt/an`:f.ms==='valeur'?'valeur par an, pas un tonnage':f.ms==='puissance'?'puissance de panneaux par an, pas un tonnage':f.ms==='energie'?'électricité par an, pas un tonnage':'conteneurs par an'} · ${esc(f.y)}${f.q?` <span class="q e" title="${esc(f.qm)}">${esc(f.q)}</span>`:' <span class="q">publié</span>'}</div>
  ${f.qm?`<div class="sub" style="margin-top:4px">${esc(f.qm)}</div>`:''}
  <div class="sub" style="margin-top:12px">Transport : ${esc(f.m)}</div><div class="trs">${trTags(f)}</div>
  <p>${esc(f.t)}</p>${cps.length?`<div class="sub">Passe par</div><div class="pass">${cps.map(c=>`<button data-cp="${c}">${esc(CP[c])}</button>`).join('')}</div>`:''}
  <div class="sub">Sources</div><ul>${srcs(f)}</ul>`;return;}
 if(sel&&sel.cp){const c=sel.cp,fl=through(c).sort((a,b)=>width(b)-width(a));
  panel.innerHTML=`<button class="back" data-back>← Tous les flux</button><div class="tag" style="--c:var(--pt)"><i></i>Point de passage</div><h3>${esc(CP[c])}</h3><p>${esc(CPT[c])}</p>${INF.filter(x=>x.ty==='canal'&&x.cp===c).map(x=>`<div class="big">${infVal(x)}</div><div class="sub">${infSub(x)}</div><p>${esc(x.t)}</p><div class="sub">Sources</div><ul>${infSrc(x)}</ul><h4>Les flux de cette carte</h4>`).join('')}
  <div class="big">${sumBy(fl).join('<br>')}</div><div class="sub">pour les ${fl.length} flux de cette carte qui y passent (une partie seulement du trafic réel)</div>${bars(fl)}`;return;}
 if(pays)return renderPays(list);
 const fn=filt==='tous'?'Tous produits':filt.startsWith('cat:')?CAT[filt.slice(4)]:C[filt].n,tn=tfilt==='tous'?'':' · '+TR[tfilt].n;
 if(!list.length){panel.innerHTML=`<div class="sub">${esc(fn+tn)}</div><p>Aucun flux de cette carte ne correspond à ce filtre.</p>${infList()}`;return;}
 const tot=sumBy(list);
 panel.innerHTML=`<div class="sub">${esc(fn+tn)} · ${list.length} flux</div><div class="big tot">${tot.join('<br>')}</div><div class="sub">cumul des flux affichés ; tonnes, dollars, conteneurs, gigawatts et TWh ne s’additionnent pas</div>
 <h4>Par mode de transport</h4><div class="sub">Cliquez pour filtrer. Un flux qui combine deux modes compte dans chacun.</div>${modeBars(list)}
 <h4>Flux, du plus gros au plus petit</h4>${bars(list)}${infList()}`;}

/* ---- Mon pays : ce qui entre et ce qui sort d'un pays ---- */
const PAYS={};for(const p of CSV(tPays))PAYS[p.iso3]={n:p.nom,i2:p.iso2,ll:p.lon!==''?[+p.lon,+p.lat]:null};
const BIENS={};for(const b of CSV(tBiens))BIENS[b.code]={n:b.nom,g:b.groupe,t:b.explication};
const GRP={energie:'Énergie',alimentation:'Alimentation',metaux:'Minerais et métaux',industrie:'Biens manufacturés'};
const IDX={};for(const r of CSV(tIdx))if(r.pays)IDX[r.pays]={an:r.annee,imp:+r.import_total_meur,exp:+r.export_total_meur,dep:r.dependance_energetique===''?null:+r.dependance_energetique,ane:r.annee_energie};
const UE=new Set(Z['Union européenne']||[]);
const UNI={'M€':'M€','kt':'milliers de tonnes','Mm3':'millions de m³'};
let pays=null,pdir='import',pbien=null;const PD={};
const nomP=i=>PAYS[i]?.n||i;
const de=n=>/^[AEIOUYÉÈÊÎÔH]/i.test(n)?`d’${n}`:`de ${n}`;
const eur=m=>m>=1000?`${nf(m/1000,m>=1e4?0:1)} Md€`:`${nf(m,m<10?1:0)} M€`;
const touch=f=>f.pa.includes(pays)||f.pb.includes(pays);
async function loadPays(iso){if(!IDX[iso])return null;if(!PD[iso]){const rows=CSV(await get(`data/pays/${iso}.csv`));const d={};
 for(const r of rows){if(!BIENS[r.produit])continue;const o=d[r.produit]??={import:{},export:{},origine:{}};const x=o[r.sens]??={};
  if(r.partenaire==='MONDE'||r.partenaire==='HORS_UE')x[r.partenaire]={v:+r.valeur,u:r.unite,t:+r.tonnes,y:r.annee,s:r.source};
  else(x.p??=[]).push({i:r.partenaire,v:+r.valeur,u:r.unite,t:+r.tonnes});}
 PD[iso]=d;}return PD[iso];}
/* partenaires d'un produit dans un sens ; pour l'énergie importée, pays d'origine réels (Eurostat énergie) */
function parts(d,code,dir){const o=d[code];if(!o)return null;const x=o[dir];if(!x||!x.MONDE)return null;
 const og=dir==='import'&&o.origine?.MONDE&&o.origine.p?.length?o.origine:null;
 const tot=x.MONDE.v,src=og||x,base=src.MONDE.v;
 return {tot,hors:x.HORS_UE?.v,unit:src.MONDE.u,orig:!!og,y:x.MONDE.y,yo:og?.MONDE.y,s:og?og.MONDE.s:'comext',
  p:(src.p||[]).map(q=>({i:q.i,sh:q.v/base,v:q.v,u:q.u,eu:og?(tot*q.v/base):q.v,ue:dir==='import'&&!og&&UE.has(q.i)})).filter(q=>q.sh>=.005)};}
function partList(pp,n){return pp.p.slice(0,n).map(q=>`${esc(nomP(q.i))}${q.ue?'*':''} ${nf(q.sh*100,0)} %`).join(', ');}
/* arcs : un par partenaire, somme des produits suivis (en M€ ; énergie importée répartie selon les pays d'origine) */
function arcData(d){const dirs=pdir==='tous'?['import','export']:[pdir];const A={};
 for(const dir of dirs)for(const code of Object.keys(BIENS)){if(pbien&&code!==pbien)continue;const pp=parts(d,code,dir);if(!pp)continue;
  for(const q of pp.p){if(q.i===pays||!PAYS[q.i]?.ll)continue;const k=dir+q.i;const a=A[k]??={i:q.i,dir,v:0,ue:q.ue,est:false,l:[]};a.v+=q.eu;a.est||=pp.orig;a.l.push([code,q.eu]);}}
 return Object.values(A).sort((a,b)=>b.v-a.v);}
function arcPath(a){const[p0,p1]=[PAYS[a.i].ll,PAYS[pays].ll];let A=P(...p0),B=P(...p1);if(a.dir==='export')[A,B]=[B,A];
 const dx=B[0]-A[0],dy=B[1]-A[1],L=Math.hypot(dx,dy)||1,h=Math.min(.25*L,120);const cx=(A[0]+B[0])/2-dy/L*h,cy=(A[1]+B[1])/2+dx/L*h;
 return `M${A[0].toFixed(1)},${A[1].toFixed(1)}Q${cx.toFixed(1)},${cy.toFixed(1)} ${B[0].toFixed(1)},${B[1].toFixed(1)}`;}
let ARCS=[];
function arcsSVG(k){const d=PD[pays];if(!d)return '';ARCS=arcData(d);const mx=ARCS[0]?.v||1;
 return ARCS.map((a,j)=>{const w=1.2+11*Math.sqrt(a.v/mx),dd=arcPath(a),c=a.dir==='import'?'var(--imp)':'var(--exp)';
  return `<path class="arc${a.ue?' ue':''}" d="${dd}" stroke="${c}" stroke-width="${w.toFixed(1)}" vector-effect="non-scaling-stroke"/><path class="arc anim" d="${dd}" stroke="var(--bg)" stroke-width="${Math.max(1,w*.3).toFixed(1)}" vector-effect="non-scaling-stroke"/><path class="hit" data-arc="${j}" d="${dd}" vector-effect="non-scaling-stroke"/>`}).join('')+
  (()=>{const[x,y]=P(...PAYS[pays].ll);return `<circle class="me" cx="${x}" cy="${y}" r="${7/k}" stroke-width="${2.5/k}"/>`})();}
function arcTip(a){const top=a.l.sort((x,y)=>y[1]-x[1]).slice(0,3).map(([c,v])=>`${BIENS[c].n.split(' (')[0].toLowerCase()} ${eur(v)}`).join(', ');
 return `${a.dir==='import'?`${nomP(a.i)} → ${nomP(pays)}`:`${nomP(pays)} → ${nomP(a.i)}`} · ${a.est?'≈ ':''}${eur(a.v)} · ${top}${a.ue?' · pays de l’UE par où la marchandise est passée':''}`;}
function landClasses(){const part=new Set(ARCS.map(a=>a.i));document.querySelectorAll('#land path').forEach(p=>{const i=p.dataset.iso;p.classList.toggle('me',i===pays);p.classList.toggle('pt',!!pays&&part.has(i));});}

function headline(d,ix){const B=Object.keys(BIENS).filter(c=>d[c]?.import?.MONDE);
 const ex=[['2709','Pétrole brut'],['0901','Café'],['1801','Cacao'],['8517','Téléphones'],['8542','Puces'],['64','Chaussures']].map(([c,l])=>{const pp=parts(d,c,'import');if(!pp)return '';const hp=pp.p.filter(q=>!q.ue&&q.i!==pays).slice(0,3);return hp.length?`<li><b>${l}</b> : ${esc(hp.map(q=>nomP(q.i)).join(', '))}</li>`:''}).filter(Boolean).slice(0,5);
 const net=B.filter(c=>(d[c].import.MONDE.v)>(d[c].export?.MONDE?.v||0)).length;
 const sup=new Set();for(const c of B){const pp=parts(d,c,'import');for(const q of pp.p)if(q.i!==pays)sup.add(q.i);}
 return `${ix.dep!=null&&ix.dep>0?`<div class="big tot">${nf(ix.dep,0)} %</div><div class="sub">de l’énergie consommée dans le pays est importée (Eurostat, ${esc(ix.ane)})</div>`:''}<p class="hl">Sur les ${Object.keys(BIENS).length} produits essentiels suivis ici, <b>${B.length}</b> sont achetés à l’étranger, et pour <b>${net}</b> d’entre eux le pays en achète plus qu’il n’en vend. Les principaux fournisseurs se trouvent dans <b>${sup.size} pays</b>.</p>${ex.length?`<div class="sub mh">D’où viennent…</div><ul class="ex">${ex.join('')}</ul>`:''}`;}
function renderPays(list){const n=nomP(pays),ix=IDX[pays],d=PD[pays],mine=list;
 const seg=`<div class="seg" role="group" aria-label="Sens des échanges">${[['import','Ce qui entre'],['export','Ce qui sort'],['tous','Les deux']].map(([k,l])=>`<button data-pdir="${k}" aria-pressed="${pdir===k}">${l}</button>`).join('')}</div>`;
 const flows=mine.length?`<h4>Grands flux de la carte qui concernent ce pays</h4><div class="sub">Directement ou parce que le pays fait partie de la zone de destination (Europe, UE…).</div>${bars(mine)}`:'';
 let h=`<button class="back" data-back>← Tous les flux</button><div class="tag" style="--c:var(--imp)"><i></i>Mon pays</div><h3>${esc(n)}</h3>`;
 if(!ix){panel.innerHTML=h+`<p>Pas encore de données détaillées pour ce pays : PhysFlow couvre pour l’instant en détail les 27 pays de l’Union européenne (source Eurostat).</p>${flows||'<p>Aucun des grands flux de la carte ne le concerne directement.</p>'}`;return;}
 if(!d){panel.innerHTML=h+'<p class="sub">Chargement…</p>';return;}
 if(pbien){const b=BIENS[pbien];h+=`<button class="back" data-pbien="">← Tous les produits</button><div class="tag" style="--c:var(--${pdir==='export'?'exp':'imp'})"><i></i>${GRP[b.g]}</div><h3>${esc(b.n)}</h3><p>${esc(b.t)}</p>`;
  for(const dir of pdir==='tous'?['import','export']:[pdir]){const pp=parts(d,pbien,dir);if(!pp){h+=`<p class="sub">${dir==='import'?'Aucune importation':'Aucune exportation'} enregistrée.</p>`;continue;}
   const mx=pp.p[0]?.sh||1;
   h+=`<div class="sub mh">${dir==='import'?'Importé':'Exporté'} en ${esc(pp.y)}</div><div class="big tot">${eur(pp.tot)}</div>${pp.hors!=null&&!pp.orig?`<div class="sub">dont ${nf(pp.hors/pp.tot*100,0)} % ${dir==='import'?'en provenance directe de pays':'vers des pays'} hors UE</div>`:''}
   <div class="sub mh">${pp.orig?`Par pays d’origine (${esc(UNI[pp.unit]||pp.unit)}, ${esc(pp.yo)})`:dir==='import'?'Principaux fournisseurs':'Principaux clients'}</div><div class="rows">${pp.p.map(q=>`<div class="row" style="--c:var(--${dir==='import'?'imp':'exp'})"><span>${esc(nomP(q.i))}${q.ue?' *':''}</span><span class="v">${nf(q.sh*100,0)} % · ${pp.orig?`${nf(q.v)} ${esc(pp.unit==='Mm3'?'Mm³':pp.unit)}`:eur(q.v)}</span><span class="tr"><span style="width:${(q.sh/mx*100).toFixed(1)}%"></span></span></div>`).join('')}</div>`;}
  h+=`<p class="sub">* Pays de l’Union européenne : pour le commerce entre pays de l’UE, la statistique indique le pays d’où la marchandise a été expédiée, pas celui où elle a été produite. Du café brésilien débarqué à Rotterdam compte ainsi comme venant des Pays-Bas.</p>`;
  panel.innerHTML=h;return;}
 h+=seg+`<div class="sub"><span style="color:var(--imp)">━ ce qui entre</span> · <span style="color:var(--exp)">━ ce qui sort</span> · ┅ via un autre pays de l’UE</div>`+headline(d,ix);
 for(const[g,gn]of Object.entries(GRP)){const rows=Object.keys(BIENS).filter(c=>BIENS[c].g===g).map(c=>{const dirs=pdir==='tous'?['import','export']:[pdir];const ps=dirs.map(dir=>[dir,parts(d,c,dir)]).filter(x=>x[1]);return ps.length?[c,ps]:null}).filter(Boolean);
  if(!rows.length)continue;h+=`<h4>${gn}</h4><div class="rows">`+rows.map(([c,ps])=>`<button class="row prow" data-pbien="${c}"><span>${esc(BIENS[c].n)}</span><span class="v">${ps.map(([dir,pp])=>`<span class="${dir}">${dir==='import'?'↓':'↑'} ${eur(pp.tot)}</span>`).join(' ')}</span><span class="who">${ps.map(([dir,pp])=>`${dir==='import'?'de':'vers'} ${partList(pp,3)}`).join(' · ')}</span></button>`).join('')+`</div>`;}
 h+=`<p class="sub">↓ importé, ↑ exporté, en ${esc(ix.an)}. Cliquez sur un produit pour voir tous ses fournisseurs. * pays de l’UE par où la marchandise est passée (voir la note sous la carte).</p>`+flows;
 panel.innerHTML=h;}
function renderPaysTable(){const sec=$('paysSec');if(!pays||!PD[pays]){sec.hidden=true;return;}const d=PD[pays],n=nomP(pays),ix=IDX[pays];sec.hidden=false;
 $('paysH2').textContent=`Tout ce qui entre en ${n} et tout ce qui en sort`;
 $('paysTbl').querySelector('tbody').innerHTML=Object.entries(GRP).map(([g,gn])=>{const cs=Object.keys(BIENS).filter(c=>BIENS[c].g===g&&d[c]);if(!cs.length)return '';
  return `<tr class="grp-h"><th colspan="5">${gn}</th></tr>`+cs.map(c=>{const pi=parts(d,c,'import'),pe=parts(d,c,'export');return `<tr data-pbien="${c}"><td data-l="Produit">${esc(BIENS[c].n)}</td><td class="n" data-l="Importé">${pi?eur(pi.tot):'—'}</td><td data-l="D’où">${pi?partList(pi,5)+(pi.orig?' <span class="q">pays d’origine</span>':''):''}</td><td class="n" data-l="Exporté">${pe?eur(pe.tot):'—'}</td><td data-l="Vers où">${pe?partList(pe,5):''}</td></tr>`}).join('');}).join('');
 const srcs=new Set(['comext']);for(const c in d)if(d[c].origine?.MONDE)srcs.add(d[c].origine.MONDE.s);if(ix.dep!=null)srcs.add('nrgIndId');
 $('paysSrc').innerHTML=`Valeurs en euros de ${esc(ix.an)}, pourcentages en part de la valeur (ou du volume pour l’énergie). Sources : ${[...srcs].filter(k=>S[k]).map(k=>`<a href="${esc(S[k][1])}" target="_blank" rel="noopener">${esc(S[k][0])}</a>`).join(' ; ')}.`;}
async function setPays(iso,push=true){pays=iso||null;pbien=null;sel=null;$('pq').value=pays?nomP(pays):'';$('pclear').hidden=!pays;closeList();
 if(push)try{history.replaceState(null,'',pays?'#pays='+pays:location.pathname+location.search)}catch(e){}
 render();if(pays&&IDX[pays]&&!PD[pays]){try{await loadPays(pays)}catch(e){console.error(e)}if(pays===iso)render();}}
/* liste déroulante avec recherche */
const norm=s=>s.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
const MAPISO=new Set(world.map(c=>c.i==='-99'?'XKX':c.i));
const CHOIX=Object.keys(PAYS).filter(i=>IDX[i]||MAPISO.has(i)).sort((a,b)=>nomP(a).localeCompare(nomP(b),'fr'));
$('paysbar').innerHTML=`<div class="grp"><label class="lab" for="pq">Mon pays</label><div class="opts"><div class="combo"><input id="pq" type="text" role="combobox" aria-expanded="false" aria-controls="pl" aria-autocomplete="list" autocomplete="off" spellcheck="false" placeholder="Choisir un pays, par ex. Belgique"><button class="cbt" id="pbt" tabindex="-1" aria-label="Ouvrir la liste des pays">▾</button><ul id="pl" role="listbox" hidden></ul></div><button class="chip" id="pclear" hidden>Retirer ✕</button><span class="sub">ou cliquez sur un pays de la carte : ce qui y entre, ce qui en sort, et d’où.</span></div></div>`;
const pq=$('pq'),pl=$('pl');let act=-1;
function openList(){const q=norm(pq.value.trim());const m=CHOIX.filter(i=>!q||norm(nomP(i)).includes(q)||(pays&&pq.value===nomP(pays)));
 const a=m.filter(i=>IDX[i]),b=m.filter(i=>!IDX[i]);
 pl.innerHTML=(a.length?`<li class="gh" role="presentation">Union européenne : données détaillées</li>`+a.map(i=>`<li role="option" data-iso="${i}">${esc(nomP(i))}</li>`).join(''):'')+(b.length?`<li class="gh" role="presentation">Autres pays : grands flux seulement</li>`+b.map(i=>`<li role="option" data-iso="${i}">${esc(nomP(i))}</li>`).join(''):'')||'<li class="gh">Aucun pays ne correspond</li>';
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
function pick(id){const f=F.find(x=>x.id===id);if(!f)return;sel={f};if(!visP(f))setF('tous');if(!visT(f))setT('tous');try{history.replaceState(null,'','#'+id)}catch(e){}render();if(innerWidth<900)panel.scrollIntoView({behavior:'smooth',block:'start'});}
function pickInf(id){const x=INF.find(i=>i.id===id);if(!x)return;if(x.ty==='canal')return pickCP(x.cp);sel={inf:id};render();if(innerWidth<900)panel.scrollIntoView({behavior:'smooth',block:'start'});}
function pickCP(c){sel={cp:c};render();if(innerWidth<900)panel.scrollIntoView({behavior:'smooth',block:'start'});}
function clear(){sel=null;try{history.replaceState(null,'',pays?'#pays='+pays:location.pathname+location.search)}catch(e){}render();}
panel.addEventListener('click',e=>{const pd=e.target.closest('[data-pdir]');if(pd){pdir=pd.dataset.pdir;return render();}const pb=e.target.closest('[data-pbien]');if(pb){pbien=pb.dataset.pbien||null;return render();}if(pays&&!sel&&e.target.closest('[data-back]'))return setPays(null);const ib=e.target.closest('[data-inf]');if(ib)return pickInf(ib.dataset.inf);const r=e.target.closest('[data-id]');if(r)return pick(r.dataset.id);const md=e.target.closest('[data-mode]');if(md){setT(md.dataset.mode);setCol('transport');return render();}const c=e.target.closest('[data-cp]');if(c)return pickCP(c.dataset.cp);if(e.target.closest('[data-back]'))clear();});
$('tbl').addEventListener('click',e=>{if(e.target.closest('a'))return;const r=e.target.closest('tr[data-id]');if(r){pick(r.dataset.id);fig.scrollIntoView({behavior:'smooth',block:'start'});}});
let drag=null,moved=false;
svg.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,vx:view.x,vy:view.y};moved=false;});
addEventListener('pointermove',e=>{
 if(drag){const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.hypot(dx,dy)>4){moved=true;fig.classList.add('drag');}if(moved){view.x=drag.vx+dx;view.y=drag.vy+dy;clamp();$('vp').setAttribute('transform',`translate(${view.x},${view.y}) scale(${view.k})`);}tip.style.display='none';return;}
 const h=e.target.closest&&e.target.closest('#map .hit, #map .cp, #map [data-inf], #map #land path');
 if(h){const t=h.dataset.id?F.find(f=>f.id===h.dataset.id):null;const ix=h.dataset.inf?INF.find(x=>x.id===h.dataset.inf):null;tip.textContent=ix?`${ix.n}${ix.v!=null?' · '+infVal(ix).replace(/&#39;/g,"'"):''} · ${TY[ix.ty].t.toLowerCase()}`:h.dataset.arc!=null?arcTip(ARCS[+h.dataset.arc]):h.dataset.iso?nomP(h.dataset.iso)+(IDX[h.dataset.iso]?' · cliquez pour voir ce qui entre et sort':''):t?`${t.a} → ${t.b} · ${C[t.c].n} · ${t.tr.map(k=>TR[k].n.split(' (')[0]).join(' + ')} · ≈ ${nf(t.mt)} ${MES[t.ms].u}`:CP[h.dataset.cp];tip.style.display='block';const x=Math.min(e.clientX+14,innerWidth-270);tip.style.left=x+'px';tip.style.top=(e.clientY+14)+'px';}else tip.style.display='none';});
addEventListener('pointerup',()=>{drag=null;fig.classList.remove('drag');});
addEventListener('pointercancel',()=>{drag=null;moved=false;fig.classList.remove('drag');});
svg.addEventListener('click',e=>{if(moved){moved=false;return;}const ih=e.target.closest('[data-inf]');if(ih)return pickInf(ih.dataset.inf);const h=e.target.closest('.hit');if(h&&h.dataset.arc!=null){const a=ARCS[+h.dataset.arc];return a&&setPays(a.i);}if(h)return pick(h.dataset.id);const ld=e.target.closest('#land path');if(ld&&PAYS[ld.dataset.iso]){if(ld.dataset.iso===pays&&!sel)return;return setPays(ld.dataset.iso);}const c=e.target.closest('.cp');if(c)return pickCP(c.dataset.cp);if(sel)clear();});
function clamp(){const{W:Wd,H:Hd}=dims,k=view.k;let a=Wd-k*cb.x1,b=-k*cb.x0;view.x=a>b?(a+b)/2:Math.min(b,Math.max(a,view.x));a=Hd-k*cb.y1;b=-k*cb.y0;view.y=a>b?(a+b)/2:Math.min(b,Math.max(a,view.y));}
function zoomAt(f,cx,cy){const k0=view.k,k=Math.max(1,Math.min(8,k0*f));view.x=cx-(cx-view.x)*k/k0;view.y=cy-(cy-view.y)*k/k0;view.k=k;clamp();render();}
$('zin').onclick=()=>zoomAt(1.6,dims.W/2,dims.H/2);$('zout').onclick=()=>zoomAt(1/1.6,dims.W/2,dims.H/2);$('zre').onclick=()=>draw();
svg.addEventListener('wheel',e=>{if(!(e.ctrlKey||e.metaKey))return;e.preventDefault();const b=svg.getBoundingClientRect();zoomAt(e.deltaY<0?1.25:0.8,e.clientX-b.left,e.clientY-b.top);},{passive:false});
addEventListener('keydown',e=>{if(e.key!=='Escape'||e.target===$('pq'))return;if(sel)clear();else if(pbien){pbien=null;render();}else if(pays)setPays(null);});

/* table */
const RTOP=new Set(F.filter(f=>f.rt).slice(0,20));
$('tbl').querySelector('tbody').innerHTML=F.filter(f=>!f.rt||RTOP.has(f)).sort((a,b)=>a.c===b.c?width(b)-width(a):Object.keys(C).indexOf(a.c)-Object.keys(C).indexOf(b.c)).map(f=>`<tr data-id="${f.id}"><td data-l="Flux">${esc(f.a)} → ${esc(f.b)}</td><td data-l="Produit"><span class="tag" style="--c:${cv(f.c)}"><i></i>${C[f.c].n}</span></td><td class="n" data-l="Volume publié">${nv(f.v)} ${esc(f.u)}${f.q?` <span class="q e">${esc(f.q)}</span>`:''}</td><td class="n" data-l="Mesure commune">${nf(f.mt)} ${MES[f.ms].u}</td><td data-l="Transport">${f.tr.map(k=>`<span class="tag" style="--c:${cv('t-'+k)}"><i></i>${esc(TR[k].n.split(' (')[0])}</span>`).join('<br>')}</td><td data-l="Année">${esc(f.y)}</td><td class="src" data-l="Source">${f.s.map(k=>`<a href="${esc(S[k][1])}" target="_blank" rel="noopener">${esc(S[k][0].split(' : ')[0])}</a>`).join('')}</td></tr>`).join('')+(nR>20?`<tr><td colspan="7" class="sub">… et ${nR-20} autres liaisons routières entre pays européens, de ${nf(Math.min(...F.filter(f=>f.rt).map(f=>f.mt)),2)} à ${nf([...F.filter(f=>f.rt)][20].mt)} Mt/an : toutes sur la carte (filtre Camion) et dans le fichier <a href="data/routes.csv">data/routes.csv</a>.</td></tr>`:'');

let lastW=0;const ro=new ResizeObserver(()=>{if(fig.clientWidth===lastW)return;lastW=fig.clientWidth;draw();});
$('loading').remove();ro.observe(fig);draw();{const h=location.hash.slice(1);if(h.startsWith('pays=')&&PAYS[h.slice(5)])setPays(h.slice(5),false);else if(h&&F.some(f=>f.id===h))pick(h);}
renderPanel(F.filter(f=>vis(f)&&(!pays||touch(f))).sort((a,b)=>width(b)-width(a)));
})().catch(e=>{console.error(e);const l=document.getElementById('loading');if(l)l.textContent='Les données n’ont pas pu être chargées.';});
