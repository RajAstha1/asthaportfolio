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

export const projects: Project[] = [
  {
    id: 'ragmind',
    title: 'RAG MIND',
    category: 'AI & Machine Learning',
    shortDescription: 'An enterprise-ready RAG-powered document research assistant with zero-hallucination engine, multi-format ingestion, and ChatGPT-style interface.',
    coverImage: '/projects/ragmind.svg',
    role: 'Full-Stack Developer',
    year: '2026',
    technologies: ['Python', 'Streamlit', 'LangChain', 'Google Gemini API', 'FAISS', 'HuggingFace'],
    repositoryUrl: 'https://github.com/RajAstha1/RAG_MIND',
    problem: 'Need for an intelligent document research system that provides accurate, source-cited answers from uploaded documents without hallucination.',
    process: 'Built using Retrieval-Augmented Generation architecture with FAISS vector store for semantic search, integrated Google Gemini for LLM capabilities, and designed obsidian dark glassmorphism UI.',
    solution: 'Created a production-grade RAG application supporting PDF, DOCX, PPTX, and TXT files with features including multi-mode summarization, interactive quiz generation, active-recall flashcards, and comprehensive export options.',
    outcome: 'Successfully deployed enterprise-ready document assistant with streaming responses, source attribution, and advanced study tools for enhanced research workflows.',
    gallery: [{ src: '/projects/ragmind.svg', alt: 'RAG MIND Document Research Assistant' }],
  },
  {
    id: 'lucentra',
    title: 'Lucentra',
    category: 'Web Application',
    shortDescription: 'Photo-based investigation tool using Google Cloud Vision API for image-match discovery and online trust signals with a broadsheet-style design.',
    coverImage: '/projects/lucentra.svg',
    role: 'Full-Stack Developer',
    year: '2026',
    technologies: ['Next.js', 'TypeScript', 'Google Cloud Vision API', 'React'],
    repositoryUrl: 'https://github.com/RajAstha1/Lucentra',
    problem: 'Need for a tool to investigate photos and discover where they appear online, helping users verify image authenticity and track digital footprints.',
    process: 'Integrated Google Cloud Vision Web Detection API to analyze uploaded images, designed elegant "Evidence Edition" theme with Paper and Ink modes, implemented privacy-first architecture with no persistent storage.',
    solution: 'Developed a Next.js application that processes images in-memory, returns matching pages and visually similar images, and presents results in an investigative journalism-inspired interface with View Transitions.',
    outcome: 'Created a privacy-focused image investigation platform with rate limiting, explicit consent flows, and comprehensive test coverage.',
    gallery: [{ src: '/projects/lucentra.svg', alt: 'Lucentra Photo Investigation Tool' }],
  },
  {
    id: 'paynexa',
    title: 'PayNexa',
    category: 'FinTech',
    shortDescription: 'Digital payment platform built with modern microservices architecture for secure and efficient financial transactions.',
    coverImage: '/projects/paynexa.svg',
    role: 'Backend Developer',
    year: '2026',
    technologies: ['Java', 'Kotlin', 'Gradle', 'Microservices'],
    repositoryUrl: 'https://github.com/RajAstha1/PayNexa',
    problem: 'Building a scalable digital payment system with modern architecture supporting multiple services and secure transaction processing.',
    process: 'Designed microservices-based architecture with separate service layers, implemented infrastructure as code, and established comprehensive testing frameworks.',
    solution: 'Created a modular payment platform with well-defined service boundaries, infrastructure automation, and system integration capabilities.',
    outcome: 'Developed a production-ready payment system foundation with scalable architecture and proper separation of concerns.',
    gallery: [{ src: '/projects/paynexa.svg', alt: 'PayNexa Payment Platform' }],
  },
]
