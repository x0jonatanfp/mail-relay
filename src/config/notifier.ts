import type { Notifier } from '../domain/ports/notifier.js'
import { TelegramSender } from '../infrastructure/telegram/telegram-sender.js'
import { DiscordSender } from '../infrastructure/discord/discord-sender.js'
import { env } from './env.js'

export function createNotifier(): Notifier {
  return env.NOTIFY_TRANSPORT === 'discord' ? new DiscordSender() : new TelegramSender()
}
