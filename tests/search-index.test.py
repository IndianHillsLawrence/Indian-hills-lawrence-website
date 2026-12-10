import contextlib
import importlib.util
import io
import json
from pathlib import Path
import tempfile
import types
import unittest
from unittest.mock import patch


spec = importlib.util.spec_from_file_location(
    "search_index", Path(__file__).resolve().parents[1] / "scripts" / "build-search-index.py"
)
search_index = importlib.util.module_from_spec(spec)
spec.loader.exec_module(search_index)


class SearchIndexTests(unittest.TestCase):
    def test_extracts_pages_and_pdf_text_and_excludes_navigation(self):
        class Page:
            def __init__(self, text):
                self.text = text

            def extract_text(self):
                return self.text

        reader = types.SimpleNamespace(is_encrypted=False, pages=[Page("PDF phrase"), Page("")])
        pdf_module = types.SimpleNamespace(PdfReader=lambda path: reader)
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "page.html").write_text(
                "<title>Café &amp; tea</title><nav>Nav only</nav>"
                "<main>Visible <script>script only</script>words</main>",
                encoding="utf-8",
            )
            (root / "file.pdf").write_bytes(b"fixture")
            files = [Path("page.html"), Path("file.pdf"), Path("archive/old.html")]
            with patch.object(search_index, "ROOT", root), \
                    patch.object(search_index, "tracked_files", return_value=files), \
                    patch.dict("sys.modules", {"pypdf": pdf_module}), \
                    contextlib.redirect_stderr(io.StringIO()) as warnings:
                entries = json.loads(search_index.build())
        self.assertEqual(entries[0]["title"], "Café & tea")
        self.assertEqual(entries[0]["text"], "Visible words")
        self.assertEqual(entries[1]["text"].strip(), "PDF phrase")
        self.assertIn("no extractable text", warnings.getvalue())


if __name__ == "__main__":
    unittest.main()
