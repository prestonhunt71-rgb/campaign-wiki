import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {fileURLToPath,pathToFileURL} from 'node:url';
const {chromium}=await import(process.env.CW_PLAYWRIGHT_MODULE?pathToFileURL(process.env.CW_PLAYWRIGHT_MODULE).href:'playwright');
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const server=http.createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://localhost');
  if(url.pathname==='/'){res.setHeader('Content-Type','text/html');res.end('<html><head><link rel="stylesheet" href="/styles/campaign-wiki.css"></head><body><div id="fixture"></div></body></html>');return;}
  const relative=decodeURIComponent(url.pathname).replace(/^\/modules\/campaign-wiki\//,'').replace(/^\//,'');
  const target=path.resolve(root,relative);if(!target.startsWith(root+path.sep))throw Error('Outside root');
  let content=await fs.readFile(target);
  if(relative==='scripts/campaign-wiki.js')content=Buffer.concat([content,Buffer.from('\nexport {articleHtml,articleForm,setupParentPicker};')]);
  res.setHeader('Content-Type',target.endsWith('.js')?'text/javascript':target.endsWith('.css')?'text/css':target.endsWith('.png')?'image/png':'text/plain');res.end(content);
 }catch{res.statusCode=404;res.end('Not found');}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
try{
 browser=await chromium.launch({channel:process.env.CW_BROWSER_CHANNEL||'chrome',headless:true});
 const page=await browser.newPage({viewport:{width:1100,height:1000},hasTouch:true});
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto(`http://127.0.0.1:${server.address().port}`);
 await page.evaluate(async()=>{
  window.core=await import('/scripts/unified-core.js');window.maps=await import('/scripts/district-location-map.js');window.editor=await import('/scripts/map-location-editor.js');
  const ids=await import('/data/delta-city-article-ids.js');
  window.db=core.emptyUnifiedDatabase('browser');
  window.city=core.putArticle(db,{id:ids.deltaCityArticleId,title:'Delta City',parentIds:['root:places'],visibility:'always-public'});
  window.parent=core.putArticle(db,{id:ids.districtArticleIds['district-01-downtown'],title:'Downtown',parentIds:[city.id]});
  window.other=core.putArticle(db,{id:ids.districtArticleIds['district-03-racine'],title:'Racine',parentIds:[city.id]});
  window.child=core.putArticle(db,{id:'museum',title:'Museum',text:'Keep this prose exactly.',parentIds:[parent.id],mapLocation:{x:520,y:800,parentId:parent.id}});
  window.secret=core.putArticle(db,{id:'secret',title:'Secret Base',parentIds:[parent.id],visibility:'always-gm',mapLocation:{x:525,y:810,parentId:parent.id}});
  window.Application=class {};window.FormApplication=class {};window.Hooks={once(){},on(){}};
  window.foundry={utils:{deepClone:value=>structuredClone(value)}};window.game={user:{isGM:true},world:{id:'browser'},settings:{get(_m,key){return key==='databaseV3'?db:undefined;}}};
  window.integration=await import('/scripts/campaign-wiki.js');
  window.renderMap=()=>{
   fixture.innerHTML=`<div class="campaign-wiki"><div style="width:300px">${maps.districtLocationMapHtml(parent,core.visibleArticles(db,true))}</div></div>`;
   window.opened=null;maps.activateDistrictPins(fixture,id=>window.opened=id);
  };
  window.renderPicker=()=>{
   fixture.innerHTML=`<form class="cw-coordinate-picker" style="width:min(650px,95%)">${maps.districtMapSvg(parent,{picker:true})}<input name="selectedLocation"><p data-point-status></p></form>`;
   editor.activateLocationPicker(fixture,parent,child.mapLocation);
  };
 });

 await page.evaluate(async()=>{
  window.cityMap=await import('/scripts/delta-city-map.js');
  core.putArticle(db,{id:'region',title:'Region',parentIds:['root:places']});
  city.title='Delta City — 1937';city.parentIds=['region'];city.image='modules/campaign-wiki/assets/delta-city-finalmap.png';
  window.before=JSON.stringify(db);
  window.renderCity=()=>{fixture.innerHTML='<div class="campaign-wiki">'+integration.articleHtml(db,city,null,new Set(),false)+'</div>';cityMap.activateDeltaCityMap(fixture,id=>window.opened=id);};
  renderCity();
 });
 for(const width of [1100,768,390])for(const zoom of [1,1.25]){
  await page.setViewportSize({width,height:1100});
  await page.evaluate(zoom=>{document.body.style.zoom=zoom;renderCity();},zoom);
  assert.equal(await page.locator('.cw-delta-map polygon').count(),28);
  assert.equal(await page.locator('.cw-article-artwork').count(),0,'city must not render the magnifying-glass image button');
  assert.equal(await page.locator('.cw-delta-map .cw-map-pin').count(),0);
  const polygon=page.locator('[data-district="district-09-victoria-place"]');
  await polygon.scrollIntoViewIfNeeded();
  const position=await polygon.evaluate(el=>{const p=el.ownerSVGElement.createSVGPoint();p.x=750;p.y=90;const q=p.matrixTransform(el.getScreenCTM());return {x:q.x,y:q.y};});
  await page.mouse.move(position.x,position.y);
  assert.equal(await polygon.evaluate(el=>getComputedStyle(el).fill),'rgba(30, 110, 255, 0.38)');
  assert.equal(await page.locator('.cw-delta-tooltip').innerText(),'Victoria Place');
  await page.mouse.move(0,0);
  assert.ok(['rgba(255, 255, 255, 0)','rgba(255, 255, 255, 0.001)'].includes(await polygon.evaluate(el=>getComputedStyle(el).fill)));
  await polygon.focus();
  assert.equal(await polygon.evaluate(el=>getComputedStyle(el).fill),'rgba(30, 110, 255, 0.38)');
 }
 assert.equal(await page.evaluate(()=>before===JSON.stringify(db)),true,'no Article data changes');
 assert.deepEqual(errors,[]);
 console.log('City hover checks passed at three widths and two scales: renamed/reparented Article renders all 28 districts, no image zoom button, blue hover/focus, tooltips, no pins and no data changes.');
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
