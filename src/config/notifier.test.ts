import { describe, it, expect, vi, afterEach } from 'vitest'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

process.env.LOG_FILE = join(mkdtempSync(join(tmpdir(), 'mail-relay-notifier-')), 'mail-relay.log')

afterEach(() => vi.unstubAllEnvs())

describe('createNotifier', () => {
  it('usa Telegram por defecto', async () => {
    vi.resetModules()
    vi.stubEnv('NOTIFY_TRANSPORT', '')

    const { createNotifier } = await import('./notifier.js')
    const { TelegramSender } = await import('../infrastructure/telegram/telegram-sender.js')

    expect(createNotifier()).toBeInstanceOf(TelegramSender)
  })

  it('usa Discord con NOTIFY_TRANSPORT=discord', async () => {
    vi.resetModules()
    vi.stubEnv('NOTIFY_TRANSPORT', 'discord')

    const { createNotifier } = await import('./notifier.js')
    const { DiscordSender } = await import('../infrastructure/discord/discord-sender.js')

    expect(createNotifier()).toBeInstanceOf(DiscordSender)
  })

  it('cae a Telegram con un transporte desconocido', async () => {
    vi.resetModules()
    vi.stubEnv('NOTIFY_TRANSPORT', 'slack')

    const { createNotifier } = await import('./notifier.js')
    const { TelegramSender } = await import('../infrastructure/telegram/telegram-sender.js')

    expect(createNotifier()).toBeInstanceOf(TelegramSender)
  })
})
