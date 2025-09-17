export interface TeamMember {
  user: string
  full_name?: string
  email?: string
  image?: string
  project_status?: string
  view_attachments?: boolean
}

export interface MemberProject {
  name: string
  title: string
  status?: string
  priority?: string
  percent_complete?: number
  expected_start_date?: string
  expected_end_date?: string
  department?: string
}

export interface MemberTask {
  name: string
  subject: string
  status?: string
  priority?: string
  project?: string
  progress?: number
  exp_start_date?: string
  exp_end_date?: string
  description?: string
}

export interface MemberDetailData {
  member: TeamMember
  projects: MemberProject[]
  tasks: MemberTask[]
  activeProjectsCount: number
  completedTasksCount: number
  totalTasksCount: number
}

export interface MemberDetailModalProps {
  isOpen: boolean
  onClose: () => void
  memberUser: string
  memberName?: string
}