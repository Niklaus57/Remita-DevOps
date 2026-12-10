export const RRR_REGEX = /^\d{12}$/
/** Current Remita receipt link format; keep the previous print endpoint as a fallback. */
export const REMITA_RECEIPT_PDF_PATH = (rrr: string) => `/remita/rrr/${encodeURIComponent(rrr)}/1/viewFileDetails.pdf`
export const REMITA_LEGACY_RECEIPT_PDF_PATH = (rrr: string) => `/remita/exapp/api/v1/send/api/print/billsvc/biller/${encodeURIComponent(rrr)}/printrecieptRequest.pdf`
export const REMITA_STATUS_PATH = (merchantId: string, rrr: string, hash: string) => `/remita/exapp/api/v1/send/api/echannelsvc/${merchantId}/${rrr}/${hash}/status.reg`
