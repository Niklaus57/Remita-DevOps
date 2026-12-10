import { Global, Module } from '@nestjs/common'
import { Queue } from 'bullmq'
import IORedis from 'ioredis'

export const REDIS = 'REDIS'
export const queueToken = (n: 'webhook-queue') => `QUEUE:${n}`

export const redisFactory = () => new IORedis(process.env.REDIS_URL ?? 'redis://localhost:6379', { maxRetriesPerRequest: null })

@Global()
@Module({
  providers: [
    { provide: REDIS, useFactory: redisFactory },
    { provide: queueToken('webhook-queue'), useFactory: (c: IORedis) => new Queue('webhook-queue', { connection: c }), inject: [REDIS] },
  ],
  exports: [REDIS, queueToken('webhook-queue')],
})
export class QueueModule {}
