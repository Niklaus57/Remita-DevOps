import { Global, Module } from '@nestjs/common'
import { Queue } from 'bullmq'
import IORedis from 'ioredis'

export const QUEUES = ['verification-queue', 'fraud-queue', 'notification-queue', 'webhook-queue'] as const
export const REDIS = 'REDIS'
export const queueToken = (n: (typeof QUEUES)[number]) => `QUEUE:${n}`

export const redisFactory = () => new IORedis(process.env.REDIS_URL ?? 'redis://localhost:6379', { maxRetriesPerRequest: null })

@Global()
@Module({
  providers: [
    { provide: REDIS, useFactory: redisFactory },
    ...QUEUES.map((n) => ({ provide: queueToken(n), useFactory: (c: IORedis) => new Queue(n, { connection: c }), inject: [REDIS] })),
  ],
  exports: [REDIS, ...QUEUES.map(queueToken)],
})
export class QueueModule {}
