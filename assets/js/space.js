// ── Panel logic ───────────────────────────────
const panel     = document.getElementById('panel');
const panelBody = document.getElementById('panel-body');
const solarView = document.getElementById('solar-system-view');
const panelDot  = document.getElementById('panel-dot');
const panelName = document.getElementById('panel-name');

const SECTIONS = {
  about:    { name: 'About',    dotColor: '#FFB020', render: renderAbout    },
  contact:  { name: 'Contact',  dotColor: '#f6d3b5', render: renderContact  },
  cv:       { name: 'CV',       dotColor: '#E88A5A', href: 'cv.pdf'         },
  research: { name: 'Research', dotColor: '#9cdcff', render: renderResearch },
};

// origin: DOM element OR {x, y} screen-pixel coords
let previousFocus;
window.openPanel = function (key, origin, push = true) {
  const sec = SECTIONS[key];
  if (!sec) return;

  // Link-only sections (the CV) open in the browser's own PDF viewer
  if (sec.href) {
    const w = window.open(sec.href, '_blank');
    if (w) w.opener = null;
    else location.href = sec.href;
    return;
  }

  let cx = '50%', cy = '50%';
  if (origin) {
    if (origin.nodeType) {
      const el = origin.querySelector('.planet') || origin;
      const r  = el.getBoundingClientRect();
      cx = Math.round(r.left + r.width  / 2) + 'px';
      cy = Math.round(r.top  + r.height / 2) + 'px';
    } else if (typeof origin.x === 'number') {
      cx = origin.x + 'px';
      cy = origin.y + 'px';
    }
  }
  panel.style.setProperty('--cx', cx);
  panel.style.setProperty('--cy', cy);

  panelDot.style.background = sec.dotColor;
  panelDot.style.boxShadow  = `0 0 8px ${sec.dotColor}`;
  panelName.textContent      = sec.name;

  panelBody.innerHTML = '';
  const inner = document.createElement('div');
  inner.className = 'panel-inner';
  sec.render(inner);
  // Only About and Contact use the social icon fonts.
  if (inner.querySelector('.social-icon') && !document.getElementById('social-icons-css')) {
    for (const href of ['assets/vendor/bootstrap-icons/bootstrap-icons.css',
                       'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css']) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      if (href.startsWith('assets/')) link.id = 'social-icons-css';
      document.head.append(link);
    }
  }
  panelBody.appendChild(inner);
  panelBody.scrollTop = 0;

  previousFocus = document.activeElement;
  solarView.inert = true;
  panel.inert = false;
  panel.querySelector('.back-btn').focus({preventScroll:true});
  requestAnimationFrame(() => panel.classList.add('open'));
  if (push) history.pushState({ section: key }, '', `#${key}`);
};

function dismissPanel() {
  panel.querySelector('dialog[open]')?.close();
  panel.classList.remove('open');
  panel.inert = true;
  solarView.inert = false;
  previousFocus?.focus({preventScroll:true});
}
window.closePanel = function () {
  // Keep the homepage inert until popstate finishes the back navigation.
  if (history.state?.section) return history.back();
  history.replaceState({}, '', location.pathname + location.search);
  dismissPanel();
};
function restorePanel() {
  const key = location.hash.slice(1);
  if (Object.hasOwn(SECTIONS, key)) {
    if (SECTIONS[key].href) location.replace(SECTIONS[key].href);
    else openPanel(key, null, false);
  } else if (!panel.inert) dismissPanel();
}
window.addEventListener('popstate', restorePanel);
window.addEventListener('DOMContentLoaded', restorePanel);
window.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !panel.inert && !panel.querySelector('dialog[open]')) {
    e.preventDefault();
    closePanel();
  }
});

// ── Section Renderers ─────────────────────────

function renderAbout(el) {
  el.innerHTML = `
    <h1 class="section-h1">Ritvik Sai Narayan</h1>
    <div class="about-grid">
      <div class="about-profile">
        <img src="assets/img/profile/profile.jpeg" alt="Ritvik Sai Narayan" class="profile-img">
        <div class="social-icons">
          <a href="https://www.linkedin.com/in/ritviksainarayan/" target="_blank" rel="noopener" class="social-icon" title="LinkedIn"><i class="bi bi-linkedin"></i></a>
          <a href="https://github.com/ritviksainarayan" target="_blank" rel="noopener" class="social-icon" title="GitHub"><i class="bi bi-github"></i></a>
          <a href="https://orcid.org/0009-0007-0488-5685" target="_blank" rel="noopener" class="social-icon" title="ORCID"><i class="fa-brands fa-orcid"></i></a>
        </div>
      </div>
      <div class="about-bio">
        <p>I am a first-year PhD student at <a href="https://physics.mit.edu/" target="_blank" rel="noopener">MIT</a> and a Thomas Frank &amp; Henry W. Kendall Fellow, working on exoplanet dynamics. I double-majored in Astrophysics and Economics at the <a href="https://www.astro.wisc.edu/" target="_blank" rel="noopener">University of Wisconsin–Madison</a>.</p>
        <p>I like thinking about the evolution of stars and exoplanets, from both observational and theoretical lenses. I also enjoy the data science and computational aspects of modern astronomy, and care about how to effectively communicate science results with meaningful visualizations.</p>
        <p>In my free time, I enjoy working out, binge-watching copious amounts of TV, and mindlessly supporting a Formula 1 team (<em>Forza Ferrari!</em>).</p>
      </div>
    </div>
  `;
}

