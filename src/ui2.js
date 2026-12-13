/* ---------- recompute everything derived from decisions ---------- */
const RH=32;
const VT='<span class="vtick" title="Verified: matches your reference list">\u2713</span>';
function recompute(){RN=Math.max(84,62+String(S.rows.length).length*9);
  S.gen=(S.gen||0)+1;VW=232;
  S.base=Core.groupBase(S.model,S.pairs,S.thr);
  S.state=Core.applyOps(S.base,S.ops,S.ptr);
  S.groups=Core.summarize(S.model,S.base,S.state);
  for(const G of S.groups.values()){G.ref=null;for(const ni of G.nodes){const r=S.model.nodes[ni].ref;if(r){G.ref=r;break}}G.preCanon=G.canonical;G.refFz=!!G.ref&&!G.nodes.some(ni=>S.model.nodes[ni].ref&&S.model.nodes[ni].refX);G.refSc=G.refFz?Math.max(...G.nodes.map(ni=>S.model.nodes[ni].refS||0)):1;if(G.ref&&!S.state.canon.has(G.gid))G.canonical=G.ref;G.refLists=G.ref?refListsOf(G.ref):null}
  S.edited=new Set();{const w=o=>{if(o.type==='batch')o.ops.forEach(w);else if(o.type!=='colmove'){for(const n of [o.node,o.a,o.b])if(n!==undefined)S.edited.add(S.state.grp[n])}};S.ops.slice(0,S.ptr).forEach(w)}
  const N=S.rows.length,rn=S.model.rowNode,grp=S.state.grp,nameIdx=S.nameIdx;
  const notes=new Map();
  for(let k=0;k<S.ptr;k++){const o=S.ops[k];if(o.type==='comment'){const g=grp[o.node];notes.set(g,(notes.get(g)?notes.get(g)+' | ':'')+o.text)}}
  S.rowG=new Int32Array(N);S.vCanon=new Array(N);S.vGrp=new Array(N);S.vChg=new Array(N);S.vNote=new Array(N);S.vDist=new Array(N);const cc=new Map();
  for(let i=0;i<N;i++){
    const ni=rn[i];
    if(ni<0){S.rowG[i]=-1;S.vCanon[i]='';S.vGrp[i]='';S.vChg[i]='';S.vNote[i]='';S.vDist[i]='';continue}
    const g=grp[ni],G=S.groups.get(g);
    S.rowG[i]=g;S.vCanon[i]=G.canonical;S.vGrp[i]='G'+(g+1);
    S.vChg[i]=String(S.rows[i][nameIdx]).trim()!==G.canonical?'Y':'N';
    S.vNote[i]=notes.get(g)||'';
    if(S.method==='edit'){let cn=cc.get(g);if(cn===undefined){cn=Core.coreName(Core.normName(G.canonical));cc.set(g,cn)}S.vDist[i]=String(Core.lev(S.model.nodes[ni].core,cn,1e6))}else S.vDist[i]='';
  }
  S.vnames=[S.cols[nameIdx]+'__canonical',S.cols[nameIdx]+'__group','changed','analyst_note'];if(S.method==='edit')S.vnames.push('name_distance');
  if(S.step===3||$('#p3').classList.contains('on')){applyView();renderGridHead();renderGrid();updateTools()}
  renderDrawer();
}
const nC=()=>S.cols.length;
function cell(i,c){const n=nC();if(c<n)return S.rows[i][c];const v=c-n;return v===0?S.vCanon[i]:v===1?S.vGrp[i]:v===2?S.vChg[i]:v===3?S.vNote[i]:S.vDist[i]}
const allCols=()=>nC()+(S.method==='edit'?5:4);
function defOrder(){const nc=nC(),o=S.method==='edit'?[S.nameIdx,nc,nc+4,nc+1,nc+2,nc+3]:[S.nameIdx,nc,nc+1,nc+2,nc+3];for(let c=0;c<nc;c++)if(c!==S.nameIdx)o.push(c);return o}
const vord=()=>ord().filter(c=>c!==nC());
function ord(){const n=allCols(),key=S.gen+'|'+n+'|'+S.nameIdx;if(S.ordC&&S.ordK===key)return S.ordC;let o=null;for(let k=S.ptr-1;k>=0;k--){const x=S.ops[k];if(x&&x.type==='colmove'&&x.order.length===n){o=x.order;break}}S.ordC=o||defOrder();S.ordK=key;return S.ordC}
function describeCol(name,c){
  const raw=String(name),h=raw.toLowerCase().replace(/[^a-z0-9]+/g,' ').replace(/([a-z])([A-Z])/g,'$1 $2');
  const sp=raw.replace(/([a-z0-9])([A-Z])/g,'$1 $2').replace(/[_\-]+/g,' ').toLowerCase();
  const party=(sp.match(/\b(consignee|shipper|notify|carrier|vessel|buyer|seller|importer|exporter|supplier|manufacturer|forwarder|broker)\b/)||[])[1];
  const who=party?'the '+party:'';
  const has=r=>r.test(sp);
  let d=null;
  if(has(/\bduns\b/))d=`DUNS business ID of ${who||'the company'}`;
  else if(has(/panjiva/))d=`Panjiva’s unique ID for ${who||'the company'}`;
  else if(has(/\bname\b/)&&party)d=`Name of ${who}`;
  else if(has(/\boriginal\b/))d=`${party?'The '+party+'\u2019s':'The'} details exactly as first written in the source`;
  else if(has(/\bdata\b/)&&has(/\b(launch|launched|release|released|added)\b/)&&has(/\bdate\b/))d='Date this record was added to the dataset';
  else if(has(/\baddress\b/))d=`Street address of ${who||'the company'}`;
  else if(has(/\b(delivery|deliver)\b/)&&has(/\bdate\b/)&&has(/\b(load|loading|lading)\b/))d='Date the loaded goods were delivered';
  else if(has(/\b(load|loading)\b/)&&has(/\bdate\b/))d='Date the goods were loaded onto the transport';
  else if(has(/\bdelivery\b/)&&has(/\bdate\b/))d='Date the shipment was delivered';
  else if(has(/\b(launch|launched|sail|sailing|departure|depart)\b/)&&has(/\bdate\b/))d=`Date the ${/launch/.test(sp)?'vessel launched or shipment set off':'shipment departed'}`;
  else if(has(/\b(arrival|arrive|arrived)\b/)&&has(/\bdate\b/))d='Date the shipment arrived';
  else if(has(/\b(export)\b/)&&has(/\bdate\b/))d='Date the goods were exported';
  else if(has(/\b(import)\b/)&&has(/\bdate\b/))d='Date the goods were imported';
  else if(has(/\b(sale|sold)\b/)&&has(/\bdate\b/))d='Date the sale was made';
  else if(has(/\b(issue|issued)\b/)&&has(/\bdate\b/))d='Date the document was issued';
  else if(has(/\bdate\b/)){const w=sp.replace(/\bdate\b/,'').trim();d=w?`Date for ${w}`:'Date of the shipment record'}
  else if(has(/\bsale\b/)&&has(/clause/))d='Sale terms (Incoterm) agreed for the shipment';
  else if(has(/\bsale\b/)&&has(/method/))d='How the sale was arranged (payment or contract type)';
  else if(has(/\bexport\b/)&&has(/\bvalue\b/))d='Declared value of the exported goods';
  else if(has(/\bimport\b/)&&has(/\bvalue\b/))d='Declared value of the imported goods';
  else if(has(/\b(value|price|amount|cost|usd|fob|cif)\b/))d=`Money value: ${sp}`;
  else if(has(/\b(gross|net)?\s*weight\b/))d=`${has(/gross/)?'Gross':has(/net/)?'Net':'Shipment'} weight of the goods`;
  else if(has(/\b(qty|quantity|units|pieces|pcs)\b/))d='How many units were shipped';
  else if(has(/\bcountr(y|ies)\b/)){d=has(/origin/)?'Country the goods came from':has(/dest/)?'Country the goods were sent to':`Country: ${sp.replace(/\bcountr(y|ies)\b/,'').trim()||'of the shipment'}`}
  else if(has(/\bport\b/)){d=has(/load|origin|depart/)?'Port where the goods were loaded':has(/unload|dest|arriv/)?'Port where the goods were unloaded':`Port: ${sp.replace(/\bport\b/,'').trim()||'used by the shipment'}`}
  else if(has(/\bvessel\b/))d='Name of the ship carrying the goods';
  else if(has(/\b(hs|hts|commodity)\b/)&&has(/code/))d='Product classification code (HS)';
  else if(has(/\b(description|descr|product|goods|commodity)\b/))d='What was shipped, in words';
  else if(has(/\b(city|town)\b/))d=`City${who?' of '+who:''}`;
  else if(has(/\b(state|province|region)\b/))d=`State or province${who?' of '+who:''}`;
  else if(has(/\b(zip|postal|postcode)\b/))d=`Postal code${who?' of '+who:''}`;
  else if(has(/\b(phone|tel|telephone)\b/))d=`Phone number${who?' of '+who:''}`;
  else if(has(/\bemail\b/))d=`Email address${who?' of '+who:''}`;
  else if(has(/\bcode\b/))d=`Code: ${sp.replace(/\bcode\b/,'').trim()||'for this record'}`;
  else if(has(/\b(id|number|no)\b/))d=`ID or number: ${sp.replace(/\b(id|number|no)\b/,'').trim()||'for this record'}`;
  else d=S.numeric[c]?`Numbers: ${sp}`:`Text: ${sp}`;
  return d.charAt(0).toUpperCase()+d.slice(1);
}
function colInfo(c){
  const nc=nC(),name=c<nC()?S.cols[c]:S.vnames[c-nc];let desc,fill,use;
  if(c>=nc){const v=c-nc;
    desc=['Cleaned company name used for the whole group','Group number this row belongs to','Y if this row’s name was changed','Notes you added in the review','How many letter edits this row’s name is from the company name it was merged into (0 = identical)'][v];
    const arr=[S.vCanon,S.vGrp,S.vChg,S.vNote,S.vDist][v];let ne=0;for(let i=0;i<S.rows.length;i++)if(arr[i])ne++;fill=S.rows.length?ne/S.rows.length:0;use='Added by Tradesleuth, not used for matching';
  }else{
    desc=describeCol(name,c);
    fill=S.fill[c]!==undefined?S.fill[c]:0;
    use=c===S.nameIdx?'The column being cleaned':S.helpers&&S.helpers[c]==='id'?'Used as a helper column (ID, exact match)':S.helpers&&S.helpers[c]==='text'?'Used as a helper column (shared words)':'Not used as a helper column';
  }
  return {name,desc,fill:Math.round(fill*100),use,used:/^Used|^The column/.test(use)};
}
function showColInfo(c,el){
  let p=$('#ciPop');if(!p){p=document.createElement('div');p.id='ciPop';document.body.appendChild(p)}
  if(p.dataset.c==String(c)&&!p.hidden){p.hidden=true;return}
  const x=colInfo(c);p.dataset.c=c;p.hidden=false;
  p.innerHTML=`<b>${esc(x.name)}</b><div class="d">${esc(x.desc)}</div><div class="f"><span class="fill"><i style="width:${x.fill}%"></i></span>${x.fill}% filled</div><div class="u${x.used?' on':''}">${esc(x.use)}</div>`;
  const r=el.getBoundingClientRect();p.style.top=(r.bottom+6)+'px';p.style.left=Math.max(8,Math.min(innerWidth-250,r.right-230))+'px';
}
document.addEventListener('click',e=>{const i=e.target.closest('.ci');const p=$('#ciPop');if(i){e.stopPropagation();showColInfo(+i.dataset.ci,i);return}if(p&&!e.target.closest('#ciPop'))p.hidden=true},true);
function moveCol(from,to,after){if(from===to)return;const o=ord().filter(x=>x!==from);o.splice(o.indexOf(to)+(after?1:0),0,from);commit({type:'colmove',order:o,label:`Moved column \u201c${esc(S.cols[from]||S.vnames[from-nC()])}\u201d`})}
const hue=g=>(g*137.508)%360;
function gcol(G,g,l){const c=G&&G.color;if(c&&c.gray)return `hsl(210 8% var(${l}))`;return `hsl(${(c?c.h:hue(g)).toFixed(0)} var(--grp-s) var(${l}))`}
function ensureWidths(){
  if(S.widths.length===allCols())return;
  const W=[];
  for(let c=0;c<allCols();c++){
    let m=(c<nC()?S.cols[c]:S.vnames[c-nC()]).length+3;
    for(let i=0;i<Math.min(S.rows.length,150);i++)m=Math.max(m,String(cell(i,c)||'').length);
    W.push(Math.max(90,Math.min(300,m*7.4+18)));
  }
  S.widths=W;
}
const isNum=c=>c<nC()?S.numeric[c]:c===nC()+4;

