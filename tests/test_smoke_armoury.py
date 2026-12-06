# SPDX-License-Identifier: Apache-2.0
"""The smoke failure gate must remain active under python -O."""
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

class SmokeGateTest(unittest.TestCase):
    def test_optimized_failure_gate(self):
        for flags in ([], ["-O"]):
            with self.subTest(flags=flags):
                good = subprocess.run([sys.executable, *flags, "-c",
                    "from scripts.smoke_armoury import require; require(True, 'ok')"],
                    cwd=ROOT, capture_output=True, text=True)
                self.assertEqual(good.returncode, 0, good.stderr)
                bad = subprocess.run([sys.executable, *flags, "-c",
                    "from scripts.smoke_armoury import require; require(False, 'smoke failed')"],
                    cwd=ROOT, capture_output=True, text=True)
                self.assertNotEqual(bad.returncode, 0)
                self.assertIn("RuntimeError: smoke failed", bad.stderr)

if __name__ == "__main__":
    unittest.main()
