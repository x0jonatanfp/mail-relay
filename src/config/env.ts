import { config } from 'dotenv'
config()

function num(key: string, fallback: number): number {
  return Number(process.env[key]) || fallback
}

function notifyTransport(value: string | undefined): 'telegram' | 'discord' {
  return value === 'discord' ? 'discord' : 'telegram'
}

export const env = {
  PORT: num('PORT', 4001),
  BIND: process.env.BIND || '127.0.0.1',
  NOTIFY_TRANSPORT: notifyTransport(process.env.NOTIFY_TRANSPORT),
  TELEGRAM_CHAT_ID: process.env.TELEGRAM_CHAT_ID || '',
  DATABASE_URL: process.env.DATABASE_URL || '',
  SELF_TEST_SECRET: process.env.SELF_TEST_SECRET || '',
}
