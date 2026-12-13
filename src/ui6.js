/* ---------- rule learning ---------- */
const LEARN_MIN=2;
S.rules=new Map();S.inst=[];S.queue=[];
const LEGALW=new Set(['INC','LTD','LLC','CO','CORP','PVT','PLC','GMBH','SAS','SRL','LP','LLP','LC','BV','NV','AG','PTE','PTY']);
const STOPI=new Set(['THE','AND','OF','FOR','DE','DA','DO','DEL','LA','LE','EL','Y','E']);
const coreOf=nm=>Core.coreName(Core.normName(nm));
function initialsOf(key){const t=key.split(' ').filter(w=>w&&!STOPI.has(w)&&!LEGALW.has(w));return t.length>=2?t.map(w=>w[0]).join(''):''}
const hcolsOk=()=>Object.keys(S.helpers).map(Number).filter(c=>!otherSide(c));
function gvals(gid,c){const s=new Set();for(const n of S.groups.get(gid).nodes){const h=S.model.nodes[n].hv[c];if(h)h.forEach(v=>s.add(v))}return s}
const shareVal=(x,y)=>{for(const v of x)if(y.has(v))return true;return false};
const grpSnap2=g=>{const G=S.groups.get(g);return{name:G.canonical,spellings:[...G.raw.keys()].slice(0,8),rows:G.rows}};

