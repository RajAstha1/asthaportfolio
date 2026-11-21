// All site copy lives here. Items marked PLACEHOLDER must be replaced with real information.
export const site = {
  name: '[Your Name]', // PLACEHOLDER
  role: '[Your role, e.g. Designer & Developer]', // PLACEHOLDER
  hero: {
    greeting: "Hi, I'm",
    headline: 'I make ideas feel real.',
    support: "A collection of things I've imagined, built, and brought to life.",
    cue: 'Scroll',
  },
  nav: [
    { id: 'work', label: 'Work' },
    { id: 'about', label: 'About' },
    { id: 'skills', label: 'Skills' },
    { id: 'experience', label: 'Experience' },
    { id: 'contact', label: 'Contact' },
  ],
  about: {
    label: 'About',
    title: 'A little about me',
    // PLACEHOLDER paragraphs: replace with your own introduction.
    paragraphs: [
      'Write a short, honest introduction here: who you are, what you care about, and the kind of work you want to do next.',
      'A second paragraph can cover your background, interests and how you like to work with others.',
    ],
    note: 'Notes from the notebook',
  },
  skills: {
    label: 'Skills',
    title: 'What I work with',
    // PLACEHOLDER groups: replace with your actual skills.
    groups: [
      { name: 'Design', items: ['Skill one', 'Skill two', 'Skill three'] },
      { name: 'Build', items: ['Skill one', 'Skill two', 'Skill three'] },
      { name: 'Craft', items: ['Skill one', 'Skill two', 'Skill three'] },
    ],
  },
  experience: {
    label: 'Experience',
    title: 'Where I have worked and learned',
    // PLACEHOLDER entries: replace, or replace with education / independent work.
    items: [
      { period: 'Year – Year', title: 'Role title', org: 'Organisation', summary: 'Describe your responsibilities here.' },
      { period: 'Year – Year', title: 'Role title', org: 'Organisation', summary: 'Describe your responsibilities here.' },
    ],
  },
  contact: {
    label: 'Contact',
    title: "Let's make something together.",
    text: 'If you have a project, a question or just want to say hello, I would love to hear from you.',
    email: 'hello@example.com', // PLACEHOLDER
    links: [
      // PLACEHOLDER: replace with real profile URLs, remove what you do not use.
      { label: 'LinkedIn', href: 'https://www.linkedin.com/' },
      { label: 'GitHub', href: 'https://github.com/' },
    ],
  },
  // Desktop-only content. Everything marked PLACEHOLDER is clearly labelled in the interface until replaced.
  desktop: {
    note: 'Replace this note with a line that sounds like you.', // PLACEHOLDER
    /** Optional: put a photo in /public and set e.g. '/profile.jpg'. */
    profileImage: undefined as string | undefined,
  },
  resume: {
    /** Set to a real file in /public (e.g. '/resume.pdf') to embed it and enable the download button. */
    pdfUrl: undefined as string | undefined,
    summary: 'A short professional summary goes here.', // PLACEHOLDER
  },
  aboutExtra: {
    background: 'Describe your background: where you studied, where you have worked, how you got here.', // PLACEHOLDER
    interests: ['Interest one', 'Interest two', 'Interest three'], // PLACEHOLDER
    approach: 'Describe how you like to work: what you value, how you collaborate, how you make decisions.', // PLACEHOLDER
  },
  education: [
    // PLACEHOLDER entries: replace with real education, or delete the entries.
    { period: 'Year – Year', title: 'Degree or programme', org: 'Institution', summary: 'Describe what you studied.' },
  ],
  certifications: [] as { year: string; title: string; issuer: string }[], // add real certifications or achievements here
  journal: [
    // PLACEHOLDER entries: replace with real case-study notes, experiments or side projects.
    { id: 'note-one', kind: 'Process note', title: 'Journal entry one', date: 'Date', body: 'Write about something you explored: what you tried, what you learned, what you would do differently.' },
    { id: 'note-two', kind: 'Experiment', title: 'Journal entry two', date: 'Date', body: 'A second entry. Delete these samples when you add your own.' },
  ],
  placeholderContent: true,
  placeholderNotice: 'Placeholder content. Edit src/content to add the real details.',
}
