# UNMASK UI/UX Design Specification

**Status:** Project-wide baseline

**Applies to:** Consumer app, creator studio, admin, navigation, sheets, forms, cards, and future UI

**Primary usability reference:** Apple Human Interface Guidelines (HIG)

## Purpose and source synthesis

This spec translates principles from six established systems into one coherent UNMASK implementation. Apple HIG is the primary reference for understandable, predictable, accessible interaction: prioritize the user’s task, use familiar platform behavior, make controls perceivable and operable, support text enlargement/reflow, and avoid relying on color alone. The other systems inform layout mechanics, not competing token scales.

| System | Practices considered | Decision for UNMASK |
|---|---|---|
| Apple HIG (primary) | Human-centered hierarchy, legibility, accessibility, platform-appropriate touch targets, adaptable layouts | Governs usability and accessibility; target at least 44×44 CSS px for touch controls; preserve text resizing and reflow |
| Atlassian | 8px base, spacing tokens, proximity/grouping and visual rhythm | Adopt its proximity and grouping principles; do not adopt its separate 8px-only token vocabulary |
| Ant Design | 24-column grid, fluid content regions and adaptable margins | Use the 12-column web grid instead; 12 is divisible into halves, thirds, and quarters with less implementation overhead |
| IBM Carbon | Fixed outer margins, fluid columns, consistent alignment, breakpoint-aware grids | Adopt fixed gutters within each viewport band, fluid columns, clear keylines, and breakpoint review |
| Microsoft Fluent 2 | 4px spacing ramp, 12-column grid, responsive reflow/reposition/resize/progressive disclosure | Use as the spacing/grid implementation foundation; retain semantic exceptions when a control or optical alignment needs them |
| Material 3 | Adaptive layout changes based on available window space, semantic type roles | Use the principle of adapting navigation and pane structure to available width, not device labels alone |

Spacing scales conflict across these systems (4px, 8px, 2x mini-units, and product-specific ramps). **UNMASK standardizes on a single 4px-quantized scale** for all new work. This preserves compact 4px adjustments while retaining the commonly useful 8/16/24/32px rhythm. Do not introduce a second system, arbitrary one-off spacing, or imported framework token names. Existing intentional legacy values can remain until touched; migrate touched components to the scale.

## Design principles

1. **Task first:** put the primary task and next action in a predictable place; reduce competing emphasis.
2. **Clear hierarchy:** group related content by proximity; use spacing, alignment, and type scale before adding dividers or decoration.
3. **Accessible by default:** semantic controls, visible keyboard focus, meaningful accessible names, sufficient contrast, and no color-only meaning.
4. **Responsive by content:** reflow at the point the content becomes constrained; preserve actions and context rather than hiding essential information.
5. **Consistent, not rigid:** shared tokens make patterns recognizable; small optical corrections are allowed where a literal token creates visible misalignment.
6. **Respect user settings:** support browser zoom, increased text size, reduced motion, keyboard navigation, and light/dark theme.

## Spacing system (the only project scale)

All values are CSS pixels and multiples of 4. Use the corresponding `--space-*` CSS token in foundational CSS, or the equivalent existing Tailwind spacing utility when available.

| Token | Value | Typical use |
|---|---:|---|
| `--space-0` | 0px | Flush alignment |
| `--space-1` | 4px | Icon-to-label, compact internal rhythm |
| `--space-2` | 8px | Tight related controls, compact component padding |
| `--space-3` | 12px | Control groups and dense card content |
| `--space-4` | 16px | Default component padding and mobile page gutter |
| `--space-6` | 24px | Section grouping and roomy component spacing |
| `--space-8` | 32px | Section separation |
| `--space-10` | 40px | Large layout separation |
| `--space-12` | 48px | Major section rhythm |
| `--space-16` | 64px | Page-level breathing room |