function captureMerges(op){
  const flat=[];const walk=o=>{if(o.type==='batch')o.ops.forEach(walk);else if(o.type==='merge')flat.push(o)};walk(op);
  const res=[];
  for(const o of flat){
    const ga=S.state.grp[o.a],gb=S.state.grp[o.b];if(ga===gb)continue;
    const A=S.groups.get(ga),B=S.groups.get(gb);if(!A||!B)continue;
    const shared=hcolsOk().filter(c=>shareVal(gvals(ga,c),gvals(gb,c)));
    const ka=coreOf(A.canonical),kb=coreOf(B.canonical),ta=ka.split(' '),tb=kb.split(' ');
    const da=ta.filter(w=>!tb.includes(w)),db=tb.filter(w=>!ta.includes(w));
    let sub=null;
    if(da.length&&db.length&&da.length<=3&&db.length<=3&&(da.length===1||db.length===1)&&!(da.every(w=>LEGALW.has(w))&&db.every(w=>LEGALW.has(w)))){
      const x=da.join(' '),y=db.join(' ');sub=x.length<=y.length?[x,y]:[y,x];
    }
    const ia=initialsOf(ka),ib=initialsOf(kb);
    const abbrev=!!((ib&&!ka.includes(' ')&&ka===ib)||(ia&&!kb.includes(' ')&&kb===ia));
    res.push({a:o.a,b:o.b,start:{a:grpSnap2(ga),b:grpSnap2(gb)},shared,sub,abbrev,sim:tokSim(ka,kb)});
  }
  const oth=[];const w2=o=>{if(o.type==='batch')o.ops.forEach(w2);else oth.push(o)};w2(op);
  for(const o of oth){
    if(o.type==='split'){
      const G=S.groups.get(S.state.grp[o.node]);if(!G||G.variants<2)continue;
      const pts=o.parts||G.nodes.map(n=>[n]);res.push({kind:'split',op,feat:fwDisjoint(pts)?'fw':'',cat:catOf(G),minSim:G.minSim,start:{a:{name:G.canonical},b:{name:''}},endName:'',shared:[],exText:`split \u201c${G.canonical}\u201d apart`});
    }else if(o.type==='move'&&o.to===-1){
      const G=S.groups.get(S.state.grp[o.node]);if(!G||G.variants<2)continue;
      const nm=S.model.nodes[o.node].raw.keys().next().value,sim=tokSim(coreOf(nm),coreOf(G.canonical));
      res.push({kind:'move',op,sim,start:{a:{name:nm},b:{name:G.canonical}},endName:'',shared:[],exText:`moved \u201c${nm}\u201d out of \u201c${G.canonical}\u201d`});
    }else if(o.type==='status'&&o.status==='confirmed'){
      const G=S.groups.get(S.state.grp[o.node]);if(!G||G.variants<2||G.status==='confirmed')continue;
      res.push({kind:'confirm',op,cat:catOf(G),minSim:G.minSim,start:{a:{name:G.canonical},b:{name:''}},endName:G.canonical,shared:[],exText:`confirmed \u201c${G.canonical}\u201d (${G.variants} spellings) as one company`});
    }else if(o.type==='rename'){
      const G=S.groups.get(S.state.grp[o.node]);if(!G)continue;
      const rks=renameKinds(G,o.name);if(!rks.length)continue;
      res.push({kind:'rename',rks,op,start:{a:{name:G.canonical},b:{name:''}},endName:o.name,shared:[],exText:`renamed \u201c${G.canonical}\u201d to \u201c${o.name}\u201d`});
    }
  }
  return res;
}
const ftok=n=>{const t=(S.model.nodes[n].core||S.model.nodes[n].key||'').split(' ').filter(Boolean);while(t.length>1&&/^[0-9]+$/.test(t[0]))t.shift();return t[0]||''};
const sameTok=(a,b)=>{if(a===b)return true;const m=Math.min(a.length,b.length);if(m>=3&&(a.startsWith(b)||b.startsWith(a)))return true;return Core.simOf(a,b,0)>=0.7};
function fwParts(G){
  const cl=[];G.nodes.forEach(n=>{const t=ftok(n);const c=cl.find(x=>x.t.some(y=>sameTok(y,t)));if(c){c.t.push(t);c.n.push(n)}else cl.push({t:[t],n:[n]})});
  return cl.length>1?cl.map(c=>c.n):null;
}
function fwDisjoint(parts){for(let i=0;i<parts.length;i++)for(let j=i+1;j<parts.length;j++){if(parts[i].some(a=>parts[j].some(b=>sameTok(ftok(a),ftok(b)))))return false}return parts.length>1}
const catOf=G=>G.via&1?'id':G.via&2?'text':'name';
const trimEnd=s=>s.replace(/[\s.,;:-]+$/,'');
const stripNum=s=>trimEnd(s.replace(/(\s+[0-9][0-9\s]*)+$/,''));
const stripLegal=s=>{const t=s.trim().split(/\s+/);while(t.length>1&&LEGALW.has(t[t.length-1].replace(/[.,]/g,'').toUpperCase()))t.pop();return trimEnd(t.join(' '))};
const cap1=s=>s.toLowerCase().replace(/\b[a-z]/g,c=>c.toUpperCase());
const shortestOf=G=>[...G.raw.keys()].reduce((a,b)=>b.length<a.length?b:a);
const longestOf=G=>[...G.raw.keys()].reduce((a,b)=>b.length>a.length?b:a);
const commonOf=G=>[...G.raw].sort((a,b)=>b[1]-a[1])[0][0];
const RT={
  strip_numbers:G=>stripNum(G.canonical),
  strip_legal:G=>stripLegal(G.canonical),
  strip_both:G=>stripLegal(stripNum(G.canonical)),
  strip_punct:G=>G.canonical.replace(/[.,;:]+/g,'').replace(/\s+/g,' ').trim(),
  title_case:G=>cap1(G.canonical),
  drop_last_word:G=>{const t=G.canonical.trim().split(/\s+/);return t.length>2?t.slice(0,-1).join(' '):null},
  pick_shortest:G=>G.variants>1?shortestOf(G):null,
  pick_longest:G=>G.variants>1?longestOf(G):null,
  pick_common:G=>G.variants>1?commonOf(G):null
};
function renameKinds(G,nw){
  const n=trimEnd(nw).toLowerCase();if(!n||n===G.canonical.toLowerCase()&&nw===G.canonical)return [];
  return Object.keys(RT).filter(k=>{let r;try{r=RT[k](G)}catch(e){return false}return r&&r!==G.canonical&&trimEnd(r).toLowerCase()===n});
}
const toks=k=>k.split(' ').filter(w=>w.length>2&&!LEGALW.has(w)&&!STOPI.has(w));
function tokSim(a,b){const x=new Set(toks(a)),y=new Set(toks(b));if(!x.size||!y.size)return 0;let i=0;x.forEach(w=>{if(y.has(w))i++});return i?i/(x.size+y.size-i):0}
const SIM_MIN=0.5;
const liveInst=()=>S.inst.filter(i=>!i.kind&&S.state.grp[i.a]===S.state.grp[i.b]);
const liveOther=()=>S.inst.filter(i=>{if(!i.kind)return false;const x=S.ops.indexOf(i.op);return x>=0&&x<S.ptr});
const colName=c=>S.cols[c];
function policyOf(insts){
  let lo=0,fr=0;
  for(const i of insts){
    const G=S.groups.get(S.state.grp[i.a]);if(!G)continue;
    const names=[...G.raw.keys()],longest=names.reduce((x,y)=>y.length>x.length?y:x,'');
    let top='',tc=-1;for(const [r,c] of G.raw)if(c>tc){top=r;tc=c}
    if(G.canonical===longest)lo++;if(G.canonical===top)fr++;
  }
  return lo>=fr?'longest':'frequent';
}
const policyText=p=>p==='longest'?'longer name':'most common spelling';
function endState(i){if(i.kind)return {name:i.endName||'',spellings:[]};const G=S.groups.get(S.state.grp[i.a]);return G?{name:G.canonical,spellings:[...G.raw.keys()].slice(0,8)}:null}

