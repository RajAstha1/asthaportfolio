import { projects } from '../content/projects'
import { site } from '../content/site'

/** The portfolio as a tiny virtual file system. Built from the content files, never hand-written copy. */
export type NodeKind =
  | 'folder'
  | 'project'
  | 'about'
  | 'resume'
  | 'contact'
  | 'skills'
  | 'experience'
  | 'education'
  | 'certifications'
  | 'journal'

export type GlyphKind = 'folder' | 'pdf' | 'txt' | 'book' | 'image'

export interface FsNode {
  id: string
  name: string
  kind: NodeKind
  glyph: GlyphKind
  /** descriptive "Kind" column in list view */
  type: string
  children?: string[]
  /** project id or journal entry id */
  ref?: string
  thumb?: string
  meta?: string
}

export const ROOT = 'home'

const list: FsNode[] = [
  { id: ROOT, name: 'Files', kind: 'folder', glyph: 'folder', type: 'Folder', children: ['work', 'skills-exp', 'journal', 'about', 'resume', 'contact'] },
  { id: 'work', name: 'My Work', kind: 'folder', glyph: 'folder', type: 'Folder', children: projects.map((p) => `project:${p.id}`) },
  {
    id: 'skills-exp',
    name: 'Skills & Experience',
    kind: 'folder',
    glyph: 'folder',
    type: 'Folder',
    children: ['skills', 'experience', 'education', ...(site.certifications.length > 0 ? ['certifications'] : [])],
  },
  { id: 'journal', name: 'Creative Journal', kind: 'folder', glyph: 'folder', type: 'Folder', children: site.journal.map((j) => `journal:${j.id}`) },
  { id: 'about', name: 'About Me.pdf', kind: 'about', glyph: 'pdf', type: 'PDF document' },
  { id: 'resume', name: 'Resume.pdf', kind: 'resume', glyph: 'pdf', type: 'PDF document' },
  { id: 'contact', name: "Let's Connect.txt", kind: 'contact', glyph: 'txt', type: 'Text document' },
  { id: 'skills', name: 'Skills & Tools.pdf', kind: 'skills', glyph: 'pdf', type: 'PDF document' },
  { id: 'experience', name: 'Work Experience.pdf', kind: 'experience', glyph: 'pdf', type: 'PDF document' },
  { id: 'education', name: 'Education.pdf', kind: 'education', glyph: 'pdf', type: 'PDF document' },
  { id: 'certifications', name: 'Certifications.pdf', kind: 'certifications', glyph: 'pdf', type: 'PDF document' },
  ...projects.map<FsNode>((p) => ({
    id: `project:${p.id}`,
    name: p.title,
    kind: 'project',
    glyph: 'image',
    type: 'Project',
    ref: p.id,
    thumb: p.coverImage,
    meta: [p.category, p.year].filter(Boolean).join(' · '),
  })),
  ...site.journal.map<FsNode>((j) => ({
    id: `journal:${j.id}`,
    name: `${j.title}.txt`,
    kind: 'journal',
    glyph: 'txt',
    type: j.kind,
    ref: j.id,
    meta: j.date,
  })),
]

export const nodes: Record<string, FsNode> = Object.fromEntries(list.map((n) => [n.id, n]))

export const getNode = (id: string): FsNode | undefined => nodes[id]
export const isFolder = (n: FsNode) => n.kind === 'folder'

/** Folder that contains `id` (undefined for the root). */
export function parentOf(id: string): string | undefined {
  return list.find((n) => n.children?.includes(id))?.id
}

/** Path of folder nodes from the root down to `id` (inclusive), for breadcrumbs. */
export function pathTo(id: string): FsNode[] {
  const out: FsNode[] = []
  let cur: string | undefined = id
  while (cur) {
    const n: FsNode | undefined = nodes[cur]
    if (!n) break
    out.unshift(n)
    cur = parentOf(cur)
  }
  return out
}

/** Map legacy URL hashes (/#work, /#contact, ...) onto file system nodes. */
export const HASH_TO_NODE: Record<string, string> = {
  work: 'work',
  about: 'about',
  skills: 'skills',
  experience: 'experience',
  contact: 'contact',
  resume: 'resume',
}
