"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "react-hot-toast";
import {
  AccentColorId,
  CertificationItem,
  createEmptyResume,
  createItemId,
  CustomEntryItem,
  CustomSection,
  EditorTabId,
  EducationItem,
  EnhancementResult,
  ExperienceItem,
  PersonalInfoData,
  ProjectItem,
  ResumeData,
  ResumeSectionId,
  ResumeTemplateId,
  SAMPLE_RESUME,
} from "../types";
import {
  calculateCompleteness,
  exportResumeJson,
  loadResumeFromStorage,
  normalizeResumeData,
  saveResumeToStorage,
} from "../utils/resumeStorage";

type ArraySectionKey = "experience" | "education" | "projects" | "certifications";

interface ArraySectionItemMap {
  experience: ExperienceItem;
  education: EducationItem;
  projects: ProjectItem;
  certifications: CertificationItem;
}

export function useResumeBuilder() {
  const [formData, setFormData] = useState<ResumeData>(() => createEmptyResume());
  const [hasHydrated, setHasHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<EditorTabId>("personal");
  const [enhancingKey, setEnhancingKey] = useState<string | null>(null);
  const [enhancementResults, setEnhancementResults] =
    useState<EnhancementResult | null>(null);
  const [previousSnapshot, setPreviousSnapshot] = useState<ResumeData | null>(
    null,
  );
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Hydrate saved draft once on mount
  useEffect(() => {
    const saved = loadResumeFromStorage();
    if (saved) {
      setFormData(saved);
    }
    setHasHydrated(true);
  }, []);

  // Debounced auto-save to localStorage
  useEffect(() => {
    if (!hasHydrated) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      saveResumeToStorage(formData);
      setLastSavedAt(
        new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      );
    }, 450);

    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [formData, hasHydrated]);

  const completeness = useMemo(
    () => calculateCompleteness(formData),
    [formData],
  );

  // Personal field updater
  const updatePersonal = useCallback(
    <K extends keyof PersonalInfoData>(field: K, value: PersonalInfoData[K]) => {
      setFormData((prev) => ({
        ...prev,
        personal: { ...prev.personal, [field]: value },
      }));
    },
    [],
  );

  // Generic typed array section helpers
  const addSectionItem = useCallback(
    <K extends ArraySectionKey>(section: K, item: ArraySectionItemMap[K]) => {
      setFormData((prev) => ({
        ...prev,
        [section]: [...prev[section], item],
      }));
    },
    [],
  );

  const updateSectionItem = useCallback(
    <K extends ArraySectionKey, F extends keyof ArraySectionItemMap[K]>(
      section: K,
      index: number,
      field: F,
      value: ArraySectionItemMap[K][F],
    ) => {
      setFormData((prev) => {
        const list = [...prev[section]] as ArraySectionItemMap[K][];
        if (!list[index]) return prev;
        list[index] = { ...list[index], [field]: value };
        return { ...prev, [section]: list };
      });
    },
    [],
  );

  const removeSectionItem = useCallback(
    <K extends ArraySectionKey>(section: K, index: number) => {
      setFormData((prev) => ({
        ...prev,
        [section]: prev[section].filter((_, i) => i !== index),
      }));
    },
    [],
  );

  const moveSectionItem = useCallback(
    <K extends ArraySectionKey>(
      section: K,
      index: number,
      direction: "up" | "down",
    ) => {
      setFormData((prev) => {
        const list = [...prev[section]];
        const targetIndex = direction === "up" ? index - 1 : index + 1;
        if (targetIndex < 0 || targetIndex >= list.length) return prev;
        [list[index], list[targetIndex]] = [list[targetIndex], list[index]];
        return { ...prev, [section]: list };
      });
    },
    [],
  );

  // Skills tag helpers (supports comma-separated bulk entry)
  const addSkills = useCallback(
    (category: "technical" | "languages", rawInput: string) => {
      const entries = rawInput
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      if (entries.length === 0) return;

      setFormData((prev) => {
        const existing = prev.skills[category];
        const existingLower = new Set(existing.map((s) => s.toLowerCase()));
        const additions = entries.filter(
          (entry) => !existingLower.has(entry.toLowerCase()),
        );
        if (additions.length === 0) return prev;
        return {
          ...prev,
          skills: {
            ...prev.skills,
            [category]: [...existing, ...additions],
          },
        };
      });
    },
    [],
  );

  const removeSkill = useCallback(
    (category: "technical" | "languages", index: number) => {
      setFormData((prev) => ({
        ...prev,
        skills: {
          ...prev.skills,
          [category]: prev.skills[category].filter((_, i) => i !== index),
        },
      }));
    },
    [],
  );

  // Modular section ordering, visibility & custom sections
  const toggleSectionVisibility = useCallback((sectionId: ResumeSectionId) => {
    setFormData((prev) => {
      const isHidden = prev.hiddenSections.includes(sectionId);
      return {
        ...prev,
        hiddenSections: isHidden
          ? prev.hiddenSections.filter((id) => id !== sectionId)
          : [...prev.hiddenSections, sectionId],
      };
    });
  }, []);

  const moveSectionOrder = useCallback(
    (sectionId: ResumeSectionId, direction: "up" | "down") => {
      setFormData((prev) => {
        const order = [...prev.sectionOrder];
        const idx = order.indexOf(sectionId);
        if (idx === -1) return prev;
        const targetIdx = direction === "up" ? idx - 1 : idx + 1;
        if (targetIdx < 0 || targetIdx >= order.length) return prev;
        [order[idx], order[targetIdx]] = [order[targetIdx], order[idx]];
        return { ...prev, sectionOrder: order };
      });
    },
    [],
  );

  const addCustomSection = useCallback((title: string) => {
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      toast.error("Enter a section name first");
      return;
    }
    const id = createItemId("custom") as `custom_${string}`;
    const newSection: CustomSection = {
      id,
      title: cleanTitle,
      items: [
        {
          id: createItemId("citem"),
          heading: "",
          subheading: "",
          date: "",
          description: "",
        },
      ],
    };
    setFormData((prev) => ({
      ...prev,
      customSections: [...prev.customSections, newSection],
      sectionOrder: [...prev.sectionOrder, id],
    }));
    setActiveTab(id);
    toast.success(`Added "${cleanTitle}" section`);
  }, []);

  const updateCustomSectionTitle = useCallback((id: string, title: string) => {
    setFormData((prev) => ({
      ...prev,
      customSections: prev.customSections.map((sec) =>
        sec.id === id ? { ...sec, title } : sec,
      ),
    }));
  }, []);

  const removeCustomSection = useCallback(
    (id: `custom_${string}`) => {
      setFormData((prev) => ({
        ...prev,
        customSections: prev.customSections.filter((sec) => sec.id !== id),
        sectionOrder: prev.sectionOrder.filter((secId) => secId !== id),
        hiddenSections: prev.hiddenSections.filter((secId) => secId !== id),
      }));
      if (activeTab === id) {
        setActiveTab("personal");
      }
      toast.success("Custom section removed");
    },
    [activeTab],
  );

  const addCustomSectionItem = useCallback((sectionId: string) => {
    const newItem: CustomEntryItem = {
      id: createItemId("citem"),
      heading: "",
      subheading: "",
      date: "",
      description: "",
    };
    setFormData((prev) => ({
      ...prev,
      customSections: prev.customSections.map((sec) =>
        sec.id === sectionId ? { ...sec, items: [...sec.items, newItem] } : sec,
      ),
    }));
  }, []);

  const updateCustomSectionItem = useCallback(
    <F extends keyof CustomEntryItem>(
      sectionId: string,
      index: number,
      field: F,
      value: CustomEntryItem[F],
    ) => {
      setFormData((prev) => ({
        ...prev,
        customSections: prev.customSections.map((sec) => {
          if (sec.id !== sectionId) return sec;
          const items = [...sec.items];
          if (!items[index]) return sec;
          items[index] = { ...items[index], [field]: value };
          return { ...sec, items };
        }),
      }));
    },
    [],
  );

  const removeCustomSectionItem = useCallback(
    (sectionId: string, index: number) => {
      setFormData((prev) => ({
        ...prev,
        customSections: prev.customSections.map((sec) =>
          sec.id === sectionId
            ? { ...sec, items: sec.items.filter((_, i) => i !== index) }
            : sec,
        ),
      }));
    },
    [],
  );

  // Style configuration
  const setTemplate = useCallback((template: ResumeTemplateId) => {
    setFormData((prev) => ({
      ...prev,
      style: { ...prev.style, template },
    }));
  }, []);

  const setAccent = useCallback((accent: AccentColorId) => {
    setFormData((prev) => ({
      ...prev,
      style: { ...prev.style, accent },
    }));
  }, []);

  // Draft management
  const saveDraftNow = useCallback(() => {
    saveResumeToStorage(formData);
    setLastSavedAt(
      new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    );
    toast.success("Draft saved");
  }, [formData]);

  const loadSampleData = useCallback(() => {
    setPreviousSnapshot(formData);
    setFormData(structuredClone(SAMPLE_RESUME));
    toast.success("Sample resume loaded");
  }, [formData]);

  const resetResume = useCallback(() => {
    setPreviousSnapshot(formData);
    setFormData(createEmptyResume());
    setActiveTab("personal");
    toast.success("Resume cleared");
  }, [formData]);

  const exportJson = useCallback(() => {
    exportResumeJson(formData);
    toast.success("Resume JSON exported");
  }, [formData]);

  const importJsonFile = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const normalized = normalizeResumeData(parsed);
        setFormData(normalized);
        toast.success("Resume imported successfully");
      } catch {
        toast.error("Invalid resume JSON file");
      }
    };
    reader.readAsText(file);
  }, []);

  const undoLastChange = useCallback(() => {
    if (!previousSnapshot) return;
    setFormData(previousSnapshot);
    setPreviousSnapshot(null);
    toast.success("Reverted to previous version");
  }, [previousSnapshot]);

  // AI Enhancements
  const enhanceSingleText = useCallback(
    async (opts: {
      key: string;
      text: string;
      sectionType: "summary" | "experience" | "project";
      label: string;
      onApply: (enhanced: string) => void;
    }) => {
      if (!opts.text.trim()) {
        toast.error(`Add some content to ${opts.label} first`);
        return;
      }

      setEnhancingKey(opts.key);
      try {
        const response = await fetch("/api/enhance-resume", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            resume_content: opts.text,
            section_type: opts.sectionType,
            target_role: formData.personal.title,
            target_industry: formData.personal.targetIndustry,
          }),
        });

        const data = await response.json();
        if (!response.ok || data.error) {
          toast.error(data.error || "Enhancement failed");
          return;
        }

        setPreviousSnapshot(structuredClone(formData));
        opts.onApply(data.enhanced_content);
        setEnhancementResults({
          improvements_made: data.improvements_made || [],
          suggestions: data.suggestions || [],
          word_count: data.word_count,
          readability_score: data.readability_score,
          type: opts.sectionType,
          label: opts.label,
          timestamp: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
        });
        toast.success(`${opts.label} enhanced with AI`);
      } catch (error) {
        console.error("Failed to enhance section:", error);
        toast.error("Failed to enhance content");
      } finally {
        setEnhancingKey(null);
      }
    },
    [formData],
  );

  const enhanceSummary = useCallback(() => {
    return enhanceSingleText({
      key: "summary",
      text: formData.personal.summary,
      sectionType: "summary",
      label: "Professional Summary",
      onApply: (enhanced) => updatePersonal("summary", enhanced),
    });
  }, [enhanceSingleText, formData.personal.summary, updatePersonal]);

  const enhanceExperienceItem = useCallback(
    (index: number) => {
      const exp = formData.experience[index];
      if (!exp) return;
      return enhanceSingleText({
        key: `experience_${exp.id}`,
        text: exp.description,
        sectionType: "experience",
        label: exp.position || exp.company || `Experience #${index + 1}`,
        onApply: (enhanced) =>
          updateSectionItem("experience", index, "description", enhanced),
      });
    },
    [enhanceSingleText, formData.experience, updateSectionItem],
  );

  const enhanceProjectItem = useCallback(
    (index: number) => {
      const proj = formData.projects[index];
      if (!proj) return;
      return enhanceSingleText({
        key: `project_${proj.id}`,
        text: proj.description,
        sectionType: "project",
        label: proj.name || `Project #${index + 1}`,
        onApply: (enhanced) =>
          updateSectionItem("projects", index, "description", enhanced),
      });
    },
    [enhanceSingleText, formData.projects, updateSectionItem],
  );

  const enhanceEntireResume = useCallback(async () => {
    const hasContent =
      Boolean(formData.personal.summary.trim()) ||
      formData.experience.some((e) => e.description.trim()) ||
      formData.education.some((e) => e.details.trim()) ||
      formData.projects.some((p) => p.description.trim());

    if (!hasContent) {
      toast.error(
        "Add a summary or at least one experience/project description first",
      );
      return;
    }

    setEnhancingKey("full");
    try {
      const response = await fetch("/api/enhance-resume", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          section_type: "full",
          target_role: formData.personal.title,
          target_industry: formData.personal.targetIndustry,
          structured_sections: {
            summary: formData.personal.summary,
            experience: formData.experience.map((e) => ({
              id: e.id,
              position: e.position,
              company: e.company,
              duration: e.duration,
              description: e.description,
            })),
            education: formData.education.map((e) => ({
              id: e.id,
              degree: e.degree,
              institution: e.institution,
              year: e.year,
              details: e.details,
            })),
            projects: formData.projects.map((p) => ({
              id: p.id,
              name: p.name,
              technologies: p.technologies,
              description: p.description,
            })),
          },
        }),
      });

      const data = await response.json();
      if (!response.ok || data.error) {
        toast.error(data.error || "Failed to enhance resume");
        return;
      }

      setPreviousSnapshot(structuredClone(formData));

      if (data.enhanced_sections) {
        const es = data.enhanced_sections as {
          summary?: string;
          experience?: Array<{ id: string; description: string }>;
          education?: Array<{ id: string; details: string }>;
          projects?: Array<{ id: string; description: string }>;
        };

        const expMap = new Map(
          (es.experience || []).map((e) => [e.id, e.description]),
        );
        const eduMap = new Map(
          (es.education || []).map((e) => [e.id, e.details]),
        );
        const projMap = new Map(
          (es.projects || []).map((p) => [p.id, p.description]),
        );

        setFormData((prev) => ({
          ...prev,
          personal: {
            ...prev.personal,
            summary:
              typeof es.summary === "string" && es.summary.trim()
                ? es.summary.trim()
                : prev.personal.summary,
          },
          experience: prev.experience.map((item) => {
            const enhanced = expMap.get(item.id);
            return enhanced && enhanced.trim()
              ? { ...item, description: enhanced.trim() }
              : item;
          }),
          education: prev.education.map((item) => {
            const enhanced = eduMap.get(item.id);
            return enhanced && enhanced.trim()
              ? { ...item, details: enhanced.trim() }
              : item;
          }),
          projects: prev.projects.map((item) => {
            const enhanced = projMap.get(item.id);
            return enhanced && enhanced.trim()
              ? { ...item, description: enhanced.trim() }
              : item;
          }),
        }));
      }

      setEnhancementResults({
        improvements_made: data.improvements_made || [],
        suggestions: data.suggestions || [],
        word_count: data.word_count,
        readability_score: data.readability_score,
        type: "full",
        label: "Full Resume",
        timestamp: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
      });

      toast.success("Entire resume enhanced with AI!");
    } catch (error) {
      console.error("Failed to enhance entire resume:", error);
      toast.error("Failed to enhance resume");
    } finally {
      setEnhancingKey(null);
    }
  }, [formData]);

  return {
    formData,
    activeTab,
    setActiveTab,
    enhancingKey,
    enhancementResults,
    canUndo: Boolean(previousSnapshot),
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
  };
}
