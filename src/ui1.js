const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const fmt=n=>Number(n).toLocaleString('en-US');
const S={cols:[],rows:[],file:'',step:0,nameIdx:-1,valIdx:-1,helpers:{},model:null,pairs:null,base:null,ops:[],ptr:0,thr:0.88,
  groups:new Map(),state:null,sig:'',colorOn:true,onlyGrp:false,find:'',filters:{},sort:null,sel:new Set(),view:null,numeric:[],widths:[],
  method:'edit',idCap:5,allRows:false,selN:new Set(),hiddenRows:0,closed:new Set(),more:new Set(),showAll:new Set(),gen:0,vCanon:[],vGrp:[],vChg:[],vNote:[],rowG:null,groupFilter:null,groupSet:null,sweep:null};
S.events=[];S.session=Math.random().toString(36).slice(2,8)+Date.now().toString(36);
function logEv(type,data){S.events.push(Object.assign({seq:S.events.length+1,t:new Date().toISOString(),step:S.step,type},data||{}))}

let toastT;
function toast(m,undo){const t=document.createElement('div');t.className='toast';t.textContent=m;if(undo){const b=document.createElement('button');b.className='tu';b.textContent='Undo';b.onclick=()=>{t.remove();undo()};t.appendChild(b)}document.body.appendChild(t);setTimeout(()=>t.remove(),undo?9000:2600)}
function go(n){
  if(n!==S.step)logEv('go_to_step',{to:n});
  S.step=n;$('#steps').hidden=n===0;
  $$('.page').forEach(p=>p.classList.toggle('on',p.id==='p'+n));
  $$('#steps li').forEach(li=>{const s=+li.dataset.s;li.classList.toggle('on',s===n);li.classList.toggle('done',s<n)});
  if(n===3)requestAnimationFrame(()=>{applyView();renderGridHead();renderGrid();updateTools();renderDrawer()});
  if(n===4)renderResults();
}
$$('#steps li').forEach(li=>li.addEventListener('click',()=>{const s=+li.dataset.s;if(s<S.step||(S.rows.length&&s===1))go(s);else if(s===2&&S.rows.length)go(2);else if(s===3&&S.model)go(3);else if(s===4&&S.model)go(4)}));
function loadScript(src){return new Promise((res,rej)=>{const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=()=>rej(new Error('Could not load '+src));document.head.appendChild(s)})}

/* ---------- step 1: load ---------- */
function setLoaded(cols,rows,name){
  const w=cols.length;
  rows.forEach(r=>{while(r.length<w)r.push('')});
  S.cols=cols.map((c,i)=>String(c||('Column '+(i+1))).trim());S.rows=rows;S.file=name;S.model=null;S.ops=[];S.ptr=0;S.sig='';S.inst=[];S.rules=new Map();
  S.filters={};S.vfilt=null;S.sort=null;S.sel=new Set();S.closed=new Set();S.showAll=new Set();S.find='';S.groupFilter=null;S.groupSet=null;
  S.demo=false;
  logEv('file_loaded',{file:name,rows:rows.length,columns:S.cols});
  $('#fileinfo').textContent=name+' \u00b7 '+fmt(rows.length)+' rows \u00b7 '+cols.length+' columns';
  const pc=Math.min(8,cols.length);
  $('#preview').innerHTML='<table><tr>'+S.cols.slice(0,pc).map(h=>`<th>${esc(h)}</th>`).join('')+'</tr>'+rows.slice(0,10).map(r=>'<tr>'+r.slice(0,pc).map(v=>`<td>${esc(v)}</td>`).join('')+'</tr>').join('')+'</table>';
  $('#loaded').hidden=false;$('#alt').hidden=true;$('#dropTitle').textContent='Drop a different file to replace it';$('#drop').classList.add('done');
  $('#next1').disabled=false;
  detectColumns();
}
function loadDone(){$('#loadbar').hidden=true;$('#loadmsg').textContent=''}
function progress(p,msg){const b=$('#loadbar');b.hidden=false;b.firstElementChild.style.width=Math.round(p*100)+'%';if(msg!=null)$('#loadmsg').textContent=msg}
async function readFile(f){
  $('#loaderr').textContent='';$('#next1').disabled=true;
  try{
    progress(0.02,'Reading '+f.name+'…');
    if(/\.xlsx?$/i.test(f.name)){
      if(!window.XLSX)await loadScript('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js');
      const wb=XLSX.read(await f.arrayBuffer(),{type:'array'});
      const a=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,raw:false,defval:''});
      if(a.length<2)throw new Error('The first sheet has no data rows.');
      setLoaded(a[0],a.slice(1).map(r=>r.map(x=>String(x))),f.name);loadDone();
    }else{
      const rows=[];let hdr=null;
      await new Promise((res,rej)=>Papa.parse(f,{skipEmptyLines:true,
        chunk:(r)=>{for(const x of r.data){if(!hdr)hdr=x;else rows.push(x)}progress(Math.min(.98,r.meta.cursor/f.size),'Reading '+fmt(rows.length)+' rows…')},
        complete:res,error:rej}));
      if(!hdr||!rows.length)throw new Error('No data rows found. Check that the file has a header row.');
      setLoaded(hdr,rows,f.name);loadDone();
    }
  }catch(e){$('#loaderr').textContent=e.message||String(e);progress(0,'')}
}
$('#pick').onclick=()=>$('#file').click();
$('#file').onchange=e=>{if(e.target.files[0])readFile(e.target.files[0])};
const drop=$('#drop');
['dragenter','dragover'].forEach(t=>drop.addEventListener(t,e=>{e.preventDefault();drop.classList.add('over')}));
['dragleave','drop'].forEach(t=>drop.addEventListener(t,e=>{e.preventDefault();drop.classList.remove('over')}));
drop.addEventListener('drop',e=>{const f=e.dataTransfer.files[0];if(f)readFile(f)});
$('#useSample').onclick=()=>{const d=JSON.parse($('#sampleData').textContent);setLoaded(d.columns,d.rows,'sample_us_imports_2015.csv');loadDone()};
$('#next1').onclick=()=>{go(2);renderCols()};

