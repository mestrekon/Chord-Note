import unittest

from analyze import analyze, dataset, FIELDS, TECHNIQUES


def sample(n):
    rows = []
    for i in range(n):
        features = dict.fromkeys(FIELDS, 0.5)
        features.update(strings=2, notesPerBar=1+i%5, techniqueRates=dict.fromkeys(TECHNIQUES, 0))
        take = dict(seed=i//3, events=[dict(id=i)], chords=[], bpm=95, tone="test",
                    backing=False, tuning="standard", features=features)
        rows.append(dict(take=take, stars=1+i%5, vote=1))
    return dict(version=1, featureVersion="0.7.1", rows=rows)


class PreferenceTests(unittest.TestCase):
    def test_no_ratings(self):
        self.assertEqual(analyze(sample(0))["remaining"], 150)

    def test_vote_only(self):
        data = sample(150)
        data["rows"][0]["stars"] = None
        report = analyze(data)
        self.assertEqual(report["remaining"], 1)
        self.assertNotIn("mae", report)

    def test_invalid(self):
        for invalid in (True, 0, 6, "5"):
            data = sample(1)
            data["rows"][0]["stars"] = invalid
            self.assertRaises(ValueError, dataset, data)
        data = sample(1)
        data["rows"] *= 2
        self.assertRaises(ValueError, dataset, data)

    def test_features(self):
        data = sample(1)
        features = data["rows"][0]["take"]["features"]
        features["strongBeatChordRate"] = None
        frame = dataset(data)
        self.assertEqual(frame.strongBeatChordRate.iloc[0], -1)
        self.assertNotIn("vote", frame)
        features["meanLeap"] = float("nan")
        self.assertRaises(ValueError, dataset, data)

    def test_constant_scores(self):
        data = sample(150)
        for row in data["rows"]:
            row["stars"] = 4
        self.assertNotIn("mae", analyze(data))

    def test_benchmark(self):
        report = analyze(sample(150))
        self.assertEqual(report["groups"], 50)
        scores = report["mae"]
        self.assertEqual(len(scores["boosting"]["folds"]), 5)
        self.assertLess(scores["forest"]["mean"], scores["median"]["mean"])
