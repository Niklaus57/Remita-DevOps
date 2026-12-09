import { Module } from '@nestjs/common'
import { ReceiptsController } from './receipts.controller'
import { AuthModule } from '../auth/auth.module'

@Module({ imports: [AuthModule], controllers: [ReceiptsController] })
export class ReceiptsModule {}
