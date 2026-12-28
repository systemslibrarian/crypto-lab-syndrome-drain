# Syndrome Drain Python kit

This kit plays the same game as the
[Challenge on the page](https://systemslibrarian.github.io/crypto-lab-syndrome-drain/#challenge),
on your own computer. You need Python 3.10 or newer. There is nothing to install.

## Start here

1. Open `starters/how_much_work.py` and read it. It prints the six attacks of each game.
2. Run it. It says that no work is needed at all, so it wins no games yet.

   ```sh
   python3 run_game.py starters/how_much_work.py
   ```

3. Replace the TODO by your own formula.

On Windows, type `py` instead of `python3`.

## The exercise

Many sessions use the same public key. An attacker collects the syndromes of all these sessions and
wants to decode only one of them. The search is the one from the page's toy-DOOM lab: the attacker
computes the syndromes of left halves and of right halves of an error, one after the other, until a left
and a right half together give one of the collected syndromes. How many syndromes does the attacker
compute?

`scenario.info()` returns a dictionary:

| Name | Value |
| --- | --- |
| `reference` | one measured attack: `syndrome_bits` is 16, `syndromes` is 1 and `work` is 454 |
| `searches` | how many searches are averaged for each attack, always 120 |
| `factor` | how many times too high or too low your prediction may be, always 1.3 |
| `cases` | a list of six attacks |

Each attack is a dictionary:

| Name | Value |
| --- | --- |
| `syndrome_bits` | how many bits a syndrome has, from 14 to 20 |
| `sessions` | how many sessions used the same public key |
| `syndromes_per_session` | how many syndromes the attacker gets from each session |

The code always has length 96, and an error always has weight 6: three errors in the left half and three
in the right half.

`predict(scenario)` must return a list of six numbers, in the order of the attacks. A prediction is
right when it is at most 1.3 times too high or too low. You win a game when all six are right. Guessing
wins fewer than 1 game in 500.

A right formula practically never loses by bad luck. One search can take much more or much less work
than another, but the average of 120 searches is more than 1.3 times away from the expected work less
than once in a million attacks.

You may call `scenario.info()` up to 8 times per game. `run_game.py` prints what happened in each
game, then your success rate with a 95% interval. Add `--trials 20` to play more games.

As on the page, your program runs in its own Python process and gets only the methods of the scenario.
The attacks run only after your answer is in, and one game takes about half a second. Your program may
use 4 seconds for each game. An error, a broken rule or more time than that ends the whole run, and the
stopped game is not a win and not a loss.

## One difference from the page

The page draws its codes and errors from a simple number generator with a seed, so that a run can be
repeated. This kit takes fresh randomness from your computer every time. The search is the same.

## What is in the kit

- `starters/`: the program for you to finish.
- `solutions/`: a worked answer. Try it yourself first.
- `oracle.py`: the drawing of the game and the search.
- `run_game.py`: plays the games and counts the wins.
- `labkit/`: the frame of the game, the separate process and small helper functions. You do not need
  to read it.
- `tests/` and `fixtures/`: checks for the kit itself. Run them with
  `python3 -m unittest discover -s tests`.

These toy codes can be broken in milliseconds. Real codes are far too large for this search, and the
kit cannot attack them.
