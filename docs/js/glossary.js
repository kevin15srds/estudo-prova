/**
 * Interactive Dictionary / Glossary module.
 * - Highlights terms ONLY when explicitly enabled (after an answer is selected).
 * - Shows a rich definition popover on hover (desktop) or click/tap (mobile & desktop).
 * - Pure DOM construction (no innerHTML) and native Popover API.
 */

let termMap = new Map();
let aliasToId = new Map();
let matcherRegex = null;
let popoverEl = null;
let activeTrigger = null;
let isPinned = false;
let openTimer = null;
let closeTimer = null;

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildMatcher(glossaryList) {
  termMap = new Map();
  aliasToId = new Map();
  const patterns = [];

  for (const entry of glossaryList || []) {
    if (!entry || !entry.id) continue;
    termMap.set(entry.id, entry);

    const candidates = new Set([entry.term, ...(entry.aliases || [])]);
    for (const rawAlias of candidates) {
      if (typeof rawAlias !== 'string') continue;
      const alias = rawAlias.trim();
      if (!alias) continue;
      // Skip very short non-uppercase words to prevent noisy matches
      const isShortAcronym = alias.length === 2 && /^[A-Z0-9]+$/.test(alias);
      if (alias.length < 3 && !isShortAcronym) continue;

      const key = alias.toLocaleLowerCase('pt-BR');
      if (!aliasToId.has(key)) {
        aliasToId.set(key, entry.id);
        patterns.push(alias);
      }
    }
  }

  // Longest match first so "Lei nº 14.133/2021" wins over "Lei" and "SQL Injection" wins over "SQL"
  patterns.sort((a, b) => b.length - a.length);
  if (patterns.length === 0) {
    matcherRegex = null;
    return;
  }

  const body = patterns.map(escapeRegex).join('|');
  // Unicode letter/digit boundaries prevent matching inside unrelated Portuguese words
  matcherRegex = new RegExp(`(?<![\\p{L}\\p{N}_])(${body})(?![\\p{L}\\p{N}_])`, 'giu');
}

/**
 * Returns a TextNode when disabled, or a DocumentFragment with clickable/hoverable
 * glossary term buttons when enabled (post-answer only).
 */
export function renderTextWithGlossary(text, enabled) {
  const safeText = text == null ? '' : String(text);
  if (!enabled || !matcherRegex || !safeText) {
    return document.createTextNode(safeText);
  }

  const frag = document.createDocumentFragment();
  matcherRegex.lastIndex = 0;
  let lastIndex = 0;
  let match;

  while ((match = matcherRegex.exec(safeText)) !== null) {
    const raw = match[0];
    const start = match.index;
    const termId = aliasToId.get(raw.toLocaleLowerCase('pt-BR'));
    if (!termId) continue;

    // For 2-letter acronyms require uppercase match in source text
    if (raw.length === 2 && raw !== raw.toUpperCase()) continue;

    if (start > lastIndex) {
      frag.append(document.createTextNode(safeText.slice(lastIndex, start)));
    }

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'glossary-term';
    btn.dataset.termId = termId;
    btn.setAttribute('aria-haspopup', 'dialog');
    btn.textContent = raw;
    frag.append(btn);

    lastIndex = start + raw.length;
  }

  if (lastIndex < safeText.length) {
    frag.append(document.createTextNode(safeText.slice(lastIndex)));
  }
  return frag;
}

function clearTimers() {
  if (openTimer) {
    clearTimeout(openTimer);
    openTimer = null;
  }
  if (closeTimer) {
    clearTimeout(closeTimer);
    closeTimer = null;
  }
}

export function closeGlossaryPopover() {
  clearTimers();
  isPinned = false;
  if (activeTrigger) {
    activeTrigger.classList.remove('is-active');
    activeTrigger = null;
  }
  if (popoverEl) {
    try {
      if (popoverEl.matches(':popover-open')) popoverEl.hidePopover();
    } catch {
      popoverEl.removeAttribute('data-open');
    }
  }
}

function renderPopoverContent(entry) {
  popoverEl.replaceChildren();

  const head = document.createElement('div');
  head.className = 'gp-head';

  const titleWrap = document.createElement('div');
  const cat = document.createElement('span');
  cat.className = 'gp-cat';
  cat.textContent = entry.category || 'Dicionário';

  const title = document.createElement('h3');
  title.className = 'gp-title';
  title.textContent = entry.term;
  titleWrap.append(cat, title);

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'gp-close';
  closeBtn.setAttribute('aria-label', 'Fechar definição');
  closeBtn.textContent = '✕';
  closeBtn.addEventListener('click', () => closeGlossaryPopover());

  head.append(titleWrap, closeBtn);
  popoverEl.append(head);

  if (entry.summary) {
    const sum = document.createElement('p');
    sum.className = 'gp-summary';
    sum.textContent = entry.summary;
    popoverEl.append(sum);
  }

  if (entry.details) {
    const det = document.createElement('p');
    det.className = 'gp-details';
    det.textContent = entry.details;
    popoverEl.append(det);
  }

  if (entry.example) {
    const ex = document.createElement('div');
    ex.className = 'gp-example';
    const strong = document.createElement('strong');
    strong.textContent = 'Exemplo / Contraste: ';
    ex.append(strong, document.createTextNode(entry.example));
    popoverEl.append(ex);
  }
}