Usage rules:
- Keep related label/value or icon/text pairs closest; separate groups more than their members.
- Prefer `gap` for sibling spacing; do not combine `gap` and child `space-*` margins for the same relationship.
- Use 16px card padding by default, 12px only for compact/dense patterns, and 24px for spacious feature surfaces.
- Use 16px page gutters on narrow screens; increase to 24px at 768px and 32px at 1280px.
- Avoid negative spacing except for deliberate, documented overlap/bleed. Never use it to repair a layout that should use grid or flex alignment.
- Legacy screens may still contain off-scale values. Normalize them when that component is next materially edited; do not make blanket replacements that alter tap areas or overlays.

## Grid and responsive layout

Use a **12-column fluid grid** with 16px gutters by default. Choose flexbox for one-dimensional arrangements and grid for genuine two-dimensional composition. Use content-driven max widths rather than stretching long-form content across wide displays.

| Viewport width | Layout behavior | Columns | Page gutter | Grid gap |
|---|---|---:|---:|---:|
| 320–479px | Compact: one primary column; stack actions; allow horizontal scrolling only for intentionally linear media | 4 | 16px | 16px |
| 480–767px | Compact/wide: preserve single-column reading; reflow small paired controls when room permits | 4 | 16px | 16px |
| 768–1023px | Medium: two-column content where useful; navigation may condense | 8 | 24px | 16px |
| 1024–1279px | Expanded: full navigation and multi-column work areas where they aid comparison | 12 | 24px | 24px |
| 1280px+ | Large: constrain primary content to 1200px; add outer whitespace rather than lengthening text lines | 12 | 32px | 24px |

These are starting bands, not device assumptions. Keep breakpoints tied to content/navigation fit. Test 320, 375, 768, 1024, and 1280px widths, plus at least one intermediate width. At narrow widths, reflow content before shrinking controls or text; use progressive disclosure for secondary metadata only when the information remains available. Use `min-width: 0` on flex/grid children that must shrink. Preserve safe-area insets for edge-to-edge mobile surfaces.

### Content measures and alignment

- General app content: max width 1200px, centered when there is available space.
- Long-form reading and settings copy: target 60–68 characters per line (`68ch` upper bound).
- Align headings, content, and actions to consistent keylines. Align text to text; center icons optically with their labels.
- Keep fixed navigation/panels separate from fluid content. Ensure overlays are dismissible, keyboard operable, and do not obscure their own close/action controls.

## Typography

Use the existing **GeneralSans** as the interface/body family and **Boska** only for intentional editorial/display moments. These are the only two type families. Retain current brand fonts rather than introducing a third system font; native system fonts remain the fallback.

| Role | Size | Line height | Use |
|---|---:|---:|---|
| Display | 32–40px, responsive | 1.1–1.2 | Rare, primary page/feature statement |
| Heading 1 | 28–32px | 1.2 | Page title |
| Heading 2 | 22–24px | 1.25 | Major section title |
| Heading 3 | 18–20px | 1.3 | Card or subsection title |
| Body | 16px minimum default | 1.5 | Main content and controls |
| Supporting | 14px | 1.45–1.5 | Secondary context, metadata where needed |
| Compact label | 14px minimum for essential information | 1.4 | Form labels, tabs, status, compact actions |

Use semantic heading order, readable weights (400–600 for most UI), and sentence case. Avoid text below 14px for meaningful information; enlarge or remove nonessential microcopy. Allow user/browser text scaling without clipping, fixed-height text boxes, or loss of function. Use tabular numerals for aligned measurements and counts. Boska is not for dense data, controls, or body copy.

## Accessibility and interaction (Apple HIG-led)

