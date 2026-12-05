"use client";

import React, { useRef, useState } from "react";
import {
  Check,
  Download,
  Eye,
  FileJson,
  FileText,
  Loader2,
  PanelRightClose,
  PanelRightOpen,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
} from "lucide-react";
import { toast } from "react-hot-toast";
import AIEnhancement from "./_components/AIEnhancement";
import CustomSectionEditor from "./_components/CustomSectionEditor";
import Education from "./_components/Education";
import Experience from "./_components/Experience";
import PersonalInfo from "./_components/PersonalInfo";
import PreviewModal from "./_components/PreviewModal";
import Projects from "./_components/Projects";
import ResumeDocument from "./_components/ResumeDocument";
import SectionManager from "./_components/SectionManager";
import SkillsCertification from "./_components/SkillsCertification";
import { useResumeBuilder } from "./hooks/useResumeBuilder";
import {
  ACCENT_PRESETS,
  AccentColorId,
  TEMPLATE_OPTIONS,
} from "./types";
import { exportResumeElementToPdf } from "./utils/exportPdf";

const ResumeBuilder = () => {
  const {
    formData,
    activeTab,
    setActiveTab,
    enhancingKey,
    enhancementResults,
    canUndo,
    lastSavedAt,
    completeness,
    updatePersonal,
    addSectionItem,
    updateSectionItem,
    removeSectionItem,
    moveSectionItem,
    addSkills,
    removeSkill,
    toggleSectionVisibility,
    moveSectionOrder,
    addCustomSection,
    updateCustomSectionTitle,
    removeCustomSection,
    addCustomSectionItem,
    updateCustomSectionItem,
    removeCustomSectionItem,
    setTemplate,
    setAccent,
    saveDraftNow,
    loadSampleData,
    resetResume,
    exportJson,
    importJsonFile,
    undoLastChange,
    enhanceSummary,
    enhanceExperienceItem,
    enhanceProjectItem,
    enhanceEntireResume,
  } = useResumeBuilder();

  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [showLivePreview, setShowLivePreview] = useState(true);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pdfExportRef = useRef<HTMLDivElement | null>(null);

  const handleDownloadPdf = async () => {
    const target = pdfExportRef.current;
    if (!target) {
      toast.error("Resume preview is not ready yet");
      return;
    }

    setIsExportingPdf(true);
    try {
      await exportResumeElementToPdf(target, formData.personal.name);
      toast.success("Resume PDF downloaded");
    } catch (error) {
      console.error("Failed to export PDF:", error);
      toast.error("Failed to generate PDF");
    } finally {
      setIsExportingPdf(false);
    }
  };

  const renderActiveEditor = () => {
    if (activeTab.startsWith("custom_")) {
      const customSection = formData.customSections.find(
        (c) => c.id === activeTab,
      );
      if (customSection) {
        return (
          <CustomSectionEditor
            section={customSection}
            onUpdateTitle={(title) =>
              updateCustomSectionTitle(customSection.id, title)
            }
            onRemoveSection={() =>
              removeCustomSection(customSection.id as `custom_${string}`)
            }
            onAddItem={() => addCustomSectionItem(customSection.id)}
            onUpdateItem={(index, field, value) =>
              updateCustomSectionItem(customSection.id, index, field, value)
            }
            onRemoveItem={(index) =>
              removeCustomSectionItem(customSection.id, index)
            }
          />
        );
      }
    }

    switch (activeTab) {
      case "experience":
        return (
          <Experience
            items={formData.experience}
            onAdd={(item) => addSectionItem("experience", item)}
            onUpdate={(idx, field, value) =>
              updateSectionItem("experience", idx, field, value)
            }
            onRemove={(idx) => removeSectionItem("experience", idx)}
            onMove={(idx, dir) => moveSectionItem("experience", idx, dir)}
            onEnhanceItem={enhanceExperienceItem}
            enhancingKey={enhancingKey}
          />
        );
      case "education":
        return (
          <Education
            items={formData.education}
            onAdd={(item) => addSectionItem("education", item)}
            onUpdate={(idx, field, value) =>
              updateSectionItem("education", idx, field, value)
            }
            onRemove={(idx) => removeSectionItem("education", idx)}
            onMove={(idx, dir) => moveSectionItem("education", idx, dir)}
          />
        );
      case "projects":
        return (
          <Projects
            items={formData.projects}
            onAdd={(item) => addSectionItem("projects", item)}
            onUpdate={(idx, field, value) =>
              updateSectionItem("projects", idx, field, value)
            }
            onRemove={(idx) => removeSectionItem("projects", idx)}
            onMove={(idx, dir) => moveSectionItem("projects", idx, dir)}
            onEnhanceItem={enhanceProjectItem}
            enhancingKey={enhancingKey}
          />
        );
      case "skills_certification":
        return (
          <SkillsCertification
            skills={formData.skills}
            certifications={formData.certifications}
            onAddSkills={addSkills}
            onRemoveSkill={removeSkill}
            onAddCertification={(item) =>
              addSectionItem("certifications", item)
            }
            onUpdateCertification={(idx, field, value) =>
              updateSectionItem("certifications", idx, field, value)
            }
            onRemoveCertification={(idx) =>
              removeSectionItem("certifications", idx)
            }
            onMoveCertification={(idx, dir) =>
              moveSectionItem("certifications", idx, dir)
            }
          />
        );
      case "ai-enhancement":
        return (
          <AIEnhancement
            enhanceSummary={enhanceSummary}
            enhanceEntireResume={enhanceEntireResume}
            enhancingKey={enhancingKey}
            enhancementResults={enhancementResults}
            canUndo={canUndo}
            onUndo={undoLastChange}
          />
        );
      case "personal":
      default:
        return (
          <PersonalInfo
            personal={formData.personal}
            onChange={updatePersonal}
            enhanceSummary={enhanceSummary}
            isEnhancing={enhancingKey === "summary"}
          />
        );
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 text-foreground pt-20 pb-14">
      <div className="max-w-[1480px] mx-auto px-4 sm:px-6 space-y-5">
        {/* Top Studio Bar */}
        <header className="rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2.5 flex-wrap">
                <div className="w-8 h-8 rounded-lg bg-blue-600/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                  <FileText className="w-4 h-4" />
                </div>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                  Resume Studio
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 px-2.5 py-0.5 text-xs font-medium">
                  {completeness.score}% complete
                </span>
                {lastSavedAt && (
                  <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                    Saved {lastSavedAt}
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground">
                Modular ATS-friendly resume builder — reorder or toggle sections,
                add custom blocks, polish with AI, and export crisp PDFs.
              </p>
            </div>

            {/* Primary Actions */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={enhanceEntireResume}
                disabled={Boolean(enhancingKey)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-600 text-emerald-700 dark:text-emerald-300 hover:text-white px-3 py-2 text-xs font-semibold transition-colors disabled:opacity-50"
              >
                {enhancingKey === "full" ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Wand2 className="w-3.5 h-3.5" />
                )}
                {enhancingKey === "full" ? "Polishing..." : "AI Polish All"}
              </button>

              <button
                type="button"
                onClick={() => setShowPreviewModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background hover:bg-muted px-3 py-2 text-xs font-medium text-foreground transition-colors"
              >
                <Eye className="w-3.5 h-3.5" />
                Full Preview
              </button>

              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={isExportingPdf}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 text-xs font-semibold shadow-sm transition-colors disabled:opacity-60"
              >
                {isExportingPdf ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                {isExportingPdf ? "Exporting..." : "Download PDF"}
              </button>
            </div>
          </div>

          {/* Secondary Strip: Template, Accent & Utilities */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-border">
            <div className="flex flex-wrap items-center gap-3">
              {/* Template switcher */}
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-medium text-muted-foreground">
                  Template:
                </span>
                <div className="inline-flex items-center rounded-lg bg-muted p-0.5">
                  {TEMPLATE_OPTIONS.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => setTemplate(tpl.id)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                        formData.style.template === tpl.id
                          ? "bg-background text-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {tpl.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Accent switcher */}
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-medium text-muted-foreground">
                  Accent:
                </span>
                <div className="flex items-center gap-1.5">
                  {(Object.keys(ACCENT_PRESETS) as AccentColorId[]).map(
                    (key) => {
                      const preset = ACCENT_PRESETS[key];
                      const active = formData.style.accent === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setAccent(key)}
                          title={preset.label}
                          className={`w-5 h-5 rounded-full ${preset.swatchClass} transition-transform ${
                            active
                              ? "ring-2 ring-offset-2 ring-offset-card ring-blue-500 scale-110"
                              : "opacity-75 hover:opacity-100"
                          }`}
                        />
                      );
                    },
                  )}
                </div>
              </div>
            </div>

            {/* Draft Utilities */}
            <div className="flex flex-wrap items-center gap-1.5">
              {canUndo && (
                <button
                  type="button"
                  onClick={undoLastChange}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                  title="Undo last sample/AI/reset change"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Undo
                </button>
              )}
              <button
                type="button"
                onClick={loadSampleData}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Load Sample
              </button>
              <button
                type="button"
                onClick={exportJson}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                title="Export resume JSON backup"
              >
                <FileJson className="w-3.5 h-3.5" />
                Export JSON
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                title="Import resume JSON"
              >
                <Upload className="w-3.5 h-3.5" />
                Import
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) importJsonFile(file);
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                onClick={saveDraftNow}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
              >
                Save Draft
              </button>
              <button
                type="button"
                onClick={resetResume}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:text-red-500 hover:bg-red-500/10 transition-colors"
                title="Clear all fields"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear
              </button>
              <button
                type="button"
                onClick={() => setShowLivePreview((prev) => !prev)}
                className="hidden xl:inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-muted transition-colors"
              >
                {showLivePreview ? (
                  <>
                    <PanelRightClose className="w-3.5 h-3.5" />
                    Hide Preview
                  </>
                ) : (
                  <>
                    <PanelRightOpen className="w-3.5 h-3.5" />
                    Live Preview
                  </>
                )}
              </button>
            </div>
          </div>
        </header>

        {/* Modular 3-Pane Workspace */}
        <div
          className={`grid grid-cols-1 gap-5 items-start ${
            showLivePreview
              ? "lg:grid-cols-[240px_minmax(0,1fr)] xl:grid-cols-[240px_minmax(0,1fr)_minmax(440px,0.95fr)]"
              : "lg:grid-cols-[240px_minmax(0,1fr)]"
          }`}
        >
          {/* Left: Modular Section Organizer */}
          <div className="lg:sticky lg:top-24">
            <SectionManager
              formData={formData}
              activeTab={activeTab}
              setActiveTab={setActiveTab}
              toggleSectionVisibility={toggleSectionVisibility}
              moveSectionOrder={moveSectionOrder}
              addCustomSection={addCustomSection}
              removeCustomSection={removeCustomSection}
            />
          </div>

          {/* Center: Active Section Editor */}
          <main className="rounded-2xl border border-border bg-card p-5 sm:p-6 shadow-sm">
            {renderActiveEditor()}
          </main>

          {/* Right: Live A4 Preview Pane (XL+) */}
          {showLivePreview && (
            <section className="hidden xl:block sticky top-24 space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Live Preview
                </span>
                <button
                  type="button"
                  onClick={() => setShowPreviewModal(true)}
                  className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                >
                  Expand A4
                </button>
              </div>
              <div className="rounded-2xl border border-border bg-muted/40 p-3 max-h-[calc(100vh-8.5rem)] overflow-y-auto shadow-sm">
                <div className="rounded-lg overflow-hidden shadow-md border border-gray-200">
                  <ResumeDocument formData={formData} />
                </div>
              </div>
            </section>
          )}
        </div>
      </div>

      {/* Off-screen fixed A4-width mount (794px) so PDF export is crisp & consistent on every viewport */}
      <div
        aria-hidden="true"
        className="fixed top-0 left-[-10000px] w-[794px] pointer-events-none"
      >
        <div ref={pdfExportRef}>
          <ResumeDocument formData={formData} id="resume-pdf-export-node" />
        </div>
      </div>

      {/* Full-Screen Preview Modal */}
      {showPreviewModal && (
        <PreviewModal
          formData={formData}
          onClose={() => setShowPreviewModal(false)}
          onDownloadPdf={handleDownloadPdf}
          isExportingPdf={isExportingPdf}
          onTemplateChange={setTemplate}
          onAccentChange={setAccent}
        />
      )}
    </div>
  );
};

export default ResumeBuilder;
