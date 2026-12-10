Website for Indian Hills Neighborhood Association Lawrence, Kansas

Expandable sections open using their summary and close when their expanded text is clicked.
The neighborhood map stays open until either Close map button is used.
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

## Neighborhood map

The original boundary and address points come from City of Lawrence and Douglas County GIS.
The eastern extension follows the mapped outlines of Broken Arrow Park and the adjacent
school grounds, including Native American Student Services; it is approximate, not a survey.
Those outlines are based on [OpenStreetMap](https://www.openstreetmap.org/copyright) data
([park](https://www.openstreetmap.org/way/1303396394),
[school grounds](https://www.openstreetmap.org/way/966552937)), available under the
[ODbL](https://opendatacommons.org/licenses/odbl/). The original GIS boundary was modified
to include these sites. The map shows the original boundary as a solid line and
the added section as a dotted line. Keep the interactive GeoJSON and static SVG boundaries
in sync.
The Naismith Valley Park marker is displayed just inside the western boundary rather than
at its geocoded position. Its two additional City address points are hidden to avoid
duplicating the park marker. The map key can show all categories or isolate one category.
Selecting a map point zooms in on it. Public building and
church addresses appear in the map section and on their corresponding markers; residential
addresses are not displayed. Residential hearts also show a rotating animal hug animation;
the animation is skipped when reduced motion is requested. Public addresses were checked against
[Billy Mills](https://bmms.usd497.org/parents-and-students/for-parents/community/home),
[NASS](https://www.usd497.org/parents-and-students/programs-and-services/native-american-student-services),
[Southside](https://southsidecofc.net/map.php),
[BridgePointe](https://www.bridgepointecc.org/),
[Jesus Community](https://jesuscommunitycon.org/contact/), and
[Calvary](https://calvarylawrence.church/). The association supplied the New Life in Christ
location.

Bus stops within the boundary or approximately 60 meters of it, and nearby segments of
routes 5, 7, and 11, come from the [Lawrence Transit GTFS feed](https://lawrencetransit.org/data/)
updated November 24, 2026 (service period August 2026 through July 2027). The map is a
snapshot; update its GeoJSON and static SVG together when the feed changes, and use
[Lawrence Transit](https://lawrencetransit.org/routes/) for current routes and schedules.

Pedestrian features and recorded street speeds in and near the neighborhood are a
December 10, 2026 snapshot of the City's
[street and transportation GIS](https://services.arcgis.com/8O9UlSTnqjKptoda/ArcGIS/rest/services/Street_and_Transportation_Viewer/FeatureServer),
[school route plans](https://services.arcgis.com/8O9UlSTnqjKptoda/ArcGIS/rest/services/Safe_Routes_to_Schools_Plans_Viewer/FeatureServer/0),
and [crossing guard locations](https://services.arcgis.com/8O9UlSTnqjKptoda/ArcGIS/rest/services/Crossing_Guard_Locations_Viewer/FeatureServer/0).
Only in-service sidewalks, paths, marked crosswalks and signals, and existing school routes
are shown; proposed and unbuilt features are excluded. The two school-zone segments are
approximate community reports, not verified legal boundaries. The City GIS lists the 27th
and Louisiana crossing as unstaffed, despite a community report of a guard. Guard times
are estimates using the City's general guidance and 2026–27 Billy Mills school hours.
Locations, routes, staffing, and limits may change. The
[school-area traffic control policy](https://www.lawrenceks.gov/City/MPO/School-Area-Traffic-Control-Crossing-Guards)
distinguishes school zones from reduced speed zones; follow posted signs. Update the
interactive GeoJSON and static SVG together when the source data changes.

Broken Arrow Park's playgrounds, swings, community garden, baseball fields, and picnic
shelters, together with the former Broken Arrow Elementary playground and Billy Mills
field, track, and tennis courts, are shown at approximate OpenStreetMap locations.
Playground and swing classifications were checked against Esri World Imagery (Esri,
Vantor, Earthstar Geographics, and the GIS User Community). The volleyball marker is
approximate, based on a community description; its current status is unconfirmed.
The City identifies [one shelter as reservable](https://www.lawrenceks.gov/City/PRC/Parks-Outdoors/Southeast/Broken-Arrow-Park).
The utility marker identifies [Wastewater Pump Station No. 10](https://assets.lawrenceks.gov/pds/planning/Aug14_Item1.pdf)
at 3055 Louisiana Street.

The Naismith Valley trail and the path toward the [Lawrence Loop](https://www.lawrenceks.gov/City/PRC/Parks-Outdoors/Lawrence-Loop) use OpenStreetMap ways
13036783, 172714888, 172714883, 931841361, 606783622, 268315813, 268315807, and
382150799. The Loop access marker is at the Broken Arrow Park entrance; the Loop continues
south beyond the mapped area. [FLAT's Loop guide](https://flatks.org/lawrence-loop-map-all-routes/)
identifies Broken Arrow Park as parking for the South Lawrence Trafficway segment.
The City's [2017 subdivision report](https://assets.lawrenceks.gov/pds/planning/bza/bzaagendaApril2017Full.pdf)
describes an adjacent extension of Naismith Valley Park and a pedestrian connection from
the Naismith Creek development.

## Updating neighborhood businesses

Edit `data/neighborhood-businesses.json` manually using information supplied by businesses
or independently verified public sources. Check the identity, contact details, services,
and neighborhood connection for each listing. Do not publish residential addresses or
images without permission. Information can become outdated; the page includes a way to
request corrections or removal.

The current listings were checked against these sources: [Apogee Alpha & Omega](https://www.apogeealphaomega.com/),
[Bracciano Pest Control](https://www.bbb.org/us/ks/lawrence/profile/pest-control/bracciano-pest-control-0714-44464),
[Bulmer Environmental Solutions](https://www.bulmerenvironmentalsolutions.com/),
[Charley Mattingly](https://americanfarriers.org/members/default.asp?id=56602548),
[Complete Window & Remodeling](https://www.all-contractors.com/Complete_Window_and_Remodeling_Services_Building_and_Home_Construction_in_Lawrence_Kansas_11583),
[Crockettcarpentry](https://www.qdexx.com/US/KS/Lawrence/Contractors/US-KS-Lawrence-Crockettcarpentry/),
[Genuine Growth](https://genuinegrowth.org/),
[Kaw Valley Decks](https://www.buzzfile.com/business/Kaw-Valley-Decks-785-691-6050),
[Reiff Design](https://www.danreiffart.com/contact-8),
[S & S Painting](https://verview.com/biz/8982401-s-s-painting-lawrence-kansas),
and [Wildblossom](https://wildblossomschoolhouse.net/). Some contact details rely on
directory listings and may be out of date.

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