function evalRules(){
  const live=liveInst(),found=[];
  const wt=a=>a.reduce((x,i)=>x+(i.hint?LEARN_MIN:1),0);
  const sh=live.filter(i=>i.shared.length);
  if(wt(sh)>=LEARN_MIN){
    let C=new Set(sh[0].shared);sh.forEach(i=>{C=new Set([...C].filter(c=>i.shared.includes(c)))});
    if(C.size)found.push({key:'shared:'+[...C].sort((a,b)=>a-b).join(','),type:'shared',cols:[...C],insts:sh});
  }
  const ab=live.filter(i=>i.abbrev);
  if(wt(ab)>=LEARN_MIN){
    let C=new Set(ab[0].shared);ab.forEach(i=>{C=new Set([...C].filter(c=>i.shared.includes(c)))});
    found.push({key:'abbrev',type:'abbrev',cols:[...C],insts:ab});
  }
  const sm=live.filter(i=>i.sim>=SIM_MIN);
  if(sm.length)found.push({key:'similar',type:'similar',thr:Math.max(SIM_MIN,Math.min(...sm.map(i=>i.sim))-0.001),insts:sm});
  const oth=liveOther(),by=(k,f)=>{const m=new Map();oth.filter(i=>i.kind===k).forEach(i=>{const x=f(i);if(!m.has(x))m.set(x,[]);m.get(x).push(i)});return m};
  {const fw=oth.filter(i=>i.kind==='split'&&i.feat==='fw');if(fw.length)found.push({key:'split:fw',type:'split',feat:'fw',cats:[...new Set(fw.map(i=>i.cat))],insts:fw})}
  const plainSplit=new Map();oth.filter(i=>i.kind==='split'&&i.feat!=='fw').forEach(i=>{if(!plainSplit.has(i.cat))plainSplit.set(i.cat,[]);plainSplit.get(i.cat).push(i)});
  plainSplit.forEach((v,cat)=>{if(v.length)found.push({key:'split:'+cat,type:'split',cat,thr:Math.max(...v.map(i=>i.minSim))+0.005,lo:Math.min(...v.map(i=>i.minSim))-0.12,insts:v})});
  {const cf=new Map();oth.filter(i=>i.kind==='confirm').forEach(i=>{if(!cf.has(i.cat))cf.set(i.cat,[]);cf.get(i.cat).push(i)});
   cf.forEach((v,cat)=>found.push({key:'confirm:'+cat,type:'confirm',cat,lo:Math.min(...v.map(i=>i.minSim))-0.005,insts:v}))}
  {const v=oth.filter(i=>i.kind==='move');if(v.length)found.push({key:'move',type:'move',thr:Math.max(...v.map(i=>i.sim))+0.01,insts:v})}
  Object.keys(RT).forEach(rk=>{const v=oth.filter(i=>i.kind==='rename'&&i.rks.includes(rk));if(v.length)found.push({key:'rename:'+rk,type:'rename',rk,insts:v})});
  const bySub=new Map();live.filter(i=>i.sub).forEach(i=>{const k=i.sub.join('|');if(!bySub.has(k))bySub.set(k,[]);bySub.get(k).push(i)});
  bySub.forEach((v,k)=>{if(wt(v)>=LEARN_MIN)found.push({key:'sub:'+k,type:'sub',pair:k.split('|'),insts:v})});
  return found;
}

