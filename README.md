# Gabriel's personal website

A minimal Astro blog and portfolio for **Gabriel — Physicist**, featuring Pixelator,
a browser-based image and video editor. Contact links and published posts start empty.

Target address: **https://gabrjjel.github.io/**

GitHub repository: `gabrjjel/gabrjjel.github.io`. The local folder can keep its
existing name, `gabrjel.github.io`; GitHub's owner and repository name determine
the published address.

This repository is the personal site, copied from the current working tree of
`../gabriellguimaraes.github.io`, including its uncommitted changes. The original
repository is reserved for a future professional CV site at the domain root.

## Professional site plan

The future site at **https://gabriellguimaraes.github.io/** will serve both academic
and industry audiences. This is a planning brief; the original site has not yet
been redesigned or replaced.

Start with one concise, responsive page that answers who Gabriel is, what he
works on, and how to contact him. Use a short introduction understandable outside
the research field, with technical detail and supporting links below it.

| Section | Content to prepare |
| --- | --- |
| Introduction | Full professional name, current role and affiliation, a two-sentence summary, contact and Download CV links |
| Research and technical focus | Main questions, methods, and their applications, explained in plain language |
| Selected work | Three to five research or software projects: problem, personal contribution, methods, result, and paper/code/demo links |
| Experience | Roles and research appointments, organizations, dates, and concrete contributions |
| Publications and talks | Verified citations, author lists, venues, dates, and DOI/arXiv/slides links where available |
| Education | Degrees, institutions, dates, thesis topic, and relevant distinctions |
| Skills and contact | Technical skills supported by the work above; chosen email, GitHub, LinkedIn, ORCID or Lattes links |

Use restrained typography, generous spacing, a neutral background, and one accent
color. Keep navigation short, ensure keyboard access and mobile readability, and
provide a print-friendly layout. The CV PDF should be selectable text and dated.
Omit sections without real content; do not publish placeholder credentials or results.

Keep the blog, guestbook, Cell Duel, and Pixelator on this personal site. The
professional page can include a small Personal website link and link to individual
projects when they demonstrate relevant skills. Reuse Astro and the existing
deployment workflow to keep maintenance simple.

Implementation sequence:

1. Gather the current CV, preferred public contact details, research summary,
   publications, and three to five selected projects with evidence of results.
2. Draft the professional page using those facts, then build it in
   `../gabriellguimaraes.github.io` with its root deployment path.
3. Validate both sites' links, canonical URLs, mobile layouts, accessibility,
   and the downloadable CV before publishing.
4. Publish and verify this personal site before replacing the domain-root site.
   Update the original site's redirects from `/gabrjel.github.io/` to point to
   the personal site at `https://gabrjjel.github.io/`. Plan redirects for the old
   `/blog/`, `/guestbook/`, `/projects/cell-duel/`, `/projects/pixelator/`, and
   any published post URLs to their corresponding personal-site locations.

The guestbook keeps its original thread identifier so existing messages remain
available on the personal site. The GoatCounter account is also
copied unchanged; decide how to separate reporting when launching the CV site.
The professional site remains in planning; publishing this personal repository
does not replace the original site's content.

## Local setup

Install the Node.js version in `.nvmrc` (Node 24). If you use nvm:

```sh
nvm install
nvm use
npm ci
npm run dev
```

Open the URL printed by Astro, normally
`http://localhost:4321/`.
For WSL, install Node inside WSL instead of mixing Windows npm with Linux Node.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start development with live reload |
| `npm run check` | Check TypeScript and Astro templates |
| `npm run build` | Build the static website into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm test` | Build isolated fixtures and verify publishing and local links |
| `npm run test:browser` | Test Pixelator in Chromium against the production build |

## Edit your profile and projects

Edit `src/site.config.ts` to change your name, role, page description, optional bio,
public contact links, and projects. Empty bio and contact fields stay hidden.

For example, add a real project to the `projects` array:

```ts
export const projects: Project[] = [
  {
    title: 'Your project title',
    description: 'A short description of your work.',
    url: 'https://example.com/your-project',
  },
];
```

Contact links go in `profile.links` as `{ label: 'Email', url: 'mailto:you@example.com' }`
or `{ label: 'GitHub', url: 'https://github.com/your-username' }`.
Use your actual addresses; these examples are not published by default.
Local project or profile links are relative to the website root, such as `blog/my-post/`.

## Write a post

Create a Markdown file such as `src/content/blog/my-post.md`:

```md
---
title: 'My post title'
description: 'A short summary for the index, search engines, and RSS.'
pubDate: 2026-11-10
draft: true
---

