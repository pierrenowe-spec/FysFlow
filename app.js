/* FysFlow, carte des flux physiques : lit data/*.csv et data/monde.json, dessine la carte en SVG (projection Natural Earth I). */
(async()=>{

const CSV=t=>{const rows=[];let r=[],c='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];
 if(q){if(ch==='"'){if(t[i+1]==='"'){c+='"';i++}else q=false}else c+=ch}
 else if(ch==='"')q=true;else if(ch===','){r.push(c);c=''}else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&t[i+1]==='\n')i++;r.push(c);c='';if(r.length>1||r[0]!=='')rows.push(r);r=[]}else c+=ch}
 if(c!==''||r.length){r.push(c);rows.push(r)}const h=rows.shift();return rows.map(x=>Object.fromEntries(h.map((k,i)=>[k,x[i]??''])))};
const get=(u,j)=>fetch(u).then(r=>{if(!r.ok)throw new Error(u+' '+r.status);return j?r.json():r.text()});
const [tPr,tPts,tSrc,tUn,tFl,tTr,world]=await Promise.all([get('data/produits.csv'),get('data/points.csv'),get('data/sources.csv'),get('data/unites.csv'),get('data/flux.csv'),get('data/transports.csv'),get('data/monde.json',1)]);
const C={},W={},CP={},CPT={},S={},U={},TR={};
const css=(k,a,b)=>document.documentElement.style.setProperty('--'+k,`light-dark(${a},${b})`);
for(const p of CSV(tPr)){C[p.id]={n:p.nom,cat:p.categorie};css(p.id,p.couleur_clair,p.couleur_sombre);}
for(const t of CSV(tTr)){TR[t.id]={n:t.nom,t:t.explication};css('t-'+t.id,t.couleur_clair,t.couleur_sombre);}
/* trois mesures qu'on ne mélange jamais : tonnage, valeur, conteneurs. k = échelle de l'épaisseur des lignes */
const MES={tonnage:{u:'Mt/an',s:'Mt',k:1,n:'en tonnage'},valeur:{u:'Md$/an',s:'Md$',k:1,n:'en valeur'},conteneurs:{u:'M EVP/an',s:'M EVP',k:10,n:'en conteneurs'}};
const CAT={matieres:'Matières premières',manufactures:'Biens manufacturés'};
for(const p of CSV(tPts)){W[p.id]=[+p.lon,+p.lat];if(p.point_de_passage==='oui'){CP[p.id]=p.nom;CPT[p.id]=p.description;}}
for(const s of CSV(tSrc))S[s.id]=[s.titre,s.url];
for(const u of CSV(tUn))U[u.unite]={m:u.mesure,k:+u.facteur};
const F=CSV(tFl).map(x=>({id:x.id,c:x.produit,a:x.origine,b:x.destination,v:+x.valeur,u:x.unite,ms:U[x.unite]?.m,mt:+x.valeur*(U[x.unite]?.k??NaN),tr:x.transport.split(/\s+/).filter(Boolean),y:x.annee,q:x.qualite==='publié'?'':x.qualite,qm:x.methode,m:x.mode,r:x.route.split(/\s+/).filter(Boolean),s:x.sources.split(/\s+/).filter(Boolean),t:x.explication}))
 .filter(f=>{const ok=C[f.c]&&MES[f.ms]&&isFinite(f.mt)&&f.tr.length&&f.tr.every(k=>TR[k])&&f.r.length>1&&f.r.every(k=>W[k])&&f.s.every(k=>S[k]);if(!ok)console.warn('Flux ignoré (données incomplètes) :',f.id);return ok;});
