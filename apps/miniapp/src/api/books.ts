import { ApiError, apiGet, apiRequest } from './client'

export const BOOK_CONDITIONS = { NEW: '全新', LIKE_NEW: '近全新', GOOD: '良好', WORN: '有磨损' } as const
export const LISTING_STATUS = { ON_SALE: '在售', RESERVED: '已预订', SOLD: '已成交', OFF: '已下架', REMOVED: '已移除' } as const
export const REQUEST_STATUS = {
  PENDING: '等待卖家处理', ACCEPTED: '已接受', DECLINED: '已拒绝', CANCELLED: '已取消', EXPIRED: '已过期', DONE: '已成交',
} as const
export const REPORT_REASONS = { PIRACY: '盗版或复印件', DIGITAL_COPY: '电子版', NON_BOOK: '非书籍', DIVERSION: '导流' } as const
export const CAMPUS_REQUIRED = '请先完成校园认证'

export type BookCondition = keyof typeof BOOK_CONDITIONS
type ListingStatus = keyof typeof LISTING_STATUS
type RequestStatus = keyof typeof REQUEST_STATUS
type ReportReason = keyof typeof REPORT_REASONS
type User = { id: string; displayName: string }

export interface BookMetadata {
  isbn: string
  title: string
  author: string | null
  publisher: string | null
  edition: string | null
  listPrice: number | null
  coverUrl: string | null
}

export interface BookListing {
  id: string
  sellerId: string
  price: number
  condition: BookCondition
  hasNotes: boolean
  photos: string[]
  note: string | null
  spot: string | null
  status: ListingStatus
  reservedUntil: string | null
  book: BookMetadata & { courseTags: { courseName: string }[] }
  seller: User
  contact?: string
}

interface BookRequest {
  id: string
  status: RequestStatus
  message: string | null
}

export type SellerRequest = BookRequest & { buyer: User; buyerContact: string }
export type BuyerRequest = BookRequest & {
  listing: BookListing | { id: string; status: 'REMOVED' }
}

export interface BookWanted {
  id: string
  isbn: string | null
  keyword: string | null
}

export interface BookStats {
  tradeCount: number
  averageScore: number | null
}

interface BookQuery {
  q?: string
  course?: string
  condition?: BookCondition
  sort: 'new' | 'price'
  includeReserved: '1'
  cursor?: string
}

interface NewListing {
  isbn: string
  title?: string
  author?: string
  publisher?: string
  edition?: string
  price: number
  condition: BookCondition
  hasNotes: boolean
  photos: string[]
  courseNames: string[]
  note?: string
  spot?: string
  contact: string
}

export interface BookPhoto {
  id: string
  publicUrl: string
}

const listingPath = (id: string) => '/books/listings/' + encodeURIComponent(id)
const mediaPath = (id: string) => '/media/' + encodeURIComponent(id)

export const booksApi = {
  list(query: BookQuery, myCourses: boolean) {
    const path = myCourses ? '/books/listings/for-my-courses' : '/books/listings'
    const params = Object.entries(query).filter(([, value]) => value !== undefined)
      .map(([key, value]) => key + '=' + encodeURIComponent(value)).join('&')
    return apiGet<{ items: BookListing[]; nextCursor: string | null }>(path + '?' + params)
  },
  isbn: (isbn: string) => apiGet<BookMetadata>('/books/isbn/' + encodeURIComponent(isbn)),
  detail: (id: string) => apiGet<BookListing>(listingPath(id)),
  create: (data: NewListing) => apiRequest<{ id: string }>('/books/listings', 'POST', { ...data }),
  off: (id: string) => apiRequest<unknown>(listingPath(id) + '/off', 'POST'),
  sold: (id: string) => apiRequest<unknown>(listingPath(id) + '/sold', 'POST'),
  request: (id: string, buyerContact: string, message?: string) =>
    apiRequest<BookRequest>(listingPath(id) + '/requests', 'POST', { buyerContact, message }),
  sellerRequests: (id: string) => apiGet<SellerRequest[]>(listingPath(id) + '/requests'),
  changeRequest: (id: string, action: 'accept' | 'decline' | 'cancel') =>
    apiRequest<BookRequest>('/books/requests/' + encodeURIComponent(id) + '/' + action, 'POST'),
  myListings: () => apiGet<BookListing[]>('/books/me/listings'),
  myRequests: () => apiGet<BuyerRequest[]>('/books/me/requests'),
  wanted: () => apiGet<BookWanted[]>('/books/wanted'),
  addWanted: (isbn?: string, keyword?: string) => apiRequest<BookWanted>('/books/wanted', 'POST', { isbn, keyword }),
  deleteWanted: (id: string) => apiRequest<unknown>('/books/wanted/' + encodeURIComponent(id), 'DELETE'),
  stats: (id: string) => apiGet<BookStats>('/books/users/' + encodeURIComponent(id) + '/stats'),
  review: (id: string, score: number, text?: string) =>
    apiRequest<unknown>(listingPath(id) + '/reviews', 'POST', { score, text }),
  report: (id: string, reason: ReportReason, details?: string) =>
    apiRequest<unknown>(listingPath(id) + '/report', 'POST', { reason, details }),
  photo: (id: string) => apiGet<BookPhoto>(mediaPath(id)),
  imageCapability: () => apiGet<{ canUploadImage: boolean; reason: string | null }>('/community/me/capabilities'),
  beginPhoto: (size: number, contentType: string) =>
    apiRequest<{ id: string; uploadUrl: string }>('/media/uploads', 'POST', { size, contentType }),
  completePhoto: (id: string) => apiRequest<BookPhoto>('/media/uploads/' + encodeURIComponent(id) + '/complete', 'POST', {}),
}

export function bookError(error: unknown, fallback: string) {
  if (error instanceof ApiError) {
    if (error.status < 500 && error.message !== '请求失败，请检查后重试') return error.message
    switch (error.status) {
      case 400: return '填写内容不符合要求，请检查后重试'
      case 403: return '当前账号无权执行此操作'
      case 404: return '这条记录已不可用，或当前服务暂未开放二手书'
      case 409: return '交易状态已变化，请刷新后重试'
      case 413: return '图片超过上传大小限制'
    }
  } else {
    console.warn(fallback, error instanceof Error ? error.name : typeof error)
  }
  return fallback
}
