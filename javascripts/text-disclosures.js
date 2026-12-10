document.addEventListener('click', function (event) {
  if (!(event.target instanceof Element) || event.defaultPrevented) return;
  const details = event.target.closest('details');
  if (!details || !details.open || details.hasAttribute('data-close-button-only')) return;
  if (event.target.closest('summary, a, button, input, select, textarea, label, iframe, [contenteditable]:not([contenteditable="false"])')) return;
  const selection = window.getSelection();
  if (selection && !selection.isCollapsed) return;
  details.open = false;
});
