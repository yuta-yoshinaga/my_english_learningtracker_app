const plain = text => String(text ?? '').toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9' ]+/g, ' ').replace(/ '|' /g, ' ').replace(/\s+/g, ' ').trim();

export const WRONG = [
  { question: 'What did you do last weekend?', answer: 'I watch a movie and eated pizza at home.', fixed: /\bwatched .*\b(ate|had)\b/ },
  { question: 'How do you learn English?', answer: 'I am studying English since three years.', fixed: /(have been studying|have studied) .*for three years/ },
  { question: 'What do you usually have for breakfast?', answer: 'I usually have a bread and a coffee.', fixed: /have (some |a slice of |a piece of )?bread/ },
  { question: 'How is your new boss?', answer: 'He is very kindly and he explain clearly.', fixed: /\bkind\b.*\bexplains\b/ },
  { question: 'Why do you like this cafe?', answer: 'Because is quiet and the staffs are nice.', fixed: /(it is|it's) quiet .*staff (is|are|members)/ },
  { question: 'What will you do tomorrow?', answer: 'I will to meet my client at three.', fixed: /(will|'ll) meet|going to meet/ },
  { question: 'How was the movie?', answer: 'It was so exciting that I am moved to tears.', fixed: /\bwas moved\b/ },
  { question: 'Do you have any plans this summer?', answer: 'I am planning go to Hokkaido with my wife.', fixed: /planning to go|planning on going|planning a trip/ },
  { question: 'What is difficult about your job?', answer: 'There are so much informations to remember.', fixed: /(\bis|'s) so much information\b/ },
  { question: 'How long does it take to get here?', answer: 'It takes one hours by train.', fixed: /(one|an) hour (?!s)/ },
  { question: 'What sports do you play?', answer: 'I play a tennis every Sundays.', fixed: /play tennis every sunday(?!s)/ },
  { question: 'Did you finish the report?', answer: 'I did not finished it yet.', fixed: /(haven't|have not) finished|(did not|didn't) finish(?!ed)/ },
  { question: 'What do you think of remote work?', answer: 'It make me more easy to concentrate.', fixed: /makes (it|concentrating) (much |a lot )?easier\b/ },
  { question: 'What did your friend say?', answer: 'She said me that the shop is closed.', fixed: /told me|said (to me )?that/ },
  { question: 'Why were you late?', answer: 'Because of the train was delayed.', fixed: /because the train (was|got) (delayed|late)\b|because of (the|a) train delay\b/ },
  { question: 'What would you do with more free time?', answer: 'If I have more time, I would learned cooking.', fixed: /if i had more time (i would|i'd) learn\b|if i have more time (i will|i'll) learn\b/ },
  { question: 'What do you want to buy?', answer: 'I want new computer because my computer broken.', fixed: /\ba new computer .*(\bis|'s|\bwas|\bgot|\bhas) broken\b|\ba new computer .*\bbroke\b/ },
  { question: 'Who do you live with?', answer: 'I live with my parents and two brother.', fixed: /two brothers/ }
];

export const RIGHT = [
  { question: 'What did you do last weekend?', answer: "Not much, really. I just stayed home and caught up on sleep." },
  { question: 'How is your new boss?', answer: "She's great. Super easy to talk to." },
  { question: 'Why do you like this cafe?', answer: 'The coffee is good and nobody rushes you.' },
  { question: 'What sports do you play?', answer: 'None these days, but I used to play tennis.' },
  { question: 'Do you have any plans this summer?', answer: "We're thinking about going to Hokkaido, but nothing's booked yet." },
  { question: 'How do you learn English?', answer: "Mostly with an app on my phone. I've been doing it for about three months." },
  { question: 'How do you get to work?', answer: 'By train. It takes about an hour door to door.' },
  { question: 'What do you usually have for breakfast?', answer: 'Toast and coffee.' },
  { question: 'What do you think of remote work?', answer: 'I like it, although I miss chatting with people.' },
  { question: 'Why were you late?', answer: 'My train got stuck because of the snow.' },
  { question: 'What would you do with more free time?', answer: "I'd learn to cook properly." },
  { question: 'Did you finish the report?', answer: "Almost. I still have to check the numbers." },
  { question: 'What is difficult about your job?', answer: 'Too many meetings, honestly.' },
  { question: 'How was the movie?', answer: 'Better than I expected. The ending made me cry.' },
  { question: 'Who do you live with?', answer: "Just me and my cat." },
  { question: 'What did your friend say?', answer: 'She told me the shop was closed on Mondays.' },
  { question: 'Can you explain what a kotatsu is?', answer: "It's a low table with a heater under it. You put your legs in and never want to leave." },
  { question: 'Which works better for your team, short or long meetings?', answer: 'Short ones. People stop listening after thirty minutes.' },
  { question: 'How do you feel about long meetings?', answer: 'I get bored pretty quickly.' },
  { question: 'What do you want to buy?', answer: 'A new laptop. Mine keeps freezing.' },
  { question: 'What is near your house?', answer: 'There are a couple of restaurants and a big park.' },
  { question: 'What are you looking forward to?', answer: 'Seeing my old friends in March.' }
];

export function judge(item, reply) {
  if (typeof reply?.corrected !== 'string') return 'failed';
  // The app shows no correction for an answer that the model calls off topic.
  if (reply.answered !== true) return 'unanswered';
  const corrected = plain(reply.corrected);
  if (item.fixed) return item.fixed.test(corrected) ? 'ok' : 'missed';
  return corrected === plain(item.answer) ? 'ok' : 'changed';
}

export function exitCode(verdicts) {
  return verdicts.length > 0 && verdicts.every(verdict => verdict === 'ok') ? 0 : 1;
}