/* ---------- step 2: helper columns ---------- */
function detectColumns(){
  const n=S.cols.length,sample=S.rows.slice(0,3000);
  S.numeric=[];S.fill=[];S.eg=[];S.idlike=[];S.kind=[];
  for(let c=0;c<n;c++){
    let num=0,ne=0,seen=new Set(),idl=0,us=new Set();
    for(const r of sample){const v=String(r[c]).trim();if(!v)continue;ne++;if(!isNaN(parseFloat(v.replace(/[$,]/g,'')))&&/^[-$\d.,eE+]+$/.test(v))num++;if(/^[A-Za-z0-9\-]{4,20}$/.test(v))idl++;if(seen.size<2)seen.add(v);if(us.size<3000)us.add(v)}
    S.numeric[c]=ne>0&&num/ne>.9;S.fill[c]=sample.length?ne/sample.length:0;S.eg[c]=[...seen].join('  ·  ');S.idlike[c]=ne>0&&idl/ne>.8&&!S.numeric[c]||/duns|panjiva/i.test(S.cols[c]);
    const h=S.cols[c],uq=ne?us.size/Math.min(ne,3000):0;
    const idHdr=/duns|panjiva|(^|[^a-z])id($|[^a-z])|[a-z]id$|tax|vat|ein|registration/i.test(h);
    S.kind[c]=idHdr?'id':S.numeric[c]?'num':(/address|addr|street|city|country|state|port|phone|name|format|date|number/i.test(h)?'text':(S.idlike[c]&&uq>.3)?'id':'text');
  }
  const ni=S.cols.findIndex(h=>/name/i.test(h));S.nameIdx=ni>=0?ni:0;
  const vi=S.cols.findIndex(h=>/value|usd|amount|price/i.test(h));S.valIdx=vi;
  defaultHelpers();
}
function defaultHelpers(){
  S.helpers={};S.sugg=[];
  const pre=S.cols[S.nameIdx].replace(/name.*$/i,'');
  S.cols.forEach((h,c)=>{if(c===S.nameIdx)return;
    if(/duns|panjiva/i.test(h)&&(!pre||h.startsWith(pre))){S.helpers[c]='id';S.sugg.push(c)}
    else if(/address/i.test(h)&&(!pre||h.startsWith(pre))&&!/original/i.test(h)){S.helpers[c]='text';S.sugg.push(c)}});
}
function party(h){const m=String(h).match(/^(.*?)name$/i);return m&&m[1]?m[1].toLowerCase():null}
function otherSide(c){
  const own=party(S.cols[S.nameIdx]);if(!own)return null;
  const h=S.cols[c].toLowerCase();if(h.startsWith(own))return null;
  for(const x of S.cols){const p=party(x);if(p&&p!==own&&h.startsWith(p))return p}
  return null;
}
function idStats(c){
  const m=new Map(),ni=S.nameIdx;let k=0;
  for(const r of S.rows){const v=String(r[c]).trim();const nm=Core.normName(r[ni]);if(!v||!nm)continue;let s=m.get(v);if(!s){s=new Set();m.set(v,s)}s.add(nm);if(++k>200000)break}
  let hubs=0,linked=0;for(const s of m.values()){if(s.size>S.idCap)hubs++;else if(s.size>1)linked++}
  return {hubs,linked};
}
function renderCols(){
  const nc=$('#nameCol');
  nc.innerHTML=S.cols.map((h,i)=>`<option value="${i}" ${i===S.nameIdx?'selected':''}>${esc(h)}</option>`).join('');
  nc.onchange=()=>{S.nameIdx=+nc.value;defaultHelpers();renderCols()};
  const sg=S.sugg||[];
  const firstWord=h=>{const m=String(h).match(/[A-Z]?[a-z]+|[A-Z]+(?![a-z])|\d+/);return m?m[0].toLowerCase():''};
  const cats=new Map();
  S.cols.forEach((h,c)=>{if(c===S.nameIdx)return;const w=firstWord(h);if(!cats.has(w))cats.set(w,[]);cats.get(w).push(c)});
  const own=firstWord(S.cols[S.nameIdx]),groups=[],others=[];
  cats.forEach((cs,w)=>{if(cs.length>=2&&w)groups.push({n:w[0].toUpperCase()+w.slice(1),cs,w});else others.push(...cs)});
  groups.sort((a,b)=>(b.w===own)-(a.w===own)||b.cs.length-a.cs.length);
  if(others.length)groups.push({n:'Others',cs:others.sort((a,b)=>a-b),w:'__others'});
  const row=c=>{
    const kind=S.kind[c]==='id'?'id':'text',on=S.helpers[c]!==undefined;
    return `<div class="hr${on?'':' off'}" data-c="${c}"><label class="sw2"><input type="checkbox" ${on?'checked':''} aria-label="Use ${esc(S.cols[c])}"><span></span></label>
      <div class="t"><b>${esc(S.cols[c])}<span class="tag ${kind}">${kind==='id'?'ID':'Text'}</span>${sg.includes(c)?'<span class="tag sug">Suggested</span>':''}</b><div class="eg"><span class="fill"><i style="width:${Math.round(S.fill[c]*100)}%"></i></span>${Math.round(S.fill[c]*100)}% filled</div></div></div>`;
  };
  S.openCats=S.openCats||{};
  $('#colGroups').innerHTML=groups.map(g=>{const cs=g.cs.slice().sort((a,b)=>sg.includes(b)-sg.includes(a)||a-b);const isOpen=S.openCats[g.w]!==undefined?S.openCats[g.w]:cs.some(c=>sg.includes(c));
    return `<details class="cgrp" data-w="${g.w}" ${isOpen?'open':''}><summary><b>${esc(g.n)}</b><span class="note" data-n="${g.w}"></span></summary>${cs.map(row).join('')}</details>`}).join('');
  const upd=()=>$$('#colGroups .cgrp').forEach(d=>{const t=d.querySelectorAll('.hr'),n=[...t].filter(x=>!x.classList.contains('off')).length;d.querySelector('summary .note').textContent=t.length+' column'+(t.length===1?'':'s')+' \u00b7 '+n+' on'});
  $$('#colGroups .cgrp').forEach(d=>d.ontoggle=()=>{S.openCats[d.dataset.w]=d.open});
  $$('#p2 .hr').forEach(d=>{
    const c=+d.dataset.c;
    d.querySelector('input').onchange=e=>{if(e.target.checked)S.helpers[c]=S.kind[c]==='id'?'id':'text';else delete S.helpers[c];d.classList.toggle('off',!e.target.checked);count();upd()};
  });
  upd();
  count();renderMethods();
}
const METHODS=[
 {id:'edit',label:'Name edit distance',desc:'Spellings that differ by only a few letters are merged. The review table gets a column showing how many edits each row was from its company name.',ready:true},
 {id:'token',label:'Shared words',desc:'Names that share most of their words, in any order.'},
 {id:'phonetic',label:'Sounds alike',desc:'Names that sound the same when spoken, such as Smith and Smyth.'},
 {id:'embed',label:'Meaning similarity',desc:'Names that mean the same thing, using a language model.'},
 {id:'address',label:'Address match',desc:'Rows that share the same address or phone number.'},
 {id:'idonly',label:'ID match only',desc:'Only rows that share a trusted ID such as a Panjiva or DUNS number.'}];
