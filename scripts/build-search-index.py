import argparse
from html.parser import HTMLParser
import json
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parent.parent
OUTPUT = ROOT / "search-index.json"
SKIP_TAGS = {"script", "style", "nav", "footer", "noscript", "svg"}


class PageText(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.skipped = 0
        self.in_title = False
        self.title = []
        self.text = []

    def handle_starttag(self, tag, attrs):
        if tag in SKIP_TAGS:
            self.skipped += 1
        if tag == "title":
            self.in_title = True

    def handle_endtag(self, tag):
        if tag in SKIP_TAGS and self.skipped:
            self.skipped -= 1
        if tag == "title":
            self.in_title = False

    def handle_data(self, data):
        if self.in_title:
            self.title.append(data)
        elif not self.skipped:
            self.text.append(data)


def compact(value):
    return " ".join(value.split())


def tracked_files():
    result = subprocess.run(
        ["git", "ls-files", "-z", "--", "*.html", "*.pdf"],
        cwd=ROOT, check=True, stdout=subprocess.PIPE
    )
    return sorted(Path(name.decode("utf-8")) for name in result.stdout.split(b"\0") if name)


def build():
    entries = []
    for path in tracked_files():
        if path.parts[0] == "archive" or path.name in {"404.html", "petitions.html", "search.html"}:
            continue
        full = ROOT / path
        url = path.as_posix()
        if path.suffix.lower() == ".pdf":
            from pypdf import PdfReader

            reader = PdfReader(full)
            if reader.is_encrypted:
                raise ValueError(f"Encrypted PDF cannot be indexed: {url}")
            pages = [compact(page.extract_text() or "") for page in reader.pages]
            entries.append({"url": url, "title": path.stem.replace("-", " "), "text": " ".join(pages), "type": "PDF"})
            if not all(pages):
                print(f"Warning: some pages have no extractable text: {url}", file=sys.stderr)
        else:
            parser = PageText()
            parser.feed(full.read_text(encoding="utf-8"))
            entries.append({"url": url, "title": compact(" ".join(parser.title)) or url,
                            "text": compact(" ".join(parser.text)), "type": "Page"})
    return json.dumps(entries, ensure_ascii=False, indent=2) + "\n"


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    result = build()
    if args.check:
        if not OUTPUT.exists() or OUTPUT.read_text(encoding="utf-8") != result:
            print("Search index is outdated; rebuild and review it before publishing.", file=sys.stderr)
            return 1
    else:
        OUTPUT.write_text(result, encoding="utf-8")
        print(f"Built {OUTPUT.name}. Review it before publishing.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
