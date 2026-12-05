"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";
import { useUser } from "@clerk/nextjs";
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  Code,
  Database,
  Layers,
  Sparkles,
  Loader2,
  Briefcase,
  Target,
  Clock,
  User,
  ArrowLeft,
  Cloud,
  HardDrive,
  Plus,
  Trash2,
  FolderOpen,
  Building2,
  RefreshCw,
  AlertTriangle,
  ArrowRight,
} from "lucide-react";
import toast from "react-hot-toast";
import PreparedPlan from "./_components/PreparedPlan";
import { Timeline } from "./_components/Timeline";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  type SavedStudyPlanRecord,
  type StudyPlanDay,
  applyCompletedTopics,
  computePlanProgress,
  extractCompletedTopics,
  getTopicKey,
  sanitizeStudyPlanForDb,
} from "./_components/types";

const PROGRESS_STORAGE_PREFIX = "interviewly_plan_progress_";

function getLocalProgress(planId: string): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(`${PROGRESS_STORAGE_PREFIX}${planId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string")
      : [];
  } catch {
    return [];
  }
}

function setLocalProgress(planId: string, keys: string[]) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(
      `${PROGRESS_STORAGE_PREFIX}${planId}`,
      JSON.stringify(keys),
    );
  } catch {
    // ignore storage quota errors
  }
}

function removeLocalProgress(planId: string) {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(`${PROGRESS_STORAGE_PREFIX}${planId}`);
  } catch {
    // ignore
  }
}

function formatDateShort(timestamp: number) {
  return new Date(timestamp).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatTimeAgo(date: Date) {
  const diffInMinutes = Math.floor((Date.now() - date.getTime()) / 60_000);
  if (diffInMinutes < 1) return "Just now";
  if (diffInMinutes < 60)
    return `${diffInMinutes} min${diffInMinutes > 1 ? "s" : ""} ago`;
  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24)
    return `${diffInHours} hr${diffInHours > 1 ? "s" : ""} ago`;
  const diffInDays = Math.floor(diffInHours / 24);
  return `${diffInDays} day${diffInDays > 1 ? "s" : ""} ago`;
}

export default function InterviewPrepApp() {
  const { user, isLoaded: userLoaded } = useUser();

  // Page view: "plans" (saved library), "create" (wizard), "view" (active plan)
  const [view, setView] = useState<"plans" | "create" | "view">("create");
  const [hasInitializedView, setHasInitializedView] = useState(false);

  // Wizard state
  const [currentStep, setCurrentStep] = useState(1);
  const totalSteps = 4;
  const [jobTitle, setJobTitle] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [jobLevel, setJobLevel] = useState("Mid-Level");
  const [userSkills, setUserSkills] = useState<string[]>([]);
  const [requiredSkills, setRequiredSkills] = useState<string[]>([]);
  const [prepDays, setPrepDays] = useState(7);
  const [hoursPerDay, setHoursPerDay] = useState(2);
  const [customPrompt, setCustomPrompt] = useState("");
  const [newSkill, setNewSkill] = useState("");
  const [newRequiredSkill, setNewRequiredSkill] = useState("");

  // Active plan state
  const [activePlanId, setActivePlanId] = useState<Id<"studyPlans"> | null>(
    null,
  );
  const [studyPlan, setStudyPlan] = useState<StudyPlanDay[]>([]);
  const [completedTopics, setCompletedTopics] = useState<Set<string>>(
    new Set(),
  );
  const [isLoading, setIsLoading] = useState(false);
  const [isSavingToDb, setIsSavingToDb] = useState(false);
  const [isSavingProgress, setIsSavingProgress] = useState(false);
  const [hasUnsavedProgress, setHasUnsavedProgress] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [storageSource, setStorageSource] = useState<
    "local" | "database" | null
  >(null);
  const [lastSavedTime, setLastSavedTime] = useState<Date | null>(null);
  const [deletingPlanId, setDeletingPlanId] = useState<string | null>(null);

  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const progressSyncWarnedRef = useRef(false);

  // Convex queries & mutations
  const savedPlansRaw = useQuery(
    api.studyPlans.getUserStudyPlans,
    userLoaded && user ? {} : "skip",
  );
  const savedPlans = useMemo(
    () => (savedPlansRaw ?? []) as SavedStudyPlanRecord[],
    [savedPlansRaw],
  );
  const isLoadingPlans = Boolean(
    userLoaded && user && savedPlansRaw === undefined,
  );

  const saveStudyPlanMutation = useMutation(api.studyPlans.saveStudyPlan);
  const updateStudyPlanProgressMutation = useMutation(
    api.studyPlans.updateStudyPlanProgress,
  );
  const deleteStudyPlanMutation = useMutation(api.studyPlans.deleteStudyPlan);

  // Default to "plans" tab if the user already has saved plans
  useEffect(() => {
    if (!userLoaded || hasInitializedView) return;
    if (!user) {
      setView("create");
      setHasInitializedView(true);
      return;
    }
    if (savedPlansRaw === undefined) return;

    if (savedPlansRaw.length > 0) {
      setView("plans");
    } else {
      setView("create");
    }
    setHasInitializedView(true);
  }, [userLoaded, user, savedPlansRaw, hasInitializedView]);

  // Clear pending auto-save timer on unmount
  useEffect(() => {
    return () => {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
      }
    };
  }, []);

  // Open an existing saved plan from database
  const openSavedPlan = useCallback((plan: SavedStudyPlanRecord) => {
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }

    const dbKeys = extractCompletedTopics(plan.studyPlan, plan.completedTopics);
    const localKeys = getLocalProgress(plan._id);
    // Prefer DB keys if present, otherwise merge local fallback
    const mergedKeys = Array.from(new Set([...dbKeys, ...localKeys]));

    setActivePlanId(plan._id);
    setJobTitle(plan.jobTitle || "");
    setCompanyName(plan.companyName || "");
    setJobLevel(plan.jobLevel || "Mid-Level");
    setUserSkills(plan.userSkills || []);
    setRequiredSkills(plan.requiredSkills || []);
    setPrepDays(plan.prepDays || 7);
    setHoursPerDay(plan.hoursPerDay || 2);
    setStudyPlan(plan.studyPlan || []);
    setCompletedTopics(new Set(mergedKeys));
    setStorageSource("database");
    setLastSavedTime(new Date(plan.updatedAt || plan.createdAt));
    setSaveError(null);
    setHasUnsavedProgress(false);
    setView("view");
  }, []);

  // Reset form for creating a fresh plan
  const startNewPlan = useCallback(() => {
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }
    setActivePlanId(null);
    setJobTitle("");
    setCompanyName("");
    setJobLevel("Mid-Level");
    setUserSkills([]);
    setRequiredSkills([]);
    setPrepDays(7);
    setHoursPerDay(2);
    setCustomPrompt("");
    setNewSkill("");
    setNewRequiredSkill("");
    setStudyPlan([]);
    setCompletedTopics(new Set());
    setCurrentStep(1);
    setSaveError(null);
    setHasUnsavedProgress(false);
    setStorageSource(null);
    setView("create");
  }, []);

  // Persist current plan to Convex (used both after generation & for retry)
  const persistNewPlanToDb = useCallback(
    async (payload: {
      jobTitle: string;
      companyName: string;
      jobLevel: string;
      userSkills: string[];
      requiredSkills: string[];
      prepDays: number;
      hoursPerDay: number;
      studyPlan: StudyPlanDay[];
    }) => {
      if (!user) {
        setStorageSource("local");
        setSaveError("Sign in to save study plans to your account.");
        return null;
      }

      setIsSavingToDb(true);
      setSaveError(null);
      try {
        const sanitizedPlan = sanitizeStudyPlanForDb(payload.studyPlan, false);
        const safePrepDays =
          Number.isFinite(payload.prepDays) && payload.prepDays > 0
            ? Math.floor(payload.prepDays)
            : sanitizedPlan.length || 7;
        const safeHours =
          Number.isFinite(payload.hoursPerDay) && payload.hoursPerDay > 0
            ? payload.hoursPerDay
            : 2;

        const insertedId = await saveStudyPlanMutation({
          jobTitle: payload.jobTitle.trim() || "Interview Study Plan",
          companyName: payload.companyName.trim() || "General",
          jobLevel: payload.jobLevel.trim() || "Mid-Level",
          userSkills: payload.userSkills,
          requiredSkills: payload.requiredSkills,
          prepDays: safePrepDays,
          hoursPerDay: safeHours,
          studyPlan: sanitizedPlan,
        });

        setActivePlanId(insertedId);
        setStorageSource("database");
        setLastSavedTime(new Date());
        setSaveError(null);
        return insertedId;
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : "Could not save study plan to database.";
        console.error("Failed to save study plan to Convex:", err);
        setStorageSource("local");
        setSaveError(message);
        return null;
      } finally {
        setIsSavingToDb(false);
      }
    },
    [user, saveStudyPlanMutation],
  );

  // Persist topic progress to Convex
  const saveProgressToDb = useCallback(
    async (
      planId: Id<"studyPlans"> | null,
      nextCompletedSet: Set<string>,
      currentDays: StudyPlanDay[],
      showToast = false,
    ) => {
      const completedArray = Array.from(nextCompletedSet);

      if (planId) {
        setLocalProgress(planId, completedArray);
      }

      if (!user || !planId) {
        if (showToast && !user) {
          toast.error("Please sign in to save progress to your account.");
        }
        return;
      }

      setIsSavingProgress(true);
      try {
        const updatedPlan = sanitizeStudyPlanForDb(
          applyCompletedTopics(currentDays, nextCompletedSet),
          true,
        );

        await updateStudyPlanProgressMutation({
          studyPlanId: planId,
          completedTopics: completedArray,
          studyPlan: updatedPlan,
        });

        setHasUnsavedProgress(false);
        setLastSavedTime(new Date());
        setStorageSource("database");
        if (showToast) {
          toast.success("Progress saved to database!");
        }
      } catch (err) {
        console.error("Failed to save progress to Convex:", err);
        if (showToast) {
          toast.error(
            "Saved locally, but cloud sync failed. Ensure Convex is deployed.",
          );
        } else if (!progressSyncWarnedRef.current) {
          progressSyncWarnedRef.current = true;
          toast.error(
            "Progress saved locally — run `npx convex deploy` if cloud progress sync isn't live yet.",
          );
        }
      } finally {
        setIsSavingProgress(false);
      }
    },
    [user, updateStudyPlanProgressMutation],
  );

  const scheduleProgressSave = useCallback(
    (nextSet: Set<string>) => {
      if (activePlanId) {
        setLocalProgress(activePlanId, Array.from(nextSet));
      }
      setHasUnsavedProgress(true);

      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
      }

      if (activePlanId && user) {
        autoSaveTimerRef.current = setTimeout(() => {
          void saveProgressToDb(activePlanId, nextSet, studyPlan, false);
        }, 450);
      }
    },
    [activePlanId, user, studyPlan, saveProgressToDb],
  );

  const handleToggleTopic = useCallback(
    (dayNumber: number, topicIndex: number) => {
      const key = getTopicKey(dayNumber, topicIndex);
      setCompletedTopics((prev) => {
        const next = new Set(prev);
        if (next.has(key)) {
          next.delete(key);
        } else {
          next.add(key);
        }
        scheduleProgressSave(next);
        return next;
      });
    },
    [scheduleProgressSave],
  );

  const handleToggleDay = useCallback(
    (day: StudyPlanDay, markCompleted: boolean) => {
      setCompletedTopics((prev) => {
        const next = new Set(prev);
        (day.topics || []).forEach((_, idx) => {
          const key = getTopicKey(day.day, idx);
          if (markCompleted) {
            next.add(key);
          } else {
            next.delete(key);
          }
        });
        scheduleProgressSave(next);
        return next;
      });
    },
    [scheduleProgressSave],
  );

  const handleManualSaveProgress = useCallback(async () => {
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }
    if (!activePlanId) {
      const id = await persistNewPlanToDb({
        jobTitle,
        companyName,
        jobLevel,
        userSkills,
        requiredSkills,
        prepDays,
        hoursPerDay,
        studyPlan,
      });
      if (id) {
        await saveProgressToDb(id, completedTopics, studyPlan, true);
      }
      return;
    }
    await saveProgressToDb(activePlanId, completedTopics, studyPlan, true);
  }, [
    activePlanId,
    completedTopics,
    companyName,
    hoursPerDay,
    jobLevel,
    jobTitle,
    persistNewPlanToDb,
    prepDays,
    requiredSkills,
    saveProgressToDb,
    studyPlan,
    userSkills,
  ]);

  const handleDeletePlan = useCallback(
    async (planId: Id<"studyPlans">) => {
      setDeletingPlanId(planId);
      try {
        await deleteStudyPlanMutation({ studyPlanId: planId });
        removeLocalProgress(planId);
        if (activePlanId === planId) {
          setActivePlanId(null);
          setStudyPlan([]);
          setCompletedTopics(new Set());
          setView("plans");
        }
        toast.success("Study plan deleted");
      } catch (err) {
        console.error("Error deleting study plan:", err);
        toast.error("Failed to delete study plan");
      } finally {
        setDeletingPlanId(null);
      }
    },
    [activePlanId, deleteStudyPlanMutation],
  );

  // Skill helpers (supports comma-separated entry)
  const addUserSkill = (rawInput?: string) => {
    const source = (rawInput ?? newSkill).trim();
    if (!source) return;

    const parts = source
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const existingLower = new Set(userSkills.map((s) => s.toLowerCase()));
    const toAdd: string[] = [];

    for (const part of parts) {
      if (!existingLower.has(part.toLowerCase())) {
        existingLower.add(part.toLowerCase());
        toAdd.push(part);
      }
    }

    if (toAdd.length === 0) {
      toast.error("Skill already added");
    } else {
      setUserSkills((prev) => [...prev, ...toAdd]);
    }
    setNewSkill("");
  };

  const addRequiredSkill = (rawInput?: string) => {
    const source = (rawInput ?? newRequiredSkill).trim();
    if (!source) return;

    const parts = source
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const existingLower = new Set(requiredSkills.map((s) => s.toLowerCase()));
    const toAdd: string[] = [];

    for (const part of parts) {
      if (!existingLower.has(part.toLowerCase())) {
        existingLower.add(part.toLowerCase());
        toAdd.push(part);
      }
    }

    if (toAdd.length === 0) {
      toast.error("Required skill already added");
    } else {
      setRequiredSkills((prev) => [...prev, ...toAdd]);
    }
    setNewRequiredSkill("");
  };

  // Calculate skills gap (case-insensitive)
  const skillsToImprove = useMemo(
    () =>
      requiredSkills.filter(
        (skill) =>
          !userSkills.some((u) => u.toLowerCase() === skill.toLowerCase()),
      ),
    [requiredSkills, userSkills],
  );

  const getSkillIcon = (skill: string) => {
    const lower = skill.toLowerCase();
    if (lower.includes("react") || lower.includes("typescript")) {
      return <Code className="text-blue-500 shrink-0" size={14} />;
    }
    if (lower.includes("javascript") || lower.includes("python")) {
      return <Code className="text-amber-500 shrink-0" size={14} />;
    }
    if (
      lower.includes("sql") ||
      lower.includes("mongo") ||
      lower.includes("database") ||
      lower.includes("redis")
    ) {
      return <Database className="text-emerald-500 shrink-0" size={14} />;
    }
    if (lower.includes("design") || lower.includes("system")) {
      return <Layers className="text-purple-500 shrink-0" size={14} />;
    }
    return <Sparkles className="text-indigo-500 shrink-0" size={14} />;
  };

  // Generate & immediately save study plan to Convex
  const generatePlan = async () => {
    const cleanTitle = jobTitle.trim();
    if (!cleanTitle) {
      toast.error("Please enter a Job Title");
      setCurrentStep(1);
      return;
    }
    if (userSkills.length === 0) {
      toast.error("Please add at least one current skill");
      setCurrentStep(2);
      return;
    }
    if (requiredSkills.length === 0) {
      toast.error("Please add at least one required job skill");
      setCurrentStep(3);
      return;
    }

    const safeDays = Math.min(60, Math.max(1, Number(prepDays) || 7));
    const safeHours = Math.min(12, Math.max(0.5, Number(hoursPerDay) || 2));

    setIsLoading(true);
    setSaveError(null);

    try {
      const response = await fetch("/api/generate-studyplan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          job_title: cleanTitle,
          company_name: companyName.trim() || "General",
          job_level: jobLevel || "Mid-Level",
          number_of_days: safeDays,
          hours_per_day: safeHours,
          my_current_skills: userSkills,
          required_job_skills: requiredSkills,
          custom_prompt: customPrompt.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok || data.error || !Array.isArray(data.study_plan)) {
        toast.error(data.error || "Failed to generate study plan");
        return;
      }

      const sanitizedPlan = sanitizeStudyPlanForDb(data.study_plan, false);
      if (sanitizedPlan.length === 0) {
        toast.error("AI returned an empty study plan. Please try again.");
        return;
      }

      setStudyPlan(sanitizedPlan);
      setCompletedTopics(new Set());
      setHasUnsavedProgress(false);
      setActivePlanId(null);
      setView("view");

      // Immediately persist to Convex database
      const savedId = await persistNewPlanToDb({
        jobTitle: cleanTitle,
        companyName: companyName.trim() || "General",
        jobLevel: jobLevel || "Mid-Level",
        userSkills,
        requiredSkills,
        prepDays: safeDays,
        hoursPerDay: safeHours,
        studyPlan: sanitizedPlan,
      });

      if (savedId) {
        toast.success("Study plan generated and saved to your account!");
      } else if (user) {
        toast.error(
          "Plan generated, but database save failed. Click 'Save to Database' to retry.",
        );
      } else {
        toast.success("Study plan generated!");
      }
    } catch (error) {
      console.error("Failed to generate study plan:", error);
      toast.error("Failed to generate study plan. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  // Step navigation with validation & auto-commit of pending skill input
  const nextStep = () => {
    if (currentStep === 1) {
      if (!jobTitle.trim()) {
        toast.error("Please enter a Job Title first");
        return;
      }
      if (!jobLevel) {
        setJobLevel("Mid-Level");
      }
      setCurrentStep(2);
      return;
    }

    if (currentStep === 2) {
      let effectiveSkills = userSkills;
      if (newSkill.trim()) {
        const extras = newSkill
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        effectiveSkills = Array.from(new Set([...userSkills, ...extras]));
        setUserSkills(effectiveSkills);
        setNewSkill("");
      }
      if (effectiveSkills.length === 0) {
        toast.error("Please add at least one skill you know");
        return;
      }
      setCurrentStep(3);
      return;
    }

    if (currentStep === 3) {
      let effectiveRequired = requiredSkills;
      if (newRequiredSkill.trim()) {
        const extras = newRequiredSkill
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        effectiveRequired = Array.from(new Set([...requiredSkills, ...extras]));
        setRequiredSkills(effectiveRequired);
        setNewRequiredSkill("");
      }
      if (effectiveRequired.length === 0) {
        toast.error("Please add at least one required skill for the job");
        return;
      }
      setCurrentStep(4);
      return;
    }

    void generatePlan();
  };

  const prevStep = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const getButtonText = () => {
    if (isLoading) return "Generating...";
    if (currentStep === totalSteps) return "Generate & Save Plan";
    return "Continue";
  };

  const steps = [
    {
      id: 1,
      title: "Role",
      description: "Target job & level",
      icon: Briefcase,
    },
    {
      id: 2,
      title: "Your Skills",
      description: "What you know",
      icon: User,
    },
    {
      id: 3,
      title: "Job Needs",
      description: "Skills & gap check",
      icon: Target,
    },
    {
      id: 4,
      title: "Schedule",
      description: "Timeline & generate",
      icon: Clock,
    },
  ];

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100">
      <div className="container mx-auto px-4 max-w-6xl pt-20 pb-16">
        {/* Top Hero Header */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="flex flex-col items-center text-center mb-10"
        >
          <div className="inline-flex items-center gap-2.5 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-full px-4 py-1.5 mb-4">
            <Sparkles size={15} className="text-blue-600 dark:text-blue-400" />
            <span className="text-xs font-semibold text-blue-700 dark:text-blue-300 tracking-wide">
              AI-Powered Interview Prep &amp; Progress Tracker
            </span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-black text-gray-900 dark:text-white tracking-tight mb-3">
            Interview Prep{" "}
            <span className="bg-gradient-to-r from-blue-600 to-indigo-500 bg-clip-text text-transparent">
              Study Plans
            </span>
          </h1>

          <p className="text-base sm:text-lg text-gray-600 dark:text-gray-400 max-w-2xl">
            Build tailored day-by-day study plans, save them to your account,
            and check off topics as you progress.
          </p>

          {/* Primary Navigation Switcher */}
          <div className="mt-6 inline-flex items-center gap-2 p-1.5 rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 shadow-sm">
            <button
              type="button"
              onClick={() => setView("plans")}
              className={`px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2 transition-all ${
                view === "plans"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
              }`}
            >
              <FolderOpen size={16} />
              Saved Plans
              <span
                className={`px-2 py-0.5 rounded-full text-xs ${
                  view === "plans"
                    ? "bg-white/20 text-white"
                    : "bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-200"
                }`}
              >
                {savedPlans.length}
              </span>
            </button>

            <button
              type="button"
              onClick={startNewPlan}
              className={`px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2 transition-all ${
                view === "create"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
              }`}
            >
              <Plus size={16} />
              Create New Plan
            </button>

            {studyPlan.length > 0 && (
              <button
                type="button"
                onClick={() => setView("view")}
                className={`px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2 transition-all ${
                  view === "view"
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
                }`}
              >
                <BookOpen size={16} />
                Active Plan
              </button>
            )}
          </div>
        </motion.div>

        {/* Main Content Switcher */}
        <AnimatePresence mode="wait">
          {/* 1. SAVED PLANS LIBRARY */}
          {view === "plans" && (
            <motion.div
              key="saved-plans"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              {isLoadingPlans ? (
                <div className="flex flex-col items-center justify-center py-20">
                  <Loader2 className="h-8 w-8 animate-spin text-blue-600 mb-3" />
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    Loading your saved study plans...
                  </p>
                </div>
              ) : savedPlans.length === 0 ? (
                <Card className="max-w-xl mx-auto bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800 text-center p-10">
                  <div className="w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center mx-auto mb-4">
                    <BookOpen className="h-7 w-7 text-blue-600 dark:text-blue-400" />
                  </div>
                  <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
                    No Saved Study Plans Yet
                  </h2>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
                    Create your first personalized interview study plan — it
                    will automatically save here so you can track progress
                    anytime.
                  </p>
                  <Button
                    onClick={startNewPlan}
                    className="bg-blue-600 hover:bg-blue-700 text-white"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Create Your First Study Plan
                  </Button>
                </Card>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {savedPlans.map((plan) => {
                    const dbKeys = extractCompletedTopics(
                      plan.studyPlan,
                      plan.completedTopics,
                    );
                    const mergedKeys = Array.from(
                      new Set([...dbKeys, ...getLocalProgress(plan._id)]),
                    );
                    const progress = computePlanProgress(
                      plan.studyPlan,
                      mergedKeys,
                    );
                    const isDeleting = deletingPlanId === plan._id;

                    return (
                      <Card
                        key={plan._id}
                        className="bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800 hover:border-blue-400 dark:hover:border-blue-700 transition-all shadow-sm flex flex-col justify-between group"
                      >
                        <CardHeader className="pb-3">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <CardTitle className="text-lg font-bold text-gray-900 dark:text-white truncate">
                                {plan.jobTitle}
                              </CardTitle>
                              <CardDescription className="flex items-center gap-1.5 mt-1 text-xs">
                                <Building2 size={13} />
                                <span className="truncate">
                                  {plan.companyName || "General"}
                                </span>
                                {plan.jobLevel && (
                                  <>
                                    <span>•</span>
                                    <span>{plan.jobLevel}</span>
                                  </>
                                )}
                              </CardDescription>
                            </div>

                            <span
                              className={`shrink-0 px-2.5 py-1 rounded-full text-xs font-bold ${
                                progress.percentage === 100
                                  ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300"
                                  : progress.percentage > 0
                                    ? "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300"
                                    : "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400"
                              }`}
                            >
                              {progress.percentage}%
                            </span>
                          </div>
                        </CardHeader>

                        <CardContent className="space-y-4">
                          {/* Progress Bar */}
                          <div className="space-y-1.5">
                            <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400">
                              <span>
                                {progress.completedTopics}/{progress.totalTopics}{" "}
                                topics done
                              </span>
                              <span>
                                {plan.prepDays}d · {plan.hoursPerDay}h/day
                              </span>
                            </div>
                            <div className="h-2 w-full bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all ${
                                  progress.percentage === 100
                                    ? "bg-emerald-500"
                                    : "bg-gradient-to-r from-blue-500 to-indigo-500"
                                }`}
                                style={{ width: `${progress.percentage}%` }}
                              />
                            </div>
                          </div>

                          {/* Required skills preview */}
                          {plan.requiredSkills &&
                            plan.requiredSkills.length > 0 && (
                              <div className="flex flex-wrap gap-1.5">
                                {plan.requiredSkills.slice(0, 4).map((skill) => (
                                  <span
                                    key={skill}
                                    className="px-2 py-0.5 text-[11px] font-medium rounded-md bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300"
                                  >
                                    {skill}
                                  </span>
                                ))}
                                {plan.requiredSkills.length > 4 && (
                                  <span className="px-2 py-0.5 text-[11px] font-medium rounded-md bg-gray-100 dark:bg-gray-800 text-gray-500">
                                    +{plan.requiredSkills.length - 4} more
                                  </span>
                                )}
                              </div>
                            )}

                          {/* Footer Meta & Actions */}
                          <div className="pt-3 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between gap-2">
                            <span className="text-[11px] text-gray-400 flex items-center gap-1">
                              <Calendar size={11} />
                              {formatDateShort(plan.createdAt)}
                            </span>

                            <div className="flex items-center gap-1.5">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                disabled={isDeleting}
                                onClick={() => void handleDeletePlan(plan._id)}
                                className="h-8 w-8 p-0 text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"
                                title="Delete study plan"
                              >
                                {isDeleting ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <Trash2 className="h-4 w-4" />
                                )}
                              </Button>

                              <Button
                                type="button"
                                size="sm"
                                onClick={() => openSavedPlan(plan)}
                                className="h-8 bg-blue-600 hover:bg-blue-700 text-white text-xs px-3"
                              >
                                Open
                                <ArrowRight size={13} className="ml-1" />
                              </Button>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </motion.div>
          )}

          {/* 2. CREATE STUDY PLAN WIZARD */}
          {view === "create" && (
            <motion.div
              key="create-wizard"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.2 }}
            >
              <Timeline
                currentStep={currentStep}
                setCurrentStep={setCurrentStep}
                prevStep={prevStep}
                nextStep={nextStep}
                isLoading={isLoading}
                getButtonText={getButtonText}
                jobTitle={jobTitle}
                setJobTitle={setJobTitle}
                companyName={companyName}
                setCompanyName={setCompanyName}
                jobLevel={jobLevel}
                setJobLevel={setJobLevel}
                userSkills={userSkills}
                setUserSkills={setUserSkills}
                newSkill={newSkill}
                setNewSkill={setNewSkill}
                addUserSkill={addUserSkill}
                steps={steps}
                getSkillIcon={getSkillIcon}
                newRequiredSkill={newRequiredSkill}
                setNewRequiredSkill={setNewRequiredSkill}
                addRequiredSkill={addRequiredSkill}
                requiredSkills={requiredSkills}
                setRequiredSkills={setRequiredSkills}
                skillsToImprove={skillsToImprove}
                hoursPerDay={hoursPerDay}
                prepDays={prepDays}
                setPrepDays={setPrepDays}
                setHoursPerDay={setHoursPerDay}
                customPrompt={customPrompt}
                setCustomPrompt={setCustomPrompt}
              />
            </motion.div>
          )}

          {/* 3. ACTIVE STUDY PLAN VIEWER */}
          {view === "view" && (
            <motion.div
              key="active-plan"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.2 }}
              className="space-y-5"
            >
              {/* Active Plan Header Card */}
              <div className="rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 p-5 sm:p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                      {jobTitle || "Study Plan"}
                    </h2>
                    {jobLevel && (
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300">
                        {jobLevel}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-sm text-gray-500 dark:text-gray-400">
                    <span className="inline-flex items-center gap-1">
                      <Building2 size={14} />
                      {companyName || "General"}
                    </span>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock size={14} />
                      {prepDays} days · {hoursPerDay} hrs/day
                    </span>
                    {storageSource && (
                      <>
                        <span>•</span>
                        <span className="inline-flex items-center gap-1 text-xs font-medium">
                          {storageSource === "database" ? (
                            <>
                              <Cloud size={14} className="text-emerald-500" />
                              <span className="text-emerald-600 dark:text-emerald-400">
                                Saved in Database
                                {lastSavedTime
                                  ? ` (${formatTimeAgo(lastSavedTime)})`
                                  : ""}
                              </span>
                            </>
                          ) : (
                            <>
                              <HardDrive size={14} className="text-amber-500" />
                              <span className="text-amber-600 dark:text-amber-400">
                                Not yet synced to database
                              </span>
                            </>
                          )}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {!activePlanId && user && (
                    <Button
                      type="button"
                      size="sm"
                      disabled={isSavingToDb}
                      onClick={() =>
                        void persistNewPlanToDb({
                          jobTitle,
                          companyName,
                          jobLevel,
                          userSkills,
                          requiredSkills,
                          prepDays,
                          hoursPerDay,
                          studyPlan,
                        }).then((id) => {
                          if (id) toast.success("Saved study plan to database!");
                        })
                      }
                      className="bg-emerald-600 hover:bg-emerald-700 text-white"
                    >
                      {isSavingToDb ? (
                        <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                      ) : (
                        <Cloud className="h-4 w-4 mr-1.5" />
                      )}
                      Save to Database
                    </Button>
                  )}

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setView("plans")}
                  >
                    <ArrowLeft size={14} className="mr-1.5" />
                    All Plans
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setCurrentStep(4);
                      setView("create");
                    }}
                  >
                    <RefreshCw size={14} className="mr-1.5" />
                    Edit &amp; Regenerate
                  </Button>
                </div>
              </div>

              {/* Save error warning banner if DB save failed */}
              {saveError && (
                <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-4 flex items-center justify-between gap-3 text-sm text-amber-800 dark:text-amber-200">
                  <div className="flex items-center gap-2">
                    <AlertTriangle size={16} className="shrink-0" />
                    <span>
                      Database save issue: {saveError}
                    </span>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={isSavingToDb}
                    onClick={() =>
                      void persistNewPlanToDb({
                        jobTitle,
                        companyName,
                        jobLevel,
                        userSkills,
                        requiredSkills,
                        prepDays,
                        hoursPerDay,
                        studyPlan,
                      })
                    }
                  >
                    Retry Save
                  </Button>
                </div>
              )}

              {/* Interactive Study Plan & Progress Tracker */}
              <div className="rounded-2xl overflow-hidden border border-gray-200 dark:border-gray-800 shadow-sm">
                <PreparedPlan
                  prepDays={prepDays}
                  jobTitle={jobTitle}
                  studyPlan={studyPlan}
                  completedTopics={completedTopics}
                  onToggleTopic={handleToggleTopic}
                  onToggleDay={handleToggleDay}
                  onSaveProgress={handleManualSaveProgress}
                  isSavingProgress={isSavingProgress}
                  hasUnsavedProgress={hasUnsavedProgress}
                  canSaveToCloud={Boolean(user)}
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
