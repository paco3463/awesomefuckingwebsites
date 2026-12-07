# awesomefuckingwebsites

The website of awesomefuckingwebsites, a creative website studio: custom websites with real 3D and motion, for businesses, stores and the marketing agencies behind them.

Live preview: https://paco3463.github.io/awesomefuckingwebsites/

The home page is one long scroll through a scene made in Blender: a ball in a ring, a house, a dumbbell and an ice cream cone, a floating set with stairs and a door, and an ending at "Your move." The film is pre-rendered, so it looks the same on every phone, and the scroll scrubs through it.

## Pages

| Address | What's on it |
|---|---|
| `/` | Home: the scroll film, the studio pitch (what we are, the proof, who it's for: businesses, stores, real estate, agencies), the work list (eight projects) and "Your move." |
| `/work/` | Eight featured projects (The Scent Standard, 9450 Bay Drive with its e-brochure, One Kane, Côte de Mar, Louie Dager, Double Knot, and the Thorn and Las Rosas concepts), then fourteen more live sites in a grid, each with what we did |
| `/studio/` | An intro film (the pyramid, the cube going around it twice and computers and phones popping out around it, from `blender/studio.py`) that shrinks into the picture at the top, skipped with the down arrow; abstract shapes that drift as you scroll over a moving gradient; what we make, The Scent Standard's hero film on a front-facing computer, "Any industry. Custom websites." with a cube of lines unfolding into sine waves (a see-through canvas film, no box), how we work, house rules |
| `/seo/` | SEO for one payment: a second scroll film (four marble gods turn to face you), them vs. us, what it covers, answers |
| `/analytics/` | Tracking and reports: a scroll film (a 3D bar graph with a ball rolling through the bars), what we track, three sample reports (made-up businesses and numbers, labelled), who it's for (businesses and agencies), answers |
| `/marketing/` | More than websites: a hero where the Sexy Fish × Dom Pérignon film plays under a circle, a square and a triangle cut out of black (they grow into the full film as you scroll), what we do, the funnel (a ball rolling down four steps), the campaigns (Sexy Fish, Invicta), the emails, a design mosaic, working with teams and agencies, audits, answers |
| `/contact/` | The project form and the email address |
| `/404.html` | "Wrong door." for any missing address |

## Run it locally

```bash
python3 serve.py
```

Then open http://localhost:8850/. Any static server works if it supports HTTP range requests, which browsers need to seek through the film. `python3 -m http.server` doesn't, so `serve.py` adds them.

No build step and no dependencies. Plain HTML, CSS and JavaScript.

## How it's put together

```
index.html            home
work/ studio/ seo/ analytics/ marketing/ contact/   one folder per page
404.html              uses root paths (/assets/...), so it works at any missing address
assets/css/site.css   every style, one file
assets/js/film.js     the scroll film (home, SEO and Analytics; timings in each page); on phones the home film scrubs from single frames on a canvas (the hold's frames are drawn while the intro plays, so it hands over with no gap)
assets/js/ring.js     the home ring of letters, drawn live over the film from just before the hold on, over the film's own letters at first (slow spin, faster and blurred as you scroll)
assets/js/studio.js   the Studio page's intro film, its moving gradient, the drifting shapes and the turning computer
assets/js/stars.js    little stars in the black around the sections marked data-stars (home: the studio pitch and the work list; SEO: "Them vs. us"; Analytics: "Everything that ends in money.")
assets/js/site.js     header, menu (on phones a Menu button that opens it full screen), work list, concept clips (loaded ahead, "Loading video" until they play), footer year
assets/js/marketing.js the Marketing page: the geometric hero over the film, the funnel's ball, the film in the phone, the emails reading down
assets/js/contact.js  the contact form
assets/film/d|m/      the home film in three chapters: d is 16:9 (desktop), m is 9:16 (phones)
assets/film/seo/d|m/  the SEO page film in two chapters
assets/film/analytics/d|m/  the Analytics page film in two chapters (blender/analytics.py)
assets/film/seq/m/    phones: the home film's scrubbed parts as single frames (a/0144-0292, b, c; WebP 720x1280), blended two at a time
assets/film/ring/     the ring's letter sprites (d|m.webp) and where they go (d|m.json), from blender/anim.py --ring-out
assets/film/studio/   the Studio intro, d|m, 720 and 1080; wave-d|m.mp4, the range film on pure black (studio.js draws it see-through)
assets/film/marketing/  the Sexy Fish × Dom Pérignon film (15 s cut): sf-m 9:16 720p, sf-d the middle band 16:9 1600x900, first-frame posters (../site-tools/make_marketing.py)
assets/stills/        one still per moment, shown first and used when motion is off (seo/ and analytics/ for those pages)
assets/clips/         the two bar concepts as short loops (opening animation, then the page scrolling), computer and phone (phone at crf 32); on /work/. tss-d/tss-s.mp4 + tss-poster.webp: The Scent Standard's hero film, on the Studio page's computer
assets/img/           screenshots of the work, clip posters, share image, icons; reports/ the sample reports (from ../site-tools/sample_reports.py); design/ the Marketing page's design pieces and emails (from ../site-tools/make_marketing.py)
assets/fonts/         Archivo and Space Mono, self-hosted (OFL)
```

**The film.** Three short MP4 chapters per format, encoded with a keyframe every 12 frames so seeking stays smooth. Phones get the 9:16 cut at 720p. Big screens get 1080p, unless the visitor has Save-Data on. The first chapter is under 1 MB.

**Still first.** Every moment has a still. The page shows it right away, and the film takes over once it's loaded. Anyone whose device asks for less motion, or who has JavaScript off, gets the stills as plain full-screen panels with the same words.

**Budgets.** The first screen of the home page stays under 200 KB before the film starts loading.

## Before launch

- **Contact form.** It opens the visitor's email app addressed to `hello@awesomefuckingwebsites.com` (in `contact/index.html`, `data-email`). To receive messages without an email app, put a form service URL that accepts a POST in `data-endpoint` on the same form.
- **The domain.** Canonical links, social tags, `sitemap.xml`, `robots.txt` and `llms.txt` point to `https://awesomefuckingwebsites.com/`. Change them if the site goes live somewhere else.
- **Host at the root of a domain.** Every page uses relative links, but `404.html` uses root paths.

## Licence

The code, design, 3D scenes, renders and copy are © 2026 awesomefuckingwebsites, all rights reserved. See [LICENSE](LICENSE). Archivo and Space Mono are under the SIL Open Font License 1.1 (`assets/fonts/OFL-*.txt`). The screenshots of client sites show work we did and belong to their owners. The SEO page's statues are renders of free scans from threedscans.com.
