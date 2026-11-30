(() => {
  const input = document.querySelector('[data-commercial-search]');
  if (!input) return;
  const cards = [...document.querySelectorAll('[data-service-card]')];
  const empty = document.querySelector('[data-empty-state]');
  const normalize = value => value.toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  input.addEventListener('input', () => {
    const query = normalize(input.value.trim());
    let visible = 0;
    cards.forEach(card => {
      const match = !query || normalize(card.dataset.search || card.textContent).includes(query);
      card.hidden = !match;
      if (match) visible += 1;
    });
    if (empty) empty.style.display = visible ? 'none' : 'block';
  });
})();