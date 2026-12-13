/* ---------- analyst chat: plain-words commands ---------- */
const HELP=`I understand plain commands like these:
- Merge all names containing sea (works for split, color, confirm too)
- Group "Aqua Star" with "Aqua Star Corp", or group the selected rows
- Split G3 apart, or take "Aqua Star" out of G3
- Rename G3 to Thai Union
- Color G3 blue (red, orange, yellow, green, teal, blue, purple, pink, brown, gray)
- Confirm G3, confirm all flagged, mark G3 unsure
- Note on G3: waiting on the supplier to confirm
- Show G3, show all, set the cutoff to 0.85, undo, redo
Refer to companies by name, group number (G3), row numbers (rows 3, 5 and 9) or "the selected rows".`;
S.chat=[{role:'bot',text:'Tell me what to change in plain words and I will do it on the sheet. Type help to see what I understand. You can also ask me questions about your data.'}];
const COLORS={red:5,orange:28,yellow:52,green:135,teal:175,blue:215,purple:268,pink:330,brown:22};
const gl=g=>'G'+(g+1);
function say(role,text){S.chat.push({role,text});renderAnalyst()}
function renderAnalyst(){
  if(!S.groups.size)return;
  const ns=selNodes();
  $('#selinfo').textContent=S.sel.size?`${fmt(S.sel.size)} rows selected (${ns.length} distinct names). Say “the selected rows” to refer to them.`:'Tick the box beside a row (or Cmd/Ctrl-click) to select it, or refer to companies by name or group number.';
  const log=$('#chatlog');
  log.innerHTML=S.chat.map(m=>`<div class="msg ${m.role}">${esc(m.text)}</div>`).join('');log.scrollTop=log.scrollHeight;
  const top=matched().sort((a,b)=>b.rows-a.rows)[0],g=top?gl(top.gid):'G1';
  const sug=[S.sel.size>1?'Group the selected rows':null,`Split ${g} apart`,`Color ${g} blue`,`Rename ${g} to …`,'Confirm all flagged','Which names have different IDs on their rows?',S.refs&&S.refs.length?'Which groups matched my reference list?':null,`Show ${g}`].filter(Boolean);
  $('#chips').innerHTML=sug.map(s=>`<button type="button" class="chip" data-s="${esc(s)}">${esc(s)}</button>`).join('');
  $('#log').innerHTML=S.ops.length?S.ops.map((o,k)=>`<div class="le ${k>=S.ptr?'off':''}">${esc(o.label)}${o.note?`<small>${esc(o.note)}</small>`:''}</div>`).join(''):'<div class="note">No decisions yet.</div>';
}
$('#chips').addEventListener('click',e=>{
  const b=e.target.closest('.chip');if(!b)return;const s=b.dataset.s,i=$('#chatin');
  if(s.endsWith('…')){i.value=s.slice(0,-1);i.focus()}else handle(s);
});
$('#chatform').onsubmit=e=>{e.preventDefault();const i=$('#chatin'),v=i.value;i.value='';handle(v)};

