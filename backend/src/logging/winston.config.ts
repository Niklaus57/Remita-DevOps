import * as winston from 'winston'

const file = (filename: string, level = 'info') => new winston.transports.File({ filename: `logs/${filename}`, level })

export const winstonConfig: winston.LoggerOptions = {
  format: winston.format.combine(winston.format.timestamp(), winston.format.json()),
  transports: [new winston.transports.Console(), file('application.log')],
}
/** Dedicated channels: audit.log, fraud.log, webhook.log */
export const channel = (name: 'audit' | 'fraud' | 'webhook') =>
  winston.createLogger({ format: winston.format.combine(winston.format.timestamp(), winston.format.json()), transports: [file(`${name}.log`)] })
