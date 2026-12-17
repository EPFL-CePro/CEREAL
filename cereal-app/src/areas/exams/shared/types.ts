export type Exam = {
  id: string
  code: string
  name: string
  service_level_id: number
  service_id: number
  exam_type_id: number
  exam_status_id: number
  exam_date?: string | Date | null
  academic_year_id: string
  exam_semester: number
  nb_students?: number | null
  nb_pages?: number | null
  total_pages?: number | null
  // deadline_prep: string | Date;
  // deadline_repro: string | Date;
  remark?: string | null
  responsible_id: number | null
  // Only given by getExamsByAcademicYear (exams table)
  comments_count?: number
  contact: {
    sciper: string
    email: string
    firstname: string
    lastname: string
  }
}

export type CommentAuthor = {
  sciper: string
  email: string
  name: string
}

export type Comment = {
  id: number
  exam_id: number
  content: string
  registered_by: CommentAuthor
  created_at: Date
}

export type ExamStatus = {
  id: number
  code: string
  name: string
  color: string
}

export type ExamType = {
  id: number
  name: string
  code: string
  checked: boolean
  date: string
  dontKnowYet: boolean
}

export type Service = {
  id: number
  code: string
  description: string
}

export type ServiceLevel = {
  id: number
  code: string
  name: string
}
