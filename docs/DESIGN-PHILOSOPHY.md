# Aroma Affaire: design philosophy

How the brand looks and why, written so anyone can extend it without drifting. The website (`src/app/globals.css`, `tailwind.config.ts`) and the logo files (`brand/logo/`) follow these rules.

## The idea: velvet and glass

A perfume is mostly invisible: a liquid in glass, then a feeling on the skin. The design borrows from those two things.

- **Velvet** is the warmth: a deep wine red used in large, soft panels, never as a thin trim. It stands for the dark, rich side of a scent (oud, amber, rose).
- **Glass** is the clarity: frosted panels laid over photographs, like looking through a bottle. Content floats on the image instead of being boxed off from it.

Everything else stays quiet so those two can carry the mood: a warm cream page, plenty of space, one accent typeface, rounded shapes. Luxury here means restraint, not decoration.

### What we avoid

- **Black and gold.** It is the default "luxury" palette and made the old site look like every other fragrance shop.
- **Hard boxes and thin borders everywhere.** Surfaces are separated by tone and roundness, not lines.
- **The generic AI-made look:** gradient blobs, sparkle icons, neon glows, emoji, a centred hero with three feature cards below it.
- **Invented credibility:** fake founding dates, awards, press quotes or reviews. If it can't be shown, it isn't written.

## Colour

| Name | Hex | Use |
|---|---|---|
| Cream | `#F7F4F1` | Page background. Never pure white for the page. |
| Sand | `#EDE8E3` | Quiet surfaces: skeletons, image wells, the quantity stepper. |
| White | `#FFFFFF` | Cards, inputs and chips that sit on cream. |
| Ink | `#1B1214` | Text and the main dark button. A warm near-black, never `#000`. |
| Ink soft | `#6C6365` | Secondary text. |
| Velvet | `#651A2B` | Brand colour: large panels, prices, links, the logo. |
| Velvet deep | `#33101A` | Bottom of velvet gradients, dark grounds. |
| Blush | `#F6E4E7` | Soft tint behind icons and notices on light pages. |
| Rose | `#D96E80` | Highlight text on velvet only (accent words, labels). |
| Blush foil | `#F3E4E2` | The logo on velvet: foil stamping on boxes, print on red glass. |

Rules:
- About 80% of any screen is cream, white and ink. Velvet is the moment, not the wallpaper.
- Velvet panels are gradients (`.velvet-bg`): lighter at the top left, deep at the bottom right, like fabric catching light.
- Rose only ever sits on velvet. On cream it looks like a warning.
- Status colours on order tracking (amber, sky, violet, green) are functional and stay soft. They never appear in marketing.

## Type

Two faces, each with one job.

- **Outfit** (300 to 700) carries everything: headings, body, buttons. Headings are tight (letter-spacing −0.03 to −0.04 em) and semibold. Small uppercase labels (`.t-label`) are spaced wide at 0.14 em.
- **Cormorant Garamond Medium Italic** (`.t-script`) is the accent. It is used for **one or two words per heading**, never for a whole line or for body text: "Wear the *memory* of a place", "Your *bag*". It is set about 10% larger than the words around it so the two faces look the same size.

Both are open-licence Google fonts, self-hosted through `next/font`.

| Style | Size |
|---|---|
| `.t-display` | clamp(2.6rem, 6vw, 5.25rem) |
| `.t-h1` | clamp(2rem, 4vw, 3.25rem) |
| `.t-h2` | clamp(1.5rem, 2.4vw, 2.1rem) |
| body | 1rem to 1.05rem, line-height 1.5 to 1.65 |

## Shape

- **Rounded, generous corners.** Page panels are 32 to 40 px. Cards are 26 to 28 px, with images inset 8 px at 20 px. Inputs are 16 px. Nested corners shrink by the inset, so curves stay parallel.
- **Pills for anything you press:** buttons, filter chips, size choices, the floating navigation. **Circles for icon-only buttons:** back, add to bag, quantity.
- **Glass for anything that floats over a photo or a velvet panel:** the hero text panel, the product details panel, chips on images, menus. Glass is a white tint (8 to 15%) plus a 20 to 24 px blur and a fine light edge. Where blur isn't supported it falls back to a solid surface.
- **No hard shadows.** Depth comes from tone and blur. Where a shadow is used it is large, soft and tinted velvet, never grey.

