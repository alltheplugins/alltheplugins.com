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

When publishing a new catalog release or changing the public website, update
the product metadata map in `index.html` if needed and regenerate the product
pages and sitemap before deploying:

```sh
npm install --no-save playwright
npx playwright install chromium
node scripts/build-seo-pages.cjs
node scripts/check-seo-pages.cjs
```

The generator uses the frozen, approved catalog snapshot already embedded in
`index.html`, with external network requests blocked. Commit all generated
`plugins/`, `assets/seo-*`, `robots.txt`, and `sitemap.xml` outputs together
with the root changes. Do not hand-edit generated files, invent ratings or
release claims, or add unpublished products. On a removal, delete the retired
generated path and image as part of the reviewed release. Search Console
submission and actual indexing are separate post-deployment checks.

GA4 continues to emit its historical synthetic hash `page_location` and
existing event names, dimensions, consent, and referrer behavior for continuity.
Search Console measures the actual clean URLs.
