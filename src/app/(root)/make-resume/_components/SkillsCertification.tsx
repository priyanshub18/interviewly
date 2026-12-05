"use client";

import React from "react";
import { Award, Briefcase, Calendar } from "lucide-react";
import { CertificationItem, createItemId, SkillsData } from "../types";
import {
  AddEntryButton,
  EntryCard,
  FieldInput,
  SectionHeader,
  TagInput,
} from "./FormPrimitives";

interface SkillsCertificationProps {
  skills: SkillsData;
  certifications: CertificationItem[];
  onAddSkills: (category: "technical" | "languages", rawInput: string) => void;
  onRemoveSkill: (category: "technical" | "languages", index: number) => void;
  onAddCertification: (item: CertificationItem) => void;
  onUpdateCertification: <F extends keyof CertificationItem>(
    index: number,
    field: F,
    value: CertificationItem[F],
  ) => void;
  onRemoveCertification: (index: number) => void;
  onMoveCertification: (index: number, direction: "up" | "down") => void;
}

const TECH_SUGGESTIONS = [
  "TypeScript",
  "React",
  "Next.js",
  "Node.js",
  "Python",
  "PostgreSQL",
  "AWS",
  "Docker",
  "GraphQL",
  "System Design",
  "Git",
  "Tailwind CSS",
];

const LANGUAGE_SUGGESTIONS = [
  "English (Native)",
  "English (Fluent)",
  "Hindi (Native)",
  "Spanish (Conversational)",
  "German (Intermediate)",
  "French (Intermediate)",
];

const SkillsCertification = ({
  skills,
  certifications,
  onAddSkills,
  onRemoveSkill,
  onAddCertification,
  onUpdateCertification,
  onRemoveCertification,
  onMoveCertification,
}: SkillsCertificationProps) => (
  <div className="space-y-6">
    <SectionHeader
      title="Skills & Certifications"
      description="Add core technologies, spoken languages, and verified credentials."
    />

    <TagInput
      title="Technical Skills"
      placeholder="Add skills (e.g. TypeScript, React, PostgreSQL)"
      tags={skills.technical}
      onAdd={(raw) => onAddSkills("technical", raw)}
      onRemove={(idx) => onRemoveSkill("technical", idx)}
      suggestions={TECH_SUGGESTIONS}
    />

    <TagInput
      title="Languages"
      placeholder="Add a language (e.g. English (Fluent))"
      tags={skills.languages}
      onAdd={(raw) => onAddSkills("languages", raw)}
      onRemove={(idx) => onRemoveSkill("languages", idx)}
      suggestions={LANGUAGE_SUGGESTIONS}
      badgeClassName="bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20"
    />

    <div className="space-y-4 pt-2">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-foreground">
            Certifications
          </h3>
          <p className="text-xs text-muted-foreground">
            Optional cloud, security, or professional credentials.
          </p>
        </div>
      </div>

      {certifications.map((cert, index) => (
        <EntryCard
          key={cert.id}
          title={cert.name || `Certification #${index + 1}`}
          subtitle={
            [cert.issuer, cert.year].filter(Boolean).join(" · ") || undefined
          }
          index={index}
          total={certifications.length}
          onMoveUp={() => onMoveCertification(index, "up")}
          onMoveDown={() => onMoveCertification(index, "down")}
          onDelete={() => onRemoveCertification(index)}
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <FieldInput
              label="Certification Name"
              icon={<Award className="w-3.5 h-3.5" />}
              value={cert.name}
              onChange={(v) => onUpdateCertification(index, "name", v)}
              placeholder="AWS Solutions Architect"
            />
            <FieldInput
              label="Issuer"
              icon={<Briefcase className="w-3.5 h-3.5" />}
              value={cert.issuer}
              onChange={(v) => onUpdateCertification(index, "issuer", v)}
              placeholder="Amazon Web Services"
            />
            <FieldInput
              label="Year"
              icon={<Calendar className="w-3.5 h-3.5" />}
              value={cert.year}
              onChange={(v) => onUpdateCertification(index, "year", v)}
              placeholder="2024"
            />
          </div>
        </EntryCard>
      ))}

      <AddEntryButton
        label="Add Certification"
        onClick={() =>
          onAddCertification({
            id: createItemId("cert"),
            name: "",
            issuer: "",
            year: "",
          })
        }
      />
    </div>
  </div>
);

export default SkillsCertification;
