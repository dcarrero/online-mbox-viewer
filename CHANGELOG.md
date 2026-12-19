# Changelog

All notable changes to Online Mbox Viewer are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## v0.9.5

- Security: patch 15 Dependabot alerts in transitive build dependencies — fast-uri 3.1.9, source-map-js 1.3.0, css-what 8.1.0 (pnpm override until svgo accepts v8); unused esbuild dropped from the lockfile. The generated site is unchanged

## v0.9.4

- Privacy policy (all 10 languages): disclose Cloudflare Web Analytics, which Cloudflare Pages injects at the edge — cookieless, stores nothing in the browser, runs regardless of the cookie choice, never sees file contents

## v0.9.3

- Legal pages: effective date moved to December 2026 and now comes from one constant (SITE.legalUpdated), formatted per language with Intl (also fixes the capitalised month in Dutch and Italian)
- French: fix "visionneuse MoOX" (a stray MB→Mo replacement) in the FAQ and the comparison page
- Korean: Apple Mail's menu is 메일상자, not 메일박스; navigation landmarks are now 주 메뉴 / 모바일 메뉴
- Polish: "przeglądarka internetowa" (web browser) → "przeglądarka online" for the viewer; "na macOS i Windows" instead of the half-declined "na Maca i Windows"
- Wording review of the v0.9.1–0.9.2 strings (ZIP/PST hints in de, ja, ko, nl, pl) and Japanese spacing fixes
- Verified that Google Analytics on the viewer page never receives attachment names: only page_view and user_engagement are sent when an attachment is downloaded

## v0.9.2

- Tests: Vitest suite for the mbox parser and the HTML sanitizer (32 cases: mboxrd, CRLF, loose .eml, binaries, RFC 2047 charsets, the 80,000-space header, script/style/tracking-pixel stripping, cid: images, CSP); runs in pnpm verify and CI
- Refactor: parsing and sanitizing moved out of mbox-viewer.ts into src/scripts/mbox/{parse,sanitize}.ts so they can be tested
- Dropping a Google Takeout .zip or an Outlook .pst now says what it is and what to do, instead of a generic read error
- Unencoded 8-bit headers fall back to windows-1252 ("José", not "Jos�"); email documents get no-referrer, and area/SVG links get rel=noreferrer too
- Smoke test: every MB/Mo figure in src/data, the READMEs and llms.txt must equal SITE.webViewerMaxMB
- Accessibility: FAQ questions are h2 headings; comparison table has a caption and a keyboard-scrollable region; language names carry their own lang; header and language menus close on Escape and when focus leaves; smooth scrolling honours reduced motion; translated cookie banner label
- Cookie banner is more compact on phones (143 → 113 px) and comes first in keyboard order
- CI: read-only permissions, actions pinned by SHA and updated (checkout v7, setup-node v7, pnpm/action-setup v6), no persisted credentials
- Fix scripts/release.sh: a "%" in a bullet broke the CHANGELOG update silently; restore the lost v0.9.1 entry and remove the CHANGELOG.md.tmp it committed

## v0.9.1

- Fix: a label filter carried over to the next file, leaving an empty list with no way back
- Fix: on phones the "file too large" error appeared below the fold and behind the cookie banner; it now scrolls into view
- Keyboard: the message list is one Tab stop with Arrow/Home/End navigation (it was one stop per message)
- Focus: opening a message on a stacked layout moves focus to its subject, a new "Back to the list" button returns to it, and "Show images" no longer drops focus to the page body
- The message count shows "N of M" while a label filter is active; store buttons now name their product for screen readers (Mbox Viewer vs Arca Mail Backup)
- Clipped focus rings in the list fixed; the selected message gets a visible bar, not only a faint tint
- Performance: cached date formatters and time-budgeted list batches cut main-thread blocking ~30% on a 13,000-message file
- Race fix: a slow message parse can no longer overwrite a newer one; re-choosing the same file now reloads it
- Security headers: HSTS and Cross-Origin-Opener-Policy; smoke test asserts HSTS

## v0.9.0

- Upgrade Astro 5.18 → 7.4 (plus @astrojs/sitemap 3.7.7, @astrojs/check 0.9.12, Tailwind 4.3.5)
- Set compressHTML: true to keep the Astro 5/6 whitespace behaviour (Astro 7 defaults to "jsx", which drops spaces between inline elements); visible text of all 60 pages verified identical
- Upgrade DOMPurify 3.5.1 (clears 9 advisories), postal-mime 4.2.1, sharp 0.35.6, TypeScript 6.0.3
- Pin Node 22.24.0 in .node-version (Astro 7 needs >= 22.23.4); CI now reads .node-version and package.json declares engines

