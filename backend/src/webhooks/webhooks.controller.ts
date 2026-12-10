import { Body, Controller, Headers, HttpCode, Inject, Post, UnauthorizedException } from '@nestjs/common'
import { Type } from 'class-transformer'
import { IsNumber, IsOptional, IsString, Matches, Min } from 'class-validator'
import { Queue } from 'bullmq'
import { queueToken } from '../queue/queue.module'
import { channel } from '../logging/winston.config'

const log = channel('webhook')

class RemitaWebhookDto {
  @Matches(/^\d{12}$/) rrr: string
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0.01) amount: number
  @IsOptional() @IsString() payerName?: string
}

/** Receive -> validate -> queue. The webhook-queue worker updates `payments` and writes the audit log. */
@Controller('webhooks/remita')
export class WebhooksController {
  constructor(@Inject(queueToken('webhook-queue')) private queue: Queue) {}

  private async accept(kind: 'payment' | 'refund', secret: string | undefined, body: RemitaWebhookDto) {
    if (!process.env.REMITA_WEBHOOK_SECRET || secret !== process.env.REMITA_WEBHOOK_SECRET) throw new UnauthorizedException()
    log.info({ kind, rrr: body.rrr, amount: body.amount })
    await this.queue.add(kind, body)
    return { ok: true }
  }
  @Post('payment') @HttpCode(200) payment(@Headers('x-remita-secret') s: string, @Body() b: RemitaWebhookDto) { return this.accept('payment', s, b) }
  @Post('refund') @HttpCode(200) refund(@Headers('x-remita-secret') s: string, @Body() b: RemitaWebhookDto) { return this.accept('refund', s, b) }
}
