# Michelunch

Your own lunch guide: one confident pick near the office in about 10 seconds, with stars you earn and a passport of stamps. A static page with no server and no account. Your log stays in your phone's browser. Use **Export backup** to keep a copy.

- `places.json`: the hand-curated places list, with walk times from each office. Edit this to add, fix or remove places.
- `pick.js`: the pick logic (filters, scoring, seeded daily pick).
- `app.js`, `index.html`, `style.css`: the page.
- `faces.js`: the bowl mascot's expressions.
- `sw.js`, `manifest.webmanifest`, `icons/`: add to home screen and offline support.
- `themes/`: the optional styles (Candy, Arcade, Bento, Player) layered on the built-in Toy style. Pick one in Preferences (the gear button).
- `about/`: the product page (shareable showcase of the app).
- `docs/`: the [PRD](docs/2026-12-01-michelunch-prd.md) and the [places research](docs/2026-12-01-places-research.md).

Live: https://humso.github.io/michelunch/  
Product page: https://humso.github.io/michelunch/about/  
Run locally: `python3 -m http.server 4321`, then open http://localhost:4321  
Tests: `npm test` (Node 20+)
