// All site content lives here — edit this file to update the portfolio.
// Images and the CV are served from /public.

export const profile = {
  name: "Muhammed Fawaz",
  role: "UI/UX & Product Designer",
  base: "Qatar / India",
  headline: "UI/UX designer crafting intuitive product experiences.",
  bio: "My journey in the creative industry has been marked by a relentless pursuit of user-centered design excellence and innovation. As a UX/UI specialist, I bring a unique blend of creativity and technical expertise to every project, focusing on user research, interaction design, and visual storytelling. My work is driven by a passion for creating intuitive and engaging user experiences, constantly seeking new ways to enhance my craft.",
  cv: "/assets/cv.pdf",
  email: "contact.muhammedfawaz@gmail.com",
  /** Opens a new message to `email` in Gmail (web, or the app on phones). */
  gmail: "https://mail.google.com/mail/?view=cm&fs=1&to=contact.muhammedfawaz%40gmail.com",
  phones: [
    { country: "Qatar", number: "+974 7235 8872", href: "tel:+97472358872" },
    { country: "India", number: "+91 70340 90995", href: "tel:+917034090995" },
  ],
  contactIntro:
    "I welcome your inquiries and discussions. Whether you have a question or wish to engage in a conversation about design, technology, or art, please feel free to contact me.",
};

export const socials = [
  { label: "LinkedIn", href: "https://www.linkedin.com/in/muhammedfawaz09" },
  { label: "Behance", href: "https://www.behance.net/fawazmuhammed" },
  { label: "Instagram", href: "https://www.instagram.com/ft.faz" },
  { label: "GitHub", href: "https://github.com/muhammedfawaz09" },
];

export const expertise = [
  "UI/UX Designing",
  "Visual Design",
  "UI Design",
  "Product Design",
  "Prototyping",
];

export const experience = [
  {
    company: "RedBaton Design Studio",
    role: "Associate UI/UX Designer",
    period: "Oct 2025 — Apr 2026",
    points: [
      "Designed end-to-end web and mobile experiences for Ropaso Vyapar, a B2B wholesale buying and selling platform.",
      "Developed reusable Figma components and design-system standards to improve consistency across 40+ screens.",
      "Collaborated with product managers and engineers to translate requirements into high-fidelity interfaces and developer-ready specifications.",
      "Defined user flows and information architecture for buyer and seller journeys across the platform.",
    ],
  },
  {
    company: "Zetexa Global",
    role: "Product Designer",
    period: "Oct 2024 — Oct 2025",
    points: [
      "Designed web applications, SaaS dashboards, and an AI chatbot, contributing throughout the product design lifecycle from concept to developer handoff.",
      "Created responsive interfaces, interactive prototypes, and micro-interactions for multiple product experiences.",
      "Built and maintained reusable Figma components and design-system libraries to support consistent UI implementation.",
      "Produced wireframes, interaction flows, and UX documentation to communicate design requirements to development teams.",
    ],
  },
  {
    company: "Welkin Wits Technologies",
    role: "UI/UX Designer",
    period: "Jul 2024 — Oct 2024",
    points: [
      "Supported user research, prototyping, and interaction design for client-facing digital products.",
      "Improved visual consistency and hierarchy by establishing and applying reusable design standards.",
      "Participated in usability testing and prototype walkthroughs, incorporating user feedback into design iterations.",
    ],
  },
  {
    company: "Penaqure",
    role: "UI/UX Designer",
    period: "Jan 2024 — Jul 2024",
    points: [
      "Designed 20+ mobile applications, websites, and SaaS dashboards for clients across e-commerce, healthcare, and fintech.",
      "Translated client requirements and research findings into user flows, wireframes, and interface designs.",
      "Managed design projects from initial briefs through prototyping, feedback iterations, and final handoff.",
    ],
  },
  {
    company: "English Plus",
    role: "Graphic Designer",
    period: "Jul 2022 — Oct 2022",
    points: [
      "Created promotional materials, illustrations, and visual learning resources.",
      "Collaborated with teachers to develop engaging classroom content.",
    ],
  },
];

export const education = [
  {
    school: "Designboat UI UX School, Bangalore",
    degree: "Certificate — UX & UI Design",
    period: "Aug 2023 — Jan 2024",
    text: "User research, wireframing, prototyping and usability testing, with hands-on work in Figma and Adobe XD.",
  },
  {
    school: "JDT Islam College of Arts and Science, Kozhikode",
    degree: "BA — Multimedia",
    period: "Jun 2019 — May 2022",
    text: "Graphic design, video production and animation — a foundation in visual communication and digital content.",
  },
];

export type Project = {
  slug: string;
  title: string;
  category: string;
  image: string;
  href: string;
  shape: "landscape" | "portrait";
};

// Crompton and Foodity have no gallery link yet, so they open the Behance profile.
const behance = "https://www.behance.net/fawazmuhammed";
const gallery = (path: string) => `https://www.behance.net/gallery/${path}`;
const g = (n: number) => `/images/projects/thumb-${n}.webp`;

export const projects: Project[] = [
  { slug: "real-estate", title: "Real Estate", category: "Mobile App / UI/UX", image: g(2), href: gallery("208362301/Real-Estate-Mobile-App-UI-Design"), shape: "landscape" },
  { slug: "online-meeting", title: "Online Meeting App", category: "Product Design", image: g(4), href: gallery("197799701/Web-app-presentation-Online-meeting-app"), shape: "portrait" },
  { slug: "fitness", title: "Fitness Mobile App", category: "Mobile Application", image: g(1), href: gallery("197803239/Fitness-Mobile-App-UI-Design"), shape: "landscape" },
  { slug: "crompton", title: "Crompton", category: "Website / UI Design", image: g(3), href: behance, shape: "portrait" },
  { slug: "foodity", title: "Foodity", category: "Food Delivery App", image: g(8), href: behance, shape: "landscape" },
  { slug: "blend-case-study", title: "Blend", category: "UI/UX Case Study", image: g(7), href: gallery("186512899/UX-Case-Study-E-commerce-app"), shape: "portrait" },
  { slug: "blend-mobile", title: "Blend", category: "Mobile Application", image: g(6), href: gallery("186512325/iOS-presentation-E-commerce-app"), shape: "landscape" },
  { slug: "blend-web", title: "Blend", category: "Web Application", image: g(5), href: gallery("186479843/Website-presentation-E-commerce-app"), shape: "portrait" },
];
