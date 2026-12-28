/**
 * Challenge game: say how much work it takes to decode one syndrome out of many.
 *
 * Every game has six attacks. Each has its own syndrome length, its own number of sessions under one
 * public key and its own number of syndromes per session. The student gets the measured work of one
 * reference attack and predicts the work of the six. Then the lab runs 120 real toy-DOOM searches for
 * each attack and takes the average of the syndrome computations.
 */
import type { StudentGame } from 'crypto-lab-hidden-bit/experiments';

import { TOY_N, TOY_W, makeRng, makeToyCode, runDoomTrial } from '../doom.ts';
import { createScenarioGame, pick, randomBelow, type Outcome, type ScenarioRules } from './scenario-game.ts';

export const CASES = 6;
/** Searches for each attack, each with a new code. Their average counts. */
export const SEARCHES = 120;
/** A prediction may be this many times too high or too low. */
export const FACTOR = 1.3;
/** One measured attack: the root of pi times 2^8 computations for one syndrome of 16 bits. */
export const REFERENCE = { syndrome_bits: 16, syndromes: 1, work: 454 } as const;

const BITS = [14, 15, 16, 17, 18, 19, 20] as const;
const SESSIONS = [1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 24, 32, 40, 48, 64] as const;
const PER_SESSION = [1, 1, 4, 8, 16] as const;
/** No attack in the game is expected to need less or more work than this. */
export const LOW = 70;
export const HIGH = 900;
/** Syndromes in one attack. */
export const MOST = 256;
/** A search needs a few thousand computations at most, so this is never reached. */
const BUDGET = 200_000;

export interface Case {
  readonly syndrome_bits: number;
  readonly sessions: number;
  readonly syndromes_per_session: number;
}

const SHAPE = 'the average number of syndrome computations, for example 250.';

export function agrees(prediction: number, measured: number): boolean {
  return measured / FACTOR <= prediction && prediction <= measured * FACTOR;
}

export const rules: ScenarioRules<number> = {
  exercise: 'how-much-work',
  noun: 'attack',
  shape: `each is ${SHAPE}`,
  read(item, place) {
    if (typeof item !== 'number' || !Number.isFinite(item)) throw new Error(`Item ${place} of your list is not a number. Return ${SHAPE}`);
    return item;
  },
  agrees,
  say: (prediction) => `a work of ${prediction.toFixed(0)} computations`,
  toWire: (value) => value,
};

export interface Reading {
  readonly right: number;
  readonly careless: {
    readonly twiceIsHalf: number;
    readonly onlySessions: number;
    readonly bitDoublesWork: number;
    readonly syndromesDoNotHelp: number;
    readonly lengthDoesNotMatter: number;
  };
}

/** The right answer, worked out from the reference, and five careless ones. */
export function readCase({ syndrome_bits, sessions, syndromes_per_session }: Case): Reading {
  const more = 2 ** (syndrome_bits - REFERENCE.syndrome_bits);
  const syndromes = sessions * syndromes_per_session;
  const { work } = REFERENCE;
  return {
    right: work * Math.sqrt(more / syndromes),
    careless: {
      twiceIsHalf: (work * Math.sqrt(more)) / syndromes,
      onlySessions: work * Math.sqrt(more / sessions),
      bitDoublesWork: (work * more) / Math.sqrt(syndromes),
      syndromesDoNotHelp: work * Math.sqrt(more),
      lengthDoesNotMatter: work / Math.sqrt(syndromes),
    },
  };
}

/** A careless answer must miss by so much that luck cannot save it. */
export function isFar(careless: number, right: number): boolean {
  return Math.max(careless / right, right / careless) > 1.7;
}

/** Draw six different attacks in which every careless rule is far off somewhere. */
export function drawCases(): Case[] {
  for (;;) {
    const cases: Case[] = [];
    while (cases.length < CASES) {
      const one: Case = { syndrome_bits: pick(BITS), sessions: pick(SESSIONS), syndromes_per_session: pick(PER_SESSION) };
      const { right } = readCase(one);
      const isNew = !cases.some((other) => other.syndrome_bits === one.syndrome_bits && other.sessions === one.sessions && other.syndromes_per_session === one.syndromes_per_session);
      if (right >= LOW && right <= HIGH && one.sessions * one.syndromes_per_session <= MOST && isNew) cases.push(one);
    }
    const reading = cases.map(readCase);
    const names = Object.keys(reading[0]!.careless) as (keyof Reading['careless'])[];
    if (names.every((name) => reading.some((one) => isFar(one.careless[name], one.right)))) return cases;
  }
}

/* ---------- Running it ---------- */

/** Run 120 real searches with fresh codes and fresh planted errors, and average their work. */
export function runCase({ syndrome_bits, sessions, syndromes_per_session }: Case): Outcome<number> {
  const targets = sessions * syndromes_per_session;
  const rng = makeRng(randomBelow(2 ** 32));
  let computations = 0;
  for (let search = 0; search < SEARCHES; search += 1) {
    const code = makeToyCode(rng, TOY_N, syndrome_bits, TOY_W);
    const trial = runDoomTrial(targets, rng, BUDGET, code);
    if (!trial.solved) throw new Error('A search ran out of its budget, so its work was not measured. Run again.');
    computations += trial.enumerations;
  }
  const work = computations / SEARCHES;
  return {
    answer: work,
    why: `With ${targets} syndrome${targets === 1 ? '' : 's'} of ${syndrome_bits} bits, ${SEARCHES} searches took ${work.toFixed(0)} syndrome computations on average.`,
    evidence: { syndrome_bits, syndromes: targets, searches: SEARCHES, average_computations: work },
  };
}

/** One fresh game for the browser Challenge. */
export function createHowMuchWorkGame(cases: readonly Case[] = drawCases()): StudentGame<number[]> {
  return createScenarioGame(rules, {
    info: { searches: SEARCHES, factor: FACTOR, reference: { ...REFERENCE }, cases: cases.map((one) => ({ ...one })) },
    names: cases.map((_, place) => `attack ${place + 1}`),
    run: async () => {
      const outcomes: Outcome<number>[] = [];
      for (const one of cases) {
        outcomes.push(runCase(one));
        await new Promise((resolve) => setTimeout(resolve)); // let the page draw between two attacks
      }
      return outcomes;
    },
  });
}
