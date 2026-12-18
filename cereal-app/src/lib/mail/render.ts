export type TemplateContext = Record<string, string | number | null | undefined>

// Replace every {{token}} occurrence with its value from the context.
// Unknown tokens (or null/undefined values) resolve to an empty string.
export function renderString(
  template: string,
  context: TemplateContext,
): string {
  return template.replace(/{{\s*([\w.]+)\s*}}/g, (_match, token: string) => {
    const value = context[token]
    return value === null || value === undefined ? "" : String(value)
  })
}
