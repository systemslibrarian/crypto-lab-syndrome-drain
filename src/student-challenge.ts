import starter from '../python/starters/how_much_work.py?raw';
import solution from '../python/solutions/how_much_work.py?raw';
import { mountScenarioPanel } from './challenge/panel';
import { createHowMuchWorkGame } from './challenge/how-much-work';

export function mountSyndromeDrainChallenge(panel: HTMLElement): void {
  mountScenarioPanel(panel, {
    lab: 'syndrome-drain',
    level: 'Advanced',
    goal: 'Predict how much work an attacker saves when many syndromes belong to one public key.',
    intro:
      'In the lab above, you ran one sweep and saw the work fall along a line as the number of syndromes grew. Here every attack has its own number of sessions and its own syndrome length. You get the measured work of a single attack and write the formula that gives all the others. Then the lab runs 120 real searches for each attack and compares.',
    rules:
      'Every game has 6 new attacks. Guessing wins fewer than 1 game in 500. A right formula does not lose by bad luck: the average of 120 searches is more than 1.3 times away from the expected work less than once in a million attacks. You win a game when all 6 predictions are right. An exception, a wrong return type or a timeout stops the run as an error, and an error is never counted as a win.',
    exercise: {
      id: 'how-much-work',
      label: 'Predict the work of six attacks',
      description:
        'Many sessions use the same public key, and an attacker collects the syndromes of all of them. It wants to decode only one, no matter which. For each attack you know how long a syndrome is, how many sessions there are and how many syndromes each session gives. Your program must predict how many syndromes the attacker computes on average before one error is found.',
      inputHint:
        'Return a list of 6 numbers, in the order of "cases": the average number of syndrome computations of each attack.',
      apiHint:
        'def predict(scenario) -> list[float]. Call scenario.info() with nothing between the parentheses. It returns a dictionary with "cases", a list of 6 attacks, with "reference", one attack that was already measured, and with "searches" and "factor", which are always 120 and 1.3. Each attack is a dictionary with "syndrome_bits", the length of a syndrome, with "sessions", the number of sessions that used the same public key, and with "syndromes_per_session", the number of syndromes that the attacker gets from each session. The reference has "syndrome_bits", "syndromes", which is the total number, and "work", its average number of syndrome computations.',
      explanation:
        'The success rate is the percentage of fresh games for which all your predictions were right. It shows that your formula describes how this toy search gets cheaper. The same law of the square root is used for real schemes, but their searches are far too large to run. The result says nothing about attacks of another kind.',
      card: {
        construction:
          'An error has weight 6, with three positions in the left half and three in the right half. The attacker computes the syndromes of left halves and of right halves and keeps them all. After each new one it checks whether it forms a pair with an older one: a left half and a right half together must give one of the collected syndromes. A random pair gives a certain syndrome with a chance of 1 in 2 to the power of the syndrome length.',
        game: 'The work is the number of syndromes of halves that the attacker computes. Looking them up in a table is not counted. The lab searches 120 times for each attack, every time with a new random code and new errors, and takes the average. Your prediction is right when it is at most 1.3 times too high or too low.',
        budget: 'Reading the facts is free, and you may do it up to 8 times. You get one list of answers per game.',
        predict:
          'Suppose that the attacker has computed 100 left halves and 100 right halves. How many pairs can it check? Before you run anything, decide what happens to this number when it computes twice as many halves.',
        notes: [
          'The code length is always 96, as in the lab above.',
          'One search can need much more or much less work than another, so only the average is compared.',
          'Some schemes give one syndrome for each session. BIKE gives many, because of its ring. The small numbers here stand for this difference; the toy code itself has no ring.',
        ],
        links: [
          { href: 'https://doi.org/10.1007/978-3-642-25405-5_4', label: 'Sendrier: Decoding One Out of Many' },
          { href: 'https://doi.org/10.1007/978-3-032-36264-3_24', label: 'May and Sá Diogo: multi-instance security degradation of code-based KEMs' },
        ],
      },
      starter,
      solution,
      solutionTitle: 'Count the pairs, not the halves.',
      prediction: 'Every fresh game is won: 100% success.',
      solutionExplanation:
        'First the program multiplies the sessions by the syndromes per session, because the attacker is content with any one of them. Then it asks how many pairs are needed compared with the reference. One more bit makes a pair fit half as often, so it takes twice as many pairs. Twice as many syndromes make a pair fit twice as often, so half of the pairs are enough. The last step is the important one. The attacker does not compute pairs, it computes halves, and twice as many halves on both sides give four times as many pairs. So the work changes only with the square root of the number of pairs. A program that lets twice the syndromes halve the work is wrong in every game. The true saving is smaller, but it never stops: every doubling of the sessions takes away half a bit.',
      createGame: () => createHowMuchWorkGame(),
    },
    returnShape:
      'In this lab, <code>predict(scenario)</code> returns a list of 6 numbers, for example <code>return [450, 230, 110, 320, 80, 640]</code>.',
    classroom: {
      steps: [
        'Run the starter without changing it. For one attack, work out how many syndromes the attacker has.',
        'Write down your six answers before you change the program.',
        'Finish the program and compare your measured success with your prediction.',
        'A public key is used for 16 times as many sessions as planned. Work out how much of the attacker’s work is left and how many bits are lost.',
        'Two schemes need the same work when the attacker has one syndrome. One gives a single syndrome for each session and the other gives 4096. Say how many sessions the first scheme can have before its work is as low as that of the second one after its first session. Then say why, in the chart above, the starting value of BIKE already includes this effect.',
      ],
      handIn: 'Hand in your program, the exported results and your answers to the last two steps.',
    },
  });
}
