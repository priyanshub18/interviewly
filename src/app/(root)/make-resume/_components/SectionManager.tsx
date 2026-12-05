"use client";

import React, { useState } from "react";
import {
  Briefcase,
  ChevronDown,
  ChevronUp,
  Code,
  Eye,
  EyeOff,
  FileText,
  FolderOpen,
  GraduationCap,
  Layers,
  Plus,
  Sparkles,
  Trash2,
  User,
} from "lucide-react";
import { EditorTabId, ResumeData, ResumeSectionId } from "../types";

interface SectionManagerProps {
  formData: ResumeData;
  activeTab: EditorTabId;
  setActiveTab: (tab: EditorTabId) => void;
  toggleSectionVisibility: (id: ResumeSectionId) => void;
  moveSectionOrder: (id: ResumeSectionId, direction: "up" | "down") => void;
  addCustomSection: (title: string) => void;
  removeCustomSection: (id: `custom_${string}`) => void;
}

const SECTION_META: Record<
  string,
  { label: string; tabId: EditorTabId; icon: React.ComponentType<{ className?: string }> }
> = {
  summary: { label: "Summary", tabId: "personal", icon: FileText },
  experience: { label: "Experience", tabId: "experience", icon: Briefcase },
  projects: { label: "Projects", tabId: "projects", icon: FolderOpen },
  education: { label: "Education", tabId: "education", icon: GraduationCap },
  skills_certification: {
    label: "Skills & Certs",
    tabId: "skills_certification",
    icon: Code,
  },
};