- Use native `button`, `a`, `input`, and form semantics; do not simulate controls with clickable `div`s. Every icon-only action needs an accessible name; every form field needs a visible or programmatic label.
- Aim for 44×44 CSS px minimum interactive targets on web/touch. If visual iconography is smaller, enlarge the interactive hit area without overlapping adjacent controls. Keep 8px or more between independent targets where feasible.
- Provide a clearly visible `:focus-visible` indicator with adequate contrast; never remove outlines without an equivalent replacement. Keyboard order follows visual/reading order; dialogs manage focus and return it to the opener.
- Meet WCAG 2.2 AA contrast: 4.5:1 for normal text, 3:1 for large text and essential UI boundaries/graphics. Verify actual foreground/background pairs in both themes. Do not use opacity alone to communicate disabled or selected state.
- Do not rely on color alone for errors, status, selection, or charts. Pair with labels, icons, patterns, or text.
- Ensure content remains usable at 200% zoom and reflows without two-dimensional page scrolling at 320 CSS px, except for content that inherently needs a two-dimensional presentation (e.g. data tables), which must have an accessible alternative/contained scroll region.
- Respect `prefers-reduced-motion` and the product reduced-motion preference. Avoid motion that blocks task completion; do not flash.
- Keep touch controls comfortably spaced, honor mobile safe areas, and ensure sticky/fixed UI does not cover focused elements or the on-screen keyboard.
- Images conveying meaning have useful alt text; decorative images use empty alt. Use live regions for asynchronous status and actionable validation messages associated with their fields.

## Color and surfaces

Preserve the existing UNMASK palette and light/dark themes; this spec does not add new brand colors. Use semantic roles (canvas, surface, text, muted text, divider, brand/action) rather than per-component hex values for new or touched UI. Keep contrast valid in both themes. Color is a role, not a decoration: brand color indicates action/identity, not every heading, icon, and border.

## Shared implementation baseline

`src/styles/index.css` is the project-wide source of truth. It defines the one spacing ramp, responsive grid primitives, global reading defaults, focus treatment, and touch target baseline. Components should consume these values and remain compatible with existing Tailwind v4 utilities. Do not add per-page scales or conflicting global overrides.

Recommended primitives:
- `.ui-container`: centered max-width content with responsive page gutters.
- `.ui-grid`: 12-column responsive grid (4/8/12 column counts by viewport band).
- `.ui-reading`: readable line-length constraint for prose.
- `--space-*`: only shared spacing tokens.
- `--layout-*` and `--type-*`: responsive page/typography values.

## Review checklist for every page/component change

### Usability
- Is the page purpose and primary action immediately clear?
- Are related controls grouped, and is the hierarchy visible without decoration?
- Does navigation, modal/sheet behavior, and back/close behavior match neighboring patterns?

### Spacing and layout
- Are all new dimensions on the single 4px-quantized scale?
- Are related items closer than unrelated groups? Are alignment/keylines consistent?
- Does content reflow at 320/375/768/1024/1280px without clipping or accidental horizontal overflow?
- Are long reading surfaces capped at a comfortable measure?

### Typography and accessibility
- Is body text at least 16px and essential supporting text at least 14px?
- Can browser zoom/text enlargement increase text without clipping or losing actions?
- Are controls named, keyboard reachable, visibly focused, and at least 44×44px hit targets?
- Are contrast and focus indicators valid in both themes? Are status/error meanings conveyed beyond color?
- Are reduced-motion settings and image alternatives respected?

### Validation
- Review the rendered page in desktop and narrow mobile widths, plus light and dark themes when the change touches surfaces/text.
- Check TypeScript, existing tests, and browser console for regressions.
- Recheck affected routes and overlays after responsive changes; do not treat a successful compile alone as a visual review.

## Source references

- Apple Human Interface Guidelines: https://developer.apple.com/design/human-interface-guidelines/
- Atlassian spacing: https://atlassian.design/foundations/spacing/
- Ant Design layout: https://ant.design/docs/spec/layout
- IBM Carbon 2x Grid: https://carbondesignsystem.com/elements/2x-grid/overview/
- Microsoft Fluent 2 layout: https://fluent2.microsoft.design/layout
- Material 3 layout: https://m3.material.io/foundations/layout/overview

This document is the project’s durable UI/UX baseline. Apply it to future work and progressively normalize legacy components as they are touched, rather than introducing a second design language or destabilizing established flows with indiscriminate bulk edits.
