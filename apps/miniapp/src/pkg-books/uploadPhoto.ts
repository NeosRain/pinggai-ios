import { booksApi } from '../api/books'
import { ApiError, sessionUser } from '../api/client'

const MAX_BYTES = 8 * 1024 * 1024

function contentType(data: ArrayBuffer) {
  const bytes = new Uint8Array(data, 0, Math.min(data.byteLength, 12))
  const header = String.fromCharCode(...bytes)
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg'
  if (header.startsWith('\x89PNG\r\n\x1a\n')) return 'image/png'
  if (/^GIF8[79]a/.test(header)) return 'image/gif'
  if (header.startsWith('RIFF') && header.endsWith('WEBP')) return 'image/webp'
  throw new ApiError('请选择 JPG、PNG、GIF 或 WebP 图片。', 400)
}

async function readPhoto(path: string): Promise<ArrayBuffer> {
  // #ifdef MP-WEIXIN
  return new Promise((resolve, reject) => {
    uni.getFileSystemManager().readFile({
      filePath: path,
      success: ({ data }) => resolve(data as ArrayBuffer),
      fail: () => reject(new ApiError('无法读取图片，请重新选择。', 0)),
    })
  })
  // #endif
  // #ifndef MP-WEIXIN
  const response = await fetch(path)
  if (!response.ok) throw new ApiError('无法读取图片，请重新选择。', response.status)
  return response.arrayBuffer()
  // #endif
}

export async function uploadBookPhoto(path: string, size: number, owner: string) {
  function checkOwner() {
    if (sessionUser.value?.id !== owner) throw new ApiError('请重新登录后上传照片。', 401)
  }
  if (size > MAX_BYTES) throw new ApiError('每张照片最多 8 MB。', 413)
  const bytes = await readPhoto(path)
  checkOwner()
  const mime = contentType(bytes)
  const { id, uploadUrl } = await booksApi.beginPhoto(bytes.byteLength, mime)
  checkOwner()
  // 预签名地址由媒体接口签发。直传对象存储时不携带站内令牌。
  await new Promise<void>((resolve, reject) => {
    uni.request({
      url: uploadUrl, method: 'PUT', data: bytes,
      header: { 'Content-Type': mime },
      timeout: 30000,
      success: ({ statusCode }) => {
        if (statusCode >= 200 && statusCode < 300) resolve()
        else reject(new ApiError('照片上传失败，请重试。', statusCode))
      },
      fail: () => reject(new ApiError('无法连接图片存储，可以重试或直接发布。', 0)),
    })
  })
  checkOwner()
  const photo = await booksApi.completePhoto(id)
  if (!photo.publicUrl.startsWith('https://')) throw new ApiError('图片服务返回了不可用的地址。', 400)
  return photo
}
