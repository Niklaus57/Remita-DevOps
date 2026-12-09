export interface RemitaStatusResponse {
  status: string
  message: string
  amount?: number
  RRR: string
  paymentDate?: string
  transactiontime?: string
  channel?: string
  payerName?: string
}