## Photography

- **Unbranded bottles only.** No other house's bottle, logo or packaging may appear, even blurred. (One photo was removed for showing a Byredo bottle.)
- **Warm, natural light:** stone, plaster, glass, dried botanicals, shadows on walls. No white studio cut-outs for mood images.
- **Photos run large,** inside rounded frames, with text on glass over them rather than beside them.
- House photos live in `public/house/` and are served locally. Product photos come from the admin.

## Motion

Slow and settling, like a scent opening up.

- Elements rise into place over 0.9 s with a soft ease-out (`cubic-bezier(0.22, 1, 0.36, 1)`), staggered by 0.1 s.
- Product images zoom very slightly (about 4%) over 1.2 s on hover.
- No bouncing, spinning or parallax. Everything turns off under `prefers-reduced-motion`.

## Voice

- Short, warm and plain. "Pay in cash when your order arrives," not "Seamless COD checkout experience."
- Talk about how a scent behaves over time (opening, heart, base) rather than piling up adjectives.
- Be honest about the service: a phone call confirms every order, and the tracking code is the only thing the customer needs.
- No claims that can't be backed: no years, awards, "world famous" or reviews we don't have.

---

## The logo

### The mark: the niche

An arched niche, the shape of a doorway or a shrine, and also the shoulders of a perfume bottle. Inside sits the italic *A* from the website's accent face. The arch is the vessel, the A is the person: the scent is held, then worn.

It is deliberately simple. It has to survive foil stamping, glass printing, screen printing on a cap and a 16 px browser tab.

### Lockups

All files are in `brand/logo/`. Every letter is converted to outlines, so no fonts are needed to open, print or cut them.

| Lockup | File | Use for |
|---|---|---|
| Mark | `mark` | Bottle glass, box lids, social avatars, anywhere 32 px / 10 mm tall or larger. |
| Solid mark | `mark-solid` | Small sizes, caps, embossing, the browser tab. The A is knocked out, so the material shows through. |
| Wordmark | `wordmark` | Box sides, labels, the website header, receipts. |
| Stacked | `stacked` | Box fronts, bottle labels, the gift card: the full signature with "Maison de parfum". |
| Seal | `seal` | Closing stickers, wax or foil seals, tissue paper, the bottom of the box. |

Each comes in **velvet**, **ink**, **white** and **blush** (for foil on velvet), as SVG in `svg/` and PNG with transparency at 512, 1024 and 2048 px in `png/`. `favicon/` holds 32, 180 and 512 px tab and app icons. Open `brand/logo/preview.html` to see them on bottles, boxes, a cap, a seal and tissue paper.

**Printers and packaging suppliers should get the SVGs.** They scale to any size and can be converted to the supplier's format (AI, PDF, EPS) without losing quality.

### Which colour on what

| Surface | Use |
|---|---|
| Cream, white or paper | Velvet (first choice) or ink |
| Velvet box or red glass | Blush foil |
| Clear or frosted glass | White (print or etch), or ink on a paper label |
| Black cap or dark ground | Blush or white |
| One-colour stamps, emboss, deboss | Solid mark in any single colour |

### Clear space

Keep empty space around the logo equal to **half the width of the arch** on all sides. For the wordmark, keep the height of the capital *A* of AROMA free on all sides.

### Minimum size

| Lockup | Screen | Print |
|---|---|---|
| Mark (line) | 32 px tall | 10 mm tall |
| Solid mark | 16 px tall | 6 mm tall |
| Wordmark | 110 px wide | 28 mm wide |
| Stacked | 140 px wide | 35 mm wide |
| Seal | 96 px | 25 mm across |

Below these sizes, switch to the solid mark.

### Do

- Use the files exactly as supplied.
- Use one colour per logo.
- Put the logo on calm areas of a photo, or on glass over it.
- On foil, use the blush files. The printer matches the foil to the swatch.

### Don't

- Stretch, squash, rotate (except running up a box side), outline or add shadows or glows.
- Retype the wordmark in a font: always use the outlined file.
- Change the colours, use gradients or use gold.
- Rearrange the parts or put the A without its arch.
- Put the line mark on busy patterns, or under 32 px.