// The Research panel reads only public data and keeps the bundled counts offline.
// Use data from a separate branch so scheduled updates do not rebuild Pages.
const citationFeed = 'https://raw.githubusercontent.com/ritviksainarayan/ritviksainarayan.github.io/scholar-citations/citations.json';
let citationRequest;
let requestedAt = 0;
function citationCounts() {
  if (!citationRequest || Date.now()-requestedAt > 3600000) {
    requestedAt=Date.now();
    citationRequest = fetch(citationFeed, {credentials:'omit',referrerPolicy:'no-referrer'})
      .then(response => response.ok ? response.json() : {})
      .catch(() => ({}));
  }
  return citationRequest;
}

function showCitations(box, entry) {
  if (!Number.isSafeInteger(entry?.count) || entry.count < 0 || !/^\d{4}-\d\d-\d\d$/.test(entry.updated)) return;
  const date = new Date(entry.updated+'T00:00:00Z');
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0,10)!==entry.updated) return;
  const stamp = box.querySelector('time');
  if (stamp.dateTime && stamp.dateTime > entry.updated) return;
  const supplemented = Number.isSafeInteger(entry.verifiedCount) && entry.verifiedCount > entry.count;
  const count = supplemented ? entry.verifiedCount : entry.count;
  box.querySelector('strong').textContent = count.toLocaleString('en-US');
  box.querySelector('.citation-label').textContent = count === 1 ? 'citation' : 'citations';
  stamp.dateTime = entry.updated;
  stamp.textContent = 'Updated: '+date.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
  if (typeof entry.cluster === 'string' && /^[0-9]{1,20}$/.test(entry.cluster)) {
    box.querySelector('.citation-link').href = 'https://scholar.google.com/scholar?oi=bibs&hl=en&cites='+entry.cluster;
  }
  box.title = supplemented
    ? 'Includes independently verified citations. Open the Google Scholar list.'
    : 'Google Scholar citation count';
  box.hidden = false;
}

