// Keep GitHub Pages' root deployment identical to the maintained dist/ source.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),dist=path.join(root,'dist');
// Ship without the verbatim quotes (kept in audit/quotes for the checkers), then pre-render the home screen.
console.log('quotes:',require('./quotes.cjs').strip());require('./prerender.cjs').write();
for(const name of fs.readdirSync(dist)){const source=path.join(dist,name);if(fs.statSync(source).isFile())fs.copyFileSync(source,path.join(root,name));}
fs.writeFileSync(path.join(root,'.nojekyll'),'');
console.log('Synced static app to the GitHub Pages root.');
