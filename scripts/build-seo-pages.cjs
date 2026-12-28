// Generate actual crawlable, no-JavaScript product HTML from the released site app.
// Use: npm install --no-save playwright && npx playwright install chromium
// Run from checkout: node scripts/build-seo-pages.cjs
// Optional: CHROMIUM_EXECUTABLE=/usr/bin/chromium (existing Chromium).
// No requests to external hosts; render the existing approved release snapshot.
const fs=require('node:fs/promises');
const path=require('node:path');
const http=require('node:http');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const domain='https://alltheplugins.com';
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.webp':'image/webp','.md':'text/plain; charset=utf-8','.json':'application/json','.xml':'application/xml; charset=utf-8','.txt':'text/plain; charset=utf-8'};
const escape=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
async function serve(){
 const server=http.createServer(async(req,res)=>{
  try{
   const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
   let file=path.resolve(root,'.'+pathname);
   if(file!==root&&!file.startsWith(root+path.sep))throw new Error('invalid path');
   if(pathname.endsWith('/'))file=path.join(file,'index.html');
   const content=await fs.readFile(file);
   res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'});res.end(content);
  }catch{res.writeHead(404,{'Content-Type':'text/plain'});res.end('Not found');}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 return {server,origin:'http://127.0.0.1:'+server.address().port};
}
async function main(){
 const source=await fs.readFile(path.join(root,'index.html'),'utf8');
 const metaMatch=source.match(/const seoMetadata=Object\.freeze\((\{[^\n]+\})\);/);
 assert(metaMatch,'missing reviewed metadata map');
 const metadata=JSON.parse(metaMatch[1]);
 const slugs=Object.keys(metadata).sort();
 const scripts=[...source.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
 const data={};const app=[];
 for(const [,attrs,body] of scripts){
  if(attrs.includes('application/json')){
   const id=attrs.match(/\bid="([^"]+)"/)?.[1];assert(id);JSON.parse(body);data[id]=body;
  }else app.push(body);
 }
 assert.deepEqual(Object.keys(data).sort(),['plugin-activity','release-data']);
 assert(app.length>=4,'app scripts missing');
 const shell=source.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'')
  .replace('</body>','<script src="/assets/seo-catalog-data.js"></script>\n<script src="/assets/seo-app.js"></script>\n</body>');
 assert(shell.includes('/assets/seo-app.js'),'missing external application script');
 const {server,origin}=await serve();
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox']});
 const context=await browser.newContext({viewport:{width:1280,height:800}});
 await context.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
 const page=await context.newPage();
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const rows=[];
 try{
  await page.goto(origin+'/');
  await page.waitForFunction(()=>document.querySelectorAll('#atp-grid a.atp-plugin').length>0);
  const catalog=await page.locator('#atp-grid a.atp-plugin').evaluateAll(cards=>cards.map(a=>({href:a.getAttribute('href'),category:a.dataset.category,name:a.querySelector('h3')?.textContent})));
  assert.deepEqual(catalog.map(x=>x.href).sort(),slugs.map(s=>'/plugins/'+s+'/').sort(),'SEO pages must match exact released snapshot catalog');
  for(const slug of slugs){
   const canonical=domain+'/plugins/'+slug+'/';
   await page.goto(origin+'/#/plugins/'+slug);
   await page.waitForFunction(()=>{const p=document.getElementById('atp-panel-overview');return p&&p.textContent.trim().length>25&&!p.querySelector('.atp-loading,.atp-error')&&document.querySelector('#atp-download-files a.atp-file-link');});
   const result=await page.evaluate(()=>{
    const main=document.getElementById('atp-detail').cloneNode(true),img=main.querySelector('.atp-detail-image img');
    const screenshot=img.getAttribute('src');
    const name=main.querySelector('#plugin-title').textContent;
    const slug=location.pathname.split('/').filter(Boolean)[1];
    img.setAttribute('src','/assets/seo-images/'+slug+'.png');
    return {main:main.outerHTML,name,screenshot,heading:main.querySelector('#plugin-title').textContent,
     category:main.querySelector('.atp-specs dd').textContent,overview:main.querySelector('#atp-panel-overview').textContent.trim(),
     files:[...main.querySelectorAll('#atp-download-files a.atp-file-link')].map(a=>a.getAttribute('href')),
     title:document.title,description:document.querySelector('meta[name=description]').content,canonical:document.querySelector('link[rel=canonical]').href,
     image:document.querySelector('meta[property="og:image"]').content,schema:document.getElementById('atp-product-schema').textContent,
     path:location.pathname};
   });
   assert.equal(result.path,'/plugins/'+slug+'/');assert.equal(result.canonical,canonical);
   assert.equal(result.title,metadata[slug][0]+' | All the Plugins');assert.equal(result.description,metadata[slug][1]);
   assert(result.files.length>=2,slug+' missing platform links');assert(result.files.every(u=>/^https:\/\//.test(u)));
   let png;
   if(result.screenshot?.startsWith('data:image/png;base64,'))png=Buffer.from(result.screenshot.split(',')[1],'base64');
   else if(result.screenshot?.startsWith('/screenshots/'))png=await fs.readFile(path.join(root,result.screenshot.slice(1)));
   else throw new Error(slug+' unexpectedly has no frozen screenshot: '+result.screenshot);
   assert(png.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')),slug+' invalid PNG');
   await fs.mkdir(path.join(root,'assets/seo-images'),{recursive:true});
   await fs.writeFile(path.join(root,'assets/seo-images',slug+'.png'),png);
   const html=shell.replace('<main id="atp-home">','<main id="atp-home" hidden>')
    .replace(/<main id="atp-detail" hidden>[\s\S]*?<\/main>/,()=>result.main)
    .replace(/<title>[^<]*<\/title>/,()=>'<title>'+escape(result.title)+'</title>')
    .replace(/<meta name="description" content="[^"]*">/,()=>'<meta name="description" content="'+escape(result.description)+'">')
    .replace(/<meta property="og:title" content="[^"]*">/,()=>'<meta property="og:title" content="'+escape(result.title)+'">')
    .replace(/<meta property="og:description" content="[^"]*">/,()=>'<meta property="og:description" content="'+escape(result.description)+'">')
    .replace(/<meta property="og:url" content="[^"]*">/,()=>'<meta property="og:url" content="'+canonical+'">\n<meta property="og:image" content="'+escape(result.image)+'">')
    .replace(/<link rel="canonical" href="[^"]*">/,()=>'<link rel="canonical" href="'+canonical+'">')
    .replace('</head>',()=>'<script id="atp-product-schema" type="application/ld+json">'+result.schema.replaceAll('<','\\u003c')+'</script>\n</head>');
   assert(html.includes('<main id="atp-detail">')||/<main id="atp-detail"[^>]*>/.test(html));
   assert(!html.includes('<main id="atp-detail" hidden>'),slug+' hidden static detail');
   const dir=path.join(root,'plugins',slug);await fs.mkdir(dir,{recursive:true});await fs.writeFile(path.join(dir,'index.html'),html);
   rows.push({slug,name:result.name,category:result.category,title:result.title,description:result.description,files:result.files.length,overviewChars:result.overview.length});
  }
  // Existing public About/Contribute views also need real, crawlable entry points.
  for(const name of ['about','contribute']){
   const canonical=domain+'/'+name+'/';
   await page.goto(origin+'/#/'+name);
   await page.waitForFunction(name=>!document.getElementById('atp-'+name+'-page').hidden,name);
   const result=await page.evaluate(name=>({main:document.getElementById('atp-'+name+'-page').outerHTML,nav:document.querySelector('.atp-nav').outerHTML,title:document.title,description:document.querySelector('meta[name=description]').content,canonical:document.querySelector('link[rel=canonical]').href,path:location.pathname}),name);
   assert.equal(result.path,'/'+name+'/');assert.equal(result.canonical,canonical);
   const html=shell.replace('<main id="atp-home">','<main id="atp-home" hidden>')
    .replace(new RegExp('<main id="atp-'+name+'-page" hidden>[\\s\\S]*?<\\/main>'),()=>result.main)
    .replace(/<nav class="atp-nav"[^>]*>[\s\S]*?<\/nav>/,()=>result.nav)
    .replace(/<title>[^<]*<\/title>/,()=>'<title>'+escape(result.title)+'</title>')
    .replace(/<meta name="description" content="[^"]*">/,()=>'<meta name="description" content="'+escape(result.description)+'">')
    .replace(/<meta property="og:title" content="[^"]*">/,()=>'<meta property="og:title" content="'+escape(result.title)+'">')
    .replace(/<meta property="og:description" content="[^"]*">/,()=>'<meta property="og:description" content="'+escape(result.description)+'">')
    .replace(/<meta property="og:url" content="[^"]*">/,()=>'<meta property="og:url" content="'+canonical+'">')
    .replace(/<link rel="canonical" href="[^"]*">/,()=>'<link rel="canonical" href="'+canonical+'">');
   assert(!html.includes('<main id="atp-'+name+'-page" hidden>'));
   const dir=path.join(root,name);await fs.mkdir(dir,{recursive:true});await fs.writeFile(path.join(dir,'index.html'),html);
  }
  assert.equal(errors.length,0,errors.join('\n'));
  // One external bootstrap and shared app avoid duplicating the 3.7 MB snapshot on each product page.
  await fs.writeFile(path.join(root,'assets/seo-catalog-data.js'),"// Generated by scripts/build-seo-pages.cjs. Do not hand-edit.\nfor(const [id,body] of Object.entries("+JSON.stringify(data)+")){const script=document.createElement('script');script.id=id;script.type='application/json';script.textContent=body;document.body.append(script);}\n");
  await fs.writeFile(path.join(root,'assets/seo-app.js'),'// Generated by scripts/build-seo-pages.cjs. Do not hand-edit.\n'+app.join('\n;\n'));
  await fs.writeFile(path.join(root,'robots.txt'),'User-agent: *\nAllow: /\nSitemap: '+domain+'/sitemap.xml\n');
  const urls=[domain+'/',...slugs.map(s=>domain+'/plugins/'+s+'/'),domain+'/changelog/',domain+'/about/',domain+'/contribute/'];
  await fs.writeFile(path.join(root,'sitemap.xml'),'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+urls.map(u=>'  <url><loc>'+escape(u)+'</loc></url>').join('\n')+'\n</urlset>\n');
  console.log(JSON.stringify({catalogCount:catalog.length,generatedCount:rows.length,rows},null,2));
 }finally{await context.close();await browser.close();await new Promise(resolve=>server.close(resolve));}
}
main().catch(e=>{console.error(e);process.exit(1);});
