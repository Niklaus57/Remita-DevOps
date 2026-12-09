import { Inject, Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common'
import { Worker } from 'bullmq'
import IORedis from 'ioredis'
import { REDIS } from '../queue/queue.module'
import { channel } from '../logging/winston.config'

const log = channel('fraud')

/** Background processing for verification-queue (analytics, notifications). */
@Injectable()
export class VerificationProcessor implements OnModuleInit, OnModuleDestroy {
  private worker?: Worker
  constructor(@Inject(REDIS) private redis: IORedis) {}
  onModuleInit() {
    this.worker = new Worker('verification-queue', async (job) => { log.info({ job: job.name, data: job.data }) }, { connection: this.redis })
  }
  onModuleDestroy() { return this.worker?.close() }
}
