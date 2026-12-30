# crypto-lab-syndrome-drain

## What It Is

Syndrome Drain is an educational visualizer for the result in
[May & Sá Diogo, IACR ePrint 2026/517](https://eprint.iacr.org/2026/517) —
**Multi-Instance Security Degradation of Code-Based KEMs**. Code-based KEMs rest on
**syndrome decoding**. *Decoding One Out of Many* (DOOM, Sendrier) says that
holding `M` syndromes for the same key lets you decode one of them about **√M
faster** — a saving of ½·log₂(M) bits in the modeled ISD/DOOM attack. When a single public key is reused to
derive **D** session keys, an attacker assembles many syndromes at once: **≈ n·D**
for BIKE (its quasi-cyclic ring donates `n` per session), and **≈ D** for HQC and
Classic McEliece. The modeled ISD/DOOM work factor therefore *drains* with D. For NIST
Level‑1 parameters it falls below the paper’s 143-bit classical reference at roughly **D = 2¹¹
(BIKE‑1)**, **2²¹ (mceliece3488‑64)**, and **2³⁴ (HQC‑1)** in the source paper's full-ISD tables — so **public keys should
be rotated on a schedule tied to session volume for this attack model.** This lab **computes** an ISD/DOOM
work estimate from published NIST Level‑1 parameters and the paper's √D degradation
law. **No attack is run against those parameters here.** [NIST’s Category 1 criterion (§4.A.5)](https://csrc.nist.gov/projects/post-quantum-cryptography/post-quantum-cryptography-standardization/evaluation-criteria/security-%28evaluation-criteria%29) compares attack resources with AES-128 key search across relevant cost metrics. Alongside
that it **runs a real DOOM search at deliberately toy scale**: a random binary code
with a 20‑bit syndrome space, genuine planted weight‑6 errors, and an honest
two‑list match against M targets at once, counting every syndrome computation it
performs. The −½ slope it reports is a least‑squares fit to those measured counts,
so the ½‑bit‑per‑doubling law is something you *measure* on this page rather than
something the page asserts. Every published-parameter number on screen is real
arithmetic you can audit in
[`src/model.ts`](src/model.ts) and [`PAPER-NOTES.md`](PAPER-NOTES.md). To keep the
core vocabulary concrete rather than assumed, the page first lets you *build* a
syndrome by hand on a real **[7,4] Hamming code** (`s = H·e` over GF(2), with a
live collision showing why decoding must find the *lowest‑weight* error), then
visualizes *why* holding **M** syndromes cheapens the search by ≈ **√M** — the
ISD list‑matching tradeoff the whole result rests on. Built with Vite + TypeScript, no
backend.

**Separate structural research:** [Weis, ePrint 2026/1984 (preprint, revised September 25, 2026)](https://eprint.iacr.org/2026/1984) estimates Classic McEliece key recovery below generic ISD costs across five candidate parameter sets under stated heuristics and memory accounting. Only a toy-sized key recovery was completed; no practical production break was demonstrated. This is a different attack path that can matter even at `D = 1`: neither the chart nor key rotation addresses it. The calculator is **ISD/DOOM-only**, not an overall security verdict.

**Deployment guidance (October 1, 2026):** [BSI](https://www.bsi.bund.de/DE/Service-Navi/Presse/Alle-Meldungen-News/Meldungen/2026/Classic-McEliece_261001.html) advises against using Classic McEliece in new developments or when planning new cryptographic applications. BSI states that its recommended parameter sets are not currently subject to a practical attack. This is deployment guidance following structural cryptanalysis, not an ISO withdrawal or a change to NIST’s 2025 decision. Earlier TR-02102-1 recommendations were limited to hybrid use.

## Challenge: How Much Work Is Left?

The [Challenge panel](https://systemslibrarian.github.io/crypto-lab-syndrome-drain/#challenge) lets students write and run Python in the page. It has one exercise, at advanced level.

| The program receives | It must return |
| --- | --- |
| the measured work of one reference attack, and six attacks, each with its syndrome length, the sessions under one public key and the syndromes per session | a list of six numbers: the average number of syndrome computations for each attack |

A game is won only when all answers agree with the lab. The lab computes no outcome before it has the answers. It then runs 120 real toy-DOOM searches for each attack, with this page's own search, and takes the average. A prediction may be 1.3 times too high or too low.

| Program | Predicted wins | Why |
| --- | --- | --- |
| The worked solution | every game | Four times the syndromes, or two bits less, halve the work. |
| The starter, which answers `0` for everything | none | Every attack needs some work. |
| A program that divides by the number of syndromes | none | In every game the square root is far away from that. |
| The best guess without the facts | fewer than 1 in 500 | One constant fits a single attack in about a third of the cases, and it has to fit six. |

The page counts wins over 10 to 20 fresh games and shows the success rate with a 95% interval. An exception, a wrong return type or a timeout stops the run as an error and is never counted as a win. The average of 120 searches is steady: a right formula loses to bad luck in fewer than 1 of 800,000 games.

The rules of the game are in `src/challenge/how-much-work.ts`. Python runs in the browser with Pyodide, which is served from this site and is loaded only after the first run.

**Python kit.** The panel links to `syndrome-drain-python-kit.zip`, which plays the same game on your own computer. It needs Python 3.10 or newer and nothing else. Its source is in [`python/`](python/), with its own [README](python/README.md).

## When to Use It

- Use it to understand **multi-instance ISD/DOOM degradation** — how reusing one code-based KEM public key across many sessions lowers that attack model's work factor.
- Use it to plan **rotation against multi-instance ISD/DOOM** — the calculator turns a session rate into a cadence for this attack model, not a full security guarantee.
- Use it to see **why BIKE crosses that reference first**. It starts with less headroom. All three idealized curves lose half a modeled bit per doubling of D, and why ML-KEM/Kyber is not hit the same way.
- Use it to **measure the √M discount yourself** — the toy-DOOM lab runs a real two-list syndrome search against M targets and fits the slope to its own counters, and starving its budget makes it refuse to claim a slope at all.
- Do NOT read the on-screen per-scheme numbers as overall bit-security or a break of production code-based KEMs. No attack is run against production parameters; the toy DOOM search carries no security. A structural key attack is outside this model even when `D = 1`.

## Live Demo

**[systemslibrarian.github.io/crypto-lab-syndrome-drain](https://systemslibrarian.github.io/crypto-lab-syndrome-drain/)**

The page is layered for progressive disclosure, walking a newcomer from a concrete picture up to the operational takeaway:

1. **See it** — an interactive **ISD/DOOM erosion chart** (slider for D, preset jump buttons for each crossover, three live curves, the red floor line, both modeled and paper‑stated crossover markers, a model-specific margin meter, and a live readout table), preceded by a **TL;DR** card.
2. **What is a syndrome?** — a hands‑on primer on a real **[7,4] Hamming code**: flip error bits and watch the parity‑check matrix multiply `H·e = s` into a 3‑bit syndrome, then see **two different error patterns collide on the same syndrome** — so decoding means "find the *lowest‑weight* error," the hard problem the KEMs stand on. (All arithmetic is real coding theory in [`src/model.ts`](src/model.ts), tested.)
3. **Why √M?** — a visual for the DOOM bargain: **M target syndromes as dots**, a single "sweep" of attacker work that scores a hit whenever it overlaps *any* target, so more targets means more hits per unit work — hence ≈ **√M** less work to land one, a **−½·log₂(M)** discount. The panel ties its M back to the chart's current D. (This one panel is a drawn cartoon, and says so.)
4. **Run it yourself** — the **toy-DOOM lab**. Press *Run the sweep* and the page builds a random `n = 96`, `r = 20` code, plants real weight‑6 errors, and runs an honest two‑list search against M = 1, 2, 4, … targets, re‑verifying every recovered error against `H` before counting it solved. It plots the **measured** syndrome computations (falling as 1/√M) against the **measured** table lookups (rising as √M) and fits the slope; landing inside ±0.2 of −0.5 is reported as agreement, and anything else is reported as disagreement. *Starve it* caps the budget so searches genuinely fail — and the verdict then refuses to fit a slope at all rather than quietly reporting a number it did not earn. Step 2's primer carries a matching miniature: the same [7,4] code with M targets, scanned for real and checked against the exact expectation `129 / (16·M + 1)`.
5. **Understand it** — the **DOOM mechanism** explainer with live syndrome counts (BIKE's `n·D` vs `D`), with inline glosses for load‑bearing jargon (syndrome, parity‑check matrix, ISD, MMT, quasi‑cyclic ring).
6. **Act on it** — an **ISD/DOOM rotation calculator** with realistic traffic‑scenario presets; it cannot guarantee security against structural attacks.

Below the spine sit a **Common misconceptions** FAQ (including why ML‑KEM/Kyber isn't hit the same way), a **Parameters & sources** drill‑down where every number cites the paper plus a copy‑pasteable **"verify it yourself"** block, and an honest **Known Gaps** panel. Every model‑derived number carries an inline **"idealized √D model"** badge, and the chart plots two crossover markers per scheme (a filled dot for the model, a hollow diamond for the paper's full‑ISD table) so the model‑vs‑reality distinction is native to the UI. You can deep‑link a specific reuse count with `?d=` (log₂ of D), e.g. `…/?d=21`.

## What Can Go Wrong

- **Reusing one public key across many sessions** — the ISD/DOOM work estimate drains by ½·log₂(D) bits; high-volume reuse can push that model below its 143‑bit reference floor.
- **BIKE reuses are worse** — its quasi-cyclic structure donates ≈ n syndromes per session (≈ n·D total), so BIKE‑1 crosses the floor far sooner (~D = 2¹¹) than HQC or McEliece.
- **No rotation schedule** — without rotating keys on a cadence tied to session volume, accumulated syndromes reduce the modeled ISD/DOOM work factor. Rotation does not mitigate structural key recovery.
- **Conflating the idealized √D model with reality** — for mceliece3488‑64 the simple √D law (~2^16.4) and the paper's full‑ISD table (2²¹) disagree, because McEliece's real ISD slope (~0.39) is shallower than the ½ the law assumes; trusting one number blindly misstates the margin.
- **Assuming all PQ KEMs degrade equally** — this effect is specific to code-based syndrome decoding; structured-lattice KEMs like ML-KEM are not hit the same way.

## Real-World Usage

- **Code-based KEMs in PQC** — BIKE, HQC, and Classic McEliece are the code-based candidates from the NIST post-quantum process; HQC was selected for standardization.
- **Key-rotation policy** — the result argues directly for rotating code-based KEM public keys on a schedule tied to how many sessions each key derives.
- **Historical long-term deployment rationale** — Classic McEliece was favored for its long history of analysis; BSI’s October 1, 2026 notice now advises against choosing it for new applications. The ISD/DOOM rotation model does not override that guidance or address structural key recovery.
- **Hybrid post-quantum key exchange** — code-based KEMs are deployed alongside classical exchanges so security holds if either component survives.

## How to Run Locally

```bash
git clone https://github.com/systemslibrarian/crypto-lab-syndrome-drain
cd crypto-lab-syndrome-drain
npm install
npm run dev
```

## Further reading

<!-- BEGIN GENERATED FURTHER READING -->

The research papers and specifications behind this lab: where each construction comes from, the attacks and analyses that test it, and the standards it follows. Each note says what that source adds to this lab.

- **Source paper: multi-instance degradation of code-based KEMs.** Alexander May and Gabriel Sá Diogo. Multi-Instance Security Degradation of Code-Based KEMs. Security and Cryptography for Networks (SCN), 2026. Preprint: IACR ePrint 2026/517. [doi:10.1007/978-3-032-36264-3_24](https://doi.org/10.1007/978-3-032-36264-3_24). The result this lab draws: reusing one public key for D session keys (the paper's M) hands an attacker a decoding-one-out-of-many instance with nD syndromes for BIKE and D for HQC and Classic McEliece, so the Level 1 schemes fall below 143 bits from about D = 2¹¹ (BIKE-1), 2²¹ (mceliece3488-64) and 2³⁴ (HQC-1), the paper crossovers on the chart.
- **Decoding One Out of Many (DOOM).** Nicolas Sendrier. Decoding One Out of Many. Post-Quantum Cryptography (PQCrypto), 2011. [doi:10.1007/978-3-642-25405-5_4](https://doi.org/10.1007/978-3-642-25405-5_4). The attack technique behind the drain: given many syndromes for the same parity-check matrix, decoding any one of them with the Dumer-Stern algorithm costs about the square root of their number less, the half-bit-per-doubling discount the chart applies and the toy-DOOM lab measures.
- **DOOM for MMT, and modern ISD at record sizes.** Andre Esser, Alexander May and Floyd Zweydinger. McEliece Needs a Break: Solving McEliece-1284 and Quasi-Cyclic-2918 with Modern ISD. Advances in Cryptology (EUROCRYPT), 2022. [doi:10.1007/978-3-031-07082-2_16](https://doi.org/10.1007/978-3-031-07082-2_16). Solves a McEliece instance of length 1284 and a quasi-cyclic instance of length 2918 with modern information-set decoding, and carries the square-root DOOM speed-up over to MMT, the decoder behind the chart's estimates.
- **Original information-set decoding paper.** Eugene Prange. The Use of Information Sets in Decoding Cyclic Codes. IRE Transactions on Information Theory, 8(5), 1962. [doi:10.1109/tit.1962.1057777](https://doi.org/10.1109/tit.1962.1057777). Decodes by re-encoding from an information set, a set of positions guessed to hold no error, and comparing the result with the received word; Dumer-Stern and MMT, and their DOOM versions modelled here, are refinements of this guess-and-check loop.
- **MMT information-set decoding.** Alexander May, Alexander Meurer and Enrico Thomae. Decoding Random Linear Codes in Õ(2^0.054n). Advances in Cryptology (ASIACRYPT), 2011. [doi:10.1007/978-3-642-25385-0_6](https://doi.org/10.1007/978-3-642-25385-0_6). The MMT decoder, the attacker's best variant in the source paper's tables: each single-instance cost T₁ the chart starts from (HQC-1 160.04, BIKE-1 148.17, mceliece3488-64 151.22 bits) is the source paper's MMT estimate.
- **Syndrome Decoding Estimator.** Andre Esser and Emanuele Bellini. Syndrome Decoding Estimator. Public-Key Cryptography (PKC), 2022. [doi:10.1007/978-3-030-97121-2_5](https://doi.org/10.1007/978-3-030-97121-2_5). An open-source framework that estimates the concrete cost of information-set decoding algorithms for the parameters of code-based schemes, a way to compute single-instance costs yourself and set them beside the T₁ values in Parameters & sources.
- **Multi-target security of FO-based KEMs.** Lewis Glabush, Kathrin Hövelmanns and Douglas Stebila. On the Multi-target Security of Post-Quantum Key Encapsulation Mechanisms. IACR Communications in Cryptology, 3(1), 2026. [doi:10.62056/a63zl83y6](https://doi.org/10.62056/a63zl83y6). A second multi-target path that this lab's ISD/DOOM model leaves out: with many challenge ciphertexts, the deterministic encryption inside the Fujisaki-Okamoto transform makes attacks on HQC-128 and FrodoKEM-640 feasible, and the paper shows that a salted variant reduces multi-target IND-CCA security tightly to multi-target IND-CPA security, the property the DOOM attacks here target.
- **NIST fourth-round status report.** Gorjan Alagic et al. Status Report on the Fourth Round of the NIST Post-Quantum Cryptography Standardization Process. NIST IR 8545, 2025. [doi:10.6028/nist.ir.8545](https://doi.org/10.6028/nist.ir.8545). NIST's fourth-round evaluation of BIKE, Classic McEliece and HQC, the three KEMs on the chart, and its decision to standardize HQC as the only fourth-round key-establishment algorithm.

<!-- END GENERATED FURTHER READING -->

## Related Demos

<!-- BEGIN GENERATED RELATED DEMOS -->

- [McEliece Gate](https://systemslibrarian.github.io/crypto-lab-mceliece-gate/)
- [HQC Vault](https://systemslibrarian.github.io/crypto-lab-hqc-vault/)
- [BIKE Vault](https://systemslibrarian.github.io/crypto-lab-bike-vault/)
- [HQC Timing](https://systemslibrarian.github.io/crypto-lab-hqc-timing/)
- [HQC Timing Break](https://systemslibrarian.github.io/crypto-lab-hqc-timing-break/)

<!-- END GENERATED RELATED DEMOS -->

## The model (honest by construction)

`effectiveSecurityBits(D) = T₁ − ½·log₂(D)` is named for the source paper's model; it is an **ISD/DOOM-only** estimate anchored on each scheme's published
single‑instance MMT bit complexity `T₁` (the attacker's best variant, pure‑time
metric). The `n·D` vs `D` syndrome counts are shown as the *mechanism*; because
`n` is a constant it is a fixed offset already folded into `T₁`, so it is not
applied twice (doing so would break the published 2³⁴ crossover — see
[`src/model.test-notes.md`](src/model.test-notes.md)).

`crossoverD()` computes each crossover from the model **and** cross‑checks it
against the paper's full‑ISD tables. They agree for HQC and BIKE; for
**mceliece3488‑64 they differ** (modeled ≈2^16.4 vs paper 2²¹, because McEliece's
real ISD slope ≈0.39 is shallower than the ½ the law assumes). The demo shows
**both** and flags the gap rather than silently trusting one.

## Develop

```bash
npm test         # the Python kit's tests, then vitest — guards the model against regression
npm run build    # tsc --noEmit && vite build  →  dist/
npm run preview  # serve the production build
```

The exhibits have no runtime dependencies; TypeScript + Vite only. The Challenge
uses the shared panel of `crypto-lab-hidden-bit` and its copy of Pyodide. The pure computation core
([`src/model.ts`](src/model.ts)) has no DOM access and is deterministic — same
input, same output, no `Math.random`, no `Date`, no network. Its invariants
(D=1 ⇒ T₁, crossover ordering, the model‑vs‑paper agreement flags, no `n·D`
double‑counting, D<1 throws) are pinned by [`src/model.test.ts`](src/model.test.ts)
and run in CI ([`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)).

The Challenge adds:

- 11 unit tests: scenarios worked out by hand and run with the lab's own code, the win and lose check, fresh scenarios, and every refused answer.
- 16 tests of the Python kit, which run with `npm test` and need only Python 3.10 or newer.
- 13 browser tests that run real Python in the page, with an axe check of the finished panel at three widths.
- `npm run test:challenge-mutations`, which makes 5 deliberate mistakes in the rules, one at a time, and requires a named test to fail for each. The record is `mutation-evidence-challenge.json`.

## Deploy

Pushes to `main` build and publish to **GitHub Pages** via
[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml). The Vite `base`
is `/crypto-lab-syndrome-drain/` to match the repo path.

## Accessibility & mobile

Built mobile‑first and to WCAG AA intent: semantic landmarks, a skip link,
keyboard‑operable controls with a visible focus ring, `aria-live` readouts and a
full screen‑reader text description of the chart, generous touch targets,
`prefers-reduced-motion` and `prefers-contrast` support, and tables that reflow
into cards on narrow screens. Dark is the default theme; the toggle persists to
`localStorage`.

## Sources

- Alexander May & Gabriel Sá Diogo, *Multi-Instance Security Degradation of
  Code-Based KEMs*, IACR ePrint **2026/517**.
- N. Sendrier, *Decoding One Out of Many*, PQCrypto 2011 (DOOM).
- Esser, May, Zweydinger, *McEliece needs a break*, EUROCRYPT 2022 (MMT‑DOOM).
- Official Level‑1 parameter sets: HQC‑1, BIKE‑1, mceliece3488‑64.

Transcribed values and per‑number citations live in
[`PAPER-NOTES.md`](PAPER-NOTES.md).

## Disclaimer

*Educational use. Numbers are computed from published parameters; this is
asymptotic multi-instance degradation, not a break of syndrome decoding.
Per-instance hardness is intact. No warranties — verify before relying.*

---

*Part of the [Crypto Lab](https://crypto-lab.systemslibrarian.dev/) suite.*

*"So whether you eat or drink or whatever you do, do it all for the glory of God." — 1 Corinthians 10:31*
