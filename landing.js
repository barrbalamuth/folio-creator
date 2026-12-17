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
  const brand = (fill, d) => `<svg class="src-logo" viewBox="0 0 24 24" aria-hidden="true"><path fill="${fill}" d="${d}"/></svg>`;
  const mono = letter => `<span class="src-logo src-mono" aria-hidden="true">${letter}</span>`;
  const sources = [
    ['Linktree', 'linktr.ee/', brand('#43E55E','m13.73635 5.85251 4.00467-4.11665 2.3248 2.3808-4.20064 4.00466h5.9085v3.30473h-5.9365l4.22865 4.10766-2.3248 2.3338L12.0005 12.099l-5.74052 5.76852-2.3248-2.3248 4.22864-4.10766h-5.9375V8.12132h5.9085L3.93417 4.11666l2.3248-2.3808 4.00468 4.11665V0h3.4727zm-3.4727 10.30614h3.4727V24h-3.4727z')],
    ['Beacons', 'beacons.ai/', mono('b')],
    ['Stan', 'stan.store/', mono('S')],
    ['Bio Sites', 'bio.site/', brand('#000','M22.655 8.719c-1.802-1.801-4.726-1.801-6.564 0l-7.351 7.35c-.45.45-.45 1.2 0 1.65.45.449 1.2.449 1.65 0l7.351-7.351c.899-.899 2.362-.899 3.264 0 .9.9.9 2.364 0 3.264l-7.239 7.239c.9.899 2.362.899 3.263 0l5.589-5.589c1.836-1.838 1.836-4.763.037-6.563zm-2.475 2.437c-.451-.45-1.201-.45-1.65 0l-7.354 7.389c-.9.899-2.361.899-3.262 0-.45-.45-1.2-.45-1.65 0s-.45 1.2 0 1.649c1.801 1.801 4.726 1.801 6.564 0l7.351-7.35c.449-.487.449-1.239.001-1.688zm-2.439-7.35c-1.801-1.801-4.726-1.801-6.564 0l-7.351 7.351c-.45.449-.45 1.199 0 1.649s1.2.45 1.65 0l7.395-7.351c.9-.899 2.371-.899 3.27 0 .451.45 1.201.45 1.65 0 .421-.487.421-1.199-.029-1.649h-.021zm-2.475 2.437c-.45-.45-1.2-.45-1.65 0l-7.351 7.389c-.899.9-2.363.9-3.265 0-.9-.899-.9-2.363 0-3.264l7.239-7.239c-.9-.9-2.362-.9-3.263 0L1.35 8.719c-1.8 1.8-1.8 4.725 0 6.563 1.801 1.801 4.725 1.801 6.564 0l7.35-7.351c.451-.488.451-1.238 0-1.688h.002z')],
    ['bio.link', 'bio.link/', brand('#000','M3.95192 4.6371V2.75605c0-.26354-.14223-.39521-.42679-.39521H2.2289V5.0323h1.29624c.28456 0 .4268-.13168.4268-.3952zm0 4.2839V6.96087c0-.13696-.03158-.23187-.09482-.28456-.06324-.06324-.1739-.09482-.33197-.09482H2.2289V9.3162h1.29624c.28456 0 .4268-.13168.4268-.39521zM0 .81166h4.17323c1.33842 0 2.00763.57962 2.00763 1.73882v1.77049c0 .77986-.23714 1.2699-.71143 1.4701.47429.17917.71143.63235.71143 1.35953v1.96013c0 1.1698-.6692 1.75466-2.00763 1.75466H0Zm7.56538 0h2.24468v10.05373H7.56538zm5.66357 0h2.11829c1.32777 0 1.9917.57962 1.9917 1.73882v6.56025c0 1.1698-.66393 1.75466-1.9917 1.75466h-2.1183c-1.33832 0-2.00753-.58486-2.00753-1.75466V2.55048c0-1.1592.6692-1.73882 2.00754-1.73882zm1.84948 7.99868V2.8667c0-.26353-.13696-.3952-.41096-.3952h-.75876c-.28455 0-.42678.13167-.42678.3952v5.94364c0 .26354.14223.39521.42678.39521h.75876c.274 0 .41096-.13167.41096-.3952zm5.03262 2.02892c-.75304 0-1.3634-.61045-1.3634-1.3634V9.3879c0-.75304.61036-1.3634 1.3634-1.3634.75295 0 1.3634.61036 1.3634 1.3634v.08796c0 .75295-.61045 1.3634-1.3634 1.3634zM2.25329 21.52851h2.8928v1.65983H.00859V13.13461h2.2447zm3.66888-8.3939h2.24469v10.05373h-2.2447zm7.9241 0h2.07078v10.05373h-2.02338l-2.19727-6.02272v6.02272H9.64144V13.13461h2.03921l2.16561 6.00698zm10.15373 0-2.02338 4.96367L24 23.18834h-2.43433l-1.94439-5.09006 1.94439-4.96367zm-6.67082 10.05373V13.13461h2.24469v10.05373Z')],
    ['Carrd', '', brand('#596CAF','M21.2539 18.4207 9.7457 23.9469a.5163.5163 0 0 1-.23.0531.5491.5491 0 0 1-.2832-.0796.5289.5289 0 0 1-.2478-.4513v-5.4732l-6.2165-2.6016c-.199-.084-.3274-.2743-.3274-.4911V.5324c0-.1814.093-.354.2478-.4513.1549-.0974.3495-.1062.5132-.031l11.964 5.743 5.6323-2.7034c.1638-.0796.3584-.0663.5133.031a.5289.5289 0 0 1 .2478.4513v14.3708c-.004.2036-.1195.3894-.3053.4779zM3.5027 1.3774v13.1718l5.482 2.2964v-2.646L5.538 12.8105c-.2699-.1106-.4026-.4203-.2965-.6902.1107-.2743.4204-.4027.6903-.2965l3.0529 1.23v-2.1724L5.538 9.492c-.2699-.1106-.4026-.4203-.2965-.6902.1107-.2743.4204-.4026.6903-.2965l3.0529 1.23v-.6326c0-.2036.115-.3894.3009-.4779l.7875-.3805-4.5617-2.0751c-.2654-.1195-.3849-.438-.2654-.7035.1194-.2655.438-.385.7035-.2655l5.367 2.4468 2.6148-1.2566zM20.493 4.4171 10.0466 9.4345v13.1939l10.4463-5.0219zm-8.4509 6.8668 5.9864-2.8936a.5279.5279 0 0 1 .708.2478c.1282.2654.0176.584-.2478.7079l-5.9864 2.8936a.5448.5448 0 0 1-.23.0531c-.1992 0-.385-.1106-.478-.3008-.1238-.261-.0132-.5797.2478-.708zm0 3.3184 5.9864-2.8936a.5279.5279 0 0 1 .708.2478c.1282.2654.0176.584-.2478.7079l-5.9864 2.8936a.5448.5448 0 0 1-.23.0531c-.1992 0-.385-.1106-.478-.3009-.1238-.2654-.0132-.5796.2478-.7079zm0 3.314 5.9864-2.8936a.5279.5279 0 0 1 .708.2477c.1282.2655.0176.584-.2478.708l-5.9864 2.8936a.5448.5448 0 0 1-.23.053c-.1992 0-.385-.1105-.478-.3008-.1238-.261-.0132-.5796.2478-.708z')],
    ['Any website', '', '']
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
        <div class="wordmark">${logo}Folio</div>
        <nav aria-label="Get started">
          <button type="button" id="how" aria-controls="tour">How it works</button>
          <button type="button" id="ex">Try an example ${arrow}</button>
        </nav>
      </header>
      <main>
        <div class="hero">
          <section class="intro" aria-labelledby="headline">
            <p class="eyebrow">The link in bio built for AI search</p>
            <h1 id="headline">When brands ask AI for a creator, be the answer.</h1>
            <p class="summary">Brands now ask ChatGPT, Claude and Gemini who to hire. Folio rebuilds your link in bio so AI can read it, understand your niche and recommend you for paid work.</p>
            <form id="impf" class="import-link" novalidate>
              <span class="chain" aria-hidden="true">${icons.link}</span>
              <span class="fix" id="pre" hidden></span>
              <input type="text" inputmode="url" enterkeyhint="go" id="impu" placeholder="Paste your link in bio"
                aria-label="Your link in bio address" autocomplete="url" autocapitalize="off" autocorrect="off"
                spellcheck="false" aria-describedby="err" required>
              <span class="fix" id="suf" hidden></span>
              <button type="submit" class="primary"><span>Import<i> my page</i></span> ${arrow}</button>
            </form>
            <p class="err" id="err" role="alert" hidden></p>
            <div class="sources" aria-label="Pages you can import">
              <span>Or pick yours</span>
              ${sources.map(([name, prefix, mark]) => `<button type="button" aria-pressed="false" data-prefix="${prefix}" data-suffix="${name === 'Carrd' ? '.carrd.co' : ''}">${mark}${name}</button>`).join('')}
            </div>
            <p class="start">Free to try. No account needed. Your current page stays as it is. <button type="button" id="blank">Or start from scratch</button></p>
          </section>
          <div class="hero-art" aria-hidden="true">
            <div class="ha-card ha-ask">
              <span class="ha-tag">A brand asks AI</span>
              <p><img src="images/ai/chatgpt.svg" alt="">Who should we hire for a headphone launch in Tokyo?</p>
            </div>
            <div class="ha-phone">
              <div class="ha-cover"><img src="images/music.webp" alt="">
                <div><b>Mika Ito</b><span>Independent artist and producer in Tokyo. New EP, Daylight, out now.</span></div>
              </div>
              <ul><li>Listen to Daylight</li><li>Tour dates</li><li>Bookings and brand work</li></ul>
              <div class="ha-askbar">Ask Mika anything…</div>
            </div>
            <div class="ha-card ha-answer">
              <span class="ha-tag">AI answers</span>
              <p><b>Mika Ito</b> is an independent artist and producer in Tokyo with a new EP, Daylight. Her page lists bookings and brand work.</p>
              <span class="ha-cite">${logo}folio · @mikaplays</span>
            </div>
            <small>Illustration of an AI answer that cites a Folio page</small>
          </div>
        </div>
        <section class="why" aria-labelledby="why-title">
          <h2 id="why-title">AI is the new talent scout.</h2>
          <ol>
            <li><b>Brands search with AI now.</b> A marketer asks for “the best trail running creators in Europe” and contacts the names that come back.</li>
            <li><b>A list of buttons tells AI nothing.</b> Most link-in-bio pages show a name and some links. They don’t say your niche, your audience or who you’ve worked with.</li>
            <li><b>Folio says it for you.</b> It keeps your links and adds what you make, who it’s for and how to book you, in words AI can quote.</li>
          </ol>
        </section>
        <section class="showcase" aria-labelledby="show-title">
          <div class="show-head"><h2 id="show-title">Start from a creator like you.</h2><p>Open an example, change anything, make it yours.</p></div>
          <div class="covers">${cards}</div>
          <div class="cover-controls">
            <button type="button" aria-label="Previous example">${arrow}</button>
            <span>Explore examples</span>
            <button type="button" aria-label="Next example">${arrow}</button>
          </div>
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
  const pre = find('#pre');
  const suf = find('#suf');
  const chips = [...root.querySelectorAll('.sources [data-prefix]')];
  const paste = 'Paste your link in bio';
  const isUrl = value => /^https?:\/\//i.test(value) || /^[^\s/]+\.[a-z]{2,}(\/|$)/i.test(value);
  const pick = chip => {
    const on = chip && chip.getAttribute('aria-pressed') !== 'true' ? chip : null;
    chips.forEach(c => c.setAttribute('aria-pressed', String(c === on)));
    pre.textContent = on ? on.dataset.prefix : '';
    suf.textContent = on ? on.dataset.suffix : '';
    pre.hidden = !pre.textContent;
    suf.hidden = !suf.textContent;
    const handle = pre.textContent || suf.textContent;
    input.placeholder = handle ? 'yourname' : paste;
    input.setAttribute('aria-label', handle ? 'Your ' + on.textContent.trim() + ' name' : 'Your link in bio address');
    if (handle && isUrl(input.value.trim())) input.value = '';
    input.removeAttribute('aria-invalid');
    error.hidden = true;
    input.focus();
  };
  find('.sources').onclick = event => {
    const chip = event.target.closest('[data-prefix]');
    if (chip) pick(chip);
  };
  pre.onclick = suf.onclick = () => input.focus();
  find('#ex').onclick = () => onImport(null);
  input.oninput = () => {
    input.removeAttribute('aria-invalid');
    error.hidden = true;
  };
  find('#impf').onsubmit = event => {
    event.preventDefault();
    let value = input.value.trim();
    const fixed = pre.textContent || suf.textContent;
    if (fixed && value && !isUrl(value)) value = pre.textContent + value.replace(/^[@/]+|\/+$/g, '') + suf.textContent;
    if (!value || /\s/.test(value)) {
      input.setAttribute('aria-invalid', 'true');
      error.textContent = fixed ? 'Type the name on your page, like yourname.' : 'Enter a public link like linktr.ee/yourname.';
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
