"use client";

import React from "react";
import { Globe, Linkedin, Mail, MapPin, Phone } from "lucide-react";
import {
  ACCENT_PRESETS,
  CustomSection,
  ResumeData,
  ResumeSectionId,
} from "../types";

interface ResumeDocumentProps {
  formData: ResumeData;
  id?: string;
}

function cleanDisplayUrl(url: string): string {
  return url.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");
}

function normalizeHref(url: string): string {
  if (/^https?:\/\//i.test(url)) return url;
  return `https://${url}`;
}

/**
 * Renders multiline descriptions cleanly: lines starting with •, -, or * become
 * crisp hanging-indent bullet items; plain paragraphs preserve line breaks.
 */
function FormattedDescription({ text }: { text: string }) {
  const lines = text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) return null;

  const isBulletList = lines.some((l) => /^([•\-*])\s+/.test(l));

  if (!isBulletList && lines.length === 1) {
    return (
      <p className="text-[12.5px] leading-[1.55] text-gray-700 whitespace-pre-line">
        {lines[0]}
      </p>
    );
  }

  return (
    <ul className="space-y-1 text-[12.5px] leading-[1.5] text-gray-700 list-disc pl-4">
      {lines.map((line, i) => (
        <li key={i} className="pl-0.5">
          {line.replace(/^([•\-*])\s*/, "")}
        </li>
      ))}
    </ul>
  );
}

