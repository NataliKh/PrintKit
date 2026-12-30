import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');

test('New Year sheets are discoverable and contain 12 illustrated cards each',()=>{
  const html = read('tools/new-year/index.html');
  assert.ok(read('index.html').includes('href="./tools/new-year/"'));
  assert.ok(read('sitemap.xml').includes('<loc>https://listokia.ru/tools/new-year/</loc>'));
  for(const id of ['tags','wishes','games']){
    assert.ok(html.includes('href="#'+id+'"'));
    const sheet = html.split('<section id="'+id+'">')[1].split('</section>')[0];
    const cards = [...sheet.matchAll(/<article><img src="([a-z]+.svg)" alt="">(.+?)<\/article>/g)];
    assert.equal(cards.length,12);
    if(id!=='tags') assert.equal(new Set(cards.map(card=>card[2])).size,12);
    for(const [,file] of cards) assert.match(read('tools/new-year/'+file),/^<svg/);
  }
});
