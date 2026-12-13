const Core=(()=>{
const SUF={LIMITED:'LTD',INCORPORATED:'INC',CORPORATION:'CORP',COMPANY:'CO',PRIVATE:'PVT',LTDA:'LTD'};
const LEGAL=new Set(['INC','LTD','LLC','CO','CORP','PVT','PLC','GMBH','SAS','SRL','LP','LLP','LC','BV','NV','AG','PTE','PTY']);
const STOP=new Set(['THE','AND','OF','INC','LTD','LLC','CO','CORP','STREET','ROAD','AVENUE','CITY','CHINA','USA','UNITED','STATES','TEL','PHONE','POSTAL','TAX']);
function normName(s){
  s=String(s==null?'':s).toUpperCase().replace(/&/g,' AND ').replace(/[^A-Z0-9 ]+/g,' ').replace(/\s+/g,' ').trim();
  if(!s)return '';
  const t=s.split(' ').map(w=>SUF[w]||w);
  if(t[0]==='THE'&&t.length>1)t.shift();
  return t.join(' ');
}
function coreName(n){
  const t=n.split(' ');
  while(t.length>1&&LEGAL.has(t[t.length-1]))t.pop();
  return t.join(' ');
}
let bufA=new Int32Array(256),bufB=new Int32Array(256);
function lev(a,b,k){
  const n=a.length,m=b.length;
  if(Math.abs(n-m)>k)return k+1;
  if(m+1>bufA.length){bufA=new Int32Array(m+64);bufB=new Int32Array(m+64)}
  let prev=bufA,cur=bufB;
  for(let j=0;j<=m;j++)prev[j]=j;
  for(let i=1;i<=n;i++){
    cur[0]=i;let mn=i;const ca=a.charCodeAt(i-1);
    for(let j=1;j<=m;j++){
      let v=prev[j-1]+(ca===b.charCodeAt(j-1)?0:1);
      const x=prev[j]+1;if(x<v)v=x;
      const y=cur[j-1]+1;if(y<v)v=y;
      cur[j]=v;if(v<mn)mn=v;
    }
    if(mn>k)return k+1;
    const t=prev;prev=cur;cur=t;
  }
  return prev[m];
}
function simOf(a,b,floor){
  if(a===b)return 1;
  const L=Math.max(a.length,b.length);if(!L)return 0;
  const k=Math.floor((1-floor)*L);
  const d=lev(a,b,k);
  return d>k?0:1-d/L;
}
function tokens(s){
  const o=new Set();
  String(s||'').toUpperCase().split(/[^A-Z0-9]+/).forEach(w=>{if(w.length>=3&&!STOP.has(w))o.add(w)});
  return o;
}
function jac(a,b){
  if(!a||!b||!a.size||!b.size)return 0;
  let i=0;for(const x of a)if(b.has(x))i++;
  return i/(a.size+b.size-i);
}
const BAD_ID=new Set(['','0','00','000','N/A','NA','NONE','NULL','-','UNKNOWN']);

/* build nodes (unique normalized names), row mapping, ID edges */
function buildModel(rows,nameIdx,valIdx,idCols,textCols,cap=5,allIds=false){
  const N=rows.length,map=new Map(),nodes=[],rowNode=new Int32Array(N).fill(-1);
  const idMaps=idCols.map(()=>new Map()),forcedList=[],hubs=idCols.map(()=>0),hcols=idCols.concat(textCols),idSet=new Set(idCols);
  for(let i=0;i<N;i++){
    const r=rows[i],raw=String(r[nameIdx]==null?'':r[nameIdx]).trim();
    const nn=normName(raw);
    if(!nn)continue;
    let ni=map.get(raw);
    if(ni===undefined){ni=nodes.length;map.set(raw,ni);nodes.push({key:nn,core:coreName(nn),raw:new Map(),rows:0,val:0,tok:textCols.length?new Set():null,tcount:0,hv:{}})}
    const nd=nodes[ni];rowNode[i]=ni;nd.rows++;nd.raw.set(raw,(nd.raw.get(raw)||0)+1);
    if(valIdx>=0){const v=parseFloat(String(r[valIdx]).replace(/[$,]/g,''));if(!isNaN(v))nd.val+=v}
    if(nd.tok&&nd.tcount<3){for(const c of textCols){const t=tokens(r[c]);if(t.size){t.forEach(x=>nd.tok.add(x))}}nd.tcount++}
    for(const c of hcols){
      let v=String(r[c]==null?'':r[c]);
      v=idSet.has(c)?v.trim().toUpperCase():v.toUpperCase().replace(/[^A-Z0-9]+/g,' ').trim();
      if(!v||BAD_ID.has(v)||(!idSet.has(c)&&v.length<6))continue;
      let s=nd.hv[c];if(!s)s=nd.hv[c]=new Set();if(s.size<4)s.add(v);
    }
    for(let c=0;c<idCols.length;c++){
      const idv=String(r[idCols[c]]==null?'':r[idCols[c]]).trim().toUpperCase();
      if(BAD_ID.has(idv))continue;
      const m=idMaps[c];let st=m.get(idv);if(!st){st=new Set();m.set(idv,st)}st.add(ni);
    }
  }
  idMaps.forEach((m,c)=>{for(const st of m.values()){
    if(st.size<2)continue;
    if(st.size>cap){hubs[c]++;continue}
    const a=[...st].sort((x,y)=>x-y);for(let k=1;k<a.length;k++){
      if(allIds&&idCols.length>1){const A=nodes[a[0]].hv,B=nodes[a[k]].hv;let ok=true;for(const cc of idCols){const x=A[cc],y=B[cc];let hit=false;if(x&&y)for(const v of x)if(y.has(v)){hit=true;break}if(!hit){ok=false;break}}if(!ok)continue}
      forcedList.push([a[0],a[k],c])}
  }});
  const fe=forcedList.map(([a,b,c])=>({a,b,c,s:simOf(nodes[a].core,nodes[b].core,0)}));
  return {nodes,rowNode,forced:fe,idCols,textCols,hubs,hasText:textCols.length>0};
}

/* candidate pairs: blocking on first char + length window; async with progress */
const LOW=0.62;
async function candidatePairs(model,onProg){
  const nodes=model.nodes,n=nodes.length;
  const order=Array.from({length:n},(_,i)=>i).sort((x,y)=>{
    const a=nodes[x].core,b=nodes[y].core;
    return a.charCodeAt(0)-b.charCodeAt(0)||a.length-b.length;
  });
  const pa=[],pb=[],ps=[],ph=[];
  let t0=Date.now();
  for(let oi=0;oi<n;oi++){
    const i=order[oi],a=nodes[i].core,la=a.length,c0=a.charCodeAt(0);
    for(let oj=oi+1;oj<n;oj++){
      const j=order[oj],b=nodes[j].core;
      if(b.charCodeAt(0)!==c0)break;
      const lb=b.length;
      if(lb>la/LOW)break;
      const s=simOf(a,b,LOW);
      if(s>=LOW){
        pa.push(i);pb.push(j);ps.push(s);
        ph.push(model.hasText?jac(nodes[i].tok,nodes[j].tok):0);
      }
    }
    if(Date.now()-t0>25){await new Promise(r=>setTimeout(r,0));t0=Date.now();if(onProg)onProg(oi/n)}
  }
  /* bucket sort by similarity, high to low */
  const B=new Array(1001);for(let i=0;i<=1000;i++)B[i]=[];
  for(let e=0;e<ps.length;e++)B[Math.round(ps[e]*1000)].push(e);
  const ord=[];for(let b=1000;b>=0;b--)for(const e of B[b])ord.push(e);
  return {pa,pb,ps,ph,ord};
}

/* union-find grouping at a cutoff */
function groupBase(model,pairs,thr,useHelp=true){
  const n=model.nodes.length,p=new Int32Array(n),mn=new Float32Array(n).fill(1),via=new Uint8Array(n);
  for(let i=0;i<n;i++)p[i]=i;
  const find=x=>{while(p[x]!==x){p[x]=p[p[x]];x=p[x]}return x};
  const uni=(a,b,s,v)=>{
    a=find(a);b=find(b);
    if(a===b){if(s<mn[a])mn[a]=s;via[a]|=v;return}
    p[b]=a;mn[a]=Math.min(mn[a],mn[b],s);via[a]|=via[b]|v;
  };
  for(const e of model.forced)uni(e.a,e.b,e.s,e.v||1);
  const hs=useHelp&&model.hasText;
  for(const e of pairs.ord){
    const s=pairs.ps[e];
    if(s>=thr)uni(pairs.pa[e],pairs.pb[e],s,8);
    else if(hs&&s>=thr-0.08&&pairs.ph[e]>=0.5)uni(pairs.pa[e],pairs.pb[e],s,2);
    else if(s<thr-0.08||!hs)break;
  }
  const root=new Int32Array(n);for(let i=0;i<n;i++)root[i]=find(i);
  const gmin=new Float32Array(n),gvia=new Uint8Array(n);
  for(let i=0;i<n;i++){const r=root[i];gmin[r]=mn[r];gvia[r]=via[r]}
  return {root,gmin,gvia};
}

/* replay analyst decisions on top of a base grouping */
function applyOps(base,ops,upto){
  const n=base.root.length,grp=Int32Array.from(base.root);
  let next=n;const canon=new Map(),status=new Map(),colors=new Map(),fam=new Map();
  const run=o=>{
    if(o.type==='batch'){o.ops.forEach(run);return}
    if(o.type==='merge'){
      const ga=grp[o.a],gb=grp[o.b];
      if(ga!==gb){
        for(let i=0;i<n;i++)if(grp[i]===gb)grp[i]=ga;
        if(!canon.has(ga)&&canon.has(gb))canon.set(ga,canon.get(gb));
        if(!colors.has(ga)&&colors.has(gb))colors.set(ga,colors.get(gb));
        if(fam.get(ga)!==fam.get(gb)){fam.delete(ga)}
        canon.delete(gb);status.delete(gb);colors.delete(gb);fam.delete(gb);
      }
    }else if(o.type==='move'){
      const og=grp[o.node];
      if(o.to>=0)grp[o.node]=grp[o.to];
      else{const ng=next++;grp[o.node]=ng;const f=fam.has(og)?fam.get(og):og;fam.set(og,f);fam.set(ng,f)}
    }else if(o.type==='split'){
      const g=grp[o.node],f=fam.has(g)?fam.get(g):g;canon.delete(g);status.delete(g);colors.delete(g);fam.delete(g);
      if(o.parts&&o.parts.length>1){
        const mem=[];for(let i=0;i<n;i++)if(grp[i]===g)mem.push(i);
        const left=new Set(mem);
        for(const part of o.parts){const ps=part.filter(x=>left.has(x));if(!ps.length)continue;const ng=next++;fam.set(ng,f);ps.forEach(x=>{grp[x]=ng;left.delete(x)})}
        for(const x of left){grp[x]=next;fam.set(next,f);next++}
      }else for(let i=0;i<n;i++)if(grp[i]===g){grp[i]=next;fam.set(next,f);next++}
    }else if(o.type==='rename'){
      canon.set(grp[o.node],o.name);
    }else if(o.type==='color'){
      if(o.reset)colors.delete(grp[o.node]);else colors.set(grp[o.node],{h:o.h,gray:!!o.gray});
    }else if(o.type==='status'){
      status.set(grp[o.node],o.status);
    }
  };
  for(let k=0;k<upto;k++)run(ops[k]);
  return {grp,canon,status,colors,fam};
}

/* per-group summary */
function summarize(model,base,state){
  const {nodes}=model,grp=state.grp,G=new Map();
  for(let i=0;i<nodes.length;i++){
    const g=grp[i];let o=G.get(g);
    if(!o){o={gid:g,nodes:[],rows:0,val:0,raw:new Map()};G.set(g,o)}
    const nd=nodes[i];o.nodes.push(i);o.rows+=nd.rows;o.val+=nd.val;
    for(const [r,c] of nd.raw)o.raw.set(r,(o.raw.get(r)||0)+c);
  }
  for(const o of G.values()){
    let best='',bc=-1;
    for(const [r,c] of o.raw)if(c>bc||(c===bc&&r.length>best.length)){best=r;bc=c}
    o.auto=best;o.canonical=state.canon.get(o.gid)||best;
    o.variants=o.raw.size;o.status=state.status.get(o.gid)||'';o.color=state.colors.get(o.gid)||null;
    o.fam=null;o.minSim=1;o.via=0;
    for(const ni of o.nodes){const r=base.root[ni];if(r===ni){o.minSim=Math.min(o.minSim,base.gmin[r]);o.via|=base.gvia[r]}}
    if(o.nodes.length>1&&o.minSim===1&&!(o.via))o.minSim=1;
  }
  const fc=new Map();
  for(const o of G.values()){const f=state.fam&&state.fam.get(o.gid);if(f!==undefined)fc.set(f,(fc.get(f)||0)+1)}
  for(const o of G.values()){const f=state.fam&&state.fam.get(o.gid);if(f!==undefined&&fc.get(f)>1)o.fam=f}
  return G;
}

/* ---- master reference list: pure, rule-based ----
   lists: [{name,names[]}] in priority order (index 0 = highest rank).
   Rules, applied in this fixed order to every name (rank, then source order):
   1 identical    same name after case/punctuation normalising  -> merged automatically
   2 suffix       same name once legal suffixes (LLC, Ltd, Inc..) are dropped -> needs approval
   3 fuzzy        similarity >= thr against an existing master name           -> needs approval
   The highest-ranked spelling is always the master name. Decisions are keyed by
   "<member> -> <leader>" (normalised) so a re-run never asks twice. */
/* A decision belongs to the PAIR of names (order-independent), so reordering the lists never re-asks. */
function masterKey(m,l){const a=normName(m),b=normName(l);return a<b?a+' | '+b:b+' | '+a}
function buildMaster(lists,opts){
  opts=opts||{};const thr=opts.thr||0.9,dec=opts.decisions||{};
  /* 1 identical names (after case/punctuation) collapse automatically into one entry; the highest-ranked spelling is kept */
  const reps=[],byNN=new Map();let total=0;
  lists.forEach((L,ri)=>(L.names||[]).forEach(n=>{
    const nn=normName(n),c=coreName(nn);if(!c)return;total++;
    let r=byNN.get(nn);
    if(r){if(!r.lists.includes(L.name))r.lists.push(L.name);r.dup=true;return}
    r={name:n,nn,core:c,list:L.name,rank:ri+1,lists:[L.name],dup:false,i:reps.length};byNN.set(nn,r);reps.push(r);
  }));
  /* 2 every entry points at its single best higher-ranked look-alike: same name apart from the ending (suffix) or similarity >= thr (fuzzy).
        This depends only on the lists and the threshold, never on earlier answers, so ALL proposals appear in one go. */
  const blk=new Map(),parent=new Array(reps.length).fill(null),proposals=[];
  for(const r of reps){
    const k=r.core[0];let best=null,bs=0,reason='';
    for(const q of blk.get(k)||[]){
      let s,why;
      if(q.core===r.core){s=1;why='suffix'}
      else{
        const L=Math.max(q.core.length,r.core.length),Ln=Math.max(q.nn.length,r.nn.length);
        if(Math.abs(q.core.length-r.core.length)>(1-thr)*L+1&&Math.abs(q.nn.length-r.nn.length)>(1-thr)*Ln+1)continue;
        s=Math.max(simOf(r.core,q.core,thr),simOf(r.nn,q.nn,thr));why='fuzzy';
        if(s<thr)continue;
      }
      if(s>bs){bs=s;best=q;reason=why}
    }
    if(!blk.has(k))blk.set(k,[]);blk.get(k).push(r);
    if(best){
      const id=masterKey(r.name,best.name);
      parent[r.i]={q:best,id,reason,score:Math.round(bs*1000)/1000};
      proposals.push({mi:r.i,li:best.i,id,member:r.name,leader:best.name,memberList:r.list,leaderList:best.list,reason,score:Math.round(bs*1000)/1000,decision:dec[id]});
    }
  }
  /* 3 approved pairs are joined into one master entry; the lowest-ranked-number (highest priority) spelling is its name */
  const root=reps.map((_,i)=>i),find=x=>{while(root[x]!==x){root[x]=root[root[x]];x=root[x]}return x};
  const uni=(x,y)=>{const a=find(x),b=find(y);if(a!==b)root[Math.max(a,b)]=Math.min(a,b)};
  for(const k of Object.keys(dec)){if(dec[k]!==true)continue;const [x,y]=k.split(' | '),rx=byNN.get(x),ry=byNN.get(y);if(rx&&ry)uni(rx.i,ry.i)}
  /* a pair whose two names already ended up together through other approvals needs no new question */
  for(const p of proposals)if(p.decision===undefined&&find(p.mi)===find(p.li))p.decision=true;
  const groups=new Map();reps.forEach(r=>{const g=find(r.i);if(!groups.has(g))groups.set(g,[]);groups.get(g).push(r)});
  const master=[...groups.values()].map(ms=>{
    const L=ms[0],lists=[],rs=new Set(),vs=[];
    for(const m of ms){
      for(const l of m.lists)if(!lists.includes(l))lists.push(l);
      if(m!==L)vs.push(m.name);
      if(m.dup)rs.add('exact duplicate');
    }
    for(const p of proposals)if(p.decision===true&&find(p.mi)===find(L.i))rs.add(p.reason==='suffix'?'approved: same name apart from company suffix':'approved: fuzzy match '+p.score.toFixed(2));
    return {master_name:L.name,source_list:L.list,source_rank:L.rank,variants:vs,lists_found_in:lists,match_reason:[...rs]};
  });
  return {master,proposals,thr,total};
}
function masterRows(m){
  const rows=[['master_name','source_list','source_rank','variants','lists_found_in','n_variants','match_reason']];
  m.master.forEach(r=>rows.push([r.master_name,r.source_list,r.source_rank,r.variants.join(' | '),r.lists_found_in.join(' | '),r.variants.length,r.match_reason.join(' | ')]));
  return rows;
}
return {buildMaster,masterRows,masterKey,normName,coreName,lev,simOf,buildModel,candidatePairs,groupBase,applyOps,summarize,tokens,jac};
})();
if(typeof module!=='undefined')module.exports=Core;

