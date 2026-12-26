// Janela com formulário. onSubmit devolve true para fechar.
export function openDialog(root, html, onSubmit) {
  const dialog = document.createElement('dialog');
  dialog.className = 'wide';
  dialog.innerHTML = html;
  root.append(dialog);
  dialog.showModal();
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
