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
  for (const { name, value: raw } of [...node.attributes]) {
    if (name.startsWith('on')) {
      copy.removeAttribute(name);
      copy.addEventListener(name.slice(2), value(name));
    } else if (name === 'disabled') {
      copy.disabled = Boolean(value(name));
    } else if (raw.includes('{{')) {
      copy.setAttribute(name, fill(raw, scope));
    }
  }
  copy.append(...children(scope));
  return [copy];
}

let current;
function mount(Screen, templateId, props) {
  current?.componentWillUnmount();
  const app = document.getElementById('app');
  const template = document.getElementById(templateId).content;
  const screen = new Screen(props);
  screen.draw = () => {
    const focused = [...app.querySelectorAll('button')].indexOf(document.activeElement);
    app.replaceChildren(...[...template.childNodes].flatMap((node) => build(node, screen.renderVals())));
    if (focused >= 0) app.querySelectorAll('button')[focused]?.focus({ preventScroll: true });
  };
  screen.draw();
  screen.componentDidMount();
  current = screen;
}
