Website for Indian Hills Neighborhood Association Lawrence, Kansas

Expandable sections open using their summary and close when their expanded text is clicked.
Links, buttons, embedded content, text selection, and keyboard controls remain available.

## Board approvals

The board login uses Google sign-in and Cloud Firestore. Configure Firebase Authentication
with Google sign-in and authorize the website domain. Publish `firestore.rules` to the
project's default Firestore database before enabling the link. These rules replace the
database's rules; review and merge them with any existing application rules first.

An administrator grants access by creating a `boardMembers` document in the Firebase
console whose document ID is the member's exact verified Google email address. Each
document must include `role: "board"`, `status: "active"` or `"inactive"`, the member's
`title`, a stable `memberId`, and the member's `firstName` and `lastName`. Only active
members can access approvals. If one member has multiple approved Google accounts,
create a document for each email and use the same `memberId`, name, title, and status on
each. The approval is keyed by `memberId`, so those accounts share one approval. Assign
member IDs administratively; do not ask members to choose their own IDs or names when
voting. Remove an email document to revoke that sign-in without deleting the member's
recorded approval. Approval entries retain the member's title and active status at the
time of approval.

Before deploying the updated page and rules, populate these fields on every authorized
`boardMembers` document; incomplete or inactive records cannot access the approval
page. Review and migrate any existing approvals keyed by Google UID before enabling the
member-ID-based scheme. Only active authorized members can read approvals, and an
approval cannot be changed or deleted.

Approvals apply to the specific framework revision linked on the page, not automatically
to later edits. To request approval of a new revision, update the document link and use a
new version identifier in both `javascripts/board-approval.js` and `firestore.rules`.
The previous prototype's browser-local approvals are not imported.

## Website search

Search runs in the browser against the public `search-index.json`. Use a local HTTP server
(for example, `python -m http.server`) to preview it; opening files directly may prevent the
index from loading. Search terms appear in the address-bar fragment and browser history, but
the search feature does not send them to a search provider.

After changing site HTML or PDFs, stage any new pages and documents. Install the PDF reader with
`pip install -r scripts/search-requirements.txt`, then run `python scripts/build-search-index.py`
from the repository root. Carefully review the entire generated index before publishing it:
extracted PDF text can include hidden or personal information, even if it is not visible on the
page. Scanned pages without extractable text are not searchable. Commit the approved index with
the content changes. Run `python scripts/build-search-index.py --check` to check whether the
index is outdated; without rebuilding, search results may be stale. Changes made directly on
GitHub also require an index update and review before publishing.

## Events calendar

The homepage `#calendar` section embeds the association's public Google Calendar. To add or change events, edit the calendar in Google Calendar; the website updates automatically. The calendar must stay shared as "Make available to public". To point the site at a different calendar, replace the `src=` calendar ID (URL-encoded, `@` as `%40`) in the `#calendar` section of `index.html`.

## Adding notices

Keep notices in `notices.html` ordered by the date sent, newest first. Insert each new notice in its appropriate position, using the sent date rather than the date of the event or meeting.

## Archiving content

When adding an entry to `archive.html`, include its archive date and place dated entries in archive-date order, newest first. Keep older material whose archive dates were not recorded below the dated entries.

## Adding meeting documents

Meeting documents, survey summaries, the proposed bylaws, and association policies are published as PDFs for consistent printing and downloading. Selected approved minutes, text-based agendas, policies, and the proposed bylaws draft may also have accessible HTML reading pages in `minutes/`, `agendas/`, `policies/`, and `bylaws/`. The rolling survey summary is in `surveys/`; original PDFs remain unchanged for downloading and any included maps or attachments.

| Document | Folder | File name |
|----------|--------|-----------|
| Agenda   | `docs/agenda/`  | `ihna-agenda-YYYY-MM-DD.pdf`  |
| Minutes  | `docs/minutes/` | `ihna-minutes-YYYY-MM-DD.pdf` |
| Proposed bylaws draft | `docs/bylaws/` | `ihna-proposed-bylaws-draft.pdf` |
| Survey summary | `docs/surveys/` | `ihna-survey-summary-YYYY-MM-DD.pdf` |
| Association policy | `docs/policies/` | `ihna-email-listserv-policy-YYYY-MM-DD.pdf` |

Rules:

- The date is the meeting date, for example `ihna-minutes-2026-10-06.pdf`.
- Lowercase letters, hyphens only, no spaces.
- Files in these `docs/` folders must be PDFs (export from Word or Google Docs; do not just rename the file), under 10 MB.
- The proposed bylaws draft uses the fixed name `ihna-proposed-bylaws-draft.pdf`.
- Association policies use the date of the policy, for example `ihna-email-listserv-policy-2026-11-03.pdf`.
- Then link to the file from the relevant section of `index.html`.
- An HTML minutes page uses `minutes/YYYY-MM-DD.html`, contains only the approved minutes, and links to the unchanged full-packet PDF. Add it to the relevant meeting listing in `index.html` and rebuild `search-index.json` as described above.
- An HTML agenda page uses `agendas/YYYY-MM-DD.html`, contains the agenda text, and links to the unchanged agenda PDF. If the PDF includes a map, link to the corresponding website map or boundaries page as well.
- An HTML policy page uses `policies/<policy-name>-YYYY-MM-DD.html`, reproduces the approved policy text, and links to the unchanged PDF. Include its approval date and list it alongside the PDF in the relevant section of `index.html`.
- An HTML bylaws page uses `bylaws/ihna-proposed-bylaws-draft.html`, preserves all bracketed open items, links to the homepage's Neighborhood Boundaries section for its Appendix A map, and links to the unchanged draft PDF.
- Maintain monthly survey updates in `surveys/neighborhood-survey.html`. Add a dated monthly section with its data cutoff and aggregate results only; do not publish respondent names, contact details, addresses, or individual responses. Keep dated PDF snapshots in `docs/surveys/` unchanged.

A check named **Validate documents** runs on every pull request and blocks the merge if a file breaks these rules. The error message says what to fix. To run it yourself before pushing, from the repository folder in PowerShell: `powershell -ExecutionPolicy Bypass -File .\scripts\validate-docs.ps1`

## Adding survey card print proofs

Put front and back proofs for survey handout cards in `docs/survey-cards/` as PDFs named `ihna-survey-card-front-YYYY-MM-DD.pdf` and `ihna-survey-card-back-YYYY-MM-DD.pdf`. Use the date the proofs were prepared, then link to them from the relevant notice. The document validation check verifies the file names, dates, and PDF format.
