import unittest
import numpy as np
from train import pitches, transitions, fit


class TrainingTests(unittest.TestCase):
    def test_tuning_and_silence(self):
        for midi in (40, 45, 57, 69, 81, 88):
            hz = 440 * 2 ** ((midi-69)/12)
            wave = np.sin(2*np.pi*hz*np.arange(22050)/44100)
            self.assertEqual(np.median(pitches(wave, 44100)), midi)
        self.assertFalse(pitches(np.zeros(22050), 44100).any())

    def test_motion_and_pause(self):
        track = np.repeat([60, 62, 57, 64, 0, 0, 0, 62, 61], 10)
        counts = transitions(track)
        self.assertEqual(counts.sum(), 2)
        self.assertEqual(counts[3, 1], 1)
        self.assertEqual(counts[1, 5], 1)
        np.testing.assert_array_equal(counts, transitions(np.where(track, track+3, 0)))

    def test_smoothing(self):
        base, model = fit(np.eye(6), 10)
        np.testing.assert_allclose(model.sum(axis=1), 1)
        self.assertTrue((model > 0).all())
        self.assertGreater(model[0, 0], base[0])


if __name__ == "__main__":
    unittest.main()
