---
'@var-ui/core': minor
'@var-ui/react': minor
'@var-ui/astro': minor
---

Toasts: actions, tone-based announcements, and usable inside modals (#324)

- `action: { label, onAction }` on toasts (`toast.show()`, `useToast().add`, Astro `toast.show()`) renders an action button such as Undo; pressing it runs `onAction` and dismisses the toast. The standalone `Toast` takes `action` too. New `action` slot in the `toast` recipe.
- Toast content is now `role="status"` (polite) unless `urgent`, which defaults to `tone: 'danger'` and makes it `role="alert"`. Previously every `ToastRegion` toast was announced as an alert. The standalone `Toast` follows the same default.
- While a modal `<dialog>` is open, the toast region moves into the topmost one, so its toasts stay clickable instead of inert, and moves back when the dialog closes. Shared logic lives in `@var-ui/core/shared/toastHost`.
- Astro toast timers pause while the region is hovered or focused, matching React.
- `@var-ui/react` now depends on `react-aria` (the version `react-aria-components` already uses) for its portal provider.
