// Runs before the first paint, so that the page never flashes in the other theme. Light unless the visitor chose dark.
(function () {
  var theme = 'light';
  try { if (localStorage.getItem('theme') === 'dark') theme = 'dark'; } catch (e) { /* storage refused: keep light */ }
  document.documentElement.dataset.theme = theme;
  // A demo shows its way back only when it is not already inside the page of its project.
  if (window.parent === window) document.documentElement.classList.add('alone');
})();
