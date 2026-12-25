// Structured résumé data for Utkarsh XP (strictly tech, engineering & creative; no sports/high school).
export const resume = {
  name: 'Utkarsh Tiwari',
  nickname: 'Utkarsh',
  tagline: 'CSE Undergrad | Android & Web Developer | Photographer',
  location: 'Waknaghat, Solan, Himachal Pradesh, India',

  summary:
    "I'm a Computer Science undergraduate at Jaypee University of Information Technology (JUIT), Solan, passionate about building technology that solves real-world problems. " +
    "I work across Android development, AI/ML, and modern web technologies, turning ideas into practical, user-focused applications. " +
    "Beyond coding, I'm a photographer who enjoys capturing stories, experimenting with visual aesthetics, and exploring creative design. " +
    "I believe in learning by building, breaking things, and constantly pushing beyond what I already know.",

  stats: [
    { n: 'SIH', l: 'good rank in internal rounds' },
    { n: '#1,730', l: 'HackerRank Orchestrate (of 4,459)' },
    { n: 'IIT-D', l: "Tech Fest '25 qualifier" },
    { n: '@pixel_boon', l: 'photography & filmmaking' },
  ],

  experience: [
    {
      title: 'Android & On-Device ML Developer',
      org: 'Personal & Academic Engineering Projects',
      location: 'JUIT Solan, HP',
      dates: '2025 - Present',
      note: 'Kotlin · Jetpack Compose · Material 3 · MobileNet · REST APIs',
      bullets: [
        'Built FitForge, an offline-first strength & coaching tracker using Epley 1RM estimation, least-squares regression, and Gemini Vision meal macro estimation.',
        'Engineered ArogyaLens AI for Smart India Hackathon 2026: offline MobileNet inference for visible skin and eye screening in low-connectivity rural settings (secured a good rank in the internal rounds).',
        'Maintained TaskNexus-JUIT, a collaborative milestone and task tracking hub for student engineering teams.',
      ],
    },
    {
      title: 'Certified Event Photographer, Cinematographer & Editor',
      org: '@pixel_boon',
      location: 'Solan, Himachal Pradesh',
      dates: 'Ongoing',
      bullets: [
        'Full event photography coverage, cinematography, curation, colour grading, and post-production editing delivered on tight deadlines.',
        'Recognised in art and sketching competitions for composition, patience, and visual craft.',
      ],
    },
  ],

  ventures: [],

  projects: [
    {
      title: 'FitForge',
      org: 'Kotlin · Jetpack Compose · Material 3 · Coroutines & Flow · Gemini API',
      location: 'github.com/treptrition/Fit-Forge-2026',
      dates: '2026',
      bullets: [
        'Offline-first JSON-serialised local persistence for instant zero-network launch.',
        'Weighted recovery diagnostics (sleep, soreness, fatigue, hydration) driving adaptive training volume multipliers.',
      ],
    },
    {
      title: 'ArogyaLens AI',
      org: 'On-device ML · MobileNet · Computer Vision · Android',
      location: 'Smart India Hackathon 2026',
      dates: '2026',
      bullets: [
        'Secured a good rank in the internal rounds of Smart India Hackathon 2026.',
        'Zero-cloud on-device classification designed for low-infrastructure rural health workflows.',
      ],
    },
    {
      title: 'TaskNexus-JUIT',
      org: 'Task Management · Clean Architecture · Collaboration',
      location: 'github.com/treptrition/TaskNexus-JUIT',
      dates: '2026',
      bullets: [
        'Structured task assignment, milestones, and team progress tracking for university project groups.',
      ],
    },
  ],

  earlier: [],

  education: [
    {
      title: 'B.Tech in Computer Science Engineering',
      org: 'Jaypee University of Information Technology (JUIT)',
      location: 'Waknaghat, Solan, HP',
      dates: 'Currently Pursuing',
      note: 'Core focus: Programming Fundamentals, Data Structures & Algorithms, DBMS, Android Development, Applied Machine Learning.',
    },
  ],

  skills: [
    { label: 'Programming & Web', items: ['Kotlin', 'Python', 'C/C++', 'HTML', 'CSS', 'JavaScript', 'DBMS'] },
    { label: 'Creative', items: ['Photography', 'Filmmaking'] },
  ],
  tools: ['Android Studio', 'Jetpack Compose', 'Git & GitHub', 'Three.js', 'Blender Cycles', 'Gemini API'],
  languages: ['English', 'Hindi'],
  interests: [],

  highlights: [
    { key: 'su', title: 'Smart India Hackathon 2026', text: 'Secured a good rank in the internal rounds with ArogyaLens AI, an offline MobileNet health screener.' },
    { key: 'research', title: "IIT Delhi Tech Fest '25", text: 'Future Tech Showcase Qualifier — presented a technical project at IIT Delhi Tech Fest 2025.' },
    { key: 'canopy', title: 'Fit-Forge-2026 (Kotlin / Compose)', text: 'Android app tracking workouts, food, and recovery with AI coaching using Kotlin, Jetpack Compose, and Gemini AI.' },
    { key: 'sharpz', title: 'Photography & Filmmaking (@pixel_boon)', text: 'Certified event photographer, filmmaker & editor focused on visual storytelling and craft.' },
    {
      key: 'agent',
      wide: true,
      title: 'HackerRank Orchestrate — Rank #1,730 / 4,459',
      text: 'Built Campaign Intelligence, an AI-powered marketing budget allocation agent answering: "Are the campaigns actually working, and where should the next dollar be spent?" Combines AI reasoning with deterministic code — rather than relying solely on an LLM — to analyze campaigns, evaluate budget requests, and make data-driven allocation decisions.',
    },
  ],

  chips: ['Kotlin', 'Python', 'HTML', 'JavaScript', 'CSS', 'C/C++', 'DBMS', 'Photography', 'Filmmaking'],
};

export default resume;
