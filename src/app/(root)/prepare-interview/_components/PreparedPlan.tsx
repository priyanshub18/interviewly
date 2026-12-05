"use client";

import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Calendar,
  BookOpen,
  AlertCircle,
  CheckCircle2,
  Circle,
  Clock,
  Save,
  Loader2,
  ListChecks,
  GitCommitHorizontal,
  Trophy,
  CheckCheck,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  type StudyPlanDay,
  computePlanProgress,
  getTopicKey,
} from "./types";

interface PreparedPlanProps {
  prepDays: number;
  jobTitle: string;
  studyPlan: StudyPlanDay[];
  completedTopics: Set<string>;
  onToggleTopic: (dayNumber: number, topicIndex: number) => void;
  onToggleDay: (day: StudyPlanDay, markCompleted: boolean) => void;
  onSaveProgress: () => Promise<void> | void;
  isSavingProgress: boolean;
  hasUnsavedProgress: boolean;
  canSaveToCloud: boolean;
}

function getFocusBadgeStyle(focusArea: string) {
  const normalized = (focusArea || "").toLowerCase();
  if (normalized.includes("revision") || normalized.includes("review")) {
    return "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800";
  }
  if (normalized.includes("practice") || normalized.includes("mock")) {
    return "bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300 border-purple-200 dark:border-purple-800";
  }
  return "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300 border-blue-200 dark:border-blue-800";
}

