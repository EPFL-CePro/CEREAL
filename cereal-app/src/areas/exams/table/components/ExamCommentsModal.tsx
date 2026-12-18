import * as React from "react"

import { PencilIcon, TrashIcon } from "@heroicons/react/24/outline"
import { toast } from "sonner"

import { type Comment, type Exam } from "@/areas/exams/shared/types"
import {
  deleteComment,
  getAllCommentsForExam,
  insertComment,
  updateComment,
} from "@/areas/exams/table/actions"
import CommentModal from "@/areas/exams/table/components/CommentModal"
import { useConfirm } from "@/components/ui/ConfirmProvider"

const ICON_BUTTON_CLASS =
  "inline-flex size-7 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition"

const formatDate = (date: Date) =>
  new Date(date).toLocaleString("fr-CH", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Europe/Zurich",
  })

type ExamCommentsModalProps = {
  exam: Exam
  onClose: () => void
  // Keeps the badge of the comments icon up to date
  onCountChange: (count: number) => void
}

// Comments of an exam (newest first), with add / edit / delete, without leaving the table
export default function ExamCommentsModal({
  exam,
  onClose,
  onCountChange,
}: ExamCommentsModalProps) {
  // null while loading
  const [comments, setComments] = React.useState<Comment[] | null>(null)
  const [isAdding, setIsAdding] = React.useState(false)
  const [editingComment, setEditingComment] = React.useState<Comment | null>(
    null,
  )
  const confirm = useConfirm()

  React.useEffect(() => {
    getAllCommentsForExam(exam.id)
      .then(setComments)
      .catch(() => {
        toast.error("Could not load the comments")
        setComments([])
      })
  }, [exam.id])

  // After a change: reloads the list and the badge
  async function refresh() {
    const loaded = await getAllCommentsForExam(exam.id)
    setComments(loaded)
    onCountChange(loaded.length)
  }

  async function handleDelete(comment: Comment) {
    if (
      !(await confirm("Are you sure you want to delete this comment ?", {
        danger: true,
      }))
    ) {
      return
    }
    await deleteComment(comment)
    await refresh()
  }

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/25 backdrop-blur-sm"
        onClick={onClose}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="exam-comments-title"
          onClick={(e) => e.stopPropagation()}
          className="flex max-h-[80vh] w-[min(42rem,92vw)] flex-col rounded-2xl bg-white text-slate-900 shadow-2xl"
        >
          <div className="flex items-start justify-between gap-4 border-b border-slate-100 p-6">
            <div className="min-w-0">
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-400">
                Comments
              </p>
              <h2
                id="exam-comments-title"
                className="mt-2 truncate text-xl font-semibold"
                title={exam.name}
              >
                {exam.name}
              </h2>
              <p className="mt-1 font-mono text-sm text-slate-500">
                {exam.code}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="shrink-0 rounded-full border border-primary-400 px-3 py-1 text-sm text-gray-600 transition ease-in-out hover:cursor-pointer hover:bg-primary-600 hover:text-white"
            >
              Close
            </button>
          </div>

          <div className="min-h-32 overflow-y-auto p-6">
            {comments === null ? (
              <p className="text-sm text-slate-400">Loading comments...</p>
            ) : comments.length === 0 ? (
              <p className="text-sm text-slate-400">No comments yet.</p>
            ) : (
              <ul className="space-y-3">
                {comments.map((comment) => (
                  <li key={comment.id} className="rounded-xl bg-slate-50 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">
                          {comment.registered_by.name}
                        </p>
                        <p className="text-xs text-slate-400">
                          {formatDate(comment.created_at)}
                        </p>
                      </div>
                      <div className="flex shrink-0 gap-1">
                        <button
                          type="button"
                          title="Edit comment"
                          aria-label="Edit comment"
                          onClick={() => setEditingComment(comment)}
                          className={`${ICON_BUTTON_CLASS} hover:bg-blue-50 hover:text-blue-700`}
                        >
                          <PencilIcon className="size-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          title="Delete comment"
                          aria-label="Delete comment"
                          onClick={() => handleDelete(comment)}
                          className={`${ICON_BUTTON_CLASS} hover:bg-danger-50 hover:text-danger-700`}
                        >
                          <TrashIcon className="size-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">
                      {comment.content}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex justify-end border-t border-slate-100 p-4">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setIsAdding(true)}
            >
              Add a comment
            </button>
          </div>
        </div>
      </div>

      {/* After the list in the DOM, so they open above it */}
      {isAdding && (
        <CommentModal
          onClose={() => setIsAdding(false)}
          onSubmit={async (content) => {
            await insertComment(Number(exam.id), content)
            await refresh()
          }}
        />
      )}
      {editingComment && (
        <CommentModal
          initialContent={editingComment.content}
          onClose={() => setEditingComment(null)}
          onSubmit={async (content) => {
            await updateComment({ id: editingComment.id, content })
            await refresh()
          }}
        />
      )}
    </>
  )
}