function candidatesOther(f,skip){
  const out=[],push=p=>{if(!skip.has(p.key)){p.names=[S.groups.get(p.gids[0]).canonical];out.push(p)}};
  for(const G of S.groups.values()){
    if(G.fam!=null||S.edited.has(G.gid))continue;
    if(f.type==='split'&&f.feat==='fw'){
      const pts=G.variants>1&&f.cats.includes(catOf(G))?fwParts(G):null;
      if(pts){const nm=n=>S.model.nodes[n].raw.keys().next().value,ls=pts.map(pt=>nm(pt[0])),sh=ls.slice(0,3).map(x=>`\u201c${esc(x)}\u201d`).join(' | ');
        push({gids:[G.gid],key:'s'+G.gid,action:'split',parts:pts,rows:G.rows,canon:'',text:`Split <b>${sh}</b>${ls.length>3?` + ${ls.length-3} more`:''} into ${ls.length} separate names`})}
    }else if(f.type==='split'){
      if(G.variants>1&&catOf(G)===f.cat&&G.minSim<=f.thr&&G.minSim>=f.lo+0.06){const nm=n=>S.model.nodes[n].raw.keys().next().value,pts=splitParts(G),ls=(pts?pts.map(pt=>nm(pt[0])):G.nodes.map(nm)),sh=ls.slice(0,3).map(x=>`\u201c${esc(x)}\u201d`).join(' | ');
        push({gids:[G.gid],key:'s'+G.gid,action:'split',rows:G.rows,canon:'',text:`Split <b>${sh}</b>${ls.length>3?` + ${ls.length-3} more`:''} into ${ls.length} separate names`})}
    }else if(f.type==='confirm'){
      if(G.variants>1&&G.status!=='confirmed'&&G.status!=='unsure'&&!G.ref&&catOf(G)===f.cat&&G.minSim>=f.lo)push({gids:[G.gid],key:'c'+G.gid,action:'confirm',node:G.nodes[0],rows:G.rows,canon:'',text:`Confirm <b>\u201c${esc(G.canonical)}\u201d</b> (${G.variants} spellings)`});
    }else if(f.type==='move'){
      if(G.variants<3&&G.variants<2)continue;
      let best=null,bs=2;for(const n of G.nodes){const nm=S.model.nodes[n].raw.keys().next().value;if(nm===G.canonical)continue;const s=tokSim(coreOf(nm),coreOf(G.canonical));if(s<bs){bs=s;best={n,nm}}}
      if(best&&bs<=f.thr&&G.nodes.length>=2)push({gids:[G.gid],key:'m'+G.gid,action:'move',node:best.n,rows:G.rows,canon:'',text:`\u201c${esc(best.nm)}\u201d out of \u201c${esc(G.canonical)}\u201d`});
    }else if(f.type==='rename'){
      let nw=null;try{nw=RT[f.rk](G)}catch(e){}
      if(nw&&(nw===G.canonical||nw.length<3))nw=null;
      if(nw)push({gids:[G.gid],key:'r'+G.gid,action:'rename',node:G.nodes[0],newName:nw,rows:G.rows,canon:nw,text:`\u201c${esc(G.canonical)}\u201d \u2192 <b>\u201c${esc(nw)}\u201d</b>`});
    }
  }
  return out.sort((a,b)=>b.rows-a.rows).slice(0,60);
}
function candidates(f,policy,skip){
  if(['split','move','rename','confirm'].includes(f.type))return candidatesOther(f,skip);
  const nodes=S.model.nodes,grp=S.state.grp,pairs=[],cap=Math.max(5,S.idCap||5);
  const has=(n,m,c)=>{const x=nodes[n].hv[c],y=nodes[m].hv[c];return !!(x&&y&&shareVal(x,y))};
  const ok=(n,m)=>grp[n]!==grp[m]&&S.groups.get(grp[n]).fam==null&&S.groups.get(grp[m]).fam==null;
  if(f.type==='similar'){
    const tk=nodes.map(nd=>toks(nd.core)),idx=new Map();
    tk.forEach((a,n)=>new Set(a).forEach(w=>{let l=idx.get(w);if(!l)idx.set(w,l=[]);l.push(n)}));
    const seen=new Set();
    for(const a of idx.values()){
      if(a.length<2||a.length>150)continue;
      for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++){
        const n=a[i],m=a[j],k=n*1e6+m;if(seen.has(k))continue;seen.add(k);
        if(ok(n,m)&&tokSim(nodes[n].core,nodes[m].core)>=f.thr)pairs.push([n,m]);
        if(pairs.length>20000)break;
      }
    }
  }else if(f.type==='shared'){
    const c0=f.cols[0],idx=new Map();
    nodes.forEach((nd,n)=>{const h=nd.hv[c0];if(h)h.forEach(v=>{let a=idx.get(v);if(!a)idx.set(v,a=[]);a.push(n)})});
    for(const a of idx.values()){
      if(a.length<2||a.length>cap)continue;
      for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++)if(ok(a[i],a[j])&&f.cols.every(c=>has(a[i],a[j],c)))pairs.push([a[i],a[j]]);
    }
  }else if(f.type==='abbrev'){
    const cols=f.cols.length?f.cols:hcolsOk();
    if(cols.length){
      const im=new Map();
      nodes.forEach((nd,n)=>{const k=initialsOf(nd.core);if(k){if(!im.has(k))im.set(k,[]);im.get(k).push(n)}});
      nodes.forEach((nd,n)=>{
        if(nd.core.includes(' ')||nd.core.length<2||nd.core.length>6)return;
        for(const m of im.get(nd.core)||[])if(ok(n,m)&&cols.some(c=>has(n,m,c)))pairs.push([n,m]);
      });
    }
  }else if(f.type==='sub'){
    const ci=new Map();nodes.forEach((nd,n)=>{if(!ci.has(nd.core))ci.set(nd.core,[]);ci.get(nd.core).push(n)});
    const [x,y]=f.pair;
    nodes.forEach((nd,n)=>{
      const pad=' '+nd.core+' ';
      for(const [from,to] of [[x,y],[y,x]]){
        if(!pad.includes(' '+from+' '))continue;
        const rep=pad.replace(' '+from+' ',' '+to+' ').trim();
        for(const m of ci.get(rep)||[])if(ok(n,m))pairs.push([n,m]);
      }
    });
  }
  const par=new Map(),find=x=>{while(par.get(x)!==x){par.set(x,par.get(par.get(x)));x=par.get(x)}return x};
  const reg=g=>{if(!par.has(g))par.set(g,g)};
  pairs.forEach(([n,m])=>{const a=grp[n],b=grp[m];reg(a);reg(b);par.set(find(a),find(b))});
  const cl=new Map();for(const g of par.keys()){const r=find(g);if(!cl.has(r))cl.set(r,[]);cl.get(r).push(g)}
  const out=[];
  for(const gs of cl.values()){
    if(gs.length<2||gs.length>8)continue;
    const key=gs.slice().sort((a,b)=>a-b).join(',');if(skip.has(key))continue;
    let best='',br=-1;
    for(const g of gs){const G=S.groups.get(g);for(const [r,c] of G.raw){
      const score=policy==='longest'?r.length*1e6+c:c*1e3+r.length;
      if(score>br){br=score;best=r}}}
    out.push({gids:gs,key,names:gs.map(g=>S.groups.get(g).canonical),canon:best,rows:gs.reduce((a,g)=>a+S.groups.get(g).rows,0)});
  }
  return out.sort((a,b)=>b.rows-a.rows).slice(0,60);
}

