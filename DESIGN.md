---
name: onlyupi
theme: ToolChest Dark-First Utility (Obsidian & Amber)
stack: Static HTML + CSS + Vanilla JS
---

# DESIGN.md — OnlyUPI

## 1. Visual Theme & Atmosphere
Fast, minimal UPI QR and payment link generator built on the ToolChest dark-first palette (`#0b0d10`) with amber accents (`#f59e0b`) and a `[data-theme="light"]` mode.

## 2. Colours & Palette Roles

### Dark Default (`:root`)
- **Canvas (`--bg`):** `#0b0d10`
- **Surface (`--surface` / `--surface-2`):** `#13161b` / `#1b1f26`
- **Border (`--border` / `--border-hover`):** `#2a303b` / `#4b5563`
- **Text (`--text` / `--muted`):** `#eef1f6` / `#9aa3b2`
- **Accent (`--accent` / `--accent-hover` / `--accent-text`):** `#f59e0b` / `#fbbf24` / `#0b0d10`
- **Status:** `--danger`: `#ef4444`, `--ok`: `#22c55e`

### Light Theme (`[data-theme="light"]`)
- **Canvas (`--bg`):** `#f3f4f6`
- **Surface (`--surface` / `--surface-2`):** `#ffffff` / `#f8fafc`
- **Border (`--border` / `--border-hover`):** `#d1d5db` / `#9ca3af`
- **Text (`--text` / `--muted`):** `#111827` / `#4b5563`
- **Accent (`--accent` / `--accent-hover` / `--accent-text`):** `#d97706` / `#b45309` / `#ffffff`

## 3. Typography Rules
- **Font:** `Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`
- **Base Size:** `14px`, `line-height: 1.45`, `-webkit-font-smoothing: antialiased`

## 4. Layout & Standardised Spacing
- **App Shell (`.app-shell`):** Full-viewport flex column (`height: 100vh; overflow: hidden`).
- **Topbar (`.topbar`):** `padding: 10px 18px`, `1px solid var(--border)` bottom divider.
- **Radius (`--radius`):** `10px`.

## 5. Component Stylings & Elevation
- Thin `6px` theme-matched scrollbars (`scrollbar-color: var(--border) transparent`).
- Selectable text restricted to `input, textarea, select, code`.

## 6. Do's and Don'ts
- **Do** preserve high contrast on primary CTA buttons using `--accent` + `--accent-text`.
- **Don't** leave unstyled native tooltips or hardcoded non-variable colours.
