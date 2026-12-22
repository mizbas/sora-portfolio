// 詳細の開閉と、「あれなんだっけノート」の切り替え
for (const dialog of document.querySelectorAll('dialog')) {
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'close';
  close.textContent = '閉じる';
  close.addEventListener('click', () => dialog.close());
  dialog.prepend(close);
  // 枠の外を押したら閉じる
  dialog.addEventListener('click', e => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
  });
}

for (const button of document.querySelectorAll('[data-open]')) {
  button.addEventListener('click', () => {
    const dialog = document.getElementById(button.dataset.open);
    dialog.showModal();
    dialog.scrollTop = 0;
  });
}

for (const input of document.querySelectorAll('input[name="item"]')) {
  const show = () => {
    if (!input.checked) return;
    for (const list of document.querySelectorAll('dl[data-item]')) list.hidden = list.dataset.item !== input.value;
  };
  input.addEventListener('change', show);
  show();
}
