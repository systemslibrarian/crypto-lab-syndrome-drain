def predict(scenario) -> list[float]:
    info = scenario.info()
    reference = info["reference"]
    print("Reference:", reference["syndromes"], "syndrome of", reference["syndrome_bits"], "bits, work", reference["work"])

    answers = []
    for number, case in enumerate(info["cases"], 1):
        bits = case["syndrome_bits"]             # the length of a syndrome
        sessions = case["sessions"]              # how many sessions used the same public key
        per_session = case["syndromes_per_session"]  # how many syndromes the attacker gets from each session
        print("attack", number, "-", bits, "bits -", sessions, "sessions -", per_session, "syndromes from each")
        # TODO: how many syndromes does the attacker compute until one of the errors is found?
        # For now this says that no work is needed at all.
        answers.append(0)

    return answers  # one number for each attack, in the same order
