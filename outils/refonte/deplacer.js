#!/usr/bin/env node
// Déplace des tables de données d'un module de src/js vers un fichier de données (refonte, chantier 3, 29 novembre 2026).
//
//   NODE_PATH=/chemin/node_modules node outils/refonte/deplacer.js SOURCE.js FICHIER-DONNEES.js moduleDonnees NOM… [--ecrire] [--force]
//   (acorn et acorn-walk requis : `npm i acorn acorn-walk` dans un dossier temporaire)
//
// Pour chaque NOM (constante déclarée au premier niveau du module SOURCE) :
// - sa déclaration (et les lignes `//` juste au-dessus) part dans src/js/FICHIER-DONNEES.js, module `moduleDonnees` ;
// - le nom sort de ce que SOURCE offre ; dans SOURCE il se lit désormais `mAlias.NOM` ;
// - partout ailleurs, `mSource.NOM` devient `mAlias.NOM` (l'alias est déclaré en tête des fichiers qui s'en servent).
// Une table de données ne doit dépendre de rien d'autre que d'autres données du même fichier : sinon l'outil s'arrête et dit
// de quoi elle dépend (--force passe outre, à charge de régler la dépendance à la main).
// Sans --ecrire : dit seulement ce qui serait fait.
'use strict';
const fs = require('fs'), path = require('path'), acorn = require('acorn'), walk = require('acorn-walk');

const args = process.argv.slice(2);
const ECRIRE = args.includes('--ecrire'), FORCE = args.includes('--force');
const pos = args.filter(a => !a.startsWith('--'));
if (pos.length < 4) { console.error('usage : deplacer.js SOURCE.js DONNEES.js moduleDonnees NOM…'); process.exit(2); }
const [SRC, DST, MOD, ...NOMS] = pos;
const DIR = path.join(__dirname, '..', '..', 'src', 'js');
const ALIAS = 'm' + MOD[0].toUpperCase() + MOD.slice(1);
const OPT = { ecmaVersion: 'latest', sourceType: 'script', ranges: true };
const GLOBAUX = new Set(['Math', 'Object', 'Array', 'Number', 'String', 'JSON', 'Infinity', 'undefined', 'NaN', 'Set', 'Map', 'Date',
  'parseInt', 'parseFloat', 'isFinite', 'Boolean', 'Symbol', 'console']);

function corpsModule(ast, fichier) {
  for (const st of ast.body) {
    const c = st.type === 'ExpressionStatement' && st.expression;
    if (c && c.type === 'CallExpression' && c.callee.type === 'MemberExpression' && c.callee.object.name === 'NP' &&
        c.callee.property.name === 'module') return { nom: c.arguments[0].value, f: c.arguments[1] };
  }
  throw new Error(fichier + ' : pas de NP.module');
}
function libres(node) {
  const refs = new Set(), decl = new Set();
  walk.full(node, n => {
    if (n.type === 'FunctionDeclaration' || n.type === 'FunctionExpression') { if (n.id) decl.add(n.id.name); }
  });
  walk.ancestor(node, {
    Identifier(n) { refs.add(n.name); },
    VariablePattern(n) { decl.add(n.name); },
  });
  return [...refs].filter(r => !decl.has(r) && !GLOBAUX.has(r));
}

let src = fs.readFileSync(path.join(DIR, SRC), 'utf8');
const ast = acorn.parse(src, OPT);
const mod = corpsModule(ast, SRC);
const corps = mod.f.body.body;