Write your post here in **Markdown**.
```

- Use a descriptive, lowercase, hyphenated filename. It becomes the post URL:
  `/blog/my-post/`.
- Set `draft: false` (or omit `draft`) when ready to publish. Drafts are excluded
  from **all routes, listings, and RSS**, including local development.
- Preview a draft by setting it to `false` locally; restore `true` before committing
  if it is not ready. GitHub can still expose draft source in a public repository.
- Dates use `YYYY-MM-DD` and display in UTC, avoiding off-by-one-day timezone shifts.
  Published posts are ordered newest first. A future date does not schedule publication.
- Use `##` for article sections; the post title already supplies the page's `h1`.
- The provided `example-draft.md` is only a template; replace or delete it freely.
- Missing or invalid required fields cause a check/build failure rather than silently
  publishing incomplete metadata.

For post images, put assets in `src/assets/` and reference them with a relative
Markdown path, such as `![Description](../../assets/figure.png)`.
Links between posts can be relative (`../another-post/`). Absolute internal URLs
start at `/`, such as `/blog/my-post/`. Template links use `src/lib/urls.ts` to
respect the configured deployment path. The RSS feed is available at `/rss.xml`.

## Publish on GitHub Pages

1. Commit and push the source, **including `package-lock.json`**, to `main`.
2. In this repository's **Settings → Pages → Build and deployment**, choose
   **GitHub Actions** as the source.
3. Open **Actions → Check and deploy website**. The first push runs it automatically;
   if Pages was enabled afterward, use **Run workflow** to run it again.
4. After the deployment succeeds, open the URL shown by the `github-pages` environment.

The workflow installs locked dependencies, checks the site, builds it, tests
isolated empty/published/draft fixtures, and uploads only `dist/`. Pull requests run
the same checks without deploying. Subsequent pushes to `main` publish automatically.
No personal token is required by the workflow. Repository access to GitHub Pages
depends on the repository's visibility and account settings.

For the target `gabrjjel/gabrjjel.github.io` repository, `astro.config.mjs` resolves to:

```js
site: 'https://gabrjjel.github.io',
base: '/',
```

