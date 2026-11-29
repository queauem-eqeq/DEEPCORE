// Analyse des noms globaux de src/js (refonte, 29 novembre 2026). NODE_PATH doit donner acorn et eslint-scope.
const fs=require('fs'),path=require('path'),acorn=require('acorn'),escope=require('eslint-scope');
const DIR=process.argv[2]||'src/js';
const ordre=[...fs.readFileSync(path.join(DIR,'..','index.html'),'utf8').matchAll(/<script src="js\/([^"]+)"/g)].map(m=>m[1]);
const defs=new Map();const fichiers=[];
for(const f of ordre){
  const src=fs.readFileSync(path.join(DIR,f),'utf8');
  const ast=acorn.parse(src,{ecmaVersion:2022,sourceType:'script',ranges:true,locations:true});
  const sm=escope.analyze(ast,{ecmaVersion:2022,sourceType:'script'});
  const g=sm.globalScope;
  fichiers.push({f,src,ast,sm,g});
  for(const v of g.variables){
    for(const d of v.defs){
      const kind=d.type==='FunctionName'?'function':d.type==='ClassName'?'class':d.parent.kind;
      if(!defs.has(v.name))defs.set(v.name,[]);
      defs.get(v.name).push({f,kind});
    }
  }
}
// écritures
const ecrit=new Map();const inconnus=new Map();
for(const F of fichiers){
  const refs=[];
  const walk=s=>{for(const r of s.references)refs.push(r);s.childScopes.forEach(walk);};walk(F.g);
  for(const r of refs){
    const n=r.identifier.name;
    const top=(r.resolved&&r.resolved.scope===F.g)||(!r.resolved);
    if(!top)continue;
    if(!defs.has(n)){if(!r.resolved)inconnus.set(n,(inconnus.get(n)||0)+1);continue;}
    if(r.isWrite()&&!r.init){if(!ecrit.has(n))ecrit.set(n,new Set());ecrit.get(n).add(F.f);}
  }
}
const dup=[...defs].filter(([n,d])=>d.length>1);
console.log('noms',defs.size,'| doubles',dup.map(([n,d])=>n+':'+d.map(x=>x.f+'/'+x.kind).join(',')).join(' ; '));
const mut=[...ecrit.keys()];
console.log('mutables',mut.length);
console.log(mut.map(n=>n+'['+defs.get(n)[0].kind+'@'+defs.get(n)[0].f.slice(0,3)+']').join(' '));
const let0=[...defs].filter(([n,d])=>(d[0].kind==='let'||d[0].kind==='var')&&!ecrit.has(n)).map(x=>x[0]);
console.log('let jamais réécrits',let0.length,let0.join(' '));
console.log('inconnus',[...inconnus].map(([n,c])=>n+':'+c).join(' '));
