/* FysFlow, carte des flux physiques : lit data/*.csv et data/monde.json, dessine la carte en SVG (projection Natural Earth I). */
(async()=>{

const CSV=t=>{const rows=[];let r=[],c='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];
 if(q){if(ch==='"'){if(t[i+1]==='"'){c+='"';i++}else q=false}else c+=ch}
 else if(ch==='"')q=true;else if(ch===','){r.push(c);c=''}else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&t[i+1]==='\n')i++;r.push(c);c='';if(r.length>1||r[0]!=='')rows.push(r);r=[]}else c+=ch}
 if(c!==''||r.length){r.push(c);rows.push(r)}const h=rows.shift();return rows.map(x=>Object.fromEntries(h.map((k,i)=>[k,x[i]??''])))};
const get=(u,j)=>fetch(u).then(r=>{if(!r.ok)throw new Error(u+' '+r.status);return j?r.json():r.text()});
const [tPr,tPts,tSrc,tUn,tFl,world]=await Promise.all([get('data/produits.csv'),get('data/points.csv'),get('data/sources.csv'),get('data/unites.csv'),get('data/flux.csv'),get('data/monde.json',1)]);
const C={},W={},CP={},CPT={},S={},U={};
for(const p of CSV(tPr)){C[p.id]={n:p.nom};document.documentElement.style.setProperty('--'+p.id,`light-dark(${p.couleur_clair},${p.couleur_sombre})`);}
for(const p of CSV(tPts)){W[p.id]=[+p.lon,+p.lat];if(p.point_de_passage==='oui'){CP[p.id]=p.nom;CPT[p.id]=p.description;}}
for(const s of CSV(tSrc))S[s.id]=[s.titre,s.url];
for(const u of CSV(tUn))U[u.unite]=+u.vers_mt_an;
const F=CSV(tFl).map(x=>({id:x.id,c:x.produit,a:x.origine,b:x.destination,v:+x.valeur,u:x.unite,mt:+x.valeur*(U[x.unite]??NaN),y:x.annee,q:x.qualite==='publié'?'':x.qualite,qm:x.methode,m:x.mode,r:x.route.split(/\s+/).filter(Boolean),s:x.sources.split(/\s+/).filter(Boolean),t:x.explication}))
 .filter(f=>{const ok=C[f.c]&&isFinite(f.mt)&&f.r.length>1&&f.r.every(k=>W[k])&&f.s.every(k=>S[k]);if(!ok)console.warn('Flux ignoré (données incomplètes) :',f.id);return ok;});
const nv=x=>x.toLocaleString('fr-FR',{maximumFractionDigits:2});
const nf=(x,d)=>x.toLocaleString('fr-FR',{maximumFractionDigits:d??(x<10?1:0)});
const esc=s=>String(s).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const cv=c=>`var(--${c})`;
const $=id=>document.getElementById(id);
let filt='tous',showCP=true,sel=null,view={k:1,x:0,y:0},dims={W:0,H:0},cb={x0:0,x1:0,y0:0,y1:0};
const fig=$('fig'),svg=$('map'),panel=$('panel'),tip=$('tip');

/* finding */
const oilSum=F.filter(f=>f.c==='petrole').reduce((a,f)=>a+f.mt,0),nOil=F.filter(f=>f.c==='petrole').length,fe=F.find(f=>f.id==='au-cn-fer');
$('th2').textContent=`Les ${F.length} flux et leurs sources`;
if(fe)$('lede').innerHTML=`En tonnage, le seul minerai de fer australien vers la Chine (<b>≈ ${nf(fe.mt)} Mt/an</b>) pèse autant que les ${nOil} flux de pétrole brut de cette carte réunis (<b>≈ ${nf(oilSum)} Mt</b>). ${F.length} flux majeurs, chiffrés et sourcés, tracés sur leurs routes réelles : cliquez sur une ligne ou un détroit.`;

