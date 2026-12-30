/**
 * Loads curriculum modules and all 5 curated question banks from ./data/*.json
 */

const DATA_FILES = [
  './data/q-portugues.json',
  './data/q-legislacao.json',
  './data/q-ti-comum.json',
  './data/q-ti-tecnico.json',
  './data/q-ti-analista.json',
];

export async function loadCorpus() {
  const [modulesRes, glossaryRes, ...questionResponses] = await Promise.all([
    fetch('./data/modules.json'),
    fetch('./data/glossary.json'),
    ...DATA_FILES.map((u) => fetch(u)),
  ]);

  if (!modulesRes.ok) {
    throw new Error(`Falha ao carregar modules.json (HTTP ${modulesRes.status})`);
  }
  const modulesData = await modulesRes.json();
  const glossary = glossaryRes.ok ? await glossaryRes.json() : [];

  const questions = [];
  for (let i = 0; i < questionResponses.length; i++) {
    const res = questionResponses[i];
    if (!res.ok) {
      throw new Error(`Falha ao carregar ${DATA_FILES[i]} (HTTP ${res.status})`);
    }
    const list = await res.json();
    for (const q of list) {
      questions.push(q);
    }
  }

  const questionMap = new Map(questions.map((q) => [q.id, q]));
  return {
    tracks: modulesData.tracks || [],
    modules: modulesData.modules || [],
    glossary,
    questions,
    questionMap,
  };
}

export function matchesCargo(itemCargos, cargoFilter) {
  if (cargoFilter === 'ambos') return true;
  return Array.isArray(itemCargos) && itemCargos.includes(cargoFilter);
}

export function filterQuestionsByCargo(questions, cargoFilter) {
  return questions.filter((q) => matchesCargo(q.cargos, cargoFilter));
}

export function filterModulesByCargo(modules, cargoFilter) {
  return modules.filter((m) => matchesCargo(m.cargos, cargoFilter));
}

export function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
