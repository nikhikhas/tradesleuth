/* ---------- exports ---------- */
function aoa(){
  const out=[S.cols.concat(S.vnames)];
  for(let i=0;i<S.rows.length;i++)out.push(S.rows[i].concat([S.vCanon[i],S.vGrp[i],S.vChg[i],S.vNote[i]],S.method==='edit'?[S.vDist[i]]:[]));
  return out;
}
async function saveFile(name,blob){
  logEv('download',{file:name});
  try{
    const d=window.claude&&claude.use?await claude.use('downloads'):null;
    if(d){await d.save({filename:name,data:blob});toast('Saved '+name);return}
  }catch(e){if(e&&e.code==='declined')return}
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();
  setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000);toast('Downloading '+name);
}
const base=()=>S.file.replace(/\.[^.]+$/,'').replace(/\s*\(.*\)$/,'')+'_resolved';
async function dlCsv(){if(!S.model)return;toast('Preparing file…');await saveFile(base()+'.csv',new Blob([Papa.unparse(aoa())],{type:'text/csv'}))}
async function dlXlsx(){
  if(!S.model)return;toast('Preparing Excel file…');
  if(!window.XLSX)await loadScript('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js');
  const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(aoa()),'Resolved');
  await saveFile(base()+'.xlsx',new Blob([XLSX.write(wb,{type:'array',bookType:'xlsx'})],{type:'application/octet-stream'}));
}
function learned(){
  const touched=new Set(),walk=o=>{if(o.type==='batch')o.ops.forEach(walk);else['node','a','b','to'].forEach(k=>{if(o[k]!==undefined&&o[k]>=0)touched.add(o[k])})};
  S.ops.slice(0,S.ptr).forEach(walk);
  const tg=new Set([...touched].map(n=>S.state.grp[n])),out=[];
  S.model.nodes.forEach((nd,n)=>{
    const G=S.groups.get(S.state.grp[n]),raw=rawOf(n),edited=tg.has(G.gid);
    if(G.variants<2&&!edited&&G.canonical===raw)return;
    out.push({raw_name:raw,normalized:nd.key,canonical_name:G.canonical,group_size:G.variants,rows:nd.rows,weakest_match:+G.minSim.toFixed(3),status:G.status||'unreviewed',analyst_edited:edited,canonical_edited:G.canonical!==G.auto});
  });
  return out;
}
async function dlMaster(){if(!S.master){toast('Add a reference list first');return}await saveFile('master_reference_dataset.csv',new Blob([Papa.unparse(Core.masterRows(S.master))],{type:'text/csv'}))}
window.dlMaster=dlMaster;
async function dlLog(){
  if(!S.model)return;
  const ops=S.ops.slice(0,S.ptr);
  const doc={tool:'Tradesleuth',schema_version:1,session_id:S.session,analyst:S.user,exported_at:new Date().toISOString(),
    dataset:{file:S.file,rows:S.rows.length,columns:S.cols,name_column:S.cols[S.nameIdx]},
    settings:{cutoff:S.thr,id_cap:S.idCap,helper_columns:Object.keys(S.helpers).map(c=>({column:S.cols[c],kind:S.helpers[c]}))},
    summary:{distinct_names:S.model.nodes.length,groups_after:S.groups.size,merged_groups:matched().length,analyst_edits:editStats().manual,edits_applied_by_rules:editStats().rules,comments:ops.filter(o=>o.type==='comment').length,confirmed_groups:matched().filter(g=>g.status==='confirmed').length},
    rules_learned:rulesDoc(),
    learned_mappings:learned(),
    events:S.events};
  await saveFile(base()+'_activity_log.json',new Blob([JSON.stringify(doc,null,1)],{type:'application/json'}));
}
function editStats(){
  let manual=0,rules=0,cm=0;
  S.ops.slice(0,S.ptr).forEach(o=>{if(o.type==='comment')cm++;else if(o.type==='colmove');else if(o.type==='batch'){if(o.fromRule)rules+=o.ops.length;else manual+=o.ops.length}else manual++});
  return {manual,rules,total:manual+rules,comments:cm};
}
async function dlStats(){
  if(!S.model)return;const st=computeStats(),rows=[['section','label','value']];
  st.kpis.forEach(k=>rows.push(['Summary',k[1],k[0]]));
  st.charts.forEach(ch=>ch.items.forEach(i=>rows.push([ch.title,i.label,i.value])));
  rows.push([]);rows.push(['Largest merged companies','Spellings merged','Rows']);
  st.top.forEach(g=>rows.push([g.canonical,[...g.raw.keys()].join(' ; '),g.rows]));
  await saveFile(base().replace(/_resolved$/,'')+'_stats.csv',new Blob([Papa.unparse(rows)],{type:'text/csv'}));
}
const menu=$('#dlMenu');
function openMenu(btn){
  if(!S.model)return;const r=btn.getBoundingClientRect();
  menu.style.top=Math.max(8,r.top-150>0&&r.top>400?r.top-150:r.bottom+6)+'px';menu.style.left=Math.max(8,Math.min(innerWidth-310,r.right-300))+'px';menu.hidden=false;
}
document.addEventListener('click',e=>{
  const b=e.target.closest('.dlm');
  if(b){e.stopPropagation();menu.hidden?openMenu(b):menu.hidden=true;return}
  const d=e.target.closest('#dlMenu button');
  if(d){menu.hidden=true;({master:dlMaster,log:dlLog,stats:()=>{renderResults();return dlStats()},csv:dlCsv})[d.dataset.d]();return}
  menu.hidden=true;
});

