// Focuses the first invalid field of the page, in page order (react-hook-form's
// shouldFocusError goes by registration order and skips fields without a ref).
// Inputs built on FieldBase set aria-invalid, and their wrapper data-invalid
// (radio groups can only be found through the wrapper).
const INVALID_FIELD =
  '[aria-invalid="true"], [data-invalid] input:not([disabled])'

export function focusFirstError() {
  // Two frames: React has rendered the new errors by then
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      const field = document.querySelector<HTMLElement>(INVALID_FIELD)
      field?.scrollIntoView({ behavior: "smooth", block: "center" })
      field?.focus({ preventScroll: true })
    }),
  )
}
