import { Injectable } from '@nestjs/common'
import { BlobServiceClient } from '@azure/storage-blob'

/** Containers: receipts/, reports/, exports/, fraud-evidence/ */
export const CONTAINERS = ['receipts', 'reports', 'exports', 'fraud-evidence'] as const

@Injectable()
export class BlobService {
  private client = BlobServiceClient.fromConnectionString(process.env.AZURE_STORAGE_CONNECTION_STRING ?? 'UseDevelopmentStorage=true')
  async upload(container: (typeof CONTAINERS)[number], name: string, data: Buffer, contentType: string) {
    const c = this.client.getContainerClient(container)
    await c.createIfNotExists()
    await c.getBlockBlobClient(name).uploadData(data, { blobHTTPHeaders: { blobContentType: contentType } })
    return `${container}/${name}`
  }
}