/* chips */
$('chips').innerHTML=`<button class="chip" data-f="tous" aria-pressed="true">Tout</button>`+Object.entries(C).map(([k,o])=>`<button class="chip" data-f="${k}" aria-pressed="false" style="--c:${cv(k)}"><i></i>${o.n}</button>`).join('')+`<label class="tog"><input type="checkbox" id="cpt" checked> Points de passage</label>`;
$('chips').addEventListener('click',e=>{const b=e.target.closest('.chip');if(!b)return;filt=b.dataset.f;document.querySelectorAll('.chip').forEach(x=>x.setAttribute('aria-pressed',x===b));if(sel&&sel.f&&filt!=='tous'&&sel.f.c!==filt)sel=null;render();});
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
const width=mt=>1.2+0.48*Math.sqrt(mt);
const vis=f=>filt==='tous'||f.c===filt;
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
 const list=F.filter(vis).sort((a,b)=>b.mt-a.mt);
 const on=f=>sel&&((sel.f&&sel.f===f)||(sel.cp&&f.r.includes(sel.cp)));
 g.innerHTML=list.map(f=>{const w=width(f.mt),end=P(...W[f.r[f.r.length-1]]),o=on(f)?' on':'';
  return `<path class="fl${o}" d="${f.d}" stroke="${cv(f.c)}" stroke-width="${w}" vector-effect="non-scaling-stroke"/>`+
  `<path class="fl anim${o}" d="${f.d}" stroke="var(--bg)" stroke-width="${Math.max(1,w*.35)}" vector-effect="non-scaling-stroke"/>`+
  `<circle class="dest" cx="${end[0]}" cy="${end[1]}" r="${(w/2+1.5)/k}" fill="${cv(f.c)}" stroke-width="${1.5/k}"/>`+
  `<path class="hit" data-id="${f.id}" d="${f.d}" vector-effect="non-scaling-stroke"/>`}).join('');
 svg.classList.toggle('sel',!!sel);
 const cg=$('cps');
 cg.innerHTML=showCP?Object.keys(CP).filter(c=>through(c).some(vis)).map(c=>{const[x,y]=P(...W[c]);const right=!['MAL','LOM','BAB','GIB'].includes(c),dy={SUE:-6,ORM:16,BOS:-4}[c]??4;
  return `<g class="cp${sel&&sel.cp===c?' on':''}" data-cp="${c}"><circle cx="${x}" cy="${y}" r="${6/k}" stroke-width="${2.5/k}"/><text x="${x+(right?10:-10)/k}" y="${y+dy/k}" font-size="${13/k}" stroke-width="${3.5/k}" text-anchor="${right?'start':'end'}">${esc(CP[c])}</text></g>`}).join(''):'';
 const vp=$('vp');vp.setAttribute('transform',`translate(${view.x},${view.y}) scale(${k})`);
 fig.classList.toggle('zoomed',k>1.01);
 renderPanel(list);}

function bars(list){const mx=Math.max(...list.map(f=>f.mt));
 return `<div class="rows">`+list.map(f=>`<button class="row" data-id="${f.id}" style="--c:${cv(f.c)}"><span>${esc(f.a)} → ${esc(f.b)}</span><span class="v">${nf(f.mt)} Mt</span><span class="tr"><span style="width:${(f.mt/mx*100).toFixed(1)}%"></span></span></button>`).join('')+`</div>`;}
function srcs(f){return f.s.map(k=>`<li><a href="${esc(S[k][1])}" target="_blank" rel="noopener">${esc(S[k][0])}</a></li>`).join('');}
function renderPanel(list){
 if(sel&&sel.f){const f=sel.f;const cps=f.r.filter(k=>CP[k]);
  panel.innerHTML=`<button class="back" data-back>← Tous les flux</button><div class="tag" style="--c:${cv(f.c)}"><i></i>${C[f.c].n} · ${esc(f.m)}</div><h3>${esc(f.a)} → ${esc(f.b)}</h3>
  <div class="big">${nv(f.v)} ${esc(f.u)}</div><div class="sub">≈ ${nf(f.mt)} Mt/an · ${esc(f.y)}${f.q?` <span class="q e" title="${esc(f.qm)}">${esc(f.q)}</span>`:' <span class="q">publié</span>'}</div>
  ${f.qm?`<div class="sub" style="margin-top:4px">${esc(f.qm)}</div>`:''}
  <p>${esc(f.t)}</p>${cps.length?`<div class="sub">Passe par</div><div class="pass">${cps.map(c=>`<button data-cp="${c}">${esc(CP[c])}</button>`).join('')}</div>`:''}
  <div class="sub">Sources</div><ul>${srcs(f)}</ul>`;return;}
 if(sel&&sel.cp){const c=sel.cp,fl=through(c).sort((a,b)=>b.mt-a.mt),tot=fl.reduce((a,f)=>a+f.mt,0);
  panel.innerHTML=`<button class="back" data-back>← Tous les flux</button><div class="tag" style="--c:var(--pt)"><i></i>Point de passage</div><h3>${esc(CP[c])}</h3><p>${esc(CPT[c])}</p>
  <div class="big">${nf(tot)} Mt/an</div><div class="sub">pour les ${fl.length} flux de cette carte qui y passent (une partie seulement du trafic réel)</div>${bars(fl)}`;return;}
 const tot=list.reduce((a,f)=>a+f.mt,0);
 panel.innerHTML=`<div class="sub">${filt==='tous'?'Tous produits':esc(C[filt].n)} · ${list.length} flux</div><div class="big">${nf(tot)} Mt/an</div><div class="sub">tonnage cumulé des flux affichés, du plus gros au plus petit</div>${bars(list)}`;}

