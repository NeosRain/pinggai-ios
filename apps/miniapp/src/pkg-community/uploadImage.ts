import { ApiError, sessionUser } from '../api/client'
import { communityApi } from '../api/community'
import { allowedImage } from './text'

const MAX_IMAGE_BYTES = 8 * 1024 * 1024

function imageType(data: ArrayBuffer) {
  const bytes = new Uint8Array(data, 0, Math.min(data.byteLength, 12))
  const header = String.fromCharCode(...bytes)
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg'
  if (header.startsWith('\x89PNG\r\n\x1a\n')) return 'image/png'
  if (/^GIF8[79]a/.test(header)) return 'image/gif'
  if (header.startsWith('RIFF') && header.endsWith('WEBP')) return 'image/webp'
  throw new ApiError('请选择 JPG、PNG、GIF 或 WebP 图片。', 400)
}

async function readFile(path: string): Promise<ArrayBuffer> {
  // #ifdef H5
  const response = await fetch(path)
  if (!response.ok) throw new ApiError('无法读取图片，请重新选择。', response.status)
  return response.arrayBuffer()
  // #endif
  // #ifdef MP-WEIXIN
  return new Promise((resolve, reject) => {
    uni.getFileSystemManager().readFile({
      filePath: path,
      success: result => resolve(result.data as ArrayBuffer),
      fail: () => reject(new ApiError('无法读取图片，请重新选择。', 0)),
    })
  })
  // #endif
}

function putImage(url: string, data: ArrayBuffer, contentType: string) {
  return new Promise<void>((resolve, reject) => {
    uni.request({
      url, method: 'PUT', data,
      header: { 'Content-Type': contentType },
      timeout: 30_000,
      success: ({ statusCode }) => {
        if (statusCode >= 200 && statusCode < 300) resolve()
        else reject(new ApiError('图片上传失败，请重试。', statusCode))
      },
      fail: () => reject(new ApiError('无法连接图片存储，请重试或发布文字。', 0)),
    })
  })
}

export async function uploadImage(path: string, size: number, owner: string) {
  if (size > MAX_IMAGE_BYTES) throw new ApiError('每张图片最多 8 MB。', 400)
  const data = await readFile(path)
  if (sessionUser.value?.id !== owner) throw new ApiError('请重新登录后上传。', 401)
  const contentType = imageType(data)
  const ticket = await communityApi.beginImage(data.byteLength, contentType)
  if (sessionUser.value?.id !== owner) throw new ApiError('请重新登录后上传。', 401)
  // 预签名 PUT 只带图片字节及 MIME，站内令牌不发往对象存储。
  await putImage(ticket.uploadUrl, data, contentType)
  if (sessionUser.value?.id !== owner) throw new ApiError('请重新登录后上传。', 401)
  const { publicUrl } = await communityApi.completeImage(ticket.id)
  if (!allowedImage(publicUrl)) throw new ApiError('图片服务返回了未受支持的地址。', 400)
  return publicUrl
}
