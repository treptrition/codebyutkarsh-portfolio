// Structured Resume Data — Utkarsh Tiwari (strictly tech, engineering & creative; no sports/high school)
export const RESUME = {
  name: 'Utkarsh Tiwari',
  handle: 'codebyutkarsh.in',
  role: 'B.Tech CSE Undergraduate · Developer · Photographer',
  location: 'Waknaghat, Solan, Himachal Pradesh, India',
  links: [
    { label: 'codebyutkarsh.in', url: 'https://codebyutkarsh.in' },
    { label: 'github.com/treptrition', url: 'https://github.com/treptrition' },
    { label: 'linkedin.com/in/utkarsht2026', url: 'https://linkedin.com/in/utkarsht2026' },
    { label: 'instagram.com/pixel_boon', url: 'https://instagram.com/pixel_boon' },
  ],
  summary:
    'Computer Science Engineering undergraduate at Jaypee University of Information Technology (JUIT), Solan. Focused on building offline-first Android applications in Kotlin, on-device computer vision systems, and crisp interactive web experiences. Combines engineering discipline with visual storytelling as an event photographer and editor.',
  education: [
    {
      school: 'Jaypee University of Information Technology (JUIT)',
      degree: 'B.Tech in Computer Science Engineering',
      period: 'Currently Pursuing',
      location: 'Waknaghat, Solan, HP',
      notes: 'Core focus: Programming Fundamentals, Data Structures & Algorithms, DBMS, Android Development, Applied Machine Learning.',
    },
  ],
  projects: [
    {
      name: 'FitForge',
      stack: 'Kotlin · Jetpack Compose · Material 3 · Coroutines & Flow · OkHttp · Gemini API',
      link: 'https://github.com/treptrition/Fit-Forge-2026',
      bullets: [
        'Built an offline-first athletic coaching & strength tracker with JSON-serialised local persistence for zero-network startup.',
        'Implemented Epley estimated 1RM telemetry with least-squares linear regression to detect strength velocity and trigger adaptive load management.',
        'Designed weighted recovery diagnostics (sleep, soreness, fatigue, hydration) driving training volume multipliers.',
        'Integrated Gemini multi-modal vision for meal-photo macro estimation and target-aware diet plan generation.',
      ],
    },
    {
      name: 'ArogyaLens AI (Smart India Hackathon 2026)',
      stack: 'On-device ML · MobileNet · Computer Vision · Android',
      link: 'https://github.com/treptrition',
      bullets: [
        'Engineered offline screening for visible skin and eye conditions tailored to low-connectivity rural healthcare settings.',
        'Deployed lightweight MobileNet inference directly on-device with zero internet dependency.',
        'Secured 1st Place in the JUIT internal round mid-evaluation and qualified for the SIH 2026 national round.',
      ],
    },
    {
      name: 'TaskNexus-JUIT',
      stack: 'Collaboration · Task Tracking · Clean Architecture · GitHub',
      link: 'https://github.com/treptrition/TaskNexus-JUIT',
      bullets: [
        'Built a task and milestone collaboration hub designed for student engineering teams and academic project workflows.',
      ],
    },
  ],
  achievements: [
    '1st Place (Internal Mid-Evaluation) & National Round Qualifier — Smart India Hackathon 2026 (ArogyaLens AI).',
    'Future Tech Showcase Qualifier — IIT Delhi Tech Fest 2025.',
    'Certified Event Photographer, Cinematographer & Editor (@pixel_boon) — deadline-driven full event coverage.',
    'Recognised in Art & Sketching competitions for creative excellence.',
  ],
  skills: {
    Languages: ['C', 'Python', 'Kotlin', 'SQL', 'HTML', 'CSS', 'JavaScript'],
    'Frameworks & Tools': ['Android', 'Jetpack Compose', 'Material 3', 'Coroutines & Flow', 'OkHttp', 'REST APIs', 'Git & GitHub'],
    'Core CS & ML': ['Data Structures & Algorithms', 'DBMS', 'On-device ML', 'MobileNet', 'Computer Vision', 'Gemini API'],
    Creative: ['Event Photography', 'Cinematography', 'Editing', 'Color Grading', 'Art & Sketching'],
  },
};
