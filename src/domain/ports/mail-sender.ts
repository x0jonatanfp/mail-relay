import type { FormData, FormResult } from '../entities/form-data.js'
import type { ClientConfig } from '../entities/client-config.js'

export interface SmtpVerifyResult {
  ok: boolean
  error?: string
}

export interface MailSender {
  send(data: FormData, client: ClientConfig): Promise<FormResult>
  verify(client: ClientConfig): Promise<SmtpVerifyResult>
}
