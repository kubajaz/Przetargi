export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 96)
}

export function buildOrganizationId(orgName: string, nip?: string): string {
  if (nip?.trim()) {
    const n = nip.trim().replace(/\s/g, '')
    return n.startsWith('PL') ? n : `nip-${n}`
  }
  const slug = slugify(orgName)
  return slug ? `org-${slug}` : 'org-unknown'
}
