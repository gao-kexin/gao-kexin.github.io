export const SAMPLE_FORMULA = String.raw`$$\hat{A}^{\mathrm{GAE}(\gamma,\lambda)}_t = \sum_{l=0}^{\infty}(\gamma\lambda)^l\delta^V_{t+l}$$`;

export function createSeed() {
  return {
    root: { id: 'root', text: '', seedKey: 'root', children: ['question', 'try', 'learn', 'math'] },
    question: { id: 'question', text: '', seedKey: 'question', children: [] },
    try: { id: 'try', text: '', seedKey: 'try', children: [] },
    learn: { id: 'learn', text: '', seedKey: 'learn', children: [] },
    math: { id: 'math', text: SAMPLE_FORMULA, seedKey: 'math', children: [] },
  };
}

// Only refresh the exact shipped examples. Visitor-authored maps and history stay intact.
export function isPreviousSeed(nodes) {
  const keys = Object.keys(nodes);
  if (![4, 5].includes(keys.length) || !keys.every(id => ['root', 'question', 'try', 'learn', 'math'].includes(id))) return false;
  const expected = keys.length === 4 ? ['question', 'try', 'learn'] : ['question', 'try', 'learn', 'math'];
  if (nodes.root?.children.join('|') !== expected.join('|') || Object.values(nodes).some(node => node.collapsed || (node.id !== 'root' && node.children.length))) return false;
  const oldText = {
    root: ['Start with an idea', '从一个想法开始'], question: ['Ask a good question', '先问一个好问题'],
    try: ['Try something', '动手试试看'], learn: ['Make it better', '让它更好一点'],
  };
  if (!Object.entries(oldText).every(([id, values]) => values.includes(nodes[id]?.text))) return false;
  if (!nodes.math) return true;
  const oldFormula = String.raw`$$\begin{aligned}
\hat{A}^{\mathrm{GAE}(\gamma,\lambda)}_t &= \sum_{l=0}^{\infty}(\gamma\lambda)^l\delta^V_{t+l} \\
\delta^V_t &= r_t+\gamma V(s_{t+1})-V(s_t)
\end{aligned}$$`;
  return [oldFormula, `Generalized advantage estimation\n${oldFormula}`, `广义优势估计\n${oldFormula}`].includes(nodes.math.text);
}
