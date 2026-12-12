const allowed = new Set(["p", "div", "br", "b", "strong", "i", "em", "u", "s", "strike", "del", "ul", "ol", "li", "blockquote", "h1", "h2", "h3", "span"]);
const discarded = new Set(["script", "style", "template", "iframe", "object", "embed", "noscript", "svg", "math", "link", "meta", "base", "img", "video", "audio"]);

export function cleanRichText(document: Document, html: string): string {
  if (typeof html !== "string") throw new TypeError("Rich text requires an HTML string");
  const source = document.createElement("template");
  source.innerHTML = html;
  const output = document.createElement("div");
  const stack: { source: Node; target: Node }[] = Array.from(source.content.childNodes).reverse().map(node => ({ source: node, target: output }));
  while (stack.length) {
    const { source: node, target } = stack.pop()!;
    if (node.nodeType === 3) {
      target.appendChild(document.createTextNode(node.textContent ?? ""));
      continue;
    }
    if (node.nodeType !== 1) continue;
    const element = node as Element;
    const name = element.localName.toLowerCase();
    if (element.namespaceURI !== "http://www.w3.org/1999/xhtml" || discarded.has(name)) continue;
    let destination = target;
    if (allowed.has(name)) {
      destination = document.createElement(name);
      target.appendChild(destination);
    }
    const children = Array.from(node.childNodes);
    for (let i = children.length - 1; i >= 0; i--) stack.push({ source: children[i]!, target: destination });
  }
  return output.innerHTML;
}
