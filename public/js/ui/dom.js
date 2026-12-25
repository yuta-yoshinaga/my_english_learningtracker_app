export function node(tag, text, attributes = {}) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
  return element;
}

export function button(label, action, className = '') {
  const element = node('button', label, { type: 'button' });
  if (className) element.className = className;
  element.addEventListener('click', action);
  return element;
}

export function screen(title, className = '') {
  const element = node('section');
  element.className = `screen ${className}`.trim();
  const heading = node('h1', title);
  heading.tabIndex = -1;
  element.append(heading);
  return { element, heading };
}

export function disposeWith(...callbacks) {
  let alive = true;
  return { isAlive: () => alive, dispose() { alive = false; callbacks.forEach(callback => callback?.()); } };
}
