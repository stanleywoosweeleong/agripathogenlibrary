// Keep GitHub Pages' root deployment identical to the maintained dist/ source (files and the img/ folder).
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),dist=path.join(root,'dist');
for(const name of fs.readdirSync(dist)){const source=path.join(dist,name);if(fs.statSync(source).isFile())fs.copyFileSync(source,path.join(root,name));}
const imgSrc=path.join(dist,'img'),imgDst=path.join(root,'img');
if(fs.existsSync(imgSrc)){fs.rmSync(imgDst,{recursive:true,force:true});fs.cpSync(imgSrc,imgDst,{recursive:true});}
fs.writeFileSync(path.join(root,'.nojekyll'),'');
console.log('Synced static app to the GitHub Pages root.');
