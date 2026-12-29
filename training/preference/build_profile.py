"""Build a private, portable Solo Workshop profile from a local export."""
import argparse
import json
from pathlib import Path

from sklearn.ensemble import RandomForestRegressor, GradientBoostingRegressor
from sklearn.dummy import DummyRegressor
from sklearn.metrics import mean_absolute_error
from sklearn.model_selection import GroupKFold, cross_val_score

from analyze import dataset, TARGET


def encode(tree, i=0):
    if tree.children_left[i] == -1:
        return float(tree.value[i, 0, 0])
    return [int(tree.feature[i]), float(tree.threshold[i]),
            encode(tree, tree.children_left[i]), encode(tree, tree.children_right[i])]


def build(data, pilot=False, holdout=0):
    frame = dataset(data)
    if len(frame) < (30 if pilot else TARGET) or frame.stars.nunique() < 2:
        raise ValueError("Collect more varied star ratings")
    if not 0 <= holdout < len(frame):
        raise ValueError("Invalid holdout size")
    x = frame.drop(columns=["stars", "seed"])
    y = frame.stars
    test = frame.index >= len(frame) - holdout
    train = ~frame.seed.isin(frame.seed[test])
    if frame.seed[train].nunique() < 5 or y[train].nunique() < 2:
        raise ValueError("Too few independent training groups")
    folds = list(GroupKFold(5, shuffle=True, random_state=42).split(
        x[train], y[train], frame.seed[train]))
    models = {
        "median": DummyRegressor(strategy="median"),
        "forest": RandomForestRegressor(n_estimators=64, max_depth=5,
                                        min_samples_leaf=5, random_state=42),
        "boosting": GradientBoostingRegressor(max_depth=2, n_estimators=50,
                                              learning_rate=0.05, random_state=42)
    }
    metrics = {"train": int(train.sum()), "holdout": holdout}
    for name, model in models.items():
        scores = -cross_val_score(model, x[train], y[train], cv=folds,
                                  scoring="neg_mean_absolute_error", error_score="raise")
        metrics[name] = {"cvMAE": float(scores.mean())}
        if holdout:
            pred = model.fit(x[train], y[train]).predict(x[test])
            metrics[name]["holdoutMAE"] = mean_absolute_error(y[test], pred)
    # Fixed production family. The comparison models are diagnostics only.
    forest = models["forest"].fit(x, y)
    profile = dict(format="chordnote-forest-v1", count=len(frame), fields=list(x.columns),
                   trees=[encode(est.tree_) for est in forest.estimators_])
    return dict(version=1, featureVersion=data["featureVersion"], rows=data["rows"],
                preference=profile), metrics


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("export", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--pilot", action="store_true")
    parser.add_argument("--holdout", type=int, default=0, help="Last N starred rows in file order")
    args = parser.parse_args()
    bundle, metrics = build(json.loads(args.export.read_text(encoding="utf-8-sig")),
                            args.pilot, args.holdout)
    with args.output.open("x", encoding="utf-8") as file:
        json.dump(bundle, file, allow_nan=False, separators=(",", ":"))
    print(json.dumps(metrics, indent=2))
