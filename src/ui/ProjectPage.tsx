import { useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import { projects } from '../content/projects'
import { site } from '../content/site'

export function ProjectPage() {
  const { id } = useParams()
  const index = projects.findIndex((p) => p.id === id)
  const project = projects[index]

  useEffect(() => {
    window.scrollTo(0, 0)
    document.title = project ? `${project.title} · ${site.name}` : `Not found · ${site.name}`
    return () => {
      document.title = 'Inside Her World'
    }
  }, [project])

  if (!project) {
    return (
      <main id="main" tabIndex={-1} className="case">
        <h1>Project not found</h1>
        <Link className="btn btn--primary" to={{ pathname: '/', hash: '#work' }}>
          Back to all projects
        </Link>
      </main>
    )
  }

  const next = projects[(index + 1) % projects.length]
  const blocks: [string, string | undefined][] = [
    ['The problem', project.problem],
    ['The process', project.process],
    ['The solution', project.solution],
    ['The outcome', project.outcome],
  ]

  return (
    <main id="main" tabIndex={-1} className="case">
      <Link className="case__back" to={{ pathname: '/', hash: '#work' }}>
        ← All projects
      </Link>
      <p className="label">
        {project.category}
        {project.year ? ` · ${project.year}` : ''}
      </p>
      <h1>{project.title}</h1>
      <p className="case__lead">{project.shortDescription}</p>
      {project.placeholder && <p className="notice">{site.placeholderNotice}</p>}

      <img className="case__cover" src={project.coverImage} alt={`Cover image for ${project.title}`} width={1200} height={750} />

      <dl className="case__facts">
        {project.role && (
          <div>
            <dt>Role</dt>
            <dd>{project.role}</dd>
          </div>
        )}
        {project.technologies && project.technologies.length > 0 && (
          <div>
            <dt>Tools</dt>
            <dd>{project.technologies.join(', ')}</dd>
          </div>
        )}
        {(project.projectUrl || project.repositoryUrl) && (
          <div>
            <dt>Links</dt>
            <dd>
              {project.projectUrl && (
                <a href={project.projectUrl} target="_blank" rel="noreferrer noopener">
                  Live project
                </a>
              )}
              {project.projectUrl && project.repositoryUrl ? ' · ' : ''}
              {project.repositoryUrl && (
                <a href={project.repositoryUrl} target="_blank" rel="noreferrer noopener">
                  Repository
                </a>
              )}
            </dd>
          </div>
        )}
      </dl>

      {blocks.map(([title, text]) =>
        text ? (
          <section key={title} className="case__block">
            <h2>{title}</h2>
            <p className="prose">{text}</p>
          </section>
        ) : null,
      )}

      {project.gallery && project.gallery.length > 0 && (
        <section className="case__gallery" aria-label="Gallery">
          {project.gallery.map((g) => (
            <img key={g.src} src={g.src} alt={g.alt} loading="lazy" width={1200} height={750} />
          ))}
        </section>
      )}

      <nav className="case__next" aria-label="Project navigation">
        <Link to={{ pathname: '/', hash: '#work' }}>All projects</Link>
        {next.id !== project.id && <Link to={`/work/${next.id}`}>Next: {next.title} →</Link>}
      </nav>
    </main>
  )
}