export default function SectionManager({
  formData,
  activeTab,
  setActiveTab,
  toggleSectionVisibility,
  moveSectionOrder,
  addCustomSection,
  removeCustomSection,
}: SectionManagerProps) {
  const [isAddingCustom, setIsAddingCustom] = useState(false);
  const [customTitle, setCustomTitle] = useState("");

  const getSectionBadge = (id: ResumeSectionId): string | null => {
    switch (id) {
      case "summary":
        return formData.personal.summary.trim() ? "✓" : null;
      case "experience":
        return formData.experience.length > 0
          ? String(formData.experience.length)
          : null;
      case "projects":
        return formData.projects.length > 0
          ? String(formData.projects.length)
          : null;
      case "education":
        return formData.education.length > 0
          ? String(formData.education.length)
          : null;
      case "skills_certification": {
        const count =
          formData.skills.technical.length +
          formData.skills.languages.length +
          formData.certifications.length;
        return count > 0 ? String(count) : null;
      }
      default: {
        const custom = formData.customSections.find((c) => c.id === id);
        return custom && custom.items.length > 0
          ? String(custom.items.length)
          : null;
      }
    }
  };

  const handleCreateCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customTitle.trim()) return;
    addCustomSection(customTitle);
    setCustomTitle("");
    setIsAddingCustom(false);
  };

  return (
    <aside className="rounded-2xl border border-border bg-card p-3 space-y-3">
      {/* Header / Personal Info (always pinned at top of resume) */}
      <div>
        <p className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Header & AI
        </p>
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => setActiveTab("personal")}
            className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
              activeTab === "personal"
                ? "bg-blue-600 text-white shadow-sm"
                : "text-foreground hover:bg-muted"
            }`}
          >
            <span className="flex items-center gap-2 truncate">
              <User className="w-4 h-4 shrink-0" />
              <span className="truncate">Personal & Header</span>
            </span>
            {formData.personal.name.trim() && (
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                  activeTab === "personal"
                    ? "bg-white/20 text-white"
                    : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                }`}
              >
                ✓
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("ai-enhancement")}
            className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
              activeTab === "ai-enhancement"
                ? "bg-blue-600 text-white shadow-sm"
                : "text-foreground hover:bg-muted"
            }`}
          >
            <span className="flex items-center gap-2 truncate">
              <Sparkles className="w-4 h-4 shrink-0" />
              <span className="truncate">AI Polish & ATS</span>
            </span>
            <span
              className={`text-[10px] px-1.5 py-0.5 rounded-full font-semibold ${
                activeTab === "ai-enhancement"
                  ? "bg-white/20 text-white"
                  : "bg-blue-500/15 text-blue-600 dark:text-blue-400"
              }`}
            >
              AI
            </span>
          </button>
        </div>
      </div>

      {/* Modular, Reorderable Resume Sections */}
      <div className="pt-2 border-t border-border">
        <div className="flex items-center justify-between px-2 pb-1.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Resume Sections
          </p>
          <span className="text-[10px] text-muted-foreground">Order & Show</span>
        </div>

        <div className="space-y-1">
          {formData.sectionOrder.map((sectionId, idx) => {
            const isCustom = sectionId.startsWith("custom_");
            const customSection = isCustom
              ? formData.customSections.find((c) => c.id === sectionId)
              : undefined;
            const meta = SECTION_META[sectionId];
            const label = isCustom
              ? customSection?.title || "Custom Section"
              : meta?.label || sectionId;
            const tabId: EditorTabId = isCustom
              ? (sectionId as `custom_${string}`)
              : meta?.tabId || "personal";
            const Icon = isCustom ? Layers : meta?.icon || FileText;
            const isHidden = formData.hiddenSections.includes(sectionId);
            const isSelected = activeTab === tabId && sectionId !== "summary";
            const badge = getSectionBadge(sectionId);

            return (
              <div
                key={sectionId}
                className={`group flex items-center gap-1 rounded-xl px-2 py-1.5 transition-colors ${
                  isSelected
                    ? "bg-blue-600/10 border border-blue-500/40"
                    : "hover:bg-muted/70 border border-transparent"
                } ${isHidden ? "opacity-55" : ""}`}
              >
                <button
                  type="button"
                  onClick={() => setActiveTab(tabId)}
                  className="flex-1 min-w-0 flex items-center gap-2 text-left py-0.5"
                >
                  <Icon
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isSelected
                        ? "text-blue-600 dark:text-blue-400"
                        : "text-muted-foreground"
                    }`}
                  />
                  <span
                    className={`text-xs font-medium truncate ${
                      isSelected
                        ? "text-blue-700 dark:text-blue-300"
                        : "text-foreground"
                    }`}
                  >
                    {label}
                  </span>
                  {badge && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground shrink-0">
                      {badge}
                    </span>
                  )}
                </button>

                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => moveSectionOrder(sectionId, "up")}
                    disabled={idx === 0}
                    title="Move section up on resume"
                    className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-background disabled:opacity-25 disabled:pointer-events-none"
                  >
                    <ChevronUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveSectionOrder(sectionId, "down")}
                    disabled={idx === formData.sectionOrder.length - 1}
                    title="Move section down on resume"
                    className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-background disabled:opacity-25 disabled:pointer-events-none"
                  >
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleSectionVisibility(sectionId)}
                    title={isHidden ? "Show section on resume" : "Hide section on resume"}
                    className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-background"
                  >
                    {isHidden ? (
                      <EyeOff className="w-3.5 h-3.5" />
                    ) : (
                      <Eye className="w-3.5 h-3.5" />
                    )}
                  </button>
                  {isCustom && (
                    <button
                      type="button"
                      onClick={() =>
                        removeCustomSection(sectionId as `custom_${string}`)
                      }
                      title="Delete custom section"
                      className="p-1 rounded text-muted-foreground hover:text-red-500 hover:bg-red-500/10"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Add Custom Section */}
        <div className="pt-2">
          {isAddingCustom ? (
            <form onSubmit={handleCreateCustom} className="space-y-2 p-2 rounded-xl bg-muted/50 border border-border">
              <input
                type="text"
                autoFocus
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="e.g. Awards, Publications..."
                className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              />
              <div className="flex gap-1.5">
                <button
                  type="submit"
                  className="flex-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white py-1 text-xs font-medium transition-colors"
                >
                  Add
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsAddingCustom(false);
                    setCustomTitle("");
                  }}
                  className="px-2.5 rounded-lg border border-border text-xs text-muted-foreground hover:text-foreground"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setIsAddingCustom(true)}
              className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-border hover:border-blue-500/50 hover:text-blue-600 dark:hover:text-blue-400 text-muted-foreground py-2 text-xs font-medium transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Custom Section
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
