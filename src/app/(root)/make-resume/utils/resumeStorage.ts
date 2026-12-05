import {
  ACCENT_PRESETS,
  AccentColorId,
  createEmptyResume,
  createItemId,
  CustomSection,
  DEFAULT_SECTION_ORDER,
  ResumeData,
  ResumeSectionId,
  ResumeTemplateId,
} from "../types";

export const RESUME_STORAGE_KEY = "resume";

const VALID_TEMPLATES: ResumeTemplateId[] = ["classic", "modern", "minimal"];

/**
 * Safely normalizes any saved draft (including legacy drafts from the old
 * ResumeBuilder) into the current modular ResumeData structure.
 */
export function normalizeResumeData(raw: unknown): ResumeData {
  const base = createEmptyResume();
  if (!raw || typeof raw !== "object") return base;
  const data = raw as Record<string, unknown>;

  const rawPersonal =
    data.personal && typeof data.personal === "object"
      ? (data.personal as Record<string, unknown>)
      : {};

  const personal = {
    name: typeof rawPersonal.name === "string" ? rawPersonal.name : "",
    title: typeof rawPersonal.title === "string" ? rawPersonal.title : "",
    email: typeof rawPersonal.email === "string" ? rawPersonal.email : "",
    phone: typeof rawPersonal.phone === "string" ? rawPersonal.phone : "",
    location:
      typeof rawPersonal.location === "string" ? rawPersonal.location : "",
    portfolio:
      typeof rawPersonal.portfolio === "string" ? rawPersonal.portfolio : "",
    linkedin:
      typeof rawPersonal.linkedin === "string" ? rawPersonal.linkedin : "",
    targetIndustry:
      typeof rawPersonal.targetIndustry === "string"
        ? rawPersonal.targetIndustry
        : "",
    summary: typeof rawPersonal.summary === "string" ? rawPersonal.summary : "",
  };

  const experience = Array.isArray(data.experience)
    ? data.experience.map((item) => {
        const obj = (item && typeof item === "object" ? item : {}) as Record<
          string,
          unknown
        >;
        return {
          id:
            typeof obj.id === "string" && obj.id
              ? obj.id
              : createItemId("exp"),
          company: typeof obj.company === "string" ? obj.company : "",
          position: typeof obj.position === "string" ? obj.position : "",
          duration: typeof obj.duration === "string" ? obj.duration : "",
          location: typeof obj.location === "string" ? obj.location : "",
          description:
            typeof obj.description === "string" ? obj.description : "",
        };
      })
    : [];

  const education = Array.isArray(data.education)
    ? data.education.map((item) => {
        const obj = (item && typeof item === "object" ? item : {}) as Record<
          string,
          unknown
        >;
        return {
          id:
            typeof obj.id === "string" && obj.id
              ? obj.id
              : createItemId("edu"),
          institution:
            typeof obj.institution === "string" ? obj.institution : "",
          degree: typeof obj.degree === "string" ? obj.degree : "",
          year: typeof obj.year === "string" ? obj.year : "",
          details: typeof obj.details === "string" ? obj.details : "",
        };
      })
    : [];

  const projects = Array.isArray(data.projects)
    ? data.projects.map((item) => {
        const obj = (item && typeof item === "object" ? item : {}) as Record<
          string,
          unknown
        >;
        return {
          id:
            typeof obj.id === "string" && obj.id
              ? obj.id
              : createItemId("proj"),
          name: typeof obj.name === "string" ? obj.name : "",
          technologies:
            typeof obj.technologies === "string" ? obj.technologies : "",
          link: typeof obj.link === "string" ? obj.link : "",
          description:
            typeof obj.description === "string" ? obj.description : "",
        };
      })
    : [];

  const certifications = Array.isArray(data.certifications)
    ? data.certifications.map((item) => {
        const obj = (item && typeof item === "object" ? item : {}) as Record<
          string,
          unknown
        >;
        return {
          id:
            typeof obj.id === "string" && obj.id
              ? obj.id
              : createItemId("cert"),
          name: typeof obj.name === "string" ? obj.name : "",
          issuer: typeof obj.issuer === "string" ? obj.issuer : "",
          year: typeof obj.year === "string" ? obj.year : "",
        };
      })
    : [];

  const rawSkills =
    data.skills && typeof data.skills === "object"
      ? (data.skills as Record<string, unknown>)
      : {};
  const skills = {
    technical: Array.isArray(rawSkills.technical)
      ? rawSkills.technical.filter((s): s is string => typeof s === "string")
      : [],
    languages: Array.isArray(rawSkills.languages)
      ? rawSkills.languages.filter((s): s is string => typeof s === "string")
      : [],
  };

  const customSections: CustomSection[] = Array.isArray(data.customSections)
    ? data.customSections
        .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === "object"))
        .map((s) => ({
          id:
            typeof s.id === "string" && s.id.startsWith("custom_")
              ? s.id
              : createItemId("custom"),
          title: typeof s.title === "string" && s.title.trim() ? s.title : "Custom Section",
          items: Array.isArray(s.items)
            ? s.items.map((item) => {
                const obj = (
                  item && typeof item === "object" ? item : {}
                ) as Record<string, unknown>;
                return {
                  id:
                    typeof obj.id === "string" && obj.id
                      ? obj.id
                      : createItemId("citem"),
                  heading: typeof obj.heading === "string" ? obj.heading : "",
                  subheading:
                    typeof obj.subheading === "string" ? obj.subheading : "",
                  date: typeof obj.date === "string" ? obj.date : "",
                  description:
                    typeof obj.description === "string" ? obj.description : "",
                };
              })
            : [],
        }))
    : [];

  const validCustomIds = new Set(customSections.map((c) => c.id));
  const rawOrder = Array.isArray(data.sectionOrder)
    ? (data.sectionOrder.filter(
        (id): id is ResumeSectionId =>
          typeof id === "string" &&
          (DEFAULT_SECTION_ORDER.includes(id as ResumeSectionId) ||
            validCustomIds.has(id)),
      ) as ResumeSectionId[])
    : [];

  const mergedOrder: ResumeSectionId[] = [...rawOrder];
  for (const builtinId of DEFAULT_SECTION_ORDER) {
    if (!mergedOrder.includes(builtinId)) mergedOrder.push(builtinId);
  }
  for (const custom of customSections) {
    if (!mergedOrder.includes(custom.id as ResumeSectionId)) {
      mergedOrder.push(custom.id as ResumeSectionId);
    }
  }

  const hiddenSections = Array.isArray(data.hiddenSections)
    ? (data.hiddenSections.filter(
        (id): id is ResumeSectionId =>
          typeof id === "string" && mergedOrder.includes(id as ResumeSectionId),
      ) as ResumeSectionId[])
    : [];

  const rawStyle =
    data.style && typeof data.style === "object"
      ? (data.style as Record<string, unknown>)
      : {};
  const template: ResumeTemplateId = VALID_TEMPLATES.includes(
    rawStyle.template as ResumeTemplateId,
  )
    ? (rawStyle.template as ResumeTemplateId)
    : "classic";
  const accent: AccentColorId =
    typeof rawStyle.accent === "string" && rawStyle.accent in ACCENT_PRESETS
      ? (rawStyle.accent as AccentColorId)
      : "blue";

  return {
    personal,
    experience,
    education,
    skills,
    certifications,
    projects,
    customSections,
    sectionOrder: mergedOrder,
    hiddenSections,
    style: { template, accent },
  };
}

