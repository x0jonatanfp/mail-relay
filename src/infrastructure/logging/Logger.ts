import 'dotenv/config'
import winston from 'winston'

const logFile = process.env.LOG_FILE ?? '/var/log/mail-relay.log'

const format = winston.format.combine(
  winston.format.timestamp(),
  winston.format.errors({ stack: true }),
  winston.format.json(),
)

export const logger = winston.createLogger({
  level: (process.env.LOG_LEVEL ?? 'info').toLowerCase(),
  format,
  transports: [
    new winston.transports.Console(),
    new winston.transports.File({ filename: logFile }),
  ],
})

export default logger
