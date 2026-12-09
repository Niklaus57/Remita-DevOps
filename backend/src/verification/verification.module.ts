import { Module } from '@nestjs/common'
import { VerificationController } from './verification.controller'
import { VerificationService } from './verification.service'
import { VerificationProcessor } from './verification.processor'
import { RemitaClient } from './remita/remita.client'
import { RemitaService } from './remita/remita.service'
import { RemitaReceiptController } from './remita/remita-receipt.controller'
import { AuthModule } from '../auth/auth.module'

@Module({
  imports: [AuthModule],
  controllers: [VerificationController, RemitaReceiptController],
  providers: [VerificationService, VerificationProcessor, RemitaClient, RemitaService],
  exports: [RemitaService],
})
export class VerificationModule {}
