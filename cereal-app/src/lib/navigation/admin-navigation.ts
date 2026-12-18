import type { NavGroup } from "@/lib/navigation/navigation"

// One group per area, labels in sentence case
export const adminNavGroups: NavGroup[] = [
  {
    label: "CREP",
    links: [
      { label: "Calendar", url: "/crep", icon: "calendarDays" },
      {
        label: "New print request",
        url: "/crep/register",
        icon: "plusCircle",
      },
      { label: "My print requests", url: "/crep/exams", icon: "folderOpen" },
      { label: "Statistics", url: "/crep/stats", icon: "chartBar" },
    ],
  },
  {
    label: "Exams",
    links: [
      { label: "Exams", url: "/exams", icon: "clipboardList" },
      {
        label: "Exam registration",
        url: "/teachers-exam-subscribe",
        icon: "academicCap",
      },
      { label: "Statistics", url: "/exams/stats", icon: "chartBar" },
    ],
  },
  {
    label: "Deferred exams",
    links: [
      {
        label: "Session tracking",
        url: "/deferred-session",
        icon: "clipboardCheck",
      },
      {
        label: "Absences & accommodations",
        url: "/sac-absences",
        icon: "userMinus",
      },
      {
        label: "Student registration",
        url: "/diff-exam-subscribe",
        icon: "clock",
      },
    ],
  },
  {
    label: "Archiving",
    links: [
      {
        label: "Digital archiving",
        url: "/digital-archiving",
        icon: "archiveBox",
      },
    ],
  },
  {
    label: "Settings",
    links: [{ label: "Settings", url: "/admin", icon: "cog" }],
  },
]
