import { ApiError, apiGet, apiRequest } from './client'

export type BoardFeedSort = 'latest' | 'featured' | 'pinned'
export type CommunityFeedSort = 'recommended' | 'following' | 'latest'

export interface Board {
  id: string
  name: string
  description: string
  type: 'OFFICIAL' | 'USER' | 'CLUB'
  defaultCategory: string
}

export interface Topic {
  id: string
  name: string
  description: string
  pinnedAt: string | null
}

interface Author {
  id: string
  displayName: string
}

export interface Post {
  id: string
  boardId: string | null
  visibility: 'PUBLIC' | 'MEMBERS' | 'COHORT'
  title: string | null
  body: string
  author: Author
  createdAt: string
  topics?: { topic: Pick<Topic, 'id' | 'name'> }[]
  pinnedAt: string | null
  featuredAt: string | null
  _count: { comments: number; likes?: number }
}

export interface Comment {
  id: string
  floor: number
  body: string
  author: Author
  createdAt: string
  replies: Omit<Comment, 'replies'>[]
}

interface Published {
  id: string
  visible: boolean
  hint?: string
}

export const REPORT_LABELS = {
  OFF_TOPIC: '跑题',
  UNFRIENDLY: '不友善',
  SPAM: '垃圾广告',
  ILLEGAL: '违法违规',
  OTHER: '其他',
} as const

export type ReportCategory = keyof typeof REPORT_LABELS
export type FollowKind = 'board' | 'topic'

export const DIRECTORY_PAGE_SIZE = 50
export const FEED_PAGE_SIZE = 20

const boardPath = (id: string) => '/boards/' + encodeURIComponent(id)
const topicPath = (id: string) => '/topics/' + encodeURIComponent(id)
const postPath = (id: string) => '/posts/' + encodeURIComponent(id)
const followPath = (kind: FollowKind, id: string) => (kind === 'board' ? boardPath(id) : topicPath(id)) + '/follow'

function withQuery(path: string, params: Record<string, string | number | undefined>) {
  const query = Object.entries(params).filter(([, value]) => value !== undefined)
    .map(([key, value]) => `${key}=${encodeURIComponent(String(value))}`).join('&')
  return query ? `${path}?${query}` : path
}

export const communityApi = {
  boards: (cursor?: string) => apiGet<Board[]>(withQuery('/boards', { cursor })),
  board: (id: string) => apiGet<Board>(boardPath(id)),
  topics: (cursor?: string) => apiGet<Topic[]>(withQuery('/topics', { cursor })),
  hotTopics: () => apiGet<(Topic & { postCount: number })[]>('/topics/hot'),
  topic: (id: string) => apiGet<Topic>(topicPath(id)),
  feed(sort: CommunityFeedSort, cursor?: string, page = 0) {
    if (sort === 'following') return apiGet<Post[]>(withQuery('/posts/feed/following', { cursor }))
    return apiGet<Post[]>(withQuery('/posts/feed', sort === 'recommended' ? { sort, page } : { sort, cursor }))
  },
  boardFeed: (id: string, sort: BoardFeedSort, cursor?: string) =>
    apiGet<Post[]>(withQuery(boardPath(id) + '/posts', { sort, cursor })),
  topicFeed: (id: string, cursor?: string) => apiGet<Post[]>(withQuery(topicPath(id) + '/posts', { cursor })),
  followState: (kind: FollowKind, id: string) => apiGet<{ following: boolean }>(followPath(kind, id)),
  setFollow: (kind: FollowKind, id: string, following: boolean) =>
    apiRequest<{ following: boolean }>(followPath(kind, id), following ? 'PUT' : 'DELETE'),
  post: (id: string) => apiGet<Post>(postPath(id)),
  comments: (id: string, cursor?: string) => apiGet<Comment[]>(withQuery(postPath(id) + '/comments', { order: 'latest', cursor })),
  reply: (id: string, body: string, parentId?: string) =>
    apiRequest<Published>(postPath(id) + '/comments', 'POST', { body, parentId }),
  likeState: (id: string) => apiGet<{ liked: boolean; count: number }>(postPath(id) + '/like'),
  setLike: (id: string, liked: boolean) => apiRequest<{ liked: boolean; count: number }>(postPath(id) + '/like', liked ? 'PUT' : 'DELETE'),
  read: (id: string, seconds: number) => apiRequest<{ seconds: number }>(postPath(id) + '/read', 'PUT', { seconds }),
  report: (id: string, category: ReportCategory, details?: string) =>
    apiRequest<{ id: string }>(postPath(id) + '/reports', 'POST', { category, details }),
  publish: (input: { boardId: string; title?: string; body: string; topics: string[] }) =>
    apiRequest<Published>('/posts', 'POST', input),
  imageCapability: () => apiGet<{ canUploadImage: boolean; reason: string | null }>('/community/me/capabilities'),
  beginImage: (size: number, contentType: string) => apiRequest<{ id: string; uploadUrl: string }>(
    '/media/uploads', 'POST', { size, contentType },
  ),
  completeImage: (id: string) => apiRequest<{ publicUrl: string }>('/media/uploads/' + encodeURIComponent(id) + '/complete', 'POST'),
}

export function communityError(error: unknown, fallback: string) {
  if (error instanceof ApiError) {
    if (error.status === 404 && error.message === '请求失败，请检查后重试') {
      return '当前服务暂未开放此社区功能，请稍后再试。'
    }
    if (error.status < 500 && error.message !== '请求失败，请检查后重试') return error.message
  } else {
    const type = error instanceof Error ? error.name : typeof error
    console.warn(`${fallback}（${type}）`)
  }
  return fallback
}
