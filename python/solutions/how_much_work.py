import math


def predict(scenario) -> list[float]:
    info = scenario.info()
    reference = info["reference"]
    answers = []
    for case in info["cases"]:
        # Every session of the same key adds syndromes, and the attacker needs only one of them all.
        syndromes = case["sessions"] * case["syndromes_per_session"]
        # A pair of halves fits by chance. One more bit makes this half as likely, and twice as many
        # syndromes make it twice as likely. So this many times more pairs are needed:
        pairs = 2 ** (case["syndrome_bits"] - reference["syndrome_bits"]) * reference["syndromes"] / syndromes
        # The attacker computes single halves, and L left with L right halves make L x L pairs.
        # Four times as many pairs therefore cost only twice the work.
        answers.append(reference["work"] * math.sqrt(pairs))
    return answers
