const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const {execFileSync}=require('node:child_process');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const args=process.argv.slice(2);
const prepare=args.includes('--prepare');
const at=args.indexOf('--catalog');
assert(at>=0 && args[at+1] && !args[at+1].startsWith('--'),'Supply --catalog <path to exact candidate release-repository README.md>');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const hash=b=>createHash('sha256').update(b).digest('hex');
const sorted=a=>[...a].sort();
const equal=(a,b,why)=>assert.deepEqual(sorted(a),sorted(b),why);
const source=read('index.html');
const metadata=JSON.parse(source.match(/const seoMetadata=Object\.freeze\((\{[^\n]+\})\);/)[1]);
const slugs=Object.keys(metadata);
assert(slugs.every(s=>/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s)));
assert(slugs.every(s=>metadata[s].length===2&&metadata[s].every(x=>typeof x==='string'&&x.trim())));
const catalog=fs.readFileSync(path.resolve(args[at+1]),'utf8');
const section=catalog.replace(/\r/g,'').split(/^# Downloads\s*$/m)[1]?.split(/^# /m)[0];
assert(section,'Release index must have a Downloads section');
const entries=[...section.matchAll(/^\|\s*\[[^\]]+\]\(ATP-([A-Z0-9-]+)\.md\)\s*\|/gm)].map(m=>m[1].toLowerCase());
assert(entries.length,'No public release rows found');
assert.equal(entries.length,new Set(entries).size,'Duplicate release index rows');
const websiteOnly=fs.readdirSync(root).filter(f=>/^ATP-[A-Z0-9-]+\.md$/.test(f)).map(f=>f.slice(4,-3).toLowerCase());
equal(slugs,new Set([...entries,...websiteOnly]),'Public release index + website-owned product docs must match metadata exactly. Add approved snapshot/metadata for new products; do not add draft-only docs.');
const established='808 cleanup demon-love double-trouble drivecomp fetslap finish g-plus-plus plate redux-axx redux-compressor redux-equalizer redux-vox smooth-e tiny-toaster tubular-cl-1b ultratap vocal-intensity'.split(' ');
const manifestDir=path.join(root,'updates/v1');
const files=fs.readdirSync(manifestDir).filter(x=>x.endsWith('.json'));
for(const s of established) assert(files.includes(s+'.json'),'Existing Check for Updates endpoint removed: '+s);
const keys=['windows/vst3/x86_64','macos/au/arm64','macos/au/x86_64','macos/vst3/arm64','macos/vst3/x86_64'];
const triplet=v=>Array.isArray(v)&&v.length===3&&v.every(x=>Number.isSafeInteger(x)&&x>=0);
for(const f of files){
 const slug=f.slice(0,-5),j=JSON.parse(read('updates/v1/'+f));
 assert.equal(j.schema,1,f+' schema'); assert.equal(j.product,slug,f+' product');
 assert(slugs.includes(slug),f+' no public product');
 assert(Array.isArray(j.releases)&&j.releases.length>0,f+' releases');
 const records=j.releases.map(r=>{assert(triplet(r.version)&&triplet(r.min_os)&&Number.isSafeInteger(r.sequence)&&r.sequence>=0&&typeof r.channel==='string'&&r.channel.length,f+' invalid record');return [r.os,r.format,r.arch].join('/');});
 assert.equal(new Set(records).size,records.length,f+' duplicate platform');
 assert(records.every(k=>keys.includes(k)),f+' unsupported platform/format/architecture');
 if(established.includes(slug)) equal(records,keys,f+' missing existing platform');
}
const expected=['robots.txt','sitemap.xml','assets/seo-app.js','assets/seo-catalog-data.js',...slugs.flatMap(s=>['plugins/'+s+'/index.html','assets/seo-images/'+s+'.png'])];
function snapshot(){
 const out={};
 for(const p of expected) if(fs.existsSync(path.join(root,p))) out[p]=hash(fs.readFileSync(path.join(root,p)));
 return out;
}
function noOrphans(){
 const folders=fs.readdirSync(path.join(root,'plugins'),{withFileTypes:true}).filter(x=>x.isDirectory()).map(x=>x.name);
 equal(folders,slugs,'Unexpected or missing generated product directories');
 const images=fs.readdirSync(path.join(root,'assets/seo-images')).filter(x=>x.endsWith('.png')).map(x=>x.slice(0,-4));
 equal(images,slugs,'Unexpected or missing generated screenshots');
}
const before=snapshot();
function run(script){execFileSync(process.execPath,[path.join(root,'scripts',script)],{cwd:root,stdio:'inherit'});}
run('build-seo-pages.cjs');
noOrphans();
const built=snapshot();
assert.equal(Object.keys(built).length,expected.length,'Missing generated artifacts');
if(!prepare)assert.deepEqual(before,built,'Generated pages are stale. Run seo:prepare, review the generated diff and commit the exact outputs.');
run('build-seo-pages.cjs');
assert.deepEqual(snapshot(),built,'Non-reproducible generated artifacts');
run('check-seo-pages.cjs');
console.log('ATP SEO RELEASE GATE PASS: '+slugs.length+' products, '+(slugs.length+2)+' sitemap URLs, '+files.length+' update manifests, '+expected.length+' reproducible generated artifacts, release README SHA256 '+hash(Buffer.from(catalog)));
