export interface PersonalInfoData {
  name: string;
  title: string;
  email: string;
  phone: string;
  location: string;
  portfolio: string;
  linkedin: string;
  targetIndustry: string;
  summary: string;
}

export interface ExperienceItem {
  id: string;
  company: string;
  position: string;
  duration: string;
  location?: string;
  description: string;
}

export interface EducationItem {
  id: string;
  institution: string;
  degree: string;
  year: string;
  details: string;
}

export interface ProjectItem {
  id: string;
  name: string;
  technologies: string;
  link: string;
  description: string;
}

export interface CertificationItem {
  id: string;
  name: string;
  issuer: string;
  year: string;
}

export interface CustomEntryItem {
  id: string;
  heading: string;
  subheading: string;
  date: string;
  description: string;
}

export interface CustomSection {
  id: string; // e.g. "custom_123456"
  title: string;
  items: CustomEntryItem[];
}

export interface SkillsData {
  technical: string[];
  languages: string[];
}

export type BuiltinSectionId =
  | "summary"
  | "experience"
  | "projects"
  | "education"
  | "skills_certification";

export type ResumeSectionId = BuiltinSectionId | `custom_${string}`;

export type EditorTabId =
  | "personal"
  | "experience"
  | "education"
  | "skills_certification"
  | "projects"
  | "ai-enhancement"
  | `custom_${string}`;

export type ResumeTemplateId = "classic" | "modern" | "minimal";

export type AccentColorId = "blue" | "emerald" | "slate" | "violet" | "rose";

export interface ResumeStyleConfig {
  template: ResumeTemplateId;
  accent: AccentColorId;
}

export interface ResumeData {
  personal: PersonalInfoData;
  experience: ExperienceItem[];
  education: EducationItem[];
  skills: SkillsData;
  certifications: CertificationItem[];
  projects: ProjectItem[];
  customSections: CustomSection[];
  sectionOrder: ResumeSectionId[];
  hiddenSections: ResumeSectionId[];
  style: ResumeStyleConfig;
}

export interface EnhancementResult {
  improvements_made: string[];
  suggestions: string[];
  word_count: {
    original: number;
    enhanced: number;
  };
  readability_score: {
    original: number;
    enhanced: number;
  };
  type: "summary" | "experience" | "project" | "full";
  label?: string;
  timestamp: string;
}

export const DEFAULT_SECTION_ORDER: ResumeSectionId[] = [
  "summary",
  "experience",
  "projects",
  "education",
  "skills_certification",
];

export const ACCENT_PRESETS: Record<
  AccentColorId,
  {
    label: string;
    primaryText: string;
    primaryHex: string;
    borderHex: string;
    badgeBgHex: string;
    badgeTextHex: string;
    swatchClass: string;
  }
> = {
  blue: {
    label: "Cobalt",
    primaryText: "#2563eb",
    primaryHex: "#2563eb",
    borderHex: "#bfdbfe",
    badgeBgHex: "#eff6ff",
    badgeTextHex: "#1d4ed8",
    swatchClass: "bg-blue-600",
  },
  emerald: {
    label: "Emerald",
    primaryText: "#059669",
    primaryHex: "#059669",
    borderHex: "#a7f3d0",
    badgeBgHex: "#ecfdf5",
    badgeTextHex: "#047857",
    swatchClass: "bg-emerald-600",
  },
  slate: {
    label: "Charcoal",
    primaryText: "#1f2937",
    primaryHex: "#1f2937",
    borderHex: "#d1d5db",
    badgeBgHex: "#f3f4f6",
    badgeTextHex: "#111827",
    swatchClass: "bg-slate-800",
  },
  violet: {
    label: "Indigo",
    primaryText: "#4f46e5",
    primaryHex: "#4f46e5",
    borderHex: "#c7d2fe",
    badgeBgHex: "#eef2ff",
    badgeTextHex: "#4338ca",
    swatchClass: "bg-indigo-600",
  },
  rose: {
    label: "Crimson",
    primaryText: "#be123c",
    primaryHex: "#be123c",
    borderHex: "#fecdd3",
    badgeBgHex: "#fff1f2",
    badgeTextHex: "#9f1239",
    swatchClass: "bg-rose-600",
  },
};

export const TEMPLATE_OPTIONS: Array<{
  id: ResumeTemplateId;
  name: string;
  description: string;
}> = [
  {
    id: "classic",
    name: "Classic ATS",
    description: "Centered header, crisp rules, top ATS readability",
  },
  {
    id: "modern",
    name: "Modern Accent",
    description: "Left-aligned header with subtle accent sidebar & badges",
  },
  {
    id: "minimal",
    name: "Minimal Executive",
    description: "Editorial typography, generous whitespace, clean hierarchy",
  },
];

