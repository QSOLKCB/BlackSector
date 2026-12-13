# SPDX-License-Identifier: Apache-2.0
import base64
import hashlib
import io
from pathlib import Path
import unittest
from unittest.mock import patch
import zipfile

from scripts.package_offline import ENTRY, NOTICES, ROOT, STYLESHEET, page, zip_bytes


class OfflinePackageTest(unittest.TestCase):
    def test_inlined_game_has_pinned_code_skin_and_escaped_notices(self):
        code = "console.log('test');\n"
        data = page(code, "A & B <example>").decode()
        self.assertNotIn(STYLESHEET, data)
        self.assertNotIn(ENTRY, data)
        self.assertIn("A &amp; B &lt;example&gt;", data)
        self.assertIn(f'<script type="module">{code}</script>', data)
        digest = base64.b64encode(hashlib.sha256(code.encode()).digest()).decode()
        self.assertIn(f"script-src 'sha256-{digest}'", data)
        skin = (ROOT / "assets/revenant.bin").read_bytes()
        self.assertIn(base64.b64encode(skin).decode(), data)
        with self.assertRaisesRegex(ValueError, "closing tag"):
            page("</ScRiPt>", "")
        with patch.object(Path, "read_bytes", return_value=skin[:-1]):
            with self.assertRaisesRegex(ValueError, "digest"):
                page(code, "")

    def test_archive_repeatable_and_checksums_cover_every_member(self):
        files = {name: (ROOT / name).read_bytes() for name in NOTICES}
        files["BlackSector.html"] = b"test"
        data = zip_bytes(files)
        self.assertEqual(data, zip_bytes(dict(reversed(files.items()))))
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            self.assertEqual(archive.namelist(), sorted([*files, "SHA256SUMS"]))
            for name, original in files.items():
                self.assertEqual(archive.read(name), original)
                expected = f"{hashlib.sha256(original).hexdigest()}  {name}"
                self.assertIn(expected, archive.read("SHA256SUMS").decode().splitlines())
