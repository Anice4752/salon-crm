const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
test('all pages ship the same complete footer without duplicated contact links',()=>{
  const files=fs.readdirSync('.').filter(file=>file.endsWith('.html'));
  assert.ok(files.length>0);let expected;
  for(const file of files){
    const html=fs.readFileSync(file,'utf8');const found=[...html.matchAll(/<footer\b[^>]*class="site-footer"[^>]*>[\s\S]*?<\/footer>/g)];
    assert.equal(found.length,1,file);const footer=found[0][0];if(expected===undefined)expected=footer;else assert.equal(footer,expected,file);
    assert.equal((footer.match(/href="tel:0992399535"/g)||[]).length,1,file);
    assert.equal((footer.match(/href="https:\/\/lin\.ee\/8wBuZTO"/g)||[]).length,1,file);
    for(const destination of ['services.html','about.html','store.html','gift-voucher.html']){assert.ok(footer.includes(`href="${destination}"`),file);assert.ok(fs.existsSync(path.join('.',destination)),destination);}
    assert.ok(footer.includes('https://maps.app.goo.gl/EdfTSwnakKWfSRCx5'),file);
    assert.ok(footer.includes('จันทร์–เสาร์ 10:00–20:00 น.')&&footer.includes('อาทิตย์ 13:00–20:00 น.'),file);
    assert.ok(footer.includes('footer-wordmark')&&footer.includes('href="#top"'),file);
    assert.doesNotMatch(footer,/Facebook|TikTok|href="#"/);
  }
});
