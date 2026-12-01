import type { ServiceStatus } from '../persistence/relay-store.js'
import { logger } from '../logging/Logger.js'

const GATEWAY_URL = process.env.TG_GATEWAY_URL || 'http://localhost:4000'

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

export class TelegramSender {
  private chatId: string

  constructor() {
    this.chatId = process.env.TELEGRAM_CHAT_ID || ''
  }

  private get url() {
    return `${GATEWAY_URL}/api/send`
  }

  private async send(text: string): Promise<void> {
    if (!this.chatId) {
      logger.warn('[telegram] Chat ID no configurado')
      return
    }

    try {
      const res = await fetch(this.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: this.chatId,
          text,
          parse_mode: 'HTML',
        }),
      })

      if (!res.ok) {
        const body = await res.text()
        logger.warn('[telegram] Gateway error', { status: res.status, body })
      }
    } catch (err) {
      logger.warn('[telegram] Error de conexión con gateway', {
        error: err instanceof Error ? err.message : String(err),
      })
    }
  }

  async sendFormNotification(clientName: string, todayCount: number, errorsToday: number): Promise<void> {
    const errors = errorsToday > 0 ? ` · ${errorsToday} ${errorsToday === 1 ? 'error' : 'errores'} hoy` : ''
    const text = `📬 <b>${escapeHtml(clientName)}</b> · formulario recibido · ${todayCount} hoy${errors}`
    await this.send(text)
  }

  async sendErrorNotification(clientName: string, error: string, host: string, port: number): Promise<void> {
    const text = `❌ <b>${escapeHtml(clientName)}</b> · no se pudo enviar el correo · ${escapeHtml(host)}:${port}`
    await this.send(text)
  }

  async sendServiceStatus(status: ServiceStatus): Promise<void> {
    const text = `📊 <b>mail-relay</b> · ${status.clientCount} clientes · ${status.todayCount} hoy · ${status.totalSent} en total`
    await this.send(text)
  }

  async sendSelfTestResult(summary: SelfTestSummary): Promise<void> {
    const allOk = summary.dbOk && summary.clients.length > 0 && summary.clients.every((c) => c.ok)
    const parts: string[] = [`${allOk ? '🟢' : '🔴'} <b>Self-test mail-relay</b>`]

    if (summary.dbOk) {
      parts.push('BD OK')
    } else {
      parts.push(`BD KO${summary.dbError ? ` (${oneLine(summary.dbError)})` : ''}`)
    }

    if (summary.clients.length === 0) {
      parts.push('ningún cliente comprobado')
    } else {
      for (const c of summary.clients) {
        parts.push(c.ok
          ? `${escapeHtml(c.name)} OK`
          : `${escapeHtml(c.name)} KO · ${escapeHtml(c.smtp)}${c.error ? ` (${oneLine(c.error)})` : ''}`)
      }
    }

    await this.send(parts.join(' · '))
  }
}

function oneLine(str: string): string {
  return escapeHtml(str).replace(/\s+/g, ' ').trim().slice(0, 100)
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}
