// "Stuck at $100K": three decisions with a reason for every answer. Nothing is stored or sent.
const ROUNDS = [
  { title: 'The plateau', text: 'You make $100K a month. You made $100K three months ago too. You closed every deal yourself. What do you do?',
    lesson: 'Prove someone else can sell it before you hire a sales leader.', options: [
    ['Hire a VP of Sales', 'A big salary with no playbook to hand over. You would be paying someone to guess. It may be the right hire later.'],
    ['Get help selling what already works', 'The pitch works, but there is only one of you. Prove someone else can sell it, then hire.', true],
    ['Put $30K into ads', 'More leads for the one person who has no time to call them back: you.']] },
  { title: 'The first message', text: 'Your next buyer runs support at a software company. They just hired four people. AI drafted three openers. Which one do you send?',
    lesson: 'Open with something true about the buyer, not about you.', options: [
    ['“You just hired four support people. What broke?”', 'Short, real and about them. AI found the detail. A person chose it.', true],
    ['“I hope this finds you well. We are a leading provider of support solutions.”', 'It is about you, not them. Most people stop reading at “leading”.'],
    ['“URGENT: cut support costs 10x in 7 days!!!”', 'You cannot promise that, and the reader knows it.']] },
  { title: 'The quiet deal', text: 'The demo went well. They loved it. Then two weeks of nothing. What do you send?',
    lesson: 'Make it easy to say no. A clear no is better than a slow maybe.', options: [
    ['“Just checking in!”', 'That gives them no reason to reply.'],
    ['“20% off if you sign today.”', 'You cut your price to fix a problem nobody told you about.'],
    ['“Did something change? A no is fine. I would just rather know.”', 'Easy to answer and hard to ignore.', true]] },
];
const board = document.querySelector('#growth-game');
const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text) node.textContent = text; return node; };
let firstTry = 0;

function round(index, focus) {
  const { title, text, options } = ROUNDS[index], last = index === ROUNDS.length - 1;
  const heading = make('h2', '', title), choices = make('div', 'choices'), verdict = make('p', 'verdict'), next = make('button', 'btn primary', last ? 'See what you learned' : 'Next decision');
  let tries = 0;
  heading.tabIndex = -1; choices.setAttribute('role', 'group'); choices.setAttribute('aria-label', 'Your options'); verdict.setAttribute('role', 'status');
  next.type = 'button'; next.hidden = true; next.addEventListener('click', () => (last ? finish() : round(index + 1, true)));
  for (const [label, why, right] of options) {
    const button = make('button', 'choice', label); button.type = 'button'; choices.append(button);
    button.addEventListener('click', () => {
      if (!next.hidden || button.classList.contains('wrong')) return;
      tries += 1; button.classList.add(right ? 'right' : 'wrong');
      verdict.replaceChildren(make('strong', '', right ? 'Yes. ' : 'Not this one. '), why);
      if (right) { if (tries === 1) firstTry += 1; for (const other of choices.children) if (other !== button) other.disabled = true; next.hidden = false; }
    });
  }
  board.replaceChildren(make('p', 'hint', `Decision ${index + 1} of ${ROUNDS.length}`), heading, make('p', 'scene', text), choices, verdict, next);
  if (focus) { heading.focus({ preventScroll: true }); board.scrollIntoView({ block: 'nearest' }); }
}

function finish() {
  const heading = make('h2', '', `You got ${firstTry} of ${ROUNDS.length} on the first try.`), list = make('ul', 'ticks'), actions = make('div', 'actions'), again = make('button', 'btn', 'Play again');
  heading.tabIndex = -1; again.type = 'button'; again.addEventListener('click', () => { firstTry = 0; round(0, true); });
  list.append(...ROUNDS.map(({ lesson }) => make('li', '', lesson))); actions.append(again);
  board.replaceChildren(heading, list, actions); heading.focus({ preventScroll: true }); board.scrollIntoView({ block: 'nearest' });
}
round(0);
