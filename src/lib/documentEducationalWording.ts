import { educationalWording } from './educationalWording';

const SKIP = 'script, style, noscript, textarea, code, pre, [contenteditable="true"], [contenteditable=""], .monaco-editor, .cm-editor';
const ATTRS = ['title', 'alt', 'aria-label', 'aria-description', 'placeholder'];

/** Keep dynamic feeds and previously saved content consistent with educational copy. */
export function installDocumentEducationalWording(doc: Document = document): () => void {
  const view = doc.defaultView;
  if (!view || typeof view.MutationObserver !== 'function') return () => {};

  const updateText = (node: Node) => {
    const value = node.nodeValue;
    if (!value || !/signal/i.test(value)) return;
    const parent = node.parentElement;
    if (!parent || parent.closest(SKIP)) return;
    const next = educationalWording(value);
    if (next === value) return;
    const option = parent.closest('option');
    if (option && !option.hasAttribute('value')) {
      option.setAttribute('value', option.value);
    }
    node.nodeValue = next;
  };

  const updateAttributes = (el: Element) => {
    for (const attr of ATTRS) {
      const value = el.getAttribute(attr);
      if (value && /signal/i.test(value)) {
        const next = educationalWording(value);
        if (next !== value) el.setAttribute(attr, next);
      }
    }
    if (el.tagName === 'META') {
      const name = el.getAttribute('name') || el.getAttribute('property') || '';
      if (/^(description|keywords|og:title|og:description|twitter:title|twitter:description)$/i.test(name)) {
        const value = el.getAttribute('content');
        if (value && /signal/i.test(value)) {
          const next = educationalWording(value);
          if (next !== value) el.setAttribute('content', next);
        }
      }
    }
  };

  const visit = (node: Node) => {
    if (node.nodeType === 3) {
      updateText(node);
      return;
    }
    if (node.nodeType !== 1 && node.nodeType !== 9) return;
    if (node.nodeType === 1) updateAttributes(node as Element);
    const walker = doc.createTreeWalker(node, 1 | 4);
    let current = walker.nextNode();
    while (current) {
      if (current.nodeType === 3) updateText(current);
      else updateAttributes(current as Element);
      current = walker.nextNode();
    }
  };

  const observer = new view.MutationObserver((records) => {
    for (const record of records) {
      if (record.type === 'characterData') updateText(record.target);
      else if (record.type === 'attributes') updateAttributes(record.target as Element);
      else record.addedNodes.forEach(visit);
    }
  });
  observer.observe(doc.documentElement, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: [...ATTRS, 'content'],
  });
  visit(doc.documentElement);
  return () => observer.disconnect();
}
