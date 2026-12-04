import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { PDFDocument, PDFArray, PDFName } from 'pdf-lib';
import { initialPages, isBundledSampleURL, OPENVLA_ID } from '../src/sample-source.js';

const base = 'https://gao-kexin.github.io/demos/adhd-reader/?v=range-open-1';
test('only the pinned same-origin sample uses the prepared/ranged path', () => {
  assert.equal(isBundledSampleURL('./openvla.pdf', base), true);
  for (const value of ['https://other.example/openvla.pdf', './other.pdf', '../openvla.pdf', './openvla.pdf?different=1', null]) {
    assert.equal(isBundledSampleURL(value, base), false, value);
  }
});

test('opening or restoring the sample asks for only the requested page', async () => {
  for (const initialIndex of [0, 15, 36]) {
    const calls = [];
    const doc = { numPages: 37, async getPage(number) { calls.push(number); return {getViewport: () => ({width:612,height:792,rotation:0})}; } };
    const records = await initialPages(doc, initialIndex, true);
    assert.deepEqual(calls, [initialIndex + 1]);
    assert.equal(records.length, 37);
    assert.equal(records.filter(record => record.page).length, 1);
    assert.ok(records[initialIndex].page);
  }
});

test('ordinary mixed-size PDFs retain their actual page dimensions', async () => {
  const doc = {numPages:3, async getPage(number) {return {getViewport:()=>({width:number*100,height:800,rotation:0})};}};
  const records = await initialPages(doc, 0, false);
  assert.deepEqual(records.map(record=>record.base.width), [100,200,300]);
});

test('pinned original is writable and every prepared page matches the lazy slot geometry', async () => {
  const reader = new URL('../../demos/adhd-reader/', import.meta.url);
  const bytes = await fs.readFile(new URL('openvla.pdf', reader));
  assert.equal(createHash('sha256').update(bytes).digest('hex'), OPENVLA_ID);
  const doc = await PDFDocument.load(bytes, {updateMetadata:false});
  assert.equal(doc.isEncrypted, false);
  assert.equal(doc.getPageCount(), 37);
  for (const [index, page] of doc.getPages().entries()) {
    assert.deepEqual(page.getSize(), {width:612,height:792});
    assert.equal(page.getRotation().angle, 0);
    for (const ref of page.node.lookupMaybe(PDFName.of('Annots'), PDFArray)?.asArray() || []) {
      assert.equal(doc.context.lookup(ref).get(PDFName.of('Subtype')).toString(), '/Link');
    }
    const data = JSON.parse(gunzipSync(await fs.readFile(new URL(`openvla-pages/${index+1}.data`, reader))));
    assert.deepEqual([data.width,data.height,data.rotation], [612,792,0]);
  }
});