## v0.8.2

- Polish the Arca Mail Backup copy in all 10 languages (German now uses du, like the rest of the home page)
- Fix the German home page still saying 25 MB instead of 50 MB

## v0.8.1

- Add an Arca Mail Backup promo box to the home page, with Mac App Store and Microsoft Store links, in all 10 languages

## v0.8.0

- Change: the browser viewer now accepts files up to 50 MB, was 25 MB. The cap is one constant (`SITE.webViewerMaxMB`), but the copy quoting it was written by hand in ten languages across the READMEs, llms.txt, the FAQ, the comparison table, the how-to and the legal pages — all updated. Only the viewer's own strings interpolate the number.
- Note: 50 MB is where the current viewer still behaves, not where it stops working. Two things set the ceiling and neither changed here — the message list renders one DOM node per message with no virtualisation (~315 messages per MB, so roughly 15,000 nodes at the new cap), and `splitMbox` indexes on the main thread. Going meaningfully higher needs a virtualised list and a worker first.

## v0.7.9

- Fix: nothing had deployed since v0.7.1. Moving sharp to devDependencies changed package.json without regenerating pnpm-lock.yaml, and Cloudflare Pages installs with a frozen lockfile, so every build failed with ERR_PNPM_OUTDATED_LOCKFILE while the live site kept serving v0.7.1 — including the CSP that blocks "Show images", fixed in v0.7.3 but never shipped.
- Fix: the CI workflow failed on its first two runs — pnpm/action-setup requires an explicit version, so package.json now pins packageManager.

## v0.7.8

- Add: scripts/smoke.mjs and a CI workflow. The checks cover what actually broke in production and what code review missed: that the CSP keeps data: and https: in img-src (or emails lose their images), that it allows GA's regional hosts and Cloudflare's beacon, that every inline script in the output is hashed into the policy, that the viewer stays a separate lazily-loaded chunk, and that all 10 locales carry the same keys. Each check was verified to fail when the thing it guards is broken.

## v0.7.7

- Fix: the CSP blocked Cloudflare Web Analytics in production. Pages injects its beacon at the edge, so it never appears in the built output and local testing could not see it — the policy has allowed the beacon's origin since it was written, but only for hosts visible in dist/. Verified against the live site.

## v0.7.6

- Fix: long messages scrolled twice — once inside the message frame and once in the page. The reader panel had no height, so the frame fell back to its minimum and the panel grew with the content. On desktop the panel now matches the message list at 70vh and the frame fills it; on smaller screens the frame keeps its own height.
- Fix: the "file too large" error recommended the desktop app without linking to it, because the message was written as plain text. It now carries a link, shown only for that error.
- Fix: dropping several files opened the first one silently. It says which one, in all 10 languages.
- Fix: the French pages called the viewer "visualiseur" while the interface, the home page and the README call it "visionneuse", and wrote sizes in MB where the rest of the French copy uses Mo. Unified, with the gender agreement the change requires.

## v0.7.5

- Fix: the language picker claimed to be a listbox (aria-haspopup, role=listbox, role=option, aria-selected) without implementing any of the keyboard behaviour that pattern requires, so a screen reader announced "option" for controls that only answered to Tab and Enter. It is a disclosure now: aria-expanded and aria-controls on the button, a plain list of links, aria-current on the active language. Escape also returns focus to the button instead of stranding it.
- Fix: the picker's accessible name was "Change language" while its visible text is the language code, which fails WCAG 2.5.3. The label is now part of the button's content, so the name reads "Change language ES".
- Fix: the logo carried its own accessible name next to the site name in the same link, so screen readers announced "Online Mbox Viewer Online Mbox Viewer" twice per page. It is decorative where the text is already there.
- Fix: the dropzone's aria-label replaced its contents, hiding "or click to choose a file" and the size limit from screen readers. Removed, so the instructions are the accessible name.
- Fix: links that open a new tab now say so, the comparison table's headers have scope, and the viewer keeps an h1 once the intro is hidden.

## v0.7.4

- Change: the viewer itself is now loaded on demand. The home page evaluated ~36 KB gzipped of parser and sanitiser on every visit, including the many that never open a file. The initial script is 1.2 KB gzipped; the viewer arrives when the pointer reaches the drop area, a drag starts, the zone takes keyboard focus, or a file is actually chosen — and if it cannot be fetched, the error is shown rather than the drop doing nothing.

## v0.7.3

- Fix: the CSP added in v0.6.9 broke "Show images". A srcdoc iframe inherits the parent policy on top of its own, so with img-src limited to self and data:, remote images stayed blocked even after the reader explicitly allowed them. img-src now allows https:; blocking remote images by default is the viewer's job, not the header's, and that is unchanged.
- Change: the cid → data: map is built once per message instead of on every render, so allowing images no longer re-encodes every inline attachment.

