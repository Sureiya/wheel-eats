# Wheel of Eats — Restaurant Roulette

A Wheel of Names–style web app for deciding where to eat. Enter a location, pick a radius and filters, and Wheel of Eats pulls **live, currently open restaurants and food spots from OpenStreetMap**, then spins a roulette wheel to choose one.

> **Live demo (GitHub Pages):** <https://sureiya.github.io/wheel-eats/>
>
> **Mirror (Tailscale Funnel):** <https://boxed-nix.bison-ray.ts.net:10000/>

![Wheel of Eats](https://img.shields.io/badge/data-OpenStreetMap-2a9d8f) ![Tests](https://img.shields.io/badge/tests-68%20passing-174d3b)

## What it does

- **Location search** — type a city, neighbourhood, address, or `lat,lng`. Autocomplete is powered by Nominatim (OpenStreetMap). There's also a "use my current location" button and reverse geocoding.
- **Fine-grained radius control** — 0.1–25 km or 0.1–15 mi. Drag the slider or tap the **− / +** buttons for 0.1 steps, or type an exact value to three decimals (metre precision, e.g. `0.333 km`). Unit switches preserve the exact equivalent (0.333 km ↔ 0.207 mi). The Overpass query receives the exact metre value (e.g. `around:333` for the default, `around:2012` for 1.25 mi), and the map circle matches.
- **Granular distance readouts** — metric labels use 10 m increments below 1 km and two decimals up to 9.99 km (`0.8 km` → `490 m`, `2.35 km`); imperial labels use 10 ft increments below 0.1 mi and two decimals up to 9.99 mi (`330 ft`, `1.25 mi`). Radius readouts show up to two decimals and trim trailing zeros.
- **Filters**
  - **Open now / Any time** — opening hours are parsed and evaluated in the *searched city's* timezone, not the viewer's. Public-holiday rules are resolved using the location's country code.
  - **Include unlisted hours** — OSM doesn't list hours for every spot. By default those are included and clearly marked "Hours not listed"; uncheck to only see confirmed-open places.
  - **Cuisines / cravings** — 15 quick chips (Pizza, Italian, Mexican, Japanese & sushi, Chinese, Indian, Thai, Vietnamese, Korean, Burgers, Middle Eastern, Caribbean, African, American, Coffee & tea) plus 14 more under **More filters**. Multi-select is OR (Pizza *or* Thai).
  - **Place type** — restaurants, fast food, cafés, bakeries, ice cream & sweets, bars & pubs.
  - **Diet** — vegetarian, vegan, gluten-free, halal (AND across selected diets).
  - **Must have** — outdoor seating, takeaway, delivery, wheelchair access (AND).
- **Live map** — OpenStreetMap tiles, search-radius circle, and numbered pins colour-matched to the wheel slices. Hovering a list row or pin highlights its counterpart; clicking a pin opens a popup with a Google Maps link.
- **The wheel** — high-DPI canvas wheel with slice names and distances. Choose 12, 18, 24, 36, or 48 spots on the wheel. Spins use `crypto.getRandomValues` for fair winner/jitter selection, ease out with a long landing, tick with optional Web Audio sound, and fire confetti on the winner.
- **Fair sampling** — when more places match than fit on the wheel, a uniform random subset is chosen: every matching place has probability `limit / matches × 1 / limit = 1 / matches` of winning. **Reshuffle** draws a new subset.
- **Winner card** — hours status, distance, address, website link, Google Maps walking directions, "Spin again", and "Remove & re-spin" (the winner is excluded and the wheel refills from the remaining matches).
- **Shortlist** — scrollable list of the wheel spots with hours, distance, map link, and remove buttons.
- **Ottawa default at 333 m** — fresh visits open on **Ottawa, Ontario** with a default radius of **0.333 km (333 m)** so the wheel is ready to spin immediately. Change the location or radius to search anywhere.
- **Fallback sample wheel** — if every Overpass mirror is unreachable on first load, the app clearly labels and loads a built-in sample Ottawa wheel. The sample radius is widened to at least 1.5 km so the fallback wheel still has plenty of spots even when the live search radius is 333 m.
- **Polished responsive UI** — desktop three-zone layout, stacked mobile layout, reduced-motion support, keyboard-accessible combobox and controls, focus styles.

## Tech stack

- **React 19 + TypeScript + Vite 8**
- **Canvas 2D** for the wheel (no chart library)
- **Leaflet 1.9** with OpenStreetMap tiles
- [`opening_hours`](https://github.com/opening-hours/opening_hours.js) for OSM opening-hours parsing (with a guard for a known infinite loop on fallback rules — see below)
- `tz-lookup` for offline lat/lon → IANA timezone lookup
- `canvas-confetti` for the winner celebration
- Self-hosted **Bricolage Grotesque** (display) and **DM Sans** (body) via `@fontsource-variable`
- **Vitest** for unit tests

## Data flow

1. **Geocoding** — [Nominatim](https://nominatim.openstreetmap.org/) search/reverse. Returns label, coordinates and country code.
2. **Restaurant lookup** — [Overpass API](https://overpass-api.de/) query:

   ```overpassql
   [out:json][timeout:25];
   (
     nwr["amenity"~"^(restaurant|fast_food|cafe|bakery|ice_cream|food_court|bar|pub|biergarten)$"]["name"]
        (around:<radius_m>,<lat>,<lon>);
   );
   out tags center;
   ```

   The app races two public mirrors (`overpass.openstreetmap.fr` and `maps.mail.ru`) and aborts the loser, then falls back to `overpass-api.de` if both fail. That's why the app works as a pure static site with no API keys or backend.
3. **Processing** — dedupe same-named POIs within ~35 m (keeping the richer record), compute great-circle distance, parse cuisine tags into filter groups, and evaluate opening hours at "now" in the city's local time.
4. **Filtering & sampling** — all filters apply instantly client-side to the already-fetched dataset; only a new location/radius requires another network round trip.
5. **Wheel** — rotation that lands the chosen slice under the top pointer is computed mathematically, so the slice under the pointer is always the announced winner.

### Notes on opening hours

- `opening_hours@3.16` can hang forever in `getNextChange()` on fallback (`||`) rules (e.g. separate dine-in/take-out schedules). `src/lib/hours.ts` detects those rare values and finds the next state change by probing `getState()` instead. All 862 unique opening-hours strings (1,099 occurrences) in a live 5 km Toronto result set were scanned to verify this is the only hanging pattern.
- OSM values with public-holiday (`PH`) rules need a country code; the app passes the country code from the geocoder so these evaluate instead of being discarded.
- Opening status is evaluated once at fetch time and the UI shows when it was checked ("Open status checked at 11:10 AM local time"). Refresh the wheel to re-check.
- Hours data is crowd-sourced and may be wrong or outdated, especially on holidays. The UI labels unconfirmed hours and the footer tells users to call ahead.

## Run locally

```bash
cd wheel-eats
npm install
npm run dev        # http://127.0.0.1:5173
```

Production build + static server:

```bash
npm run build      # tsc --noEmit && vite build
npm start          # node server.mjs → http://127.0.0.1:4173
```

`server.mjs` is a tiny zero-dependency static file server for `dist/` (SPA fallback, MIME types, immutable caching for hashed assets, basic security headers). Bind elsewhere with `HOST=0.0.0.0 PORT=8080 npm start`.

## Tests

```bash
npm test           # 68 unit tests
npm run build      # typecheck + production bundle
```

Unit tests cover:

- opening-hours evaluation in other timezones, overnight/split shifts, closing-soon, 24/7, public holidays, malformed values, `by appointment`, and the fallback-rule hang guard
- wheel landing math for every slice count/winner/jitter combination, forward-only spins, and colour cycling
- filtering semantics (AND/OR), active-filter counts, descriptions
- fair sampling (chi-square-like bounds over 6,000 draws)
- Overpass query shape, OSM tag → `Place` parsing, cuisine taxonomy, dedupe, haversine distance
- Ottawa default location, 0.333 km default radius, and demo fallback data around the clock (all sample places within 5 km of downtown Ottawa, 12+ within the 1.5 km fallback radius)
- metric/imperial distance and radius formatting at boundaries (metres/feet → km/mi, 10 m/10 ft rounding, 2-decimal precision, decimal trimming)

The app was also verified end-to-end in headless Chromium with Playwright: 47 checks for live Overpass lookup, autocomplete, geolocation, spin/winner/list/map sync, re-spin, removal, filters, advanced panel, clear, km/mi switch, city change, mobile layout, sample fallback, zero-result flow, and 28 additional checks for the granular radius control (0.1 stepper, typed hundredths, clamping, unit conversion, exact Overpass metre values, fine distance labels, keyboard slider steps, mobile fit).

## Deployment

### GitHub Pages (primary)

- **URL:** <https://sureiya.github.io/wheel-eats/>
- **Workflow:** `.github/workflows/deploy.yml` runs on every push to `main` (and manual `workflow_dispatch`): `npm ci` → `npm test` → `npm run build` → `actions/configure-pages` → upload `dist/` → `actions/deploy-pages`.
- **Pages source:** GitHub Actions (`build_type: workflow`).
- **Subpath-safe build:** `vite.config.ts` sets `base: './'`, so the same production bundle works at the domain root (Tailscale Funnel/local server) and under the `/wheel-eats/` project-site subpath.

### Tailscale Funnel (mirror)

The demo is also kept available on a dedicated Funnel HTTPS port so it doesn't disturb the existing Funnel services on 443/8443:

```text
https://boxed-nix.bison-ray.ts.net:10000/  →  http://127.0.0.1:4173
```

- **Static server:** user systemd unit `wheel-eats.service` runs `/run/current-system/sw/bin/node /home/kin/wheel-eats/server.mjs` on `127.0.0.1:4173` and restarts on failure. Unit file: `~/.config/systemd/user/wheel-eats.service`. It is enabled in `default.target.wants`, and user linger is enabled (`loginctl show-user kin -p Linger` → `Linger=yes`) so it comes back after a reboot without needing a login session.
- **Funnel mapping:** `tailscale funnel --bg --https=10000 http://127.0.0.1:4173` (persisted in tailscaled's serve config; the existing `:443 → 18752` and `:8443 → 8090` rules are untouched).

Useful commands:

```bash
systemctl --user status wheel-eats
systemctl --user restart wheel-eats
journalctl --user -u wheel-eats -f
tailscale funnel status
```

To take the demo down:

```bash
tailscale funnel --https=10000 off
systemctl --user disable --now wheel-eats
```

## Project structure

```text
wheel-eats/
├─ .github/workflows/deploy.yml  # tests, builds, deploys to GitHub Pages
├─ index.html
├─ server.mjs                 # tiny static server for dist/ (Tailscale Funnel / local)
├─ src/
│  ├─ App.tsx                 # state, search orchestration, confetti, layout shell
│  ├─ main.tsx / styles.css   # fonts, Leaflet CSS, full design system
│  ├─ types.ts
│  ├─ components/
│  │  ├─ LocationInput.tsx    # combobox + debounced Nominatim autocomplete + GPS
│  │  ├─ FinderPanel.tsx      # location, radius, units, filters
│  │  ├─ WheelStage.tsx       # stage header, wheel, winner card / statuses
│  │  ├─ RouletteWheel.tsx    # canvas drawing, hover, spin engine, ticks
│  │  ├─ MapPanel.tsx         # Leaflet map, radius circle, numbered pins
│  │  └─ PlaceList.tsx        # shortlist, removal, empty/loading states
│  ├─ data/
│  │  ├─ taxonomy.ts          # categories, cuisines, diets, features, tag parsing
│  │  └─ demo.ts              # Ottawa default location + built-in sample wheel
│  └─ lib/
│     ├─ geocode.ts           # Nominatim search / reverse / coordinates
│     ├─ overpass.ts          # query builder, mirror racing, OSM → Place, dedupe
│     ├─ hours.ts             # timezone wall clock, opening hours evaluation, hang guard
│     ├─ filters.ts           # matching, counts, descriptions, fair sampling
│     ├─ wheel.ts             # rotation math, easing, colours, secure random
│     ├─ format.ts            # distance, radius, Google Maps URLs
│     └─ *.test.ts
└─ dist/                      # production build served by server.mjs
```

## Known limitations / design choices

- **OSM coverage varies.** Some restaurants have no cuisine, hours, or diet tags. Filters that depend on missing tags will exclude those places. "Include unlisted hours" mitigates the hours gap; there is no equivalent for diets because a missing tag can't be assumed safe.
- **No ratings or price filter.** OpenStreetMap doesn't provide reliable ratings/price data without a paid API key. The app deliberately stays keyless and privacy-friendly.
- **Sampling vs. all matches.** A wheel with hundreds of slices is unreadable and unfair to read, so the wheel shows up to 48 spots. The sampling is uniform, and the UI is explicit about how many of the matches are on the wheel. Narrowing filters or using Reshuffle changes the line-up. "Remove & re-spin" refills from the remaining matches when there are more matches than wheel slots.
- **Public API etiquette.** Every search is a live Overpass + Nominatim call from the browser. The app debounces autocomplete, aborts stale requests, races mirrors, and caps radius at 25 km/15 mi. For high traffic, add a server-side cache/proxy or use a commercial places API.
- **Opening hours accuracy.** Status is evaluated at fetch time. Hours rules are parsed from OSM; holiday handling uses the searched location's country code. Call ahead for important meals.
