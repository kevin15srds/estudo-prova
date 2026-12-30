import { loadCorpus, filterModulesByCargo, filterQuestionsByCargo, shuffle } from './data-loader.js';
import { defaultCardState, reviewCard, previewIntervals, isDue, isMastered } from './sm2.js';
import { loadState, saveState, touchStreak, exportBackup, importBackup, defaultState } from './storage.js';
import { buildSimuladoQuestions, scoreSimulado } from './simulado.js';
import { initGlossaryPopover, renderTextWithGlossary, closeGlossaryPopover } from './glossary.js';

const EXAM_DATE = new Date('2027-03-21T08:00:00-03:00');
const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E'];

const AREA_LABELS = {
  portugues: 'Língua Portuguesa',
  legislacao: 'Legislação e Fund. Adm.',
  especificos: 'Conhecimentos Específicos',
};

let corpus = null;
let state = loadState();
let currentView = 'trilha';
let activeSession = null; // { title, mode: 'trilha'|'revisar'|'erros', queue: [q], index: 0, answered: false, selected: null, results: [] }
let activeSimulado = null; // { cargo, size, questions, answers: {}, index: 0, finished: false, summary: null, startedAt }
let toastTimer = null;

// Safe DOM helper
function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'className') node.className = v;
    else if (k === 'textContent') node.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v === true) node.setAttribute(k, '');
    else node.setAttribute(k, String(v));
  }
  const list = Array.isArray(children) ? children : [children];
  for (const child of list) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 2800);
}

function daysUntilExam() {
  const diff = EXAM_DATE.getTime() - Date.now();
  return Math.max(0, Math.ceil(diff / (24 * 60 * 60 * 1000)));
}

function cargoLabel(cargos) {
  if (cargos.includes('tecnico') && cargos.includes('analista')) return '2 em 1 (Téc. + Analista)';
  if (cargos.includes('tecnico')) return 'Só Técnico em TI';
  return 'Só Analista Dev';
}

function getDueQuestions() {
  const pool = filterQuestionsByCargo(corpus.questions, state.cargoFilter);
  const now = Date.now();
  return pool
    .filter((q) => isDue(state.cards[q.id], now))
    .sort((a, b) => new Date(state.cards[a.id].dueDate) - new Date(state.cards[b.id].dueDate));
}

function getMistakeQuestions() {
  const set = new Set(state.mistakes);
  return filterQuestionsByCargo(corpus.questions, state.cargoFilter).filter((q) => set.has(q.id));
}

function updateChrome() {
  document.getElementById('streak-pill').textContent = `🔥 ${state.streak.count}`;
  document.getElementById('xp-pill').textContent = `⭐ ${state.xp}`;
  document.getElementById('cargo-filter').value = state.cargoFilter;
  document.getElementById('session-size-select').value = String(state.sessionSize);

  const dueCount = corpus ? getDueQuestions().length : 0;
  const dueBadge = document.getElementById('badge-due');
  dueBadge.textContent = String(dueCount);
  dueBadge.hidden = dueCount === 0;

  const mistCount = corpus ? getMistakeQuestions().length : 0;
  const mistBadge = document.getElementById('badge-mistakes');
  mistBadge.textContent = String(mistCount);
  mistBadge.hidden = mistCount === 0;

  for (const btn of document.querySelectorAll('.nav-tab')) {
    if (btn.dataset.view === currentView) {
      btn.setAttribute('aria-current', 'page');
    } else {
      btn.removeAttribute('aria-current');
    }
  }
}

