const origin = 'https://www.newrain.top'

export const LEGAL_DOCUMENTS = {
  privacy: { title: '隐私政策', url: origin + '/legal/privacy' },
  terms: { title: '用户协议', url: origin + '/legal/terms' },
  community: { title: '社区准则', url: origin + '/legal/community' },
}

export function findLegalDocument(value: unknown) {
  if (typeof value !== 'string' || !Object.prototype.hasOwnProperty.call(LEGAL_DOCUMENTS, value)) return undefined
  return LEGAL_DOCUMENTS[value as keyof typeof LEGAL_DOCUMENTS]
}