function describe(f,policy){
  const n=f.insts.length,pt=policyText(policy);
  if(f.type==='split'&&f.feat==='fw')return {title:'Names that start with different words',text:`You split apart groups whose names start with different words, so each first word becomes its own company.`,when:{split_by:'different_first_word',linked_only_by:f.cats}};
  if(f.type==='split'){const w=f.cat==='id'?'a shared ID number':f.cat==='text'?'a shared address':'similar spelling';
    return {title:`Groups joined only by ${w}`,text:`You split apart groups that were linked only by ${w}, where the names were no more than about ${f.thr.toFixed(2)} alike.`,when:{linked_only_by:f.cat,name_similarity_at_most:+f.thr.toFixed(2)}}}
  if(f.type==='confirm'){const w=f.cat==='id'?'a shared ID number':f.cat==='text'?'a shared address':'similar spelling';
    return {title:`Groups joined by ${w} that look right`,text:`You confirmed groups that were joined by ${w}, where the names were at least about ${f.lo.toFixed(2)} alike. Other groups like that can be confirmed too.`,when:{linked_by:f.cat,name_similarity_at_least:+f.lo.toFixed(2)}}}
  if(f.type==='move')return {title:'A name that does not fit its group',text:`You moved a name out of a group when it looked quite different from the group's main name (about ${f.thr.toFixed(2)} alike or less).`,when:{name_similarity_to_group_at_most:+f.thr.toFixed(2)}};
  if(f.type==='rename'){const T={strip_numbers:['Remove trailing numbers from names','removed trailing numbers from a company name'],strip_legal:['Drop endings like Inc. or Ltd.','removed an ending like Inc. or Ltd. from a company name'],strip_both:['Drop numbers and endings like Inc.','removed numbers and legal endings from a company name'],strip_punct:['Remove periods and commas from names','removed periods and commas from a company name'],title_case:['Use Title Case for names','changed a company name to Title Case'],drop_last_word:['Drop the last word of the name','dropped the last word of a company name'],pick_shortest:['Use the shortest spelling as the name','renamed a group to its shortest spelling'],pick_longest:['Use the longest spelling as the name','renamed a group to its longest spelling'],pick_common:['Use the most common spelling as the name','renamed a group to its most common spelling']}[f.rk];return {title:T[0],text:'You '+T[1]+'.',when:{rename_pattern:f.rk}}}
  if(f.type==='similar')return {title:'Names that share most of their words',
    text:`You merged names that share most of their words, like \u201c${f.insts[f.insts.length-1].start.a.name}\u201d and \u201c${f.insts[f.insts.length-1].start.b.name}\u201d. You kept the ${pt}.`,
    when:{share_at_least_fraction_of_words:+f.thr.toFixed(2)}};
  if(f.type==='shared')return {title:`Names with the same ${f.cols.map(colName).join(' and ')}`,
    text:`In ${n} of your merges, the names had the same ${f.cols.map(colName).join(' and ')}, even though they were spelled differently. You kept the ${pt}.`,
    when:{same_value_in_columns:f.cols.map(colName)}};
  if(f.type==='abbrev')return {title:'An abbreviation and its full name',
    text:`In ${n} of your merges, one name was the initials of the other (like “VT” and “Virginia Tech”)${f.cols.length?`, and they shared the same ${f.cols.map(colName).join(' or ')}`:''}. You kept the ${pt}.`,
    when:{one_name_is_initials_of_the_other:true,also_share_value_in_columns:f.cols.map(colName)}};
  return {title:`“${f.pair[0]}” means “${f.pair[1]}”`,text:`You treated “${f.pair[0]}” and “${f.pair[1]}” as the same thing ${n} times. You kept the ${pt}.`,when:{treat_as_same:f.pair}};
}