function setView(view) {
  closeGlossaryPopover();
  currentView = view;
  if (view !== 'sessao') activeSession = null;
  updateChrome();
  render();
  document.getElementById('app-main').focus({ preventScroll: true });
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function render() {
  closeGlossaryPopover();
  const main = document.getElementById('app-main');
  main.replaceChildren();

  if (currentView === 'sessao' && activeSession) {
    main.append(renderSession());
    return;
  }
  if (currentView === 'trilha') {
    main.append(renderTrilha());
  } else if (currentView === 'revisar') {
    main.append(renderRevisar());
  } else if (currentView === 'erros') {
    main.append(renderErros());
  } else if (currentView === 'simulado') {
    main.append(renderSimuladoView());
  } else if (currentView === 'progresso') {
    main.append(renderProgresso());
  }
}

function renderTrilha() {
  const frag = document.createDocumentFragment();
  const visibleQuestions = filterQuestionsByCargo(corpus.questions, state.cargoFilter);
  const dueCount = getDueQuestions().length;
  const seenCount = visibleQuestions.filter((q) => Boolean(state.cards[q.id])).length;
  const masteredCount = visibleQuestions.filter((q) => isMastered(state.cards[q.id])).length;

  frag.append(
    el('section', { className: 'hero-banner' }, [
      el('div', {}, [
        el('h2', { textContent: `Faltam ${daysUntilExam()} dias para a prova (21/03/2027)` }),
        el('p', {
          textContent: `${visibleQuestions.length} questões ativas no seu perfil · ${seenCount} praticadas · ${masteredCount} dominadas · ${dueCount} para revisar hoje.`,
        }),
      ]),
      el('div', { className: 'hero-actions' }, [
        dueCount > 0
          ? el('button', {
              type: 'button',
              className: 'btn btn-primary',
              textContent: `Revisar agora (${dueCount})`,
              onClick: () => startReviewSession(),
            })
          : el('button', {
              type: 'button',
              className: 'btn btn-primary',
              textContent: `Sessão rápida (${state.sessionSize}q)`,
              onClick: () => startQuickNewSession(),
            }),
        el('button', {
          type: 'button',
          className: 'btn',
          textContent: 'Abrir Simulado',
          onClick: () => document.getElementById('simulado-dialog').showModal(),
        }),
      ]),
    ])
  );

  const visibleModules = filterModulesByCargo(corpus.modules, state.cargoFilter);
  for (const track of corpus.tracks) {
    const mods = visibleModules.filter((m) => m.trackId === track.id);
    if (mods.length === 0) continue;

    const tagClass = track.id === 'ti-tecnico' ? 'track-tag tecnico' : track.id === 'ti-analista' ? 'track-tag analista' : 'track-tag';

    const sec = el('section', { className: 'track-section' }, [
      el('div', { className: 'track-header' }, [
        el('h3', {}, [
          el('span', { textContent: track.icon, 'aria-hidden': 'true' }),
          track.title,
        ]),
        el('span', { className: tagClass, textContent: track.badge }),
      ]),
      el('div', { className: 'modules-grid' }, mods.map((m) => {
        const qs = visibleQuestions.filter((q) => q.moduleId === m.id);
        const total = qs.length;
        const seen = qs.filter((q) => Boolean(state.cards[q.id])).length;
        const mastered = qs.filter((q) => isMastered(state.cards[q.id])).length;
        const modDue = qs.filter((q) => isDue(state.cards[q.id])).length;
        const pct = total > 0 ? Math.round((seen / total) * 100) : 0;

        return el('article', { className: 'module-card' }, [
          el('div', { className: 'module-top' }, [
            el('div', {}, [
              el('h4', { className: 'module-title', textContent: m.title }),
              el('p', { className: 'module-desc', textContent: m.description }),
            ]),
            el('span', { className: 'module-icon', textContent: m.icon, 'aria-hidden': 'true' }),
          ]),
          el('div', { className: 'progress-wrap' }, [
            el('div', { className: 'progress-track' }, [
              el('div', { className: 'progress-fill', style: `width:${pct}%` }),
            ]),
            el('div', { className: 'progress-meta' }, [
              el('span', { textContent: `${seen}/${total} vistas · ${mastered} dom.` }),
              el('span', { textContent: modDue > 0 ? `${modDue} revisões` : `${pct}%` }),
            ]),
          ]),
          el('div', { className: 'module-actions' }, [
            el('button', {
              type: 'button',
              className: modDue > 0 ? 'btn btn-primary btn-sm' : 'btn btn-sm',
              textContent: modDue > 0 ? `Revisar / Estudar` : `Estudar (${Math.min(state.sessionSize, total)}q)`,
              onClick: () => startModuleSession(m),
            }),
          ]),
        ]);
      })),
    ]);
    frag.append(sec);
  }

  return frag;
}

function startModuleSession(mod) {
  const qs = filterQuestionsByCargo(corpus.questions, state.cargoFilter).filter((q) => q.moduleId === mod.id);
  const due = qs.filter((q) => isDue(state.cards[q.id]));
  const unseen = qs.filter((q) => !state.cards[q.id]);
  const rest = shuffle(qs.filter((q) => state.cards[q.id] && !isDue(state.cards[q.id])));

  const queue = [...shuffle(due), ...shuffle(unseen), ...rest].slice(0, state.sessionSize);
  if (queue.length === 0) {
    showToast('Nenhuma questão encontrada neste módulo.');
    return;
  }
  activeSession = {
    title: mod.title,
    mode: 'trilha',
    queue,
    index: 0,
    answered: false,
    selected: null,
    results: [],
  };
  currentView = 'sessao';
  updateChrome();
  render();
}

function startReviewSession() {
  const due = getDueQuestions();
  if (due.length === 0) {
    showToast('Tudo em dia! Nenhuma revisão pendente agora.');
    return;
  }
  activeSession = {
    title: 'Revisão Espaçada (SM-2)',
    mode: 'revisar',
    queue: due.slice(0, state.sessionSize),
    index: 0,
    answered: false,
    selected: null,
    results: [],
  };
  currentView = 'sessao';
  updateChrome();
  render();
}

function startQuickNewSession() {
  const pool = filterQuestionsByCargo(corpus.questions, state.cargoFilter);
  const unseen = shuffle(pool.filter((q) => !state.cards[q.id]));
  const queue = (unseen.length > 0 ? unseen : shuffle(pool)).slice(0, state.sessionSize);
  activeSession = {
    title: unseen.length > 0 ? 'Novas Questões do Edital' : 'Prática Livre',
    mode: 'trilha',
    queue,
    index: 0,
    answered: false,
    selected: null,
    results: [],
  };
  currentView = 'sessao';
  updateChrome();
  render();
}

function startMistakesSession(singleQuestionId = null) {
  const list = singleQuestionId
    ? [corpus.questionMap.get(singleQuestionId)].filter(Boolean)
    : shuffle(getMistakeQuestions()).slice(0, state.sessionSize);
  if (list.length === 0) {
    showToast('Caderno de Erros vazio!');
    return;
  }
  activeSession = {
    title: 'Caderno de Erros',
    mode: 'erros',
    queue: list,
    index: 0,
    answered: false,
    selected: null,
    results: [],
  };
  currentView = 'sessao';
  updateChrome();
  render();
}

function renderSession() {
  const wrap = el('div', { className: 'session-shell' });

  // Completed summary
  if (activeSession.index >= activeSession.queue.length) {
    const total = activeSession.results.length;
    const right = activeSession.results.filter((r) => r.isCorrect).length;
    const pct = total > 0 ? Math.round((right / total) * 100) : 0;

    wrap.append(
      el('div', { className: 'empty-state' }, [
        el('div', { className: 'emoji', textContent: pct >= 70 ? '🎉' : '💪' }),
        el('h3', { textContent: `Sessão concluída: ${right}/${total} (${pct}%)` }),
        el('p', { textContent: `Módulo: ${activeSession.title}. Suas revisões SM-2 já foram agendadas!` }),
        el('div', { className: 'hero-actions', style: 'justify-content:center;' }, [
          el('button', {
            type: 'button',
            className: 'btn btn-primary',
            textContent: 'Voltar para a Trilha',
            onClick: () => setView('trilha'),
          }),
          getDueQuestions().length > 0
            ? el('button', {
                type: 'button',
                className: 'btn',
                textContent: `Continuar revisando (${getDueQuestions().length})`,
                onClick: () => startReviewSession(),
              })
            : null,
        ]),
      ])
    );
    return wrap;
  }

  const q = activeSession.queue[activeSession.index];
  const pct = Math.round(((activeSession.index + (activeSession.answered ? 1 : 0)) / activeSession.queue.length) * 100);

  wrap.append(
    el('div', { className: 'session-topbar' }, [
      el('button', {
        type: 'button',
        className: 'btn btn-sm',
        textContent: '← Sair',
        onClick: () => setView(activeSession.mode === 'revisar' ? 'revisar' : activeSession.mode === 'erros' ? 'erros' : 'trilha'),
      }),
      el('div', { className: 'session-progress', 'aria-label': 'Progresso da sessão' }, [
        el('div', { className: 'session-progress-fill', style: `width:${pct}%` }),
      ]),
      el('span', { className: 'badge', textContent: `${activeSession.index + 1}/${activeSession.queue.length}` }),
    ])
  );

  const isCorrect = activeSession.answered && activeSession.selected === q.correct;
  const glossaryActive = activeSession.answered;
  const cargoClass = q.cargos.length === 2 ? 'badge brand' : q.cargos[0] === 'tecnico' ? 'badge info' : 'badge warn';

  const card = el('article', { className: 'q-card' }, [
    el('div', { className: 'q-meta' }, [
      el('span', { className: cargoClass, textContent: cargoLabel(q.cargos) }),
      el('span', { className: 'badge', textContent: AREA_LABELS[q.area] || q.area }),
      el('span', { className: 'badge', textContent: q.topic }),
      el('span', { className: 'badge', textContent: q.source }),
      glossaryActive
        ? el('span', { className: 'badge glossary-active-badge', textContent: '📖 Dicionário ativo (passe o mouse ou clique nos termos)' })
        : null,
    ]),
    el('p', { className: 'q-statement' }, renderTextWithGlossary(q.statement, glossaryActive)),
    el('div', { className: 'options-list' }, OPTION_LETTERS.map((letter) => {
      let cls = 'option-btn';
      if (glossaryActive) {
        if (letter === q.correct) cls += ' correct';
        else if (letter === activeSession.selected) cls += ' wrong';
        else cls += ' muted-opt';
        // Use a non-button container after answering so inline glossary <button>s are valid HTML & clickable
        return el('div', {
          className: `${cls} option-revealed`,
          'data-option': letter,
        }, [
          el('span', { className: 'option-letter', textContent: letter }),
          el('span', { className: 'option-text' }, renderTextWithGlossary(q.options[letter], true)),
        ]);
      }
      return el('button', {
        type: 'button',
        className: cls,
        'data-option': letter,
        onClick: () => handleSelectOption(letter),
      }, [
        el('span', { className: 'option-letter', textContent: letter }),
        el('span', { className: 'option-text', textContent: q.options[letter] }),
      ]);
    })),
  ]);

  if (activeSession.answered) {
    card.append(renderExplanationBox(q, isCorrect, activeSession.selected));
    const intervals = previewIntervals(state.cards[q.id]);
    card.append(
      el('div', { className: 'sm2-bar' }, [
        el('div', { className: 'sm2-prompt', textContent: 'Como foi recordar esta questão? (SM-2)' }),
        el('div', { className: 'sm2-grid' }, [
          el('button', { type: 'button', className: 'sm2-btn r1', onClick: () => handleRateCard(1) }, [
            el('span', { textContent: '1 · Errei' }),
            el('small', { textContent: intervals[1] }),
          ]),
          el('button', { type: 'button', className: 'sm2-btn r2', onClick: () => handleRateCard(2) }, [
            el('span', { textContent: '2 · Difícil' }),
            el('small', { textContent: intervals[2] }),
          ]),
          el('button', { type: 'button', className: 'sm2-btn r3', onClick: () => handleRateCard(3) }, [
            el('span', { textContent: '3 · Bom' }),
            el('small', { textContent: intervals[3] }),
          ]),
          el('button', { type: 'button', className: 'sm2-btn r4', onClick: () => handleRateCard(4) }, [
            el('span', { textContent: '4 · Fácil' }),
            el('small', { textContent: intervals[4] }),
          ]),
        ]),
        el('div', { className: 'kbd-hint', textContent: 'Atalhos: A–E para responder · 1–4 para avaliar (SM-2) · Enter para Bom/avançar' }),
      ])
    );
  } else {
    card.append(
      el('div', { className: 'kbd-hint', textContent: 'Atalho no PC: pressione A, B, C, D ou E para responder' })
    );
  }

  wrap.append(card);
  return wrap;
}

function renderExplanationBox(q, isCorrect, selectedLetter) {
  const wrongLetters = OPTION_LETTERS.filter((l) => l !== q.correct);
  return el('section', { className: 'explanation-box', 'aria-live': 'polite' }, [
    el('div', { className: `explanation-head ${isCorrect ? 'is-correct' : 'is-wrong'}` }, [
      el('span', {
        textContent: isCorrect
          ? `✅ Você acertou! Gabarito: ${q.correct}`
          : `❌ Você marcou ${selectedLetter} · Gabarito correto: ${q.correct}`,
      }),
      el('span', { className: 'badge', textContent: isCorrect ? '+10 XP' : 'Revisão ativa' }),
    ]),
    el('div', { className: 'explanation-body' }, [
      el('div', { className: 'exp-section' }, [
        el('h4', { textContent: `Por que a alternativa ${q.correct} está correta` }),
        el('p', {}, renderTextWithGlossary(q.explanation.correct, true)),
      ]),
      el('div', { className: 'exp-section' }, [
        el('h4', { textContent: 'Por que as demais estão incorretas' }),
        el('ul', { className: 'wrong-list' }, wrongLetters.map((l) =>
          el('li', { className: 'wrong-item' }, [
            el('strong', { textContent: `${l}) ` }),
            renderTextWithGlossary(q.explanation.wrong[l] || '', true),
          ])
        )),
      ]),
      q.explanation.legalRef
        ? el('div', { className: 'callout legal' }, [
            el('strong', { textContent: 'Base / Referência: ' }),
            renderTextWithGlossary(q.explanation.legalRef, true),
          ])
        : null,
      q.explanation.tip
        ? el('div', { className: 'callout tip' }, [
            el('strong', { textContent: 'Pegadinha da banca: ' }),
            renderTextWithGlossary(q.explanation.tip, true),
          ])
        : null,
    ]),
  ]);
}

function handleSelectOption(letter) {
  if (!activeSession || activeSession.answered) return;
  activeSession.selected = letter;
  activeSession.answered = true;
  render();
}

function handleRateCard(rating) {
  if (!activeSession || !activeSession.answered) return;
  const q = activeSession.queue[activeSession.index];
  const isCorrect = activeSession.selected === q.correct;

  state.cards[q.id] = reviewCard(state.cards[q.id], rating, isCorrect);
  touchStreak(state);
  state.xp += isCorrect ? 10 : 3;

  // Mistake notebook maintenance
  if (!isCorrect) {
    if (!state.mistakes.includes(q.id)) state.mistakes.push(q.id);
  } else if (rating >= 3) {
    state.mistakes = state.mistakes.filter((id) => id !== q.id);
  }

  saveState(state);
  updateChrome();

  activeSession.results.push({ id: q.id, isCorrect, rating });
  activeSession.index += 1;
  activeSession.answered = false;
  activeSession.selected = null;
  render();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function renderRevisar() {
  const due = getDueQuestions();
  const frag = document.createDocumentFragment();
  if (due.length === 0) {
    frag.append(
      el('div', { className: 'empty-state' }, [
        el('div', { className: 'emoji', textContent: '✨' }),
        el('h3', { textContent: 'Fila de revisão em dia!' }),
        el('p', { textContent: 'Nenhuma questão pendente no SM-2 para este perfil agora. Avance em novas questões na Trilha.' }),
        el('button', {
          type: 'button',
          className: 'btn btn-primary',
          textContent: `Estudar ${state.sessionSize} novas questões`,
          onClick: () => startQuickNewSession(),
        }),
      ])
    );
    return frag;
  }

  frag.append(
    el('section', { className: 'hero-banner' }, [
      el('div', {}, [
        el('h2', { textContent: `${due.length} questão(ões) pronta(s) para revisão` }),
        el('p', { textContent: 'O algoritmo SM-2 traz de volta primeiro o que está mais perto de você esquecer.' }),
      ]),
      el('button', {
        type: 'button',
        className: 'btn btn-primary',
        textContent: `Começar revisão (${Math.min(state.sessionSize, due.length)}q)`,
        onClick: () => startReviewSession(),
      }),
    ])
  );

  const list = el('div', { className: 'panel' }, [
    el('h3', { textContent: 'Próximas na fila' }),
    ...due.slice(0, 20).map((q) =>
      el('div', { className: 'sim-history-item' }, [
        el('div', {}, [
          el('strong', { textContent: q.topic }),
          el('span', { className: 'badge', style: 'margin-left:8px;', textContent: AREA_LABELS[q.area] }),
        ]),
        el('span', { className: 'badge', textContent: `Erros: ${state.cards[q.id]?.wrongCount || 0}` }),
      ])
    ),
  ]);
  frag.append(list);
  return frag;
}

function renderErros() {
  const list = getMistakeQuestions();
  const frag = document.createDocumentFragment();
  if (list.length === 0) {
    frag.append(
      el('div', { className: 'empty-state' }, [
        el('div', { className: 'emoji', textContent: '🏆' }),
        el('h3', { textContent: 'Caderno de Erros vazio!' }),
        el('p', { textContent: 'Toda questão que você errar aparece aqui automaticamente para você revisar até acertar com segurança.' }),
        el('button', { type: 'button', className: 'btn btn-primary', textContent: 'Ir para a Trilha', onClick: () => setView('trilha') }),
      ])
    );
    return frag;
  }

  frag.append(
    el('section', { className: 'hero-banner' }, [
      el('div', {}, [
        el('h2', { textContent: `${list.length} questão(ões) no Caderno de Erros` }),
        el('p', { textContent: 'Acerte avaliando como "Bom" ou "Fácil" para remover automaticamente da lista.' }),
      ]),
      el('button', {
        type: 'button',
        className: 'btn btn-primary',
        textContent: `Refazer erros (${Math.min(state.sessionSize, list.length)}q)`,
        onClick: () => startMistakesSession(),
      }),
    ])
  );

  for (const q of list) {
    frag.append(
      el('article', { className: 'mistake-item' }, [
        el('div', { className: 'q-meta', style: 'margin:0;' }, [
          el('span', { className: 'badge', textContent: AREA_LABELS[q.area] }),
          el('span', { className: 'badge', textContent: q.topic }),
          el('span', { className: 'badge brand', textContent: cargoLabel(q.cargos) }),
        ]),
        el('p', { style: 'margin:0;font-size:0.9rem;', textContent: q.statement.slice(0, 190) + (q.statement.length > 190 ? '...' : '') }),
        el('div', { style: 'display:flex;gap:8px;' }, [
          el('button', {
            type: 'button',
            className: 'btn btn-primary btn-sm',
            textContent: 'Refazer agora',
            onClick: () => startMistakesSession(q.id),
          }),
          el('button', {
            type: 'button',
            className: 'btn btn-sm',
            textContent: 'Marcar como resolvida',
            onClick: () => {
              state.mistakes = state.mistakes.filter((id) => id !== q.id);
              saveState(state);
              updateChrome();
              render();
              showToast('Questão removida do Caderno de Erros.');
            },
          }),
        ]),
      ])
    );
  }
  return frag;
}

function startSimulado(cargo, size) {
  const qs = buildSimuladoQuestions(corpus.questions, cargo, size);
  activeSimulado = {
    cargo,
    size: qs.length,
    questions: qs,
    answers: {},
    index: 0,
    finished: false,
    summary: null,
    startedAt: new Date().toISOString(),
  };
  currentView = 'simulado';
  updateChrome();
  render();
}

function finishSimulado() {
  const summary = scoreSimulado(activeSimulado.questions, activeSimulado.answers);
  activeSimulado.finished = true;
  activeSimulado.summary = summary;

  // Record mistakes and update streak/XP
  for (const qId of summary.wrongIds) {
    if (!state.mistakes.includes(qId)) state.mistakes.push(qId);
    state.cards[qId] = reviewCard(state.cards[qId], 1, false);
  }
  for (const q of activeSimulado.questions) {
    if (activeSimulado.answers[q.id] === q.correct) {
      const prev = state.cards[q.id] || defaultCardState();
      state.cards[q.id] = {
        ...prev,
        correctCount: prev.correctCount + 1,
        lastReviewed: new Date().toISOString(),
      };
    }
  }

  touchStreak(state);
  state.xp += 30 + summary.totalCorrect * 5;
  state.simulados.unshift({
    date: new Date().toISOString(),
    cargo: activeSimulado.cargo,
    size: activeSimulado.size,
    score: summary.score,
    passed: summary.passed,
    correct: summary.totalCorrect,
  });
  state.simulados = state.simulados.slice(0, 30);

  saveState(state);
  updateChrome();
  render();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function renderSimuladoView() {
  const frag = document.createDocumentFragment();
  if (!activeSimulado) {
    frag.append(
      el('div', { className: 'empty-state' }, [
        el('div', { className: 'emoji', textContent: '⏱️' }),
        el('h3', { textContent: 'Simulado com os pesos oficiais (Quadro 6)' }),
        el('p', {
          textContent: 'Português × 2,0 · Legislação × 1,0 · Conhecimentos Específicos × 2,0. Verifica automaticamente a nota mínima (≥ 60 pts) e o mínimo de 1 acerto em cada área.',
        }),
        el('button', {
          type: 'button',
          className: 'btn btn-primary',
          textContent: 'Configurar novo simulado',
          onClick: () => document.getElementById('simulado-dialog').showModal(),
        }),
      ])
    );
    return frag;
  }

  if (activeSimulado.finished) {
    const s = activeSimulado.summary;
    const cargoText = activeSimulado.cargo === 'tecnico' ? 'Técnico em TI' : 'Analista – Dev. de Sistemas';
    frag.append(
      el('section', { className: 'hero-banner' }, [
        el('div', {}, [
          el('h2', { textContent: `${s.passed ? '🎉 APROVADO no corte!' : '📚 Ainda abaixo do corte'} — ${s.score} / 100 pts` }),
          el('p', {
            textContent: `${cargoText} · ${s.totalCorrect}/${s.totalQuestions} acertos${s.zeroedAreas.length ? ` · Zerou em: ${s.zeroedAreas.map((a) => AREA_LABELS[a]).join(', ')}` : ' · Acertou em todas as áreas.'}`,
          }),
        ]),
        el('div', { className: 'hero-actions' }, [
          el('button', {
            type: 'button',
            className: 'btn btn-primary',
            textContent: 'Novo Simulado',
            onClick: () => document.getElementById('simulado-dialog').showModal(),
          }),
          el('button', {
            type: 'button',
            className: 'btn',
            textContent: 'Fechar resultado',
            onClick: () => { activeSimulado = null; render(); },
          }),
        ]),
      ])
    );

    const areaPanel = el('div', { className: 'panel' }, [
      el('h3', { textContent: 'Desempenho por área' }),
      ...Object.entries(s.areaStats).map(([k, v]) => {
        const pct = v.total > 0 ? Math.round((v.correct / v.total) * 100) : 0;
        return el('div', { className: 'area-row' }, [
          el('div', { className: 'area-row-head' }, [
            el('span', { textContent: `${AREA_LABELS[k]} (peso ${v.weight})` }),
            el('span', { textContent: `${v.correct}/${v.total} (${pct}%)` }),
          ]),
          el('div', { className: 'progress-track' }, [
            el('div', { className: 'progress-fill', style: `width:${pct}%` }),
          ]),
        ]);
      }),
    ]);
    frag.append(areaPanel);

    frag.append(el('h3', { style: 'margin:18px 0 10px;', textContent: 'Revisão comentada do simulado' }));
    activeSimulado.questions.forEach((q, idx) => {
      const chosen = activeSimulado.answers[q.id];
      const ok = chosen === q.correct;
      frag.append(
        el('article', { className: 'q-card', style: 'margin-bottom:14px;' }, [
          el('div', { className: 'q-meta' }, [
            el('span', { className: 'badge', textContent: `Questão ${idx + 1}` }),
            el('span', { className: 'badge', textContent: AREA_LABELS[q.area] }),
            el('span', { className: 'badge', textContent: q.topic }),
            el('span', { className: 'badge glossary-active-badge', textContent: '📖 Dicionário ativo' }),
          ]),
          el('p', { className: 'q-statement' }, renderTextWithGlossary(q.statement, true)),
          renderExplanationBox(q, ok, chosen || 'em branco'),
        ])
      );
    });
    return frag;
  }

  // Active simulado answering screen
  const q = activeSimulado.questions[activeSimulado.index];
  const answeredCount = Object.keys(activeSimulado.answers).length;
  const pct = Math.round((answeredCount / activeSimulado.size) * 100);
  const chosen = activeSimulado.answers[q.id];

  const wrap = el('div', { className: 'session-shell' }, [
    el('div', { className: 'session-topbar' }, [
      el('button', {
        type: 'button',
        className: 'btn btn-sm',
        textContent: 'Cancelar',
        onClick: () => { activeSimulado = null; render(); },
      }),
      el('div', { className: 'session-progress' }, [
        el('div', { className: 'session-progress-fill', style: `width:${pct}%` }),
      ]),
      el('span', { className: 'badge', textContent: `${activeSimulado.index + 1}/${activeSimulado.size} (${answeredCount} resp.)` }),
    ]),
    el('article', { className: 'q-card' }, [
      el('div', { className: 'q-meta' }, [
        el('span', { className: 'badge brand', textContent: activeSimulado.cargo === 'tecnico' ? 'Técnico em TI' : 'Analista Dev' }),
        el('span', { className: 'badge', textContent: AREA_LABELS[q.area] }),
        el('span', { className: 'badge', textContent: q.topic }),
      ]),
      el('p', { className: 'q-statement', textContent: q.statement }),
      el('div', { className: 'options-list' }, OPTION_LETTERS.map((letter) =>
        el('button', {
          type: 'button',
          className: `option-btn ${chosen === letter ? 'selected' : ''}`,
          onClick: () => {
            activeSimulado.answers[q.id] = letter;
            render();
          },
        }, [
          el('span', { className: 'option-letter', textContent: letter }),
          el('span', { className: 'option-text', textContent: q.options[letter] }),
        ])
      )),
      el('div', { style: 'display:flex;justify-content:space-between;gap:8px;margin-top:16px;flex-wrap:wrap;' }, [
        el('button', {
          type: 'button',
          className: 'btn',
          disabled: activeSimulado.index === 0,
          textContent: '← Anterior',
          onClick: () => { activeSimulado.index -= 1; render(); },
        }),
        activeSimulado.index < activeSimulado.size - 1
          ? el('button', {
              type: 'button',
              className: 'btn btn-primary',
              textContent: 'Próxima →',
              onClick: () => { activeSimulado.index += 1; render(); },
            })
          : el('button', {
              type: 'button',
              className: 'btn btn-primary',
              textContent: 'Finalizar e Corrigir',
              onClick: () => finishSimulado(),
            }),
      ]),
      answeredCount === activeSimulado.size && activeSimulado.index < activeSimulado.size - 1
        ? el('div', { style: 'margin-top:10px;text-align:center;' }, [
            el('button', {
              type: 'button',
              className: 'btn btn-primary btn-sm',
              textContent: 'Todas respondidas — Finalizar agora',
              onClick: () => finishSimulado(),
            }),
          ])
        : null,
    ]),
  ]);

  frag.append(wrap);
  return frag;
}

function renderProgresso() {
  const frag = document.createDocumentFragment();
  const pool = filterQuestionsByCargo(corpus.questions, state.cargoFilter);
  const seen = pool.filter((q) => Boolean(state.cards[q.id])).length;
  const mastered = pool.filter((q) => isMastered(state.cards[q.id])).length;

  let totalRight = 0;
  let totalWrong = 0;
  const areaAcc = {
    portugues: { right: 0, wrong: 0, total: 0, seen: 0 },
    legislacao: { right: 0, wrong: 0, total: 0, seen: 0 },
    especificos: { right: 0, wrong: 0, total: 0, seen: 0 },
  };

  for (const q of pool) {
    const a = areaAcc[q.area];
    if (!a) continue;
    a.total += 1;
    const c = state.cards[q.id];
    if (c) {
      a.seen += 1;
      a.right += c.correctCount || 0;
      a.wrong += c.wrongCount || 0;
      totalRight += c.correctCount || 0;
      totalWrong += c.wrongCount || 0;
    }
  }
  const accPct = (totalRight + totalWrong) > 0 ? Math.round((totalRight / (totalRight + totalWrong)) * 100) : 0;

  frag.append(
    el('div', { className: 'stats-grid' }, [
      el('div', { className: 'stat-card' }, [
        el('div', { className: 'stat-val', textContent: `${daysUntilExam()}d` }),
        el('div', { className: 'stat-lbl', textContent: 'Até 21/03/2027' }),
      ]),
      el('div', { className: 'stat-card' }, [
        el('div', { className: 'stat-val', textContent: `${seen}/${pool.length}` }),
        el('div', { className: 'stat-lbl', textContent: 'Questões praticadas' }),
      ]),
      el('div', { className: 'stat-card' }, [
        el('div', { className: 'stat-val', textContent: String(mastered) }),
        el('div', { className: 'stat-lbl', textContent: 'Dominadas (SM-2)' }),
      ]),
      el('div', { className: 'stat-card' }, [
        el('div', { className: 'stat-val', textContent: `${accPct}%` }),
        el('div', { className: 'stat-lbl', textContent: 'Taxa de acerto' }),
      ]),
    ])
  );

  frag.append(
    el('div', { className: 'panel' }, [
      el('h3', { textContent: 'Desempenho por área do edital' }),
      ...Object.entries(areaAcc).map(([k, v]) => {
        const attempts = v.right + v.wrong;
        const pct = attempts > 0 ? Math.round((v.right / attempts) * 100) : 0;
        return el('div', { className: 'area-row' }, [
          el('div', { className: 'area-row-head' }, [
            el('span', { textContent: AREA_LABELS[k] }),
            el('span', { textContent: `${v.seen}/${v.total} vistas · ${attempts > 0 ? `${pct}% acerto` : 'sem tentativas'}` }),
          ]),
          el('div', { className: 'progress-track' }, [
            el('div', { className: 'progress-fill', style: `width:${pct}%` }),
          ]),
        ]);
      }),
    ])
  );

  const histPanel = el('div', { className: 'panel' }, [
    el('h3', { textContent: 'Histórico de Simulados' }),
    state.simulados.length === 0
      ? el('p', { style: 'margin:0;color:var(--muted);font-size:0.88rem;', textContent: 'Nenhum simulado concluído ainda.' })
      : el('div', {}, state.simulados.slice(0, 10).map((h) => {
          const dt = new Date(h.date).toLocaleDateString('pt-BR');
          return el('div', { className: 'sim-history-item' }, [
            el('span', { textContent: `${dt} · ${h.cargo === 'tecnico' ? 'Técnico TI' : 'Analista Dev'} (${h.size}q)` }),
            el('span', {
              className: `badge ${h.passed ? 'brand' : ''}`,
              textContent: `${h.score} pts · ${h.passed ? 'Aprovado' : 'Abaixo'}`,
            }),
          ]);
        })),
  ]);
  frag.append(histPanel);

  return frag;
}

// Theme toggle following Modern Web Guidance (two-state override vs system preference)
function setupThemeToggle() {
  const meta = document.querySelector('meta[name="color-scheme"]');
  const btn = document.getElementById('theme-toggle');

  const getSystemScheme = () => (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  const getEffectiveScheme = () => {
    const c = meta.content;
    if (c === 'light' || c === 'dark') return c;
    return getSystemScheme();
  };

  btn.addEventListener('click', () => {
    const current = getEffectiveScheme();
    const target = current === 'dark' ? 'light' : 'dark';
    const sys = getSystemScheme();
    try {
      if (target === sys) {
        localStorage.removeItem('color-scheme');
        meta.content = 'light dark';
      } else {
        localStorage.setItem('color-scheme', target);
        meta.content = target;
      }
    } catch {
      meta.content = target;
    }
  });

  window.addEventListener('storage', (e) => {
    if (e.key === 'color-scheme') {
      meta.content = e.newValue === 'light' || e.newValue === 'dark' ? e.newValue : 'light dark';
    }
  });
}

// Light-dismiss fallback for browsers without <dialog closedby> support
function setupDialogFallbacks() {
  if ('closedBy' in HTMLDialogElement.prototype) return;
  const outside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => { pressedOutside = outside(e, dialog); });
    dialog.addEventListener('pointerup', (e) => { if (pressedOutside && outside(e, dialog)) dialog.close(); });
  }
}

function setupEvents() {
  document.getElementById('cargo-filter').addEventListener('change', (e) => {
    state.cargoFilter = e.target.value;
    saveState(state);
    updateChrome();
    if (currentView !== 'sessao') render();
  });

  document.getElementById('session-size-select').addEventListener('change', (e) => {
    state.sessionSize = Number(e.target.value);
    saveState(state);
    showToast(`Sessão padrão ajustada para ${state.sessionSize} questões.`);
    if (currentView === 'trilha' || currentView === 'revisar') render();
  });

  for (const tab of document.querySelectorAll('.nav-tab')) {
    tab.addEventListener('click', () => setView(tab.dataset.view));
  }

  document.getElementById('backup-open-btn').addEventListener('click', () => {
    document.getElementById('backup-dialog').showModal();
  });

  document.getElementById('btn-export-json').addEventListener('click', () => {
    exportBackup(state);
    showToast('Backup JSON exportado!');
  });

  document.getElementById('import-file-input').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const txt = await file.text();
      state = importBackup(txt);
      updateChrome();
      render();
      document.getElementById('backup-dialog').close();
      showToast('Progresso importado com sucesso!');
    } catch (err) {
      showToast(`Erro ao importar: ${err.message}`);
    } finally {
      e.target.value = '';
    }
  });

  document.getElementById('btn-reset-progress').addEventListener('click', () => {
    const ok = window.confirm('Tem certeza que deseja zerar TODO o seu progresso salvo neste navegador?');
    if (!ok) return;
    state = defaultState();
    saveState(state);
    updateChrome();
    render();
    document.getElementById('backup-dialog').close();
    showToast('Progresso zerado.');
  });

  document.getElementById('simulado-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const cargo = document.getElementById('sim-cargo').value;
    const size = Number(document.getElementById('sim-size').value);
    document.getElementById('simulado-dialog').close();
    startSimulado(cargo, size);
  });

  // Keyboard shortcuts for fast PC study
  document.addEventListener('keydown', (e) => {
    if (e.target.matches('input, select, textarea') || document.querySelector('dialog[open]')) return;
    if (currentView !== 'sessao' || !activeSession) return;
    if (activeSession.index >= activeSession.queue.length) return;

    const k = e.key.toUpperCase();
    if (!activeSession.answered && OPTION_LETTERS.includes(k)) {
      e.preventDefault();
      handleSelectOption(k);
    } else if (activeSession.answered && ['1', '2', '3', '4'].includes(e.key)) {
      e.preventDefault();
      handleRateCard(Number(e.key));
    } else if (activeSession.answered && e.key === 'Enter') {
      e.preventDefault();
      handleRateCard(activeSession.selected === activeSession.queue[activeSession.index].correct ? 3 : 1);
    }
  });
}

async function init() {
  setupThemeToggle();
  setupDialogFallbacks();
  setupEvents();

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  try {
    corpus = await loadCorpus();
    initGlossaryPopover(corpus.glossary);
    updateChrome();
    render();
  } catch (err) {
    const main = document.getElementById('app-main');
    main.replaceChildren(
      el('div', { className: 'empty-state' }, [
        el('div', { className: 'emoji', textContent: '⚠️' }),
        el('h3', { textContent: 'Erro ao carregar os dados' }),
        el('p', { textContent: `${err.message}. Se abriu o HTML via duplo clique (file://), rode um servidor local (ex.: python -m http.server -d docs).` }),
      ])
    );
  }
}

init();
