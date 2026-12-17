import { type BOFileReadIssue } from "@/areas/deferred-exams/shared/types/bo-file"
import Callout from "@/components/ui/Callout"

// Beyond this, the list is cut: the admin fixes the file and uploads it again
const MAX_ISSUES_SHOWN = 10

const DATE_COLUMN = "date séance"

function describeBOFileIssue(issue: BOFileReadIssue): string {
  if (issue.kind === "missingColumn") {
    return issue.column === DATE_COLUMN
      ? `Column "${issue.column}" not found: no exam can be selected by the students.`
      : `Column "${issue.column}" not found: the exams will be saved without this time.`
  }
  return `Row ${issue.row}, "${issue.column}": "${issue.value}"`
}

/* Problems of the uploaded BO file, shown until a corrected file is uploaded.
The file is kept: one wrong row must not block every student. */
export default function BoFileIssues({
  issues,
}: {
  issues: BOFileReadIssue[]
}) {
  if (issues.length === 0) return null

  const shown = issues.slice(0, MAX_ISSUES_SHOWN)
  const hiddenCount = issues.length - shown.length

  return (
    <Callout
      type="warning"
      title={`${issues.length} problem${issues.length > 1 ? "s" : ""} in the BO file`}
    >
      <p className="mt-1">
        A row whose date cannot be read is not shown to the students. A time
        that cannot be read is saved empty. Dates are read day first (15/12/2026
        or 15.12.2026), times as 09:15 or 9h15.
      </p>
      <ul className="mt-2 list-disc pl-5">
        {shown.map((issue) => (
          <li
            key={
              issue.kind === "missingColumn"
                ? issue.column
                : `${issue.row}-${issue.column}`
            }
          >
            {describeBOFileIssue(issue)}
          </li>
        ))}
      </ul>
      {hiddenCount > 0 && (
        <p className="mt-1">
          And {hiddenCount} more problem{hiddenCount > 1 ? "s" : ""}.
        </p>
      )}
    </Callout>
  )
}