const PreparedPlan: React.FC<PreparedPlanProps> = ({
  studyPlan,
  completedTopics,
  onToggleTopic,
  onToggleDay,
  onSaveProgress,
  isSavingProgress,
  hasUnsavedProgress,
  canSaveToCloud,
}) => {
  const [viewMode, setViewMode] = useState<"cards" | "timeline">("cards");
  const [filter, setFilter] = useState<"all" | "remaining" | "completed">(
    "all",
  );

  const stats = useMemo(
    () => computePlanProgress(studyPlan, completedTopics),
    [studyPlan, completedTopics],
  );

  const filteredDays = useMemo(() => {
    if (filter === "all") return studyPlan;

    return studyPlan
      .map((day) => {
        const topicsWithIdx = (day.topics || []).map((topic, idx) => ({
          topic,
          idx,
          done: completedTopics.has(getTopicKey(day.day, idx)),
        }));
        const matching = topicsWithIdx.filter((item) =>
          filter === "completed" ? item.done : !item.done,
        );
        return { day, matching };
      })
      .filter((entry) => entry.matching.length > 0)
      .map((entry) => entry.day);
  }, [studyPlan, completedTopics, filter]);

  return (
    <div className="p-5 sm:p-6 lg:p-8 space-y-6 bg-white dark:bg-gray-900">
      {/* Progress Dashboard Banner */}
      <div className="rounded-2xl bg-gradient-to-br from-blue-50 via-indigo-50/70 to-white dark:from-blue-950/40 dark:via-indigo-950/30 dark:to-gray-900 border border-blue-200/80 dark:border-blue-800/50 p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              {stats.percentage === 100 ? (
                <Trophy className="h-5 w-5 text-amber-500" />
              ) : (
                <Sparkles className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              )}
              <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                {stats.percentage === 100
                  ? "Study Plan Complete! You're interview-ready."
                  : "Your Preparation Progress"}
              </h3>
            </div>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Click any topic to mark it complete. Your progress saves directly
              to your account.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {canSaveToCloud && (
              <Button
                type="button"
                onClick={onSaveProgress}
                disabled={isSavingProgress}
                variant={hasUnsavedProgress ? "default" : "outline"}
                className={
                  hasUnsavedProgress
                    ? "bg-blue-600 hover:bg-blue-700 text-white"
                    : "border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300"
                }
              >
                {isSavingProgress ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Saving Progress...
                  </>
                ) : hasUnsavedProgress ? (
                  <>
                    <Save className="h-4 w-4 mr-2" />
                    Save Progress
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4 mr-2" />
                    Progress Saved
                  </>
                )}
              </Button>
            )}
          </div>
        </div>

        {/* Stats row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5">
          <div className="rounded-xl bg-white/90 dark:bg-gray-900/70 border border-gray-200/80 dark:border-gray-800 p-3.5">
            <div className="text-xs text-gray-500 dark:text-gray-400">
              Completion
            </div>
            <div className="text-2xl font-extrabold text-blue-600 dark:text-blue-400 mt-0.5">
              {stats.percentage}%
            </div>
          </div>

          <div className="rounded-xl bg-white/90 dark:bg-gray-900/70 border border-gray-200/80 dark:border-gray-800 p-3.5">
            <div className="text-xs text-gray-500 dark:text-gray-400">
              Topics Completed
            </div>
            <div className="text-2xl font-extrabold text-gray-900 dark:text-white mt-0.5">
              {stats.completedTopics}
              <span className="text-sm font-medium text-gray-400">
                /{stats.totalTopics}
              </span>
            </div>
          </div>

          <div className="rounded-xl bg-white/90 dark:bg-gray-900/70 border border-gray-200/80 dark:border-gray-800 p-3.5">
            <div className="text-xs text-gray-500 dark:text-gray-400">
              Study Hours Done
            </div>
            <div className="text-2xl font-extrabold text-gray-900 dark:text-white mt-0.5">
              {stats.completedHours}h
              <span className="text-sm font-medium text-gray-400">
                /{stats.totalHours}h
              </span>
            </div>
          </div>

          <div className="rounded-xl bg-white/90 dark:bg-gray-900/70 border border-gray-200/80 dark:border-gray-800 p-3.5">
            <div className="text-xs text-gray-500 dark:text-gray-400">
              Days Completed
            </div>
            <div className="text-2xl font-extrabold text-gray-900 dark:text-white mt-0.5">
              {stats.completedDays}
              <span className="text-sm font-medium text-gray-400">
                /{stats.totalDays}
              </span>
            </div>
          </div>
        </div>

        {/* Main animated progress bar */}
        <div className="mt-4">
          <div className="h-2.5 w-full bg-blue-100 dark:bg-gray-800 rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-gradient-to-r from-blue-500 via-indigo-500 to-emerald-500 rounded-full"
              initial={{ width: 0 }}
              animate={{ width: `${stats.percentage}%` }}
              transition={{ duration: 0.4, ease: "easeOut" }}
            />
          </div>
        </div>
      </div>

      {/* Controls: Filter & View Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center rounded-xl bg-gray-100 dark:bg-gray-800 p-1 border border-gray-200 dark:border-gray-700">
          {(
            [
              { id: "all", label: `All (${stats.totalTopics})` },
              {
                id: "remaining",
                label: `Remaining (${stats.totalTopics - stats.completedTopics})`,
              },
              {
                id: "completed",
                label: `Completed (${stats.completedTopics})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                filter === tab.id
                  ? "bg-white dark:bg-gray-900 text-blue-600 dark:text-blue-400 shadow-sm"
                  : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="inline-flex items-center rounded-xl bg-gray-100 dark:bg-gray-800 p-1 border border-gray-200 dark:border-gray-700">
          <button
            type="button"
            onClick={() => setViewMode("cards")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-all ${
              viewMode === "cards"
                ? "bg-white dark:bg-gray-900 text-blue-600 dark:text-blue-400 shadow-sm"
                : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
            }`}
          >
            <ListChecks size={14} /> Checklist
          </button>
          <button
            type="button"
            onClick={() => setViewMode("timeline")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-all ${
              viewMode === "timeline"
                ? "bg-white dark:bg-gray-900 text-blue-600 dark:text-blue-400 shadow-sm"
                : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
            }`}
          >
            <GitCommitHorizontal size={14} /> Roadmap
          </button>
        </div>
      </div>

      {/* Empty filter state */}
      {filteredDays.length === 0 ? (
        <div className="text-center py-12 rounded-2xl border border-dashed border-gray-300 dark:border-gray-700">
          <CheckCircle2 className="h-10 w-10 text-emerald-500 mx-auto mb-2" />
          <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
            {filter === "remaining"
              ? "All topics are completed! Great work."
              : "No completed topics yet. Check off topics as you study!"}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setFilter("all")}
            className="mt-3"
          >
            Show All Topics
          </Button>
        </div>
      ) : viewMode === "cards" ? (
        /* Checklist Day-by-Day Cards Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredDays.map((day, dayIdx) => {
            const topics = day.topics || [];
            const dayTotalHours =
              Math.round(
                topics.reduce(
                  (sum, t) => sum + (Number(t.hours_allocated) || 0),
                  0,
                ) * 10,
              ) / 10;

            const dayCompletedCount = topics.filter((_, idx) =>
              completedTopics.has(getTopicKey(day.day, idx)),
            ).length;
            const isDayComplete =
              topics.length > 0 && dayCompletedCount === topics.length;
            const dayPercent =
              topics.length > 0
                ? Math.round((dayCompletedCount / topics.length) * 100)
                : 0;

            return (
              <motion.div
                key={`${day.day}-${dayIdx}`}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(dayIdx * 0.04, 0.3) }}
                className={`rounded-2xl border p-5 flex flex-col justify-between transition-all ${
                  isDayComplete
                    ? "bg-emerald-50/40 dark:bg-emerald-950/15 border-emerald-300/80 dark:border-emerald-800/60"
                    : "bg-gray-50/70 dark:bg-gray-800/40 border-gray-200 dark:border-gray-800 hover:border-blue-300 dark:hover:border-blue-800"
                }`}
              >
                <div>
                  {/* Day Header */}
                  <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-gray-200/80 dark:border-gray-700/80">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm ${
                          isDayComplete
                            ? "bg-emerald-500 text-white"
                            : "bg-blue-600 text-white"
                        }`}
                      >
                        {isDayComplete ? <CheckCircle2 size={18} /> : day.day}
                      </div>
                      <div>
                        <h4 className="font-bold text-gray-900 dark:text-white flex items-center gap-2">
                          Day {day.day}
                          <span className="text-xs font-medium text-gray-500 dark:text-gray-400 inline-flex items-center gap-1">
                            <Clock size={12} /> {dayTotalHours}h
                          </span>
                        </h4>
                        <div className="text-xs text-gray-500 dark:text-gray-400">
                          {dayCompletedCount}/{topics.length} topics done
                        </div>
                      </div>
                    </div>

                    {topics.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onToggleDay(day, !isDayComplete)}
                        className={`text-xs font-medium px-2.5 py-1.5 rounded-lg border inline-flex items-center gap-1 transition-colors ${
                          isDayComplete
                            ? "bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:text-gray-900"
                            : "bg-blue-50 dark:bg-blue-900/30 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/50"
                        }`}
                      >
                        {isDayComplete ? (
                          <>
                            <RotateCcw size={12} /> Reset
                          </>
                        ) : (
                          <>
                            <CheckCheck size={13} /> Mark Done
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  {/* Topic Checklist */}
                  <ul className="space-y-2.5">
                    {topics.map((topic, topicIdx) => {
                      const isDone = completedTopics.has(
                        getTopicKey(day.day, topicIdx),
                      );
                      if (filter === "completed" && !isDone) return null;
                      if (filter === "remaining" && isDone) return null;

                      return (
                        <li key={topicIdx}>
                          <button
                            type="button"
                            onClick={() => onToggleTopic(day.day, topicIdx)}
                            className={`w-full text-left p-3 rounded-xl border transition-all flex items-start gap-3 ${
                              isDone
                                ? "bg-white/70 dark:bg-gray-900/50 border-emerald-200/80 dark:border-emerald-900/60"
                                : "bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800 hover:border-blue-400 dark:hover:border-blue-700 shadow-xs"
                            }`}
                          >
                            <span className="mt-0.5 shrink-0">
                              {isDone ? (
                                <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                              ) : (
                                <Circle className="h-5 w-5 text-gray-300 dark:text-gray-600" />
                              )}
                            </span>

                            <div className="flex-1 min-w-0">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span
                                  className={`text-sm font-medium leading-snug ${
                                    isDone
                                      ? "line-through text-gray-400 dark:text-gray-500"
                                      : "text-gray-900 dark:text-gray-100"
                                  }`}
                                >
                                  {topic.topic}
                                </span>
                              </div>

                              <div className="flex flex-wrap items-center gap-2 mt-1.5">
                                <span
                                  className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border capitalize ${getFocusBadgeStyle(
                                    topic.focus_area,
                                  )}`}
                                >
                                  {topic.focus_area}
                                </span>
                                <span className="text-[11px] font-medium text-gray-500 dark:text-gray-400 inline-flex items-center gap-1">
                                  <Clock size={11} /> {topic.hours_allocated}h
                                </span>
                              </div>

                              {topic.notes && (
                                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1.5 leading-relaxed">
                                  {topic.notes}
                                </p>
                              )}
                            </div>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                {/* Day Notes & Mini Progress Bar */}
                <div className="mt-4 pt-3 border-t border-gray-200/70 dark:border-gray-700/70 space-y-2.5">
                  {day.notes && (
                    <div className="flex items-start gap-2 text-xs text-gray-600 dark:text-gray-300 bg-blue-50/70 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/50 rounded-lg p-2.5">
                      <AlertCircle
                        size={14}
                        className="text-blue-500 mt-0.5 shrink-0"
                      />
                      <span>{day.notes}</span>
                    </div>
                  )}

                  <div className="flex items-center gap-2.5">
                    <div className="h-1.5 flex-1 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          isDayComplete ? "bg-emerald-500" : "bg-blue-500"
                        }`}
                        style={{ width: `${dayPercent}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 w-9 text-right">
                      {dayPercent}%
                    </span>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      ) : (
        /* Clean Vertical Roadmap Timeline View */
        <div className="relative pl-6 sm:pl-8 space-y-6 before:content-[''] before:absolute before:left-3 sm:before:left-4 before:top-3 before:bottom-3 before:w-0.5 before:bg-gradient-to-b before:from-blue-500 before:via-indigo-500 before:to-emerald-500">
          {filteredDays.map((day, idx) => {
            const topics = day.topics || [];
            const doneCount = topics.filter((_, tIdx) =>
              completedTopics.has(getTopicKey(day.day, tIdx)),
            ).length;
            const isDayComplete =
              topics.length > 0 && doneCount === topics.length;

            return (
              <motion.div
                key={`${day.day}-${idx}`}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: Math.min(idx * 0.04, 0.3) }}
                className="relative"
              >
                {/* Timeline node */}
                <div
                  className={`absolute -left-6 sm:-left-8 top-4 w-6 h-6 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-xs font-bold shadow-md border-2 border-white dark:border-gray-900 ${
                    isDayComplete
                      ? "bg-emerald-500 text-white"
                      : "bg-blue-600 text-white"
                  }`}
                >
                  {isDayComplete ? <CheckCircle2 size={14} /> : day.day}
                </div>

                <div className="ml-3 rounded-2xl border border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-800/40 p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2">
                      <Calendar size={15} className="text-blue-500" />
                      <h4 className="font-bold text-gray-900 dark:text-white">
                        Day {day.day}
                      </h4>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 font-medium">
                        {doneCount}/{topics.length} done
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleDay(day, !isDayComplete)}
                      className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      {isDayComplete ? "Unmark Day" : "Complete Day"}
                    </button>
                  </div>

                  <div className="space-y-2">
                    {topics.map((topic, tIdx) => {
                      const isDone = completedTopics.has(
                        getTopicKey(day.day, tIdx),
                      );
                      if (filter === "completed" && !isDone) return null;
                      if (filter === "remaining" && isDone) return null;

                      return (
                        <button
                          key={tIdx}
                          type="button"
                          onClick={() => onToggleTopic(day.day, tIdx)}
                          className="w-full text-left flex items-center justify-between gap-3 p-2.5 rounded-lg bg-white dark:bg-gray-900 border border-gray-200/80 dark:border-gray-800 hover:border-blue-400 transition-colors"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {isDone ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                            ) : (
                              <BookOpen className="h-4 w-4 text-blue-500 shrink-0" />
                            )}
                            <span
                              className={`text-sm truncate ${
                                isDone
                                  ? "line-through text-gray-400"
                                  : "text-gray-800 dark:text-gray-200 font-medium"
                              }`}
                            >
                              {topic.topic}
                            </span>
                          </div>
                          <span className="text-xs text-gray-500 shrink-0">
                            {topic.hours_allocated}h
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {day.notes && (
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-3 italic">
                      Tip: {day.notes}
                    </p>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default PreparedPlan;
