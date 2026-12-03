# Om Ghule, portfolio

A personal portfolio site built from `Resume_Om_SDE.pdf`. All the content comes from the resume, except a few clearly marked placeholders.

**Concept: the request path.** The navigation is a route rail (`/about`, `/stack`, `/work`, `/experience`, `/contact`), and an amber packet travels down it as you scroll. The hero is a live 3D service graph with requests routing along its edges. Skills are laid out like tables in a database schema, and each project is drawn as a data flow from input to result.

## Stack

| Layer | Choice | Why |
|---|---|---|
| Markup | Semantic HTML5 | All content is in the HTML, so it's readable with no JavaScript and indexable by search engines. |
| Styles | One CSS file, custom properties, `light-dark()` | No build step. Light and dark themes come from the OS setting. |
| Scripts | Native ES modules | `main.js` handles the interactions; `network.js` is the WebGL scene. |
| 3D | [three.js](https://threejs.org) r170, loaded from jsDelivr | Lazy-loaded only when WebGL works and reduced motion is off. |
| Fonts | Archivo (variable, using its width axis) and JetBrains Mono, from Google Fonts | |

There's no framework and no bundler, which keeps the site's own code at about 50 KB before compression (around 15 KB gzipped). three.js (about 160 KB gzipped) loads after the page is idle and never blocks first paint. I chose not to use GSAP or Lenis: native scroll, IntersectionObserver and CSS transitions cover everything here. Lottie wasn't needed either, because the animations are CSS and inline SVG.

## Structure

```
om-portfolio/
├── index.html          all content (edit text here)
├── css/styles.css      design tokens at the top, then the layout
├── js/main.js          rail, parallax, typing console, skill search, flows, copy, cursor
├── js/graph.js         seeded graph generator plus the static SVG fallback
├── js/network.js       three.js scene (nodes, service hubs, packets)
└── assets/favicon.svg
```

## Run locally

ES modules need a local server; opening the file directly won't work.

```bash
cd om-portfolio
python -m http.server 8000      # or: npx serve .
# open http://localhost:8000
```

## Deploy

The site is a static folder, so you can deploy it anywhere:

- **Vercel:** `npx vercel` from the folder, or import the repo. Framework preset: Other. No build command; output directory `.`.
- **Netlify:** drag the folder onto app.netlify.com/drop.
- **GitHub Pages:** push to a repo named `ghuleom.github.io` (or any repo with Pages turned on, serving from `/`).

## Placeholders to fill in

Search `index.html` for `Placeholder` and `EDIT:`.

1. **Experience:** your resume has no work-experience entry. Add an internship or role, or delete that timeline item.
2. **Achievements and certifications:** none are on the resume. Fill this in or delete it.
3. **SignalCV live demo link** (Vercel or Hugging Face Spaces). The GitHub links for all three projects are already in.
4. **Exact tech stack** for Mediflow, SignalCV and VitaAura. The resume lists what each project does but not the frameworks used.
5. **Resume download:** copy your PDF to `assets/Resume_Om_Ghule.pdf`, then remove `hidden` from the "Resume (PDF)" button.
6. **Social preview:** after deploying, add `og:url` and a 1200x630 `og:image`.

When you replace a placeholder, also remove its `class="ph"` (inline) or `class="ph-block"` (timeline) so the dashed amber styling goes away.

**Not included on purpose:** your phone number (public sites attract spam, so email and LinkedIn are the contact routes) and Fix My City (it isn't on this resume).

## Motion and accessibility

- **One load moment:** the name eases from condensed to normal width while the `GET /api/om` response streams in.
- **Cursor interactions (mouse and trackpad only):** the name's width follows the cursor across the hero, the 3D graph tilts toward the pointer, a ring follower grows over links, and buttons are magnetic.
- **Scroll:** the hero has layered parallax (grid, graph, text), the rail packet tracks scroll progress, and each project flow draws in when it enters view, with a packet that runs only while the flow is visible.
- **`prefers-reduced-motion: reduce`:** turns off all of the above. The 3D scene never loads, the static SVG graph shows instead, and the console shows its full response at once.
- **Fallbacks:** without WebGL, or if the CDN is blocked, the SVG graph stays. Without JavaScript, all content still renders.
- **Accessibility basics:** a skip link; `aria-current` on the active route; visible amber focus rings; 44 px minimum touch targets; an `aria-live` result for skill search and a `role=status` message for copy feedback; colour contrast of 4.5:1 or better for text.
- **Performance:** the 3D render loop pauses when the hero is off screen or the tab is hidden, and pixel ratio is capped at 1.75.

## Self-hosting dependencies (optional)

To remove third-party requests:

- **three.js:** download `three.module.min.js` (r170) into `js/vendor/` and change `THREE_URL` in `js/network.js`.
- **Fonts:** download Archivo (variable) and JetBrains Mono, add `@font-face` rules, and remove the Google Fonts `<link>`.
