export const RRR_REGEX = /^\d{12}$/
/** The PDF behind "Print receipt" on the Remita portal. */
export const REMITA_RECEIPT_PDF_PATH = (rrr: string) => `/remita/exapp/api/v1/send/api/print/billsvc/biller/${rrr}/printrecieptRequest.pdf`
export const REMITA_STATUS_PATH = (merchantId: string, rrr: string, hash: string) => `/remita/exapp/api/v1/send/api/echannelsvc/${merchantId}/${rrr}/${hash}/status.reg`
