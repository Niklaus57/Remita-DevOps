import { Controller, Get, Header } from '@nestjs/common'
import { collectDefaultMetrics, register } from 'prom-client'

collectDefaultMetrics()

/** Exposes the default Node.js process metrics for Prometheus. */
@Controller('metrics')
export class MetricsController {
  @Get() @Header('Content-Type', register.contentType) metrics() { return register.metrics() }
}
