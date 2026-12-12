import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { ENV } from "./_core/env";
function client() { if (!ENV.s3Endpoint || !ENV.s3Bucket || !ENV.s3AccessKeyId || !ENV.s3SecretAccessKey) throw new Error("S3 storage is not configured"); return new S3Client({ endpoint: ENV.s3Endpoint, region: ENV.s3Region, forcePathStyle: true, credentials: { accessKeyId: ENV.s3AccessKeyId, secretAccessKey: ENV.s3SecretAccessKey } }); }
function uniqueKey(key: string) { const clean = key.replace(/^\/+/, ""); const dot = clean.lastIndexOf("."); const suffix = crypto.randomUUID().replaceAll("-", "").slice(0, 10); return dot < 0 ? `${clean}-${suffix}` : `${clean.slice(0, dot)}-${suffix}${clean.slice(dot)}`; }
export async function storagePut(relKey: string, data: Buffer | Uint8Array | string, contentType = "application/octet-stream") { const key = uniqueKey(relKey); await client().send(new PutObjectCommand({ Bucket: ENV.s3Bucket, Key: key, Body: data, ContentType: contentType })); return { key, url: ENV.s3PublicBaseUrl ? `${ENV.s3PublicBaseUrl}/${key}` : `/api/media/${encodeURIComponent(key)}` }; }
export async function storageGetSignedUrl(key: string) { return getSignedUrl(client(), new GetObjectCommand({ Bucket: ENV.s3Bucket, Key: key.replace(/^\/+/, "") }), { expiresIn: 3600 }); }
export async function storageGet(key: string) { return { key, url: ENV.s3PublicBaseUrl ? `${ENV.s3PublicBaseUrl}/${key}` : `/api/media/${encodeURIComponent(key)}` }; }
