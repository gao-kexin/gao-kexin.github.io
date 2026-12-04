import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=path.dirname(fileURLToPath(import.meta.url));
const dependencies=process.env.READER_DEPENDENCIES || root;
const require=createRequire(path.join(dependencies,'package.json'));
await require('esbuild').build({entryPoints:[root+'/src/app.js',root+'/src/reading-layout-worker.js'],nodePaths:[dependencies+'/node_modules'],bundle:true,format:'esm',target:'chrome120',outdir:root+'/../demos/adhd-reader/assets',minify:true,sourcemap:false,loader:{'.css':'css'}});
console.log('Reader built. PDF, cover image, and surrounding site retained.');
