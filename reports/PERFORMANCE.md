# Performance budget

This portfolio is statically pre-rendered. React is used during the build only and is not shipped to the browser.

## Initial page load

| Metric                               | Current | Budget    | Status  |
| ------------------------------------ | ------- | --------- | ------- |
| React shipped to browser             | 0 B     | ≤ 0 B     | ✅ PASS |
| Client-side hydration                | None    | None      | ✅ PASS |
| Theme bootstrap gzip                 | 354 B   | ≤ 1,000 B | ✅ PASS |
| Locale redirect gzip                 | 296 B   | ≤ 500 B   | ✅ PASS |
| Site controller gzip                 | 4,352 B | ≤ 4,385 B | ✅ PASS |
| Root executable JavaScript gzip      | 5,002 B | ≤ 5,068 B | ✅ PASS |
| Localized executable JavaScript gzip | 4,706 B | ≤ 4,757 B | ✅ PASS |
| CSS gzip                             | 7,689 B | ≤ 7,700 B | ✅ PASS |

## HTML

| Route | Current  | Budget     | Status  |
| ----- | -------- | ---------- | ------- |
| /     | 9,417 B  | ≤ 10,000 B | ✅ PASS |
| /en/  | 10,064 B | ≤ 10,830 B | ✅ PASS |
| /fr/  | 10,434 B | ≤ 11,228 B | ✅ PASS |
| /de/  | 10,307 B | ≤ 11,064 B | ✅ PASS |

## Secondary HTML

| Route        | Current | Budget     | Status  |
| ------------ | ------- | ---------- | ------- |
| /404.html    | 4,338 B | ≤ 10,000 B | ✅ PASS |
| /de/404.html | 4,381 B | ≤ 10,000 B | ✅ PASS |
| /de/legal/   | 5,272 B | ≤ 10,000 B | ✅ PASS |
| /de/privacy/ | 6,065 B | ≤ 10,000 B | ✅ PASS |
| /en/404.html | 4,338 B | ≤ 10,000 B | ✅ PASS |
| /en/legal/   | 5,144 B | ≤ 10,000 B | ✅ PASS |
| /en/privacy/ | 5,740 B | ≤ 10,000 B | ✅ PASS |
| /fr/404.html | 4,432 B | ≤ 10,000 B | ✅ PASS |
| /fr/legal/   | 5,309 B | ≤ 10,000 B | ✅ PASS |
| /fr/privacy/ | 6,140 B | ≤ 10,000 B | ✅ PASS |

The HTML budget applies independently to every generated page, including legal and 404 pages.

## Architecture

| Metric                       | Current | Budget | Status  |
| ---------------------------- | ------- | ------ | ------- |
| Client-side i18n runtime     | None    | None   | ✅ PASS |
| Third-party runtime requests | 0       | 0      | ✅ PASS |
| External fonts               | 0       | 0      | ✅ PASS |

## Media during navigation

| Metric              | Current           | Budget     | Status  |
| ------------------- | ----------------- | ---------- | ------- |
| Preview image count | 6                 | 6          | ✅ PASS |
| Preview images      | 101.7 kB          | ≤ 120.0 kB | ✅ PASS |
| Largest preview     | 3.avif (23,300 B) | ≤ 25.0 kB  | ✅ PASS |
| Social image        | 115.7 kB          | ≤ 250.0 kB | ✅ PASS |

The active poster may load immediately. Side previews use `loading="lazy"`, but the browser decides when to fetch them. Timelapse renditions are served from the media origin and are not measured here.

### Preview files

| File   | Current | Budget    | Status  |
| ------ | ------- | --------- | ------- |
| 1.avif | 12.6 kB | ≤ 25.0 kB | ✅ PASS |
| 2.avif | 12.3 kB | ≤ 25.0 kB | ✅ PASS |
| 3.avif | 23.3 kB | ≤ 25.0 kB | ✅ PASS |
| 4.avif | 17.3 kB | ≤ 25.0 kB | ✅ PASS |
| 5.avif | 14.1 kB | ≤ 25.0 kB | ✅ PASS |
| 6.avif | 22.1 kB | ≤ 25.0 kB | ✅ PASS |

Production budget passed.
