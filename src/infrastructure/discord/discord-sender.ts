import type { ServiceStatus } from '../../domain/entities/service-status.js'
import type { Notifier, SelfTestSummary } from '../../domain/ports/notifier.js'
import { logger } from '../logging/Logger.js'

const DEFAULT_GATEWAY_URL = 'http://127.0.0.1:4006'
const DEFAULT_CHANNEL = 'general'
const DEFAULT_ALERT_ROLE = 'alerts'
const RED = 15548997
const GREEN = 5763719
const BLUE = 5793266

type Message = {
  embeds: Array<{ title: string; description: string; color: number }>
  mentionRole?: string
}

export class DiscordSender implements Notifier {
  private gatewayUrl: string
  private channel: string
  private alertRole: string

  constructor() {
    this.gatewayUrl = process.env.DISCORD_GATEWAY_URL || DEFAULT_GATEWAY_URL
    this.channel = process.env.DISCORD_CHANNEL || DEFAULT_CHANNEL
    this.alertRole = process.env.DISCORD_ALERT_ROLE ?? DEFAULT_ALERT_ROLE
  }

  private async send(message: Message): Promise<void> {
    try {
      const res = await fetch(`${this.gatewayUrl}/api/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel: this.channel,
          ...message,
        }),
      })

      if (!res.ok) {
        const body = await res.text()
        logger.warn('[discord] Gateway error', { status: res.status, body })
      }
    } catch (err) {
      logger.warn('[discord] Error de conexión con gateway', {
        error: err instanceof Error ? err.message : String(err),
      })
    }
  }

  private alert(message: Message): Promise<void> {
    return this.send(this.alertRole ? { ...message, mentionRole: this.alertRole } : message)
  }

  async sendFormNotification(clientName: string, todayCount: number, errorsToday: number): Promise<void> {
    const errors = errorsToday > 0 ? `\n${errorsToday} ${errorsToday === 1 ? 'error' : 'errores'} hoy` : ''
    await this.alert(card(
      `📬 ${escapeMarkdown(clientName)} · formulario recibido`,
      `${todayCount} hoy${errors}`,
      BLUE,
    ))
  }

  async sendErrorNotification(clientName: string, error: string, host: string, port: number): Promise<void> {
    await this.alert(card(
      `❌ ${escapeMarkdown(clientName)} · no se pudo enviar el correo`,
      `${escapeMarkdown(host)}:${port}`,
      RED,
    ))
  }

  async sendServiceStatus(status: ServiceStatus): Promise<void> {
    await this.send(card(
      '📊 mail-relay',
      `${status.clientCount} clientes\n${status.todayCount} hoy\n${status.totalSent} en total`,
      BLUE,
    ))
  }

  async sendSelfTestResult(summary: SelfTestSummary): Promise<void> {
    const allOk = summary.dbOk && summary.clients.length > 0 && summary.clients.every((c) => c.ok)
    const parts: string[] = []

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
          ? `${escapeMarkdown(c.name)} OK`
          : `${escapeMarkdown(c.name)} KO · ${escapeMarkdown(c.smtp)}${c.error ? ` (${oneLine(c.error)})` : ''}`)
      }
    }

    const result = card(
      `${allOk ? '🟢' : '🔴'} Self-test mail-relay`,
      parts.join('\n'),
      allOk ? GREEN : RED,
    )
    await (allOk ? this.send(result) : this.alert(result))
  }
}

function card(title: string, description: string, color: number): Message {
  return { embeds: [{ title, description: description.slice(0, 4096), color }] }
}

function oneLine(str: string): string {
  return escapeMarkdown(str).replace(/\s+/g, ' ').trim().slice(0, 100)
}

function escapeMarkdown(str: string): string {
  return str
    .replace(/([\\*_~`|])/g, '\\$1')
    .replace(/^>/gm, '\\>')
}
