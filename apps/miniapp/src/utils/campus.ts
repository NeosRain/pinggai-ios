export type CampusGroup = 'study' | 'services' | 'life' | 'information'
export interface CampusLink {
  id: string
  name: string
  description: string
  url: string
  group: CampusGroup
  icon: string
  note?: string
  keywords: string
}

export const CAMPUS_GROUPS: { id: CampusGroup; name: string; description: string }[] = [
  { id: 'study', name: '上课与学习', description: '课程、教学与图书资源' },
  { id: 'services', name: '校园办事', description: '学校办事大厅与学生服务' },
  { id: 'life', name: '生活与发展', description: '缴费、后勤、竞赛与就业' },
  { id: 'information', name: '学校与资讯', description: '学校公告、招生与学籍信息' },
]
