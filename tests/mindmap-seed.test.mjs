import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeed, isPreviousSeed, SAMPLE_FORMULA } from '../demos/mindmap-seed.mjs';

test('default example has four empty boxes and exactly one single-line equation',()=>{
  const nodes=Object.values(createSeed());
  assert.equal(nodes.length,5);
  assert.equal(nodes.filter(n=>!n.text).length,4);
  assert.equal(nodes.filter(n=>n.text).map(n=>n.text).join(''),SAMPLE_FORMULA);
  assert.ok(!SAMPLE_FORMULA.includes('\n'));
  assert.ok(!SAMPLE_FORMULA.includes('aligned'));
});

const oldExample=()=>{
  const nodes=createSeed();
  nodes.root.text='Start with an idea';nodes.question.text='Ask a good question';
  nodes.try.text='Try something';nodes.learn.text='Make it better';
  nodes.math.text=String.raw`$$\begin{aligned}
\hat{A}^{\mathrm{GAE}(\gamma,\lambda)}_t &= \sum_{l=0}^{\infty}(\gamma\lambda)^l\delta^V_{t+l} \\
\delta^V_t &= r_t+\gamma V(s_{t+1})-V(s_t)
\end{aligned}$$`;
  return nodes;
};
test('refreshes both previous untouched examples',()=>{
  const previous=oldExample();
  assert.equal(isPreviousSeed(previous),true);
  delete previous.math;previous.root.children.pop();
  assert.equal(isPreviousSeed(previous),true);
});
test('does not replace changed text, formulas, structure or collapsed state',()=>{
  for(const edit of [n=>n.question.text='My question',n=>n.math.text='$$x=1$$',n=>n.root.children.reverse(),n=>n.root.collapsed=true]){
    const nodes=oldExample();edit(nodes);assert.equal(isPreviousSeed(nodes),false);
  }
});
test('seed instances do not share mutable node state',()=>{
  const first=createSeed();first.root.children.pop();
  assert.equal(createSeed().root.children.length,4);
});
