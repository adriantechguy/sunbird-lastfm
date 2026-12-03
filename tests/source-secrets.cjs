// SPDX-License-Identifier: GPL-3.0-or-later
// Narrow, offline source screen. Never print matched values.
const fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..');
const sources=[path.join(root,'lastfm-rich-presence.js')];
function walk(dir){for(const ent of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,ent.name);if(ent.isDirectory())walk(p);else if(ent.isFile()&&ent.name.endsWith('.js'))sources.push(p);}}
walk(path.join(root,'archive'));
const publicHex=new Set(['2a96cbd8b46e442fc41c2b86b821562f']);
const checks=[
 ['possible 32-character API key',/\b[a-f0-9]{32}\b/gi,x=>!publicHex.has(x.toLowerCase())],
 ['possible authentication token',/\b(?:mfa\.[\w-]{30,}|[\w-]{20,30}\.[\w-]{6}\.[\w-]{25,}|gh[pousr]_[A-Za-z0-9_]{20,}|github_pat_[\w]{30,}|sk-[\w-]{20,}|AKIA[A-Z0-9]{16})\b/g],
 ['private-key marker',/-----BEGIN [^-]*PRIVATE KEY-----/g],
 ['possible authorization header',/\b(?:Bearer|Basic)\s+[A-Za-z0-9+/_=-]{20,}/g],
 ['personal filesystem path',/(?:[A-Z]:\\Users\\|\/Users\/|\/home\/)[^\s"']+/g]
];
let failures=0;
for(const file of sources){
 const s=fs.readFileSync(file,'utf8');
 for(const [label,pattern,filter] of checks){
   const matches=(s.match(pattern)||[]).filter(x=>!filter||filter(x));
   if(matches.length){console.error(path.relative(root,file)+': '+label+' ('+matches.length+' candidate matches; values withheld)');failures++;}
 }
}
if(failures){console.error('Source screen failed; review locally without posting possible secrets.');process.exitCode=1;}
else console.log('Source credential-pattern screen passed for '+sources.length+' published plugin files.');
