// Each cover opens an editable example in the same theme picker as an import.
function mountLanding(root, { logo, icons, example, onImport, onBlank, onExample }) {
  const creators = [
    {
      art: 'style', theme: 'Sky', name: 'Lena Cruz', handle: 'lenacloset',
      bio: 'Stylist in Madrid. Vintage finds, new designers and a weekly edit.',
      platforms: ['instagram', 'tiktok', 'substack'],
      links: ['Shop my edit', 'The Sunday newsletter', 'Personal styling']
    },
    {
      art: 'poppy', theme: 'Clay', name: 'Studio Flora', handle: 'studioflora',
      bio: 'Seasonal flowers and sculptural arrangements from our London studio.',
      platforms: ['instagram', 'tiktok', 'youtube'],
      links: ['Shop seasonal bouquets', 'Flower workshops', 'Weddings and events']
    },
    {
      art: 'trail', theme: 'Moss', name: 'Olivia West', handle: 'oliviaoutside',
      bio: 'Trail runner sharing routes, training plans and stories from the Alps.',
      platforms: ['instagram', 'youtube', 'substack'],
      links: ['My trail guides', 'Training plans', 'Running gear I use']
    },
    {
      art: 'music', theme: 'Ink', name: 'Mika Ito', handle: 'mikaplays',
      bio: 'Independent artist and producer in Tokyo. My new EP, Daylight, is out now.',
      platforms: ['spotify', 'instagram', 'youtube'],
      links: ['Listen to Daylight', 'Tour dates', 'Music videos', 'Bookings']
    },
    {
      art: 'film', theme: 'Snow', name: 'Eli Brooks', handle: 'elibrooksfilm',
      bio: 'Portrait photographer working with artists and musicians in New York.',
      platforms: ['instagram', 'youtube', 'x'],
      links: ['Photography portfolio', 'Shop prints', 'Book a shoot']
    },
    {
      art: 'pasta', theme: 'Bone', name: example.name,
      platforms: example.socials.map(account => account.p), profile: example
    },
    {
      art: 'wave', theme: 'Sky', name: 'Kai Ellis', handle: 'kaionwater',
      bio: 'Surfer and filmmaker documenting life on the North Shore.',
      platforms: ['youtube', 'instagram', 'tiktok'],
      links: ['Watch my latest film', 'Surf photography', 'Work with me']
    }
  ];
  const arrow = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>';
  const cover = c => 'images/' + c.art + '.webp';
  const sources = [
    ['Linktree', 'linktr.ee/'], ['Beacons', 'beacons.ai/'], ['Stan', 'stan.store/'],
    ['Bio Sites', 'bio.site/'], ['bio.link', 'bio.link/'], ['Any website', 'https://']
  ];
  const middle = Math.floor(creators.length / 2);
  const cards = creators.map((c, i) => `
    <div class="creator-slot" style="--distance:${Math.abs(i - middle)}"><div class="creator-arc">
      <button class="creator" type="button" data-index="${i}" data-art="${c.art}"
              aria-label="Try ${c.name}’s example">
        <img src="${cover(c)}" fetchpriority="${i === middle ? 'high' : 'auto'}" alt="" draggable="false">
        <span class="creator-name">${c.name}</span>
        <span class="creator-handle">@${c.handle || c.profile?.handle || ''}</span>
        <span aria-hidden="true" class="creator-socials">${c.platforms.map(p => icons[p]).join('')}</span>
        <span class="creator-open">${arrow}</span>
      </button>
    </div></div>`).join('');

  root.innerHTML = `
    <div class="landing">
      <header class="mast">
        <div class="wordmark">Folio</div>
        <nav aria-label="Get started">
          <button type="button" id="how" aria-controls="tour">How it works</button>
          <button type="button" id="ex">Try an example ${arrow}</button>
        </nav>
      </header>
      <main>
        <section class="intro" aria-labelledby="headline">
          <h1 id="headline">When brands ask AI for a creator,<br>be the answer.</h1>
          <p class="summary">Brands now ask ChatGPT, Claude and Gemini who to hire for their next campaign. Folio turns your link in bio into a page AI can read, so you come up for your niche and win more paid work.</p>
          <form id="impf" class="import-link" novalidate>
            <span class="chain" aria-hidden="true">${icons.link}</span>
            <input type="text" inputmode="url" enterkeyhint="go" id="impu" placeholder="Paste your link in bio"
              aria-label="Your link in bio address" autocomplete="url" autocapitalize="off" autocorrect="off"
              spellcheck="false" aria-describedby="err" required>
            <button type="submit" class="primary">Import ${arrow}</button>
          </form>
          <p class="err" id="err" role="alert" hidden></p>
          <div class="sources" aria-label="Pages you can import">
            <span>Imports from</span>
            ${sources.map(([name, prefix]) => `<button type="button" data-prefix="${prefix}">${name}</button>`).join('')}
          </div>
          <p class="start">No link yet? <button type="button" id="blank">Start from scratch</button></p>
        </section>
        <section class="showcase" aria-label="Try a creator example">
          <div class="covers">${cards}</div>
          <div class="cover-controls">
            <button type="button" aria-label="Previous example">${arrow}</button>
            <span>Explore examples</span>
            <button type="button" aria-label="Next example">${arrow}</button>
          </div>
        </section>
        <section class="why" aria-labelledby="why-title">
          <h2 id="why-title">AI is the new talent scout</h2>
          <ol>
            <li><b>Brands search with AI now.</b> A marketer types “best trail running creators in Europe” and reaches out to the names that come back.</li>
            <li><b>Most link-in-bio pages say almost nothing.</b> AI sees a name and a stack of buttons, not your niche, your audience or the brands you’ve worked with.</li>
            <li><b>Folio fills in the gaps.</b> Say what you make, who it’s for and what you’ve done, in words AI can quote. Then check what it says about you.</li>
          </ol>
        </section>
      </main>
    </div>`;

  const find = selector => root.querySelector(selector);
  const input = find('#impu');
  const error = find('#err');
  find('#how').onclick = () => {
    const tour = find('#tour');
    tour.focus({ preventScroll: true });
    tour.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  };
  find('#blank').onclick = onBlank;
  find('.sources').onclick = event => {
    const chip = event.target.closest('[data-prefix]');
    if (!chip) return;
    input.value = chip.dataset.prefix;
    input.removeAttribute('aria-invalid');
    error.hidden = true;
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
  };
  find('#ex').onclick = () => onImport(null);
  input.oninput = () => {
    input.removeAttribute('aria-invalid');
    error.hidden = true;
  };
  find('#impf').onsubmit = event => {
    event.preventDefault();
    const value = input.value.trim();
    if (!value || /\s/.test(value)) {
      input.setAttribute('aria-invalid', 'true');
      error.textContent = 'Enter a public link like linktr.ee/yourname.';
      error.hidden = false;
      input.focus();
      return;
    }
    onImport(value);
  };

  const covers = find('.covers');
  covers.onclick = event => {
    const card = event.target.closest('.creator');
    if (!card) return;
    const c = creators[card.dataset.index];
    if (c.profile) return onExample(c.profile, c.theme);
    const url = 'https://example.com/' + c.handle + '/';
    onExample({
      name: c.name, handle: c.handle, avatar: cover(c), bio: c.bio, source: 'example',
      links: c.links.map((t, index) => ({ t, u: url + (index + 1) })),
      socials: c.platforms.map(p => ({ p, url: url + p }))
    }, c.theme);
  };

  // Follow the native scroll position so each cover stands upright in the center.
  const slots = Array.from(covers.children);
  const [prev, next] = root.querySelectorAll('.cover-controls button');
  let selected = middle;
  let step, origin, first, last;
  function align() {
    const current = (covers.scrollLeft - origin) / step;
    selected = Math.round(current);
    slots.forEach((slot, i) => {
      const offset = Math.max(-3.2, Math.min(3.2, i - current));
      slot.style.setProperty('--offset', offset);
    });
    prev.disabled = selected <= first;
    next.disabled = selected >= last;
  }
  function measure() {
    if (!covers.isConnected) return;
    step = (slots[slots.length - 1].offsetLeft - slots[0].offsetLeft) / (slots.length - 1);
    origin = slots[0].offsetLeft - (covers.clientWidth - slots[0].offsetWidth) / 2;
    // Wide screens keep five covers in view even at either end.
    first = Math.max(0, Math.round(-origin / step));
    last = slots.length - 1 - first;
    selected = Math.max(first, Math.min(last, selected));
    covers.scrollLeft = origin + selected * step;
    align();
  }
  const observer = new ResizeObserver(() => {
    if (!covers.isConnected) observer.disconnect();
    else measure();
  });
  observer.observe(covers);
  measure();
  covers.onscroll = align;
  function moveTo(index) {
    const target = Math.max(first, Math.min(last, index));
    const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
    covers.scrollTo({ left: origin + target * step, behavior });
  }
  prev.onclick = () => moveTo(selected - 1);
  next.onclick = () => moveTo(selected + 1);
  covers.addEventListener('focusin', event => {
    if (event.target.matches('.creator:focus-visible')) moveTo(Number(event.target.dataset.index));
  });
}
