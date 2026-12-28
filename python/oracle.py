"""The Syndrome Drain game: six attacks that each need to decode only one of many syndromes.

Your job is to predict how much work each attack takes.

This file is a separate Python version of the game on the page. As in the page's toy-DOOM lab, every
search is a real one: a fresh random code, real planted errors, and an attacker who pairs left halves
with right halves until one pair explains one of the syndromes.
"""

import math
import secrets

from labkit.scenario import Game, Outcome, Round, Rules

EXERCISES = ("how-much-work",)
CASES = 6
SEARCHES = 120        # searches for each attack, each with a new code; their average counts
FACTOR = 1.3          # a prediction may be this many times too high or too low
HALF = 48             # positions in each half of an error; three of them hold an error, so 6 in all
BITS = range(14, 21)
SESSIONS = (1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 24, 32, 40, 48, 64)
PER_SESSION = (1, 1, 4, 8, 16)
LOW, HIGH = 70, 900   # no attack in the game is expected to need less or more work than this
MOST = 256            # syndromes in one attack
REFERENCE = {"syndrome_bits": 16, "syndromes": 1, "work": 454}
SHAPE = "the average number of syndrome computations, for example 250."


# ---------- The rules ----------

def read(item, place):
    if isinstance(item, bool) or not isinstance(item, (int, float)):
        raise TypeError(f"Item {place} of your list is not a number. Return {SHAPE}")
    return float(item)


def agrees(prediction, measured):
    return measured / FACTOR <= prediction <= measured * FACTOR


RULES = Rules("attack", f"each is {SHAPE}", read, agrees, lambda prediction: f"a work of {prediction:.0f} computations")


# ---------- Drawing the attacks ----------

def read_case(case):
    """The right answer, worked out from the reference, and five careless ones."""
    more_bits = case["syndrome_bits"] - REFERENCE["syndrome_bits"]
    sessions, syndromes = case["sessions"], case["sessions"] * case["syndromes_per_session"]
    work = REFERENCE["work"]
    return work * math.sqrt(2**more_bits / syndromes), {
        "twice the syndromes, half the work": work * math.sqrt(2**more_bits) / syndromes,
        "only the sessions count": work * math.sqrt(2**more_bits / sessions),
        "one more bit, twice the work": work * 2**more_bits / math.sqrt(syndromes),
        "more syndromes do not help": work * math.sqrt(2**more_bits),
        "the length of the syndrome does not matter": work / math.sqrt(syndromes),
    }


def draw_cases():
    """Draw six different attacks in which every careless rule is far off somewhere."""
    while True:
        cases = []
        while len(cases) < CASES:
            case = {"syndrome_bits": secrets.choice(BITS), "sessions": secrets.choice(SESSIONS),
                    "syndromes_per_session": secrets.choice(PER_SESSION)}
            if (LOW <= read_case(case)[0] <= HIGH and case not in cases
                    and case["sessions"] * case["syndromes_per_session"] <= MOST):
                cases.append(case)
        reading = [read_case(case) for case in cases]
        if all(any(far(careless[name], right) for right, careless in reading) for name in reading[0][1]):
            return cases


def far(careless, right):
    """A careless answer must miss by so much that luck cannot save it."""
    return max(careless / right, right / careless) > 1.7


# ---------- One real search ----------

class Dice:
    """Uniform places from 0 to 47. A byte of 240 or more is thrown away, so that no place is favoured."""

    def __init__(self):
        self.left = []

    def half(self):
        """Three different places in one half."""
        while True:
            if len(self.left) < 3:
                self.left = [byte % HALF for byte in secrets.token_bytes(4096) if byte < 240]
            take = self.left.pop
            first, second, third = take(), take(), take()
            if first != second != third != first:
                return first, second, third


DICE = Dice()


def search(bits, count):
    """Plant `count` errors and decode one of them. Return how many syndromes the attacker computed."""
    columns = [[secrets.randbits(bits) for _ in range(HALF)] for _ in range(2)]

    def syndrome(side, places):
        first, second, third = places
        return columns[side][first] ^ columns[side][second] ^ columns[side][third]

    targets = [syndrome(0, DICE.half()) ^ syndrome(1, DICE.half()) for _ in range(count)]
    seen, tried, work = ({}, {}), (set(), set()), 0
    while True:
        side = work % 2  # a left half, then a right half, and so on
        while True:
            places = first, second, third = DICE.half()
            name = 1 << first | 1 << second | 1 << third  # the same three places in another order are nothing new
            if name not in tried[side]:
                break
        tried[side].add(name)
        value = syndrome(side, places)
        work += 1
        seen[side].setdefault(value, places)
        other = seen[1 - side]
        wanted = [value ^ target for target in targets]  # the partners that would complete an error
        if not other.keys().isdisjoint(wanted):
            target, partner = next((target, other[one]) for target, one in zip(targets, wanted) if one in other)
            # Check the found error from scratch: does it really have this syndrome?
            if syndrome(1 - side, partner) ^ syndrome(side, places) != target:
                raise RuntimeError("the search reported an error that does not fit")
            return work


def replay(cases):
    outcomes = []
    for case in cases:
        bits, count = case["syndrome_bits"], case["sessions"] * case["syndromes_per_session"]
        average = sum(search(bits, count) for _ in range(SEARCHES)) / SEARCHES
        outcomes.append(Outcome(average, f"With {count} syndrome{'' if count == 1 else 's'} of {bits} bits, {SEARCHES} searches "
                                         f"took {average:.0f} syndrome computations on average."))
    return outcomes


def create_game(exercise, dealt=None):
    if exercise not in EXERCISES:
        raise ValueError(f"choose one of: {', '.join(EXERCISES)}")
    cases = dealt or draw_cases()
    names = [f"attack {number}" for number in range(1, len(cases) + 1)]
    return Game(RULES, Round({"searches": SEARCHES, "factor": FACTOR, "reference": dict(REFERENCE), "cases": cases}, names, lambda: replay(cases)))
