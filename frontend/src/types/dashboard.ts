export type Role = 'admin' | 'teacher' | 'student'

export type DashboardUser = {
  id: number
  username: string
  role: Role
  fullName?: string
}
