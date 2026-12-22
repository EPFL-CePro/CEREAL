import {
  type MailingColumn,
  type MailingField,
  type MailingMapping,
} from "@/areas/deferred-exams/mailing/types"
import {
  MAILING_FIELD_NAMES,
  MAILING_FIELDS,
} from "@/areas/deferred-exams/mailing/utils/mailing-file"

// One dropdown per data, listing the columns of the uploaded file
export function ColumnMappingFields({
  columns,
  mapping,
  onChange,
}: {
  columns: MailingColumn[]
  mapping: MailingMapping
  onChange: (field: MailingField, column: number | null) => void
}) {
  return (
    <table className="w-full text-left text-sm">
      <thead className="text-xs uppercase text-slate-500">
        <tr>
          <th className="py-2 pr-3">Data</th>
          <th className="py-2 pr-3">Column of the file</th>
          <th className="py-2">First value</th>
        </tr>
      </thead>
      <tbody>
        {MAILING_FIELD_NAMES.map((field) => {
          const { label } = MAILING_FIELDS[field]
          const column = columns.find(({ index }) => index === mapping[field])
          return (
            <tr className="border-t border-slate-100" key={field}>
              <td className="py-2 pr-3 font-medium">{label}</td>
              <td className="py-2 pr-3">
                <select
                  aria-label={label}
                  className={`w-full rounded-md border bg-white px-2 py-1 ${column ? "border-slate-300" : "border-orange-500"}`}
                  onChange={({ target }) =>
                    onChange(
                      field,
                      target.value === "" ? null : Number(target.value),
                    )
                  }
                  value={mapping[field] ?? ""}
                >
                  <option value="">Select a column…</option>
                  {columns.map(({ index, label: columnLabel }) => (
                    <option key={index} value={index}>
                      {columnLabel}
                    </option>
                  ))}
                </select>
              </td>
              <td className="max-w-60 truncate py-2 text-slate-500">
                {column && (column.sample || "Empty column")}
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
