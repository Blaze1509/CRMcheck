const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..'),ts=require(path.join(root,'backend/node_modules/typescript'));
const original=fs.readFileSync(path.join(root,'backend/src/index.ts'),'utf8'),b=JSON.parse(fs.readFileSync(path.join(__dirname,'baseline.json'),'utf8'));
assert.equal(crypto.createHash('sha256').update(original).digest('hex'),b.files.find(f=>f.path==='backend/src/index.ts').sha256);
const sf=ts.createSourceFile('index.ts',original,ts.ScriptTarget.Latest,true);
function encode(n){const children=[];ts.forEachChild(n,c=>{children.push(encode(c));});return [n.kind,n.text??null,n.operator??null,ts.isVariableDeclarationList(n)?n.flags&ts.NodeFlags.BlockScoped:null,children];}
const contracts=JSON.parse(fs.readFileSync(path.join(__dirname,'before-route-contracts.json'),'utf8'));
for(const s of sf.statements){if(!ts.isExpressionStatement(s)||!ts.isCallExpression(s.expression)||!/^app\.(get|post|put|delete)$/.test(s.expression.expression.getText(sf)))continue;const c=contracts.find(c=>c.beforeLine===sf.getLineAndCharacterOfPosition(s.getStart(sf)).line+1);assert(c);c.fingerprint=crypto.createHash('sha256').update(JSON.stringify(encode(s.expression.arguments.at(-1)))).digest('hex');c.fingerprintMethod='TypeScript AST kind/literal/operator/declaration flags/child structure; trivia and source positions excluded';}
fs.writeFileSync(path.join(__dirname,'before-route-contracts.json'),JSON.stringify(contracts,null,2)+'\n');
console.log('Frozen 114 semantic AST fingerprints from the original audited entry.');