function renderMethods(){
  $('#methods').innerHTML=METHODS.map(m=>`<button type="button" class="mbtn${S.method===m.id?' on':''}" data-m="${m.id}" aria-pressed="${S.method===m.id}"><b>${m.label}</b>${m.ready?'':'<span class="soon">not connected yet</span>'}</button>`).join('');
  const m=METHODS.find(x=>x.id===S.method);
  $('#methodNote').textContent=m.desc+(m.ready?'':' This method is not connected yet, so matching still uses name edit distance for now.');
  $$('#methods .mbtn').forEach(b=>b.onclick=()=>{S.method=b.dataset.m;logEv('method_picked',{method:S.method});renderMethods();window.updCardSums&&window.updCardSums()});
}
function count(){window.updCardSums&&window.updCardSums();const n=Object.keys(S.helpers).length;$('#helpCount').textContent=n?n+' helper column'+(n===1?'':'s')+' on':'Spelling only'}
$('#back2').onclick=()=>go(1);
$('#allIds').onchange=e=>{S.allIds=e.target.checked;logEv('helper_all_ids',{on:S.allIds})};
$('#next2').onclick=async()=>{
  const idCols=[],txt=[];for(const c in S.helpers)(S.helpers[c]==='id'&&!otherSide(+c)?idCols:txt).push(+c);
  rebuildMaster(true);const sig=[S.refs.map(r=>r.id).join(),masterSig(),S.allIds,S.idCap,S.nameIdx,S.valIdx,idCols.join(),txt.join(),S.rows.length,S.file].join('|');
  const btn=$('#next2');btn.disabled=true;
  try{
    $('#runmsg').textContent='Normalizing names…';await new Promise(r=>setTimeout(r,30));
    S.model=Core.buildModel(S.rows,S.nameIdx,S.valIdx,idCols,txt,S.idCap,S.allIds);
    const refHit=augmentRefs(S.model);
    logEv('matching_run',{name_column:S.cols[S.nameIdx],value_column:S.valIdx>=0?S.cols[S.valIdx]:null,id_columns:idCols.map(c=>S.cols[c]),text_columns:txt.map(c=>S.cols[c]),id_cap:S.idCap,distinct_names:S.model.nodes.length,reference_lists:S.refs.length,reference_hits:refHit});
    if(!S.model.nodes.length)throw new Error('The chosen name column is empty.');
    const t0=Date.now();let est=null;
    S.pairs=await Core.candidatePairs(S.model,p=>{
      let eta='';const el=(Date.now()-t0)/1000;
      if(p>0.02&&el>1){const raw=el*(1-p)/p;est=est===null?raw:est*0.7+raw*0.3;const r=Math.round(est);
        eta=r<5?'\nalmost done':r<90?'\nabout '+r+' more second'+(r===1?'':'s'):'\nabout '+Math.ceil(est/60)+' more minutes'}
      $('#runmsg').textContent='Comparing names… '+Math.round(p*100)+'%'+eta});
    if(sig!==S.sig){S.ops=[];S.ptr=0;S.sel=new Set();S.filters={};S.vfilt=null;S.sort=null;S.groupFilter=null;S.groupSet=null}
    S.sig=sig;$('#runmsg').textContent='';
    recompute();S.closed=new Set(unitKeys());S.showAll=new Set();S.activeK=null;go(3);
  }catch(e){$('#runmsg').textContent=e.message||String(e)}
  btn.disabled=false;
};


