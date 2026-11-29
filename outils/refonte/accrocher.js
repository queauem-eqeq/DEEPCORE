/* Refonte du 29 novembre 2026 : fait d'une fonction d'un module un POINT D'ACCROCHE (ACC.nom), c'est-à-dire une fonction
   que les outils d'essai ou un autre module ont le droit de remplacer ou d'envelopper. Tous les appels passent alors par ACC.nom.
     NODE_PATH=…/node_modules node outils/refonte/accrocher.js src/js nom1 nom2 …
   La déclaration reste où elle est ; « ACC.nom=nom; » est ajouté en tête du module. */
const fs=require('fs'),path=require('path'),acorn=require('acorn'),escope=require('eslint-scope'),walk=require('acorn-walk');
const [DIR,...NOMS]=process.argv.slice(2);
const fichiers=fs.readdirSync(DIR).filter(f=>/^\d.*\.js$/.test(f)&&f!=='00a-noyau.js'&&f!=='99-fin.js');
const alias=m=>'m'+m[0].toUpperCase()+m.slice(1);
const P=fichiers.map(f=>{const src=fs.readFileSync(path.join(DIR,f),'utf8'),ast=acorn.parse(src,{ecmaVersion:2022,ranges:true}),
  sm=escope.analyze(ast,{ecmaVersion:2022}),mod=/^NP\.module\('([^']+)'/.exec(src);
  return {f,src,ast,sm,mod:mod&&mod[1],portee:sm.globalScope.childScopes[0]};}).filter(p=>p.mod);
for(const nom of NOMS){
  const chez=P.filter(p=>p.portee.set.has(nom));if(chez.length!==1)throw new Error(nom+' : trouvé dans '+chez.length+' modules');
  if(chez[0].portee.set.get(nom).defs[0].type!=='FunctionName')throw new Error(nom+' : pas une déclaration de fonction');}
for(const p of P){const rep=[],parents=new Map();walk.fullAncestor(p.ast,(n,a)=>parents.set(n,a[a.length-2]));
  const miens=NOMS.filter(n=>p.portee.set.has(n));
  for(const nom of miens){const v=p.portee.set.get(nom);
    for(const r of v.references){const id=r.identifier,par=parents.get(id);
      if(par&&par.type==='Property'&&par.shorthand){   // listes d'offre (return {…}, Object.assign(NP.m.x,{…})) : le nom en sort
        let a=par.range[0],b=par.range[1];if(p.src[b]===',')b++;else if(p.src[a-1]===',')a--;rep.push([a,b,'']);}
      else rep.push([id.range[0],id.range[1],'ACC.'+nom]);}}
  walk.simple(p.ast,{MemberExpression(n){if(!n.computed&&n.object.type==='Identifier'&&/^m[A-Z]/.test(n.object.name)&&NOMS.includes(n.property.name)){
    const q=P.find(x=>alias(x.mod)===n.object.name);if(q&&q.portee.set.has(n.property.name))rep.push([n.range[0],n.range[1],'ACC.'+n.property.name]);}}});
  if(!rep.length&&!miens.length)continue;
  rep.sort((a,b)=>b[0]-a[0]);let s=p.src;for(const [a,b,t] of rep)s=s.slice(0,a)+t+s.slice(b);
  if(miens.length){const i=s.indexOf('\n')+1;s=s.slice(0,i)+'// points d\'accroche de ce module (remplaçables par les outils d\'essai) :\n'+miens.map(n=>'ACC.'+n+'='+n+';').join('')+'\n'+s.slice(i);}
  fs.writeFileSync(path.join(DIR,p.f),s);console.log(p.f,rep.length);}