/* ---------- filtering and sorting ---------- */
function makePred(q,c){
  q=q.trim();if(!q)return null;
  const m=q.match(/^(>=|<=|>|<|=|!)\s*(.*)$/);
  if(m){
    const op=m[1],v=m[2],nv=parseFloat(v.replace(/[$,]/g,'')),lv=v.toLowerCase();
    if(op==='!')return x=>!String(x).toLowerCase().includes(lv);
    if(op==='='&&isNaN(nv))return x=>String(x).toLowerCase()===lv;
    if(!isNaN(nv))return x=>{const n=parseFloat(String(x).replace(/[$,]/g,''));if(isNaN(n))return false;return op==='>'?n>nv:op==='<'?n<nv:op==='>='?n>=nv:op==='<='?n<=nv:n===nv};
  }
  const l=q.toLowerCase();return x=>String(x).toLowerCase().includes(l);
}
function applyView(){
  const N=S.rows.length,preds=[],q=S.find.trim().toLowerCase(),A=allCols();
  for(const c in S.filters){const p=makePred(S.filters[c],+c);if(p)preds.push([+c,p])}
  const out=[],vcache=new Map();let noName=0;
  for(let i=0;i<N;i++){
    if(S.rowG[i]<0){noName++;continue}
    if(S.vfilt){const g=S.rowG[i];let k=vcache.get(g);if(k===undefined){k=vclass(g>=0?S.groups.get(g):null);vcache.set(g,k)}if(!S.vfilt.has(k))continue}
    if(S.groupFilter!==null&&S.rowG[i]!==S.groupFilter)continue;
    if(S.groupSet&&!S.groupSet.has(S.rowG[i]))continue;
    if(S.onlyGrp){const g=S.rowG[i];if(g<0||(S.groups.get(g).variants<2&&S.groups.get(g).fam==null))continue}
    let ok=true;for(const [c,p] of preds)if(!p(cell(i,c))){ok=false;break}
    if(ok&&q)ok=String(cell(i,S.nameIdx)).toLowerCase().includes(q);
    if(ok)out.push(i);
  }
  S.noName=noName;
  if(S.sort){
    const c=S.sort.col,d=S.sort.dir,gs=c==='rows'||c==='spell',num=!gs&&isNum(c);
    const gk=i=>{const g=S.rowG[i],G=g>=0?S.groups.get(g):null;return G?(c==='rows'?G.rows:G.variants)*1e7+(c==='rows'?G.variants:G.rows)*1e3/1e3:0};
    const key=gs?out.map(i=>gk(i)):num?out.map(i=>{const n=parseFloat(String(cell(i,c)).replace(/[$,]/g,''));return isNaN(n)?-Infinity:n}):null;
    const idx=out.map((_,k)=>k);
    idx.sort((a,b)=>{
      let r;if(gs){r=key[a]-key[b];if(!r)r=S.rowG[out[a]]-S.rowG[out[b]]}else if(num)r=key[a]-key[b];else r=String(cell(out[a],c)).localeCompare(String(cell(out[b],c)),undefined,{numeric:true,sensitivity:'base'});
      return (r||a-b)*d;
    });
    S.view=Int32Array.from(idx.map(k=>out[k]));
  }else{
    const fm=new Map();
    for(const i of out){const g=S.rowG[i],G=g>=0?S.groups.get(g):null;if(G&&G.fam!=null){if(!fm.has(G.fam))fm.set(G.fam,new Map());const m=fm.get(G.fam);if(!m.has(g))m.set(g,[]);m.get(g).push(i)}}
    if(fm.size){
      const o2=[],done=new Set();
      for(const i of out){const g=S.rowG[i],G=g>=0?S.groups.get(g):null;
        if(G&&G.fam!=null){if(done.has(G.fam))continue;done.add(G.fam);for(const rows of fm.get(G.fam).values())rows.forEach(r=>o2.push(r))}
        else o2.push(i)}
      S.view=Int32Array.from(o2);
    }else S.view=Int32Array.from(out);
  }
  buildItems();
  doFind();
}
/* ---------- find ---------- */
function doFind(){const q=S.find.trim();$('#findCount').textContent=q?(S.view.length?fmt(S.view.length)+' matching row'+(S.view.length===1?'':'s'):'No matches'):''}
function scrollToPos(p){p=S.vpos?S.vpos[p]:p;const sc=$('#scroller');sc.scrollTop=Math.max(0,p*RH-sc.clientHeight/2+RH);renderGrid()}
let ft;$('#find').oninput=e=>{S.find=e.target.value;clearTimeout(ft);ft=setTimeout(()=>{logEv('search',{query:S.find});S.sel=new Set();applyView();$('#scroller').scrollTop=0;renderGrid();updateTools()},180)};

