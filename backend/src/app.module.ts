import { Module } from '@nestjs/common'
import { APP_GUARD } from '@nestjs/core'
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler'
import { WinstonModule } from 'nest-winston'
import { winstonConfig } from './logging/winston.config'
import { PrismaModule } from './prisma/prisma.module'
import { QueueModule } from './queue/queue.module'
import { AuthModule } from './auth/auth.module'
import { AuditModule } from './audit/audit.module'
import { VerificationModule } from './verification/verification.module'
import { ScansModule } from './scans/scans.module'
import { WebhooksModule } from './webhooks/webhooks.module'
import { StorageModule } from './storage/storage.module'
import { MetricsModule } from './metrics/metrics.module'
import { UsersModule } from './users/users.module'
import { ReceiptsModule } from './receipts/receipts.module'

@Module({
  imports: [
    WinstonModule.forRoot(winstonConfig),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]), // API gateway rate limiting
    PrismaModule, QueueModule, AuditModule, AuthModule, VerificationModule, ScansModule, WebhooksModule, StorageModule, MetricsModule, UsersModule, ReceiptsModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