let learnT=null;
function scheduleLearn(){clearTimeout(learnT);learnT=setTimeout(tryLearn,700)}
function tryLearn(){
  if(!S.model||S.step!==3)return;
  if(S.edit||!$('#ruleModal').hidden||!$('#whyBox').hidden||!$('#rnModal').hidden){learnT=setTimeout(tryLearn,1000);return}
  const skip=new Set(),queue=[];
  for(const f of evalRules()){
    let r=S.rules.get(f.key);
    if(!r){r={id:'rule-'+(S.rules.size+1),key:f.key,type:f.type,status:'new',baseline:0,suggested:0,applied:[],created:new Date().toISOString()};S.rules.set(f.key,r)}
    if(r.status==='ignored'||r.status==='suggested')continue;
    if((r.status==='snoozed'||r.status==='applied')&&f.insts.length<r.baseline+(f.type==='similar'?1:LEARN_MIN))continue;
    const policy=['split','move','rename','confirm'].includes(f.type)?null:policyOf(f.insts),d=describe(f,policy);
    Object.assign(r,{title:d.title,desc:d.text,when:d.when,policy,cols:(f.cols||[]).map(colName),learned_from:f.insts.map(i=>({start:i.start,end:endState(i),shared_columns:i.shared.map(colName),reason:i.reason||null}))});
    const props=candidates(f,policy,skip);
    props.forEach(p=>skip.add(p.key));
    r.last_candidates=props.length;
    if(props.length)queue.push({f,r,props});
  }
  if(queue.length){S.queue=queue;S.whyJust=null;showRule(queue[0])}
  else if(S.whyJust){const t=S.whyJust;S.whyJust=null;toast(t==='merge'||t==='status'?'Noted. I did not find other groups that match this yet.':'Noted. I learn rules from merges, so there is nothing to apply for this one.')}
}
function showRule(q){
  const {f,r,props}=q;
  r.status='suggested';r.suggested++;S.current=q;
  const ex=f.insts.slice(-1).map(i=>{if(i.exText)return esc(i.exText);const e=endState(i);return `grouped \u201c${esc(i.start.a.name)}\u201d + \u201c${esc(i.start.b.name)}\u201d \u2192 \u201c${esc(e?e.name:'')}\u201d`}).join('');
  const rows=props.reduce((a,p)=>a+p.rows,0);
  const rs=f.insts.map(i=>i.reason).filter(Boolean).slice(-1)[0];
  $('#ruleWhy').innerHTML=`${rs?`You said: \u201c${esc(rs)}\u201d. `:''}You ${ex}. Pattern: ${esc(r.title.charAt(0).toLowerCase()+r.title.slice(1).replace(/\.$/,''))}.${r.policy?` Keeping the ${policyText(r.policy)} as the name.`:''}`;
  $('#ruleCount').textContent=`${props.length} other group${props.length===1?'':'s'} (${fmt(rows)} rows) look like this. Apply the same to them?`;
  $('#ruleList').hidden=true;$('#ruleReview').textContent='Review list';
  $('#ruleList').innerHTML=props.map((p,k)=>`<label><input type="checkbox" data-k="${k}" checked><span>${p.text?p.text:p.names.map(n=>`\u201c${esc(n)}\u201d`).join(' + ')} ${p.canon?` \u2192 <b>\u201c${esc(p.canon)}\u201d</b>`:''} <span class="muted">${fmt(p.rows)} rows</span></span></label>`).join('');
  syncRuleBtn();$('#ruleModal').hidden=false;
  logEv('rule_suggested',{rule:r.id,title:r.title,description:r.desc,candidates:props.map(p=>({names:p.names,canonical:p.canon}))});
}
$('#ruleReview').onclick=()=>{const l=$('#ruleList');l.hidden=!l.hidden;$('#ruleReview').textContent=l.hidden?'Review list':'Hide list'};
function ruleUndone(id){for(const r of S.rules.values())if(r.id===id){const a=r.applied[r.applied.length-1];if(a)a.undone=true;r.status='snoozed';r.baseline=99999}}
function syncRuleBtn(){const n=$$('#ruleList input:checked').length,all=$$('#ruleList input').length;$('#ruleApply').textContent=n?(n===all?`Yes, apply to ${n}`:`Apply to ${n} selected`):'Nothing selected';$('#ruleApply').disabled=!n}
$('#ruleList').onchange=syncRuleBtn;
function nextRule(){
  $('#ruleModal').hidden=true;S.queue.shift();S.current=null;
  if(S.queue.length)setTimeout(()=>{const q=S.queue[0];const skip=new Set();const f=evalRules().find(x=>x.key===q.r.key);if(f){const props=candidates(f,q.r.policy,skip);if(props.length){q.props=props;showRule(q);return}}nextRule()},300);
}
$('#ruleApply').onclick=()=>{
  const q=S.current;if(!q)return;const {r,props,f}=q;
  const picked=$$('#ruleList input:checked').map(i=>props[+i.dataset.k]);
  const ops=[];
  picked.forEach(p=>{
    if(p.action==='split'){const G=S.groups.get(p.gids[0]);ops.push(p.parts?{type:'split',node:G.nodes[0],parts:p.parts,label:`Split apart \u201c${G.canonical}\u201d by first word`}:splitOp(G));return}
    if(p.action==='confirm'){const G=S.groups.get(p.gids[0]);ops.push({type:'status',node:p.node,status:'confirmed',label:`Confirmed \u201c${G.canonical}\u201d`});return}
    if(p.action==='move'){ops.push({type:'move',node:p.node,to:-1});return}
    if(p.action==='rename'){ops.push({type:'rename',node:p.node,name:p.newName});return}
    const ns=p.gids.map(g=>S.groups.get(g).nodes[0]);for(let i=1;i<ns.length;i++)ops.push({type:'merge',a:ns[0],b:ns[i]});ops.push({type:'rename',node:ns[0],name:p.canon})});
  r.status='applied';r.baseline=f.insts.length;
  r.applied.push({at:new Date().toISOString(),merges:picked.map(p=>({names:p.names,canonical:p.canon}))});
  logEv('rule_applied',{rule:r.id,title:r.title,count:picked.length});
  const touched=picked.flatMap(p=>p.action==='split'?S.groups.get(p.gids[0]).nodes:p.node!==undefined?[p.node]:p.gids.map(g=>S.groups.get(g).nodes[0]));
  commit({type:'batch',ops,fromRule:true,ruleId:r.id,label:`Applied rule “${r.title}” to ${picked.length} group${picked.length===1?'':'s'}`});
  const gset=new Set();touched.forEach(n=>{const G=S.groups.get(S.state.grp[n]);if(G){gset.add(G.gid);const k=unitKey(G);if(k!==null&&k>=0)S.closed.add(k)}});
  S.groupFilter=null;S.groupSet=gset;applyView();renderGrid();updateTools();$('#scroller').scrollTop=0;
  toast(`Rule applied to ${picked.length} group${picked.length===1?'':'s'}`,()=>$('#undo').click());nextRule();
};
$('#ruleLater').onclick=()=>{const q=S.current;if(!q)return;q.r.status='snoozed';q.r.baseline=q.f.insts.length;logEv('rule_snoozed',{rule:q.r.id});nextRule()};
$('#ruleNever').onclick=()=>{const q=S.current;if(!q)return;q.r.status='ignored';logEv('rule_ignored',{rule:q.r.id});nextRule()};
function rulesDoc(){
  return [...S.rules.values()].filter(r=>r.title).map(r=>({id:r.id,type:r.type,title:r.title,plain_description:r.desc,when:r.when,then:r.type==='split'?{split_apart:true}:r.type==='move'?{move_out_of_group:true}:r.type==='rename'?{rename:r.when&&r.when.rename_pattern}:{merge_groups:true,canonical_name:r.policy==='longest'?'longer_name':'most_common_spelling'},learned_from:r.learned_from,status:r.status,times_suggested:r.suggested,candidates_found:r.last_candidates,applied:r.applied,created:r.created}));
}

