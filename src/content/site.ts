// All site copy lives here. Items marked PLACEHOLDER must be replaced with real information.
export const site = {
  name: 'Astha Raj',
  role: 'Software Engineer & Backend Developer',
  hero: {
    greeting: "Hi, I'm",
    headline: 'I build intelligent systems that solve real problems.',
    support: "Full-Stack Developer & AI/ML Engineer crafting scalable applications and AI-powered solutions.",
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
    paragraphs: [
      "I'm a final-year Computer Science Engineering student at Chandigarh University with strong foundations in Data Structures & Algorithms, Full-Stack Development, and AI/ML. I build MERN applications, REST APIs, RAG-based systems, and AI-powered products that solve real problems.",
      "With 300+ DSA problems solved and experience as a finalist in multiple national-level hackathons including Smart India Hackathon, Flipkart GRID, and Walmart Sparkathon, I bring both competitive problem-solving skills and production-ready development experience. I'm passionate about Backend Engineering, Software Development, and AI/ML roles where I can create scalable, maintainable systems.",
    ],
    note: 'Building quietly. Learning constantly. Creating things that matter.',
  },
  skills: {
    label: 'Skills',
    title: 'What I work with',
    groups: [
      { name: 'Languages', items: ['C++', 'Java', 'Python', 'JavaScript', 'SQL'] },
      { name: 'Frontend', items: ['React.js', 'Next.js', 'Tailwind CSS', 'HTML', 'CSS'] },
      { name: 'Backend', items: ['Node.js', 'Express.js', 'REST APIs', 'JWT', 'OAuth'] },
      { name: 'Databases', items: ['MongoDB', 'MySQL'] },
      { name: 'AI/ML & GenAI', items: ['Machine Learning', 'TensorFlow', 'OpenCV', 'LLMs', 'RAG', 'LangChain', 'OpenAI', 'Gemini', 'Prompt Engineering'] },
      { name: 'Core CS & Tools', items: ['DSA', 'OOPS', 'DBMS', 'OS', 'Computer Networks', 'System Design', 'Git', 'GitHub'] },
    ],
  },
  experience: {
    label: 'Experience',
    title: 'Where I have worked and learned',
    items: [
      { 
        period: 'Jan 2026 – Aug 2026', 
        title: 'Software Developer', 
        org: 'GoPredix', 
        summary: 'Contributed to software development and product implementation, building and improving application features. Worked on frontend/backend functionality, integrations and debugging to support reliable product performance.' 
      },
      { 
        period: '2024', 
        title: 'Web Developer', 
        org: 'Unvault', 
        summary: 'Designed and developed full-stack web applications for clients using the MERN stack, from requirements through deployment. Built production-oriented functionality focused on maintainability and performance.' 
      },
      { 
        period: '2024', 
        title: 'Machine Learning Intern', 
        org: 'Analytical Club', 
        summary: 'Built and trained ML models using Python and TensorFlow. Performed experiments, evaluation and analysis on real-world datasets.' 
      },
    ],
  },
  contact: {
    label: 'Contact',
    title: "Let's build something together.",
    text: 'Whether you have a project idea, want to collaborate on something exciting, or just want to connect about tech, AI, or development — I would love to hear from you.',
    email: 'astharaj720@gmail.com',
    links: [
      { label: 'LinkedIn', href: 'https://www.linkedin.com/in/astha-raj' },
      { label: 'GitHub', href: 'https://github.com/RajAstha1' },
      { label: 'LeetCode', href: 'https://leetcode.com/astharaj' },
      { label: 'GeeksforGeeks', href: 'https://www.geeksforgeeks.org/user/astharaj' },
    ],
  },
  // Desktop-only content. Everything marked PLACEHOLDER is clearly labelled in the interface until replaced.
  desktop: {
    note: 'Building quietly. Learning constantly. Creating things that matter.',
    /** Optional: put a photo in /public and set e.g. '/profile.jpg'. */
    profileImage: undefined as string | undefined,
  },
  resume: {
    /** Set to a real file in /public (e.g. '/resume.pdf') to embed it and enable the download button. */
    pdfUrl: undefined as string | undefined,
    summary: 'Final-year Computer Science Engineering student at Chandigarh University with strong foundations in Data Structures & Algorithms, Full-Stack Development, AI/ML and Generative AI. Experienced in building MERN applications, REST APIs, RAG-based systems and AI-powered products. Solved 300+ DSA problems and participated as a finalist in multiple national-level hackathons.',
  },
  aboutExtra: {
    background: 'Currently pursuing Bachelor of Engineering in Computer Science at Chandigarh University (CGPA: 7.50), with relevant coursework in DSA, DBMS, Operating Systems, Computer Networks, OOPS, Machine Learning, Artificial Intelligence, and System Design. I have worked at GoPredix, Unvault, and the Analytical Club, gaining hands-on experience in full-stack development and AI/ML.',
    interests: ['Backend Engineering', 'AI/ML & RAG Systems', 'System Design', 'Competitive Programming', 'Open Source', 'Hackathons'],
    approach: 'I value building maintainable, scalable systems that solve real problems. I believe in writing clean code, learning constantly from production environments, and collaborating with teams to translate requirements into reliable technical solutions. My approach combines competitive problem-solving skills with production-ready development practices.',
  },
  education: [
    { 
      period: '2023 – 2027', 
      title: 'Bachelor of Engineering – Computer Science Engineering', 
      org: 'Chandigarh University, Punjab, India', 
      summary: 'CGPA: 7.50. Relevant Coursework: DSA, DBMS, Operating Systems, Computer Networks, OOPS, Machine Learning, Artificial Intelligence, System Design.' 
    },
  ],
  certifications: [
    { year: '2026', title: 'Prize Winner – Elixir Hackathon', issuer: '$1,500 Prize Money' },
    { year: '2026', title: 'Prize Winner – EduChain Hackathon', issuer: '$1,000 Prize Money' },
    { year: '2024-2026', title: 'National Hackathon Finalist', issuer: 'Smart India Hackathon, Flipkart GRID, Walmart Sparkathon' },
    { year: '2024-2026', title: 'Finalist – HackDriven & AceHack', issuer: 'Major Tech Hackathons' },
    { year: '2024-2026', title: '300+ DSA Problems Solved', issuer: 'LeetCode & GeeksforGeeks' },
  ] as { year: string; title: string; issuer: string }[],
  journal: [
    { 
      id: 'rag-systems', 
      kind: 'Technical Deep Dive', 
      title: 'Building Production-Grade RAG Systems', 
      date: '2026', 
      body: 'Explored retrieval-augmented generation with hybrid retrieval strategies, reranking, and context-grounded answer generation. Implemented citation mechanisms and zero-hallucination constraints for RAGMIND project. Key learnings: importance of chunk size optimization, semantic search accuracy, and proper prompt engineering for grounded responses.' 
    },
    { 
      id: 'payment-systems', 
      kind: 'System Design', 
      title: 'Payment Infrastructure & Transaction Lifecycle', 
      date: '2026', 
      body: 'Designed payment infrastructure concepts for PAYNEXA focusing on transaction lifecycle management, ledger-based accounting, idempotency patterns, and failure handling. Learned about eventual consistency, distributed transactions, and the importance of audit trails in financial systems.' 
    },
    { 
      id: 'competitive-programming', 
      kind: 'Learning Journey', 
      title: '300+ DSA Problems: What I Learned', 
      date: '2024-2026', 
      body: 'Solved 300+ problems across LeetCode and GeeksforGeeks, mastering algorithms from two-pointers to dynamic programming. This journey taught me not just problem-solving patterns, but also how to write efficient, readable code under pressure — skills that translate directly to production development.' 
    },
  ],
  placeholderContent: false,
  placeholderNotice: '',
}
