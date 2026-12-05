"use client";

import React, { useMemo, useRef } from "react";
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
  Trophy,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  CheckCheck,
  RotateCcw,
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

const container = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05,
    },
  },
};

function getFocusBadgeClass(focusArea: string) {
  const normalized = (focusArea || "").toLowerCase();
  if (normalized.includes("revision") || normalized.includes("review")) {
    return "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300";
  }
  if (normalized.includes("practice") || normalized.includes("mock")) {
    return "bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300";
  }
  return "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300";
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
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const stats = useMemo(
    () => computePlanProgress(studyPlan, completedTopics),
    [studyPlan, completedTopics],
  );

  const scrollTimeline = (direction: "left" | "right") => {
    if (!scrollContainerRef.current) return;
    scrollContainerRef.current.scrollBy({
      left: direction === "left" ? -360 : 360,
      behavior: "smooth",
    });
  };

  const renderDayCard = (day: StudyPlanDay, index: number) => {
    const topics = day.topics || [];
    const dayCompletedCount = topics.filter((_, tIdx) =>
      completedTopics.has(getTopicKey(day.day, tIdx)),
    ).length;
    const isDayComplete =
      topics.length > 0 && dayCompletedCount === topics.length;
    const dayPercent =
      topics.length > 0
        ? Math.round((dayCompletedCount / topics.length) * 100)
        : 0;
    const dayHours =
      Math.round(
        topics.reduce((sum, t) => sum + (Number(t.hours_allocated) || 0), 0) *
          10,
      ) / 10;

    return (
      <motion.div
        className={`relative w-full p-4 rounded-xl shadow-lg bg-gradient-to-br overflow-hidden border transition-colors ${
          isDayComplete
            ? "from-emerald-50 to-white dark:from-emerald-950/40 dark:to-gray-900 border-emerald-400/70 dark:border-emerald-700/60"
            : "from-white to-blue-50 dark:from-gray-800 dark:to-gray-900 border-blue-200 dark:border-blue-800/40"
        }`}
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: Math.min(index * 0.08, 0.5), duration: 0.4 }}
        whileHover={{
          scale: 1.02,
          boxShadow: isDayComplete
            ? "0 10px 25px -5px rgba(16, 185, 129, 0.3)"
            : "0 10px 25px -5px rgba(59, 130, 246, 0.35)",
        }}
      >
        {/* Card Header */}
        <div className="flex items-center justify-between gap-2 mb-3 pb-2 border-b border-blue-100 dark:border-blue-800/50">
          <div className="flex items-center gap-2">
            <div
              className={`p-1.5 rounded-lg ${
                isDayComplete
                  ? "bg-emerald-100 dark:bg-emerald-900/50"
                  : "bg-blue-100 dark:bg-blue-900/50"
              }`}
            >
              <Calendar
                size={15}
                className={
                  isDayComplete
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-blue-600 dark:text-blue-400"
                }
              />
            </div>
            <div>
              <h3
                className={`text-base font-bold bg-clip-text text-transparent ${
                  isDayComplete
                    ? "bg-gradient-to-r from-emerald-600 to-teal-500 dark:from-emerald-400 dark:to-teal-300"
                    : "bg-gradient-to-r from-blue-600 to-blue-400 dark:from-blue-400 dark:to-blue-300"
                }`}
              >
                Day {day.day}
              </h3>
              <span className="text-[11px] text-gray-500 dark:text-gray-400 inline-flex items-center gap-1">
                <Clock size={10} /> {dayHours}h · {dayCompletedCount}/
                {topics.length} done
              </span>
            </div>
          </div>

          {topics.length > 0 && (
            <button
              type="button"
              onClick={() => onToggleDay(day, !isDayComplete)}
              className={`px-2 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 transition-colors border ${
                isDayComplete
                  ? "bg-white/80 dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:text-gray-900"
                  : "bg-blue-100/80 dark:bg-blue-900/40 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-200/70"
              }`}
              title={isDayComplete ? "Reset day progress" : "Mark all topics done"}
            >
              {isDayComplete ? (
                <>
                  <RotateCcw size={11} /> Reset
                </>
              ) : (
                <>
                  <CheckCheck size={12} /> Done
                </>
              )}
            </button>
          )}
        </div>

        {/* Interactive Topics Checklist */}
        <div className="mb-3">
          <div className="flex items-center gap-1.5 mb-2">
            <BookOpen
              size={14}
              className="text-blue-500 dark:text-blue-400 shrink-0"
            />
            <h4 className="font-semibold text-gray-800 dark:text-gray-200 text-xs uppercase tracking-wide">
              Topics
            </h4>
          </div>

          <ul className="space-y-1.5 text-xs">
            {topics.length > 0 ? (
              topics.map((topic, tIdx) => {
                const isDone = completedTopics.has(getTopicKey(day.day, tIdx));
                return (
                  <li key={tIdx}>
                    <button
                      type="button"
                      onClick={() => onToggleTopic(day.day, tIdx)}
                      className={`w-full text-left p-2 rounded-lg border transition-all flex items-start gap-2 ${
                        isDone
                          ? "bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200/80 dark:border-emerald-800/50"
                          : "bg-white/80 dark:bg-gray-900/60 border-blue-100 dark:border-gray-700/80 hover:border-blue-400 dark:hover:border-blue-600"
                      }`}
                    >
                      <span className="mt-0.5 shrink-0">
                        {isDone ? (
                          <CheckCircle2
                            size={15}
                            className="text-emerald-500"
                          />
                        ) : (
                          <Circle
                            size={15}
                            className="text-blue-400/70 dark:text-gray-500"
                          />
                        )}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div
                          className={`font-medium leading-snug ${
                            isDone
                              ? "line-through text-gray-400 dark:text-gray-500"
                              : "text-gray-800 dark:text-gray-100"
                          }`}
                        >
                          {topic.topic || "Unnamed Topic"}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-semibold capitalize ${getFocusBadgeClass(
                              topic.focus_area,
                            )}`}
                          >
                            {topic.focus_area}
                          </span>
                          <span className="text-[10px] text-gray-500 dark:text-gray-400">
                            {topic.hours_allocated}h
                          </span>
                        </div>
                        {topic.notes && (
                          <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-1 leading-relaxed">
                            {topic.notes}
                          </p>
                        )}
                      </div>
                    </button>
                  </li>
                );
              })
            ) : (
              <li className="flex items-center text-yellow-600 dark:text-yellow-400">
                <div className="w-1.5 h-1.5 rounded-full bg-yellow-500 mr-1.5" />
                No topics assigned
              </li>
            )}
          </ul>
        </div>

        {/* Day Notes */}
        {day.notes && (
          <div className="flex items-start p-2 rounded-lg bg-blue-50/90 dark:bg-blue-900/25 text-gray-700 dark:text-gray-300 text-[11px] leading-relaxed mb-3">
            <AlertCircle
              size={13}
              className="text-blue-500 dark:text-blue-400 mt-0.5 mr-1.5 shrink-0"
            />
            <p>{day.notes}</p>
          </div>
        )}

        {/* Real Day Progress Bar */}
        <div className="pt-2 border-t border-blue-100 dark:border-blue-800/50">
          <div className="flex justify-between items-center text-[11px] text-gray-500 dark:text-gray-400">
            <span>Day Progress</span>
            <span
              className={`font-bold ${
                isDayComplete
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-blue-600 dark:text-blue-400"
              }`}
            >
              {dayPercent}%
            </span>
          </div>
          <div className="mt-1 h-1.5 w-full bg-blue-100 dark:bg-blue-900/30 rounded-full overflow-hidden">
            <motion.div
              className={`h-full rounded-full relative ${
                isDayComplete
                  ? "bg-gradient-to-r from-emerald-400 to-emerald-600"
                  : "bg-gradient-to-r from-blue-400 to-blue-600 dark:from-blue-500 dark:to-blue-300"
              }`}
              initial={{ width: 0 }}
              animate={{ width: `${dayPercent}%` }}
              transition={{ duration: 0.4 }}
            />
          </div>
        </div>
      </motion.div>
    );
  };

  return (
    <div className="flex flex-col rounded-xl bg-gray-50 dark:bg-gray-950 transition-colors duration-200 overflow-hidden">
      {/* Compact Overall Progress & Save Header Bar */}
      <div className="px-5 py-4 bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4 flex-1">
          <div className="flex items-center gap-2">
            {stats.percentage === 100 ? (
              <Trophy className="h-5 w-5 text-amber-500" />
            ) : (
              <Sparkles className="h-5 w-5 text-blue-500" />
            )}
            <span className="text-sm font-bold text-gray-900 dark:text-white">
              {stats.percentage}% Complete
            </span>
          </div>

          <div className="flex-1 min-w-[160px] max-w-xs h-2 bg-blue-100 dark:bg-gray-800 rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-gradient-to-r from-blue-500 via-indigo-500 to-emerald-500 rounded-full"
              initial={{ width: 0 }}
              animate={{ width: `${stats.percentage}%` }}
              transition={{ duration: 0.4 }}
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500 dark:text-gray-400">
            <span>
              <strong className="text-gray-800 dark:text-gray-200">
                {stats.completedTopics}/{stats.totalTopics}
              </strong>{" "}
              topics
            </span>
            <span>•</span>
            <span>
              <strong className="text-gray-800 dark:text-gray-200">
                {stats.completedHours}h/{stats.totalHours}h
              </strong>{" "}
              studied
            </span>
            <span>•</span>
            <span>
              <strong className="text-gray-800 dark:text-gray-200">
                {stats.completedDays}/{stats.totalDays}
              </strong>{" "}
              days done
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Horizontal scroll controls */}
          <div className="inline-flex items-center rounded-lg border border-gray-200 dark:border-gray-700 overflow-hidden">
            <button
              type="button"
              onClick={() => scrollTimeline("left")}
              className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-300 transition-colors"
              title="Scroll timeline left"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              onClick={() => scrollTimeline("right")}
              className="p-1.5 border-l border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-300 transition-colors"
              title="Scroll timeline right"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          {canSaveToCloud && (
            <Button
              type="button"
              size="sm"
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
                  <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                  Saving...
                </>
              ) : hasUnsavedProgress ? (
                <>
                  <Save className="h-3.5 w-3.5 mr-1.5" />
                  Save Progress
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5 mr-1.5" />
                  Progress Saved
                </>
              )}
            </Button>
          )}
        </div>
      </div>

      {/* Edge-to-Edge Horizontal Glowing Timeline */}
      <motion.div
        ref={scrollContainerRef}
        className="w-full overflow-x-auto py-10 px-6"
        variants={container}
        initial="hidden"
        animate="show"
      >
        <div className="relative min-w-max mx-auto">
          {/* Alternating Top Cards Row + Center Edge-to-Edge Line + Bottom Cards Row */}
          <div className="relative flex items-stretch">
            {/* Full edge-to-edge glowing horizontal timeline track */}
            <motion.div
              className="pointer-events-none absolute left-0 right-0 top-1/2 -translate-y-1/2 h-1.5 bg-gradient-to-r from-blue-300 via-blue-500 to-blue-300 dark:from-blue-700 dark:via-blue-400 dark:to-blue-700 rounded-full z-10"
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              transition={{ duration: 1.2, ease: "easeOut" }}
            >
              {/* Animated glowing dot moving across the edge-to-edge timeline */}
              <motion.div
                className="absolute w-4 h-4 bg-blue-400 rounded-full shadow-lg shadow-blue-500/60 top-1/2 -translate-y-1/2"
                animate={{
                  left: ["0%", "100%"],
                  opacity: [0, 1, 0],
                }}
                transition={{
                  duration: 8,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
              />
            </motion.div>

            {studyPlan.map((day, index) => {
              const isTop = index % 2 === 0;
              const topics = day.topics || [];
              const dayDoneCount = topics.filter((_, tIdx) =>
                completedTopics.has(getTopicKey(day.day, tIdx)),
              ).length;
              const isDayComplete =
                topics.length > 0 && dayDoneCount === topics.length;

              return (
                <div
                  key={`${day.day}-${index}`}
                  className="relative flex flex-col items-center mx-4 first:ml-0 last:mr-0"
                  style={{ width: 310 }}
                >
                  {/* TOP HALF */}
                  <div className="flex-1 w-full flex flex-col justify-end items-center pb-0">
                    {isTop && (
                      <>
                        {renderDayCard(day, index)}
                        <motion.div
                          className={`w-0.5 h-10 ${
                            isDayComplete
                              ? "bg-gradient-to-b from-emerald-400 to-emerald-600"
                              : "bg-gradient-to-b from-blue-300 to-blue-500 dark:from-blue-400 dark:to-blue-500"
                          }`}
                          initial={{ scaleY: 0 }}
                          animate={{ scaleY: 1 }}
                          transition={{
                            delay: Math.min(index * 0.08, 0.5),
                            duration: 0.35,
                          }}
                        />
                      </>
                    )}
                  </div>

                  {/* CENTER PULSING NODE ON THE HORIZONTAL LINE */}
                  <div className="relative z-20 flex items-center justify-center my-0 h-10">
                    <motion.button
                      type="button"
                      onClick={() => onToggleDay(day, !isDayComplete)}
                      title={`Day ${day.day}: click to mark ${isDayComplete ? "incomplete" : "complete"}`}
                      className={`relative w-9 h-9 rounded-full flex items-center justify-center shadow-lg cursor-pointer ${
                        isDayComplete
                          ? "bg-gradient-to-br from-emerald-400 to-emerald-600"
                          : "bg-gradient-to-br from-blue-400 to-blue-600 dark:from-blue-300 dark:to-blue-500"
                      }`}
                      whileHover={{
                        scale: 1.2,
                        boxShadow: isDayComplete
                          ? "0 0 18px rgba(16, 185, 129, 0.75)"
                          : "0 0 18px rgba(59, 130, 246, 0.75)",
                      }}
                      whileTap={{ scale: 0.92 }}
                      transition={{
                        type: "spring",
                        stiffness: 500,
                        damping: 12,
                      }}
                    >
                      {/* Ripple animations */}
                      <motion.span
                        className={`pointer-events-none absolute inset-0 rounded-full opacity-60 ${
                          isDayComplete ? "bg-emerald-400" : "bg-blue-400"
                        }`}
                        animate={{
                          scale: [1, 1.75, 1],
                          opacity: [0.55, 0, 0.55],
                        }}
                        transition={{
                          duration: 2.2,
                          repeat: Infinity,
                          repeatType: "loop",
                          delay: index * 0.15,
                        }}
                      />
                      <span className="relative z-10 text-white font-bold text-sm flex items-center justify-center">
                        {isDayComplete ? <CheckCircle2 size={18} /> : day.day}
                      </span>
                    </motion.button>
                  </div>

                  {/* BOTTOM HALF */}
                  <div className="flex-1 w-full flex flex-col justify-start items-center pt-0">
                    {!isTop && (
                      <>
                        <motion.div
                          className={`w-0.5 h-10 ${
                            isDayComplete
                              ? "bg-gradient-to-b from-emerald-600 to-emerald-400"
                              : "bg-gradient-to-b from-blue-500 to-blue-300 dark:from-blue-500 dark:to-blue-400"
                          }`}
                          initial={{ scaleY: 0 }}
                          animate={{ scaleY: 1 }}
                          transition={{
                            delay: Math.min(index * 0.08, 0.5),
                            duration: 0.35,
                          }}
                        />
                        {renderDayCard(day, index)}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export default PreparedPlan;
