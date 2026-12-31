const speechForm = value => value.toLowerCase().replace(/[“”„‟]/g, '"').replace(/[‘’‛]/g, "'")
  .replace(/[.,!?;:"()[\]{}]/g, '').replace(/[-‐‑‒–—]/g, ' ').replace(/\s+/g, ' ').trim();

export function feedbackView(answer, feedback) {
  if (!feedback.answered) return { answered: false, corrected: null, mistakes: [], comment: feedback.comment.trim() };
  const corrected = feedback.corrected.trim();
  if (!corrected || speechForm(answer) === speechForm(corrected)) {
    return { answered: true, corrected: null, mistakes: [], comment: feedback.comment.trim() };
  }
  const mistakes = feedback.mistakes.filter(item => speechForm(item.from) !== speechForm(item.to))
    .slice(0, 2).map(({ from, to, why }) => ({ from, to, why }));
  return { answered: true, corrected, mistakes, comment: feedback.comment.trim() };
}
