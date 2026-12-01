---
name: Arvin Profile
description: Monochrome editorial terminal portfolio
colors:
  base: "#171717"
  text: "#f5f5f0"
  secondary: "#c5c5c0"
  rule: "#555555"
  timeline-rule: "#767676"
  placeholder: "#292929"
typography:
  body:
    fontFamily: "JetBrainsMono, monospace"
    fontWeight: 400
  display:
    fontFamily: "Pixelta, monospace"
    fontSize: "clamp(64px, 10vw, 144px)"
    fontWeight: 700
    lineHeight: 1.1
spacing:
  project-gap: "32px"
---

# Design System: Arvin Profile

## Overview

**Creative North Star: "The Editorial Terminal"**

An intentionally restrained, text-led portfolio draws on computer interfaces without requiring a visitor to use one. Rules, monospace text and measured empty space support a career-first reading order. The title uses pixel type; the rest remains readable and native.

**Key Characteristics:**
- Monochrome palette and flat surfaces.
- Normal page navigation alongside an optional working terminal.
- Responsive editorial lists and explicit sample labels.

## Colors

The charcoal ground supports near-white primary text and softer secondary information. Rules define structure without introducing separate colored surfaces; image placeholders use a slightly lifted neutral.

## Typography

Pixelta is reserved for the ARVIN display and boot glyph. JetBrains Mono is the primary text face. On phones, ARVIN remains substantially larger than the role and body text, with room for its adjacent pause control. Section headings scale fluidly, while dates and labels are deliberately smaller; no canvas should contain essential text.

## Layout

The landing content is capped at 1312px with 64px desktop gutters; at widths up to 899px it uses 20px gutters. On compact screens, Achievements keeps its artwork above the heading and list. Writings uses the same arrangement from 601px through 899px, but omits the artwork and its space at 600px and below. Editorial sections begin with rules, except Writings omits both its top rule and any section separator immediately following it. Experience uses a connected chronological path, with date, role and organization in columns on wide screens and stacked on narrow screens; achievement row rules end at the list column, clear of the illustration. Project cards use a manually controlled horizontal slider with a 32px gap; descriptions are left aligned.

## Elevation & Depth

Surfaces are predominantly flat. Borders, hierarchy and spacing provide structure rather than decorative drop shadows.

## Shapes

Rectilinear lines and square-edged controls echo the terminal. Pixel forms belong to the established title identity, while controls remain legible and keyboard accessible.

## Components

- **Terminal:** optional command input with bounded output, alongside native links. Keep the command prompt and result readable and preserve keyboard interaction.
- **Editorial content:** the homepage shows at most three most recent writings; a native archive lists all source records. Undated drafts retain source order. On the first eligible desktop pass (≥900×700, motion allowed), Writings runs a GSAP ScrollTrigger reveal and then settles into normal layout on return without altering the handwriting video loop or static poster/fallback. Experience is a connected timeline; recognition uses list-column ruled rows.
- **Dither artwork & pointer field:** Above 600px, hero artwork renders the monochrome Three.js profile and tints glyphs blood red inside a compact cursor-radius hover mask. The portrait is omitted on phones; on wider screens its GPU work is bounded to the visible hero and pauses with global pause or reduced motion. Landing background pointer wake (fine pointers) and click/tap ripples render monochrome ASCII glyphs (`#f5f5f0`, ~90% peak glyph alpha) and clear/pause on global pause or reduced motion.
- **Tools:** three alternating monochrome logo marquees, with a static icon-and-label list when JavaScript or motion is unavailable.
- **Credentials:** a document folio after Achievements with links to recipient-specific badges. Source certificate images are still missing in the current review draft; placeholder panels must not be mistaken for certificates.
- **Contact:** the collaboration question is the section heading; one direct `mailto:` CTA (wiping to the dark page surface `#171717` on hover/focus with a visible `#f5f5f0` keyboard focus outline) leads horizontally padded secondary social links. The footer omits the former README block; the terminal can still display its README text.
- **Project slider:** native overflow with previous/next buttons; project descriptions remain visible, left aligned and full width.
- **Navigation:** labeled links, visible focus treatment and a skip link. At 600px and below, footer section links occupy two columns in reading order, with the wordmark and back-to-top link outside the grid.
- **Loader:** protected existing visual and behavior; do not change its styling or timing during visual refinements.

## Do's and Don'ts

### Do:
- **Do** maintain a readable, semantic HTML experience without JavaScript.
- **Do** keep the approved monochrome identity and the full-width terminal divider; achievement rules stop before the art gutter.
- **Do** provide reduced-motion and keyboard equivalents for meaningful interaction.

### Don't:
- **Don't** fabricate project evidence or remove sample labels.
- **Don't** make the terminal the only way to navigate.
- **Don't** modify the protected loader or ARVIN title font as a side effect of other work.