function renderResearch(el) {
  const topics = researchTopics;
  const external = 'target="_blank" rel="noopener noreferrer"';
  const expand = '<svg aria-hidden="true" viewBox="0 0 20 20" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 8V3h5m4 0h5v5m0 4v5h-5m-4 0H3v-5"/></svg>';
  const list = new Intl.ListFormat('en-US',{type:'conjunction'});
  // Plain-text asymmetric uncertainties use value{+upper/−lower}.
  function typeset(value) {
    return value.replace(/([RM])⊕/g,'<i>$1</i><sub>⊕</sub>')
      .replace(/([\d.]+)\{(\+[\d.]+)\/(−[\d.]+)\}/g,
        '<span class="estimate">$1<span class="bounds"><sup>$2</sup><sub>$3</sub></span></span>');
  }
  function byline(authors) {
    const names = authors.map(a => a === 'Ritvik Sai Narayan' ? '<u>'+a+'</u>' : a);
    const full = list.format(names);
    if (names.length <= 7) return full;
    const show = new Set([0,1,authors.indexOf('Ritvik Sai Narayan'),names.length-1]);
    const short = names.flatMap((name,i) => show.has(i) ? [name] : show.has(i-1) ? ['…'] : []).join(', ');
    return `<span class="abridged">${short}</span><span class="unabridged" hidden>${full}</span>
      <button type="button" class="author-toggle" aria-expanded="false">All ${authors.length} authors</button>`;
  }
  function finding(label, text) {
    if (!Array.isArray(text)) return `<h4>${label}</h4><p>${typeset(text)}</p>`;
    return `<h4>${label}s</h4><ol>${text.map(item => `<li>${typeset(item)}</li>`).join('')}</ol>`;
  }
  function article(p) {
    const id = p.arxiv.split('v')[0];
    const source = 'https://arxiv.org/abs/'+id;
    const scholar = 'https://scholar.google.com/scholar?oi=bibs&amp;hl=en&amp;cites='+p.scholarCluster;
    return `
      <article class="paper" aria-labelledby="title-${p.id}">
        <header class="paper-heading">
          <div class="paper-meta">${p.journal}</div>
          <h3 id="title-${p.id}">${p.title}</h3>
          <p class="byline">${byline(p.authors)}</p>
        </header>
        <div class="paper-content">
          <div class="paper-links">
            ${p.doi ? `<a href="https://doi.org/${p.doi}" title="DOI ${p.doi}" ${external}>Publication</a>` : ''}
            <a class="arxiv-link" href="${source}" ${external}>
              <img src="assets/img/arxiv.png" width="1030" height="464" alt="arXiv">
            </a>
          </div>
          <div class="citation-info" data-arxiv="${id}" hidden>
            <a class="citation-link" href="${scholar}" ${external}>
              <strong></strong> <span class="citation-label"></span>
              <span class="visually-hidden"> for ${p.subject}. Open the Google Scholar list</span>
            </a>
            <time></time>
          </div>
          <div class="paper-findings">
            <div class="finding">${finding('Central Question', p.question)}</div>
            <div class="finding result">${finding('Result', p.result)}</div>
          </div>
        </div>
        <figure class="paper-plot ${p.width < p.height ? 'portrait' : p.width === p.height ? 'square' : 'landscape'}">
          <button type="button" class="expand-plot" aria-label="Enlarge ${p.subject} figure ${p.figure}" aria-haspopup="dialog">
            <img src="assets/img/research/${p.id}.png?fig=${p.figure}" loading="lazy" decoding="async"
                 width="${p.width}" height="${p.height}" alt="${p.alt}">
            <span class="expand-glyph">${expand}</span>
          </button>
          <figcaption>
            <a href="https://arxiv.org/pdf/${p.arxiv}#page=${p.page}" ${external} aria-label="Figure ${p.figure} in the ${p.subject} paper">Fig. ${p.figure}</a>
            <span>${p.caption}</span>
          </figcaption>
        </figure>
      </article>`;
  }

  el.classList.add('research');
  el.innerHTML = `
    <h1 class="visually-hidden">Research</h1>
    ${topics.map(t => `
      <section class="topic" aria-labelledby="topic-${t.id}">
        <h2 id="topic-${t.id}">${t.name}</h2>
        ${t.papers.map(article).join('')}
      </section>`).join('')}
    <dialog class="plot-view" aria-labelledby="plot-name" aria-describedby="plot-description">
      <div class="plot-bar">
        <h2 id="plot-name"></h2>
        <button type="button" class="plot-close" aria-label="Close figure" autofocus>×</button>
      </div>
      <div class="plot-scroll" tabindex="0" role="region" aria-label="Figure">
        <button class="plot-zoom" type="button" aria-label="Zoom in"><img alt=""></button>
      </div>
      <div class="plot-details">
        <p id="plot-description"></p>
        <a ${external}>View in paper</a>
      </div>
    </dialog>`;

  el.querySelectorAll('.author-toggle').forEach(button => {
    const all = button.textContent;
    button.onclick = () => {
      const wasOpen = button.getAttribute('aria-expanded') === 'true';
      button.parentElement.querySelector('.unabridged').hidden = wasOpen;
      button.parentElement.querySelector('.abridged').hidden = !wasOpen;
      button.setAttribute('aria-expanded', String(!wasOpen));
      button.textContent = wasOpen ? all : 'Show fewer';
    };
  });
  const papers = topics.flatMap(t => t.papers);
  const counters = el.querySelectorAll('.citation-info');
  counters.forEach((box, i) => showCitations(box, papers[i].citations));
  citationCounts().then(counts => {
    counters.forEach(box => showCitations(box, counts?.[box.dataset.arxiv]));
  });

  const viewer = el.querySelector('.plot-view');
  const stage = viewer.querySelector('.plot-scroll');
  const zoom = viewer.querySelector('.plot-zoom');
  const image = viewer.querySelector('img');
  function setZoom(large) {
    zoom.classList.toggle('zoomed', large);
    zoom.setAttribute('aria-label', large ? 'Zoom out' : 'Zoom in');
  }
  zoom.onclick = event => {
    const bounds = image.getBoundingClientRect();
    const x = event.detail ? (event.clientX - bounds.left) / bounds.width : .5;
    const y = event.detail ? (event.clientY - bounds.top) / bounds.height : .5;
    setZoom(!zoom.classList.contains('zoomed'));
    stage.scrollLeft = x * stage.scrollWidth - stage.clientWidth / 2;
    stage.scrollTop = y * stage.scrollHeight - stage.clientHeight / 2;
  };
  el.querySelectorAll('.expand-plot').forEach((button, i) => {
    button.onclick = () => {
      const p = papers[i];
      image.src = button.querySelector('img').src;
      image.alt = p.alt;
      viewer.style.setProperty('--aspect', p.width / p.height);
      viewer.querySelector('#plot-name').textContent = p.subject + ' · Figure\u00a0' + p.figure;
      viewer.querySelector('#plot-description').textContent = p.caption;
      viewer.querySelector('a').href = button.closest('figure').querySelector('a').href;
      setZoom(false);
      viewer.showModal();
    };
  });
  viewer.querySelector('.plot-close').onclick = () => viewer.close();
  viewer.onclick = e => { if (e.target === viewer) viewer.close(); };
}