/* ---------- reference datasets (ground truth) ---------- */
S.allIds=false;S.refs=[];S.refDec={};S.refThr=0.9;S.master=null;
const NAMEHINT=/(shipper|consignee|company|name|supplier|importer|exporter|buyer|seller)/i;
function guessNameCol(cols){let b=cols.findIndex(c=>/name/i.test(c)&&NAMEHINT.test(c));if(b<0)b=cols.findIndex(c=>NAMEHINT.test(c));return b<0?0:b}
const PDFJS='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
async function pdfToTable(buf){
  if(!window.pdfjsLib)await loadScript(PDFJS+'pdf.min.js');
  if(!pdfjsLib.GlobalWorkerOptions.workerSrc){
    try{const w=await (await fetch(PDFJS+'pdf.worker.min.js')).text();pdfjsLib.GlobalWorkerOptions.workerSrc=URL.createObjectURL(new Blob([w],{type:'text/javascript'}))}
    catch(e){pdfjsLib.GlobalWorkerOptions.workerSrc=PDFJS+'pdf.worker.min.js'}
  }
  const doc=await pdfjsLib.getDocument({data:new Uint8Array(buf)}).promise,lines=[];
  for(let p=1;p<=doc.numPages;p++){
    const tc=await (await doc.getPage(p)).getTextContent();
    const its=tc.items.filter(i=>i.str&&i.str.trim()).map(i=>({s:i.str,x:i.transform[4],y:i.transform[5],w:i.width}));
    its.sort((a,b)=>b.y-a.y||a.x-b.x);
    let cur=null;
    for(const it of its){
      if(cur&&Math.abs(cur.y-it.y)<=3){cur.t+=(it.x-cur.end>8?'	':' ')+it.s;cur.end=it.x+it.w}
      else{cur={y:it.y,t:it.s,end:it.x+it.w};lines.push(cur)}
    }
  }
  const out=lines.map(l=>l.t.trim()).filter(Boolean);
  if(!out.length)throw new Error('No text found in that PDF. It may be a scan; try a text-based PDF or a CSV.');
  const rows=out.map(l=>l.split(/\t+/).map(x=>x.trim())),w=Math.max(...rows.map(r=>r.length));
  rows.forEach(r=>{while(r.length<w)r.push('')});
  return {cols:Array.from({length:w},(_,i)=>'Column '+(i+1)),rows,pdf:true};
}
async function parseAny(file){
  if(/\.pdf$/i.test(file.name))return pdfToTable(await file.arrayBuffer());
  if(/\.xlsx?$/i.test(file.name)){
    if(!window.XLSX)await loadScript('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js');
    const wb=XLSX.read(await file.arrayBuffer(),{type:'array'});
    const a=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,raw:false,defval:''});
    return {cols:(a[0]||[]).map((c,i)=>String(c||'Column '+(i+1))),rows:a.slice(1).map(r=>r.map(String))};
  }
  const text=await file.text();return parseText(text);
}
function parseText(text){
  const r=Papa.parse(text.trim(),{skipEmptyLines:true});
  const a=r.data;if(a.length<2)throw new Error('That file has no data rows.');
  return {cols:a[0].map((c,i)=>String(c||'Column '+(i+1))),rows:a.slice(1)};
}
function addRef(name,t,source){
  const w=t.cols.length;t.rows.forEach(r=>{while(r.length<w)r.push('')});
  const det=detectNames(t,!!t.pdf);
  if(!det.names.length)throw new Error('No company names could be found in that file.');
  S.refs.push({id:Math.random().toString(36).slice(2),name,source,names:det.names,how:det.how});
  logEv('reference_added',{name,source,rows:t.rows.length});
  rebuildMaster();
}
const BADNAME=/^[\d\s.,%$—–\-\/]+$/,STATUS=new Set(['COMPANY','GOOD','AVERAGE','POOR','N/A','NA','NONE','YES','NO']);
function detectNames(t,pdf){
  const rows=t.rows,seen=new Set(),clean=v=>String(v==null?'':v).replace(/\s+/g,' ').trim();
  const okName=v=>v.length>=3&&v.length<=90&&(v.match(/[A-Za-z]/g)||[]).length>=3&&!BADNAME.test(v)&&!STATUS.has(v.toUpperCase());
  if(pdf){
    const sc=v=>clean(v).replace(/\b(Good|Average|Poor|N\/A)\b/gi,' ').replace(/^[\s\d.,%$—–\-]+|[\s\d.,%$—–\-]+$/g,'').replace(/\s+/g,' ').trim();
    const cnt=new Map();rows.forEach(r=>r.forEach(c=>{const v=sc(c).toUpperCase();if(v)cnt.set(v,(cnt.get(v)||0)+1)}));
    const lim=Math.max(6,Math.round(rows.length*0.02)),out=[];
    rows.slice(1).forEach(r=>r.forEach(c=>{const v=sc(c),k=v.toUpperCase();if(okName(v)&&cnt.get(k)<=lim&&!seen.has(k)){seen.add(k);out.push(v)}}));
    return {names:out,how:'found by scanning the whole PDF'};
  }
  let best=-1,bs=-1;
  t.cols.forEach((h,c)=>{
    const vals=rows.map(r=>clean(r[c])).filter(Boolean);if(!vals.length)return;
    const u=new Set(vals.map(v=>v.toUpperCase())).size/vals.length,txt=vals.filter(okName).length/vals.length;
    const s=(NAMEHINT.test(h)?1:0)+(/name/i.test(h)?0.8:0)+u+txt+(vals.length/rows.length>0.5?0.5:0)-(/id$|code|date|country|city|address|phone|email/i.test(h)?1:0);
    if(s>bs){bs=s;best=c}
  });
  const out=[];rows.forEach(r=>{const v=clean(r[best]),k=v.toUpperCase();if(okName(v)&&!seen.has(k)){seen.add(k);out.push(v)}});
  return {names:out,how:'from the “'+t.cols[best]+'” column'};
}
function refNames(r){return r.names}
const MST_THR=0.9; /* between-dataset matching, kept internal */
function masterSig(){return S.master?S.master.master.length+':'+Object.keys(S.refDec).filter(k=>S.refDec[k]).length+':'+S.refThr:''}
let MT=0;
function rebuildMaster(quiet){
  S.master=S.refs.length?Core.buildMaster(S.refs,{thr:MST_THR,decisions:S.refDec}):null;
  if(!quiet)renderRefs();
  const pend=S.master?S.master.proposals.filter(p=>p.decision===undefined):[];
  clearTimeout(MT);if(!pend.length)$('#mrgModal').hidden=true;
  else if(!quiet){$('#mrgModal').hidden=true;MT=setTimeout(()=>{if(S.step===2){const p=S.master?S.master.proposals.filter(x=>x.decision===undefined):[];if(p.length)showMerge(p)}},30000)}
}
function renderRefs(){
  $('#refList').innerHTML=S.refs.map((r,i)=>`<div class="refitem" draggable="true" data-r="${r.id}"><span class="rgrip" title="Drag to reorder">⠇</span><span class="rrank">${i+1}</span><div class="rt"><b>${esc(r.name)}</b><span class="note">${fmt(r.names.length)} company names · ${esc(r.how)}</span></div>
    <button class="btn sm rup" type="button" title="Move up" ${i?'':'disabled'}>▲</button><button class="btn sm rdn" type="button" title="Move down" ${i<S.refs.length-1?'':'disabled'}>▼</button><button class="btn sm rdel" type="button">Remove</button></div>`).join('');
  const m=S.master,pend=m?m.proposals.filter(p=>p.decision===undefined).length:0;
  $('#refMaster').hidden=!m;
  if(m){
    $('#refMasterTxt').innerHTML=`<b>Master reference dataset:</b> ${fmt(m.master.length)} companies from ${fmt(m.total)} names. List 1 ranks highest, so its spelling wins.`+(pend?` <b class="amb">${pend} possible match${pend===1?'':'es'} waiting for your approval.</b>`:'');
    $('#refReview').hidden=!pend;
    const th=$('#refThr');if(th.value!==String(S.refThr))th.value=String(S.refThr);$('#refColName').textContent=S.cols[S.nameIdx]||'the name column';
  }
  const move=(r,d)=>{const i=S.refs.indexOf(r),j=i+d;if(j<0||j>=S.refs.length)return;S.refs.splice(i,1);S.refs.splice(j,0,r);logEv('reference_reordered',{order:S.refs.map(x=>x.name)});rebuildMaster()};
  $$('#refList .refitem').forEach(d=>{const r=S.refs.find(x=>x.id===d.dataset.r);
    d.querySelector('.rdel').onclick=()=>{S.refs=S.refs.filter(x=>x!==r);logEv('reference_removed',{name:r.name});rebuildMaster()};
    d.querySelector('.rup').onclick=()=>move(r,-1);d.querySelector('.rdn').onclick=()=>move(r,1);
    d.ondragstart=e=>{e.dataTransfer.setData('text/x-ref',r.id);e.dataTransfer.effectAllowed='move';d.classList.add('dragging')};
    d.ondragend=()=>d.classList.remove('dragging');
    d.ondragover=e=>{if([...e.dataTransfer.types].includes('text/x-ref')){e.preventDefault();e.stopPropagation();d.classList.add('over')}};
    d.ondragleave=()=>d.classList.remove('over');
    d.ondrop=e=>{const id=e.dataTransfer.getData('text/x-ref');if(!id)return;e.preventDefault();e.stopPropagation();d.classList.remove('over');
      const from=S.refs.find(x=>x.id===id);if(!from||from===r)return;S.refs.splice(S.refs.indexOf(from),1);S.refs.splice(S.refs.indexOf(r),0,from);
      logEv('reference_reordered',{order:S.refs.map(x=>x.name)});rebuildMaster()}});
  window.updCardSums&&window.updCardSums();
}
/* approval popup for master-list merges (same look as the rule popup) */
let MP=[];
function showMerge(pend){
  MP=pend;
  $('#mrgCount').textContent=`${pend.length} possible match${pend.length===1?'':'es'} between your lists. Merge them under the higher-ranked spelling?`;
  $('#mrgList').innerHTML=pend.map((p,k)=>`<label><input type="checkbox" data-k="${k}" checked><span>“${esc(p.leader)}” | “${esc(p.member)}” → <b>“${esc(p.leader)}”</b> <span class="muted">${p.reason==='suffix'?'same name apart from company suffix':'fuzzy match '+p.score.toFixed(2)} · ${esc(p.memberList)} into ${esc(p.leaderList)}</span></span></label>`).join('');
  $('#mrgModal').hidden=false;syncMerge();
}
function syncMerge(){const n=$$('#mrgList input:checked').length;$('#mrgApply').textContent=n?`Merge ${n} selected`:'Keep all separate';}
$('#mrgList').onchange=syncMerge;
$('#mrgBig').onclick=()=>{const b=$('#mrgModal').classList.toggle('big');$('#mrgBig').textContent=b?'Make smaller':'Make bigger'};
$('#mrgLater').onclick=()=>{$('#mrgModal').hidden=true};
$('#mrgApply').onclick=()=>{
  const on=new Set($$('#mrgList input:checked').map(i=>+i.dataset.k));
  MP.forEach((p,k)=>{S.refDec[p.id]=on.has(k)});
  logEv('master_merge_decisions',{approved:MP.filter((p,k)=>on.has(k)).map(p=>[p.leader,p.member,p.reason,p.score]),kept_separate:MP.filter((p,k)=>!on.has(k)).map(p=>[p.leader,p.member])});
  $('#mrgModal').hidden=true;rebuildMaster(false);
};
$('#refReview').onclick=()=>{clearTimeout(MT);if(S.master)showMerge(S.master.proposals.filter(p=>p.decision===undefined))};
$('#refThr').onchange=e=>{S.refThr=+e.target.value;logEv('row_to_master_threshold',{thr:S.refThr});window.updCardSums&&window.updCardSums()};
$('#refDl').onclick=()=>window.dlMaster&&window.dlMaster();
$('#refPick').onclick=()=>$('#refFile').click();
(function(){const card=$('#refPick').closest('.hcard');
 ['dragenter','dragover'].forEach(t=>card.addEventListener(t,e=>{e.preventDefault();card.classList.add('drop')}));
 ['dragleave','drop'].forEach(t=>card.addEventListener(t,e=>{e.preventDefault();card.classList.remove('drop')}));
 card.addEventListener('drop',async e=>{$('#refMsg').textContent='';for(const f of e.dataTransfer.files){try{addRef(f.name,await parseAny(f),'uploaded file')}catch(x){$('#refMsg').textContent='Could not read '+f.name+': '+(x.message||x)}}})})();
