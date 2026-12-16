import { apiGet } from './client'

export interface ProfilePerson { id: string; username: string; displayName: string; avatarUrl: string | null }
export interface PublicProfile extends ProfilePerson {
  bio: string | null
  coverUrl: string | null
  avatarColor: string | null
  profileTags: string[]
  own: boolean
  verifiedStudent: boolean
  level: number | null
  stats: { posts: number; likes: number | null; followers: number | null; following: number | null }
  followedBoardsVisible: boolean
}
export interface ProfilePost { id: string; title: string | null; body: string; likes: number | null }
export interface ProfileBoard { id: string; name: string }
export type ProfileSection = 'posts' | 'liked-posts' | 'following' | 'followers' | 'followed-boards'
const user = (id: string) => '/users/' + encodeURIComponent(id)
export const publicProfileApi = {
  get: (id: string) => apiGet<PublicProfile>(user(id) + '/profile'),
  list: (id: string, section: ProfileSection, page: number) => apiGet<{
    items: (ProfilePerson | ProfilePost | ProfileBoard)[]; hasMore: boolean
  }>(`${user(id)}/${section}?page=${page}`),
}
