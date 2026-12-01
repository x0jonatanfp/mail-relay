import type { MailSender, SmtpVerifyResult } from '../../domain/ports/mail-sender.js'
import type { FormData, FormResult } from '../../domain/entities/form-data.js'
import type { ClientConfig } from '../../domain/entities/client-config.js'
import { recordSent } from '../../infrastructure/persistence/relay-store.js'

export class MailRelayService {
  sentCount = 0

  constructor(
    private readonly smtpSender: MailSender,
  ) {}

  async send(data: FormData, client: ClientConfig): Promise<FormResult> {
    const result = await this.smtpSender.send(data, client)

    await recordSent({
      clientId: client.id,
      clientName: client.name,
      toEmail: client.to,
      subject: data.subject,
      status: result.success ? 'success' : 'error',
      errorMsg: result.error,
    })

    if (result.success) {
      this.sentCount++
    }

    return result
  }

  async selfTestClient(client: ClientConfig): Promise<SmtpVerifyResult> {
    return this.smtpSender.verify(client)
  }

  resetSentCount(): void {
    this.sentCount = 0
  }
}