function renderContact(el) {
  el.innerHTML = `
    <h1 class="section-h1">Contact</h1>
    <div class="contact-card">
      <p style="color:var(--text-muted);font-size:0.88rem">You can reach me at</p>
      <a href="mailto:ritviksn@mit.edu" class="contact-email">ritviksn [at] mit [dot] edu</a>
      <div style="margin-top:2rem;display:flex;justify-content:center;gap:1rem">
        <a href="https://www.linkedin.com/in/ritviksainarayan/" target="_blank" rel="noopener" class="social-icon" title="LinkedIn"><i class="bi bi-linkedin"></i></a>
        <a href="https://github.com/ritviksainarayan" target="_blank" rel="noopener" class="social-icon" title="GitHub"><i class="bi bi-github"></i></a>
        <a href="https://orcid.org/0009-0007-0488-5685" target="_blank" rel="noopener" class="social-icon" title="ORCID"><i class="fa-brands fa-orcid"></i></a>
      </div>
    </div>
    <p style="text-align:center;margin-top:2rem;font-size:0.75rem;color:var(--text-muted)">&copy; 2027 Ritvik Sai Narayan</p>
  `;
}

// One simulation clock drives the surface maps, orbits, and observing modes.
(() => {
  'use strict';
  const one = s => document.querySelector(s);
  const all = s => [...document.querySelectorAll(s)];
  const TAU = 2 * Math.PI;
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  const stage = one('#stage'), sky = one('#stars'), canvas = one('#solar-canvas');
  const ctx = canvas.getContext('2d'), chart = one('#chart'), trace = one('#trace');
  const line = trace.getContext('2d');
  const quantity = one('#quantity'), leave = one('#leave'), play = one('#toggle');
  const jump = one('#jump');
  const watch = one('.watch .trigger');
  const wavelength = one('#wavelength');
  const bands = [
    ['xray','X-ray','1 nm','#78daff'],
    ['uv','ultraviolet','160 nm','#bc9bff'],
    ['visible','visible','400–700 nm','#ffdda9'],
    ['nir','near IR','890 nm','#ff957c'],
    ['thermal','thermal IR','10 μm','#ff647e']
  ];
  let band='visible';
  const font = getComputedStyle(document.body).fontFamily;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = motion.matches, time = 0, lastFrame = null, eventStart = 0;
  let homePaused = paused;
  let mode = 'system', tilt, dpr, w, h, padding, plotW, plotH;
  let drag = null, hovered = null, drawn = [], dirty = true;
  const inclinations = {system:48, transit:90, rv:64, lens:0};
  let lensDone=false;
  const samples = [];
  const bodies = [
    // Section navigation is independent of the physical body and its texture.
    {key:'about',    surface:'sun',     period:0,    phase:0,    color:'#ffda9e', size:.151, rv:0},
    {key:'research', surface:'earth',   period:11,   phase:3.65, color:'#9cdcff', size:.074, rv:4.2},
    {key:'cv',       surface:'mars',    period:22,   phase:5.3,  color:'#ffad91', size:.052, rv:2.6},
    {key:'contact',  surface:'jupiter', period:44,   phase:.36,  color:'#f6d3b5', size:.115, rv:15.4}
  ];
  for (const b of bodies) {
    b.button = one('[data-section="'+b.key+'"]');
    const tab = one('[data-tab="'+b.key+'"]');
    for (const button of [b.button,tab]) {
      button.style.setProperty('--tone', b.color);
      button.onclick = () => openPanel(b.key, button);
    }
    b.button.onfocus = b.button.onblur = () => { dirty = true; };
    if (!b.period) continue;
    const btn = one('[data-jump="'+b.surface+'"]');
    btn.style.setProperty('--tone', b.color);
    b.jump = btn;
    btn.onclick = () => {
      // Seek the entire system together. Include a short lead-in when moving.
      // Restore the transit geometry and discard the unobserved time jump.
      orient(90);
      samples.length=0;
      const half = Math.asin((b.rad+bodies[0].rad)/b.orbit) / TAU;
      const target = .25 - b.phase/TAU - (paused ? 0 : half + .7/b.period);
      time = b.period * (target + Math.ceil(time/b.period - target));
      dirty = true;
    };
  }

  // Render each shortcut once, using the same surface as the orbiting body.
  function transitIcons() {
    for (const b of bodies.slice(1)) {
      if (b.jump.firstChild) continue;
      const icon = document.createElement('canvas');
      icon.width = icon.height = 64;
      icon.setAttribute('aria-hidden','true');
      window.Spheres.draw(icon.getContext('2d'),{b,x:.45,y:.24,z:-1},32,32,31,0,Math.PI/2,1);
      b.jump.append(icon);
    }
  }

  function positions(t, inclination) {
    return bodies.map(b => {
      if (!b.period) return { b, x:0, y:0, z:0 };
      const theta = b.phase + TAU*t/b.period;
      const y = b.orbit * Math.sin(theta);
      return { b, x:b.orbit*Math.cos(theta), y:y*Math.cos(inclination), z:y*Math.sin(inclination) };
    });
  }

  // Relative spectral radiance at a fixed visible flux. Normalize to a
  // Sun-like star, with an illustrative exposure for each detector.
  function stellarResponse() {
    if (band==='visible' || band==='xray') return null;
    const nm={uv:160,nir:890,thermal:10000}[band];
    const ratio=t=>Math.expm1(1.4388e7/(550*t))/Math.expm1(1.4388e7/(nm*t));
    const exposure={uv:.40,nir:.92,thermal:.49}[band];
    return [8200,12000,4900,6200,3400].map(t=>exposure*Math.sqrt(ratio(t)/ratio(5770)));
  }

  // Keep the same catalog across bands. Redraw only on resize or band change.
  function starfield() {
    const sw = innerWidth, sh = innerHeight;
    const g = fit(sky,sw,sh);
    let seed = 10077;
    const rand = () => (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
    const palette = ['#d4e4ff','#b8d4ff','#fcf0e0','#e6ebff','#ffd4ac'];
    const tint={xray:'#85d9ff',uv:'#b4aaff',nir:'#ffbf99',thermal:'#ff8279'}[band];
    const response=stellarResponse();
    const wash = g.createRadialGradient(sw*.72,sh*.12,0,sw*.72,sh*.12,Math.max(sw,sh)*.88);
    wash.addColorStop(0,'#03060d'); wash.addColorStop(.6,'#010205'); wash.addColorStop(1,'#000000');
    g.fillStyle=wash;
    g.fillRect(0,0,sw,sh);
    for (let i=0; i<sw*sh/690; i++) {
      const x=rand()*sw, y=rand()*sh, p=rand()**10;
      const size=.23+rand()*.3+p*.68, type=Math.floor(rand()*palette.length);
      let alpha=.18+rand()*.31+.5*p;
      if (band==='xray') {
        // Hot coronae form a sparse population independent of optical color.
        const activity=(Math.imul(i+1,2654435761)>>>0)/4294967296;
        if (activity<.957) continue;
        alpha=.38+.62*(activity-.957)/.043;
      } else if (response) {
        alpha*=response[type];
        if (alpha<.24) continue;
        alpha=Math.min(1,alpha);
      }
      const color=tint || palette[type];
      const r=tint ? .34+size*.62+alpha*.39 : size;
      if (tint ? alpha>.87 : p>.82) {
        const halo=g.createRadialGradient(x,y,0,x,y,5);
        halo.addColorStop(0,color+'50'); halo.addColorStop(1,color+'00');
        g.fillStyle=halo; g.fillRect(x-5,y-5,10,10);
      }
      g.fillStyle=color;
      g.globalAlpha=alpha;
      g.beginPath(); g.arc(x,y,r,0,TAU); g.fill();
      g.globalAlpha=1;
    }
  }

  // Watch events have their own optical measurements. Restore the slider's
  // selection when the visitor returns to the system, without seeking time.
  function selectBand() {
    const [next,name,range,color]=bands[mode==='system' ? wavelength.valueAsNumber : 2];
    document.body.dataset.band=next;
    one('#band-range').textContent=range;
    wavelength.setAttribute('aria-valuetext',name+', '+range);
    wavelength.parentElement.style.setProperty('--band-color',color);
    if (band===next) return;
    band=next;
    hovered=null;
    stage.classList.remove('target');
    starfield();
    dirty=true;
  }

  function fit(el,width,height) {
    el.width = Math.max(1,Math.round(width*dpr));
    el.height = Math.max(1,Math.round(height*dpr));
    const g=el.getContext('2d');
    g.setTransform(dpr,0,0,dpr,0,0);
    return g;
  }

  function resize() {
    dpr = Math.min(devicePixelRatio || 1,2);
    w = stage.clientWidth;
    h = Math.max(1,stage.clientHeight);
    padding = Math.min(190, Math.floor(h*.4));
    canvas.style.top = -padding+'px';
    canvas.style.width = w+'px';
    canvas.style.height = h+padding*2+'px';
    fit(canvas,w,h+padding*2);
    ctx.translate(0,padding);
    if (sky.width!==Math.round(innerWidth*dpr) || sky.height!==Math.round(innerHeight*dpr)) starfield();
    // Fit the largest (face-on) projection once per layout. Camera rotation
    // leaves the orbital radii, sphere sizes and horizontal scale untouched.
    // Leave room for the outer planet's fixed caption, even at full tilt.
    for (const b of bodies) {
      b.width = b.button.offsetWidth;
      b.height = b.button.offsetHeight;
    }
    const last = bodies.at(-1);
    const height = mode==='system' ? h-last.height : h;
    const base = Math.max(1, Math.min(w*.39, height*.429, 460));
    const size = Math.min(base*1.12,Math.max(base,190));
    const limit = Math.min(w,height)/2 - size*last.size - 2;
    const captionLimit = mode==='system' ? (w-last.width)/2-2 : w/2;
    const outer = Math.max(1, Math.min(base*1.07, Math.max(base,limit), captionLimit));
    orient(inclinations[mode]);
    for (const b of bodies) {
      b.orbit = outer*(b.period/last.period)**(2/3);
      b.rad = size*b.size;
    }
    if (mode!=='system') {
      plotW=trace.clientWidth; plotH=trace.clientHeight;
      fit(trace,plotW,plotH);
    }
    dirty=true;
  }

  function orient(degrees) {
    inclinations[mode]=clamp(degrees,0,90);
    tilt=inclinations[mode]*Math.PI/180;
    dirty=true;
  }

  // Keep only observations made since the current event or jump began.
  // A pinned 'now' marker gives the trace a fixed time scale as it grows.
  function plot(range) {
    const {title,sample,duration}=range;
    if (quantity.textContent!==title) quantity.textContent=title;
    const end=samples.at(-1);
    if (end && end.t===time) end.y=sample;
    else samples.push({t:time,y:sample});
    while (samples.length && samples[0].t<time-duration) samples.shift();

    window.EventScenes.historyCurve(line,plotW,plotH,font,mode,range,samples,time);
  }

  function draw(p,cx,cy,radius) {
    window.Spheres.draw(ctx,p,cx,cy,radius,time,tilt,dpr,band);
    if (mode==='system') drawn.push({b:p.b, x:cx, y:cy, z:p.z, r:radius});
  }

  function solarSystem() {
    const cx=w/2, cy=mode==='system' ? (h-bodies.at(-1).height)/2 : h/2;
    const posed=positions(time,tilt).sort((a,b)=>a.z-b.z);
    const detected=band==='xray' ? [bodies[0],bodies[3]] : bodies;
    window.EventScenes.orbits(ctx,cx,cy,detected,tilt);
    for (const p of posed) {
      const x=cx+p.x, y=cy+p.y, r=p.b.rad;
      if (detected.includes(p.b)) draw(p,x,y,r);
      else {
        p.b.button.style.visibility='hidden';
        if (!drawn.some(q=>Math.hypot(x-q.x,y-q.y)<q.r+r)) continue;
        // X-ray dark planets block only the emitting disks behind them.
        // Clip at the limb so first and last contact leave the glow intact.
        ctx.save();
        ctx.beginPath();
        for (const q of drawn) {
          ctx.moveTo(q.x+q.r,q.y);
          ctx.arc(q.x,q.y,q.r,0,TAU);
        }
        ctx.clip();
        ctx.beginPath(); ctx.arc(x,y,r,0,TAU); ctx.fillStyle='#010205'; ctx.fill();
        ctx.restore();
      }
    }
    if (mode==='transit') {
      plot({title:'transit light curve',color:'#a7d9fc',min:.26,max:1.085,
            sample:window.transitFlux(posed),duration:2*bodies[1].period});
    }
  }

  // The caption always travels directly below its own sphere. At a crossing
  // fade the obscured text in place, keeping the nearer caption legible.
  function labels() {
    const star=drawn.find(p=>p.b.surface==='sun');
    const active=hovered || bodies.find(b=>b.button.matches(':focus-visible'));
    for (const p of drawn) {
      p.eclipsed=p.z<0 && Math.hypot(p.x-star.x,p.y-star.y)<star.r+p.r;
      p.b.button.style.visibility=p.eclipsed?'hidden':'visible';
    }

    const placed=[];
    const frontFirst=drawn.slice().reverse();
    if (active) frontFirst.sort((a,b)=>Number(b.b===active)-Number(a.b===active));
    for (const p of frontFirst) {
      if (p.eclipsed) continue;
      const {b,x,y,r}=p;
      const top=y+r;
      b.button.style.transform='translate3d('+(x-b.width/2).toFixed(2)+'px,'+top.toFixed(2)+'px,0)';

      // Only fade when a sphere crosses the middle of the lettering. A
      // grazing pass over the edge of a button should not hide its name.
      const mid=top+b.height/2, hw=b.width/2-5, hh=b.height*.22;
      const covered=drawn.some(q=>q!==p && !q.eclipsed &&
        Math.hypot(Math.max(0,Math.abs(x-q.x)-hw*.5),mid-q.y)<q.r);
      const overlap=placed.some(q=>Math.abs(x-q.x)<hw+q.hw+2 && Math.abs(mid-q.mid)<hh+q.hh+1);
      const obscured=b!==active && (covered || overlap);
      b.button.classList.toggle('obscured',obscured);
      b.button.classList.toggle('lit',b===active);
      if (!obscured) placed.push({x,mid,hw,hh});

      if (b===active) {
        ctx.strokeStyle=b.color; ctx.lineWidth=1;
        ctx.beginPath(); ctx.arc(x,y,r+3,0,TAU); ctx.stroke();
      }
    }
  }

  function redraw() {
    dirty=false;
    drawn=[];
    ctx.clearRect(0,-padding,w,h+2*padding);
    ctx.save();
    if (mode==='lens') {
      const complete=window.EventScenes.lens(ctx,{w,h,elapsed:time-eventStart,bodies,draw,font,line,plotW,plotH});
      if (complete!==lensDone) {
        lensDone=complete;
        setPaused(paused);
      }
    } else if (mode==='rv') {
      window.EventScenes.rv(ctx,{w,h,time,bodies,positions,draw,plot,tilt,font});
    } else solarSystem();
    ctx.restore();
    if (mode==='system') labels();
  }

  function frame(now) {
    if (!paused && !lensDone && panel.inert && !document.hidden) {
      if (lastFrame!==null) time += (now-lastFrame)/1000;
      dirty=true;
    }
    lastFrame=now;
    if (dirty) redraw();
    requestAnimationFrame(frame);
  }
  document.addEventListener('visibilitychange',()=>{lastFrame=null;});

  function setPaused(stop) {
    paused=stop;
    const text=lensDone?'Replay microlensing event':paused?'Play motion':'Pause motion';
    play.setAttribute('aria-label',text); play.title=text;
    play.classList.toggle('replay',lensDone);
    play.querySelector('path').setAttribute('d',paused?'M8 0L43 22L8 44Z':'M6 0h10v44H6zM28 0h10v44H28z');
    lastFrame=null;
  }
  play.onclick=()=>{
    if (lensDone) {
      eventStart=time;
      lensDone=false;
      dirty=true;
      setPaused(false);
    } else setPaused(!paused);
  };
  motion.addEventListener('change',()=>{
    homePaused=motion.matches;
    setPaused(homePaused);
  });
  function find(e) {
    const key=e.target.closest('[data-section]')?.dataset.section;
    if (key) return bodies.find(b=>b.key===key);
    const rect=stage.getBoundingClientRect();
    for (let i=drawn.length-1;i>=0;i--) {
      const p=drawn[i];
      if (p.eclipsed) continue;
      if (Math.hypot(e.clientX-rect.left-p.x,e.clientY-rect.top-p.y)<=Math.max(18,p.r+4)) return p.b;
    }
    return null;
  }
  // Ignore horizontal motion. A swipe stays a gesture even if it reverses
  // direction or crosses a moving navigation target.
  function trackDrag(e) {
    const dy=e.clientY-drag.y;
    if (!drag.moved && Math.hypot(e.clientX-drag.x,dy)<5) return;
    drag.moved=true;
    if (mode==='lens') return;
    stage.classList.add('dragging');
    if (dy!==0 || drag.tilted) {
      drag.tilted=true;
      orient(drag.start+90*dy/clamp(h*.55,122,315));
    }
    hovered=null;
  }
  stage.onpointerdown=e=>{
    if (!e.isPrimary || e.button!==0) return;
    const b=find(e);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:inclinations[mode],b,moved:false};
    stage.setPointerCapture(e.pointerId);
  };
  stage.onpointermove=e=>{
    if (drag) {
      if (drag.id!==e.pointerId) return;
      trackDrag(e);
    } else {
      hovered=find(e);
      stage.classList.toggle('target',!!hovered);
      dirty=true;
    }
  };
  stage.onpointerup=e=>{
    if (!drag || e.pointerId!==drag.id) return;
    trackDrag(e);
    const {b,moved}=drag;
    drag=null;
    stage.classList.remove('dragging');
    if (b && !moved) openPanel(b.key,{x:e.clientX,y:e.clientY});
    hovered=null; dirty=true;
  };
  stage.onlostpointercapture=stage.onpointercancel=()=>{
    drag=null; stage.classList.remove('dragging');
  };
  stage.onpointerleave=()=>{hovered=null;dirty=true};
  // Pointer activation is handled above at the original hit position, so even
  // fast-moving targets work. Native keyboard button clicks still reach onclick.
  stage.addEventListener('click',e=>{
    if (e.detail>0) e.stopPropagation();
  },true);

  const dropdowns=all('.dropdown');
  function closeMenus() {
    for (const menu of dropdowns) {
      menu.querySelector('.trigger').setAttribute('aria-expanded','false');
      menu.querySelector('.options').hidden=true;
    }
  }
  for (const menu of dropdowns) {
    const trigger=menu.querySelector('.trigger'), list=menu.querySelector('.options');
    trigger.onclick=()=>{
      const show=list.hidden;
      closeMenus();
      list.hidden=!show;
      trigger.setAttribute('aria-expanded',String(show));
    };
    menu.onkeydown=e=>{
      if (e.key==='Escape') {
        e.stopPropagation(); closeMenus(); trigger.focus(); return;
      }
      if (!['ArrowUp','ArrowDown'].includes(e.key)) return;
      e.preventDefault();
      if (list.hidden) trigger.click();
      const items=[...list.children],index=items.indexOf(document.activeElement);
      const next=e.key==='ArrowDown'?index+1:(index<=0?items.length-1:index-1);
      items[next%items.length].focus();
    };
  }
  for (const name of ['pointerdown','focusin']) {
    document.addEventListener(name,e=>{
      if (!e.target.closest('.dropdown')) closeMenus();
    });
  }
  function selectMode(next) {
    // Each explicit watch selection starts playing. Returning home restores
    // the visitor's original playback choice, including reduced motion.
    if (mode==='system') homePaused=paused;
    mode=next;
    const home=mode==='system';
    lensDone=false;
    setPaused(home && homePaused);
    eventStart=time;
    closeMenus();
    document.body.classList.toggle('watching',!home);
    selectBand();
    leave.hidden=home; chart.hidden=home;
    samples.length=0;
    if (mode==='transit') {
      inclinations.transit=90;
      transitIcons();
    }
    if (mode==='lens') quantity.textContent='microlensing';
    const descriptions={
      lens:'Magnification over 30 simulated days. A brief planetary spike appears on the declining side of the stellar peak. A magnified inset shows the faint foreground star and planet.',
      transit:'Flux over time in seconds relative to now.',
      rv:'Radial velocity in meters per second over time in seconds relative to now.'
    };
    if (home) trace.removeAttribute('aria-description');
    else trace.setAttribute('aria-description',descriptions[mode]);

    stage.classList.toggle('locked',mode==='lens');
    stage.classList.remove('target');
    hovered=null;
    one('#labels').hidden=!home;
    jump.hidden=mode!=='transit';
    for (const el of all('[data-event]')) el.setAttribute('aria-current',String(el.dataset.event===mode));
    resize(); redraw();
    watch.focus({preventScroll:true});
  }
  all('[data-event]').forEach(el=>{el.onclick=()=>selectMode(el.dataset.event)});
  leave.onclick=()=>selectMode('system');
  window.addEventListener('keydown',e=>{
    if (e.defaultPrevented || !panel.inert || e.key!=='Escape') return;
    if (one('.trigger[aria-expanded=true]')) closeMenus();
    else if (mode!=='system') selectMode('system');
    else orient(48);
  });
  window.addEventListener('keydown',e=>{
    if (!panel.inert || mode==='lens' || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.target===wavelength || (e.key!=='ArrowUp' && e.key!=='ArrowDown')) return;
    e.preventDefault();
    orient(inclinations[mode]+(e.key==='ArrowDown'?4:-4));
  });
  wavelength.oninput=selectBand;
  setPaused(paused);
  resize();
  selectBand();
  new ResizeObserver(resize).observe(stage);
  window.addEventListener('resize',resize);
  document.fonts.ready.then(resize);
  requestAnimationFrame(frame);
})();
