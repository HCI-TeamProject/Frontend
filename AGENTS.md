# AGENTS.md

Guidance for AI coding agents working on the Moa frontend.

UI is built with shadcn/ui (new-york style, JSX) on Tailwind CSS v4.
- Components live in `src/components/ui/` and are owned code: edit them freely.
- Add a component with `npx shadcn@4.23.0 add <name>`. Afterwards check that
  imports read `@/lib/utils`. The CLI has rewritten them to a package named
  `cn` and added `cn` to package.json; undo both if it happens again.
- Colors, radius and fonts are CSS variables in `src/index.css` (`:root` and
  `@theme inline`). The primary color is Konkuk University green (#00703C);
  the font is Pretendard. Change tokens there, not with hex values in components.
- Style with Tailwind classes and the `cn()` helper from `@/lib/utils`.
- Green is the only accent and it carries meaning (see the comment at the top
  of `src/index.css`): `bg-primary` for the one main action on a screen and for
  data that is mine; `bg-primary-soft text-primary` for the current menu, an
  applied filter or a selected row. People, record types and other data stay
  neutral. Exception: contribution and share bars (dashboard, activity
  flow, record page) are green for everyone, since grey bars read poorly; a
  green "나" label marks my row instead. Anything waiting for someone uses `text-attention` /
  `bg-attention-soft` (amber), and destructive confirms use `destructive`.
- The login screen is the one place green covers a large area: `AuthPanel`
  (`src/components/AuthPanel.jsx`) is a decorative green panel beside the form
  with flowing outlined type and abstract lines and columns. It shows no real
  data and is hidden from assistive tech. Below 768px the panel is replaced by
  a full-screen green `TypeBackdrop` with the form floating on it as a card.
- All screens are on shadcn; the old hand-written `style.css` is gone.
- `Modal` in `src/components/common.jsx` is a Radix Dialog on wide screens and
  a Drawer (vaul bottom sheet: handle, drag to close) on phones. It opens when
  mounted and calls `onClose` after its exit motion; inside it, close with
  `useModalClose()`. `ConfirmDialog` is a Radix AlertDialog, opened through
  `confirmAction(message, { label, danger })`.
- Toasts are Sonner: `toast.success()` / `toast.error()`, one `<Toaster>` in App.
- Charts are plain Tailwind bars and grids (Dashboard, Timeline); there is no
  chart library.

Tests: `npx vitest run` (Testing Library, `src/test`). Query by role and
accessible name, so keep real headings, labels and button names.

This folder sits on an iCloud-synced Desktop. iCloud used to empty files inside
`node_modules`, which made vitest, `vite build` and some imports hang. The
`node_modules` folder now carries the `com.apple.fileprovider.ignore#P`
attribute so iCloud leaves it alone. If it is ever deleted and recreated
(`npm ci` does this), set it again:
`xattr -w 'com.apple.fileprovider.ignore#P' 1 node_modules`.
