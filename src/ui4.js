/* ---------- results page ---------- */
const COL={a:'var(--accent)',b:'#e07a1f',c:'#8a94a6',good:'var(--good)',warn:'var(--warn)',bad:'var(--bad)'};
const pct=(a,b)=>b?Math.round(100*a/b):0;
function flatOps(){const o=[];const w=x=>{if(x.type==='batch')x.ops.forEach(w);else if(x.type!=='colmove')o.push(x)};S.ops.slice(0,S.ptr).forEach(w);return o}
function sweep(){
  if(S.sweepKey===S.sig+'|'+S.model.nodes.length&&S.sweep)return S.sweep;
  const o=[];for(let t=70;t<=95;t++){const b=Core.groupBase(S.model,S.pairs,t/100);let c=0;for(let i=0;i<b.root.length;i++)if(b.root[i]===i)c++;o.push({x:t,y:c})}
  S.sweep=o;S.sweepKey=S.sig+'|'+S.model.nodes.length;return o;
}
function uncOf(g){
  let u=Math.min(1,(1-g.minSim)/0.3);const r=[];
  if(g.minSim<0.85)r.push(g.via&1?'same ID but the names differ ('+g.minSim.toFixed(2)+' alike)':'weak spelling match ('+g.minSim.toFixed(2)+' alike)');
  if(g.via&1)u*=0.5;
  if(g.ref){u*=0.4;r.push('matches your reference list')}
  if(g.fam!=null){u=Math.max(u,0.4);r.push('split from a similar company')}
  if(g.status==='unsure'){u=Math.max(u,0.85);r.push('marked unsure by you')}
  if(g.status==='confirmed'){u=0;r.length=0;r.push('confirmed by you')}
  return {u,r:r.join('; ')};
}
const uLvl=u=>u<0.25?'low':u<0.6?'med':'high';
function computeStats(){
  const nodes=S.model.nodes,gs=[...S.groups.values()],m=gs.filter(g=>g.variants>1);
  const rawU=nodes.length,normU=new Set(nodes.map(n=>n.key)).size;
  let named=0,chg=0;const chgBy=[0,0,0,0];
  for(let i=0;i<S.rows.length;i++){const g=S.rowG[i];if(g>=0){named++;if(S.vChg[i]==='Y'){chg++;const v=S.groups.get(g).variants;chgBy[Math.min(v,5)-2<0?0:Math.min(v,5)-2]++}}}
  const merged=m.reduce((a,g)=>a+g.variants-1,0),es=editStats();
  const conf=m.filter(g=>g.status==='confirmed').length,uns=m.filter(g=>g.status==='unsure').length;
  const sizes=[2,3,4,5].map(k=>({label:k===5?'5+':String(k),value:m.filter(g=>k===5?g.variants>=5:g.variants===k).length,f:'size:'+k}));
  const top=[...m].sort((a,b)=>b.rows-a.rows);
  const byVar=[...m].sort((a,b)=>b.variants-a.variants).slice(0,8).map(g=>({label:g.canonical,value:g.variants-1,color:COL.a}));
  const byRows=top.slice(0,8).map(g=>({label:g.canonical,value:g.rows,color:COL.a}));
  const via=[0,0,0,0];m.forEach(g=>{via[g.via&4?3:g.via&1?1:g.via&2?2:0]++});
  const sim=[['Under 0.80',0,.8],['0.80 to 0.85',.8,.85],['0.85 to 0.90',.85,.9],['0.90 to 0.95',.9,.95],['0.95 and up',.95,2]].map(([l,a,b])=>({label:l,value:m.filter(g=>g.minSim>=a&&g.minSim<b).length}));
  const ft=flatOps(),ty={};ft.forEach(o=>{if(o.type!=='comment')ty[o.type]=(ty[o.type]||0)+1});
  const tl={merge:'Merged',split:'Split apart',move:'Moved out',rename:'Renamed',status:'Confirmed or unsure',color:'Recolored'};
  const sc={confirmed:0,unsure:0};ft.forEach(o=>{if(o.type==='status'&&sc[o.status]!==undefined)sc[o.status]++});
  const types=[{label:'Merged',value:ty.merge||0},{label:'Split apart',value:ty.split||0},{label:'Confirmed',value:sc.confirmed},{label:'Unsure',value:sc.unsure}];
  Object.keys(ty).forEach(k=>{if(!['merge','split','status'].includes(k))types.push({label:tl[k]||k,value:ty[k]})});
  const stat=[{label:'Confirmed',value:conf,color:COL.good,f:'status:confirmed'},{label:'Marked unsure',value:uns,color:COL.warn,f:'status:unsure'},{label:'Not reviewed',value:m.length-conf-uns,color:COL.c,f:'status:none'}];
  m.forEach(g=>{const x=uncOf(g);g.unc=x.u;g.uncWhy=x.r});
  const ul={low:0,med:0,high:0};m.forEach(g=>ul[uLvl(g.unc)]++);
  const ubins=[0,0.2,0.4,0.6,0.8].map(a=>({label:Math.round(a*100)+'\u2013'+Math.round(a*100+20)+'%',value:m.filter(g=>g.unc>=a&&(a===0.8?g.unc<=1:g.unc<a+0.2)).length}));
  const utop=[...m].sort((a,b)=>b.unc-a.unc).slice(0,8).map(g=>({label:g.canonical,value:Math.round(g.unc*100),color:uLvl(g.unc)==='high'?COL.bad:uLvl(g.unc)==='med'?COL.warn:COL.good}));
  const T=[
   {n:fmt(chg),l:'Rows changed',s:`of ${fmt(named)} rows with a name (${pct(chg,named)}%)`,src:'Rows whose name now differs from the file you uploaded',
    title:'How many rows got a new name',note:'Rows that kept their original name versus rows that were renamed.',kind:'seg',items:[{label:'Changed',value:chg,color:COL.a},{label:'Unchanged',value:named-chg,color:COL.c}],
    behind:[{title:'Changed rows by group size',note:'How many spellings the company had.',kind:'cols',items:chgBy.map((v,i)=>({label:i===3?'5+':String(i+2),value:v}))},
            {title:'Companies with the most rows',note:'Largest merged companies by rows.',kind:'hbars',items:byRows}]},
   {n:fmt(rawU)+' \u2192 '+fmt(gs.length),l:'Distinct names',s:'before and after matching',src:'Counted from the name column',
    title:'Distinct names at each stage',note:'Fewer distinct names means more records point to the same company.',kind:'hbars',items:[{label:'As uploaded',value:rawU,color:COL.c},{label:'After cleaning text',value:normU,color:COL.b},{label:'After matching',value:gs.length,color:COL.a}],
    behind:[{title:'Names left at each cutoff',note:'Automatic matching only. The ring marks the cutoff you used.',kind:'line',items:sweep()},
            {title:'Companies by spelling count',note:`${gs.length-m.length} have one spelling, ${m.length} have more.`,kind:'donut',mid:String(gs.length),items:[{label:'One spelling',value:gs.length-m.length,color:COL.c},{label:'Merged',value:m.length,color:COL.a}]}]},
   {n:fmt(m.length),l:'Merged companies',s:'with more than one spelling',src:'Groups after your edits',
    title:'Merged companies by number of spellings',note:'Click a segment to list those companies below.',kind:'seg',items:sizes,
    behind:[{title:'Spellings per company',note:'Click a column to list those companies below.',kind:'cols',items:sizes},{title:'Most spellings in one company',note:'Spellings merged away, per company.',kind:'hbars',items:byVar}]},
   {n:fmt(merged),l:'Variants merged away',s:'spellings folded into another',src:'Spellings beyond the first in each company',
    title:'Where the biggest merges are',note:'Spellings merged into each of the largest companies.',kind:'hbars',items:byVar,
    behind:[{title:'What linked the names',note:'The evidence behind each merged company.',kind:'donut',mid:String(m.length),items:[{label:'Similar spelling',value:via[0],color:COL.a},{label:'Shared ID',value:via[1],color:COL.b},{label:'Shared address text',value:via[2],color:COL.good},{label:'Reference list',value:via[3],color:'#8a5cc2'}]},
            {title:'How close the spellings are',note:'Weakest match inside each merged company.',kind:'cols',items:sim}]},
   {n:fmt(es.total),l:'Edits',s:es.total?`${es.manual} by you${es.rules?`, ${es.rules} by learned rules`:''}${es.comments?`, ${es.comments} comment${es.comments>1?'s':''}`:''}`:'none yet',src:'Undone edits are not counted',
    title:'Who made the edits',note:'Edits you made by hand versus those applied by a learned rule.',kind:'seg',items:[{label:'By you',value:es.manual,color:COL.a},{label:'By learned rules',value:es.rules,color:COL.b}],
    behind:[{title:'Edits by type',note:'Every merge, split, rename and so on, including rule-applied ones.',kind:'cols',items:types},
            {title:'Review status',note:'Click a part to list those companies below.',kind:'donut',mid:conf+' of '+m.length,items:stat}]},
   {n:fmt(ul.high),l:'Uncertain companies',s:`high uncertainty, out of ${fmt(m.length)} merged`,src:'Score from how alike the spellings are, what linked them, and your reviews. Confirming lowers it, marking unsure raises it.',
    title:'How sure we are about each merged company',note:'Click a part to list those companies below, most uncertain first.',kind:'seg',items:[{label:'Low (under 25%)',value:ul.low,color:COL.good,f:'unc:low'},{label:'Medium',value:ul.med,color:COL.warn,f:'unc:med'},{label:'High (60% and up)',value:ul.high,color:COL.bad,f:'unc:high'}],
    behind:[{title:'Uncertainty scores',note:'How many merged companies fall in each score band.',kind:'cols',items:ubins},{title:'Most uncertain companies',note:'Uncertainty score, highest first.',kind:'hbars',items:utop}]}
  ];
  return {tabs:T,m,top,charts:T.flatMap(t=>[{title:t.title,items:t.items},...t.behind.filter(b=>b.kind!=='line').map(b=>({title:b.title,items:b.items}))]),kpis:T.map(t=>[t.n,t.l+' ('+t.s+')'])};
}
const fOk=(g,f)=>{if(!f)return true;const[k,v]=f.split(':');if(v==='other-c')return g.status!=='confirmed';if(v==='other-u')return g.status!=='unsure';if(k==='unc')return uLvl(g.unc)===v;if(k==='size')return v==='5'?g.variants>=5:g.variants===+v;return v==='none'?!g.status:g.status===v};
const fa=i=>i.f?` data-f="${i.f}"`:'';
function seg(items){
  const it=items.filter(i=>i.value>0);if(!it.length)return '<div class="empty">Nothing here yet.</div>';
  return `<div class="sbar" role="img">${it.map(i=>`<span class="sg${i.f?' clk':''}${i.f===S.rf?' on':''}" style="flex:${i.value};--c:${i.color||COL.a}" data-tip="${esc(i.label)}: ${fmt(i.value)}"${fa(i)}><b>${fmt(i.value)}</b></span>`).join('')}</div><ul class="slg">${items.map(i=>`<li><i style="--c:${i.color||COL.a}"></i>${esc(i.label)} <b>${fmt(i.value)}</b></li>`).join('')}</ul>`;
}
function hb(items){
  const mx=Math.max(1,...items.map(i=>i.value));
  return `<ul class="hb">${items.map((i,k)=>`<li><span class="hl" title="${esc(i.label)}">${esc(i.label)}</span><span class="ht"><i style="width:${Math.max(i.value?3:0,Math.round(100*i.value/mx))}%;--c:${i.color||COL.a};animation-delay:${k*60}ms" data-tip="${esc(i.label)}: ${fmt(i.value)}"></i></span><b>${fmt(i.value)}</b></li>`).join('')}</ul>`;
}
function cols(items){
  const mx=Math.max(1,...items.map(i=>i.value));
  return `<div class="cols2" role="img">${items.map((i,k)=>`<div class="col${i.f?' clk':''}${i.f===S.rf?' on':''}"${fa(i)} data-tip="${esc(i.label)}: ${fmt(i.value)}"><b>${fmt(i.value)}</b><span class="cb" style="height:${Math.max(3,Math.round(100*i.value/mx))}px;--c:${i.color||COL.a};animation-delay:${k*60}ms"></span><em>${esc(i.label)}</em></div>`).join('')}</div>`;
}
function donut(items,mid){
  const tot=items.reduce((a,i)=>a+i.value,0)||1;let at=0;
  const st=items.filter(i=>i.value>0).map(i=>{const f=at;at+=i.value/tot*100;return `${i.color} ${f}% ${at}%`}).join(',');
  return `<div class="donutw"><div class="donut" role="img" style="background:conic-gradient(${st||'var(--line) 0 100%'})"><span>${esc(mid)}</span></div><ul class="slg col1">${items.map(i=>`<li class="${i.f?'clk':''}${i.f===S.rf?' on':''}"${fa(i)}><i style="--c:${i.color}"></i>${esc(i.label)} <b>${fmt(i.value)}</b></li>`).join('')}</ul></div>`;
}
function line(pts){
  const W=520,H=190,L=44,R=14,T=16,B=34,mn=Math.min(...pts.map(p=>p.y)),mx=Math.max(...pts.map(p=>p.y)),lo=Math.floor(mn*.98),hi=Math.ceil(mx*1.01);
  const X=x=>L+(W-L-R)*(x-pts[0].x)/(pts[pts.length-1].x-pts[0].x),Y=y=>T+(H-T-B)*(1-(y-lo)/(hi-lo||1));
  const cur=pts.reduce((a,p)=>Math.abs(p.x-S.thr*100)<Math.abs(a.x-S.thr*100)?p:a);
  let s=`<svg class="lc" viewBox="0 0 ${W} ${H}" role="img"><line x1="${L}" y1="${H-B}" x2="${W-R}" y2="${H-B}" class="ax"/>`;
  [lo,Math.round((lo+hi)/2),hi].forEach(v=>s+=`<text x="${L-6}" y="${Y(v)+4}" text-anchor="end" class="xl">${fmt(v)}</text>`);
  s+=`<polyline points="${pts.map(p=>X(p.x).toFixed(1)+','+Y(p.y).toFixed(1)).join(' ')}" class="ln"/>`;
  pts.forEach(p=>{const on=p===cur;s+=`<g class="pt"><circle cx="${X(p.x).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="${on?6:3.5}" style="${on?'fill:var(--accent)':''}" data-tip="Name edit distance match ${p.x}%: ${fmt(p.y)} distinct names"/></g>`;if(p.x%5===0)s+=`<text x="${X(p.x)}" y="${H-14}" text-anchor="middle" class="xl">${(p.x/100).toFixed(2)}</text>`});
  return s+`<text x="${(L+W-R)/2}" y="${H-1}" text-anchor="middle" class="xl">Similarity cutoff</text></svg>`;
}
const draw=c=>c.kind==='seg'?seg(c.items):c.kind==='hbars'?hb(c.items):c.kind==='cols'?cols(c.items):c.kind==='donut'?donut(c.items,c.mid):line(c.items);
function renderResults(){
  if(!S.model)return;
  const st=computeStats();S.st=st;const sel=Math.min(S.rtab||0,st.tabs.length-1),t=st.tabs[sel];
  $('#kpis').innerHTML=`<section class="panel actv"><div class="actabs" role="tablist">${st.tabs.map((x,i)=>`<button class="actab${i===sel?' on':''}" type="button" role="tab" aria-selected="${i===sel}" data-tab="${i}"><b>${x.n}</b><span>${x.l}</span></button>`).join('')}</div>
    <div class="actbody"><div class="actbig"><span class="n"${t.n.length>6?' style="font-size:30px"':''}>${t.n}</span><span class="l">${t.l}</span><span class="s">${t.s}</span><span class="s" style="margin-top:6px">${t.src}</span></div>
    <div class="actchart"><h3>${t.title}</h3><p class="vis">${t.note}</p>${draw(t)}</div></div></section>`;
  $('#charts').innerHTML=`<h2 style="margin:6px 0 10px">The numbers behind it</h2><div class="mgrid">${t.behind.map(b=>`<div class="panel behind"><h3>${b.title}</h3><p class="vis">${b.note}</p>${draw(b)}</div>`).join('')}</div>`;
  drawTop();
  $('#topWrap').hidden=!(sel===0||S.rf||sel===5);
}
function drawTop(){
  const uTab=(S.rtab||0)===5,st=S.st,rows=(uTab?[...st.top].sort((a,b)=>b.unc-a.unc):st.top).filter(g=>fOk(g,S.rf)),lim=S.rlim||10,show=rows.slice(0,lim);
  $('#tblNote').textContent=S.rf?`${rows.length} companies match your pick`:'Click a row to see its spellings';
  $('#tblClear').hidden=!S.rf;$('#tblMore').hidden=rows.length<=lim;
  $('#topTbl').innerHTML='<tr><th>Company name used</th><th>Spellings merged</th><th class="n" style="text-align:right">Rows</th>'+(uTab?'<th>Uncertainty</th>':'')+(S.valIdx>=0?'<th style="text-align:right">Value</th>':'')+'</tr>'+
    show.map(g=>{const open=S.rx===g.gid,vs=[...g.raw].sort((a,b)=>b[1]-a[1]);return `<tr class="tr" data-g="${g.gid}"><td><b>${open?'\u25be':'\u25b8'} ${esc(g.canonical)}</b></td><td style="max-width:420px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(vs.slice(0,4).map(x=>x[0]).join(' ; '))}${g.variants>4?' \u2026':''}</td><td class="n">${fmt(g.rows)}</td>${uTab?`<td style="white-space:nowrap"><b>${Math.round(g.unc*100)}%</b> <span class="muted">${esc(g.uncWhy||'')}</span></td>`:''}${S.valIdx>=0?`<td class="n">${fmt(Math.round(g.val))}</td>`:''}</tr>`+
      (open?`<tr class="ex"><td colspan="6">${vs.map(x=>`<div class="sp"><span>${esc(x[0])}</span><span>${fmt(x[1])} row${x[1]===1?'':'s'}</span></div>`).join('')}<div style="margin-top:8px"><button class="btn sm" data-open="${g.gid}">Open in review table</button></div></td></tr>`:'')}).join('')||'<tr><td colspan="4" class="note">No companies to show.</td></tr>';
}
$('#p4').addEventListener('click',e=>{
  const tb=e.target.closest('[data-tab]');if(tb){S.rtab=+tb.dataset.tab;logEv("results_tab",{tab:S.rtab});renderResults();return}
  const el=e.target.closest('[data-f]');if(!el)return;S.rf=S.rf===el.dataset.f?null:el.dataset.f;S.rlim=10;S.rx=null;logEv('results_filter',{filter:S.rf});renderResults();
});
$('#tblClear').onclick=()=>{S.rf=null;renderResults()};
$('#tblMore').onclick=()=>{S.rlim=(S.rlim||10)+15;drawTop()};
$('#topTbl').addEventListener('click',e=>{
  const o=e.target.closest('[data-open]');
  if(o){const g=+o.dataset.open;go(3);S.find='';$('#find').value='';S.groupFilter=g;applyView();renderGrid();updateTools();$('#scroller').scrollTop=0;return}
  const t=e.target.closest('tr.tr');if(t){const g=+t.dataset.g;S.rx=S.rx===g?null:g;drawTop()}
});
const tip=$('#tip');
document.addEventListener('mouseover',e=>{const t=e.target.closest&&e.target.closest('[data-tip]');if(t){tip.textContent=t.dataset.tip;tip.hidden=false}else tip.hidden=true});
document.addEventListener('mousemove',e=>{if(!tip.hidden){tip.style.left=Math.min(innerWidth-270,e.clientX+12)+'px';tip.style.top=(e.clientY+14)+'px'}});
go(0);

