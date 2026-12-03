# portageplayer.com

Marketing site for Portage, the media-server player and downloader for
iPhone, iPad and Mac. Plain HTML and CSS, served by GitHub Pages from `main`.

- `src/` — the source of every page. `layout.html` holds the head, nav and
  footer, `get.html` the closing Get Portage block, `badge.html` the App Store
  badge, and `pages/` one file per page, built at its own path
  (`pages/guides/hotel-tv.html` → `/guides/hotel-tv/`): a few `key: value` fields on top
  (title, description, og_title, og_description, body, lastmod), a blank line,
  then the page's HTML. `{{badge}}` and `{{get}}` in a page pull in the shared
  pieces, and JSON-LD blocks in a page go into its head
- The scrollytelling homepage uses `src/pages/index.html` with its own
  `src/home-layout.html`. The build inlines `src/home.css` and
  `src/home.js` into the generated homepage.
- `src/releases.json` — each live App Store version's notes, newest first,
  copied from the App Store. It builds What's new (`{{releases}}`) and the
  homepage's latest-release line (`{{latest_release}}`); add a version at the
  top once it's live
- `scripts/build.py` — builds every page from `src/` to its address
  (`index.html`, `plex/index.html`, …), writes `sitemap.xml` from the pages'
  `lastmod` fields, and writes the redirect pages in `REDIRECTS`. Python's
  standard library only: run `python3 scripts/build.py` and commit the output
  with the source. `MACOS` is the minimum macOS every page states (`{{macos}}`).
  Every App Store link carries a campaign token named after
  its page (`ct=site-plex`)
- `scripts/indexnow.sh` — tells Bing and the other IndexNow engines about
  changed pages after a deploy: no arguments sends every sitemap URL, or
  pass paths like `/xbox/`. The key file at the root must stay
- `img/demo/` contains the tour’s eight original film stills and all 22 library covers.
  [Artwork sources](img/demo/SOURCES.md) identifies the artwork, fonts and recordings.
  The opening iPad and iPhone and the closing iPhone are rendered by `src/phone-model.js`.
  The glass shows native Portage captures.

App: https://apps.apple.com/app/id6816252844

The marketing site, `tv.portageplayer.com`, and `chromecast.portageplayer.com`
each use their own GitHub Pages deployment. The `www` address redirects to the apex.

The `portage-hosts` Cloudflare Pages project handles the three legacy hostnames.
It redirects the former marketing address with its path and query. Both former
receiver addresses serve the matching GitHub Pages receiver at their original
origin, so signed-in devices, saved pairing codes, and old invites keep working.
Deploy routing changes with
`wrangler pages deploy _domains --project-name=portage-hosts --branch=main`.
