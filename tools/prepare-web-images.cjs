const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
process.chdir(path.join(__dirname, '..'));
(async () => {
  const jobs = [
    ['images/portrait-crayon-arrow.png', 'images/portrait-crayon-arrow.webp', 144],
    ['demos/assets/mindmap-icon.png', 'demos/assets/mindmap-icon.webp', 108],
    ['demos/todo-icon.png', 'demos/todo-icon.webp', 108],
    ['images/adhd-reader-project.png', 'images/adhd-reader-project.webp', 1312],
    ['images/mindmap-project.png', 'images/mindmap-project.webp', 1600],
  ];
  for (const [source, destination, width] of jobs) {
    await sharp(source).resize({width, withoutEnlargement: true}).webp({lossless:true, effort:6}).toFile(destination);
    console.log(`${source}: ${fs.statSync(source).size} -> ${fs.statSync(destination).size} bytes`);
  }
})().catch(error => {console.error(error); process.exitCode = 1;});
