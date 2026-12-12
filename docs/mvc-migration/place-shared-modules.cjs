if (JSON.parse(require("node:fs").readFileSync(require("node:path").join(__dirname, "implementation-mapping.json"), "utf8")).sharedModuleMoves) throw new Error("Shared modules have already been placed; do not rerun this extraction.");
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..'),src=path.join(root,'backend/src');
const moves={
 'utils/sessionAuth.ts':'services/auth/sessions.ts',
 'utils/accountVerification.ts':'services/auth/accountVerification.ts',
 'utils/progressiveLimiter.ts':'services/auth/rateLimit.ts',
 'utils/authorization.ts':'policies/authorization.ts',
 'utils/queryFilters.ts':'validators/queryFilters.ts',
 'utils/httpError.ts':'errors/HttpError.ts',
 'utils/transaction.ts':'repositories/transaction.ts',
 'utils/databaseConnection.ts':'config/databaseConnection.ts',
 'utils/keepAlive.ts':'jobs/keepAliveConfig.ts',
 'services/reportQueries.ts':'repositories/reportQueries.ts',
};
for(const [from,to] of Object.entries(moves)){
 const old=path.join(src,from),next=path.join(src,to);fs.mkdirSync(path.dirname(next),{recursive:true});
 let source=fs.readFileSync(old,'utf8');
 source=source.replace(/(from\s+['"])(\.[^'"]+)(['"])/g,(_,prefix,relative,suffix)=>{
  const original=path.posix.normalize(path.posix.join(path.posix.dirname(from),relative)).replace(/\.js$/,'.ts');
  const destination=moves[original]||original;
  let newRelative=path.posix.relative(path.posix.dirname(to),destination).replace(/\.ts$/,'.js');
  if(!newRelative.startsWith('.'))newRelative='./'+newRelative;
  return prefix+newRelative+suffix;
 });
 fs.writeFileSync(next,source);
 let forward=path.posix.relative(path.posix.dirname(from),to).replace(/\.ts$/,'.js');if(!forward.startsWith('.'))forward='./'+forward;
 fs.writeFileSync(old,`/** Compatibility export for pre-MVC imports; implementation lives in its owning layer. */\nexport * from '${forward}';\n`);
}
// New modules import actual owners; old tests and integrations retain compatibility paths.
function walk(dir){for(const entry of fs.readdirSync(dir,{withFileTypes:true})){const full=path.join(dir,entry.name);if(entry.isDirectory())walk(full);else if(entry.name.endsWith('.ts')){
 const rel=path.relative(src,full).replaceAll('\\','/');if(moves[rel])continue;
 let text=fs.readFileSync(full,'utf8');text=text.replace(/(from\s+['"])(\.[^'"]+)(['"])/g,(_,prefix,relative,suffix)=>{
 const target=path.posix.normalize(path.posix.join(path.posix.dirname(rel),relative)).replace(/\.js$/,'.ts');
 if(!moves[target])return prefix+relative+suffix;
 let next=path.posix.relative(path.posix.dirname(rel),moves[target]).replace(/\.ts$/,'.js');if(!next.startsWith('.'))next='./'+next;
 return prefix+next+suffix;
 });fs.writeFileSync(full,text);
}}}
walk(src);
const traceFile=path.join(__dirname,'implementation-mapping.json'),trace=JSON.parse(fs.readFileSync(traceFile,'utf8'));
trace.sharedModuleMoves=Object.entries(moves).map(([from,to])=>({original:'backend/src/'+from,actual:'backend/src/'+to,compatibility:'backend/src/'+from}));
for(const op of trace.operations){const key=op.destination.replace(/^backend\/src\//,'');if(moves[key])op.destination='backend/src/'+moves[key];}
fs.writeFileSync(traceFile,JSON.stringify(trace,null,2)+'\n');
console.log('Placed 10 shared modules; preserved old import paths as compatibility re-exports.');
