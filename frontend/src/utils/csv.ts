// Cells starting like a formula are prefixed so spreadsheets treat them as text.
const cell = (value: unknown) => {
  let text =
    value == null ? '' : Array.isArray(value) ? value.join('; ') : String(value)
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`
  return `"${text.replace(/"/g, '""')}"`
}

export function toCsv(rows: object[]) {
  const columns = [...new Set(rows.flatMap((r) => Object.keys(r)))]
  const line = (values: unknown[]) => values.map(cell).join(',')
  return [
    line(columns),
    ...rows.map((r) =>
      line(columns.map((c) => (r as Record<string, unknown>)[c])),
    ),
  ].join('\r\n')
}
