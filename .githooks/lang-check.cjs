/**
 * Detects Spanish text in commit messages and PR titles/bodies.
 * Team rule (2026-11-30): commits and PRs are written in English only.
 *
 * Heuristic score: Spanish verbs typical of commit messages = 2 points, Spanish stopwords = 1 point each
 * (distinct), accented letters = 1 point. A score >= 2 is treated as Spanish. A single domain word with an
 * accent ("Fix pádel price") passes; "Agrega turnos" or "de la grilla" do not.
 *
 * Shared by the git commit-msg hook and the Claude hook (.claude/hooks/english-git.cjs).
 */
const SPANISH_VERBS = new Set([
  'agrega', 'agregar', 'agregado', 'añade', 'corrige', 'corregir', 'arregla', 'arreglar', 'elimina', 'eliminar',
  'borra', 'quita', 'saca', 'actualiza', 'actualizar', 'cambia', 'cambiar', 'mejora', 'mejorar', 'refactoriza',
  'crea', 'crear', 'implementa', 'implementar', 'configura', 'sube', 'mueve', 'renombra', 'reemplaza', 'ajusta',
  'permite', 'evita', 'muestra', 'separa', 'extrae', 'limpia', 'documenta', 'prueba', 'pruebas', 'agregá',
  'también', 'cómo', 'qué', 'porque', 'según', 'después',
]);
const SPANISH_STOPWORDS = new Set([
  'de', 'del', 'la', 'las', 'el', 'los', 'para', 'con', 'que', 'en', 'por', 'una', 'se', 'al', 'y', 'sin',
  'cuando', 'desde', 'hasta', 'pero', 'si', 'más', 'este', 'esta', 'nuevo', 'nueva',
]);

function clean(text) {
  return String(text)
    .split(/\r?\n/)
    .filter((l) => !/^\s*#/.test(l) && !/co-authored-by:/i.test(l) && !/generated with \[claude code\]/i.test(l))
    .join('\n')
    .replace(/`[^`]*`/g, ' ') // code spans: identifiers, paths
    .replace(/https?:\/\/\S+/g, ' ');
}

function spanishScore(text) {
  const t = clean(text).toLowerCase();
  const words = t.match(/[a-záéíóúüñ]+/g) ?? [];
  let score = 0;
  const hits = new Set();
  for (const w of new Set(words)) {
    if (SPANISH_VERBS.has(w)) {
      score += 2;
      hits.add(w);
    } else if (SPANISH_STOPWORDS.has(w)) {
      score += 1;
      hits.add(w);
    }
  }
  if (/[áéíóúñ¿¡]/.test(t)) score += 1;
  return { score, hits: [...hits] };
}

function looksSpanish(text) {
  const r = spanishScore(text);
  return { spanish: r.score >= 2, ...r };
}

const HELP =
  'Commits and PRs in Cancha Ya must be written in English (imperative mood).\n' +
  'Examples: "Add recurring bookings screen", "Fix overlap for slots crossing midnight".\n' +
  'Spanish domain terms are fine inside backticks: "Add `turnos fijos` copy to the panel".';

module.exports = { looksSpanish, spanishScore, HELP };
