import { Body, Controller, Headers, HttpCode, Inject, Post, UnauthorizedException } from '@nestjs/common'
import { Queue } from 'bullmq'
import { queueToken } from '../queue/queue.module'
import { channel } from '../logging/winston.config'

const log = channel('webhook')

/** Receive -> validate -> queue. The webhook-queue worker updates `payments` and writes the audit log. */
@Controller('webhooks/remita')
export class WebhooksController {
  constructor(@Inject(queueToken('webhook-queue')) private queue: Queue) {}

  private async accept(kind: 'payment' | 'refund', secret: string | undefined, body: { rrr?: string; amount?: number }) {
    if (!process.env.REMITA_WEBHOOK_SECRET || secret !== process.env.REMITA_WEBHOOK_SECRET) throw new UnauthorizedException()
    if (!/^\d{12}$/.test(body.rrr ?? '') || !(Number(body.amount) > 0)) return { ok: false, message: 'RRR must be 12 digits and amount positive.' }
    log.info({ kind, ...body })
    await this.queue.add(kind, body)
    return { ok: true }
  }
  @Post('payment') @HttpCode(200) payment(@Headers('x-remita-secret') s: string, @Body() b: any) { return this.accept('payment', s, b) }
  @Post('refund') @HttpCode(200) refund(@Headers('x-remita-secret') s: string, @Body() b: any) { return this.accept('refund', s, b) }
}