export function loadResumeFromStorage(): ResumeData | null {
  if (typeof window === "undefined") return null;
  const saved = window.localStorage.getItem(RESUME_STORAGE_KEY);
  if (!saved) return null;
  try {
    return normalizeResumeData(JSON.parse(saved));
  } catch {
    window.localStorage.removeItem(RESUME_STORAGE_KEY);
    return null;
  }
}

export function saveResumeToStorage(data: ResumeData): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(RESUME_STORAGE_KEY, JSON.stringify(data));
}

export function calculateCompleteness(data: ResumeData): {
  score: number;
  completedCount: number;
  totalCount: number;
} {
  const checks = [
    Boolean(data.personal.name.trim()),
    Boolean(data.personal.title.trim()),
    Boolean(data.personal.email.trim() || data.personal.phone.trim()),
    Boolean(data.personal.summary.trim().length >= 20),
    data.experience.some((e) => e.company.trim() || e.position.trim()),
    data.education.some((e) => e.institution.trim() || e.degree.trim()),
    data.skills.technical.length > 0,
    data.projects.some((p) => p.name.trim()),
  ];
  const completedCount = checks.filter(Boolean).length;
  return {
    score: Math.round((completedCount / checks.length) * 100),
    completedCount,
    totalCount: checks.length,
  };
}

export function exportResumeJson(data: ResumeData): void {
  const fileBase = data.personal.name.trim().replace(/\s+/g, "_") || "My";
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${fileBase}_Resume_Data.json`;
  a.click();
  URL.revokeObjectURL(url);
}
