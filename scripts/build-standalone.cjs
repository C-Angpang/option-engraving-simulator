const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),target=path.resolve(process.argv[2]||path.join(root,'dist/option-engraving-simulator.html'));
let html=fs.readFileSync(path.join(root,'index.html'),'utf8');
html=html.replace('<link rel="stylesheet" href="assets/styles.css">','<style>\n'+fs.readFileSync(path.join(root,'assets/styles.css'),'utf8')+'\n</style>');
for(const asset of ['engine','options','app'])html=html.replace(`<script defer src="assets/${asset}.js"></script>`,'');
const scripts=['engine','options','app'].map(asset=>'<script>\n'+fs.readFileSync(path.join(root,`assets/${asset}.js`),'utf8').replace(/<\/script/gi,'<\\/script')+'\n</script>').join('\n');
html=html.replace('</body>',scripts+'\n</body>');fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,html);console.log(target);
