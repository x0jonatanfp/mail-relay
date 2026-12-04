export interface ServiceStatus {
  clientCount: number
  todayCount: number
  totalSent: number
  lastSentDate: string | null
  lastSentAgo: string
  errorsToday: number
}
