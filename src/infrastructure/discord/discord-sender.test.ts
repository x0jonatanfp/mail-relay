import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

process.env.LOG_FILE = join(mkdtempSync(join(tmpdir(), 'mail-relay-discord-')), 'mail-relay.log')

const { DiscordSender } = await import('./discord-sender.js')
const { logger } = await import('../logging/Logger.js')

const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify({ ok: true }), { status: 200 }))

const status = {
  clientCount: 3,
  todayCount: 8,
  totalSent: 340,
  lastSentDate: '2026-12-04 12:28:00',
  lastSentAgo: 'hace 2 min',
  errorsToday: 0,
}

beforeEach(() => {
  fetchMock.mockClear()
  vi.stubGlobal('fetch', fetchMock)
  vi.stubEnv('DISCORD_GATEWAY_URL', '')
  vi.stubEnv('DISCORD_CHANNEL', '')
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

function sentCard() {
  return sentBodies()[0].embeds?.[0]
}

function sentBodies(): Array<{ channel: string; embeds?: Array<{ title: string; description: string; color: number }> }> {
  return fetchMock.mock.calls.map(([, init]) => JSON.parse(String(init?.body)))
}

describe('DiscordSender', () => {
  it('manda el aviso de formulario al canal general de discord-gateway', async () => {
    await new DiscordSender().sendFormNotification('Acme', 8, 0)

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('http://127.0.0.1:4006/api/send')
    expect(init?.method).toBe('POST')
    expect(init?.headers).toEqual({ 'Content-Type': 'application/json' })
    expect(sentBodies()).toEqual([{
      channel: 'general',
      embeds: [{ title: '📬 Acme · formulario recibido', description: '8 hoy', color: 5793266 }],
      mentionRole: 'alerts',
    }])
  })

  it('menciona el rol en formulario, error y self-test fallido, no en estado ni self-test correcto', async () => {
    const sender = new DiscordSender()
    await sender.sendFormNotification('Acme', 1, 0)
    await sender.sendErrorNotification('Acme', 'x', 'smtp.acme.test', 587)
    await sender.sendSelfTestResult({ dbOk: false, clients: [], durationMs: 1 })
    await sender.sendServiceStatus({ clientCount: 1, todayCount: 1, totalSent: 1 } as never)
    await sender.sendSelfTestResult({ dbOk: true, clients: [{ client: 'acme', name: 'Acme', ok: true, smtp: 'x:1' }], durationMs: 1 })
    expect(sentBodies().map((b) => (b as { mentionRole?: string }).mentionRole)).toEqual(['alerts', 'alerts', 'alerts', undefined, undefined])
  })

  it('no menciona si DISCORD_ALERT_ROLE está vacía', async () => {
    process.env.DISCORD_ALERT_ROLE = ''
    await new DiscordSender().sendErrorNotification('Acme', 'x', 'smtp.acme.test', 587)
    delete process.env.DISCORD_ALERT_ROLE
    expect(sentBodies()[0]).not.toHaveProperty('mentionRole')
  })

  it('incluye los errores del día en singular y plural', async () => {
    await new DiscordSender().sendFormNotification('Acme', 8, 1)
    await new DiscordSender().sendFormNotification('Acme', 8, 2)

    expect(sentBodies().map((b) => b.embeds?.[0].description)).toEqual([
      '8 hoy\n1 error hoy',
      '8 hoy\n2 errores hoy',
    ])
  })

  it('escapa los caracteres de Markdown del nombre del cliente', async () => {
    await new DiscordSender().sendFormNotification('Pepe_*Star~`|', 1, 0)

    expect(sentCard()?.title).toBe('📬 Pepe\\_\\*Star\\~\\`\\| · formulario recibido')
  })

  it('escapa la cita al inicio de línea en un error de varias líneas', async () => {
    await new DiscordSender().sendSelfTestResult({
      dbOk: true,
      clients: [{ client: 'acme', name: 'Acme', smtp: 'smtp.acme.test:465', ok: false, error: '> denied\nrefused' }],
      durationMs: 3,
    })

    expect(sentCard()).toEqual({ title: '🔴 Self-test mail-relay', description: 'BD OK\nAcme KO · smtp.acme.test:465 (\\> denied refused)', color: 15548997 })
  })

  it('manda el aviso de error con host y puerto', async () => {
    await new DiscordSender().sendErrorNotification('Acme', 'Connection refused', 'smtp.acme.test', 587)

    expect(sentCard()).toEqual({ title: '❌ Acme · no se pudo enviar el correo', description: 'smtp.acme.test:587', color: 15548997 })
  })

  it('manda el estado del servicio', async () => {
    await new DiscordSender().sendServiceStatus(status)

    expect(sentCard()).toEqual({ title: '📊 mail-relay', description: '3 clientes\n8 hoy\n340 en total', color: 5793266 })
  })

  it('resume el self-test correcto', async () => {
    await new DiscordSender().sendSelfTestResult({
      dbOk: true,
      clients: [{ client: 'acme', name: 'Acme', smtp: 'smtp.acme.test:465', ok: true }],
      durationMs: 12,
    })

    expect(sentCard()).toEqual({ title: '🟢 Self-test mail-relay', description: 'BD OK\nAcme OK', color: 5763719 })
  })

  it('resume el self-test con fallos una línea por cliente', async () => {
    await new DiscordSender().sendSelfTestResult({
      dbOk: false,
      dbError: 'timeout\n  de conexión',
      clients: [{ client: 'acme', name: 'Acme', smtp: 'smtp.acme.test:465', ok: false, error: 'getaddrinfo\nENOTFOUND' }],
      durationMs: 12,
    })

    expect(sentCard()).toEqual({ title: '🔴 Self-test mail-relay', description: 'BD KO (timeout de conexión)\nAcme KO · smtp.acme.test:465 (getaddrinfo ENOTFOUND)', color: 15548997 })
  })

  it('avisa cuando no hay clientes comprobados', async () => {
    await new DiscordSender().sendSelfTestResult({ dbOk: true, clients: [], durationMs: 1 })

    expect(sentCard()).toEqual({ title: '🔴 Self-test mail-relay', description: 'BD OK\nningún cliente comprobado', color: 15548997 })
  })

  it('usa DISCORD_CHANNEL y DISCORD_GATEWAY_URL cuando están definidas', async () => {
    vi.stubEnv('DISCORD_CHANNEL', 'avisos')
    vi.stubEnv('DISCORD_GATEWAY_URL', 'http://127.0.0.1:4999')

    await new DiscordSender().sendServiceStatus(status)

    const [url] = fetchMock.mock.calls[0]
    expect(url).toBe('http://127.0.0.1:4999/api/send')
    expect(sentBodies()[0].channel).toBe('avisos')
  })

  it('loguea un 502 del gateway sin lanzar', async () => {
    const warn = vi.spyOn(logger, 'warn').mockImplementation(() => logger)
    fetchMock.mockImplementationOnce(async () => new Response('rechazado', { status: 502 }))

    await expect(new DiscordSender().sendFormNotification('Acme', 1, 0)).resolves.toBeUndefined()
    expect(warn).toHaveBeenCalledWith('[discord] Gateway error', { status: 502, body: 'rechazado' })
  })

  it('loguea un gateway caído sin lanzar', async () => {
    const warn = vi.spyOn(logger, 'warn').mockImplementation(() => logger)
    fetchMock.mockImplementationOnce(async () => {
      throw new TypeError('fetch failed')
    })

    await expect(new DiscordSender().sendServiceStatus(status)).resolves.toBeUndefined()
    expect(warn).toHaveBeenCalledWith('[discord] Error de conexión con gateway', { error: 'fetch failed' })
  })
})
