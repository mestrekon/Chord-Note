# Personal preference experiment

Use one fresh Solo Workshop JSON export. Store it outside the repository. This local CLI reads the file without modifying it and prints only aggregate results. It saves no model and makes no network requests.

From the repository root on Windows with Python 3.14, run the following in PowerShell.

```powershell
python -m venv training/preference/.venv
$python = "training/preference/.venv/Scripts/python.exe"
& $python -m pip install -r training/preference/requirements.txt
& $python -m unittest discover -s training/preference
& $python training/preference/analyze.py "$env:USERPROFILE\Downloads\chord-note-feedback.json"
```

## Reading the report

- Only 1–5 star labels count. The histogram shows how often each score occurs. Rate all three alternatives when possible, including weak takes. Vary the progression, tempo and style.
- The benchmark starts at 150 starred takes with at least five generation seeds and variation in each training fold. This threshold is a planning estimate.
- Each of five folds holds out entire seeds. Sibling takes stay together. The same backing progression can still occur under different seeds.
- Random forest and gradient boosting use 15 musical summaries and six technique rates. The input excludes votes, seeds, timestamps and absolute pitch-class frequencies. A missing beat match rate is encoded as -1.
- MAE measures the average absolute error in stars. Lower is better. Compare each fold with its training-set median baseline. The reported mean weights folds equally.
- This exploratory comparison does not measure top-three ranking quality. Before deploying a selected model, validate it on newly collected ratings and check whether its ranking improves on unseen sessions.

Tests generate synthetic cases in memory. Their scores provide no evidence of real listener preferences.

## Build a browser profile

Use the same virtual environment as above. Keep both files outside the public project folder. The command refuses to overwrite an existing profile.

```powershell
& $python training/preference/build_profile.py "$env:USERPROFILE\Downloads\chord-note-feedback.json" "$env:USERPROFILE\Downloads\chord-note-profile.json" --holdout 10
```

The default minimum is 150 stars. An explicit `--pilot` allows exploratory fitting from 30 stars and at least five development seeds. The optional holdout takes the last N starred rows in export order. All siblings of those seeds stay out of development. Export order can differ from rating time. Five-fold grouped MAE and holdout MAE are reported separately. Unlike the general benchmark, the portable forest uses 64 trees capped at depth five, with at least five rows per leaf. The median and boosting estimators are comparisons. After evaluation the fixed forest is refitted on all starred rows.

The portable JSON includes the original rating data. Load it only on a trusted device. The model cannot learn tone or genre directly and is not updated by new ratings until you rebuild and reload. Studio examples and browser-generated phrases can have different feature distributions. Star error alone cannot establish that listeners prefer the three selected solos.
