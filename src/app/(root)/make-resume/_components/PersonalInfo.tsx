"use client";

import React from "react";
import {
  Briefcase,
  Building2,
  Globe,
  Linkedin,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Sparkles,
  User,
} from "lucide-react";
import { PersonalInfoData } from "../types";
import { FieldInput, FieldTextarea, SectionHeader } from "./FormPrimitives";

interface PersonalInfoProps {
  personal: PersonalInfoData;
  onChange: <K extends keyof PersonalInfoData>(
    field: K,
    value: PersonalInfoData[K],
  ) => void;
  enhanceSummary: () => void;
  isEnhancing: boolean;
}

const PersonalInfo = ({
  personal,
  onChange,
  enhanceSummary,
  isEnhancing,
}: PersonalInfoProps) => (
  <div className="space-y-6">
    <SectionHeader
      title="Personal Information"
      description="Contact details and headline shown at the top of your resume."
    />

    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <FieldInput
        label="Full Name"
        icon={<User className="w-3.5 h-3.5" />}
        value={personal.name}
        onChange={(v) => onChange("name", v)}
        placeholder="Alex Rivera"
      />
      <FieldInput
        label="Professional Title"
        icon={<Briefcase className="w-3.5 h-3.5" />}
        value={personal.title}
        onChange={(v) => onChange("title", v)}
        placeholder="Senior Full-Stack Engineer"
      />
      <FieldInput
        label="Email"
        type="email"
        icon={<Mail className="w-3.5 h-3.5" />}
        value={personal.email}
        onChange={(v) => onChange("email", v)}
        placeholder="alex.rivera@email.com"
      />
      <FieldInput
        label="Phone"
        type="tel"
        icon={<Phone className="w-3.5 h-3.5" />}
        value={personal.phone}
        onChange={(v) => onChange("phone", v)}
        placeholder="+1 (555) 123-4567"
      />
      <FieldInput
        label="Location"
        icon={<MapPin className="w-3.5 h-3.5" />}
        value={personal.location}
        onChange={(v) => onChange("location", v)}
        placeholder="San Francisco, CA"
      />
      <FieldInput
        label="Target Industry (for AI)"
        icon={<Building2 className="w-3.5 h-3.5" />}
        value={personal.targetIndustry}
        onChange={(v) => onChange("targetIndustry", v)}
        placeholder="SaaS, FinTech, AI Infrastructure"
      />
      <FieldInput
        label="Portfolio / GitHub"
        icon={<Globe className="w-3.5 h-3.5" />}
        value={personal.portfolio}
        onChange={(v) => onChange("portfolio", v)}
        placeholder="https://alexrivera.dev"
      />
      <FieldInput
        label="LinkedIn Profile"
        icon={<Linkedin className="w-3.5 h-3.5" />}
        value={personal.linkedin}
        onChange={(v) => onChange("linkedin", v)}
        placeholder="https://linkedin.com/in/alexrivera"
      />
    </div>

    <FieldTextarea
      label="Professional Summary"
      value={personal.summary}
      onChange={(v) => onChange("summary", v)}
      placeholder="Write 2-4 impactful sentences highlighting your years of experience, core stack, and measurable impact..."
      rows={4}
      helperText="Tip: Mention your target role and 1–2 quantifiable achievements."
      headerAction={
        <button
          type="button"
          onClick={enhanceSummary}
          disabled={isEnhancing}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600/10 hover:bg-blue-600 text-blue-600 dark:text-blue-400 hover:text-white border border-blue-500/30 px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-50"
        >
          {isEnhancing ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Sparkles className="w-3.5 h-3.5" />
          )}
          {isEnhancing ? "Enhancing..." : "Enhance with AI"}
        </button>
      }
    />
  </div>
);

export default PersonalInfo;
