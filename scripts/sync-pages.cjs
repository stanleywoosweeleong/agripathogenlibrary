// Keep GitHub Pages' root deployment identical to the maintained dist/ source.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),dist=path.join(root,'dist');
// Pack the data files (quotes to audit/quotes, one shared source table: scripts/quotes.cjs), then pre-render the home screen.
console.log('packed:',require('./quotes.cjs').pack());require('./prerender.cjs').write();
for(const name of fs.readdirSync(dist)){const source=path.join(dist,name);if(fs.statSync(source).isFile())fs.copyFileSync(source,path.join(root,name));}
fs.writeFileSync(path.join(root,'.nojekyll'),'');
// Findable pages, one per record and language, written to the published root only (scripts/pages.cjs).
console.log('findable pages:',require('./pages.cjs').write());
console.log('Synced static app to the GitHub Pages root.');