const nv=x=>x.toLocaleString('fr-FR',{maximumFractionDigits:2});
const nf=(x,d)=>x.toLocaleString('fr-FR',{maximumFractionDigits:d??(x<10?1:0)});
const esc=s=>String(s).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const cv=c=>`var(--${c})`;
const $=id=>document.getElementById(id);
let filt='tous',tfilt='tous',colorBy='produit',showCP=true,sel=null,view={k:1,x:0,y:0},dims={W:0,H:0},cb={x0:0,x1:0,y0:0,y1:0};
const fig=$('fig'),svg=$('map'),panel=$('panel'),tip=$('tip');

/* finding */
const oilSum=F.filter(f=>f.c==='petrole'&&f.ms==='tonnage').reduce((a,f)=>a+f.mt,0),nOil=F.filter(f=>f.c==='petrole').length,fe=F.find(f=>f.id==='au-cn-fer');
$('th2').textContent=`Les ${F.length} flux et leurs sources`;
const bd=F.find(f=>f.id==='bd-eu-vetements');
if(fe)$('lede').innerHTML=`En tonnage, le seul minerai de fer australien vers la Chine (<b>≈ ${nf(fe.mt)} Mt/an</b>) ${fe.mt>=oilSum?'pèse plus que':`pèse à lui seul ${Math.round(fe.mt/oilSum*100)} % du tonnage de`} l’ensemble des ${nOil} flux de pétrole brut de cette carte (<b>≈ ${nf(oilSum)} Mt</b>)${bd?`, alors que les vêtements du Bangladesh vers l’Europe ne pèsent que 1,2 Mt pour <b>${nf(bd.mt)} Md$</b>`:''}. ${F.length} flux, chiffrés et sourcés, tracés sur leurs routes réelles : cliquez sur une ligne ou un détroit, filtrez par produit ou par mode de transport.`;

