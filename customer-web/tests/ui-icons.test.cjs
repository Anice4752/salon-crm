const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const sprite=fs.readFileSync('assets/ui-icons.svg','utf8');
const symbols=new Set([...sprite.matchAll(/<symbol\s+id="([^"]+)"/g)].map(match=>match[1]));
test('all static icon references resolve to local SVG symbols on every page',()=>{
 const files=fs.readdirSync('.').filter(file=>file.endsWith('.html'));assert.ok(symbols.has('phone')&&symbols.has('arrow-up-right'));
 for(const file of files){const page=fs.readFileSync(file,'utf8');assert.ok(page.includes('ui-icons.css'),file);assert.ok(page.indexOf('ui-icons.js')>=0&&page.indexOf('ui-icons.js')<page.indexOf('navbar.js'),file);for(const match of page.matchAll(/<svg\b[^>]*class="ui-icon"[^>]*>[\s\S]*?<\/svg>/g)){assert.match(match[0],/aria-hidden="true"/,file);const ref=match[0].match(/assets\/ui-icons\.svg#([\w-]+)/);assert.ok(ref&&symbols.has(ref[1]),`${file}: ${ref?.[1]}`);}}
});
test('UI source does not rely on emoji-prone pictographs for icons',()=>{
 const risky=/[☎☏↗→←↑↓×✓✔✕✖✗✘✂✧✦✾✴✚✉✎✏✿♡⌁◇☼✳✽◌\uFE0E\uFE0F\u{1F300}-\u{1FAFF}]/u;
 for(const file of fs.readdirSync('.').filter(file=>/\.(html|css|js)$/.test(file)&&file!=='i18n.js'))assert.doesNotMatch(fs.readFileSync(file,'utf8'),risky,file);
});
