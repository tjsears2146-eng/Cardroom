# Cardroom

A mobile-friendly, browser-local sports card scanner and collection archive. All recognition and photo analysis run on the device. No accounts, external API calls, keys or build step are required.

## Run locally

Use Python 3 from the project root.

```sh
python3 -m http.server 8000 --directory dist
```

Open http://localhost:8000. The rear-camera option is available through the mobile browser's native photo picker. Desktop browsers can open a file picker instead. Serve the app over HTTPS on a phone.

## Deploy to GitHub Pages

1. Put the project contents, including the hidden .github directory, at the root of a GitHub repository with a main branch.
2. In Settings → Pages, choose GitHub Actions as the publishing source. GitHub Pages availability for private repositories depends on your account plan.
3. Push to main, or run the Deploy Cardroom to GitHub Pages workflow from Actions. The deployment job gives the site URL.

To create the source download when hosting outside GitHub Pages, run python3 package_source.py from the project root. The app works independently of the optional source download.

## Scan and review

Photograph the front and optionally the back upright on a contrasting, uniform mat. Leave a margin around each edge. Tesseract reads English text locally and suggests names, years, numbers and sports where possible. Check each suggested field. The app does not match against a card catalog.

For a clearly detectable rectangular outline, local pixel measurements suggest corner and edge scores. Centering needs stable inner print borders on both axes. The scanner omits measurements it cannot establish. Review the worse of the two sides, then check the surface under angled light. Strained corners, white chips against a white border, hidden indentations, foil, shadows, print design and perspective can all affect estimates. Review or override any score. The local 1–10 estimate uses the four-feature mean capped at one point above the lowest score, rounded to the nearest half. This is a personal pre-grade. Authentication and certified grading require physical inspection.

## Archive and backups

Saved records include front and back images, condition scores, identifying fields, a physical storage location and notes. Search, filter, sort, edit or delete records from Archive. Each browser profile and site origin has its own IndexedDB archive. Clearing site data deletes that copy. Use Archive → Backups to download a full JSON backup with photos, or restore it on another device or host. Restore skips matching IDs and preserves existing cards. Drafts last for the current page session until saved.

## Included assets

The Ray Mercer sample is original fictional artwork. Tesseract.js, Tesseract.js-core and the English language data are bundled under dist/vendor/ocr with their notices. The DM Sans and Space Grotesk fonts include SIL Open Font Licenses in dist/fonts.
