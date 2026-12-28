// Local regression test. No production requests, no actual downloads or GA transport.
const fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),domain='https://alltheplugins.com';
const types={'.html':'text/html; charset=utf-8','.md':'text/plain; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.webp':'image/webp','.xml':'application/xml','.txt':'text/plain'};
const tabs=['overview','controls','install','changelog','license'];
const norm=s=>String(s||'').replace(/\s+/g,' ').trim();
async function run(){
 const source=await fs.readFile(path.join(root,'index.html'),'utf8');
 const map=JSON.parse(source.match(/const seoMetadata=Object\.freeze\((\{[^\n]+\})\);/)[1]);
 const slugs=Object.keys(map).sort();
 const baseline=process.env.ATP_SEO_BASELINE?execFileSync('git',['show',process.env.ATP_SEO_BASELINE+':index.html'],{cwd:root,maxBuffer:10e6}):null;
 const server=http.createServer(async(req,res)=>{
  try{
   const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
   if(pathname==='/baseline/'&&baseline){res.writeHead(200,{'Content-Type':types['.html']});return res.end(baseline);}
   let file=path.resolve(root,'.'+pathname);if(file!==root&&!file.startsWith(root+path.sep))throw Error('invalid');
   if(pathname.endsWith('/'))file=path.join(file,'index.html');
   if(pathname.startsWith('/baseline/'))file=path.join(root,pathname.slice('/baseline/'.length));
   const data=await fs.readFile(file);res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});res.end(data);
  }catch{res.writeHead(404);res.end('Not found');}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox']});
 const contexts=[];
 async function ctx(options={}){
  const c=await browser.newContext(options);contexts.push(c);
  await c.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
  return c;
 }
 async function ready(page){
  await page.waitForFunction(()=>!document.getElementById('atp-detail').hidden&&document.querySelector('#atp-download-files a.atp-file-link')&&!document.querySelector('#atp-panel-overview .atp-loading,#atp-panel-overview .atp-error')&&document.getElementById('atp-panel-overview').textContent.trim().length>25);
 }
 async function detail(page){
  return page.evaluate(()=>({
   name:document.querySelector('#plugin-title').textContent,deck:document.querySelector('.atp-detail-top p:not(.atp-eyebrow)').textContent,category:document.querySelector('.atp-specs dd').textContent,
   panels:[...document.querySelectorAll('#atp-detail [role=tabpanel]')].map(p=>p.textContent),
   links:[...document.querySelectorAll('#atp-download-files a.atp-file-link')].map(x=>[x.href,x.getAttribute('aria-label')]),
   specs:[...document.querySelectorAll('.atp-specs dd')].map(n=>n.textContent),
   selected:document.querySelector('#atp-detail [aria-selected=true]')?.dataset.tab,
   image:document.querySelector('.atp-detail-image img')?.getAttribute('src'),
   title:document.title,description:document.querySelector('meta[name=description]')?.content,canonical:document.querySelector('link[rel=canonical]')?.href,
   schema:document.querySelector('#atp-product-schema')?.textContent
  }));
 }
 const compare=(a,b)=>{for(const k of ['name','deck','category','panels','links','specs'])assert.deepEqual(a[k],b[k],k+' differs');};
 const errors=[];const watch=p=>p.on('pageerror',e=>errors.push(e.message));
 const results=[];
 try{
  const enabled=await ctx({viewport:{width:1280,height:850}}),nojs=await ctx({javaScriptEnabled:false,viewport:{width:1280,height:850}});
  const raw=await nojs.newPage(),live=await enabled.newPage(),old=await enabled.newPage();watch(live);watch(old);
  const sitemap=await (await fetch(origin+'/sitemap.xml')).text();
  const urls=[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
  assert.deepEqual(urls.sort(),[domain+'/',domain+'/changelog/',domain+'/about/',domain+'/contribute/',...slugs.map(s=>domain+'/plugins/'+s+'/')].sort());
  assert.match(await (await fetch(origin+'/robots.txt')).text(),/Sitemap: https:\/\/alltheplugins\.com\/sitemap\.xml/);
  assert.equal((await fetch(origin+'/plugins/not-a-real-plugin/')).status,404);
  assert.equal((await fetch(origin+'/plugins/not-found')).status,404);
  assert.equal((await fetch(origin+'/main/')).status,404);
  assert.match(await (await fetch(origin+'/report/')).text(),/<meta name="robots" content="noindex, nofollow">/);
  for(const name of ['about','contribute']){
   const location=origin+'/'+name+'/', canonical=domain+'/'+name+'/';
   const pageSelector='#atp-'+name+'-page';
   assert.equal((await raw.goto(location)).status(),200);
   assert(await raw.locator(pageSelector).isVisible());
   assert.equal(await raw.locator('#atp-home').isVisible(),false);
   const staticContent=await raw.locator(pageSelector).innerText();
   assert.equal(await raw.locator('link[rel=canonical]').getAttribute('href'),canonical);
   assert.equal(await raw.locator('meta[name=robots]').count(),0);
   assert.equal(await raw.locator('.atp-nav [data-page='+name+']').getAttribute('aria-current'),'page');
   assert.equal(await raw.locator('.atp-nav [data-page=home]').getAttribute('href'),'/');
   assert.equal(await raw.locator(pageSelector+' .atp-text-action').getAttribute('href'),'/');
   const title=await raw.title(),description=await raw.locator('meta[name=description]').getAttribute('content');
   assert(description&&description.length>25);
   assert.equal((await live.goto(location)).status(),200);
   await live.waitForFunction(()=>document.getElementById('atp-preview').dataset.catalogSource==='snapshot');
   assert.equal(await live.locator(pageSelector).innerText(),staticContent);
   assert.equal(await live.title(),title);
   assert.equal(await live.locator('link[rel=canonical]').getAttribute('href'),canonical);
   assert.equal(await live.locator('meta[name=description]').getAttribute('content'),description);
   await live.goto(origin+'/?utm_source=atp_test#/'+name);
   await live.waitForURL(location+'?utm_source=atp_test');
   assert.equal(await live.locator(pageSelector).innerText(),staticContent);
   await live.locator('.atp-nav [data-page=home]').click();assert.equal(live.url(),origin+'/');
   await live.locator('.atp-nav [data-page='+name+']').click();assert.equal(live.url(),location);
   assert.equal(await live.locator(pageSelector).innerText(),staticContent);
  }

  await live.goto(origin+'/');
  await live.waitForFunction(()=>document.querySelectorAll('#atp-grid a.atp-plugin').length>0);
  const allLinks=await live.locator('#atp-grid a.atp-plugin').evaluateAll(nodes=>nodes.map(a=>a.getAttribute('href')));
  assert.deepEqual(allLinks.sort(),slugs.map(s=>'/plugins/'+s+'/').sort());
  assert.equal(await live.locator('#atp-grid a.atp-plugin:visible').count(),12);
  const usedTitles=new Set(),usedDesc=new Set();
  for(const slug of slugs){
   const url=origin+'/plugins/'+slug+'/',canonical=domain+'/plugins/'+slug+'/';
   // Browser with JavaScript disabled: raw HTML is directly useful, not a shell.
   const response=await raw.goto(url);assert.equal(response.status(),200,slug);
   assert.equal(await raw.locator('#atp-detail').isVisible(),true);assert.equal(await raw.locator('#atp-home').isVisible(),false);
   const staticDetail=await detail(raw);
   assert.equal(staticDetail.canonical,canonical);assert.equal(staticDetail.title,map[slug][0]+' | All the Plugins');assert.equal(staticDetail.description,map[slug][1]);
   assert(!usedTitles.has(staticDetail.title));usedTitles.add(staticDetail.title);assert(!usedDesc.has(staticDetail.description));usedDesc.add(staticDetail.description);
   const schema=JSON.parse(staticDetail.schema);assert.equal(schema.url,canonical);assert.equal(schema.offers.price,0);
   assert(staticDetail.panels[0].trim().length>25&&staticDetail.links.length>=2);
   assert(staticDetail.links.every(([href,label])=>{const u=new URL(href);return u.protocol==='https:'&&['github.com','raw.githubusercontent.com'].includes(u.hostname)&&/^\/alltheplugins\/all-the-plugins\//i.test(u.pathname)&&label&&/download/i.test(label);}),slug+' has invalid package target or label');
   assert(staticDetail.links.some(([,label])=>/Windows/i.test(label))&&staticDetail.links.some(([,label])=>/Mac/i.test(label)),slug+' missing platform package');
   assert.equal(await raw.locator('[data-beta-notice]').isVisible(),false,slug+' regular release exposed beta copy');
   assert.equal(await raw.locator('[data-release-status]').isVisible(),false,slug+' regular release exposed beta badge');
   assert.equal((await fetch(origin+'/assets/seo-images/'+slug+'.png')).status,200);
   // Existing frozen baseline comparison, if explicitly supplied.
   if(baseline){await old.goto(origin+'/baseline/#/plugins/'+slug);await ready(old);compare(staticDetail,await detail(old));}
   // Direct clean URL rehydrates actual existing UI, retains exact content/download links.
   assert.equal((await live.goto(url)).status(),200);await ready(live);
   await live.waitForFunction(()=>window.ATPAnalytics!==undefined);
   const hydrated=await detail(live);compare(hydrated,staticDetail);
   assert.equal(hydrated.canonical,canonical);assert.equal(hydrated.title,staticDetail.title);
   assert.equal(await live.locator('[data-beta-notice]').isVisible(),false,slug+' hydrated regular release exposed beta copy');
   for(const tab of tabs){
    await live.locator('#atp-detail [data-tab="'+tab+'"]').click();
    const expected=url+(tab==='overview'?'':'#'+tab);
    assert.equal(live.url(),expected);assert.equal((await detail(live)).selected,tab);assert.equal((await detail(live)).canonical,canonical);
   }
   // Every old nested hash is still a valid landing URL, including previous newsletters.
   for(const tab of tabs){
    await live.goto(origin+'/#/plugins/'+slug+(tab==='overview'?'':'/'+tab));await ready(live);
    assert.equal(live.url(),url+(tab==='overview'?'':'#'+tab));
    assert.equal((await detail(live)).selected,tab);
    compare(await detail(live),staticDetail);
   }
   results.push({slug,visibleDownloads:staticDetail.links.length,rawHTML:true,cleanHydration:true,legacyTabs:5});console.error('SEO browser QA PASS: '+slug);
  }
  // The "All plugins" and category links work from direct landing pages, with filter state retained.
  await live.goto(origin+'/plugins/fabulous-eq/');await ready(live);
  await live.locator('[data-detail-category]').click();assert.equal(live.url(),origin+'/');
  assert.equal(await live.locator('#atp-type').inputValue(),'EQ');
  await live.locator('a.atp-plugin[href="/plugins/fabulous-eq/"]').click();await ready(live);assert.equal(live.url(),origin+'/plugins/fabulous-eq/');
  await live.goBack();await live.waitForFunction(()=>!document.getElementById('atp-home').hidden);assert.equal(live.url(),origin+'/');
  await live.goForward();await ready(live);assert.equal(live.url(),origin+'/plugins/fabulous-eq/');
  // A preexisting tagged newsletter link is normalized while retaining query.
  await live.goto(origin+'/?utm_source=atp_test#/plugins/smooth-e/controls');await ready(live);
  assert.equal(live.url(),origin+'/plugins/smooth-e/?utm_source=atp_test#controls');
  // No-JS static and hydrated mobile layouts are usable for the three campaign products.
  const mobile=await ctx({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const mp=await mobile.newPage();watch(mp);
  for(const slug of ['fabulous-eq','smooth-e','plate','grand']){
   await mp.goto(origin+'/plugins/'+slug+'/');await ready(mp);
   const sizes=await mp.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,heading:document.querySelector('#plugin-title').getBoundingClientRect().width,downloads:document.querySelector('#atp-download-files').getBoundingClientRect().width}));
   assert(sizes.scroll<=sizes.width+2&&sizes.heading<=sizes.width&&sizes.downloads<=sizes.width,slug+' mobile overflow '+JSON.stringify(sizes));
  }
  for(const name of ['about','contribute']){
   await mp.goto(origin+'/'+name+'/');
   await mp.waitForFunction(name=>!document.getElementById('atp-'+name+'-page').hidden,name);
   assert(await mp.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),name+' mobile overflow');
  }
  // Keep all GA4 network calls local/mocked, test exact historical event identity and dedupe.
  const ga=await browser.newContext();contexts.push(ga);
  await ga.route('**/*',async r=>{
   const url=r.request().url();
   if(url.startsWith(domain+'/')){
    const pathname=new URL(url).pathname;
    const file=path.resolve(root,'.'+(pathname.endsWith('/')?pathname+'index.html':pathname));
    try{return r.fulfill({status:200,body:await fs.readFile(file),contentType:types[path.extname(file)]||'application/octet-stream'});}catch{return r.fulfill({status:404,body:'Not found'});}
   }
   if(url.startsWith('https://www.googletagmanager.com/gtag/js'))return r.fulfill({status:200,contentType:'text/javascript',body:'/* deliberately no transport */'});
   return r.abort();
  });
  const gp=await ga.newPage();watch(gp);
  await gp.goto(domain+'/');
  await gp.waitForFunction(()=>window.dataLayer?.length>0);
  const gaEvents=()=>gp.evaluate(()=>window.dataLayer.filter(x=>x[0]==='event').map(x=>({name:x[1],params:x[2]})));
  await gp.locator('a.atp-plugin[href="/plugins/fabulous-eq/"]').click();await ready(gp);
  await gp.locator('[data-tab="controls"]').click();
  await gp.locator('[data-tab="overview"]').click();
  await gp.locator('#atp-download-files a.atp-file-link').first().click();
  assert.equal(await gp.locator('#atp-support-dialog').isVisible(),true);
  assert.equal((await gaEvents()).filter(e=>e.name==='plugin_download').length,0,'support prompt must not count as download');
  await gp.locator('#atp-support-free-slot a').click(); // outbound blocked by context
  const events=await gaEvents(),views=events.filter(e=>e.name==='page_view'),downloads=events.filter(e=>e.name==='plugin_download');
  assert.equal(views.length,2);assert.equal(views[0].params.page_location,domain+'/#/');assert.equal(views[1].params.page_location,domain+'/#/plugins/fabulous-eq');
  assert.equal(downloads.length,1);assert.equal(downloads[0].params.plugin_id,'ATP-FABULOUS-EQ');assert.equal(downloads[0].params.plugin_name,'Fabulous EQ');assert.equal(downloads[0].params.plugin_platform,'Windows');assert.equal(downloads[0].params.plugin_format,'VST3');assert.equal(downloads[0].params.download_count,1);assert.equal(downloads[0].params.page_location,domain+'/#/plugins/fabulous-eq');
  assert.equal(errors.length,0,errors.join('\n'));
  console.log(JSON.stringify({products:results.length,baselineCompared:!!baseline,legacyRoutes:results.length*5,staticNoJsPages:results.length,cleanRehydratedPages:results.length,sitemapUrls:urls.length,mobilePages:4,analytics:{views:views.length,downloadEvents:downloads.length,legacyDimensions:true},localPageErrors:errors.length,results},null,2));
 }finally{for(const c of contexts)await c.close();await browser.close();await new Promise(r=>server.close(r));}
}
run().catch(e=>{console.error(e);process.exit(1);});
