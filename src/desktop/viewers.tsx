import { useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { projects } from '../content/projects'
import { site } from '../content/site'
import type { FsNode } from './fs'
import { useDesktop } from './state'

function Notice() {
  return site.placeholderContent ? <p className="doc__notice">{site.placeholderNotice}</p> : null
}

function Doc({ kicker, title, children }: { kicker?: string; title: string; children: ReactNode }) {
  return (
    <article className="doc">
      {kicker && <p className="doc__kicker">{kicker}</p>}
      <h1 className="doc__title">{title}</h1>
      <Notice />
      {children}
    </article>
  )
}

const external = { target: '_blank', rel: 'noreferrer noopener' } as const

/** Typeset documents: About, Skills, Experience, Education, Certifications and journal entries. */
export function DocumentViewer({ node }: { node: FsNode }) {
  switch (node.kind) {
    case 'about': {
      const a = site.about
      const x = site.aboutExtra
      return (
        <Doc kicker="About" title={site.name}>
          <p className="doc__role">{site.role}</p>
          {site.desktop.profileImage && <img className="doc__portrait" src={site.desktop.profileImage} alt={`Portrait of ${site.name}`} width={160} height={200} />}
          {a.paragraphs.map((t, i) => (
            <p key={i} className={i === 0 ? 'doc__lead' : undefined}>
              {t}
            </p>
          ))}
          <h2>Background</h2>
          <p>{x.background}</p>
          <h2>Interests</h2>
          <ul className="doc__chips">
            {x.interests.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
          <h2>How I work</h2>
          <p>{x.approach}</p>
        </Doc>
      )
    }
    case 'skills':
      return (
        <Doc kicker="Skills & Experience" title={site.skills.title}>
          <div className="doc__cols">
            {site.skills.groups.map((g) => (
              <section key={g.name}>
                <h2>{g.name}</h2>
                <ul className="doc__list">
                  {g.items.map((i, k) => (
                    <li key={k}>{i}</li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </Doc>
      )
    case 'experience':
      return (
        <Doc kicker="Skills & Experience" title={site.experience.title}>
          <Timeline items={site.experience.items} />
        </Doc>
      )
    case 'education':
      return (
        <Doc kicker="Skills & Experience" title="Education">
          <Timeline items={site.education} />
        </Doc>
      )
    case 'certifications':
      return (
        <Doc kicker="Skills & Experience" title="Certifications & achievements">
          <ul className="doc__list">
            {site.certifications.map((c, i) => (
              <li key={i}>
                <strong>{c.title}</strong> · {c.issuer} · {c.year}
              </li>
            ))}
          </ul>
        </Doc>
      )
    case 'journal': {
      const j = site.journal.find((e) => e.id === node.ref)
      if (!j) return null
      return (
        <Doc kicker={`${j.kind} · ${j.date}`} title={j.title}>
          <p>{j.body}</p>
        </Doc>
      )
    }
    default:
      return null
  }
}

function Timeline({ items }: { items: { period: string; title: string; org: string; summary: string }[] }) {
  return (
    <ol className="doc__timeline">
      {items.map((it, i) => (
        <li key={i}>
          <span className="doc__period">{it.period}</span>
          <div>
            <h2>{it.title}</h2>
            <p className="doc__org">{it.org}</p>
            <p>{it.summary}</p>
          </div>
        </li>
      ))}
    </ol>
  )
}

/** One project as a document: facts first, then the story in the order the owner supplied it. */
export function ProjectViewer({ projectId }: { projectId: string }) {
  const { dispatch } = useDesktop()
  const index = projects.findIndex((p) => p.id === projectId)
  const p = projects[index]
  if (!p) return null
  const next = projects[(index + 1) % projects.length]
  const blocks: [string, string | undefined][] = [
    ['Problem & goals', p.problem],
    ['Process & decisions', p.process],
    ['What I made', p.solution],
    ['Results', p.outcome],
  ]
  return (
    <article className="doc doc--project">
      <p className="doc__kicker">
        {p.category}
        {p.year ? ` · ${p.year}` : ''}
      </p>
      <h1 className="doc__title">{p.title}</h1>
      {p.placeholder && <p className="doc__notice">{site.placeholderNotice}</p>}
      <img className="doc__cover" src={p.coverImage} alt={`Cover image for ${p.title}`} width={1200} height={750} />
      <h2>Overview</h2>
      <p>{p.shortDescription}</p>
      <dl className="doc__facts">
        {p.role && (
          <div>
            <dt>Role</dt>
            <dd>{p.role}</dd>
          </div>
        )}
        {p.technologies && p.technologies.length > 0 && (
          <div>
            <dt>Tools</dt>
            <dd>{p.technologies.join(', ')}</dd>
          </div>
        )}
      </dl>
      {blocks.map(([t, text]) =>
        text ? (
          <section key={t}>
            <h2>{t}</h2>
            <p>{text}</p>
          </section>
        ) : null,
      )}
      {p.gallery && p.gallery.length > 0 && (
        <section aria-label="Gallery">
          <h2>Gallery</h2>
          <div className="doc__gallery">
            {p.gallery.map((g) => (
              <img key={g.src} src={g.src} alt={g.alt} loading="lazy" width={1200} height={750} />
            ))}
          </div>
        </section>
      )}
      <div className="doc__actions">
        {p.projectUrl && (
          <a className="dbtn dbtn--primary" href={p.projectUrl} {...external}>
            Live project ↗
          </a>
        )}
        {p.repositoryUrl && (
          <a className="dbtn" href={p.repositoryUrl} {...external}>
            Repository ↗
          </a>
        )}
        <button type="button" className="dbtn" onClick={() => dispatch({ type: 'open', nodeId: 'work' })}>
          Back to My Work
        </button>
        {next.id !== p.id && (
          <button type="button" className="dbtn" onClick={() => dispatch({ type: 'open', nodeId: `project:${next.id}` })}>
            Next: {next.title} →
          </button>
        )}
        <Link className="dbtn" to={`/work/${p.id}`}>
          Open as a page
        </Link>
      </div>
    </article>
  )
}

export function ResumeViewer() {
  const url = site.resume.pdfUrl
  return (
    <article className="doc doc--resume">
      {url ? (
        <>
          <div className="doc__actions doc__actions--top">
            <a className="dbtn dbtn--primary" href={url} download>
              Download PDF
            </a>
            <a className="dbtn" href={url} {...external}>
              Open in a new tab ↗
            </a>
          </div>
          <iframe className="doc__pdf" title={`${site.name} résumé`} src={url} />
        </>
      ) : (
        <>
          <p className="doc__notice">No résumé PDF has been supplied yet. Add a file to /public and set resume.pdfUrl in src/content/site.ts to enable the PDF view and download.</p>
          <h1 className="doc__title">{site.name}</h1>
          <p className="doc__role">{site.role}</p>
          <p>{site.resume.summary}</p>
          <h2>Experience</h2>
          <Timeline items={site.experience.items} />
          <h2>Education</h2>
          <Timeline items={site.education} />
          <h2>Skills</h2>
          <ul className="doc__chips">
            {site.skills.groups.flatMap((g) => g.items.map((i) => `${g.name}: ${i}`)).map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
          {site.certifications.length > 0 && (
            <>
              <h2>Certifications</h2>
              <ul className="doc__list">
                {site.certifications.map((c, i) => (
                  <li key={i}>
                    {c.title} · {c.issuer} · {c.year}
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </article>
  )
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // clipboard API can be unavailable on insecure origins; fall back to a temporary selection
    const ta = document.createElement('textarea')
    ta.value = text
    ta.setAttribute('readonly', '')
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    let ok = false
    try {
      ok = document.execCommand('copy')
    } catch {
      ok = false
    }
    ta.remove()
    return ok
  }
}

export function ContactViewer() {
  const c = site.contact
  const [status, setStatus] = useState('')
  const timer = useRef<number>(0)
  const say = (m: string) => {
    setStatus(m)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setStatus(''), 2600)
  }
  return (
    <article className="doc doc--note">
      <p className="doc__kicker">Let's Connect</p>
      <h1 className="doc__title">{c.title}</h1>
      <Notice />
      <p className="doc__lead">{c.text}</p>
      <p className="doc__email">{c.email}</p>
      <div className="doc__actions">
        <button type="button" className="dbtn dbtn--primary" onClick={async () => say((await copyText(c.email)) ? 'Email address copied.' : 'Could not copy. Select the address above instead.')}>
          Copy email address
        </button>
        <a className="dbtn" href={`mailto:${c.email}`} onClick={() => say('Opening your email app…')}>
          Write an email
        </a>
      </div>
      {c.links.length > 0 && (
        <>
          <h2>Elsewhere</h2>
          <ul className="doc__actions doc__actions--links">
            {c.links.map((l) => (
              <li key={l.href}>
                <a className="dbtn" href={l.href} {...external}>
                  {l.label} ↗
                </a>
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="doc__status" role="status" aria-live="polite">
        {status}
      </p>
    </article>
  )
}
