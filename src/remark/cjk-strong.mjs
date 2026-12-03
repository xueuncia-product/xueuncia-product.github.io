// CommonMark 的强调分隔符要求收尾 `**` 后跟空白或标点，
// 中文句子常见的「**结论。**正文」会被判为无效而显示成星号。
// 这里在 mdast 文本节点上补一遍，把成对的 `**…**` 还原成 strong。
const PAIR = /\*\*(?=\S)([\s\S]*?\S)\*\*/g;
const SKIP = new Set(['code', 'inlineCode', 'html', 'yaml', 'math', 'inlineMath']);

function toNodes(value) {
  const nodes = [];
  let last = 0;
  PAIR.lastIndex = 0;
  for (let m; (m = PAIR.exec(value)); ) {
    if (m.index > last) nodes.push({ type: 'text', value: value.slice(last, m.index) });
    nodes.push({ type: 'strong', children: [{ type: 'text', value: m[1] }] });
    last = m.index + m[0].length;
  }
  if (!nodes.length) return null;
  if (last < value.length) nodes.push({ type: 'text', value: value.slice(last) });
  return nodes;
}

function walk(node) {
  if (SKIP.has(node.type) || !Array.isArray(node.children)) return;
  node.children = node.children.flatMap((child) => {
    if (child.type === 'text') return toNodes(child.value) ?? child;
    walk(child);
    return child;
  });
}

export default function remarkCjkStrong() {
  return (tree) => walk(tree);
}