The repository name matches its owner's `gabrjjel.github.io` domain, so the
personal website publishes at the domain root. The professional website stays
at `https://gabriellguimaraes.github.io/` under the original account.
During deployment, the configuration reads GitHub's `GITHUB_REPOSITORY` variable
to select the correct domain and path automatically. Other repository names use
`/<repository>/`; local development defaults to the current personal-site address.
See [Astro's GitHub Pages guide](https://docs.astro.build/en/guides/deploy/github/).
The integration and browser tests read the same configuration, and deployment
tests cover both root and project-site naming. A future custom domain would need
an explicit `site`/`base` override. GitHub Pages serves `404.html` for missing pages.

## Verification

```sh
npm run check
npm run build
npm test
npm run preview
```

Tests use disposable copies under `.cache/`, leaving your real content and `dist/`
untouched. They verify empty collections, newest-first sorting, the three-post
homepage limit, draft exclusion (including direct routes), nested post URLs,
Markdown rendering, canonical URLs, RSS, and internal links/assets/anchors.

For visual checks, inspect the homepage, blog index, a published post, and
`/404.html` at mobile and desktop widths. Tab through the skip
link and navigation; check visible focus and horizontal overflow. Drafts remain
unpublished, so use a temporary local published post to inspect article styling.

The site uses system fonts and no analytics or external services. Pixelator loads
client-side JavaScript only on its project page; the other pages remain static.
Site colors and layout are in `src/styles/global.css`.

## Pixelator

Open `/projects/pixelator/` (or choose Pixelator on the homepage).
Drop one image or short video into the editor, or use **Choose file**. Adjust pixel
size, palette size, grain, and dithering; compare with **Show original**, then download.
All files and processing stay in the browser. Nothing is uploaded or stored by the site.

- Images: PNG, JPEG, and WebP input; PNG output with transparency, capped at a
  4096-pixel longest edge. Output dimensions appear beneath the preview.
- Videos: MP4 and WebM input when the browser can decode them, up to 60 seconds.
  Output fits 1280 × 720 (landscape) or 720 × 1280 (portrait), without upscaling.
  The five-frame source palette stays fixed across the clip.
- Video output uses the browser's supported recorder: WebM first, otherwise MP4.
  The download button shows the actual format. Audio is retained unless **Mute**
  is selected. A PNG frame download is also available.
- Export starts at the beginning and runs approximately in real time. Keep the
  tab visible. **Cancel**, hidden tabs, and recording failures restore the editor
  without discarding its file or controls. Recording is best-effort in real time;
  busy devices may drop video frames.
- Browsers without video recording can still preview and download PNG frames.
  Unsupported codecs and unreadable files produce a message and keep the previous file.

The page is `src/pages/projects/pixelator.astro`; media loading, rendering, editor
state, and export code live in `src/lib/pixelator/`. Scoped tool styles are in
`src/styles/pixelator.css`. No server, camera, microphone, or account is required.

### Browser verification

After `npm ci`, install the test browser once:

```sh
npx playwright install --with-deps chromium
npm run build
npm run test:browser
```

Browser tests synthesize an image and a short video with audio, then check file
selection, dropping, effects, transparency, original comparison, reset, keyboard
controls, PNG/video downloads, audible exported audio, mute, cancellation,
hidden-tab cancellation, duration limits, and recording-unavailable fallback.
They also run accessibility checks and capture desktop/mobile screenshots under
`.cache/pixelator-browser/`. They start and stop their own local server and do not
require third-party sample media. `npm test` includes the pure processing tests
alongside the existing site publishing tests.

## Visitor count

GoatCounter tracks production visits using `https://gabrijel.goatcounter.com`.
Its address is editable in `src/site.config.ts`. Tracking only loads on the
configured production hostname, so development and local previews are excluded.

In GoatCounter's site settings, enable **Allow adding visitor counts on your
website** to display total page views in the footer. Totals may be cached for up
to four hours. The counter stays hidden if public counts are disabled, the
service is blocked, or the request fails. No dashboard credentials are embedded.

## Guestbook

`/guestbook/` embeds HTML Comment Box using the account's supplied public embed
identifier. Messages are stored by that service, not in this repository. The
widget loads only on the production hostname so local testing cannot post to
the live guestbook. Its thread stays fixed at
`https://gabriellguimaraes.github.io/guestbook/` to preserve messages from before
the move. This is the comment service's identifier, not a redirect: the page's
canonical URL remains `https://gabrjjel.github.io/guestbook/`. Both addresses
share the same conversation while the old guestbook is still available.

In your HTML Comment Box dashboard, enable approval before publication and
manage pending messages there. Creating an account or installing the embed
does not enable that setting automatically. The embed retains the supplied
widget options; configure posting requirements and spam controls in the service.

## Cell Duel

Open `/projects/cell-duel/` or choose **Cell Duel** on the homepage. Place three
blue starting cells anywhere empty, then press **Start**. Red
starts with eight cells on the right. Both sides spread through neutral land
and capture territory automatically; there are no moves during the battle.

Every hexagon updates simultaneously using its six edge-sharing neighbors. Neutral land
joins the neighboring majority (ties stay neutral). Occupied land changes sides
only when at least two enemy neighbors outnumber friendly neighbors. Ownership
otherwise persists. Rocks cannot be occupied and exert no influence on neighboring hexagons. With **Wrap edges (torus)**
enabled, both opposite edges connect with the same staggered hex adjacency; otherwise,
the board has solid edges.

Most owned land wins when the borders settle, a complete board repeats, one
side is eliminated, or 40 generations pass. Ties are draws; the result explains
why the round ended. Blue/red/neutral percentages exclude obstacles. Claim and
capture highlights respect reduced-motion preferences.

Use **Pause**, **Step**, and **Speed** to inspect the battle. Default speed is one
generation every 1.5 seconds; 2× and 4× run faster. **Retry** restores the same
terrain, red formation, and original blue placement for editing. **New map**
regenerates the terrain and red formation and clears blue placements. Hidden
tabs pause automatically. Arrow keys navigate; Enter/Space toggles placement.

Choose **Map size** before playing: **Standard (12 × 12)**, **Large (18 × 18)**,
or **Extra large (24 × 24)**. Standard is the default; all sizes keep three blue
starting cells, eight red starting cells, and the 40-generation limit. Every
board scales its hexagons to fit the available width, with no map scrollbars.
Odd-indexed rows shift half a cell to the right. All sizes
have even row counts so torus neighbors stay reciprocal.

With **Obstacles** enabled, one sixth of the board is blocked (24, 54, or 96
hexagons respectively). Rocks are mirrored within each row, leave the outer
three columns on each side open, and keep all playable hexagons connected
through shared edges. Turn **Obstacles** off for an entirely open board.
Territory percentages use the actual playable area. Wraparound is off by
default. Changing any map option creates a new map and clears placement;
options are locked during a round. Retry keeps the map size, terrain, original
placement, and topology, and unlocks the options again. Generation
tries at most 200 candidates before using a tested connected fallback. The
red formation samples eight hexagons from its deployment zone. Map symmetry
and connectivity do not guarantee equal difficulty or that every round is winnable.
All gameplay stays local, with no saved progress or additional dependencies.

Pure rules, immutable terrain, snapshots, and round state live in
`src/lib/cell-duel/game.ts`; DOM controls and scheduling live in
`src/lib/cell-duel/editor.ts`. Run `npm test` for rules, maps, lifecycle,
outcomes, and publishing tests. After building, run
`npm run test:browser:cell-duel` for gameplay, capture highlights, keyboard,
responsive, and accessibility checks. `npm run test:browser` runs both project
browser suites. Screenshots are saved under `.cache/cell-duel-browser/`.
