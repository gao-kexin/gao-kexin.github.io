// Run from the repository root with sharp available: node tools/prepare-portrait.cjs
// Bake the existing left-aligned crop and sky key once, rather than at page paint.
const fs = require('node:fs');
const sharp = require('sharp');

async function main() {
  const photo = fs.readFileSync('images/gao-kexin-portrait-clean.png').toString('base64');
  const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1024" height="1024" viewBox="0 0 1024 1024">
    <defs><filter id="sky-key" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
      <feColorMatrix in="SourceGraphic" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  8 0 -8 0 2" result="foreground"/>
      <feColorMatrix in="SourceGraphic" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 -5 0 3" result="dark-details"/>
      <feComposite in="foreground" in2="dark-details" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="mask"/>
      <feComposite in="SourceGraphic" in2="mask" operator="in"/>
    </filter></defs>
    <image width="1536" height="1024" xlink:href="data:image/png;base64,${photo}" filter="url(#sky-key)"/>
  </svg>`);
  const prepared = await sharp(svg).png().toBuffer();
  const avif = await sharp(prepared).resize(512, 512).avif({ quality: 50, effort: 8, chromaSubsampling: '4:4:4' }).toBuffer();
  const webp = await sharp(prepared).resize(512, 512).webp({ quality: 82, alphaQuality: 95, effort: 6 }).toBuffer();
  const html = fs.readFileSync('index.html', 'utf8');
  const source = /(<picture class="avatar-photo-source">\s*<source type="image\/avif" srcset=")[^"]+("\/?>)/;
  if (!source.test(html)) throw new Error('The homepage portrait source was not found.');
  fs.writeFileSync('images/gao-kexin-portrait.avif', avif);
  fs.writeFileSync('images/gao-kexin-portrait.webp', webp);
  fs.writeFileSync('index.html', html.replace(source, (_, before, after) => `${before}data:image/avif;base64,${avif.toString('base64')}${after}`));
  console.log(`Portrait: ${avif.length} bytes inline; ${webp.length} bytes WebP fallback.`);
}

main().catch(error => { console.error(error); process.exitCode = 1; });
