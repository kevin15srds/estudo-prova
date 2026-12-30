/**
 * Official Quadro 6 simulator builder and scorer:
 * - Língua Portuguesa: 10q * weight 2.0 = 20 pts
 * - Legislação & Fund. Adm.: 20q * weight 1.0 = 20 pts
 * - Conhecimentos Específicos: 30q * weight 2.0 = 60 pts
 * Approval criteria (Item 9.4): score >= 60.0 AND >= 1 correct in EACH area.
 */

import { filterQuestionsByCargo, shuffle } from './data-loader.js';

export const AREA_WEIGHTS = {
  portugues: 2.0,
  legislacao: 1.0,
  especificos: 2.0,
};

export const SIMULADO_SPLITS = {
  20: { portugues: 3, legislacao: 7, especificos: 10 },
  30: { portugues: 5, legislacao: 10, especificos: 15 },
  60: { portugues: 10, legislacao: 20, especificos: 30 },
};

export function buildSimuladoQuestions(allQuestions, cargo, size) {
  const split = SIMULADO_SPLITS[size] || SIMULADO_SPLITS[30];
  const pool = filterQuestionsByCargo(allQuestions, cargo);

  const byArea = {
    portugues: shuffle(pool.filter((q) => q.area === 'portugues')),
    legislacao: shuffle(pool.filter((q) => q.area === 'legislacao')),
    especificos: shuffle(pool.filter((q) => q.area === 'especificos')),
  };

  // Order like the real exam: Português -> Legislação -> Específicos
  const selected = [
    ...byArea.portugues.slice(0, split.portugues),
    ...byArea.legislacao.slice(0, split.legislacao),
    ...byArea.especificos.slice(0, split.especificos),
  ];

  return selected;
}

export function scoreSimulado(questions, answersMap) {
  const areaStats = {
    portugues: { total: 0, correct: 0, weight: AREA_WEIGHTS.portugues },
    legislacao: { total: 0, correct: 0, weight: AREA_WEIGHTS.legislacao },
    especificos: { total: 0, correct: 0, weight: AREA_WEIGHTS.especificos },
  };

  let rawPoints = 0;
  let maxRawPoints = 0;
  const wrongIds = [];

  for (const q of questions) {
    const stat = areaStats[q.area];
    if (!stat) continue;
    stat.total += 1;
    maxRawPoints += stat.weight;

    const chosen = answersMap[q.id];
    if (chosen === q.correct) {
      stat.correct += 1;
      rawPoints += stat.weight;
    } else {
      wrongIds.push(q.id);
    }
  }

  const score = maxRawPoints > 0 ? Number(((rawPoints / maxRawPoints) * 100).toFixed(1)) : 0;
  const zeroedAreas = Object.entries(areaStats)
    .filter(([, s]) => s.total > 0 && s.correct === 0)
    .map(([k]) => k);

  const passed = score >= 60.0 && zeroedAreas.length === 0;

  return {
    score,
    rawPoints,
    maxRawPoints,
    areaStats,
    zeroedAreas,
    passed,
    wrongIds,
    totalCorrect: Object.values(areaStats).reduce((a, s) => a + s.correct, 0),
    totalQuestions: questions.length,
  };
}
