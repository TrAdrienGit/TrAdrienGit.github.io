import { keepSpaces } from '@/bll/typography';

type Child = Node | string | number | false | null | undefined | Child[];
type Props = Record<string, unknown> & { class?: string; style?: string };

function append(parent: Element, children: Child[]) {
  for (const child of children) {
    if (Array.isArray(child)) append(parent, child);
    else if (child !== false && child !== null && child !== undefined) parent.append(child instanceof Node ? child : keepSpaces(String(child)));
  }
}

function make<T extends Element>(node: T, props: Props | null, children: Child[]): T {
  for (const [name, value] of Object.entries(props ?? {})) {
    if (value === undefined || value === null || value === false) continue;
    if (name.startsWith('on') && typeof value === 'function') node.addEventListener(name.slice(2).toLowerCase(), value as EventListener);
    else node.setAttribute(name, value === true ? '' : String(value));
  }
  append(node, children);
  return node;
}

/** h('button', { class: 'primary', onclick: save }, 'Save'). Text is always inserted as text, never as HTML. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props?: Props | null, ...children: Child[]): HTMLElementTagNameMap[K] {
  return make(document.createElement(tag), props ?? null, children);
}

/** Same thing for SVG elements. */
export function s<K extends keyof SVGElementTagNameMap>(tag: K, props?: Props | null, ...children: Child[]): SVGElementTagNameMap[K] {
  return make(document.createElementNS('http://www.w3.org/2000/svg', tag), props ?? null, children);
}

/** Message read out by screen readers, without moving the focus. */
export function announce(message: string) {
  let region = document.querySelector<HTMLElement>('#announcer');
  if (!region) document.body.append((region = h('p', { id: 'announcer', class: 'sr', 'aria-live': 'polite' })));
  region.textContent = message;
}
