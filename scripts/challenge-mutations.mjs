/**
 * One deliberate mistake per entry, in the code that decides who wins the Challenge.
 * check-challenge-mutations.mjs applies them one at a time and requires the named test to fail.
 */
export const sourceFile = 'src/challenge/how-much-work.ts';
export const testFile = 'src/challenge';

const frame = 'src/challenge/scenario-game.ts';
const byHand = "reproduces every attack that was worked out by hand, with real searches";

export const mutations = [
  // The win and lose check.
  { name: 'a game with a wrong prediction is won', owner: 'is won only when every prediction is right', file: frame,
    before: 'won: right === cases.length',
    after: 'won: right >= cases.length - 1' },
  { name: 'a wrong prediction counts as right', owner: "is won in fresh games by the square root, and never by dividing by the number of syndromes",
    before: "return measured / FACTOR <= prediction && prediction <= measured * FACTOR;",
    after: "return !(measured / FACTOR <= prediction && prediction <= measured * FACTOR);" },
  // The lab's own outcome.
  { name: "the paper rule divides by the number of syndromes", owner: byHand,
    before: "right: work * Math.sqrt(more / syndromes),",
    after: "right: (work * Math.sqrt(more)) / syndromes," },
  { name: "only the sessions count", owner: byHand,
    before: "const targets = sessions * syndromes_per_session;",
    after: "const targets = sessions;" },
  { name: "the lookups are counted instead of the computations", owner: byHand,
    before: "computations += trial.enumerations;",
    after: "computations += trial.lookups;" },
];
