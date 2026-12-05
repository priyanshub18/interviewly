"use client";

import React from "react";
import {
  CheckCircle2,
  Lightbulb,
  Loader2,
  RotateCcw,
  Sparkles,
  Wand2,
} from "lucide-react";
import { EnhancementResult } from "../types";
import { SectionHeader } from "./FormPrimitives";

interface AIEnhancementProps {
  enhanceSummary: () => void;
  enhanceEntireResume: () => void;
  enhancingKey: string | null;
  enhancementResults: EnhancementResult | null;
  canUndo: boolean;
  onUndo: () => void;
}

const AIEnhancement = ({
  enhanceSummary,
  enhanceEntireResume,
  enhancingKey,
  enhancementResults,
  canUndo,
  onUndo,
}: AIEnhancementProps) => {
  const isSummaryLoading = enhancingKey === "summary";
  const isFullLoading = enhancingKey === "full";
  const isAnyLoading = Boolean(enhancingKey);

  return (
    <div className="space-y-6">
      <SectionHeader
        title="AI Polish & ATS Optimization"
        description="Upgrade weak phrasing into action-verb bullets without losing your structure or fabricating facts."
        action={
          canUndo ? (
            <button
              type="button"
              onClick={onUndo}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background hover:bg-muted px-3 py-1.5 text-xs font-medium text-foreground transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Undo Last AI Edit
            </button>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-xl border border-border bg-card/60 p-5 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
              <Sparkles className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-semibold text-foreground">
              Enhance Summary
            </h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Rewrites your professional summary to align with your target role
              and industry keywords.
            </p>
          </div>
          <button
            type="button"
            onClick={enhanceSummary}
            disabled={isAnyLoading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white py-2.5 px-4 text-xs font-semibold transition-colors disabled:opacity-50"
          >
            {isSummaryLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            {isSummaryLoading ? "Enhancing Summary..." : "Enhance Summary"}
          </button>
        </div>

        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-5 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <Wand2 className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-semibold text-foreground">
              Full Structured Polish
            </h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Polishes your summary, every experience role, education details,
              and project bullets cleanly in one pass.
            </p>
          </div>
          <button
            type="button"
            onClick={enhanceEntireResume}
            disabled={isAnyLoading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white py-2.5 px-4 text-xs font-semibold transition-colors disabled:opacity-50"
          >
            {isFullLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Wand2 className="w-4 h-4" />
            )}
            {isFullLoading ? "Polishing Full Resume..." : "Enhance Full Resume"}
          </button>
        </div>
      </div>

      {enhancementResults ? (
        <div className="rounded-xl border border-emerald-500/30 bg-card p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              <h4 className="text-sm font-semibold text-foreground">
                Latest Report — {enhancementResults.label || "Resume"}
              </h4>
            </div>
            <span className="text-[11px] text-muted-foreground">
              Updated at {enhancementResults.timestamp}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg bg-muted/50 p-3">
              <p className="text-[11px] text-muted-foreground">Word Count</p>
              <p className="text-sm font-semibold text-foreground mt-1">
                {enhancementResults.word_count.original} →{" "}
                <span className="text-blue-600 dark:text-blue-400">
                  {enhancementResults.word_count.enhanced}
                </span>
              </p>
            </div>
            <div className="rounded-lg bg-muted/50 p-3">
              <p className="text-[11px] text-muted-foreground">
                ATS Readability
              </p>
              <p className="text-sm font-semibold text-foreground mt-1">
                {enhancementResults.readability_score.original}/10 →{" "}
                <span className="text-emerald-600 dark:text-emerald-400">
                  {enhancementResults.readability_score.enhanced}/10
                </span>
              </p>
            </div>
          </div>

          {enhancementResults.improvements_made.length > 0 && (
            <div className="space-y-2">
              <h5 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Improvements Applied
              </h5>
              <ul className="space-y-1.5">
                {enhancementResults.improvements_made.map((item, idx) => (
                  <li
                    key={idx}
                    className="text-xs text-foreground flex items-start gap-2"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {enhancementResults.suggestions.length > 0 && (
            <div className="space-y-2">
              <h5 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Next Suggestions
              </h5>
              <ul className="space-y-1.5">
                {enhancementResults.suggestions.map((item, idx) => (
                  <li
                    key={idx}
                    className="text-xs text-muted-foreground flex items-start gap-2"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-1.5 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-muted/20 p-5 space-y-2.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Lightbulb className="w-4 h-4 text-amber-500" />
            <span>Tips for Stronger ATS Results</span>
          </div>
          <ul className="text-xs text-muted-foreground space-y-1.5 list-disc pl-4">
            <li>
              Fill in your <strong>Professional Title</strong> and{" "}
              <strong>Target Industry</strong> in Personal Info so AI tailors
              keywords accurately.
            </li>
            <li>
              You can also polish individual <strong>Experience</strong> or{" "}
              <strong>Project</strong> entries directly inside those tabs.
            </li>
            <li>
              Every AI edit saves an automatic snapshot so you can undo with one
              click.
            </li>
          </ul>
        </div>
      )}
    </div>
  );
};

export default AIEnhancement;
