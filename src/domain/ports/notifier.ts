import type { ServiceStatus } from '../entities/service-status.js'

export interface SelfTestClientResult {
  client: string
  name: string
  smtp: string
  ok: boolean
  error?: string
}

export interface SelfTestSummary {
  dbOk: boolean
  dbError?: string
  clients: SelfTestClientResult[]
  durationMs: number
}

export interface Notifier {
  sendFormNotification(clientName: string, todayCount: number, errorsToday: number): Promise<void>
  sendErrorNotification(clientName: string, error: string, host: string, port: number): Promise<void>
  sendServiceStatus(status: ServiceStatus): Promise<void>
  sendSelfTestResult(summary: SelfTestSummary): Promise<void>
}
