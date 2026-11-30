(() => {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Dedicated fixed overlay guarantees the amber light is visible on the page,
  // while the opaque service/info cards stay above it.
  if (!reduceMotion && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const pageLight = document.createElement('div');
    pageLight.className = 'cursor-page-light';
    pageLight.setAttribute('aria-hidden', 'true');
    const shell = document.querySelector('.commercial-shell');
    (shell || document.body).prepend(pageLight);
    let frame = 0;
    let x = 0;
    let y = 0;
    document.addEventListener('pointermove', event => {
      x = event.clientX;
      y = event.clientY;
      if (frame) return;
      frame = requestAnimationFrame(() => {
        pageLight.style.setProperty('--light-x', `${x}px`);
        pageLight.style.setProperty('--light-y', `${y}px`);
        pageLight.classList.add('is-on');
        frame = 0;
      });
    }, { passive: true });
    document.addEventListener('pointerleave', () => pageLight.classList.remove('is-on'));
    document.addEventListener('pointerenter', () => pageLight.classList.add('is-on'));
  }

  // 1) Reveal content gently as it enters the viewport.
  const revealTargets = document.querySelectorAll(
    '.service-card, .content-section, .info-card, .trust-strip, .search-panel'
  );
  if (!reduceMotion && 'IntersectionObserver' in window) {
    revealTargets.forEach((element, index) => {
      element.classList.add('reveal-ready');
      element.style.setProperty('--reveal-delay', `${Math.min(index % 6, 5) * 65}ms`);
    });
    const revealObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    revealTargets.forEach(element => revealObserver.observe(element));
  }

  // 2) Subtle pointer-following amber glow on interactive surfaces.
  const glowTargets = document.querySelectorAll(
    '.service-card, .info-card, .search-panel, .trust-strip'
  );
  glowTargets.forEach(element => {
    element.classList.add('pointer-glow');
    element.addEventListener('pointermove', event => {
      const rect = element.getBoundingClientRect();
      element.style.setProperty('--pointer-x', `${event.clientX - rect.left}px`);
      element.style.setProperty('--pointer-y', `${event.clientY - rect.top}px`);
    }, { passive: true });
  });

  // 3) Intent-aware service search with quick suggestions.
  const input = document.querySelector('[data-commercial-search]');
  if (!input) return;
  const cards = [...document.querySelectorAll('[data-service-card]')];
  const empty = document.querySelector('[data-empty-state]');
  const normalize = value => value.toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  const intents = {
    parcel: ['send package', 'send goods', 'courier', 'consignment', 'shipping', 'track parcel', 'parcel tracking', 'e-forwarding'],
    catering: ['order food', 'food order', 'meal', 'meals', 'eat', 'restaurant', 'pantry', 'ecatering', 'food on train'],
    'station-facilities': ['book a room', 'room booking', 'retiring room', 'dormitory', 'waiting room', 'cloak room', 'parking', 'car parking', 'bike parking', 'toilet', 'amenities'],
    luggage: ['extra luggage', 'excess baggage', 'baggage allowance', 'carry luggage', 'pet', 'dog', 'luggage booking'],
    freight: ['transport goods', 'business goods', 'cargo', 'wagon', 'bulk goods', 'goods train', 'fo is', 'fois'],
    'other-services': ['special train', 'charter train', 'ftr', 'tourism', 'advertising', 'lease', 'tender', 'commercial opportunity']
  };
  const suggestions = document.createElement('div');
  suggestions.className = 'search-suggestions';
  suggestions.setAttribute('role', 'listbox');
  suggestions.setAttribute('aria-label', 'Suggested services');
  suggestions.hidden = true;
  input.closest('.search-wrap')?.insertAdjacentElement('afterend', suggestions);

  const getCardKey = card => {
    const href = card.getAttribute('href') || '';
    return href.split('/').filter(Boolean).pop() || '';
  };
  const runSearch = rawValue => {
    const query = normalize(rawValue);
    let visible = 0;
    cards.forEach(card => {
      const key = getCardKey(card);
      const haystack = normalize(`${card.dataset.search || ''} ${card.textContent} ${(intents[key] || []).join(' ')}`);
      const match = !query || haystack.includes(query) ||
        (intents[key] || []).some(term => normalize(term).includes(query));
      card.hidden = !match;
      if (match) visible += 1;
    });
    if (empty) empty.style.display = visible ? 'none' : 'block';
    document.querySelectorAll('[data-search-count]').forEach(node => {
      node.textContent = query ? `${visible} matching ${visible === 1 ? 'category' : 'categories'}` : 'All services';
    });
    return visible;
  };

  const closeSuggestions = () => { suggestions.hidden = true; };
  const showSuggestions = value => {
    const query = normalize(value);
    if (!query) { closeSuggestions(); return; }
    const matches = cards.filter(card => {
      const key = getCardKey(card);
      const text = normalize(`${card.textContent} ${card.dataset.search || ''} ${(intents[key] || []).join(' ')}`);
      return text.includes(query) || (intents[key] || []).some(term => normalize(term).includes(query));
    }).slice(0, 4);
    suggestions.replaceChildren();
    matches.forEach(card => {
      const option = document.createElement('button');
      option.type = 'button';
      option.className = 'search-suggestion';
      option.setAttribute('role', 'option');
      const title = card.querySelector('h3')?.textContent || 'Open service';
      const hint = card.querySelector('p')?.textContent || '';
      option.innerHTML = '<span class="suggestion-mark">↗</span><span><strong></strong><small></small></span>';
      option.querySelector('strong').textContent = title;
      option.querySelector('small').textContent = hint;
      option.addEventListener('click', () => {
        input.value = title;
        runSearch(title);
        closeSuggestions();
        card.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
      });
      suggestions.append(option);
    });
    if (!matches.length) {
      const note = document.createElement('p');
      note.className = 'suggestion-empty';
      note.textContent = 'No quick match yet. Press Enter to search all service keywords.';
      suggestions.append(note);
    }
    suggestions.hidden = false;
  };

  input.addEventListener('input', () => {
    runSearch(input.value);
    showSuggestions(input.value);
  });
  input.addEventListener('focus', () => showSuggestions(input.value));
  input.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeSuggestions();
    if (event.key === 'Enter') closeSuggestions();
  });
  document.addEventListener('click', event => {
    if (!event.target.closest('.search-panel')) closeSuggestions();
  });
  document.querySelectorAll('[data-search-query]').forEach(button => {
    button.addEventListener('click', () => {
      input.value = button.dataset.searchQuery || '';
      runSearch(input.value);
      showSuggestions(input.value);
      input.focus();
    });
  });
})();