export default function ResumeDocument({
  formData,
  id,
}: ResumeDocumentProps) {
  const { personal, experience, education, projects, skills, certifications, customSections, sectionOrder, hiddenSections, style } =
    formData;
  const accent = ACCENT_PRESETS[style.accent] || ACCENT_PRESETS.blue;
  const template = style.template || "classic";

  const hiddenSet = new Set(hiddenSections);

  const hasAnyContent =
    Boolean(personal.name.trim()) ||
    Boolean(personal.title.trim()) ||
    Boolean(personal.summary.trim()) ||
    experience.length > 0 ||
    education.length > 0 ||
    projects.length > 0 ||
    skills.technical.length > 0 ||
    skills.languages.length > 0 ||
    certifications.length > 0 ||
    customSections.some((c) => c.items.length > 0);

  const sectionHeadingStyle = (): React.CSSProperties => {
    if (template === "minimal") {
      return {
        color: "#111827",
        borderBottomColor: "#e5e7eb",
      };
    }
    return {
      color: template === "modern" ? accent.primaryHex : "#111827",
      borderBottomColor: template === "modern" ? accent.borderHex : "#d1d5db",
    };
  };

  const SectionTitle = ({ children }: { children: React.ReactNode }) => (
    <h2
      className={`text-[11.5px] font-bold uppercase tracking-[0.14em] pb-1.5 mb-3 ${
        template === "minimal" ? "border-b" : "border-b-2"
      }`}
      style={sectionHeadingStyle()}
    >
      {children}
    </h2>
  );

  const renderSection = (sectionId: ResumeSectionId) => {
    if (hiddenSet.has(sectionId)) return null;

    switch (sectionId) {
      case "summary": {
        if (!personal.summary.trim()) return null;
        return (
          <section key="summary" className="mb-5">
            <SectionTitle>Professional Summary</SectionTitle>
            <p className="text-[12.5px] leading-[1.6] text-gray-700 whitespace-pre-line">
              {personal.summary}
            </p>
          </section>
        );
      }

      case "experience": {
        const populated = experience.filter(
          (e) =>
            e.company.trim() ||
            e.position.trim() ||
            e.duration.trim() ||
            e.description.trim(),
        );
        if (populated.length === 0) return null;
        return (
          <section key="experience" className="mb-5">
            <SectionTitle>Experience</SectionTitle>
            <div className="space-y-4">
              {populated.map((exp) => (
                <div key={exp.id}>
                  <div className="flex justify-between items-baseline gap-3 flex-wrap">
                    <h3 className="text-[13.5px] font-bold text-gray-900">
                      {exp.position || "Role"}
                    </h3>
                    {exp.duration && (
                      <span className="text-[11.5px] font-medium text-gray-500">
                        {exp.duration}
                      </span>
                    )}
                  </div>
                  {(exp.company || exp.location) && (
                    <div className="flex justify-between items-baseline gap-2 flex-wrap mb-1.5">
                      <p
                        className="text-[12.5px] font-semibold"
                        style={{ color: accent.primaryHex }}
                      >
                        {exp.company}
                      </p>
                      {exp.location && (
                        <span className="text-[11px] text-gray-500">
                          {exp.location}
                        </span>
                      )}
                    </div>
                  )}
                  {exp.description && (
                    <FormattedDescription text={exp.description} />
                  )}
                </div>
              ))}
            </div>
          </section>
        );
      }

      case "projects": {
        const populated = projects.filter(
          (p) =>
            p.name.trim() ||
            p.technologies.trim() ||
            p.description.trim() ||
            p.link.trim(),
        );
        if (populated.length === 0) return null;
        return (
          <section key="projects" className="mb-5">
            <SectionTitle>Projects</SectionTitle>
            <div className="space-y-3.5">
              {populated.map((proj) => (
                <div key={proj.id}>
                  <div className="flex justify-between items-baseline gap-3 flex-wrap">
                    <h3 className="text-[13.5px] font-bold text-gray-900">
                      {proj.name || "Project"}
                    </h3>
                    {proj.link && (
                      <a
                        href={normalizeHref(proj.link)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] underline"
                        style={{ color: accent.primaryHex }}
                      >
                        {cleanDisplayUrl(proj.link)}
                      </a>
                    )}
                  </div>
                  {proj.technologies && (
                    <p className="text-[11.5px] font-medium text-gray-500 mb-1">
                      {proj.technologies}
                    </p>
                  )}
                  {proj.description && (
                    <FormattedDescription text={proj.description} />
                  )}
                </div>
              ))}
            </div>
          </section>
        );
      }

      case "education": {
        const populated = education.filter(
          (e) =>
            e.institution.trim() ||
            e.degree.trim() ||
            e.year.trim() ||
            e.details.trim(),
        );
        if (populated.length === 0) return null;
        return (
          <section key="education" className="mb-5">
            <SectionTitle>Education</SectionTitle>
            <div className="space-y-3">
              {populated.map((edu) => (
                <div key={edu.id}>
                  <div className="flex justify-between items-baseline gap-3 flex-wrap">
                    <h3 className="text-[13px] font-bold text-gray-900">
                      {edu.degree || "Degree"}
                    </h3>
                    {edu.year && (
                      <span className="text-[11.5px] font-medium text-gray-500">
                        {edu.year}
                      </span>
                    )}
                  </div>
                  {edu.institution && (
                    <p
                      className="text-[12.5px] font-semibold"
                      style={{ color: accent.primaryHex }}
                    >
                      {edu.institution}
                    </p>
                  )}
                  {edu.details && (
                    <p className="text-[12px] text-gray-600 mt-0.5 whitespace-pre-line">
                      {edu.details}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>
        );
      }

      case "skills_certification": {
        const populatedCerts = certifications.filter((c) => c.name.trim());
        const hasSkills =
          skills.technical.length > 0 ||
          skills.languages.length > 0 ||
          populatedCerts.length > 0;
        if (!hasSkills) return null;

        return (
          <section key="skills_certification" className="mb-5">
            <SectionTitle>Skills & Certifications</SectionTitle>
            <div className="space-y-2.5">
              {skills.technical.length > 0 && (
                <div>
                  <span className="text-[11.5px] font-bold text-gray-900 mr-2">
                    Technical:
                  </span>
                  {template === "modern" ? (
                    <div className="flex flex-wrap gap-1.5 mt-1.5">
                      {skills.technical.map((skill, idx) => (
                        <span
                          key={`${skill}-${idx}`}
                          className="px-2 py-0.5 rounded text-[11px] font-medium"
                          style={{
                            backgroundColor: accent.badgeBgHex,
                            color: accent.badgeTextHex,
                          }}
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="text-[12px] text-gray-700">
                      {skills.technical.join(" · ")}
                    </span>
                  )}
                </div>
              )}

              {skills.languages.length > 0 && (
                <div>
                  <span className="text-[11.5px] font-bold text-gray-900 mr-2">
                    Languages:
                  </span>
                  <span className="text-[12px] text-gray-700">
                    {skills.languages.join(" · ")}
                  </span>
                </div>
              )}

              {populatedCerts.length > 0 && (
                <div>
                  <span className="text-[11.5px] font-bold text-gray-900 mr-2">
                    Certifications:
                  </span>
                  <span className="text-[12px] text-gray-700">
                    {populatedCerts
                      .map((c) =>
                        [
                          c.name,
                          c.issuer ? `(${c.issuer})` : "",
                          c.year ? c.year : "",
                        ]
                          .filter(Boolean)
                          .join(" "),
                      )
                      .join(" · ")}
                  </span>
                </div>
              )}
            </div>
          </section>
        );
      }

      default: {
        const custom: CustomSection | undefined = customSections.find(
          (c) => c.id === sectionId,
        );
        if (!custom) return null;
        const populated = custom.items.filter(
          (item) =>
            item.heading.trim() ||
            item.subheading.trim() ||
            item.description.trim(),
        );
        if (populated.length === 0) return null;
        return (
          <section key={custom.id} className="mb-5">
            <SectionTitle>{custom.title || "Additional"}</SectionTitle>
            <div className="space-y-3">
              {populated.map((item) => (
                <div key={item.id}>
                  <div className="flex justify-between items-baseline gap-3 flex-wrap">
                    <h3 className="text-[13px] font-bold text-gray-900">
                      {item.heading}
                    </h3>
                    {item.date && (
                      <span className="text-[11.5px] font-medium text-gray-500">
                        {item.date}
                      </span>
                    )}
                  </div>
                  {item.subheading && (
                    <p
                      className="text-[12px] font-semibold mb-1"
                      style={{ color: accent.primaryHex }}
                    >
                      {item.subheading}
                    </p>
                  )}
                  {item.description && (
                    <FormattedDescription text={item.description} />
                  )}
                </div>
              ))}
            </div>
          </section>
        );
      }
    }
  };

  return (
    <div
      id={id}
      className="bg-white text-gray-900 w-full min-h-[760px] p-8 sm:p-10 font-sans antialiased"
      style={{
        borderTop:
          template === "modern" ? `6px solid ${accent.primaryHex}` : undefined,
      }}
    >
      {!hasAnyContent ? (
        <div className="h-[680px] flex flex-col items-center justify-center text-center text-gray-400 px-6">
          <p className="text-base font-semibold text-gray-600">
            Your live resume preview appears here
          </p>
          <p className="text-xs text-gray-400 mt-1 max-w-xs">
            Start typing in any section on the left, or click{" "}
            <span className="font-semibold text-gray-600">Load Sample</span> to
            explore a complete template.
          </p>
        </div>
      ) : (
        <>
          {/* Header */}
          <header
            className={`mb-6 pb-5 border-b border-gray-200 ${
              template === "classic" ? "text-center" : "text-left"
            }`}
          >
            <h1
              className={`font-bold tracking-tight text-gray-900 ${
                template === "minimal" ? "text-3xl font-semibold" : "text-3xl"
              }`}
            >
              {personal.name || "Your Name"}
            </h1>
            {personal.title && (
              <p
                className="text-base font-medium mt-1"
                style={{ color: accent.primaryHex }}
              >
                {personal.title}
              </p>
            )}

            <div
              className={`flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-3 text-[11.5px] text-gray-600 ${
                template === "classic" ? "justify-center" : "justify-start"
              }`}
            >
              {personal.email && (
                <span className="inline-flex items-center gap-1">
                  <Mail className="w-3 h-3 shrink-0" />
                  {personal.email}
                </span>
              )}
              {personal.phone && (
                <span className="inline-flex items-center gap-1">
                  <Phone className="w-3 h-3 shrink-0" />
                  {personal.phone}
                </span>
              )}
              {personal.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3 shrink-0" />
                  {personal.location}
                </span>
              )}
              {personal.portfolio && (
                <a
                  href={normalizeHref(personal.portfolio)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 hover:underline"
                  style={{ color: accent.primaryHex }}
                >
                  <Globe className="w-3 h-3 shrink-0" />
                  {cleanDisplayUrl(personal.portfolio)}
                </a>
              )}
              {personal.linkedin && (
                <a
                  href={normalizeHref(personal.linkedin)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 hover:underline"
                  style={{ color: accent.primaryHex }}
                >
                  <Linkedin className="w-3 h-3 shrink-0" />
                  {cleanDisplayUrl(personal.linkedin)}
                </a>
              )}
            </div>
          </header>

          {/* Dynamic Ordered Sections */}
          <div>{sectionOrder.map((sectionId) => renderSection(sectionId))}</div>
        </>
      )}
    </div>
  );
}
