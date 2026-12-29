"""Audit one local Chord Note export and optionally benchmark star predictors."""
import argparse
import json
import math
from pathlib import Path

import pandas as pd
from sklearn.dummy import DummyRegressor
from sklearn.ensemble import GradientBoostingRegressor, RandomForestRegressor
from sklearn.model_selection import GroupKFold, cross_val_score


TARGET = 150
FIELDS = """notesPerBar pitchSpan strings meanLeap restFraction pitchClassEntropy
melodicEntropy rhythmEntropy durationEntropy offbeatRate repeatedNoteRate
motifRepeatRate techniqueRate chordToneFraction strongBeatChordRate""".split()
TECHNIQUES = "hammer pull slide bend vibrato mute".split()


def predictors(features):
    values = {name: features[name] for name in FIELDS}
    values.update({name: features["techniqueRates"][name] for name in TECHNIQUES})
    # No attacks on a beat is distinct from zero matching attacks.
    if values["strongBeatChordRate"] is None:
        values["strongBeatChordRate"] = -1
    if any(type(v) not in (int, float) or not math.isfinite(v) for v in values.values()):
        raise ValueError("Invalid numeric feature")
    return values


def dataset(data):
    if data["version"] != 1 or data["featureVersion"] != "0.7.1":
        raise ValueError("Re-export using Solo Workshop")
    rows = data["rows"]
    if not isinstance(rows, list) or len(rows) > 2000:
        raise ValueError("Invalid rows")
    records, seen = [], set()
    for i, row in enumerate(rows, 1):
        stars = row["stars"]
        if stars is None:
            continue
        take = row["take"]
        seed = take["seed"]
        if type(stars) is not int or not 1 <= stars <= 5 or type(seed) is not int:
            raise ValueError(f"Invalid rating or seed in row {i}")
        if not isinstance(take["events"], list) or not take["events"]:
            raise ValueError(f"Missing events in row {i}")
        key = json.dumps([seed, take["events"], take["chords"], take["bpm"],
                          take["tone"], take["backing"], take["tuning"]], sort_keys=True)
        if key in seen:
            raise ValueError(f"Duplicate performance in row {i}")
        seen.add(key)
        records.append(dict(seed=seed, stars=stars, **predictors(take["features"])))
    return pd.DataFrame(records, columns=["seed", "stars", *FIELDS, *TECHNIQUES])


def analyze(data):
    frame = dataset(data)
    counts = frame.stars.value_counts().reindex(range(1, 6), fill_value=0)
    report = dict(starred=len(frame), remaining=max(0, TARGET-len(frame)),
                  unstarred=len(data["rows"])-len(frame), groups=frame.seed.nunique(),
                  histogram=counts.to_dict())
    if len(frame) < TARGET or report["groups"] < 5 or frame.stars.nunique() < 2:
        return report
    x, y = frame.drop(columns=["stars", "seed"]), frame.stars
    folds = list(GroupKFold(5, shuffle=True, random_state=42).split(x, y, frame.seed))
    if any(y.iloc[train].nunique() < 2 for train, _ in folds):
        report["warning"] = "Collect more varied ratings across seeds"
        return report
    models = {
        "median": DummyRegressor(strategy="median"),
        "forest": RandomForestRegressor(min_samples_leaf=5, random_state=42),
        "boosting": GradientBoostingRegressor(max_depth=2, n_estimators=50,
                                              learning_rate=0.05, random_state=42),
    }
    report["mae"] = {}
    for name, model in models.items():
        errors = -cross_val_score(model, x, y, cv=folds, scoring="neg_mean_absolute_error",
                                  error_score="raise")
        report["mae"][name] = dict(mean=errors.mean(), folds=errors.tolist())
    return report


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("export", type=Path)
    args = parser.parse_args()
    try:
        print(json.dumps(analyze(json.loads(args.export.read_text(encoding="utf-8-sig"))),
                         indent=2, allow_nan=False))
    except (OSError, KeyError, ValueError, TypeError, OverflowError) as error:
        parser.error(f"Cannot analyze export: {error}")
