/* Refonte du 29 novembre 2026 : porte les scripts à portée globale partagée vers des modules fermés.
     NODE_PATH=…/node_modules node outils/refonte/porter.js ORIGINE(js) SORTIE(js) index.html
   - chaque fichier devient NP.module('nom', function(NP,ET,ACC){ … return {ce qu'il offre}; })
   - un nom qui change en cours de partie (let réaffecté) vit dans E, l'état unique du programme ;
   - une fonction qu'un autre fichier remplace (point d'accroche) vit dans H ;
   - un nom fixe d'un autre fichier se lit par son module : mBase.idx(x,y).
   L'outil ne sert qu'une fois : le résultat est ensuite retouché à la main. */
const fs=require('fs'),path=require('path'),acorn=require('acorn'),escope=require('eslint-scope'),walk=require('acorn-walk');
const [SRC,OUT,HTML]=process.argv.slice(2);
const ordre=[...fs.readFileSync(HTML,'utf8').matchAll(/<script src="js\/([^"]+)"/g)].map(m=>m[1]).filter(f=>f!=='00a-noyau.js'&&f!=='99-fin.js');
const nomMod=f=>f.replace(/\.js$/,'').replace(/^\d+[a-z]?-/,'').replace(/-(\w)/g,(_,c)=>c.toUpperCase());
const alias=m=>'m'+m[0].toUpperCase()+m.slice(1);
const FS=[];const defs=new Map();const tousNoms=new Set();
for(const f of ordre){
  const src=fs.readFileSync(path.join(SRC,f),'utf8');
  const ast=acorn.parse(src,{ecmaVersion:2022,sourceType:'script',ranges:true});
  const sm=escope.analyze(ast,{ecmaVersion:2022,sourceType:'script'});
  const F={f,mod:nomMod(f),src,ast,sm,g:sm.globalScope,refs:[]};FS.push(F);
  const w=s=>{for(const v of s.variables)tousNoms.add(v.name);for(const r of s.references)F.refs.push(r);s.childScopes.forEach(w);};w(F.g);
  for(const v of F.g.variables)for(const d of v.defs){
    const kind=d.type==='FunctionName'?'function':d.type==='ClassName'?'class':d.parent.kind;
    if(defs.has(v.name))throw new Error('nom en double : '+v.name+' ('+defs.get(v.name).f+', '+f+')');
    defs.set(v.name,{f,mod:F.mod,kind,node:d.node,decl:d.parent,mut:false});}
}
for(const F of FS)for(const a of ['ET','ACC','NP',alias(F.mod)])if(tousNoms.has(a))throw new Error('alias déjà pris : '+a);
const top=(F,r)=>(r.resolved&&r.resolved.scope===F.g)||!r.resolved;
for(const F of FS)for(const r of F.refs){const d=defs.get(r.identifier.name);if(d&&top(F,r)&&r.isWrite()&&!r.init)d.mut=true;}
// une déclaration qui contient un nom changeant passe entière dans l'état
for(let again=true;again;){again=false;
  for(const d of defs.values())if(d.mut&&d.kind!=='function')
    for(const e of defs.values())if(e.decl===d.decl&&!e.mut){e.mut=true;again=true;}}
const sac=d=>d.kind==='function'?'ACC':'ET';
const manifeste={modules:{},E:[],H:[]};
for(const F of FS){
  const parents=new Map();
  walk.fullAncestor(F.ast,(n,anc)=>{parents.set(n,anc[anc.length-2]);});
  const rep=[];const deps=new Set();const vus=new Set();
  for(const r of F.refs){
    const id=r.identifier,n=id.name,d=defs.get(n);if(!d||!top(F,r)||vus.has(id))continue;vus.add(id);
    let txt=null;
    if(d.mut)txt=sac(d)+'.'+n;
    else if(d.f!==F.f){txt=alias(d.mod)+'.'+n;deps.add(d.mod);}
    if(!txt)continue;
    const p=parents.get(id);
    if(p&&p.type==='Property'&&p.shorthand)txt=n+':'+txt;
    rep.push([id.range[0],id.range[1],txt]);
  }
  // déclarations des noms changeants
  const declVues=new Set();
  for(const [n,d] of defs){if(d.f!==F.f||!d.mut)continue;
    if(d.kind==='function'){const fn=d.node;rep.push([fn.range[0],fn.range[0],'ACC.'+n+'=']);rep.push([fn.range[1],fn.range[1],';']);manifeste.H.push(n);continue;}
    manifeste.E.push(n);
    const D=d.decl;if(declVues.has(D))continue;declVues.add(D);
    // retire « let » ; les déclarateurs sans valeur reçoivent undefined
    const m=/^(let|var|const)\s*/.exec(F.src.slice(D.range[0]));rep.push([D.range[0],D.range[0]+m[0].length,'']);
    for(const dc of D.declarations){
      if(!dc.init){if(dc.id.type!=='Identifier')throw new Error('motif sans valeur');rep.push([dc.id.range[0],dc.id.range[1],'ET.'+dc.id.name+'=undefined']);}
      else if(dc.id.type==='ObjectPattern'){rep.push([dc.range[0],dc.range[0],'(']);rep.push([dc.range[1],dc.range[1],')']);}
    }
  }
  rep.sort((a,b)=>b[0]-a[0]||b[1]-a[1]);
  let s=F.src;for(const [a,b,t] of rep)s=s.slice(0,a)+t+s.slice(b);
  const offre=[...defs].filter(([n,d])=>d.f===F.f&&!d.mut).map(x=>x[0]);
  manifeste.modules[F.mod]={fichier:F.f,besoins:[...deps],offre};
  const fns=offre.filter(n=>defs.get(n).kind==='function');
  const tete=`NP.module('${F.mod}',function(NP,ET,ACC){\n`+(fns.length?`Object.assign(NP.m.${F.mod},{${fns.join(',')}});\n`:'')+(deps.size?`const ${[...deps].map(m=>alias(m)+"=NP.m."+m).join(',')};\n`:'');
  const pied=`\nreturn {${offre.join(',')}};\n});\n`;
  fs.writeFileSync(path.join(OUT,F.f),tete+s.replace(/\s*$/,'')+pied);
}
fs.writeFileSync(path.join(OUT,'..','..','outils','refonte','manifeste.json'),JSON.stringify(manifeste,null,1));
console.log('modules',FS.length,'| état E',manifeste.E.length,'| accroches H',manifeste.H.length);
