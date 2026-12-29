// Janela com formulário. onSubmit devolve true para fechar.
export function openDialog(root, html, onSubmit) {
  const dialog = document.createElement('dialog');
  dialog.className = 'wide';
  dialog.innerHTML = html;
  root.append(dialog);
  dialog.showModal();
  tidy(dialog);
  dialog.addEventListener('close', () => dialog.remove());
  dialog.querySelector('[data-cancel]').onclick = () => dialog.close();
  const el = dialog.querySelector('form');
  el.onsubmit = async (e) => {
    e.preventDefault();
    const save = el.querySelector('[data-save]');
    save.disabled = true;
    if (await onSubmit(el)) dialog.close(); else save.disabled = false;
  };
  return dialog;
}

const fold = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const make = (tag, props) => Object.assign(document.createElement(tag), props);

// Listas com muitos itens ganham um campo para escrever quem se procura.
export function searchable(select) {
  const input = make('input', { type: 'search', className: 'pick-search', placeholder: 'Escreva para buscar…' });
  input.setAttribute('aria-label', 'Escreva para buscar na lista');
  const results = make('div', { className: 'pick-results' });
  select.before(input, results);
  const matches = () => {
    const term = fold(input.value.trim());
    return term && !select.disabled ? [...select.options].filter((o) => o.value && !o.disabled && !o.hidden && fold(o.textContent).includes(term)) : [];
  };
  const pick = (option) => {
    input.value = '';
    results.replaceChildren();
    select.value = option.value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  };
  input.oninput = () => {
    const found = matches();
    results.replaceChildren(...found.slice(0, 20).map((o) => Object.assign(make('button', { type: 'button', textContent: o.textContent }), { onclick: (e) => { e.preventDefault(); pick(o); } })));
    if (input.value.trim() && !found.length) results.append(make('small', { textContent: 'Ninguém com esse nome.' }));
  };
  input.onchange = (e) => e.stopPropagation();
  input.onkeydown = (e) => { if (e.key !== 'Enter') return; e.preventDefault(); const [first] = matches(); if (first) pick(first); };
  const size = () => { input.hidden = results.hidden = select.options.length < 8; };
  new MutationObserver(size).observe(select, { childList: true });
  size();
}
// Listas curtas ou fixas (meses, graus, tipos) não precisam de busca.
const FIXED = /^(role|degree|grau|type)$|mes$/;

// Arruma uma janela: os botões vão para um bloco ao lado e as listas longas viram grupos que abrem e fecham.
export function tidy(dialog) {
  const form = dialog.querySelector('form');
  const actions = form.querySelector(':scope > .actions');
  if (!actions) return;
  const body = make('div', { className: 'dialog-body' });
  body.append(...[...form.childNodes].filter((n) => n !== actions));
  form.append(body, actions);
  form.classList.add('with-side');
  for (const select of body.querySelectorAll('select')) if (!FIXED.test(select.name)) searchable(select);

  const groups = [...body.querySelectorAll('fieldset')].filter((f) => f.querySelectorAll('label.check').length >= 6 && !f.querySelector('fieldset'));
  const pickers = groups.map((fieldset) => {
    const legend = fieldset.querySelector(':scope > legend');
    const items = make('div', { className: 'items' });
    items.append(...[...fieldset.childNodes].filter((n) => n !== legend));
    const toggle = make('button', { type: 'button', className: 'toggle' });
    const title = legend.textContent;
    legend.replaceChildren(toggle);
    fieldset.append(items);
    fieldset.classList.add('picker');
    const marked = () => items.querySelectorAll('input[type=checkbox]:checked').length;
    const open = (yes) => { fieldset.classList.toggle('closed', !yes); toggle.setAttribute('aria-expanded', yes); };
    const count = () => { toggle.textContent = `${title} · ${marked()} de ${items.querySelectorAll('label.check').length}`; };
    toggle.onclick = () => open(fieldset.classList.contains('closed'));
    fieldset.addEventListener('change', count);
    count();
    open(groups.length === 1 || marked() > 0);
    return { fieldset, items, open, marked };
  });

  if (!pickers.length) return;
  const search = make('input', { type: 'search', className: 'pick-search', placeholder: 'Pesquisar nas listas…' });
  search.setAttribute('aria-label', 'Pesquisar nas listas');
  groups[0].before(search);
  search.onkeydown = (e) => { if (e.key === 'Enter') e.preventDefault(); };
  search.oninput = () => {
    const term = fold(search.value.trim());
    for (const { fieldset, items, open, marked } of pickers) {
      let found = 0;
      for (const item of items.children) {
        item.classList.toggle('missed', !!term && !fold(item.textContent).includes(term));
        if (!item.classList.contains('missed')) found++;
      }
      fieldset.classList.toggle('missed', !!term && !found);
      open(term ? found > 0 : pickers.length === 1 || marked() > 0);
    }
  };
}
