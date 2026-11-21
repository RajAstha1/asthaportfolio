export interface Project {
  id: string
  title: string
  category: string
  shortDescription: string
  coverImage: string
  role?: string
  technologies?: string[]
  projectUrl?: string
  repositoryUrl?: string
  year?: string
  problem?: string
  process?: string
  solution?: string
  outcome?: string
  gallery?: { src: string; alt: string }[]
  /** True while the entry still contains placeholder text. Remove once real. */
  placeholder?: boolean
}

// PLACEHOLDER projects. Replace each entry with a real project and real screenshots
// (put images in /public/projects and reference them as /projects/<file>).
// Omit optional fields you have no real information for.
export const projects: Project[] = [
  {
    id: 'project-one',
    title: 'Project One',
    category: 'Category',
    shortDescription: 'A one or two sentence summary of what this project is and why it exists.',
    coverImage: '/projects/project-one.svg',
    role: 'Your role',
    year: 'Year',
    technologies: ['Tool one', 'Tool two'],
    problem: 'Describe the problem or brief this project responded to.',
    process: 'Describe how you explored, tested and refined the idea.',
    solution: 'Describe what you made and the decisions behind it.',
    outcome: 'Describe the real outcome. Only include facts you can stand behind.',
    gallery: [{ src: '/projects/project-one.svg', alt: 'Placeholder gallery image for Project One' }],
    placeholder: true,
  },
  {
    id: 'project-two',
    title: 'Project Two',
    category: 'Category',
    shortDescription: 'A one or two sentence summary of what this project is and why it exists.',
    coverImage: '/projects/project-two.svg',
    role: 'Your role',
    year: 'Year',
    technologies: ['Tool one', 'Tool two'],
    problem: 'Describe the problem or brief this project responded to.',
    solution: 'Describe what you made and the decisions behind it.',
    placeholder: true,
  },
  {
    id: 'project-three',
    title: 'Project Three',
    category: 'Category',
    shortDescription: 'A one or two sentence summary of what this project is and why it exists.',
    coverImage: '/projects/project-three.svg',
    role: 'Your role',
    year: 'Year',
    process: 'Describe how you explored, tested and refined the idea.',
    placeholder: true,
  },
]
