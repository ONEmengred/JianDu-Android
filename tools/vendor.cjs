'use strict';
const {buildSync}=require('esbuild');
const fs=require('node:fs');
const out='web/vendor/'; fs.mkdirSync(out,{recursive:true});
for(const [name,entry] of Object.entries({zip:'fflate',pdf:'pdfjs-dist/legacy/build/pdf.mjs',worker:'pdfjs-dist/legacy/build/pdf.worker.mjs'})) {
  const globalName={zip:'fflate',pdf:'pdfjsLib',worker:'pdfjsWorker'}[name];
  buildSync({entryPoints:[require.resolve(entry)], bundle:true,platform:'browser',target:'chrome100',format:'iife',globalName,
    outfile:out+name+'.js',minify:true,legalComments:'eof',define:{'import.meta.url':'location.href'},external:['node:*','@napi-rs/canvas'],
    banner:{js:`/* ${entry} | Bundled for local use in Jiandu. See accompanying license. */`}});
}
for(const pkg of ['fflate','pdfjs-dist']) fs.copyFileSync('node_modules/'+pkg+'/LICENSE',out+'LICENSE-'+pkg+'.txt');