// 1. les déclarations à déplacer
const coupes = [];   // {debut, fin, remplace}
const blocs = [];    // texte pour le fichier de données, dans l'ordre du source
const restants = new Set(NOMS);
let souci = false;
for (const st of corps) {
  if (st.type !== 'VariableDeclaration') continue;
  const pris = st.declarations.filter(d => d.id.type === 'Identifier' && restants.has(d.id.name));
  if (!pris.length) continue;
  for (const d of pris) {
    restants.delete(d.id.name);
    const l = libres(d.init).filter(x => !NOMS.includes(x));
    if (l.length) { console.log(`! ${d.id.name} dépend de : ${l.join(', ')}`); souci = true; }
    if (st.kind !== 'const') console.log(`! ${d.id.name} est déclaré par « ${st.kind} » : il change en route ?`);
  }
  // lignes de commentaire juste au-dessus
  let debut = st.start;
  const debutLigne = src.lastIndexOf('\n', st.start - 1) + 1;
  let com = '';
  if (!src.slice(debutLigne, st.start).trim()) {
    let p = debutLigne;
    while (p > 0) {
      const q = src.lastIndexOf('\n', p - 2) + 1, ligne = src.slice(q, p);
      if (/^\s*\/\//.test(ligne)) p = q; else break;
    }
    if (pris.length === st.declarations.length) { com = src.slice(p, debutLigne); debut = p; }
  }
  let fin = st.end; if (src[fin] === '\n') fin++;
  if (pris.length === st.declarations.length) {
    coupes.push({ debut, fin, remplace: '' });
    blocs.push(com + src.slice(st.start, st.end) + '\n');
  } else {
    const reste = st.declarations.filter(d => !pris.includes(d));
    coupes.push({ debut: st.start, fin: st.end, remplace: st.kind + ' ' + reste.map(d => src.slice(d.start, d.end)).join(',') + ';' });
    blocs.push('const ' + pris.map(d => src.slice(d.start, d.end)).join(',') + ';\n');
  }
}
if (restants.size) { console.error('introuvable au premier niveau de ' + SRC + ' : ' + [...restants].join(', ')); process.exit(1); }
if (souci && !FORCE) { console.error('arrêt : des données dépendent du code (voir ci-dessus).'); process.exit(1); }

// 2. dans le source : le nom sort de l'offre, les lectures passent par l'alias
const dansCoupe = n => coupes.some(c => n.start >= c.debut && n.end <= c.fin);
const edits = [];
walk.ancestor(ast, {
  Identifier(n, anc) {
    if (!NOMS.includes(n.name) || dansCoupe(n)) return;
    const p = anc[anc.length - 2];
    if (p && p.type === 'Property' && p.shorthand) {
      const obj = anc[anc.length - 3], hote = anc[anc.length - 4];
      const offre = (hote && hote.type === 'ReturnStatement' && corps.includes(hote)) ||
        (hote && hote.type === 'CallExpression' && src.slice(hote.start, hote.start + 20).startsWith('Object.assign(NP.m.'));
      if (offre) {   // retiré de ce que le module offre, avec sa virgule
        let a = p.start, b = p.end;
        if (src[b] === ',') b++; else if (src[a - 1] === ',') a--;
        edits.push({ debut: a, fin: b, remplace: '' });
        void obj;
      } else edits.push({ debut: p.start, fin: p.end, remplace: `${n.name}:${ALIAS}.${n.name}` });
    } else edits.push({ debut: n.start, fin: n.end, remplace: `${ALIAS}.${n.name}` });
  },
  VariablePattern(n, anc) {
    if (NOMS.includes(n.name) && !dansCoupe(n)) { console.log(`! ${n.name} est redéclaré ailleurs dans ${SRC} (position ${n.start})`); souci = true; }
  },
  AssignmentExpression(n) {
    if (n.left.type === 'Identifier' && NOMS.includes(n.left.name)) { console.log(`! ${n.left.name} est réaffecté dans ${SRC}`); souci = true; }
  },
});
if (souci && !FORCE) { console.error('arrêt.'); process.exit(1); }
const tous = [...coupes, ...edits].sort((a, b) => b.debut - a.debut);
for (const e of tous) src = src.slice(0, e.debut) + e.remplace + src.slice(e.fin);

function avecAlias(txt) {
  if (!new RegExp('\\b' + ALIAS + '\\.').test(txt) || new RegExp('\\b' + ALIAS + '=NP\\.m\\.' + MOD + '\\b').test(txt)) return txt;
  const m = /NP\.module\('[^']+',\s*function\(NP,\s*ET,\s*ACC\)\{\n?/.exec(txt);
  if (!m) throw new Error('entête de module introuvable');
  const i = m.index + m[0].length;
  return txt.slice(0, i) + `const ${ALIAS}=NP.m.${MOD};\n` + txt.slice(i);
}
const ecrits = {};
ecrits[SRC] = avecAlias(src);

// 3. ailleurs : mSource.NOM → mAlias.NOM
let nAilleurs = 0;
for (const f of fs.readdirSync(DIR).filter(f => f.endsWith('.js') && f !== SRC && f !== DST).sort()) {
  let t = fs.readFileSync(path.join(DIR, f), 'utf8');
  const al = new RegExp('\\b(m[A-Za-z0-9]+)=NP\\.m\\.' + mod.nom + '\\b').exec(t);
  let u = t;
  for (const n of NOMS) {
    if (al) u = u.replace(new RegExp('\\b' + al[1] + '\\.' + n + '\\b', 'g'), () => { nAilleurs++; return ALIAS + '.' + n; });
    u = u.replace(new RegExp('\\bNP\\.m\\.' + mod.nom + '\\.' + n + '\\b', 'g'), () => { nAilleurs++; return 'NP.m.' + MOD + '.' + n; });
  }
  if (u !== t) ecrits[f] = avecAlias(u);
}

// 4. le fichier de données
const cheminD = path.join(DIR, DST);
let d = fs.existsSync(cheminD) ? fs.readFileSync(cheminD, 'utf8')
  : `/* DONNÉES — ${DST} (module ${MOD}). Rien que des tables : aucune règle du jeu ici, aucun appel au moteur. */\nNP.module('${MOD}',function(NP,ET,ACC){\nreturn {};\n});\n`;
const r = /\nreturn \{([^}]*)\};\n\}\);\s*$/.exec(d);
if (!r) throw new Error(DST + ' : fin de module inattendue');
const offerts = r[1].split(',').map(s => s.trim()).filter(Boolean).concat(NOMS.filter(n => blocs.join('').includes(n)));
d = d.slice(0, r.index) + '\n' + blocs.join('') + 'return {' + offerts.join(',') + '};\n});\n';
ecrits[DST] = d;

for (const [f, t] of Object.entries(ecrits)) {
  try { acorn.parse(t, OPT); } catch (e) { console.error('syntaxe cassée dans ' + f + ' : ' + e.message); process.exit(1); }
}
console.log(`${NOMS.join(', ')} : ${SRC} → ${DST} ; ${edits.length} lecture(s) dans ${SRC}, ${nAilleurs} ailleurs ; fichiers touchés : ${Object.keys(ecrits).join(' ')}`);
if (ECRIRE) for (const [f, t] of Object.entries(ecrits)) fs.writeFileSync(path.join(DIR, f), t);
else console.log('(essai à blanc : rien d’écrit, relancer avec --ecrire)');