/* ---------- optional "why" prompt ---------- */
S.whyN=0;S.whyOff=false;S.whyPend=null;let whyT=null,lastWhy=0;
function askWhy(op,i0){
  if(S.whyOff||S.whyN>=20||op.fromRule)return;
  const o0=op.type==='batch'?(op.ops[0]||{}):op,ty=o0.type;
  if(!['merge','split','move','rename','status'].includes(ty))return;
  if(ty==='status'&&(o0.status!=='confirmed'||S.inst.length===i0))return;
  if(ty==='rename'&&Date.now()-lastWhy<25000)return;
  S.whyN++;if(ty!=='status')lastWhy=Date.now();S.whyPend={op,i0,i1:S.inst.length};
  $('#whyIn').value='';$('#whyBox').hidden=false;clearTimeout(whyT);whyT=setTimeout(function chk(){if($('#whyBox').hidden)return;if($('#whyIn').value.trim())whyT=setTimeout(chk,5000);else closeWhy()},9000);
  setTimeout(()=>{if(!S.edit&&!$('#whyBox').hidden)$('#whyIn').focus()},50);
}
function closeWhy(){$('#whyBox').hidden=true;S.whyPend=null;clearTimeout(whyT);scheduleLearn()}
function hintOf(i,txt){
  const t=txt.toLowerCase(),hc=hcolsOk();
  if(i.kind==='split'&&/first (word|name)|different (first )?word|start/.test(t))i.feat='fw';
  if(/address|street|location|same place/.test(t)){const c=hc.filter(x=>/address/i.test(colName(x)));const cc=c.length?c:hc.filter(x=>S.helpers[x]==='text');if(cc.length){i.shared=cc;i.hint='shared'}}
  if(/duns|panjiva|\bid\b|number|identifier/.test(t)){const cc=hc.filter(x=>S.helpers[x]==='id');if(cc.length){i.shared=cc;i.hint='shared'}}
  if(/abbrev|initial|acronym|short ?(form|name)|stands for/.test(t)){i.abbrev=true;i.hint='abbrev'}
  if(/spell|typo|similar|same words|same name|misspell|punctuation|suffix/.test(t)){i.sim=Math.max(i.sim||0,SIM_MIN);i.hint='similar'}
  if(!i.hint){if(i.shared.length)i.hint='shared';else{i.sim=Math.max(i.sim||0,SIM_MIN);i.hint='similar'}}
}
function saveWhy(){
  const w=S.whyPend,txt=$('#whyIn').value.trim();
  if(w&&txt){
    w.op.reason=txt;S.inst.slice(w.i0,w.i1).forEach(i=>{i.reason=txt;hintOf(i,txt)});
    logEv('edit_reason',{edit:(w.op.label||'').replace(/&[a-z]+;/g,''),reason:txt});
    S.whyJust=w.op.type==='batch'?(w.op.ops[0]||{}).type:w.op.type;
  }
  closeWhy();
}
$('#whySave').onclick=saveWhy;$('#whySkip').onclick=closeWhy;
$('#whyOff').onclick=()=>{S.whyOff=true;logEv('why_prompt_disabled');closeWhy()};
$('#whyIn').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();saveWhy()}else if(e.key==='Escape')closeWhy()};

