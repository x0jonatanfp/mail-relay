import { MailRelayService } from './application/services/mail-relay.js'
import { SmtpSender } from './infrastructure/smtp/smtp-sender.js'
import { createServer, startServer } from './infrastructure/http/server.js'
import { TelegramSender } from './infrastructure/telegram/telegram-sender.js'
import { loadClients } from './config/clients.js'
import { env } from './config/env.js'
import { getServiceStatus } from './infrastructure/persistence/relay-store.js'
import { logger } from './infrastructure/logging/Logger.js'

const SERVICE_STATUS_INTERVAL_HOURS = 2

function main() {
  const { map: clients, count: clientCount } = loadClients()
  const smtpSender = new SmtpSender()
  const mailRelay = new MailRelayService(smtpSender)
  const telegram = new TelegramSender()
  const app = createServer(mailRelay, clients, clientCount, telegram)
  startServer(app)
  startServiceStatus(telegram, clientCount, mailRelay)

  logger.info(`[mail-relay] 🚀 Listo en ${env.BIND}:${env.PORT}`)
  logger.info(`[mail-relay] Clientes: ${[...clients.keys()].filter(k => !k.includes('.')).join(', ')}`)
  logger.info(`[mail-relay] Service status cada ${SERVICE_STATUS_INTERVAL_HOURS}h`)
}

function startServiceStatus(telegram: TelegramSender, clientCount: number, mailRelay: MailRelayService): void {
  const intervalMs = SERVICE_STATUS_INTERVAL_HOURS * 60 * 60 * 1000

  const sendStatus = async () => {
    try {
      const status = await getServiceStatus(clientCount)
      await telegram.sendServiceStatus(status)
    } catch (err) {
      logger.error('[status] Error al obtener estadísticas', {
        error: err instanceof Error ? err.message : String(err),
      })
    }
  }

  setTimeout(() => {
    sendStatus()
    setInterval(sendStatus, intervalMs)
  }, 10_000)
}

main()