## v0.7.2

- Change: stylesheets are no longer inlined into every page. All 60 pages carried the same ~7.6 KB gzipped of CSS in their HTML, and with prefetch on hover each prefetched link pulled it again. The CSS is now one file that _headers already serves immutable for a year, and each page's HTML drops from 18.7 to 11.1 KB gzipped.
- Change: sharp moved from dependencies to devDependencies. Nothing in the build or at runtime uses it — it is the tool that generated the icons and the OG image — so it no longer ships as a production dependency.

## v0.7.1

- Change: the message header shows the real address next to the display name, for both From and To. The viewer used to show only the display name, so a message from evil@example.com calling itself "PayPal" appeared simply as "PayPal" — in an archive you are opening precisely to check what something was, that is the wrong half to keep. The list still shows the name alone, where there is no room for more.

## v0.7.0

- Change: rejecting cookies now actually stops Google Analytics from loading, on that visit and on later ones. Previously the banner only updated consent mode — the script was downloaded and kept sending cookieless pings whatever the visitor pressed. Leaving the banner unanswered still measures cookielessly, as the privacy policy states.
- Change: dropped the preconnect to googletagmanager, which opened a connection to Google before the visitor had any say. dns-prefetch stays.

## v0.6.9

- Add: a Content-Security-Policy, generated at build time from the SHA-256 hashes of the inline scripts actually present in the output, so it cannot drift from what is served. It closes off base-uri, form-action, object-src and framing, and pins script and connection origins.

## v0.6.8

- Fix: on phones and portrait tablets the list and the reader stack, and tapping a message scrolled nowhere — it looked like nothing had happened. Tapping now brings the reader into view, on the devices below 1024px only, and honours prefers-reduced-motion.
- Fix: four text colours sat below the 4.5:1 contrast minimum — the message date, and the field labels, status text and attachment headings in dark mode. The Gmail label pills failed on 142 of the 360 possible hues; the worst hue is now 5.15:1. The dropzone border, the only visual edge of the control, was 1.43:1 in light and 1.87:1 in dark against a 3:1 minimum; both are now above 5:1.
- Fix: the cookie banner is fixed to the bottom and covered the footer links when tabbing to them, which WCAG 2.2 rules out. It now reserves its own height while shown.
- Fix: "Skip to content" and the two nav landmarks were hardcoded English on all 10 language versions, although the translation already existed and went unused.
- Add: the message iframe carries the subject as its title, the theme button exposes aria-pressed, sticky-nav anchors get scroll padding, and prefers-reduced-motion is honoured site-wide.

## v0.6.7

- Fix: the file picker did not offer .eml files, although the FAQ says the viewer opens them. They appeared greyed out in the browser's file dialog.
- Fix: dropping a file slightly outside the drop area made the browser open it and navigate away from the page, losing whatever was on screen.
- Fix: a single message read "1 messages". Languages with a distinct singular now have one.
- Fix: the desktop app pitch listed labels and EML support as reasons to leave the web viewer, which has had both for a while — the FAQ and the comparison table said so on the same site. It now names what is actually exclusive: any file size, full-text search, folders and export.
- Add: the Apple Mail export step now warns that the exported .mbox is a package, i.e. a folder, and points at the mbox file inside it. Dragging the folder does nothing.

## v0.6.6

- Change: opening a file no longer freezes the page. The message list is built in batches — the first 80 rows render immediately, the rest fill in across frames — and a single delegated listener replaces one per message. Measured on a 6,000-message archive: first rows on screen at 99 ms instead of 3.3 s, full list at 570 ms, and the main thread never blocks (984 frames during the load, previously none).
- Add: a "Reading <file>…" notice while the archive is indexed, in all 10 languages. It is a role="status" region, so screen readers announce it, and it appears before the parse starts rather than after.
- Fix: focus fell to the body when the intro was hidden, so keyboard users had to traverse the whole page again to reach the messages. Focus now moves to the first message.
- Fix: the message count is announced (aria-live), the label filter no longer stacked a fresh listener on every file opened, and rows rendered after a filter was chosen now respect it.

## v0.6.5

- Fix: the Terms of Service still called the desktop app "Mbox Viewer for Mac" in all 10 languages, and the 10 READMEs still said "Windows coming soon" in their heading and both mentions. The v0.6.0 sweep covered the UI strings, home, viewer, how-to, FAQ, compare and llms.txt, but not legal/ or the READMEs. Windows shipped in July; every remaining claim is corrected.
- Fix: the Polish, Japanese and Korean copy carried an untranslated English "for Mac" inside otherwise translated sentences, in the terms, the FAQ and the comparison page.

