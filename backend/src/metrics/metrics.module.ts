import { Module } from '@nestjs/common'
import { MetricsController } from './metrics.controller'
import { HealthController } from './health.controller'

@Module({ controllers: [MetricsController, HealthController] })
export class MetricsModule {}