/* chips */
const chip=(f,lab,c)=>`<button class="chip" data-f="${f}" aria-pressed="${f==='tous'}"${c?` style="--c:${c}"><i></i>`:'>'}${lab}</button>`;
const usedTr=Object.keys(TR).filter(k=>F.some(f=>f.tr.includes(k)));
$('chips').innerHTML=`<div class="grp" role="group" aria-label="Filtrer par produit"><span class="lab">Produits</span>${chip('tous','Tout')}${Object.entries(CAT).map(([ck,cn])=>chip('cat:'+ck,cn)+Object.entries(C).filter(([,o])=>o.cat===ck).map(([k,o])=>chip(k,esc(o.n.split(' (')[0]),cv(k))).join('')).join('<span class="sep"></span>')}</div>`;
$('modes').innerHTML=`<div class="grp" role="group" aria-label="Filtrer par mode de transport"><span class="lab">Transport</span><button class="chip" data-t="tous" aria-pressed="true">Tous</button>${usedTr.map(k=>`<button class="chip" data-t="${k}" aria-pressed="false" style="--c:${cv('t-'+k)}"><i></i>${esc(TR[k].n.split(' (')[0])}</button>`).join('')}</div><div class="grp"><span class="lab">Couleur</span><div class="seg" role="group" aria-label="Colorer les flux par"><button data-col="produit" aria-pressed="true">par produit</button><button data-col="transport" aria-pressed="false">par transport</button></div><label class="tog"><input type="checkbox" id="cpt" checked> Points de passage</label></div>`;
const setF=v=>{filt=v;document.querySelectorAll('[data-f]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.f===v));};
const setT=v=>{tfilt=v;document.querySelectorAll('[data-t]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.t===v));};
const setCol=v=>{colorBy=v;document.querySelectorAll('[data-col]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.col===v));};
$('chips').addEventListener('click',e=>{const b=e.target.closest('[data-f]');if(!b)return;setF(b.dataset.f);if(sel&&sel.f&&!vis(sel.f))sel=null;render();});
$('modes').addEventListener('click',e=>{const b=e.target.closest('[data-t]'),c=e.target.closest('[data-col]');if(b){setT(b.dataset.t);if(b.dataset.t!=='tous')setCol('transport');if(sel&&sel.f&&!vis(sel.f))sel=null;render();}else if(c){setCol(c.dataset.col);render();}});
$('cpt').addEventListener('change',e=>{showCP=e.target.checked;render();});

/* projection: Natural Earth I */
const D=Math.PI/180;
const ne=(lon,lat)=>{const l=lon*D,p=lat*D,p2=p*p,p4=p2*p2;return[l*(0.8707-0.131979*p2+p4*(-0.013791+p4*(0.003971*p2-0.001529*p4))),p*(1.007226+p2*(0.015085+p4*(-0.044475+0.028874*p2-0.005916*p4)))]};
const XM=ne(180,0)[0],YT=ne(0,84)[1],YB=ne(0,-58)[1];
let sc=1;
const P=(lon,lat)=>{const q=ne(lon,lat);return[(q[0]+XM)*sc,(YT-q[1])*sc]};

/* route geometry: densify with unwrapped longitudes, split at the antimeridian */
function routeParts(r){const pts=r.map(k=>W[k]);const out=[];let cur=[],prevLon=null;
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
 let land='';for(const c of world)for(const ring of c.r){land+='M'+ring.map(([x,y])=>{const q=P(x,Math.max(-58,Math.min(84,y)));return q[0].toFixed(1)+','+q[1].toFixed(1)}).join('L')+'Z';}
 let grat='';for(let lon=-180;lon<=180;lon+=30){const pts=[];for(let lat=-58;lat<=84;lat+=4)pts.push(P(lon,lat));grat+='M'+pts.map(q=>q[0].toFixed(1)+','+q[1].toFixed(1)).join('L');}
 for(let lat=-30;lat<=60;lat+=30){const pts=[];for(let lon=-180;lon<=180;lon+=5)pts.push(P(lon,lat));grat+='M'+pts.map(q=>q[0].toFixed(1)+','+q[1].toFixed(1)).join('L');}
 for(const f of F)f.d=dPath(routeParts(f.r));
 view={k:1,x:cover?Wd/2-(ox+P(62,0)[0]):0,y:0};clamp();
 svg.setAttribute('viewBox',`0 0 ${Wd} ${Hd}`);
 svg.innerHTML=`<g id="vp"><g transform="translate(${ox},${oy})"><path class="grat" vector-effect="non-scaling-stroke" d="${grat}"/><path class="land" vector-effect="non-scaling-stroke" fill-rule="evenodd" d="${land}"/><g id="flows"></g><g id="cps"></g></g></g>`;
 render();}

function render(){
 if(!world)return;const g=$('flows');if(!g)return;const k=view.k;
 const list=F.filter(vis).sort((a,b)=>width(b)-width(a));
 const on=f=>sel&&((sel.f&&sel.f===f)||(sel.cp&&f.r.includes(sel.cp)));
 g.innerHTML=list.map(f=>{const w=width(f),end=P(...W[f.r[f.r.length-1]]),o=on(f)?' on':'',c=col(f),val=f.ms==='valeur';
  return `<path class="fl ${f.ms}${o}" d="${f.d}" stroke="${c}" stroke-width="${w}" vector-effect="non-scaling-stroke"/>`+
  (val?`<path class="fl hollow${o}" d="${f.d}" stroke="var(--bg)" stroke-width="${Math.max(1,w-4)}" vector-effect="non-scaling-stroke"/>`:'')+
  `<path class="fl anim${o}" d="${f.d}" stroke="${val?c:'var(--bg)'}" stroke-width="${Math.max(1,w*.35)}" vector-effect="non-scaling-stroke"/>`+
  `<circle class="dest" cx="${end[0]}" cy="${end[1]}" r="${(w/2+1.5)/k}" fill="${c}" stroke-width="${1.5/k}"/>`+
  `<path class="hit" data-id="${f.id}" d="${f.d}" vector-effect="non-scaling-stroke"/>`}).join('');
 svg.classList.toggle('sel',!!sel);
 const cg=$('cps');
 cg.innerHTML=showCP?Object.keys(CP).filter(c=>through(c).some(vis)).map(c=>{const[x,y]=P(...W[c]);const right=!['MAL','LOM','BAB','GIB'].includes(c),dy={SUE:-6,ORM:16,BOS:-4}[c]??4;
  return `<g class="cp${sel&&sel.cp===c?' on':''}" data-cp="${c}"><circle cx="${x}" cy="${y}" r="${6/k}" stroke-width="${2.5/k}"/><text x="${x+(right?10:-10)/k}" y="${y+dy/k}" font-size="${13/k}" stroke-width="${3.5/k}" text-anchor="${right?'start':'end'}">${esc(CP[c])}</text></g>`}).join(''):'';
 const vp=$('vp');vp.setAttribute('transform',`translate(${view.x},${view.y}) scale(${k})`);
 fig.classList.toggle('zoomed',k>1.01);
 renderPanel(list);}

/* barres : une échelle par mesure, jamais de tonnes comparées à des dollars */
function bars(list){return Object.keys(MES).map(m=>{const l=list.filter(f=>f.ms===m);if(!l.length)return'';const mx=Math.max(...l.map(f=>f.mt));
 return `<div class="sub mh">${MES[m].n} (${MES[m].u})</div><div class="rows">`+l.map(f=>`<button class="row" data-id="${f.id}" style="--c:${col(f)}"><span>${esc(f.a)} → ${esc(f.b)}</span><span class="v">${qty(f)}</span><span class="tr"><span style="width:${(f.mt/mx*100).toFixed(1)}%"></span></span></button>`).join('')+`</div>`;}).join('');}
/* poids de chaque mode de transport : un flux qui combine deux modes compte dans chacun */
function modeBars(list){return Object.keys(MES).map(m=>{const l=list.filter(f=>f.ms===m);if(!l.length)return'';
 const t=usedTr.map(k=>[k,l.filter(f=>f.tr.includes(k)).reduce((a,f)=>a+f.mt,0)]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);const mx=t[0][1];
 return `<div class="sub mh">${MES[m].n} (${MES[m].u})</div><div class="rows">`+t.map(([k,v])=>`<button class="row" data-mode="${k}" style="--c:${cv('t-'+k)}"><span>${esc(TR[k].n)}</span><span class="v">${nf(v)} ${MES[m].s}</span><span class="tr"><span style="width:${(v/mx*100).toFixed(1)}%"></span></span></button>`).join('')+`</div>`;}).join('');}
const trTags=f=>f.tr.map(k=>`<span class="tag" style="--c:${cv('t-'+k)}"><i></i>${esc(TR[k].n)}</span>`).join(' ');
function srcs(f){return f.s.map(k=>`<li><a href="${esc(S[k][1])}" target="_blank" rel="noopener">${esc(S[k][0])}</a></li>`).join('');}
function renderPanel(list){
 if(sel&&sel.f){const f=sel.f;const cps=f.r.filter(k=>CP[k]);
  panel.innerHTML=`<button class="back" data-back>← Tous les flux</button><div class="tag" style="--c:${cv(f.c)}"><i></i>${C[f.c].n} · ${CAT[C[f.c].cat]}</div><h3>${esc(f.a)} → ${esc(f.b)}</h3>
  <div class="big">${nv(f.v)} ${esc(f.u)}</div><div class="sub">${f.ms==='tonnage'?`≈ ${nf(f.mt)} Mt/an`:f.ms==='valeur'?'valeur par an, pas un tonnage':'conteneurs par an'} · ${esc(f.y)}${f.q?` <span class="q e" title="${esc(f.qm)}">${esc(f.q)}</span>`:' <span class="q">publié</span>'}</div>
  ${f.qm?`<div class="sub" style="margin-top:4px">${esc(f.qm)}</div>`:''}
  <div class="sub" style="margin-top:12px">Transport : ${esc(f.m)}</div><div class="trs">${trTags(f)}</div>
  <p>${esc(f.t)}</p>${cps.length?`<div class="sub">Passe par</div><div class="pass">${cps.map(c=>`<button data-cp="${c}">${esc(CP[c])}</button>`).join('')}</div>`:''}
  <div class="sub">Sources</div><ul>${srcs(f)}</ul>`;return;}
 if(sel&&sel.cp){const c=sel.cp,fl=through(c).sort((a,b)=>width(b)-width(a));
  panel.innerHTML=`<button class="back" data-back>← Tous les flux</button><div class="tag" style="--c:var(--pt)"><i></i>Point de passage</div><h3>${esc(CP[c])}</h3><p>${esc(CPT[c])}</p>
  <div class="big">${sumBy(fl).join('<br>')}</div><div class="sub">pour les ${fl.length} flux de cette carte qui y passent (une partie seulement du trafic réel)</div>${bars(fl)}`;return;}
 const fn=filt==='tous'?'Tous produits':filt.startsWith('cat:')?CAT[filt.slice(4)]:C[filt].n,tn=tfilt==='tous'?'':' · '+TR[tfilt].n;
 if(!list.length){panel.innerHTML=`<div class="sub">${esc(fn+tn)}</div><p>Aucun flux de cette carte ne correspond à ce filtre.</p>`;return;}
 const tot=sumBy(list);
 panel.innerHTML=`<div class="sub">${esc(fn+tn)} · ${list.length} flux</div><div class="big tot">${tot.join('<br>')}</div><div class="sub">cumul des flux affichés ; tonnes, dollars et conteneurs ne s’additionnent pas</div>
 <h4>Par mode de transport</h4><div class="sub">Cliquez pour filtrer. Un flux qui combine deux modes compte dans chacun.</div>${modeBars(list)}
 <h4>Flux, du plus gros au plus petit</h4>${bars(list)}`;}

/* interactions */
function pick(id){const f=F.find(x=>x.id===id);if(!f)return;sel={f};if(!visP(f))setF('tous');if(!visT(f))setT('tous');try{history.replaceState(null,'','#'+id)}catch(e){}render();if(innerWidth<900)panel.scrollIntoView({behavior:'smooth',block:'start'});}
function pickCP(c){sel={cp:c};render();if(innerWidth<900)panel.scrollIntoView({behavior:'smooth',block:'start'});}
function clear(){sel=null;try{history.replaceState(null,'',location.pathname+location.search)}catch(e){}render();}
panel.addEventListener('click',e=>{const r=e.target.closest('[data-id]');if(r)return pick(r.dataset.id);const md=e.target.closest('[data-mode]');if(md){setT(md.dataset.mode);setCol('transport');return render();}const c=e.target.closest('[data-cp]');if(c)return pickCP(c.dataset.cp);if(e.target.closest('[data-back]'))clear();});
$('tbl').addEventListener('click',e=>{if(e.target.closest('a'))return;const r=e.target.closest('tr[data-id]');if(r){pick(r.dataset.id);fig.scrollIntoView({behavior:'smooth',block:'start'});}});
let drag=null,moved=false;
svg.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,vx:view.x,vy:view.y};moved=false;});
addEventListener('pointermove',e=>{
 if(drag){const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.hypot(dx,dy)>4){moved=true;fig.classList.add('drag');}if(moved){view.x=drag.vx+dx;view.y=drag.vy+dy;clamp();$('vp').setAttribute('transform',`translate(${view.x},${view.y}) scale(${view.k})`);}tip.style.display='none';return;}
 const h=e.target.closest&&e.target.closest('#map .hit, #map .cp');
 if(h){const t=h.dataset.id?F.find(f=>f.id===h.dataset.id):null;tip.textContent=t?`${t.a} → ${t.b} · ${C[t.c].n} · ${t.tr.map(k=>TR[k].n.split(' (')[0]).join(' + ')} · ≈ ${nf(t.mt)} ${MES[t.ms].u}`:CP[h.dataset.cp];tip.style.display='block';const x=Math.min(e.clientX+14,innerWidth-270);tip.style.left=x+'px';tip.style.top=(e.clientY+14)+'px';}else tip.style.display='none';});
addEventListener('pointerup',()=>{drag=null;fig.classList.remove('drag');});
addEventListener('pointercancel',()=>{drag=null;moved=false;fig.classList.remove('drag');});
svg.addEventListener('click',e=>{if(moved){moved=false;return;}const h=e.target.closest('.hit');if(h)return pick(h.dataset.id);const c=e.target.closest('.cp');if(c)return pickCP(c.dataset.cp);if(sel)clear();});
function clamp(){const{W:Wd,H:Hd}=dims,k=view.k;let a=Wd-k*cb.x1,b=-k*cb.x0;view.x=a>b?(a+b)/2:Math.min(b,Math.max(a,view.x));a=Hd-k*cb.y1;b=-k*cb.y0;view.y=a>b?(a+b)/2:Math.min(b,Math.max(a,view.y));}
function zoomAt(f,cx,cy){const k0=view.k,k=Math.max(1,Math.min(8,k0*f));view.x=cx-(cx-view.x)*k/k0;view.y=cy-(cy-view.y)*k/k0;view.k=k;clamp();render();}
$('zin').onclick=()=>zoomAt(1.6,dims.W/2,dims.H/2);$('zout').onclick=()=>zoomAt(1/1.6,dims.W/2,dims.H/2);$('zre').onclick=()=>draw();
svg.addEventListener('wheel',e=>{if(!(e.ctrlKey||e.metaKey))return;e.preventDefault();const b=svg.getBoundingClientRect();zoomAt(e.deltaY<0?1.25:0.8,e.clientX-b.left,e.clientY-b.top);},{passive:false});
addEventListener('keydown',e=>{if(e.key==='Escape'&&sel)clear();});

/* table */
$('tbl').querySelector('tbody').innerHTML=[...F].sort((a,b)=>a.c===b.c?width(b)-width(a):Object.keys(C).indexOf(a.c)-Object.keys(C).indexOf(b.c)).map(f=>`<tr data-id="${f.id}"><td data-l="Flux">${esc(f.a)} → ${esc(f.b)}</td><td data-l="Produit"><span class="tag" style="--c:${cv(f.c)}"><i></i>${C[f.c].n}</span></td><td class="n" data-l="Volume publié">${nv(f.v)} ${esc(f.u)}${f.q?` <span class="q e">${esc(f.q)}</span>`:''}</td><td class="n" data-l="Mesure commune">${nf(f.mt)} ${MES[f.ms].u}</td><td data-l="Transport">${f.tr.map(k=>`<span class="tag" style="--c:${cv('t-'+k)}"><i></i>${esc(TR[k].n.split(' (')[0])}</span>`).join('<br>')}</td><td data-l="Année">${esc(f.y)}</td><td class="src" data-l="Source">${f.s.map(k=>`<a href="${esc(S[k][1])}" target="_blank" rel="noopener">${esc(S[k][0].split(' : ')[0])}</a>`).join('')}</td></tr>`).join('');

let lastW=0;const ro=new ResizeObserver(()=>{if(fig.clientWidth===lastW)return;lastW=fig.clientWidth;draw();});
$('loading').remove();ro.observe(fig);draw();{const h=location.hash.slice(1);if(h&&F.some(f=>f.id===h))pick(h);}
renderPanel(F.filter(vis).sort((a,b)=>width(b)-width(a)));
})().catch(e=>{console.error(e);const l=document.getElementById('loading');if(l)l.textContent='Les données n’ont pas pu être chargées.';});