/* interactions */
function pick(id){const f=F.find(x=>x.id===id);if(!f)return;sel={f};if(filt!=='tous'&&f.c!==filt){filt='tous';document.querySelectorAll('.chip').forEach(x=>x.setAttribute('aria-pressed',x.dataset.f==='tous'));}try{history.replaceState(null,'','#'+id)}catch(e){}render();if(innerWidth<900)panel.scrollIntoView({behavior:'smooth',block:'start'});}
function pickCP(c){sel={cp:c};render();if(innerWidth<900)panel.scrollIntoView({behavior:'smooth',block:'start'});}
function clear(){sel=null;try{history.replaceState(null,'',location.pathname+location.search)}catch(e){}render();}
panel.addEventListener('click',e=>{const r=e.target.closest('[data-id]');if(r)return pick(r.dataset.id);const c=e.target.closest('[data-cp]');if(c)return pickCP(c.dataset.cp);if(e.target.closest('[data-back]'))clear();});
$('tbl').addEventListener('click',e=>{if(e.target.closest('a'))return;const r=e.target.closest('tr[data-id]');if(r){pick(r.dataset.id);fig.scrollIntoView({behavior:'smooth',block:'start'});}});
let drag=null,moved=false;
svg.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,vx:view.x,vy:view.y};moved=false;});
addEventListener('pointermove',e=>{
 if(drag){const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.hypot(dx,dy)>4){moved=true;fig.classList.add('drag');}if(moved){view.x=drag.vx+dx;view.y=drag.vy+dy;clamp();$('vp').setAttribute('transform',`translate(${view.x},${view.y}) scale(${view.k})`);}tip.style.display='none';return;}
 const h=e.target.closest&&e.target.closest('#map .hit, #map .cp');
 if(h){const t=h.dataset.id?F.find(f=>f.id===h.dataset.id):null;tip.textContent=t?`${t.a} → ${t.b} · ${C[t.c].n} · ≈ ${nf(t.mt)} Mt/an`:CP[h.dataset.cp];tip.style.display='block';const x=Math.min(e.clientX+14,innerWidth-270);tip.style.left=x+'px';tip.style.top=(e.clientY+14)+'px';}else tip.style.display='none';});
addEventListener('pointerup',()=>{drag=null;fig.classList.remove('drag');});
addEventListener('pointercancel',()=>{drag=null;moved=false;fig.classList.remove('drag');});
svg.addEventListener('click',e=>{if(moved){moved=false;return;}const h=e.target.closest('.hit');if(h)return pick(h.dataset.id);const c=e.target.closest('.cp');if(c)return pickCP(c.dataset.cp);if(sel)clear();});
function clamp(){const{W:Wd,H:Hd}=dims,k=view.k;let a=Wd-k*cb.x1,b=-k*cb.x0;view.x=a>b?(a+b)/2:Math.min(b,Math.max(a,view.x));a=Hd-k*cb.y1;b=-k*cb.y0;view.y=a>b?(a+b)/2:Math.min(b,Math.max(a,view.y));}
function zoomAt(f,cx,cy){const k0=view.k,k=Math.max(1,Math.min(8,k0*f));view.x=cx-(cx-view.x)*k/k0;view.y=cy-(cy-view.y)*k/k0;view.k=k;clamp();render();}
$('zin').onclick=()=>zoomAt(1.6,dims.W/2,dims.H/2);$('zout').onclick=()=>zoomAt(1/1.6,dims.W/2,dims.H/2);$('zre').onclick=()=>draw();
svg.addEventListener('wheel',e=>{if(!(e.ctrlKey||e.metaKey))return;e.preventDefault();const b=svg.getBoundingClientRect();zoomAt(e.deltaY<0?1.25:0.8,e.clientX-b.left,e.clientY-b.top);},{passive:false});
addEventListener('keydown',e=>{if(e.key==='Escape'&&sel)clear();});

/* table */
$('tbl').querySelector('tbody').innerHTML=[...F].sort((a,b)=>a.c===b.c?b.mt-a.mt:Object.keys(C).indexOf(a.c)-Object.keys(C).indexOf(b.c)).map(f=>`<tr data-id="${f.id}"><td data-l="Flux">${esc(f.a)} → ${esc(f.b)}</td><td data-l="Produit"><span class="tag" style="--c:${cv(f.c)}"><i></i>${C[f.c].n}</span></td><td class="n" data-l="Volume publié">${nv(f.v)} ${esc(f.u)}${f.q?` <span class="q e">${esc(f.q)}</span>`:''}</td><td class="n" data-l="≈ Mt/an">${nf(f.mt)}</td><td data-l="Année">${esc(f.y)}</td><td class="src" data-l="Source">${f.s.map(k=>`<a href="${esc(S[k][1])}" target="_blank" rel="noopener">${esc(S[k][0].split(' : ')[0])}</a>`).join('')}</td></tr>`).join('');

let lastW=0;const ro=new ResizeObserver(()=>{if(fig.clientWidth===lastW)return;lastW=fig.clientWidth;draw();});
$('loading').remove();ro.observe(fig);draw();{const h=location.hash.slice(1);if(h&&F.some(f=>f.id===h))pick(h);}
renderPanel(F.filter(vis).sort((a,b)=>b.mt-a.mt));
})().catch(e=>{console.error(e);const l=document.getElementById('loading');if(l)l.textContent='Les données n’ont pas pu être chargées.';});
