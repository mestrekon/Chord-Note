import unittest
from build_profile import build
from test_analyze import sample


class ProfileTests(unittest.TestCase):
    def test_early_export_requires_pilot(self):
        self.assertRaises(ValueError, build, sample(60))
        self.assertRaises(ValueError, build, sample(20), True)

    def test_holdout_excludes_sibling_seeds(self):
        data = sample(60)
        bundle, metrics = build(data, pilot=True, holdout=4)
        self.assertEqual(metrics["train"], 54)
        self.assertEqual(bundle["preference"]["count"], 60)
        self.assertEqual(len(bundle["preference"]["trees"]), 64)
        self.assertEqual(bundle["rows"], data["rows"])
        self.assertIn("holdoutMAE", metrics["forest"])
