import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3"
import { getSignedUrl } from "@aws-sdk/s3-request-presigner"

const s3Client = new S3Client({
  region: process.env.AWS_REGION!,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
  },
})

export async function generatePresignedUploadUrl(
  key: string,
  contentType: string,
  maxSize: number = 10 * 1024 * 1024, // 10MB default
) {
  const command = new PutObjectCommand({
    Bucket: process.env.S3_BUCKET!,
    Key: key,
    ContentType: contentType,
    ServerSideEncryption: "aws:kms",
    SSEKMSKeyId: process.env.S3_KMS_KEY_ID!,
  })

  const url = await getSignedUrl(s3Client, command, { expiresIn: 3600 }) // 1 hour

  return {
    url,
    key,
    fields: {
      "Content-Type": contentType,
    },
  }
}

export async function generatePresignedDownloadUrl(key: string, expiresIn = 300) {
  const command = new GetObjectCommand({
    Bucket: process.env.S3_BUCKET!,
    Key: key,
  })

  return await getSignedUrl(s3Client, command, { expiresIn })
}

export function validateFileType(contentType: string, allowedTypes: string[]): boolean {
  return allowedTypes.some((type) => {
    if (type.endsWith("/*")) {
      return contentType.startsWith(type.slice(0, -1))
    }
    return contentType === type
  })
}

export const FILE_CONSTRAINTS = {
  photo: {
    types: ["image/jpeg", "image/png", "image/webp"],
    maxSize: 5 * 1024 * 1024, // 5MB
  },
  introVideo: {
    types: ["video/mp4", "video/quicktime"],
    maxSize: 50 * 1024 * 1024, // 50MB
  },
  resume: {
    types: ["application/pdf"],
    maxSize: 10 * 1024 * 1024, // 10MB
  },
}