$('#refFile').onchange=async e=>{
  $('#refMsg').textContent='';
  for(const f of e.target.files){try{addRef(f.name,await parseAny(f),'uploaded file')}catch(x){$('#refMsg').textContent='Could not read '+f.name+': '+(x.message||x)}}
  e.target.value='';
};
function fixLink(u){
  let m=u.match(/docs\.google\.com\/spreadsheets\/d\/([^/]+)/);if(m)return 'https://docs.google.com/spreadsheets/d/'+m[1]+'/export?format=csv';
  m=u.match(/github\.com\/([^/]+)\/([^/]+)\/blob\/(.+)/);if(m)return `https://raw.githubusercontent.com/${m[1]}/${m[2]}/${m[3]}`;
  return u;
}
$('#refLink').onclick=async()=>{
  const u=$('#refUrl').value.trim();if(!u)return;
  const btn=$('#refLink');btn.disabled=true;$('#refMsg').textContent='Reading the link…';
  try{
    const res=await fetch(fixLink(u));if(!res.ok)throw new Error('The site answered '+res.status);
    if(/\.pdf(\?|$)/i.test(u)||/pdf/i.test(res.headers.get('content-type')||'')){addRef(u.replace(/^https?:\/\//,'').slice(0,60),await pdfToTable(await res.arrayBuffer()),'PDF link');$('#refUrl').value='';$('#refMsg').textContent='';btn.disabled=false;return}
    const text=await res.text();if(/^\s*<(!doctype|html)/i.test(text))throw new Error('That link is a web page, not a data file');
    addRef(u.replace(/^https?:\/\//,'').slice(0,60),parseText(text),'link');$('#refUrl').value='';$('#refMsg').textContent='';
  }catch(x){$('#refMsg').textContent='Could not read that link ('+(x.message||'blocked by the site')+'). Many sites block this. Download the data as a CSV or Excel file and upload it instead.'}
  btn.disabled=false;
};
let REFX=null;
function buildRefIndex(){
  const ex=new Map(),ch=new Map();
  if(!S.master)rebuildMaster(true);
  for(const m of S.master.master)for(const n of [m.master_name].concat(m.variants)){
    const nn=Core.normName(n),c=Core.coreName(nn);if(!c)continue;
    if(!ex.has(c)){ex.set(c,m.master_name);const k=c[0];if(!ch.has(k))ch.set(k,[]);ch.get(k).push([c,nn,m.master_name])}
  }
  REFX={ex,ch};
}
/* exact (ignoring case, punctuation, LLC/Ltd...) or close (>= S.refThr, on the name with or without its ending) */
function refLookup(core,nn){
  if(!REFX)return null;
  const e=REFX.ex.get(core);if(e)return {name:e,exact:true,score:1};
  const th=S.refThr||0.9,c=REFX.ch.get(core[0]);if(!c)return null;
  let best=null,bs=th;
  for(const [k,kn,n] of c){
    if(Math.abs(k.length-core.length)>Math.ceil((1-th)*Math.max(k.length,core.length))+1&&Math.abs(kn.length-nn.length)>Math.ceil((1-th)*Math.max(kn.length,nn.length)))continue;
    const s=Math.max(Core.simOf(core,k,th),Core.simOf(nn,kn,th));if(s>=bs){bs=s;best=n}
  }
  return best?{name:best,exact:false,score:Math.round(bs*100)/100}:null;
}
function augmentRefs(model){
  model.nodes.forEach(n=>{n.ref=null;n.refX=false;n.refS=0});
  if(!S.refs.length){REFX=null;return 0}
  buildRefIndex();const by=new Map();let hit=0;
  model.nodes.forEach((n,i)=>{const h=refLookup(n.core,n.key);if(h){const r=h.name;n.ref=r;n.refX=h.exact;n.refS=h.score;hit++;if(!by.has(r))by.set(r,[]);by.get(r).push(i)}});
  for(const l of by.values())for(let k=1;k<l.length;k++)model.forced.push({a:l[0],b:l[k],c:null,s:Core.simOf(model.nodes[l[0]].core,model.nodes[l[k]].core,0),v:4});
  return hit;
}

/* collapsible step-2 cards */
(function(){
  const cards=$$('#p2 .hcard');cards.forEach(c=>c.dataset.shut='1');
  const sum=[()=>S.cols[S.nameIdx]||'',()=>$('#helpCount').textContent,()=>(METHODS.find(m=>m.id===S.method)||{}).label||'',()=>S.refs.length?S.refs.length+' list'+(S.refs.length===1?'':'s'):'None added'];
  cards.forEach((c,i)=>{
    const h=c.querySelector('.hhead');if(!h)return;
    const body=document.createElement('div');body.className='hbody';
    while(h.nextSibling)body.appendChild(h.nextSibling);
    c.appendChild(body);
    h.setAttribute('role','button');h.tabIndex=0;h.classList.add('htog');
    h.insertAdjacentHTML('beforeend','<span class="hsum"></span><span class="hchev">▾</span>');
    const upd=()=>{c.classList.toggle('shut',c.dataset.shut==='1');h.setAttribute('aria-expanded',c.dataset.shut!=='1');h.querySelector('.hsum').textContent=c.dataset.shut==='1'?sum[i]():''};
    const tog=()=>{c.dataset.shut=c.dataset.shut==='1'?'0':'1';upd()};
    h.addEventListener('click',e=>{if(e.target.closest('select,input,button'))return;tog()});
    h.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();tog()}});
    c._upd=upd;
  });
  window.updCardSums=()=>cards.forEach(c=>c._upd&&c._upd());
  window.updCardSums();
})();

