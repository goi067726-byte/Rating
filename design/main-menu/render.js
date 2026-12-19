// Показывает экраны из Claude Design в обычном браузере:
// подставляет значения {{ ... }}, повторяет <sc-for>, скрывает <sc-if>.
class DCLogic {
  constructor(props) { this.props = props; this.state = {}; }
  setState(patch) { this.state = { ...this.state, ...patch }; this.draw(); }
  draw() {}
}

const HOLE = /\{\{\s*([\w.$]+)\s*\}\}/g;
const look = (path, scope) => path.split('.').reduce((value, key) => value?.[key], scope);
const fill = (text, scope) => text.replace(HOLE, (_, path) => look(path, scope) ?? '');

function build(node, scope) {
  if (node.nodeType === Node.TEXT_NODE) return [document.createTextNode(fill(node.data, scope))];
  if (node.nodeType !== Node.ELEMENT_NODE) return [];
  const value = (name) => look(node.getAttribute(name).replace(/[{}\s]/g, ''), scope);
  const children = (inner) => [...node.childNodes].flatMap((child) => build(child, inner));

  if (node.localName === 'sc-if') return value('value') ? children(scope) : [];
  if (node.localName === 'sc-for') {
    return value('list').flatMap((item) => children({ ...scope, [node.getAttribute('as')]: item }));
  }

  const copy = node.cloneNode(false);
  copy.handlers = {};
  for (const { name, value: raw } of [...node.attributes]) {
    if (name.startsWith('on')) {
      copy.removeAttribute(name);
      copy.handlers[name.slice(2)] = value(name);
      copy.addEventListener(name.slice(2), run);
    } else if (name === 'disabled') {
      copy.disabled = Boolean(value(name));
    } else if (raw.includes('{{')) {
      copy.setAttribute(name, fill(raw, scope));
    }
  }
  copy.append(...children(scope));
  return [copy];
}

function run(event) {
  event.currentTarget.handlers[event.type]?.(event);
}

// Меняет на экране только то, что изменилось: фокус, прокрутка и анимация не сбиваются.
function sync(parent, fresh) {
  const old = [...parent.childNodes];
  fresh.forEach((next, i) => {
    const prev = old[i];
    if (!prev) return parent.append(next);
    const same = prev.nodeName === next.nodeName && prev.className === next.className;
    if (!same) return prev.replaceWith(next);
    if (next.nodeType === Node.TEXT_NODE) {
      if (prev.data !== next.data) prev.data = next.data;
      return;
    }
    for (const { name } of [...prev.attributes]) if (!next.hasAttribute(name)) prev.removeAttribute(name);
    for (const { name, value } of [...next.attributes]) {
      if (prev.getAttribute(name) !== value) prev.setAttribute(name, value);
    }
    prev.handlers = next.handlers;
    sync(prev, [...next.childNodes]);
  });
  old.slice(fresh.length).forEach((node) => node.remove());
}

let current;
function mount(Screen, templateId, props) {
  current?.componentWillUnmount();
  const app = document.getElementById('app');
  const template = document.getElementById(templateId).content;
  const screen = new Screen(props);
  screen.draw = () => {
    const wasOpen = app.querySelector('[tabindex="-1"]');
    sync(app, [...template.childNodes].flatMap((node) => build(node, screen.renderVals())));
    const panel = app.querySelector('[tabindex="-1"]');
    if (panel && !wasOpen) panel.focus({ preventScroll: true });
    if (!panel && wasOpen) app.querySelector('main button, header + button')?.focus({ preventScroll: true });
  };
  app.replaceChildren();
  screen.draw();
  screen.componentDidMount();
  current = screen;
}
