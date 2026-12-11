/* FysFlow, colonne « Poser une question » : envoie la question au petit serveur de l'assistant
   (adresse dans data-api de <aside id="ia">) et affiche la réponse, avec ses sources en liens. */
(()=>{
const box=document.getElementById('ia'),btn=document.getElementById('ia-ouvrir');
if(!box||!btn)return;
const API=(box.dataset.api||'').trim();
const $=s=>box.querySelector(s);
const fil=$('.ia-fil'),form=$('.ia-form'),champ=form.querySelector('textarea'),envoyer=form.querySelector('button');
const esc=s=>String(s).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const historique=[];let occupe=false,sources=null;

/* sources.csv, pour transformer [eiaCN] en lien */
const CSV=t=>{const rows=[];let r=[],c='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];
 if(q){if(ch==='"'){if(t[i+1]==='"'){c+='"';i++}else q=false}else c+=ch}
 else if(ch==='"')q=true;else if(ch===','){r.push(c);c=''}else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&t[i+1]==='\n')i++;r.push(c);c='';if(r.length>1||r[0]!=='')rows.push(r);r=[]}else c+=ch}
 if(c!==''||r.length){r.push(c);rows.push(r)}const h=rows.shift();return rows.map(x=>Object.fromEntries(h.map((k,i)=>[k,x[i]??''])))};
const chargerSources=()=>sources??=fetch('data/sources.csv').then(r=>r.text()).then(t=>Object.fromEntries(CSV(t).map(s=>[s.id,s]))).catch(()=>({}));

async function rendre(texte){
 const S=await chargerSources(),cites=[];
 const lien=id=>{if(!S[id])return null;let n=cites.indexOf(id);if(n<0){cites.push(id);n=cites.length-1}return `<a class="ia-cite" href="${esc(S[id].url)}" target="_blank" rel="noopener" title="${esc(S[id].titre)}">[${n+1}]</a>`;};
 const html=esc(texte).split(/\n{2,}/).map(p=>'<p>'+p
  .replace(/\*\*(.+?)\*\*/g,'<b>$1</b>')
  .replace(/\[([\w\-]+(?:[,;\s]+[\w\-]+)*)\]/g,(m,ids)=>{const l=ids.split(/[,;\s]+/);return l.every(id=>S[id])?l.map(lien).join(''):m;})
  .replace(/\n/g,'<br>')+'</p>').join('');
 const src=cites.length?`<div class="ia-src">Sources${cites.map((id,i)=>`<a href="${esc(S[id].url)}" target="_blank" rel="noopener">${i+1}. ${esc(S[id].titre)}</a>`).join('')}</div>`:'';
 return html+src;
}

function ajouter(cls,html){const d=document.createElement('div');d.className='ia-msg '+cls;d.innerHTML=html;fil.appendChild(d);fil.scrollTop=fil.scrollHeight;return d;}

async function poser(question){
 question=question.trim();if(!question||occupe)return;
 $('.ia-idees')?.remove();
 ajouter('moi',esc(question));champ.value='';ajuster();
 if(!API){ajouter('ia-rep','<p>L’assistant n’est pas encore branché : il le sera dès que son petit serveur sera en ligne. En attendant, la carte et le tableau des flux contiennent toutes les données.</p>');return;}
 occupe=true;envoyer.disabled=true;
 const attente=ajouter('ia-attente','L’assistant cherche dans les données');
 try{
  const r=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question,historique:historique.slice(-6)})});
  const j=await r.json().catch(()=>({}));
  attente.remove();
  if(!r.ok||!j.reponse){ajouter('ia-rep erreur','<p>'+esc(j.erreur||'L’assistant est indisponible pour le moment.')+'</p>');return;}
  historique.push({role:'user',texte:question},{role:'assistant',texte:j.reponse});
  ajouter('ia-rep',await rendre(j.reponse));
 }catch(e){attente.remove();ajouter('ia-rep erreur','<p>Impossible de joindre l’assistant. Vérifiez votre connexion et réessayez.</p>');}
 finally{occupe=false;envoyer.disabled=false;champ.focus();}
}

function ajuster(){champ.style.height='auto';champ.style.height=Math.min(champ.scrollHeight,140)+'px';}
function ouvrir(o){box.classList.toggle('ouvert',o);btn.hidden=o;btn.setAttribute('aria-expanded',o);if(o){chargerSources();setTimeout(()=>champ.focus(),50);}else btn.focus();}

btn.addEventListener('click',()=>ouvrir(true));
$('.ia-fermer').addEventListener('click',()=>ouvrir(false));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&box.classList.contains('ouvert'))ouvrir(false);});
form.addEventListener('submit',e=>{e.preventDefault();poser(champ.value);});
champ.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();poser(champ.value);}});
champ.addEventListener('input',ajuster);
$('.ia-idees')?.addEventListener('click',e=>{const b=e.target.closest('button');if(b)poser(b.textContent);});
})();
