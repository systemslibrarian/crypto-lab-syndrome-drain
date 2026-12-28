import { describe, expect, it } from 'vitest';

import fixture from '../../python/fixtures/attacks.json';
import { agrees, createHowMuchWorkGame, drawCases, HIGH, isFar, LOW, MOST, readCase, runCase, type Case } from './how-much-work.ts';

/** A student's program, written again here from the rules of the game: 454 halves with every two bits less, and with four times the syndromes. */
const judge = ({ syndrome_bits, sessions, syndromes_per_session }: Case, twiceIsHalf = false): number => {
  const halvings = Math.log2(sessions * syndromes_per_session) / (twiceIsHalf ? 1 : 2) + (16 - syndrome_bits) / 2;
  return 454 / 2 ** halvings;
};

describe('How much work is left Challenge', () => {
  it('reproduces every attack that was worked out by hand, with real searches', () => {
    expect(fixture.cases).toHaveLength(8);
    for (const { why, case: one, work } of fixture.cases) {
      expect(agrees(work, runCase(one).answer), why).toBe(true);
      expect(Math.abs(readCase(one).right - work), why).toBeLessThanOrEqual(0.6);
      expect(Math.abs(judge(one) - work), why).toBeLessThanOrEqual(0.6);
    }
  }, 30_000);

  it('gives the program the attacks and the reference, and nothing about the outcome', async () => {
    const cases = fixture.cases.slice(0, 6).map((one) => one.case);
    expect(await createHowMuchWorkGame(cases).oracles.info!(null)).toEqual({
      searches: 120,
      factor: 1.3,
      reference: { syndrome_bits: 16, syndromes: 1, work: 454 },
      cases,
    });
  });

  it('is won in fresh games by the square root, and never by dividing by the number of syndromes', async () => {
    for (let trial = 0; trial < 5; trial += 1) {
      const cases = drawCases();
      const game = createHowMuchWorkGame(cases);
      expect(await game.finish(game.parseResult(cases.map((one) => judge(one))))).toMatchObject({ won: true, title: 'All 6 predictions are right' });
      const careless = createHowMuchWorkGame(cases);
      const lost = await careless.finish(careless.parseResult(cases.map((one) => judge(one, true))));
      expect(lost.won).toBe(false);
      expect(lost.detail).toMatch(/^Your program predicted a work of \d+ computations\. With \d+ syndromes? of \d+ bits, 120 searches took \d+ syndrome computations on average\./);
    }
  }, 60_000);

  it('draws six different attacks of a fair size, and all five careless rules miss by far every time', () => {
    for (let draw = 0; draw < 3000; draw += 1) {
      const cases = drawCases();
      const readings = cases.map(readCase);
      expect(new Set(cases.map((one) => JSON.stringify(one))).size).toBe(6);
      cases.forEach((one, place) => {
        expect(judge(one)).toBeCloseTo(readings[place]!.right, 6);
        expect(readings[place]!.right).toBeGreaterThanOrEqual(LOW);
        expect(readings[place]!.right).toBeLessThanOrEqual(HIGH);
        expect(one.sessions * one.syndromes_per_session).toBeLessThanOrEqual(MOST);
      });
      const careless = Object.keys(readings[0]!.careless) as (keyof (typeof readings)[0]['careless'])[];
      expect(careless).toHaveLength(5);
      for (const rule of careless) expect(readings.some((one) => isFar(one.careless[rule], one.right)), rule).toBe(true);
    }
  }, 30_000);

  it('accepts a work that is at most 1.3 times too high or too low', () => {
    expect([77, 100, 130].map((prediction) => agrees(prediction, 100))).toEqual([true, true, true]);
    expect([76, 131, 0, -100].map((prediction) => agrees(prediction, 100))).toEqual([false, false, false, false]);
  });
});
