# SPDX-License-Identifier: Apache-2.0
import unittest
from scripts.smoke_visual import SMOKE_MATRIX


class VisualMatrixTest(unittest.TestCase):
    def test_all_profiles_in_both_scene_types(self):
        expected = {
            (profile, fixture)
            for profile in ("classic", "low", "medium", "high", "ultra")
            for fixture in (True, False)
        }
        self.assertEqual(set(SMOKE_MATRIX), expected)
        self.assertEqual(len(SMOKE_MATRIX), len(expected))


if __name__ == "__main__":
    unittest.main()
