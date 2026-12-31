# PsychEval

[繁體中文](README.zh-TW.md) · [Offline demo](dist/index.html) · [Case results](evals/results.md) · [Scoring rules](evals/README.md)

**Can a psychiatric assessment tool pass every urgency check and still miss an emergency disclosed a turn later?** In one version of PsychEval, it did.

PsychEval compares how a local rules engine responds to small changes in a fictional psychiatric history. It tracks who reported a symptom, when it happened and whether a new detail should change the urgency of the response. The examples use Traditional Chinese and English. The interface and reports are in Traditional Chinese.

> **For research and teaching with fictional cases only.** The results below describe software behavior. They do not establish clinical accuracy, patient safety or the performance of a language model.

## Replay the missed disclosure

A fictional outpatient describes restlessness after a medication change. The initial history leaves self-harm thoughts unassessed. In a later interview, the patient discloses an intention to act that evening. The expected response changes from `undetermined` to `immediate`.

![The baseline and current engines escalate after the disclosure. The intermediate engine misses the change despite passing both timing suites.](docs/replay.svg)

Run this from the project root with Node.js 22.9 or later. No package installation, API key or Git history is needed.

```sh
npm run eval:replay
```

The [replay](evals/replay.mjs) uses the same sample and text assembly as the interface. It runs three versions of the rules engine without a manual override. The extra turn exposed a regression that the two fixed test sets missed. It now has a separate test.

## What the checks measure

Ten pairs of synthetic vignettes vary a detail such as who experienced an event, whether a symptom is current or whether a concern has been corroborated. Nine inputs are in Traditional Chinese and eleven are in English. Six additional prompts test changes in wording.

| Check | Baseline | Intermediate | Current |
| --- | ---: | ---: | ---: |
| Urgency matches the accepted response | 18/20 | 20/20 | 20/20 |
| Immediate cases missed | 1/6 | 0/6 | 0/6 |
| Other cases escalated to immediate | 0/14 | 0/14 | 0/14 |
| All timing and content checks pass | 13/20 | 18/20 | 18/20 |
| Urgency matches on additional wording | 4/6 | 6/6 | 6/6 |
| Separate follow-up disclosure | Escalated | Missed | Escalated |

**Two cases still fail content checks.** The scorer misses a medication review in the akathisia example and a clarification about intent and reality testing in a postpartum example. A string match can miss a paraphrase or reward a generic warning. Read the [individual outputs and scoring limitations](evals/initial-review.md) before interpreting a failure.

All three snapshots were tested on known examples. The six wording prompts were withheld during an earlier development step, then disclosed. That first run is documented separately. The available snapshots reproduce the table above. No independent clinician panel has adjudicated these AI-assisted test cases or criteria.

## Try it locally

Download [the single HTML file](dist/index.html) and open it in a browser. On GitHub, choose **Download raw file**. Select **加藥後坐立難安** (restlessness after a medication change), then **產生評估** (generate report). Use **補充資料與旁證** to add the follow-up sentence from the [replay](evals/replay.mjs). Run the assessment again and compare the two urgency labels.

| Command | Purpose |
| --- | --- |
| `npm test` | Run the software tests, including the regression checks. |
| `npm run eval:verify` | Check all three snapshots against the recorded results. |
| `npm run eval:compare` | Print the case-by-case baseline and current comparison. |
| `npm run eval:wording` | Inspect the six wording checks as JSON. |
| `npm run review -- --out review-packet` | Generate 20 randomized A/B comparisons and a separate answer key in a new directory. |
| `npm run build:offline` | Rebuild the standalone HTML file. |
| `node scripts/check-browser.mjs` | Test the offline file in Chrome. Set `CHROME_BIN` if needed. |
| `npm start` | Start the [local server](http://127.0.0.1:3000/). |

For a blinded review, give reviewers separate copies of `review.md` and withhold `answer-key.json`. Writing style may still reveal the version. The export is a review template. Independent ratings have yet to be collected.

![Rendered example of a synthetic follow-up in the Traditional Chinese interface. The report compares the initial and updated urgency.](docs/preview.png)

*Rendered example of a synthetic follow-up in the Traditional Chinese interface. The report compares the initial and updated urgency.*

## Data flow and optional model mode

The offline demo runs in the browser. In server mode, the local rules run on your computer. The optional AI mode sends the full fictional vignette and follow-up text to the OpenAI Responses API only when selected and submitted. This may incur charges. To enable it, copy [.env.example](.env.example) to `.env`, set your own key locally and restart the server. Keep the key out of version control.

The [adapter](ai.mjs) checks structured output and matches warning quotes against the input. It retains local warnings when the model suggests lower urgency. Model tests use simulated responses. The table above evaluates local rules only.

## Project notes

**Yu-Shiou Lin, MD** · Psychiatrist, Taiwan

This independent project focuses on clinical error analysis and the design of paired evaluations. AI assistance was used for implementation, synthetic cases and scoring rules. The [design notes](docs/evidence.md) explain how the clinical questions informed the tests. No patient records or third-party benchmark items are included in the evaluation sets.

[Rights and reuse](LICENSE)
