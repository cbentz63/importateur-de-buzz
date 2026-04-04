```markdown
# Design System Philosophy: The Kinetic Curator

## 1. Overview & Creative North Star
This design system is built to transform the "Importateur de Buzz" experience from a standard SaaS utility into a high-octane, editorial-grade platform. Our Creative North Star is **"The Kinetic Curator."** 

In a world of static data, we embrace movement and energy. We move beyond the "boxed-in" look of traditional dashboards by utilizing intentional asymmetry, expansive whitespace, and high-contrast typography. The visual language balances the raw energy of viral content (the "Buzz") with the sophisticated precision of a professional importer. By layering surfaces rather than drawing lines, we create a fluid, premium environment that feels curated, not just generated.

---

## 2. Colors: Tonal Depth over Structural Lines
We treat color as a functional tool for hierarchy rather than mere decoration. The palette uses high-chroma oranges and reds to signal energy, grounded by a sophisticated suite of neutral surfaces.

### The "No-Line" Rule
**Explicit Instruction:** Designers are prohibited from using 1px solid borders for sectioning or containment. Boundaries must be defined solely through background color shifts or tonal transitions.
- Use `surface_container_low` for the main canvas.
- Use `surface_container_lowest` (pure white) for primary content cards to create a "lift" effect.
- A section transition should be a jump from `surface` to `surface_container`.

### Surface Hierarchy & Nesting
Treat the UI as a series of physical layers. Each inner container should use a slightly higher or lower tier to define its importance:
1.  **Level 0 (Base):** `surface` or `background`
2.  **Level 1 (Sections):** `surface_container_low`
3.  **Level 2 (Cards/Content):** `surface_container_lowest` (White)
4.  **Level 3 (Floating/Active):** `surface_bright`

### The "Glass & Gradient" Rule
To elevate the "Modern SaaS" aesthetic, floating elements (like dropdowns or modals) should utilize **Glassmorphism**. Use `surface` at 80% opacity with a `backdrop-blur` of 12px-20px. 
**Signature Textures:** For high-impact CTAs or Hero sections, apply a subtle linear gradient (135°) from `primary` (#a53700) to `primary_container` (#cc490b). This provides a "soulful" depth that flat hex codes cannot achieve.

---

## 3. Typography: Editorial Authority
The contrast between the aggressive, heavy-weight headings and the clinical precision of the body text creates an "Editorial" feel.

- **Display & Headlines (Montserrat Black 900):** These are your "shout" moments. Use `display-lg` and `headline-lg` with tight letter-spacing (-0.02em) to capture attention. This font represents the "Buzz."
- **Body & Labels (Inter):** This is the "Importer"—the logic. Use `body-md` for standard text and `label-sm` for metadata. Inter provides a neutral, high-legibility counterweight to the loud headings.
- **Hierarchy Tip:** Use `on_surface_variant` for secondary text to create a natural "gray-scale" hierarchy without changing font sizes.

---

## 4. Elevation & Depth: The Layering Principle
We avoid the "flat-web" look by using Tonal Layering. Depth is a result of light and material behavior, not CSS outlines.

### Ambient Shadows
Shadows must be "Ambient"—large, diffused, and almost imperceptible. 
- **Token:** `4px 12px 32px rgba(17, 28, 45, 0.06)` (using a tinted version of `on_surface`).
- Shadows are reserved for floating elements or "Active" states. Static cards rely on color shifts.

### The "Ghost Border" Fallback
If a border is required for accessibility (e.g., search inputs), use a **Ghost Border**.
- **Style:** 1px solid `outline_variant` at 15% opacity. Never use 100% opaque borders.

### Glassmorphism & Depth
Integrate the sidebar and navigation using semi-transparent `surface_container` tokens with a blur. This allows the primary brand colors to bleed through subtly, making the layout feel integrated rather than "pasted on."

---

## 5. Components

### Buttons: High-Velocity Actions
- **Primary:** `primary` background, `on_primary` text, 8px radius. On hover, transition to `primary_container`.
- **Secondary (The Buzz Accent):** `secondary` background. Use this for "Import" or "Go Viral" actions.
- **Tertiary:** No background, `primary` text. Used for low-priority navigation.

### The Signature Sidebar
The navigation is a "Clean Sidebar" anchored to the `surface` layer.
- **Active State:** A pill-shaped background using `primary_fixed` with `on_primary_fixed` text.
- **Iconography:** Lucide-style (20px, 1.5 stroke). Icons should use `on_surface_variant` unless active.

### Cards & Content Lists
- **Radius:** 12px (`lg` scale).
- **Separator Rule:** Forbid the use of divider lines. Separate list items using 16px (`4`) of vertical white space or a 2-step shift in surface color (e.g., alternating `surface_container_low` and `surface_container`).
- **Padding:** Always use at least `6` (1.5rem) or `8` (2rem) padding for cards to maintain an "Editorial" breathing room.

### Input Fields
- Use `surface_container_highest` for the field background to create an "inset" look.
- **Active State:** A 2px "Ghost Border" using the `primary` color at 40% opacity.

---

## 6. Do's and Don'ts

### Do:
- **Do** use intentional asymmetry. Align a large headline to the left and leave the right 30% of the header empty to create "High-End" tension.
- **Do** use `primary` and `secondary` gradients for data visualizations to make "Buzz" feel energetic.
- **Do** stack `surface_container_lowest` cards on a `surface_container_low` background for natural depth.

### Don't:
- **Don't** use 1px #E2E8F0 borders to separate content. It looks like a generic template.
- **Don't** use Montserrat for body text. It is too heavy and will fatigue the user.
- **Don't** use black shadows. Always tint your shadows with the `on_surface` color for a natural, ambient light effect.
- **Don't** cram content. If a screen feels full, increase the spacing scale from `6` to `10`. Space is a luxury brand attribute.