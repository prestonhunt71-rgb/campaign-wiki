import test from 'node:test';
import assert from 'node:assert/strict';
import {deltaCityMapHtml,isDeltaCityArticle,districtArticleIds} from '../scripts/delta-city-map.js';
import {deltaCityMap} from '../data/delta-city-districts.js';
import {districtArticleIds as stableDistrictArticleIds} from '../data/delta-city-article-ids.js';
test('map selection is restricted to the existing direct Places article',()=>{
 assert.equal(isDeltaCityArticle({title:'Delta City',parentIds:['root:places']}),true);
 assert.equal(isDeltaCityArticle({title:'Delta City',parentIds:['root:people']}),false);
 assert.equal(isDeltaCityArticle({title:'Other',parentIds:['root:places']}),false);
});
test('rendering preserves records and links only unambiguous visible district articles',()=>{
 const records=[{id:'downtown',title:'Downtown',parentIds:['city']},{id:'a',title:'Racine'},{id:'b',title:'Racine'}];
 const before=JSON.stringify(records),html=deltaCityMapHtml(records);
 assert.equal(JSON.stringify(records),before);
 assert.equal((html.match(/<polygon /g)||[]).length,28);
 assert.match(html,/data-article-id="downtown"/);
 assert.doesNotMatch(html,/data-article-id="[ab]"/);
 assert.equal(Object.keys(districtArticleIds).length,28);
 for(const district of deltaCityMap.districts)assert.ok(html.includes(`points="${district.points.map(p=>p.join(',')).join(' ')}"`));
});

test('Skid Row begins at the Bowery southern street boundary',()=>{
 const skid=deltaCityMap.districts.find(d=>d.name==='Skid Row');
 assert.deepEqual(skid.points[0],[247.43,970]);
 assert.deepEqual(skid.points.at(-1),[342.53,969.63]);
 assert.ok(skid.points.every(([,y])=>y>=969.63));
 const html=deltaCityMapHtml([{id:'bowery',title:'The Bowery'}]);
 assert.match(html,/aria-label="The Bowery" data-district="district-12-the-bowery" data-name="The Bowery" data-article-id="bowery"/);
});

test('the canonical Delta City article keeps the interactive map after renaming or reparenting',async()=>{
 const {deltaCityArticleId}=await import('../data/delta-city-article-ids.js');
 for(const article of [
  {id:deltaCityArticleId,title:'Delta City',parentIds:['region']},
  {id:deltaCityArticleId,title:'Delta City ',parentIds:['root:places']},
  {id:deltaCityArticleId,title:'Delta City — 1937',parentIds:['region']}
 ])assert.equal(isDeltaCityArticle(article),true);
 assert.equal(isDeltaCityArticle({id:'unrelated',title:'Other',parentIds:['root:places']}),false);
 assert.equal(isDeltaCityArticle(null),false);
});

test('Industrial Belt uses its stable Article ID when its title differs from the polygon label',()=>{
 const articleId=stableDistrictArticleIds['district-19-industrial-belt-pelham-mckees'];
 const html=deltaCityMapHtml([{id:articleId,title:'Industrial Belt',parentIds:['delta-city']}]);
 assert.match(html,new RegExp(`data-district="district-19-industrial-belt-pelham-mckees"[^>]*data-article-id="${articleId}"`));
});