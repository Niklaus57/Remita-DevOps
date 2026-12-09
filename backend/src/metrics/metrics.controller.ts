import { Controller, Get, Header } from '@nestjs/common'
import { collectDefaultMetrics, register } from 'prom-client'

collectDefaultMetrics()

/** Scraped by Prometheus: verification count, API latency, error rate, fraud events, webhook activity. */
@Controller('metrics')
export class MetricsController {
  @Get() @Header('Content-Type', register.contentType) metrics() { return register.metrics() }
}
