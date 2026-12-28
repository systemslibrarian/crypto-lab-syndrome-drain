"""Checks for the take-home kit. Run from the kit's folder: python3 -m unittest discover -s tests"""

import json
import math
import unittest

from kit_checks import ROOT, FrameChecks, oracle, run_game

ATTACKS = json.loads((ROOT / "fixtures" / "attacks.json").read_text(encoding="utf-8"))["cases"]


class SyndromeDrainTests(FrameChecks, unittest.TestCase):
    EXERCISE = "how-much-work"
    SOLUTION = STARTER = "how_much_work.py"
    # This program lets twice the syndromes halve the work.
    CONTROL = ("math.sqrt(pairs)", "math.sqrt(pairs / syndromes)")
    WRONG_ITEMS = ("454", None, True, [454], {"work": 454})

    def wrong(self, answer):
        return answer * 2

    def test_attacks_worked_out_by_hand_are_reproduced(self):
        cases = [one["case"] for one in ATTACKS]
        predicted = self.program()(run_game.open_oracle(oracle.create_game(self.EXERCISE, cases))[0])
        for one, prediction, outcome in zip(ATTACKS, predicted, oracle.replay(cases), strict=True):
            with self.subTest(one["why"]):
                self.assertAlmostEqual(prediction, one["work"], delta=0.6)
                self.assertAlmostEqual(oracle.read_case(one["case"])[0], one["work"], delta=0.6)
                self.assertTrue(oracle.agrees(one["work"], outcome.answer), outcome.why)

    def test_the_reference_is_the_formula_for_one_syndrome(self):
        # A pair fits with chance 1 in 2^16, and L computations make (L / 2)^2 pairs. The chance that no
        # pair fits is then about e^(-L^2 / 2^18), and its sum over all L is the root of pi times 2^8.
        self.assertEqual(round(math.sqrt(math.pi) * 2**8), oracle.REFERENCE["work"])

    def test_every_game_catches_each_careless_rule(self):
        for _ in range(2000):
            cases = oracle.draw_cases()
            self.assertEqual(len({tuple(case.values()) for case in cases}), oracle.CASES)
            reading = [oracle.read_case(case) for case in cases]
            for case, (right, _) in zip(cases, reading):
                self.assertTrue(oracle.LOW <= right <= oracle.HIGH and case["syndrome_bits"] in oracle.BITS)
                self.assertLessEqual(case["sessions"] * case["syndromes_per_session"], oracle.MOST)
            for name in reading[0][1]:
                self.assertTrue(any(oracle.far(careless[name], right) for right, careless in reading), name)

    def test_the_factor_counts_both_ways(self):
        for prediction, measured, right in ((130, 100, True), (130.1, 100, False), (100, 130, True), (99.9, 130, False),
                                            (0, 100, False), (-100, 100, False)):
            self.assertEqual(oracle.agrees(prediction, measured), right, (prediction, measured))

    def test_the_work_of_single_searches_is_spread_as_expected(self):
        count = 1500
        works = [oracle.search(14, 4) for _ in range(count)]
        mean = sum(works) / count
        spread = math.sqrt(sum((work - mean) ** 2 for work in works) / count)
        expected = math.sqrt(math.pi) * 2**7 / 2
        self.assertLess(abs(mean / expected - 1), 0.08)  # 0.52 / sqrt(1500) is 1.3 percent
        self.assertTrue(0.46 < spread / mean < 0.58)     # the root of 4 / pi - 1 is 0.52


if __name__ == "__main__":
    unittest.main()
