# alltheplugins.com
---
The website for [alltheplugins.com](https://alltheplugins.com), with downloads and plugin documentation from [the ATP catalog](https://github.com/alltheplugins/all-the-plugins).

# License
---
Website material follows the repository LICENSE. The bundled Markdown parser is covered by marked-LICENSE.md. Each plugin page includes its applicable license terms.

## Crawlable product pages

The root catalog remains the source of truth. Each approved product has a real
`/plugins/<slug>/index.html` containing its existing rendered content and
unique metadata. Legacy `/#/plugins/<slug>/<tab>` links remain supported;
no download artifacts or reporting event names change.

For every public launch or update, follow [ATP release instructions](AGENTS.md).
Use the exact candidate release-repository README and the locked tooling:

```sh
npm ci
npx playwright install chromium
npm run seo:prepare -- --catalog /path/to/all-the-plugins/README.md
npm run seo:release -- --catalog /path/to/all-the-plugins/README.md
```

The generator uses the frozen approved catalog snapshot already embedded in
`index.html`, with external network requests blocked. Commit generated pages,
shared assets, robots and sitemap together with the root changes. The release
gate checks exact catalog coverage, existing update manifests, reproducibility,
and existing browser/analytics contracts; it fails if generated files are
stale. Preparing also locks the exact committed release repository README and commit in release-catalog.lock.json. The website PR check fetches that exact SHA and also verifies that no currently published catalog entries are omitted. Verify live downloads and submit the sitemap after deployment. Actual
search indexing remains a separate observation.

GA4 continues to emit its historical synthetic hash `page_location` and
existing event names, dimensions, consent, and referrer behavior for continuity.
Search Console measures the actual clean URLs.

The existing About and Contribute views are also generated at `/about/` and
`/contribute/`, with their original content and canonical metadata. Previous
`/#/about` and `/#/contribute` links still resolve. The issue-report form at
`/report/` intentionally remains `noindex` and outside the sitemap. Unknown
paths (including `/plugins/not-found`) remain genuine 404s.
