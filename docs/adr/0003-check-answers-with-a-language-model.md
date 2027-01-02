# 3. Check question answers with a language model

Status: accepted, 2026-12-31

## Context

Question cards only looked for a sentence pattern. They could not tell the learner what was wrong.

Gemma 4 (26B) on Workers AI gave the best corrections of the models tried. In a sample of 66 correct answers, the first
prompt changed 12. The current prompt changed none. On 18 new sentences with errors it corrected 17, and it left 22
correct sentences unchanged. The one it misses becomes "It makes me easier to concentrate."; until 2027-01-02 a check
that was too loose counted it as corrected. These were authored examples, not real transcription errors.

Re-measure with `node scripts/feedback-eval.mjs --models` when the model or prompt changes. It fails while any sentence
is wrong, so compare its list with the known miss above. Thinking mode was slow and sometimes returned empty replies, so
it is disabled.

## Decision

Question cards can send an answer to Cloudflare AI for feedback. A passcode is required. Answers are not stored or
logged. Feedback is optional and does not delay rating the card.

On failure, Cloudflare keeps only the failure kind, number, and time. It does not keep the answer text, recording, or passcode.

## Consequences

- The feedback can be wrong; the interface says so and keeps the model answers available.
- The evaluation only covers the examples above, so it does not establish accuracy on real learner answers.