/* ---------- grid render ---------- */
function hl(t,q){
  t=esc(t);if(!q)return t;
  const l=t.toLowerCase(),ql=esc(q).toLowerCase();let o='',p=0,k;
  while((k=l.indexOf(ql,p))>=0){o+=t.slice(p,k)+'<mark>'+t.slice(k,k+ql.length)+'</mark>';p=k+ql.length}
  return o+t.slice(p);
}
const VF=[['green','Green verified <span class="vfd">(exact reference match / confirmed by you)</span>','vs ref','\u2713'],['grey','Grey verified <span class="vfd">(close reference match, {t}% match)</span>','vs fz','\u2713'],['tick','Grey tick <span class="vfd">(helper column / name edit match)</span>','vs auto','\u2713'],['none','No tick','','']];
function openVF(btn){
  let m=$('#vfMenu');if(!m){m=document.createElement('div');m.id='vfMenu';m.className='menu';document.body.appendChild(m);
    document.addEventListener('click',e=>{if(!e.target.closest('#vfMenu'))m.hidden=true});
    m.onchange=e=>{const on=new Set($$('#vfMenu input:checked').map(i=>i.dataset.k));S.vfilt=on.size===VF.length?null:on;logEv('tick_filter',{show:S.vfilt?[...S.vfilt]:'all'});
      applyView();renderGrid();updateTools();const t=$('#hdr .vfb');if(t)t.classList.toggle('on',!!S.vfilt)};
  }
  m.innerHTML=VF.map(v=>`<label class="vfi"><input type="checkbox" data-k="${v[0]}" ${!S.vfilt||S.vfilt.has(v[0])?'checked':''}><span class="${v[2]}">${v[3]}</span><span>${v[1].replace('{t}',Math.round((S.refThr||0.9)*100))}</span></label>`).join('');
  const r=btn.getBoundingClientRect();m.style.top=(r.bottom+4)+'px';m.style.left=Math.max(8,r.left)+'px';m.hidden=false;
}
function renderGridHead(){
  ensureWidths();const h=$('#hdr');h.innerHTML='';
  const rn=document.createElement('div');rn.className='hc c rn';rn.style.cssText='width:'+RN+'px;position:sticky;left:0;z-index:4;background:var(--head)';rn.innerHTML='<div class="t">Row</div><input disabled>';h.appendChild(rn);
  const vh=document.createElement('div');vh.className='hc c vc';vh.style.cssText='width:'+VW+'px;position:sticky;left:'+RN+'px;z-index:4;background:var(--head)';vh.innerHTML=`<div class="t vfb${S.vfilt?' on':''}" style="justify-content:flex-start" title="Click to show only some kinds of tick">\u2713 \u25be</div><input disabled>`;h.appendChild(vh);
  vh.querySelector('.t').onclick=e=>{e.stopPropagation();openVF(vh)};
  for(const c of vord()){
    const d=document.createElement('div');d.className='hc'+(c>=nC()?' new':'');d.style.width=S.widths[c]+'px';
    const ar=S.sort&&S.sort.col===c?(S.sort.dir>0?'&#9650;':'&#9660;'):'';
    d.innerHTML=`<div class="t" title="${esc(c<nC()?S.cols[c]:S.vnames[c-nC()])}">${esc(c<nC()?S.cols[c]:S.vnames[c-nC()])}<span class="ar">${ar}</span></div><input placeholder="${isNum(c)?'e.g. >1000':'filter'}" value="${esc(S.filters[c]||'')}">`;
    d.querySelector('.t').onclick=()=>{
      if(!S.sort||S.sort.col!==c)S.sort={col:c,dir:1};else if(S.sort.dir===1)S.sort={col:c,dir:-1};else S.sort=null;
      logEv('sort',{column:S.cols[c]||S.vnames[c-nC()],direction:S.sort?(S.sort.dir>0?'asc':'desc'):'off'});
      applyView();renderGridHead();renderGrid();updateTools();
    };
    let t;d.querySelector('input').oninput=e=>{S.filters[c]=e.target.value;clearTimeout(t);t=setTimeout(()=>{logEv('filter',{column:S.cols[c]||S.vnames[c-nC()],value:S.filters[c]});applyView();renderGrid();updateTools()},200)};
    d.insertAdjacentHTML('afterbegin',`<span class="ci" data-ci="${c}" title="About this column">i</span>`);
    const tt=d.querySelector('.t');tt.draggable=true;tt.title+='  (drag to move this column)';
    tt.ondragstart=e=>{S.dragC=c;e.dataTransfer.setData('text/plain',String(c));e.dataTransfer.effectAllowed='move';setTimeout(()=>d.classList.add('dragging'),0)};
    tt.ondragend=()=>{S.dragC=null;$$('#hdr .hc').forEach(x=>x.classList.remove('dragging','dropL','dropR'))};
    d.ondragover=e=>{if(S.dragC==null||S.dragC===c)return;e.preventDefault();const r=d.getBoundingClientRect(),right=e.clientX>=r.left+r.width/2;d.classList.toggle('dropR',right);d.classList.toggle('dropL',!right)};
    d.ondragleave=()=>d.classList.remove('dropL','dropR');
    d.ondrop=e=>{e.preventDefault();const r=d.getBoundingClientRect(),from=S.dragC;S.dragC=null;if(from!=null)moveCol(from,c,e.clientX>=r.left+r.width/2)};
    h.appendChild(d);
    if(c===S.nameIdx){const k=document.createElement('div');k.className='hc';k.style.width=CW+'px';const sa=x=>S.sort&&S.sort.col===x?(S.sort.dir>0?' &#9650;':' &#9660;'):'';k.innerHTML='<div class="t" style="justify-content:flex-end;cursor:default"><span class="srt" data-s="spell" title="Sort by number of spellings">Spellings'+sa('spell')+'</span>&nbsp;/&nbsp;<span class="srt" data-s="rows" title="Sort by number of rows">Rows'+sa('rows')+'</span></div><input disabled>';k.querySelectorAll('.srt').forEach(e=>e.onclick=()=>{const c=e.dataset.s;if(!S.sort||S.sort.col!==c)S.sort={col:c,dir:-1};else if(S.sort.dir===-1)S.sort={col:c,dir:1};else S.sort=null;logEv('sort',{column:c,direction:S.sort?(S.sort.dir>0?'asc':'desc'):'off'});applyView();renderGridHead();renderGrid();updateTools()});h.appendChild(k)}
  }
  $('#gbody').style.width=(RN+VW+CW+S.widths.reduce((a,b)=>a+b,0))+'px';
}
let raf=0;
function renderGrid(){cancelAnimationFrame(raf);raf=requestAnimationFrame(drawRows)}
let RN=84,VW=56;const CW=210;
function flagSet(){if(S.fsGen!==S.gen+'|'+S.ptr){S.fsGen=S.gen+'|'+S.ptr;S.fs=new Set(flagged().map(g=>g.gid))}return S.fs}
function refListsOf(n){const m=S.master&&S.master.master.find(x=>x.master_name===n);return m?m.lists_found_in:[]}
function refPill(G){if(!G||!G.ref||G.status==='unsure'||!G.refLists||!G.refLists.length)return '';const l=G.refLists;return `<span class="pill refp" title="Verified against: ${esc(l.join(', '))}">✓ ${esc(l[0].replace(/\.[a-z]{3,4}$/i,'').slice(0,28))}${l.length>1?' +'+(l.length-1):''}</span>`}
const vclass=G=>{const k=vstat(G);return k==='ok'||k==='ref'?'green':k==='reffz'?'grey':k==='auto'?'tick':'none'};
function vstat(G){
  if(!G)return '';
  if(G.status==='confirmed')return 'ok';
  if(G.ref&&G.status!=='unsure')return G.refFz?'reffz':'ref';
  if(G.status==='unsure'||S.edited.has(G.gid)||flagSet().has(G.gid))return '';
  return G.variants>1||G.fam!=null?'auto':'';
}
const VST={reffz:['\u2713','vs fz','Close match to your reference list'],ref:['\u2713','vs ref','Verified: matches a reference list (see the tag next to the name)'],ok:['\u2713','vs ok','Verified: you confirmed this group'],unsure:['?','vs unsure','Marked unsure'],todo:['!','vs todo','Needs your review'],auto:['\u2713','vs auto','Looks fine, no review needed']};
const refShort=G=>{const l=G&&G.refLists&&G.refLists[0];return l?String(l).replace(/\.[a-z]{3,4}$/i,'').split(/[\s_\-.'\u2019]+/).filter(Boolean)[0]||'':''};
const vcell=(G,st)=>{const k=vstat(G),s=VST[k];if(!s)return '';const how=k==='auto'?((G.via&3)&&(G.via&8)?['Name edit distance & helper columns','This group has some names joined by name edit distance and others joined by helper columns']:(G.via&3)?['Helper columns','Merged because of helper columns']:(G.via&8)?['Name edit','Merged by name edit distance']:null):null,rf=k==='ref'||k==='reffz',nm=rf?refShort(G):(how?how[0]:''),tip=how?how[1]:k==='reffz'?esc(nm+' | '+G.preCanon+' \u2192 '+G.ref+' ('+G.refSc.toFixed(2)+' match)'):k==='ref'&&G.refLists?'Verified against: '+esc(G.refLists.join(', ')):s[2];return `<span class="vwrap" title="${tip}"><span class="${s[1]}">${s[0]}</span>${nm?`<span class="vsn${k==='reffz'||k==='auto'?' fz':''}">${esc(nm)}</span>`:''}</span>`};
function nodeLines(ns){return ns.map(n=>({n,r:S.model.nodes[n].raw.keys().next().value,c:S.model.nodes[n].rows})).sort((a,b)=>b.c-a.c)}
const isDup=G=>!!G&&G.variants===1&&G.fam==null&&G.rows>1;
const unitKey=G=>!G?null:(G.fam!=null||G.variants>1||isDup(G))?G.gid:null;
function viewKeys(){const o=new Set();for(const m of S.items||[]){if(m.t==='r'&&m.first&&m.k!==null&&m.k!==undefined){const G=S.groups.get(m.k);if(G&&!isDup(G))o.add(m.k)}}return [...o]}
function unitKeys(){const o=new Set();for(const G of S.groups.values()){const k=unitKey(G);if(k!==null&&!isDup(G))o.add(k)}return [...o]}
function buildItems(){
  const it=[],vp=new Int32Array(S.view.length),seen=new Map();
  const dedupe=!S.allRows&&S.groupFilter===null&&(!S.sort||S.sort.col==='rows'||S.sort.col==='spell'),sq=S.find.trim().toLowerCase();
  const fams=new Map();
  for(const G of S.groups.values())if(G.fam!=null){if(!fams.has(G.fam))fams.set(G.fam,[]);fams.get(G.fam).push(G)}
  let hidden=0;const gpos=new Map();
  if(dedupe&&S.showAll.size)for(let p=0;p<S.view.length;p++){const G=S.groups.get(S.rowG[S.view[p]]),k=unitKey(G);if(k!==null&&S.showAll.has(k)){if(!gpos.has(k))gpos.set(k,[]);gpos.get(k).push(p)}}
  for(let p=0;p<S.view.length;p++){
    const i=S.view[p],g=S.rowG[i],G=g>=0?S.groups.get(g):null,k=unitKey(G);
    if(k!==null&&seen.has(k)){
      if(dedupe){if(!(S.showAll.has(k)&&gpos.has(k))){vp[p]=seen.get(k);hidden++}continue}
      vp[p]=it.length;it.push({t:'r',i,p,first:false,k});continue;
    }
    const sa=dedupe&&k!==null&&S.showAll.has(k);
    vp[p]=it.length;it.push({t:'r',i,p,first:k!==null,k,ag:g,canonRow:sa});
    if(k===null){if(g>=0&&S.activeK===g)it.push({t:'h',g});continue}
    seen.set(k,vp[p]);
    const pushSub=()=>{if(sa)for(const q of gpos.get(k)||[]){if(q===p)continue;vp[q]=it.length;it.push({t:'r',i:S.view[q],p:q,first:false,k,sub:true})}};
    if(isDup(G)){if(S.activeK===k)it.push({t:'h',g:k});pushSub();continue}
    if(S.closed.has(k))continue;
    if(k>=0){
      it.push({t:'h',g:k});
      let vs=nodeLines(G.nodes);const all=vs.length;if(sq)vs=vs.filter(x=>x.r.toLowerCase().includes(sq));
      const lim=S.more.has(k)?1e9:10;vs.slice(0,lim).forEach(x=>it.push({t:'v',g:k,...x}));
      if(vs.length>10)it.push({t:'m',g:k,n:vs.length-10,exp:S.more.has(k)});
      if(all>vs.length)it.push({t:'m',g:k,n:all-vs.length,hid:true});
      pushSub();
    }else{
      const gs=fams.get(G.fam),vs=nodeLines(gs.flatMap(x=>x.nodes));
      it.push({t:'fh',k,n:vs.length,rows:gs.reduce((a,x)=>a+x.rows,0),nodes:gs.map(x=>x.nodes[0])});
      vs.slice(0,10).forEach(x=>it.push({t:'v',k,fam:true,...x}));
      if(vs.length>10)it.push({t:'m',k,fam:true,n:vs.length-10});
    }
  }
  S.shown=new Map();for(const i of S.view){const g=S.rowG[i];if(g>=0)S.shown.set(g,(S.shown.get(g)||0)+1)}
  S.dedupe=dedupe;S.hiddenRows=hidden;S.items=it;S.vpos=vp;
}
const famRows=f=>{let n=0;for(const G of S.groups.values())if(G.fam===f)n+=G.rows;return n};
const editorHtml=()=>`<span class="ed"><input id="edIn" value="${esc(S.edit.val)}" aria-label="Company name" autocomplete="off"><button type="button" class="ok" data-ed="ok" title="Save name">\u2713</button><button type="button" data-ed="no" title="Cancel">\u2715</button></span>`;
function drawRows(){
  if(!S.items)return;
  const sc=$('#scroller'),body=$('#gbody'),n=S.items.length;
  body.style.height=(n*RH)+'px';
  const hh=$('#hdr').offsetHeight||56;
  const s0=Math.max(0,Math.floor((sc.scrollTop-hh)/RH)-6),s1=Math.min(n,Math.ceil((sc.scrollTop+sc.clientHeight)/RH)+6);
  const q=S.find.trim(),parts=[],A=allCols(),ak=S.activeK==null?null:S.activeK;
  const gkOf=m=>!m?null:m.t==='r'?(m.k===null||m.k===undefined?(m.ag>=0?m.ag:null):m.k):(m.g!==undefined?m.g:(m.k!==undefined?m.k:null));
  const actCls=(m,k)=>{if(ak===null)return '';const g=gkOf(m);if(g!==ak)return S.showAll.has(ak)?' dimr':'';return ' act'+(gkOf(S.items[k-1])!==ak?' act-top':'')+(gkOf(S.items[k+1])!==ak?' act-bot':'')};
  const gkAttr=m=>{const g=gkOf(m);return g===null?'':` data-gk="${g}"`};
  $('#gbody').classList.toggle('hasact',ak!==null);
  for(let k=s0;k<s1;k++){
    const m=S.items[k];
    if(m.t==='r'){
      const i=m.i,g=S.rowG[i],G=g>=0?S.groups.get(g):null,mt=G&&(G.variants>1||G.fam!=null||isDup(G));
      const col=S.colorOn&&mt?`background:${gcol(G,g,'--grp-t')};`:'';
      const bar=mt&&S.colorOn?`box-shadow:inset 4px 0 0 ${gcol(G,g,'--grp-bar')};`:m.k<0?'box-shadow:inset 4px 0 0 var(--line2);':'';
      const chev=m.first&&!isDup(G)?`<span class="chev" data-g="${m.k}" title="Show or hide the spellings in this group">${S.closed.has(m.k)?'&#9656;':'&#9662;'}</span> `:'<span class="chev" style="visibility:hidden">&#9656;</span> ';
      let cells=`<div class="c rn"${m.first?` data-tgl="${m.k}"`:''} style="width:${RN}px;${bar}${col}">${chev}<span class="rsel${S.sel.has(i)?' on':''}" data-rsel="${i}" data-p="${m.p}" title="Select this row to merge it with others">${S.sel.has(i)?'\u2713':''}</span>${i+1}</div><div class="c vc" style="width:${VW}px;left:${RN}px;${col}">${vcell(G)}</div>`;
      for(const c of vord()){
        const v=cell(i,c),showCanon=c===S.nameIdx&&G&&S.dedupe&&(m.k===null||(m.first&&m.k>=0))&&G.canonical!==v,cls='c'+(isNum(c)?' num':'')+'';
        const rowTag=c===S.nameIdx&&m.canonRow?' <span class="pill rtag">canonical row</span>':c===S.nameIdx&&m.sub?' <span class="pill rtag sub">merged row</span>':'';
        const badge=rowTag+(c===S.nameIdx&&m.first&&G&&G.variants>1&&G.status?` <span class="pill ${G.status==='confirmed'?'good':'warn'}" style="margin-left:8px">${G.status==='confirmed'?'\u2713 confirmed':'unsure'}</span>`:'');
        let body2=hl(showCanon?G.canonical:v,q);
        if(c===S.nameIdx&&g>=0&&G&&S.dedupe&&(m.k===null||(m.first&&m.k>=0)))body2=S.edit&&S.edit.g===g&&S.edit.at===i?editorHtml():`<span class="editable" data-edit="${g}" data-at="${i}" title="Click to edit this name">${body2}<span class="pen">\u270e</span></span>`;
        if(c===S.nameIdx&&G&&G.refFz&&G.ref&&G.canonical===G.ref&&G.status!=='unsure'&&(m.k===null||(m.first&&m.k>=0))&&!(S.edit&&S.edit.at===i))body2=`<span class="fzpre">${esc(G.preCanon)} \u2192 </span>`+body2;
                cells+=`<div class="${cls}${body2.startsWith('<span class="fzpre">')?' scx':''}" style="width:${S.widths[c]}px" title="${S.edit&&S.edit.at===i&&c===S.nameIdx?'':showCanon?'Name used: '+esc(G.canonical)+' (this row was: '+esc(v)+')':esc(v)}">${badge?`<span class="nmw">${body2}</span>${badge}`:body2}</div>`;
        if(c===S.nameIdx)cells+=`<div class="c num cnt" style="width:${CW}px">${G&&(m.first||m.k===null)?(G.rows>1&&m.k!==null?`<span class="spn">${G.variants} spelling${G.variants===1?'':'s'}</span><button class="lnk showall${m.canonRow?' on':''}" data-showall="${m.k}" title="${m.canonRow?'Hide the individual rows':'Show every row that was merged into this group'}">${fmt(G.rows)} rows ${m.canonRow?'\u25be':'\u25b8'}</button>`:`<span class="spn">${G.variants} spelling${G.variants===1?'':'s'}</span><span class="muted">${fmt(G.rows)} row${G.rows===1?'':'s'}</span>`):''}</div>`;
      }
      parts.push(`<div class="r${S.sel.has(i)?' sel':''}${m.sub?' subrow':''}${actCls(m,k)}"${gkAttr(m)} data-i="${i}" data-p="${m.p}" style="top:${k*RH}px;${col}">${cells}</div>`);
    }else{
      const isF=m.t==='fh'||m.fam,gk=m.t==='fh'?null:S.groups.get(m.g);
      const bg=isF?'background:var(--bg);box-shadow:inset 4px 0 0 var(--line2);':`background:${gcol(gk,m.g,'--grp-t')};box-shadow:inset 4px 0 0 ${gcol(gk,m.g,'--grp-bar')};`;
      let inner='',cls='r d',hdrW=0,hdrTW=0;
      if(m.t==='h'){const G=S.groups.get(m.g),st=G.status==='confirmed'?'<span class="pill good">confirmed</span>':G.status==='unsure'?'<span class="pill warn">unsure</span>':'';cls+=' h'+'';
        const ed=S.edit&&S.edit.g===m.g&&S.edit.at==='h';
        let sumW=0;for(const c of vord()){sumW+=S.widths[c];if(c===S.nameIdx)break}
        const shown=S.shown.get(m.g)||0,part=shown<G.rows;hdrW=RN+VW+sumW+CW+520;hdrTW=Math.max(120,sumW-30);
        inner=`<span class="row" style="gap:0;flex-wrap:nowrap"><span class="ttl${ed?' editing':''}" style="width:${hdrTW}px;flex:none"><span class="gid">${gl(m.g)} \u00b7</span> ${''}${ed?editorHtml():`<span class="editable" data-edit="${m.g}" data-at="h" title="Click to edit this name">${esc(G.canonical)}<span class="pen">\u270e</span></span>`}</span><span class="hcnt" style="width:${CW}px"><span class="pill">${G.variants} spelling${G.variants===1?'':'s'}</span>${G.rows<=1?`<span class="pill">1 row</span>`:`<button class="pill pbtn" data-showall="${m.g}" title="Show or hide every individual row in this group${part?' (a filter is hiding some rows)':''}">${part?fmt(shown)+' of '+fmt(G.rows)+' rows':fmt(G.rows)+' rows'} ${S.showAll.has(m.g)?'\u25be':'\u25b8'}</button>`}</span><span class="row" style="gap:6px;margin-left:10px;flex-wrap:nowrap">${G.fam!=null?'<span class="pill warn">split apart</span>':''}${G.refFz&&G.ref&&G.status!=='unsure'?`<span class="pill" title="Close match (${G.refSc.toFixed(2)}) to your reference list">${esc(refShort(G))} | ${esc(G.preCanon)} \u2192 ${esc(G.ref)}</span>`:''}${st}</span></span><span class="row" style="gap:0;flex-wrap:nowrap;margin-left:12px">${S.groupFilter===m.g?`<button class="lnk" data-a="showall" data-g="${m.g}">Show all groups</button>`:`<button class="lnk" data-a="show" data-g="${m.g}">Show rows</button>`}<button class="lnk go" data-a="confirm" data-g="${m.g}">Confirm</button><button class="lnk" data-a="unsure" data-g="${m.g}">Unsure</button><button class="lnk" data-a="rename" data-g="${m.g}">Rename</button><button class="lnk" data-a="split" data-g="${m.g}">Split apart</button></span>`}
      else if(m.t==='fh'){cls+=' h';inner=`<span class="row" style="gap:8px;flex-wrap:nowrap"><span>Split apart, not matched</span><span class="pill">${m.n} spellings</span><span class="pill">${fmt(m.rows)} rows</span></span><span class="row" style="gap:0;flex-wrap:nowrap"><button class="lnk go" data-a="regroup" data-g="${m.k}">Regroup all</button><button class="lnk" data-tg="${m.k}">Hide</button></span>`}
      else if(m.t==='v'){const on=S.selN.has(m.n);cls+=' v'+(on?' vsel':'');inner=`<span class="vl" title="Click to select this spelling"><span class="box">${on?'\u2713':''}</span><span class="t">${esc(m.r)}</span></span><span class="rcnt">${fmt(m.c)} row${m.c===1?'':'s'}</span>`}
      else inner=m.hid?`<span class="muted">${m.n} other spelling${m.n===1?'':'s'} hidden by your search</span>`:`<button class="lnk" data-more="${m.g}">${m.exp?'Show fewer spellings':'Show '+m.n+' more spelling'+(m.n===1?'':'s')}</button>`;
      parts.push(`<div class="${cls}${actCls(m,k)}"${gkAttr(m)}${m.t==='v'?` data-n="${m.n}"`:''} style="top:${k*RH}px;${bg}"><span class="vh" style="left:${RN}px;width:${VW}px"></span><div class="dt" style="padding-left:${RN+VW+30}px${hdrW?`;width:${hdrW}px;gap:0;justify-content:flex-start`:''}">${inner}</div></div>`);
    }
  }
  const ae=document.activeElement,had=ae&&ae.id==='edIn',ss=had?ae.selectionStart:0,se=had?ae.selectionEnd:0;
  body.innerHTML=parts.join('');
  if(S.flashBox&&Date.now()-S.flashBox.t0<2300){const fb=document.createElement('div');fb.className='flashbox';const w=body.firstElementChild?body.firstElementChild.offsetWidth:sc.clientWidth;fb.style.cssText=`top:${S.flashBox.idx*RH}px;height:${(S.flashBox.end-S.flashBox.idx)*RH}px;width:${w}px;animation-delay:-${Date.now()-S.flashBox.t0}ms`;body.appendChild(fb)}
  const ei=document.getElementById('edIn');
  if(ei&&S.edit){if(S.edit.fresh){ei.focus();ei.select();S.edit.fresh=false}else if(had){ei.focus();ei.setSelectionRange(ss,se)}}
}
$('#scroller').addEventListener('scroll',renderGrid,{passive:true});
window.addEventListener('resize',()=>{if(S.step===3)renderGrid()});
$('#gbody').addEventListener('click',e=>{
  {const el=e.target.closest('.r[data-gk]');if(el&&!e.target.closest('[data-edit],.ed')){const k=+el.dataset.gk;if(S.activeK!==k){S.activeK=k;if(!e.target.closest('[data-tgl],[data-showall],[data-more],button')){buildItems();drawRows()}}}
   else if(!el&&e.target.closest('.r')){if(S.activeK!=null){S.activeK=null;buildItems();drawRows()}}}
  const rs=e.target.closest('[data-rsel]');
  if(rs){const i=+rs.dataset.rsel,p=+rs.dataset.p;
    if(e.shiftKey&&S.lastP!=null){const a=Math.min(S.lastP,p),b2=Math.max(S.lastP,p);for(let k=a;k<=b2;k++)S.sel.add(S.view[k])}
    else{S.sel.has(i)?S.sel.delete(i):S.sel.add(i)}
    S.lastP=p;logEv('select_rows',{count:S.sel.size});drawRows();renderDrawer();return}
  const b=e.target.closest('button[data-a]');
  if(b){groupAction(b.dataset.a,+b.dataset.g);return}
  const edb=e.target.closest('[data-ed]');
  if(edb){edb.dataset.ed==='ok'?saveEdit():cancelEdit();return}
  if(e.target.closest('.ed'))return;
  const ee=e.target.closest('[data-edit]');
  if(ee){openRename(+ee.dataset.edit,ee.dataset.at==='h'?'h':+ee.dataset.at);return}
  const sa=e.target.closest('[data-showall]');
  if(sa){const k=+sa.dataset.showall;if(S.showAll.has(k))S.showAll.delete(k);else{S.showAll.add(k);S.closed.delete(k)}buildItems();drawRows();return}
  const mo=e.target.closest('[data-more]');
  if(mo){const g=+mo.dataset.more;S.more.has(g)?S.more.delete(g):S.more.add(g);buildItems();drawRows();return}
  const tg=e.target.closest('[data-tg]');
  if(tg){S.edit=null;logEv('hide_group',{group:+tg.dataset.tg});S.closed.add(+tg.dataset.tg);buildItems();drawRows();updateTools();return}
  const ch=e.target.closest('[data-tgl]');
  if(ch){S.edit=null;const g=+ch.dataset.tgl;logEv(S.closed.has(g)?'expand_group':'collapse_group',{group:g});S.closed.has(g)?S.closed.delete(g):S.closed.add(g);buildItems();drawRows();updateTools();return}
  const vn=e.target.closest('.r.d[data-n]');
  if(vn){const n=+vn.dataset.n;logEv(S.selN.has(n)?'deselect_name':'select_name',{name:S.model.nodes[n].raw.keys().next().value});S.selN.has(n)?S.selN.delete(n):S.selN.add(n);drawRows();updateTools();return}
  const r=e.target.closest('.r');if(!r||r.classList.contains('d'))return;
  const i=+r.dataset.i,p=+r.dataset.p;
  if(e.shiftKey&&S.lastP!=null){const a=Math.min(S.lastP,p),b=Math.max(S.lastP,p);for(let k=a;k<=b;k++)S.sel.add(S.view[k])}
  else if(e.metaKey||e.ctrlKey){S.sel.has(i)?S.sel.delete(i):S.sel.add(i);S.lastP=p}
  else{S.lastP=p;return}
  logEv('select_rows',{count:S.sel.size});
  drawRows();renderDrawer();
});
/* ---------- toolbar ---------- */
function updateTools(){
  const tot=S.rows.length,v=S.view?S.view.length:0;
  $('#rowinfo').textContent=(v===tot?fmt(tot)+' rows':fmt(v)+' of '+fmt(tot)+' rows')+(S.sel.size?' · '+S.sel.size+' selected':'');
  updateSelBar();
  const hid=S.hiddenRows?` · ${fmt(S.hiddenRows)} grouped rows tucked under their group`:'';$('#rowinfo').textContent+=hid+(S.noName?` · ${fmt(S.noName)} rows with no name hidden (still in your download)`:'');
  const mg=matched();{const fl=flagged().length,un=mg.filter(g=>g.status==='unsure').length;$('#mergedCount').textContent=fmt(mg.length)+' merged groups \u00b7 '+(fl?fmt(fl)+' to review':'all reviewed \u2713')+(un?' \u00b7 '+un+' unsure':'')}
  const ks=viewKeys(),openN=ks.filter(k=>!S.closed.has(k)).length+S.showAll.size+(S.activeK!==null&&S.activeK!==undefined?1:0);$('#toggleAll').disabled=false;$('#toggleAll').textContent=openN?'Collapse all':'Expand all';
  $('#grpChip').hidden=S.groupFilter===null&&!S.groupSet;if(S.groupSet)$('#grpTxt').textContent=`Showing the ${S.groupSet.size} group${S.groupSet.size===1?'':'s'} the rule changed`;else if(S.groupFilter!==null)$('#grpTxt').textContent='Showing only group G'+(S.groupFilter+1);
  $('#undo').disabled=S.ptr===0;$('#redo').disabled=S.ptr>=S.ops.length;
}
$('#colorOn').onchange=e=>{S.colorOn=e.target.checked;logEv('toggle_color',{on:S.colorOn});renderGrid()};
$('#clearF').onclick=()=>{logEv('clear_filters');const g0=S.groupFilter;S.filters={};S.vfilt=null;S.sort=null;S.groupFilter=null;S.groupSet=null;S.find='';$('#find').value='';S.onlyGrp=false;S.sel=new Set();applyView();renderGridHead();renderGrid();updateTools();renderDrawer();if(g0!==null)setTimeout(()=>focusInTable(g0),40)};
let tt;$('#thr').oninput=e=>{const v=+e.target.value/100;$('#thrv').textContent=Math.round(v*100)+'%';clearTimeout(tt);tt=setTimeout(()=>{const before=matched().length,old=S.thr;S.thr=v;recompute();const d=matched().length-before;logEv('cutoff_changed',{from:old,to:v,merged_groups:matched().length});const el=$('#mergedCount');if(d){el.insertAdjacentHTML('beforeend',`<span class="delta">${d>0?'+':''}${d}</span>`)}},60)};
$('#undo').onclick=()=>{if(S.ptr>0){const uo=S.ops[S.ptr-1];if(uo.ruleId&&typeof ruleUndone==='function')ruleUndone(uo.ruleId);logEv('undo',{undone:uo.label});S.ptr--;S.groupSet=null;recompute()}};
$('#redo').onclick=()=>{if(S.ptr<S.ops.length){logEv('redo',{redone:S.ops[S.ptr].label});S.ptr++;recompute()}};
document.addEventListener('keydown',e=>{
  if(S.step!==3||/INPUT|TEXTAREA|SELECT/.test((document.activeElement||{}).tagName))return;
  if(e.key==='Escape'&&S.activeK!=null){S.activeK=null;buildItems();drawRows()}
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'){e.preventDefault();(e.shiftKey?$('#redo'):$('#undo')).click()}
});
$('#back3').onclick=()=>go(2);$('#next3').onclick=()=>go(4);$('#back4').onclick=()=>go(3);

$('#grpAll').onclick=()=>{const g=S.groupFilter;S.groupFilter=null;S.groupSet=null;applyView();renderGrid();updateTools();if(g!==null)setTimeout(()=>focusInTable(g),40)};

$('#toggleAll').onclick=()=>{logEv($('#toggleAll').textContent==='Collapse all'?'collapse_all':'expand_all');if($('#toggleAll').textContent==='Collapse all'){viewKeys().forEach(k=>S.closed.add(k));S.showAll=new Set();S.more=new Set();S.activeK=null;S.selN=new Set()}else{S.closed.clear()}buildItems();drawRows();updateTools();const sc=$('#scroller');if(sc)sc.scrollTop=0};

function selAll(){const s=new Set(S.selN);for(const i of S.sel){const n=S.model.rowNode[i];if(n>=0)s.add(n)}return [...s]}
function updateSelBar(){
  const ns=S.model?selAll():[],bar=$('#selBar');bar.hidden=!ns.length;if(!ns.length)return;
  const gs=new Set(ns.map(n=>S.state.grp[n]));
  $('#selTxt').textContent=`${ns.length} name${ns.length===1?'':'s'} selected from ${gs.size} group${gs.size===1?'':'s'}`;
  $('#selMerge').disabled=gs.size<2;$('#selMerge').title=gs.size<2?'Select names from two or more groups':'';
  $('#selHint').textContent=gs.size<2?(ns.length>1?'These are already in one group. Also pick a name from a different group to merge.':'Pick a name from a second group to merge.'):'';
  $('#selOut').disabled=![...gs].every(g=>S.groups.get(g).nodes.length>1);
}
$('#selClear').onclick=()=>{S.sel=new Set();S.selN=new Set();drawRows();updateTools()};
$('#selMerge').onclick=()=>{
  const by=new Map();selAll().forEach(n=>{const g=S.state.grp[n];if(!by.has(g))by.set(g,n)});
  const first=[...by.values()][0];const msg=doMerge([...by.values()].map(n=>({nodes:[n]})),'');S.sel=new Set();S.selN=new Set();drawRows();updateTools();toast(msg.split('.')[0]);openRename(S.state.grp[first]);
};
$('#selOut').onclick=()=>{const ns=selAll();const msg=doMoveOut({nodes:ns},'');S.sel=new Set();S.selN=new Set();drawRows();updateTools();toast(msg.split(' (')[0])};

$('#gbody').addEventListener('input',e=>{if(e.target.id==='edIn'&&S.edit)S.edit.val=e.target.value});
$('#gbody').addEventListener('keydown',e=>{if(e.target.id!=='edIn')return;if(e.key==='Enter'){e.preventDefault();saveEdit()}else if(e.key==='Escape'){e.preventDefault();cancelEdit()}e.stopPropagation()});

/* ---------- review drawer ---------- */
S.tab='queue';S.open=new Set();S.gq='';
$('#t-queue').innerHTML='<div class="note" id="qhead"></div><div id="qlist" style="display:flex;flex-direction:column;gap:6px"></div>';
$('#t-analyst').innerHTML=`<div class="note" id="selinfo"></div><div class="chat" id="chatlog"></div><div class="chips" id="chips"></div><form id="chatform" class="row" style="flex-wrap:nowrap"><input id="chatin" autocomplete="off" placeholder="Tell me what to change" style="flex:1;min-width:0;border:1px solid var(--line2);border-radius:6px;background:var(--panel);padding:7px 9px"><button class="btn pri sm" type="submit">Send</button></form><details id="logd"><summary class="note" style="cursor:pointer">Decision log</summary><div class="log" id="log" style="margin-top:6px"></div></details>`;
$$('.dtabs button').forEach(b=>b.onclick=()=>{S.tab=b.dataset.t;$$('.dtabs button').forEach(x=>x.classList.toggle('on',x===b));['queue','analyst'].forEach(t=>$('#t-'+t).hidden=t!==S.tab);renderDrawer()});
const topRaw=n=>{let b='',c=-1;for(const [r,k] of S.model.nodes[n].raw)if(k>c){b=r;c=k}return b};
const sw=g=>`<span class="sw" style="background:${gcol(S.groups.get(g),g,'--grp-l2')}"></span>`;
function matched(){return [...S.groups.values()].filter(g=>g.variants>1)}
function flagged(){
  const out=[];
  for(const g of matched()){
    if(g.status==='confirmed'||g.status==='unsure')continue;
    const why=[],ms=g.minSim.toFixed(2);
    if(!g.ref){
      if(g.via&1&&g.minSim<0.5)why.push(`These names share an ID number, but the names themselves look very different (only ${ms} alike), so the ID may be reused by different companies.`);
      else if(!(g.via&3)&&g.minSim<S.thr)why.push(`Some of these spellings are only ${ms} alike, so they might be different companies.`);
    }
    if(why.length){g.why=why.join(' ');out.push(g)}
  }
  const k=S.valIdx>=0?'val':'rows';
  return out.sort((a,b)=>b[k]-a[k]);
}
function groupHtml(g,flag){
  const vs=[...g.raw.entries()].sort((a,b)=>b[1]-a[1]).slice(0,12).map(([r,c])=>`<div class="v"><span title="${esc(r)}">${esc(r)}</span><span class="pill">${fmt(c)}</span></div>`).join('');
  const st=g.status==='confirmed'?'<span class="pill good">confirmed</span>':g.status==='unsure'?'<span class="pill warn">unsure</span>':'';
  return `<details class="gitem" data-g="${g.gid}" ${S.open.has(g.gid)?'open':''}><summary>${sw(g.gid)}<span class="nm">${esc(g.canonical)}</span>${st}<span class="meta">${g.variants} names · ${fmt(g.rows)} rows</span>${flag&&g.why?`<span class="why">${esc(g.why)}</span>`:''}</summary>
  <div class="gin">${vs}${g.variants>12?`<div class="note">and ${g.variants-12} more</div>`:''}
  <div class="row" style="margin-top:4px"><button class="btn sm" data-a="show" data-g="${g.gid}">Show rows</button><button class="btn sm" data-a="confirm" data-g="${g.gid}">Confirm</button>${flag?`<button class="btn sm" data-a="unsure" data-g="${g.gid}">Unsure</button>`:''}<button class="btn sm" data-a="rename" data-g="${g.gid}">Rename</button><button class="btn sm" data-a="split" data-g="${g.gid}">Split apart</button></div></div></details>`;
}
function renderDrawer(){
  if(!S.groups.size)return;
  if(S.tab==='queue'){
    const f=flagged(),all=matched(),uns=all.filter(g=>g.status==='unsure');
    $('#qhead').innerHTML=`<b>${fmt(f.length)}</b> to review`+(uns.length?` · ${fmt(uns.length)} marked unsure`:'');
    $('#qlist').innerHTML=(f.slice(0,80).map(g=>groupHtml(g,true)).join('')||'<div class="note">Nothing left to review.</div>')+(uns.length?'<div class="note" style="margin-top:6px">Marked unsure</div>'+uns.map(g=>groupHtml(g,false)).join(''):'');
  }else renderAnalyst();
  updateTools();
}
function selNodes(){const s=new Set();for(const i of S.sel){const n=S.model.rowNode[i];if(n>=0)s.add(n)}return [...s]}
const rawOf=n=>S.model.nodes[n].raw.keys().next().value;
function opInfo(o){
  if(o.type==='batch')return o.ops.flatMap(opInfo);
  const r={action:o.type};
  if(o.node!==undefined)r.name=rawOf(o.node);if(o.a!==undefined)r.name_a=rawOf(o.a);if(o.b!==undefined)r.name_b=rawOf(o.b);if(o.to!==undefined&&o.to>=0)r.target_name=rawOf(o.to);
  if(o.name!==undefined)r.new_canonical=o.name;if(o.status)r.status=o.status;if(o.text)r.comment=o.text;
  if(o.type==='color')r.color=o.reset?'reset':o.gray?'gray':o.h;
  return [r];
}
const firstNode=o=>o.type==='batch'?firstNode(o.ops[0]):(o.node!==undefined?o.node:o.a);
const grpSnap=n=>{const G=S.groups.get(S.state.grp[n]);return G?{canonical:G.canonical,names:[...G.raw.keys()].slice(0,40),rows:G.rows}:null};
function commit(op,note){
  op.note=note||'';op.t=Date.now();
  const n0=firstNode(op),before=n0!==undefined?grpSnap(n0):null,info=opInfo(op),learnPre=op.fromRule?[]:captureMerges(op);
  S.ops.length=S.ptr;S.ops.push(op);S.ptr++;recompute();
  const i0=S.inst.length;learnPre.forEach(i=>S.inst.push(i));if(!op.fromRule&&op.type!=='colmove'){askWhy(op,i0);scheduleLearn()}
  logEv('analyst_edit',{label:op.label.replace(/&[a-z]+;/g,''),via:note?'chat_or_note':'table',note:note||'',operations:info,group_before:before,group_after:n0!==undefined?grpSnap(n0):null});
}
/* ---------- inline name editing ---------- */
S.edit=null;
function openRename(gid,at){
  const G=S.groups.get(gid);if(!G)return;
  if(at===undefined){
    if(unitKey(G)>=0&&!isDup(G))at='h';
    else{at=null;for(let p=0;p<S.view.length;p++)if(S.rowG[S.view[p]]===gid){at=S.view[p];break}if(at===null)return}
  }
  if(typeof revealGroup==='function'&&at==='h')revealGroup(gid);
  S.edit={g:gid,val:G.canonical,at,fresh:true};logEv('start_edit_name',{group:gid,canonical:G.canonical});
  buildItems();drawRows();
}
function cancelEdit(){S.edit=null;drawRows()}
function saveEdit(){
  const e=S.edit;if(!e)return;const G=S.groups.get(e.g),v=(e.val||'').trim();
  S.edit=null;
  if(!G||!v||v===G.canonical){drawRows();return}
  commit({type:'rename',node:G.nodes[0],name:v,label:`Renamed \u201c${G.canonical}\u201d to \u201c${v}\u201d`});toast('Name updated');
}
/* ---------- rename (old dialog, no longer used) ---------- */
let rnG=null;
function openRenameModal(gid){
  const G=S.groups.get(gid);if(!G)return;rnG=gid;
  $('#rnIn').value=G.canonical;
  $('#rnPick').innerHTML=G.nodes.map(n=>rawOf(n)).map(r=>`<button type="button" class="chip" data-v="${esc(r)}">${esc(r)}</button>`).join('');
  $('#rnSub').textContent=`${G.variants} spelling${G.variants===1?'':'s'} \u00b7 ${fmt(G.rows)} rows. This is the name every row in the group will get.`;
  $('#rnModal').hidden=false;setTimeout(()=>{$('#rnIn').focus();$('#rnIn').select()},30);
}
function closeRename(){$('#rnModal').hidden=true;rnG=null}
$('#rnPick').onclick=e=>{const b=e.target.closest('[data-v]');if(b){$('#rnIn').value=b.dataset.v;$('#rnIn').focus()}};
$('#rnForm').onsubmit=e=>{
  e.preventDefault();const G=S.groups.get(rnG);if(!G)return closeRename();
  const v=$('#rnIn').value.trim();if(!v||v===G.canonical)return closeRename();
  commit({type:'rename',node:G.nodes[0],name:v,label:`Renamed \u201c${G.canonical}\u201d to \u201c${v}\u201d`});closeRename();toast('Name updated');
};
$('#rnAuto').onclick=()=>{const G=S.groups.get(rnG);if(!G)return closeRename();commit({type:'rename',node:G.nodes[0],name:'',label:`Reset the name of \u201c${G.canonical}\u201d to automatic`});closeRename()};
$('#rnCancel').onclick=closeRename;
$('#rnModal').addEventListener('mousedown',e=>{if(e.target.id==='rnModal')closeRename()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#rnModal').hidden)closeRename()});
const canonOf=n=>S.groups.get(S.state.grp[n]).canonical;
document.querySelector('.drawer').addEventListener('toggle',e=>{const d=e.target;if(d.dataset&&d.dataset.g!==undefined){const g=+d.dataset.g;d.open?S.open.add(g):S.open.delete(g)}},true);
function groupAction(a,gid){
  if(a==='rename'){logEv('open_rename',{group:gid});openRename(gid);return}
  if(a==='show'||a==='showall')logEv(a==='show'?'focus_group':'show_all_groups',{group:gid});
  if(a==='regroup'){
    const f=-1-gid,ns=[];for(const G of S.groups.values())if(G.fam===f)ns.push(G.nodes[0]);
    if(ns.length>1){commit({type:'batch',ops:ns.slice(1).map(n=>({type:'merge',a:ns[0],b:n})),label:`Regrouped ${ns.length} split names`});S.closed.delete(S.state.grp[ns[0]])}
    return;
  }
  const G=S.groups.get(gid);if(!G)return;const node=G.nodes[0];
  if(a==='showall'){const g=S.groupFilter;S.groupFilter=null;S.groupSet=null;applyView();renderGrid();updateTools();if(g!==null)setTimeout(()=>focusInTable(g),40)}
  else if(a==='show'){S.groupFilter=gid;applyView();renderGrid();updateTools();$('#scroller').scrollTop=0}
  else if(a==='confirm'){commit({type:'status',node,status:'confirmed',label:`Confirmed \u201c${G.canonical}\u201d`});const G2=S.groups.get(S.state.grp[node]);if(G2){const k=unitKey(G2);if(k!==null&&k>=0){S.closed.add(k);buildItems();drawRows()}}}
  else if(a==='unsure'){commit({type:'status',node,status:'unsure',label:`Marked unsure: \u201c${G.canonical}\u201d`});const G2=S.groups.get(S.state.grp[node]);if(G2){const k=unitKey(G2);if(k!==null&&k>=0){S.closed.add(k);buildItems();drawRows()}}}
  else if(a==='split')commit(splitOp(G));
}
function splitParts(G){
  const set=new Set(G.nodes),P=S.pairs;if(!P)return null;
  for(const t of [S.thr,0.97]){
    const p=new Map(G.nodes.map(x=>[x,x])),f=x=>{while(p.get(x)!==x){p.set(x,p.get(p.get(x)));x=p.get(x)}return x};
    for(let e=0;e<P.pa.length;e++){if(P.ps[e]>=t&&set.has(P.pa[e])&&set.has(P.pb[e]))p.set(f(P.pa[e]),f(P.pb[e]))}
    const m=new Map();G.nodes.forEach(x=>{const r=f(x);if(!m.has(r))m.set(r,[]);m.get(r).push(x)});
    if(m.size>1)return [...m.values()];
  }
  return null;
}
function splitOp(G){const parts=splitParts(G);return {type:'split',node:G.nodes[0],parts,label:`Split apart \u201c${G.canonical}\u201d into ${parts?parts.length+' groups':G.nodes.length+' names'}`}}
function focusInTable(gid){
  const G=S.groups.get(gid);if(!G)return;
  if(S.groupFilter!==null||S.groupSet){S.groupFilter=null;S.groupSet=null;applyView();renderGrid();updateTools()}
  const k=unitKey(G);if(k!==null)S.closed.delete(k);
  buildItems();
  let idx=S.items.findIndex(x=>x.t==='r'&&S.rowG[x.i]===gid);
  if(idx<0&&k!==null)idx=S.items.findIndex(x=>x.t==='r'&&x.k===k&&x.first);
  if(idx<0){toast('That group is hidden by the current filters');return}
  let end=idx+1;while(end<S.items.length&&S.items[end].t!=='r')end++;
  logEv('jump_to_group',{group:gid,canonical:G.canonical});
  $('#scroller').scrollTop=Math.max(0,idx*RH-RH);updateTools();
  if(k!==null){S.activeK=k;S.flashBox=null}else S.flashBox={idx,end,t0:Date.now()};drawRows();
}
document.querySelector('.drawer').addEventListener('click',e=>{
  const sm=e.target.closest('.gitem>summary');if(sm&&!e.target.closest('button')){const d=sm.parentElement;if(d.dataset.g!==undefined)focusInTable(+d.dataset.g)}
  const b=e.target.closest('button[data-a]');if(b)groupAction(b.dataset.a,+b.dataset.g);
});

