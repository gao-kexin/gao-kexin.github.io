// Keep editable sources separate from the small files served to visitors.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const esbuild = require('esbuild');
process.chdir(path.join(__dirname, '..'));
const read = file => fs.readFileSync(file, 'utf8');
const hash = text => crypto.createHash('sha256').update(text).digest('hex').slice(0,12);
const css = ['layout','editorial','template','split','home-masthead','portrait-note','bio-editor','portrait-contacts','section-palette','projects','mindset-research','copy-formatting','typography','navigation','responsive-layout'];
const js = ['approved-copy-release','title-case','action-copy-release','copy-formatting','portrait-contacts','section-navigation','template','home-scrollbar','bio-editor','detail-controller','responsive-layout','projects','section-copy','section-details','overview-navigation','action-labels','reading-mode','resource-warmup'];

function styles(files, output) {
  return files.map(file => (file.includes('katex.min.css') ? read(file).replace(/@font-face\s*\{/g,'@font-face{font-display:swap;') : read(file)).replace(/url\(["']?([^"')]+)["']?\)/g, (original, url) => {
    if (/^(data:|https?:|#)/.test(url)) return original;
    const target = path.relative(path.dirname(output), path.resolve(path.dirname(file), url)).replaceAll('\\','/');
    return `url("${target}")`;
  })).join('\n');
}
async function writeCSS(files, output) {
  const result = await esbuild.transform(styles(files,output), {loader:'css',minify:true,target:'es2022'});
  fs.writeFileSync(output,result.code); return hash(result.code);
}
function replaceBlock(html, name, content, fallback) {
  const block = new RegExp(`<!-- ${name}:start -->[\\s\\S]*?<!-- ${name}:end -->`);
  const replacement = `<!-- ${name}:start -->\n${content}\n<!-- ${name}:end -->`;
  return block.test(html) ? html.replace(block,replacement) : html.replace(fallback,replacement);
}
(async()=>{
  const mind = await esbuild.build({entryPoints:['demos/mindmap.js'],bundle:true,minify:true,format:'esm',target:'es2022',write:false,legalComments:'inline'});
  fs.writeFileSync('demos/mindmap.bundle.js',mind.outputFiles[0].contents);
  const mindJS = hash(mind.outputFiles[0].contents);
  const mindCSS = await writeCSS(['demos/vendor/katex/katex.min.css','demos/vendor/mindmap/formatted-text.css','demos/mindmap.css'],'demos/mindmap.bundle.css');
  const cssHash = await writeCSS(css.map(name=>`css/${name}.css`),'css/site.bundle.css');
  const script = await esbuild.transform(js.map(name=>read(`js/${name}.js`).replaceAll('__MINDMAP_JS_VERSION__',mindJS).replaceAll('__MINDMAP_CSS_VERSION__',mindCSS)).join('\n;\n'), {loader:'js',minify:true,target:'es2022',legalComments:'inline'});
  fs.writeFileSync('js/site.bundle.js',script.code);
  let html = read('index.html');
  html = replaceBlock(html,'site-styles',`<link href="./css/site.bundle.css?v=${cssHash}" rel="stylesheet"/>`,/<link href="\.\/css\/layout\.css"[\s\S]*?<link href="\.\/css\/responsive-layout\.css[^>]+>/);
  html = html.replace(/\s*<script defer(?:="")? src="\.\/js\/(?:action-labels|reading-mode)\.js[^>]+><\/script>/g,'');
  html = replaceBlock(html,'site-scripts',`<script defer src="./js/site.bundle.js?v=${hash(script.code)}"></script>`,/<script defer src="\.\/js\/approved-copy-release\.js[\s\S]*?<script defer src="\.\/js\/overview-navigation\.js[^>]+><\/script>/);
  fs.writeFileSync('index.html',html);
  let demo = read('demos/mindmap.html');
  const mathFonts = ['Math-Italic','Main-Regular','Size2-Regular'].map(face=>`<link rel="preload" href="./vendor/katex/fonts/KaTeX_${face}.woff2" as="font" type="font/woff2" crossorigin/>`).join('\n  ');
  demo = replaceBlock(demo,'mindmap-assets',`<link rel="preload" href="../fonts/URWClassico-Regular.woff2" as="font" type="font/woff2" crossorigin/>\n  ${mathFonts}\n  <link rel="stylesheet" href="./mindmap.bundle.css?v=${mindCSS}">\n  <script type="module" src="./mindmap.bundle.js?v=${hash(mind.outputFiles[0].contents)}"></script>`,/<link rel="stylesheet" href="\.\/vendor\/katex\/katex.min.css">[\s\S]*?<script type="module" src="\.\/mindmap.js[^>]+><\/script>/);
  fs.writeFileSync('demos/mindmap.html',demo);
  console.log({css:fs.statSync('css/site.bundle.css').size,js:Buffer.byteLength(script.code),mindmap:mind.outputFiles[0].contents.length});
})().catch(error=>{console.error(error);process.exitCode=1;});