## v0.6.4

- Fix: attachment downloads used the MIME type declared by the email. An HTML or SVG attachment produced a blob: URL on the site's own origin that would run scripts if opened as a document instead of downloaded. Attachments are always served as application/octet-stream now; the download name is unchanged.
- Fix: the "From" header parser backtracked quadratically. A header padded with 80,000 spaces took 3.7 s, and it runs once per message, so a hostile .mbox could freeze the tab for minutes. It is a linear parse now: 400,000 spaces take under a millisecond.

## v0.6.3

- Fix: the error message lived inside the intro block, which is hidden once a file opens. Opening a second file that was too large or unreadable showed nothing at all, leaving the previous message on screen as if nothing had happened. The error now sits outside the intro and carries role="alert" so screen readers announce it.
- Fix: a file with no "From " lines was accepted as a single .eml, so a PDF or a ZIP dropped by mistake rendered as "1 message" of garbled bytes. The fallback now checks the block actually starts with an RFC 822 header, and an unreadable file says so.
- Fix: the filename in the app bar was set before parsing, so a failed load relabelled the bar with a file that had not opened.

## v0.6.2

- Change: the desktop app moved from mboxviewer.net to mboxviewerpro.com. Every link, the support address and the footer label now point at the new domain, across the site, the legal pages in all 10 languages, llms.txt and the READMEs.

## v0.6.1

- Fix: the "Desktop app" button in the top nav linked straight to the Mac App Store, which picked a platform for the reader now that Windows has shipped. It now goes to mboxviewerpro.com, where every available version is listed. The direct store buttons stay where the reader has already chosen to download.

## v0.6.0

- Add: Microsoft Store. The Windows desktop app has shipped, so the site now links it everywhere the Mac App Store is linked — home, how-to, compare and the footer.
- Fix: the site claimed "Windows — coming soon" in all 10 languages. That is no longer true. Every Mac-only / Windows-pending string was corrected across the UI strings, home, viewer, how-to, FAQ, compare and llms.txt.
- Change: navigation is now a content-sized floating pill instead of a full-width sticky bar.
- Change: the footer is a single inline line of links instead of Product / Resources / Legal columns.
- Change: the home page leads with the viewer itself — text and dropzone share the fold, and the tool takes the whole page once a file is open.
- Change: the two three-card grids became a numbered step sequence and a typographic index.
- Fix: "Inter" was declared in the font stack but never loaded, so the site always rendered in the system stack. The dead declaration and its Inter-only font-feature-settings are gone; the system stack is now the deliberate choice.
- Fix: the logo emitted a duplicate gradient id when rendered in both the nav and the footer.
- Fix: two contrast failures on small ink-400 text. The site is now axe-core WCAG 2.1 AA clean across every template, both themes.
- Remove: scroll-reveal animations, the dead .text-gradient / .bg-grid rules and the universal card hover lift.

## v0.5.2

- Add: own brand icons (favicon, 32/64/128/256/512 PNG, apple-touch-icon) replacing the desktop-app placeholders.

## v0.5.1

- **Change: site footer.** Reworked the footer credit line to: "© 2026 — Color Vivo Internet, S.L. All rights reserved. · MIT · Open source on GitHub · Based on mboxShell by David Carrero Fernández-Baillo", with links to colorvivo.com, the GitHub repo, mboxShell and carrero.es.

## v0.5.0

First public release.

- **Add: online MBOX viewer.** A free, 100% client-side viewer for `.mbox` and `.eml` email archives. Files are read entirely in the browser with `postal-mime`; nothing is uploaded to any server. Message HTML is sanitized with DOMPurify and rendered inside a sandboxed `<iframe>` with a strict Content Security Policy. Remote images are blocked by default to defeat tracking pixels, and inline `cid:` images are embedded as `data:` URLs.
- **Add: viewer features.** Message list with sender/subject/date, lazy MIME parsing on open, attachment downloads, and filtering by Gmail labels (`X-Gmail-Labels`). File size capped at 25 MB to stay fast in the browser.
- **Add: SEO pages in 10 languages.** Home (the viewer), How to open a `.mbox` file, Online vs desktop comparison, FAQ (with `FAQPage` structured data), Privacy Policy and Terms of Service. Localized URLs, `hreflang` alternates and `x-default`, sitemap and per-locale Open Graph.
- **Add: desktop app promotion.** Cross-promotion of the native Mbox Viewer app for Mac (Windows coming soon) as the path for archives larger than 25 MB.
- **Add: privacy-first analytics.** Google Analytics 4 in cookieless Consent Mode v2 by default; analytics cookies only after explicit opt-in.
