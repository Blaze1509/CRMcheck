const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..'),backend=path.join(root,'backend'),ts=require(path.join(backend,'node_modules/typescript'));
const config=ts.readConfigFile(path.join(backend,'tsconfig.json'),ts.sys.readFile);
const project=ts.parseJsonConfigFileContent(config.config,ts.sys,backend);
const versions=new Map();
const host={getScriptFileNames:()=>project.fileNames,getScriptVersion:f=>String(versions.get(f)||0),getScriptSnapshot:f=>ts.sys.fileExists(f)?ts.ScriptSnapshot.fromString(ts.sys.readFile(f)):undefined,getCurrentDirectory:()=>backend,getCompilationSettings:()=>project.options,getDefaultLibFileName:o=>ts.getDefaultLibFilePath(o),fileExists:ts.sys.fileExists,readFile:ts.sys.readFile,readDirectory:ts.sys.readDirectory};
const language=ts.createLanguageService(host);
const apply=(file,edits)=>{let text=fs.readFileSync(file,'utf8');for(const e of [...edits].sort((a,b)=>b.span.start-a.span.start))text=text.slice(0,e.span.start)+e.newText+text.slice(e.span.start+e.span.length);fs.writeFileSync(file,text);versions.set(file,(versions.get(file)||0)+1);};
const existing=new Set(['src/utils/accountVerification.ts','src/utils/authorization.ts','src/utils/databaseConnection.ts','src/utils/httpError.ts','src/utils/keepAlive.ts','src/utils/progressiveLimiter.ts','src/utils/queryFilters.ts','src/utils/sessionAuth.ts','src/utils/transaction.ts','src/services/interactions.ts','src/services/customerHistory.ts','src/services/reportQueries.ts']);
for(const file of project.fileNames){const rel=path.relative(backend,file).replaceAll('\\','/');if(existing.has(rel)||rel==='src/index.ts')continue;for(const change of language.organizeImports({type:'file',fileName:file},{},{}))apply(change.fileName,change.textChanges);apply(file,language.getFormattingEditsForDocument(file,{indentSize:4,tabSize:4,convertTabsToSpaces:true,newLineCharacter:'\n',insertSpaceAfterCommaDelimiter:true,insertSpaceAfterKeywordsInControlFlowStatements:true,insertSpaceBeforeAndAfterBinaryOperators:true}));}
console.log('Organized imports and formatted newly extracted modules.');