function positionPopover(trigger) {
  const isMobile = window.innerWidth <= 600;
  popoverEl.classList.toggle('is-mobile-sheet', isMobile);

  if (isMobile) {
    popoverEl.style.left = '';
    popoverEl.style.top = '';
    popoverEl.style.width = '';
    return;
  }

  const gap = 8;
  const pad = 12;
  const tRect = trigger.getBoundingClientRect();
  const popRect = popoverEl.getBoundingClientRect();
  const pW = Math.min(360, window.innerWidth - pad * 2);
  const pH = popRect.height || 180;

  let left = tRect.left + tRect.width / 2 - pW / 2;
  left = Math.max(pad, Math.min(left, window.innerWidth - pW - pad));

  let top = tRect.bottom + gap;
  if (top + pH > window.innerHeight - pad) {
    const above = tRect.top - pH - gap;
    top = above >= pad ? above : Math.max(pad, window.innerHeight - pH - pad);
  }

  popoverEl.style.width = `${pW}px`;
  popoverEl.style.left = `${Math.round(left)}px`;
  popoverEl.style.top = `${Math.round(top)}px`;
}

function openPopoverFor(trigger, pinned) {
  const termId = trigger?.dataset?.termId;
  const entry = termMap.get(termId);
  if (!entry || !popoverEl) return;

  clearTimers();
  if (activeTrigger && activeTrigger !== trigger) {
    activeTrigger.classList.remove('is-active');
  }
  activeTrigger = trigger;
  activeTrigger.classList.add('is-active');
  isPinned = Boolean(pinned);

  renderPopoverContent(entry);
  try {
    if (!popoverEl.matches(':popover-open')) popoverEl.showPopover();
  } catch {
    popoverEl.setAttribute('data-open', '');
  }
  positionPopover(trigger);
}

function scheduleClose() {
  if (isPinned) return;
  clearTimeout(closeTimer);
  closeTimer = setTimeout(() => closeGlossaryPopover(), 220);
}

export function initGlossaryPopover(glossaryList) {
  buildMatcher(glossaryList);
  popoverEl = document.getElementById('glossary-popover');
  if (!popoverEl) return;

  // Keep open while pointer is over the popover content (WCAG 1.4.13 Hoverable)
  popoverEl.addEventListener('pointerenter', (e) => {
    if (e.pointerType === 'touch') return;
    if (closeTimer) {
      clearTimeout(closeTimer);
      closeTimer = null;
    }
  });
  popoverEl.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'touch') return;
    scheduleClose();
  });

  // Delegated hover (desktop pointer only)
  document.addEventListener('pointerover', (e) => {
    if (e.pointerType === 'touch') return;
    const trigger = e.target.closest?.('.glossary-term');
    if (!trigger) return;
    if (trigger === activeTrigger) {
      if (closeTimer) {
        clearTimeout(closeTimer);
        closeTimer = null;
      }
      return;
    }
    if (isPinned) return; // Keep clicked term pinned until user clicks another or closes
    clearTimers();
    const alreadyOpen = popoverEl.matches(':popover-open');
    openTimer = setTimeout(() => openPopoverFor(trigger, false), alreadyOpen ? 0 : 150);
  });

  document.addEventListener('pointerout', (e) => {
    if (e.pointerType === 'touch') return;
    const trigger = e.target.closest?.('.glossary-term');
    if (!trigger) return;
    const related = e.relatedTarget;
    if (related && (trigger.contains(related) || popoverEl.contains(related))) return;
    if (openTimer) {
      clearTimeout(openTimer);
      openTimer = null;
    }
    scheduleClose();
  });

  // Delegated click / tap / Enter (pins popover on desktop & opens bottom sheet on mobile)
  document.addEventListener('click', (e) => {
    const trigger = e.target.closest?.('.glossary-term');
    if (trigger) {
      e.preventDefault();
      e.stopPropagation();
      if (activeTrigger === trigger && isPinned) {
        closeGlossaryPopover();
      } else {
        openPopoverFor(trigger, true);
      }
    }
  });

  // Sync visual state when native light-dismiss or Escape closes the popover
  popoverEl.addEventListener('toggle', (e) => {
    if (e.newState === 'closed') {
      isPinned = false;
      if (activeTrigger) {
        activeTrigger.classList.remove('is-active');
        activeTrigger = null;
      }
    }
  });

  // Reposition smoothly on scroll/resize while open
  const reposition = () => {
    if (activeTrigger && popoverEl.matches(':popover-open')) {
      positionPopover(activeTrigger);
    }
  };
  window.addEventListener('resize', reposition);
  window.addEventListener('scroll', () => {
    if (window.innerWidth > 600 && !isPinned && activeTrigger) {
      closeGlossaryPopover();
    } else {
      reposition();
    }
  }, { passive: true });
}
