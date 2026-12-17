# El Machete · concept website

Concept site for **El Machete Mexican Bar & Grill**, 211 Milestone Commons, Dandridge, TN.
Spec work: not the official restaurant website. While it's a concept, every page carries a concept banner and `noindex`.

## Pages
- `index.html` home (version B: only the logo is a sticker)
- `menu.html` full menu as real text, with sticky section chips, live search and schema.org `Menu` markup

## Editing
`index.html` and `menu.html` are generated. Edit `tools/build.py` (menu data, phone, links, placeholders) and run:

```
python3 tools/build.py
```

Phone number: set `PHONE` in `assets/site.js` (call buttons show a "coming soon" note until then).
Going official: set `CONCEPT = False` in `tools/build.py` to drop the banner and `noindex`.

Plain static files, hosted on GitHub Pages. No build step needed on the server.
