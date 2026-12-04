import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
test('published bundles reference existing local assets',()=>{
  for(const file of ['index.html','demos/mindmap.html','demos/todo.html','demos/adhd-reader/index.html','css/site.bundle.css','demos/mindmap.bundle.css']){
    const source=fs.readFileSync(path.join(root,file),'utf8');
    const references=source.matchAll(/(?:\b(?:src|href)=["']|url\(["']?)([^"'<>\s)]+)/g);
    for(const [,url] of references){
      if(/^(?:https?:|data:|mailto:|#)/.test(url))continue;
      const clean=url.split(/[?#]/)[0];if(!clean)continue;
      const target=clean.startsWith('/')?path.join(root,clean):path.resolve(root,path.dirname(file),clean);
      assert.ok(fs.existsSync(target),`${file}: ${url}`);
    }
  }
});
test('font and script preload versions match the served demo',()=>{
  const demo=fs.readFileSync(path.join(root,'demos/mindmap.html'),'utf8');
  const home=fs.readFileSync(path.join(root,'js/site.bundle.js'),'utf8');
  for(const [,asset] of demo.matchAll(/(?:href|src)="\.\/(mindmap\.bundle\.(?:css|js)\?v=[^"]+)"/g))assert.ok(home.includes(asset));
  assert.ok(!home.includes('__MINDMAP_'));
});
