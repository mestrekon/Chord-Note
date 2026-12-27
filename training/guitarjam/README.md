# GuitarJam interval model

The optional model learns how the size and direction of a pitch change relate to the next one. It uses [Julian-br/GuitarJam](https://huggingface.co/datasets/Julian-br/GuitarJam/tree/2d467bfec90af19301b01123494f4b2ba64c5a3a), marked CC0-1.0 by its publisher. These are monophonic electric guitar improvisations. The model has no genre labels, chord labels or personal ratings.

## Reproduce locally

From the repository root, use Python with NumPy and SciPy. The reference run used Python 3.14.7, NumPy 2.5.3 and SciPy 1.18.1.

~~~sh
python training/guitarjam/download.py
python training/guitarjam/test_train.py
python training/guitarjam/train.py
node --test tests/solo.test.cjs
~~~

The first command downloads approximately 796 MB to the ignored cache and verifies SHA-256 digests. Re-running it reuses verified files. The training script writes metrics.json and guitarjam-model.js. Only the aggregate probability table is required for browser inference.

## Method and limitations

1. Resample to 8 kHz. Estimate fundamental frequency with normalized autocorrelation in 50 ms frames every 10 ms. Filter low-confidence frames, round to semitones and retain runs of at least 60 ms.
2. Group ascending and descending movements into 1–2, 3–5 and 6–12 semitones. Reset at long gaps or jumps beyond an octave. Repeated pitches do not add transitions.
3. Estimate a six-by-six transition matrix. Smooth each row toward the overall training distribution, selecting the smoothing strength on validation clips. In the browser a bounded log probability ratio nudges the existing candidate score.
4. Compare next-class cross-entropy against an independent class distribution on held-out clips. Lower values indicate better probability estimates.

The source has 580 files. Training clip 347 and validation clip 482 have identical hashes. Only the validation copy was retained.

| Split | Unique clips | Transitions |
| --- | ---: | ---: |
| Train | 466 | 15,638 |
| Validation | 59 | 1,955 |
| Test | 54 | 2,022 |

Test loss fell from 2.132 to 1.957 bits per transition. These measurements use automatically estimated pitches. Bends and vibrato may create false changes, and fast runs may be missed. The comparison measures predictive fit on this collection. Listening tests are needed to assess perceived quality and diversity.