export function createItemId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 7)}`;
}

export function createEmptyResume(): ResumeData {
  return {
    personal: {
      name: "",
      title: "",
      email: "",
      phone: "",
      location: "",
      portfolio: "",
      linkedin: "",
      targetIndustry: "",
      summary: "",
    },
    experience: [],
    education: [],
    skills: {
      technical: [],
      languages: [],
    },
    certifications: [],
    projects: [],
    customSections: [],
    sectionOrder: [...DEFAULT_SECTION_ORDER],
    hiddenSections: [],
    style: {
      template: "classic",
      accent: "blue",
    },
  };
}

export const SAMPLE_RESUME: ResumeData = {
  personal: {
    name: "Alex Rivera",
    title: "Senior Full-Stack Software Engineer",
    email: "alex.rivera@example.com",
    phone: "+1 (415) 555-0198",
    location: "San Francisco, CA",
    portfolio: "https://alexrivera.dev",
    linkedin: "https://linkedin.com/in/alexrivera",
    targetIndustry: "SaaS & Developer Tools",
    summary:
      "Full-stack software engineer with 6+ years of experience architecting high-throughput web applications and real-time collaborative platforms using TypeScript, React, Next.js, and Node.js. Proven track record of cutting p95 API latency by 45% and mentoring cross-functional engineering squads.",
  },
  experience: [
    {
      id: "exp_sample_1",
      company: "Nimbus Cloud Systems",
      position: "Senior Software Engineer",
      duration: "Mar 2022 – Present",
      location: "San Francisco, CA",
      description:
        "• Architected a real-time collaborative workspace used by 85,000+ monthly active users, improving sync reliability to 99.98%.\n• Led migration from legacy REST endpoints to edge-cached GraphQL & Next.js App Router, reducing p95 latency from 620ms to 180ms.\n• Mentored 4 mid-level engineers and established automated CI quality gates that cut production regressions by 38%.",
    },
    {
      id: "exp_sample_2",
      company: "PulseMetrics Inc.",
      position: "Software Engineer",
      duration: "Jun 2019 – Feb 2022",
      location: "Austin, TX",
      description:
        "• Built interactive analytics dashboards in React and TypeScript processing 12M+ daily telemetry events.\n• Designed a modular design-system library adopted across 5 internal products, accelerating feature delivery by 30%.",
    },
  ],
  education: [
    {
      id: "edu_sample_1",
      institution: "University of Texas at Austin",
      degree: "B.S. in Computer Science",
      year: "2015 – 2019",
      details:
        "GPA: 3.85/4.0 · Dean's Honor List · Relevant Coursework: Distributed Systems, Algorithms, Database Management",
    },
  ],
  skills: {
    technical: [
      "TypeScript",
      "React",
      "Next.js",
      "Node.js",
      "PostgreSQL",
      "Convex",
      "Tailwind CSS",
      "Docker",
      "AWS",
      "System Design",
    ],
    languages: ["English (Native)", "Spanish (Conversational)"],
  },
  certifications: [
    {
      id: "cert_sample_1",
      name: "AWS Certified Solutions Architect – Associate",
      issuer: "Amazon Web Services",
      year: "2023",
    },
  ],
  projects: [
    {
      id: "proj_sample_1",
      name: "Interviewly — Collaborative Tech Interview Platform",
      technologies: "Next.js, TypeScript, Convex, Stream Video, Gemini AI",
      link: "https://github.com/alexrivera/interviewly",
      description:
        "• Engineered live synchronized coding rooms, HD video interviews, and private interviewer scorecards with zero custom WebSocket infrastructure.\n• Integrated structured AI study plans, adaptive quizzes, and automated resume ATS coaching.",
    },
  ],
  customSections: [
    {
      id: "custom_sample_awards",
      title: "Awards & Leadership",
      items: [
        {
          id: "cust_item_1",
          heading: "Engineering Excellence Award",
          subheading: "Nimbus Cloud Systems",
          date: "2024",
          description:
            "Recognized among top 5% of engineers for zero-downtime database migration and mentorship impact.",
        },
      ],
    },
  ],
  sectionOrder: [
    "summary",
    "experience",
    "projects",
    "education",
    "skills_certification",
    "custom_sample_awards",
  ],
  hiddenSections: [],
  style: {
    template: "classic",
    accent: "blue",
  },
};
