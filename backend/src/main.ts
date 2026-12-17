import 'dotenv/config' // must load first so .env is read before the modules read process.env
import 'reflect-metadata'
import { NestFactory } from '@nestjs/core'
import { ValidationPipe } from '@nestjs/common'
import { WINSTON_MODULE_NEST_PROVIDER } from 'nest-winston'
import helmet from 'helmet'
import { AppModule } from './app.module'

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true })
  app.useLogger(app.get(WINSTON_MODULE_NEST_PROVIDER))
  app.use(helmet())
  const origins = process.env.WEB_ORIGIN?.split(',').map((o) => o.trim()).filter(Boolean)
  app.enableCors({ origin: origins?.length ? origins : true })
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }))
  await app.listen(process.env.PORT ?? 3001, '0.0.0.0')
}
bootstrap()