/* --- target resolution --- */
function keyMap(){if(S.keyMModel!==S.model){const m=new Map();S.model.nodes.forEach((n,i)=>{const p=m.get(n.key);if(p===undefined||S.model.nodes[p].rows<n.rows)m.set(n.key,i)});S.keyM=m;S.keyMModel=S.model}return S.keyM}
function findNode(str){
  const q=Core.normName(str);if(!q)return null;
  const km=keyMap();if(km.has(q))return {n:km.get(q),score:1};
  const qc=Core.coreName(q),c=[];
  S.model.nodes.forEach((nd,i)=>{
    const k=nd.key,d=Math.min(.1,Math.abs(k.length-q.length)*.002);let sc=0;
    if(k.startsWith(q)||nd.core===qc)sc=.95-d;else if(k.includes(q))sc=.85-d;
    else if(q.length>=6){const s=Core.simOf(nd.core,qc,.75);if(s>=.75)sc=s*.8}
    if(sc>0)c.push({n:i,score:sc});
  });
  if(!c.length)return null;
  c.sort((a,b)=>b.score-a.score);
  const best=c[0],g=S.state.grp[best.n],riv=c.filter(x=>S.state.grp[x.n]!==g&&x.score>=best.score-.03);
  if(riv.length&&best.score<.99){
    const names=[best,...riv].slice(0,3).map(x=>'“'+topRaw(x.n)+'”').join(', ');
    throw new Error(`“${str}” could mean ${names}. Which one? Use more of the name or a group number.`);
  }
  return best;
}
function matchNodes(str){
  const q=Core.normName(str);if(!q||q.length<2)return [];
  const km=S.model.nodes.map((nd,i)=>({i,k:' '+nd.key})).filter(x=>x.k.includes(' '+q));
  if(km.length)return km.map(x=>x.i);
  return S.model.nodes.map((nd,i)=>({i,k:nd.key})).filter(x=>x.k.includes(q)).map(x=>x.i);
}
function matchT(str,label){
  const ns=matchNodes(str);
  if(!ns.length)throw new Error(`No company names contain “${str}”. Try a shorter piece of the name.`);
  return {kind:'match',nodes:ns,label:`${ns.length} name${ns.length===1?'':'s'} containing “${str}”`};
}
function resolveT(str){
  const s0=str.trim().replace(/^["'“”‘’]+|["'“”‘’.!?]+$/g,'').replace(/^(?:the|those|these)\s+/i,'');
  const allF=/^(?:all|every|any|everything|anything)(?:\s+of)?(?:\s+the)?\s+/i.test(s0);
  const s=s0.replace(/^(?:all|every|any|everything|anything)(?:\s+of)?(?:\s+the)?\s+/i,'').replace(/\s+(?:group|company|companies|rows?)$/i,'').trim();
  let m;
  if(/^(?:selected|selection|them|this|it|those|these)(?:\s+rows?)?$/i.test(s)){
    const ns=selNodes();if(!ns.length)throw new Error('No rows are selected. Tick the box beside rows in the table first, or name the companies.');
    return {kind:'sel',nodes:ns,label:'the selected rows'};
  }
  if((m=s.match(/^(?:(?:rows?|companies|company|names?|groups?|spellings?|entries|records)\s+)?(?:(?:that|which)\s+)?(?:(?:contains?|containing|includes?|including|has|have|having|starts?\s+with|starting\s+with|begins?\s+with|beginning\s+with|ends?\s+with|matching|matches)\s+|(?:with|named|called|like)\s+)["“‘']?(.+?)["”’']?$/i))&&(/^(?:rows?|companies|company|names?|groups?|spellings?|entries|records|that|which|contain|include|has|have|start|begin|end|match)/i.test(s)))return matchT(m[1].trim());
  if(m=s.match(/(?:^|\s)g(?:roup)?\s*#?\s*(\d+)(?=\s|$)/i)){
    const gid=+m[1]-1,G=S.groups.get(gid);if(!G)throw new Error(`There is no group G${m[1]} right now. Group numbers change when groups merge or split, so check the table.`);
    return {kind:'group',nodes:G.nodes,label:G.canonical};
  }
  if(m=s.match(/^(?:rows?\s*#?\s*)?(\d[\d\s,\-and]*)$/i)){
    const nums=[];m[1].split(/,|\band\b/i).forEach(p=>{const r=p.trim().match(/^(\d+)\s*-\s*(\d+)$/);if(r){for(let k=+r[1];k<=Math.min(+r[2],+r[1]+500);k++)nums.push(k)}else if(/^\d+$/.test(p.trim()))nums.push(+p.trim())});
    const set=new Set();nums.forEach(k=>{const n=S.model.rowNode[k-1];if(n>=0)set.add(n)});
    if(!set.size)throw new Error('Those row numbers have no company name.');
    return {kind:'rows',nodes:[...set],label:'rows '+m[1].trim()};
  }
  if(allF){const w=s.replace(/\s+(?:companies|company|rows?|names?|groups?|spellings?)$/i,'').trim();if(w)return matchT(w)}
  let f=null;try{f=findNode(s)}catch(e){if(/could mean/.test(e.message)){const ns=matchNodes(s);if(ns.length>1&&allF)return matchT(s);throw e}throw e}
  if(!f){const ns=matchNodes(s);if(ns.length)return matchT(s)}
  if(!f)throw new Error(`I couldn’t find a company matching “${s}”. Try part of the name (“merge all names containing sea”), a group number like G3, or select rows.`);
  return {kind:'name',nodes:[f.n],label:topRaw(f.n)};
}
let lastErr=null;
function tryR(x){try{return resolveT(x)}catch(e){lastErr=e;return null}}
function parseTargets(rest){
  lastErr=null;rest=rest.replace(/\s+(?:together|into one(?: group| company)?|as one(?: company)?)$/i,'').trim();
  const q=[...rest.matchAll(/["“‘]([^"”’]+)["”’]/g)].map(x=>x[1]);
  if(q.length>=2){const r=q.map(tryR);if(r.every(Boolean))return r;throw lastErr}
  const one=tryR(rest);if(one&&(one.kind==='sel'||one.kind==='rows'||one.kind==='match'))return one.nodes.map(n=>({kind:'name',nodes:[n],label:topRaw(n)}));
  if(lastErr&&/could mean/.test(lastErr.message)&&!/ (?:and|with|,|&) /.test(rest))throw lastErr;
  const re=/\s*(?:,|&|\+|\bwith\b|\binto\b|\band\b|\bto\b)\s*/gi;
  const full=rest.split(re).filter(Boolean);
  if(full.length>=2){const r=full.map(tryR);if(r.every(Boolean))return r}
  const re2=new RegExp(re.source,'gi');let mm;
  while((mm=re2.exec(rest))){const a=tryR(rest.slice(0,mm.index)),b=tryR(rest.slice(mm.index+mm[0].length));if(a&&b)return [a,b]}
  throw lastErr||new Error('I couldn’t tell which companies you mean. Use their names, group numbers like G3, or select rows first.');
}
const canonNow=n=>S.groups.get(S.state.grp[n]).canonical;

/* --- actions --- */
function doMerge(ts,text){
  if(ts.length<2)return 'I found fewer than two companies to group. Name at least two, or use “all names containing …”.';
  const n0=ts[0].nodes[0],seen=new Set([S.state.grp[n0]]),ops=[],names=[canonNow(n0)];
  for(const t of ts.slice(1))for(const n of t.nodes){const g=S.state.grp[n];if(!seen.has(g)){seen.add(g);ops.push({type:'merge',a:n0,b:n});names.push(canonNow(n))}}
  if(!ops.length)return 'Those are already in the same group.';
  commit({type:'batch',ops,label:'Grouped '+names.map(x=>'“'+x+'”').join(', ')+' together'},text);
  revealGroup(S.state.grp[n0]);
  return `Grouped ${names.length} companies into ${gl(S.state.grp[n0])}, named “${canonNow(n0)}”. Say undo to reverse it.`;
}
function doSplit(t,text){
  const gs=new Map();t.nodes.forEach(n=>{const g=S.state.grp[n];if(!gs.has(g))gs.set(g,n)});
  const ops=[];let parts=0,first='';
  for(const [g,n] of gs){const G=S.groups.get(g);if(G.nodes.length>1){ops.push(splitOp(G));parts+=G.nodes.length;first=first||G.canonical}}
  if(!ops.length)return `${t.label} has only one spelling, so there is nothing to split.`;
  commit({type:'batch',ops,label:`Split apart “${first}”${ops.length>1?` and ${ops.length-1} more`:''}`},text);
  return `Split ${ops.length>1?ops.length+' groups':'“'+first+'”'} into ${parts} separate names. Say undo to reverse it.`;
}
function doMoveOut(t,text){
  const ns=t.nodes;
  const ops=[{type:'move',node:ns[0],to:-1},...ns.slice(1).map(n=>({type:'move',node:n,to:ns[0]}))];
  const nm=topRaw(ns[0]);
  commit({type:'batch',ops,label:`Moved “${nm}”${ns.length>1?` and ${ns.length-1} more`:''} into its own group`},text);
  return `Moved “${nm}”${ns.length>1?' and '+(ns.length-1)+' more':''} out into a new group (${gl(S.state.grp[ns[0]])}).`;
}
function setStatus(ts,status,text){
  const seen=new Set(),ops=[];
  ts.forEach(t=>t.nodes.forEach(n=>{const g=S.state.grp[n];if(!seen.has(g)&&S.groups.get(g).variants>1){seen.add(g);ops.push({type:'status',node:n,status})}}));
  if(!ops.length)return 'Nothing to mark: that group has only one spelling.';
  commit({type:'batch',ops,label:`${status==='confirmed'?'Confirmed':'Marked unsure'} ${ops.length} group${ops.length>1?'s':''}`},text);
  return `${status==='confirmed'?'Confirmed':'Marked unsure'}: ${ops.length} group${ops.length>1?'s':''}.`;
}
function revealGroup(g){
  if(S.groupFilter!==null&&S.groupFilter!==g)return;
  S.closed.delete(g);buildItems();
  const k=S.items.findIndex(x=>x.t==='r'&&S.rowG[x.i]===g);
  if(k>=0)$('#scroller').scrollTop=Math.max(0,k*RH-RH);
  drawRows();
}
function setView(gid){S.groupFilter=gid;applyView();renderGrid();updateTools();$('#scroller').scrollTop=0}

function interpret(text){
  const t=text.trim().replace(/[.!]+$/,'');let m;
  if(/^(?:help|\?|what can you do.*|how does this work.*)$/i.test(t))return HELP;
  if(/^undo\b/i.test(t)){if(!S.ptr)return 'Nothing to undo.';S.ptr--;recompute();return 'Undone: '+S.ops[S.ptr].label+'.'}
  if(/^redo\b/i.test(t)){if(S.ptr>=S.ops.length)return 'Nothing to redo.';S.ptr++;recompute();return 'Redone: '+S.ops[S.ptr-1].label+'.'}
  if(m=t.match(/(?:cutoff|threshold)\D{0,20}(\d*\.?\d+)/i)){
    let v=parseFloat(m[1]);if(v>1)v/=100;v=Math.round(Math.max(.7,Math.min(.95,v))*100)/100;
    $('#thr').value=Math.round(v*100);$('#thrv').textContent=Math.round(v*100)+'%';S.thr=v;recompute();
    return `Name edit distance match set to ${Math.round(v*100)}%. Your manual decisions stay in place.`;
  }
  if(/^(?:show|display)\s+(?:me\s+)?(?:all|everything|every group|all groups|all rows)$|^(?:reset|clear)(?:\s+the)?(?:\s+filters?|\s+view)?$/i.test(t)){setView(null);return 'Showing all groups again.'}
  if(m=t.match(/^(?:show|focus on|isolate|filter to|only show)\s+(?:me\s+)?(?:only\s+)?(.+)$/i)){
    const r=resolveT(m[1]);if(r.kind==='match'&&new Set(r.nodes.map(n=>S.state.grp[n])).size>1)return `${r.label} are in several groups. Use the filter box under the Name column header to see them all.`;const g=S.state.grp[r.nodes[0]];setView(g);return `Showing only ${gl(g)}. Say show all to go back.`;
  }
  if(m=t.match(/^(?:reset|remove|clear)\s+(?:the\s+)?colou?r\s+(?:of|on|for)\s+(.+)$/i)){
    const r=resolveT(m[1]);commit({type:'color',node:r.nodes[0],reset:true,label:`Reset color of “${canonNow(r.nodes[0])}”`},text);return 'Color reset.';
  }
  if(m=t.match(/^(?:colou?r|paint|make|turn|set|change)\s+(.+?)\s+(?:colou?r\s+)?(?:to\s+|as\s+|into\s+)?(red|orange|yellow|green|teal|blue|purple|pink|gray|grey|brown)$/i)){
    const r=resolveT(m[1].replace(/^(?:the\s+)?colou?r\s+(?:of|for|on)\s+/i,'')),c=m[2].toLowerCase(),gray=c==='gray'||c==='grey';
    const seen=new Set(),ops=[];r.nodes.forEach(n=>{const g=S.state.grp[n];if(!seen.has(g)){seen.add(g);ops.push({type:'color',node:n,h:COLORS[c]||0,gray})}});
    commit({type:'batch',ops,label:`Colored ${ops.length>1?ops.length+' groups':'“'+canonNow(r.nodes[0])+'”'} ${c}`},text);
    revealGroup(S.state.grp[r.nodes[0]]);
    return `Colored ${ops.length>1?ops.length+' groups':gl(S.state.grp[r.nodes[0]])} ${c}.`;
  }
  if(m=t.match(/^(?:rename|call|relabel|name)\s+(.+?)\s+(?:to|as)\s+(.+)$/i)){
    const r=resolveT(m[1]),nm=m[2].trim().replace(/^["“‘]+|["”’]+$/g,'');
    commit({type:'rename',node:r.nodes[0],name:nm,label:`Renamed “${canonNow(r.nodes[0])}” to “${nm}”`},text);
    revealGroup(S.state.grp[r.nodes[0]]);
    return `Renamed to “${nm}”. Every row in that group now shows it in the canonical column.`;
  }
  if(m=t.match(/^(?:confirm|approve|accept)\s+(?:all|every|everything)(?:\s+(flagged|remaining|groups|matches))?$/i)){
    const list=(m[1]&&/flagged|remaining/i.test(m[1])?flagged():matched()).filter(g=>g.status!=='confirmed');
    if(!list.length)return 'Nothing left to confirm.';
    return setStatus(list.map(g=>({nodes:[g.nodes[0]]})),'confirmed',text);
  }
  if(m=t.match(/^(?:confirm|approve|accept|keep)\s+(.+)$/i)||t.match(/^(.+?)\s+(?:looks?|is)\s+(?:good|fine|correct|right)$/i))return setStatus([resolveT(m[1])],'confirmed',text);
  if(m=t.match(/^(?:mark|flag)\s+(.+?)\s+(?:as\s+)?(?:unsure|uncertain|needs? review)$/i)||t.match(/^(?:unsure|not sure)\s+(?:about\s+)?(.+)$/i))return setStatus([resolveT(m[1])],'unsure',text);
  if(m=t.match(/^(?:add\s+)?(?:a\s+)?(?:comment|note)(?:\s+(?:on|to|for)\s+(.+?))?\s*[:\-–]\s*(.+)$/i)||t.match(/^(?:add\s+)?(?:a\s+)?(?:comment|note)\s+()(.+)$/i)){
    const r=resolveT(m[1]||'selected'),body=m[2].trim();
    commit({type:'comment',node:r.nodes[0],text:body,label:`Note on “${canonNow(r.nodes[0])}”`},body);
    revealGroup(S.state.grp[r.nodes[0]]);
    return `Added the note to ${gl(S.state.grp[r.nodes[0]])}. It shows in the analyst_note column for every row in the group.`;
  }
  if(m=t.match(/^(?:split|separate|take|pull|move|remove)\s+(.+?)\s+(?:out\s+)?(?:of|from)\s+(.+)$/i))return doMoveOut(resolveT(m[1]),text);
  if(m=t.match(/^(?:split|scatter|separate|break|ungroup|unmerge|unlink|disband)(?:\s+(?:up|apart))?\s+(.+?)(?:\s+(?:up|apart))?$/i))return doSplit(resolveT(m[1].replace(/\s+into\s+.*$/i,'')),text);
  if(m=t.match(/^(?:merge|group|gather|combine|join|unite|link|collect|put)\s+(.+)$/i))return doMerge(parseTargets(m[1]),text);
  return 'I didn’t understand that. Try something like “group the selected rows”, “split G3 apart” or “color G3 blue”. Type help for the full list.';
}
/* ---------- questions: answered by Claude (sample capability) with read-only tools over the sheet ---------- */
const QRE=/\?\s*$|^(?:what|which|who|why|how|where|when|are|is|do|does|did|can|could|tell me|explain|count|give me|list|any|there|summari[sz]e|compare)\b/i;
const gnum=s=>{const m=String(s).match(/(\d+)/);return m?+m[1]-1:-1};
const gRow=G=>({group:gl(G.gid),name:G.canonical,spellings:G.variants,rows:G.rows,status:G.status||'none',linked_by:G.via&4?'reference list':G.via&1?'shared ID':G.via&2?'similar address text':'name similarity only',matches_reference_list:G.ref||null,weakest_name_match:+(+G.minSim).toFixed(2),edited_by_user:S.edited.has(G.gid)});
function helperCols(){return Object.keys(S.helpers).filter(c=>S.helpers[c]).map(c=>({i:+c,name:S.cols[+c],kind:S.helpers[c]}))}
function aiTools(){
  const lim=n=>Math.max(1,Math.min(30,+n||15));
  return [
   {name:'search_groups',description:'List company groups, filtered. All filters optional. Returns compact rows.',
    inputSchema:{type:'object',properties:{name_contains:{type:'string'},min_spellings:{type:'number'},status:{type:'string',enum:['confirmed','unsure','none']},linked_by:{type:'string',enum:['id','text','name','reference']},verified_only:{type:'boolean',description:'only groups matching a reference list'},max_name_similarity:{type:'number',description:'only groups whose weakest name match is at or below this (0-1)'},edited_only:{type:'boolean'},sort:{type:'string',enum:['rows','spellings','similarity']},limit:{type:'number'}}},
    execute(q){let gs=[...S.groups.values()].filter(G=>G.variants>1||q.name_contains||q.status);
      if(q.name_contains){const w=String(q.name_contains).toLowerCase();gs=gs.filter(G=>[...G.raw.keys()].some(n=>n.toLowerCase().includes(w)))}
      if(q.min_spellings)gs=gs.filter(G=>G.variants>=q.min_spellings);
      if(q.status)gs=gs.filter(G=>(G.status||'none')===q.status);
      if(q.verified_only||q.linked_by==='reference')gs=gs.filter(G=>G.ref);
      else if(q.linked_by)gs=gs.filter(G=>(q.linked_by==='id'?G.via&1:q.linked_by==='text'?G.via&2&&!(G.via&1):!(G.via&3)));
      if(q.max_name_similarity!==undefined)gs=gs.filter(G=>G.variants>1&&G.minSim<=q.max_name_similarity);
      if(q.edited_only)gs=gs.filter(G=>S.edited.has(G.gid));
      gs.sort(q.sort==='spellings'?(a,b)=>b.variants-a.variants:q.sort==='similarity'?(a,b)=>a.minSim-b.minSim:(a,b)=>b.rows-a.rows);
      return {total_matches:gs.length,groups:gs.slice(0,lim(q.limit)).map(gRow)}}},
   {name:'reference_matches',description:'Which groups were verified against the uploaded reference datasets (ground-truth company lists). Returns the lists, how many names each has, the matched groups with the reference spelling, and how many merged groups did NOT match any list.',
    inputSchema:{type:'object',properties:{name_contains:{type:'string'},limit:{type:'number'}}},
    execute(q){if(!S.refs||!S.refs.length)return {reference_lists:0,note:'No reference dataset was added in step 2.'};
      let gs=[...S.groups.values()].filter(G=>G.ref);if(q.name_contains){const w=String(q.name_contains).toLowerCase();gs=gs.filter(G=>G.ref.toLowerCase().includes(w)||[...G.raw.keys()].some(n=>n.toLowerCase().includes(w)))}
      gs.sort((a,b)=>b.rows-a.rows);const un=[...S.groups.values()].filter(G=>G.variants>1&&!G.ref).length;
      return {reference_lists:S.refs.map(r=>({name:r.name,company_names:r.names.length})),groups_verified:[...S.groups.values()].filter(G=>G.ref).length,merged_groups_not_in_any_list:un,matches:gs.slice(0,lim(q.limit)).map(G=>({group:gl(G.gid),reference_name:G.ref,spellings_in_sheet:[...G.raw.keys()].slice(0,6),rows:G.rows}))}}},
   {name:'get_group',description:'Full detail of one group: each spelling with its row count and the helper-column values seen on its rows (up to 4 per column).',
    inputSchema:{type:'object',properties:{group:{type:'string',description:'like G7'}},required:['group']},
    execute(q){const G=S.groups.get(gnum(q.group));if(!G)return {error:'no such group'};const hc=helperCols();
      return {...gRow(G),spellings_detail:G.nodes.map(n=>{const nd=S.model.nodes[n];return {name:[...nd.raw.keys()][0],other_forms:[...nd.raw.keys()].slice(1,4),rows:nd.rows,helpers:Object.fromEntries(hc.map(h=>[h.name,[...(nd.hv[h.i]||[])]]))}})}}},
   {name:'find_name_helper_conflicts',description:'Find company names (spellings) that appear on rows with DIFFERENT values in a helper column, e.g. the same name with two different ID numbers or addresses.',
    inputSchema:{type:'object',properties:{column:{type:'string',description:'helper column name; omit for all helper columns'},limit:{type:'number'}}},
    execute(q){const hc=helperCols().filter(h=>!q.column||h.name.toLowerCase()===String(q.column).toLowerCase());const out=[];
      S.model.nodes.forEach((nd,i)=>{for(const h of hc){const s=nd.hv[h.i];if(s&&s.size>1)out.push({name:[...nd.raw.keys()][0],group:gl(S.state.grp[i]),column:h.name,different_values:[...s],rows:nd.rows})}});
      out.sort((a,b)=>b.rows-a.rows);return {total_matches:out.length,examples:out.slice(0,lim(q.limit)),helper_columns:hc.map(h=>h.name)}}},
   {name:'find_groups_sharing_helper_with_different_names',description:'Groups whose spellings share a helper value (ID or address) but whose names look quite different.',
    inputSchema:{type:'object',properties:{max_name_similarity:{type:'number'},limit:{type:'number'}}},
    execute(q){const t=q.max_name_similarity===undefined?0.5:q.max_name_similarity;const gs=[...S.groups.values()].filter(G=>G.variants>1&&G.via&3&&G.minSim<=t).sort((a,b)=>a.minSim-b.minSim);
      return {total_matches:gs.length,groups:gs.slice(0,lim(q.limit)).map(gRow)}}}
  ];
}
function aiContext(){
  const hc=helperCols(),gs=[...S.groups.values()],merged=gs.filter(G=>G.variants>1),es=typeof editStats==='function'?editStats():{};
  return `You are the analyst assistant inside Tradesleuth, a human-in-the-loop tool that groups company-name spellings in trade data into one company.
Sheet: ${S.rows.length} rows, ${S.model.nodes.length} distinct names, ${merged.length} merged groups. Name column: ${S.cols[S.nameIdx]}. Helper columns used as evidence: ${hc.map(h=>h.name+' ('+(h.kind==='id'?'ID, exact match':'text, shared words')+')').join(', ')||'none'}.
Name-similarity cutoff: ${(+S.thr).toFixed(2)}. Review status counts: ${merged.filter(G=>G.status==='confirmed').length} confirmed, ${merged.filter(G=>G.status==='unsure').length} unsure. User edits so far: ${es.total||0}.
Reference datasets: ${S.refs&&S.refs.length?S.refs.map(r=>r.name+' ('+r.names.length+' names)').join(', ')+'. '+[...S.groups.values()].filter(G=>G.ref).length+' groups matched a list (shown as verified, named after the list spelling).':'none added.'}
How grouping works: two names are grouped if they match the same company in a reference list, their helper values match (same ID, or similar address text) or the names themselves are similar above the cutoff. Rows in a group do not need to match on other columns.
Rules: you are read-only; you cannot change the sheet. Use the tools to look at the real data before answering questions about it, never guess. Answer in plain, short sentences, refer to groups by label like G7, name specific companies, and give counts. If the user wants a change, tell them the chat phrase that does it, like "split G7 apart", "merge G3 and G5", "confirm G7", or "color G7 blue". If a tool returns more matches than you listed, say how many there are in total.`;
}
/* Chatbot is not connected to any model or API key in this repo copy: every message gets the same reply. */
async function handle(text){
  if(!text.trim())return;
  S.chat.push({role:'me',text:text.trim()});
  const reply='not connected yet';
  logEv('chat_message',{text:text.trim(),reply,answered_by_ai:false,understood:false});
  say('bot',reply);
}

/* ---------- sign-in (front-end only) ---------- */
S.user=null;
try{const u=JSON.parse(localStorage.getItem('tradesleuth.user')||'null');if(u){$('#uName').value=u.name||'';$('#uMail').value=u.email||''}}catch(e){}
function updateUserChip(){
  $('#userChip').hidden=$('#signOut').hidden=!S.user;
  if(S.user)$('#userChip').textContent=S.user.name;
}
$('#loginForm').onsubmit=e=>{
  e.preventDefault();
  S.user={name:$('#uName').value.trim(),email:$('#uMail').value.trim()};
  try{localStorage.setItem('tradesleuth.user',JSON.stringify(S.user))}catch(x){}
  logEv('sign_in',{user:S.user});updateUserChip();
  S.prevStep=0;go(1);
};
$('#signOut').onclick=()=>{logEv('sign_out',{user:S.user});S.prevStep=S.step;S.user=null;updateUserChip();go(0)};

