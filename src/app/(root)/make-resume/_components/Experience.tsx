"use client";

import React from "react";
import {
  Briefcase,
  Calendar,
  Loader2,
  MapPin,
  Sparkles,
  User,
} from "lucide-react";
import { createItemId, ExperienceItem } from "../types";
import {
  AddEntryButton,
  EmptySectionState,
  EntryCard,
  FieldInput,
  FieldTextarea,
  SectionHeader,
} from "./FormPrimitives";

interface ExperienceProps {
  items: ExperienceItem[];
  onAdd: (item: ExperienceItem) => void;
  onUpdate: <F extends keyof ExperienceItem>(
    index: number,
    field: F,
    value: ExperienceItem[F],
  ) => void;
  onRemove: (index: number) => void;
  onMove: (index: number, direction: "up" | "down") => void;
  onEnhanceItem: (index: number) => void;
  enhancingKey: string | null;
}

const Experience = ({
  items,
  onAdd,
  onUpdate,
  onRemove,
  onMove,
  onEnhanceItem,
  enhancingKey,
}: ExperienceProps) => {
  const handleAdd = () =>
    onAdd({
      id: createItemId("exp"),
      company: "",
      position: "",
      duration: "",
      location: "",
      description: "",
    });

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Work Experience"
        description="List relevant roles in reverse chronological order. Put each achievement on a new line."
      />

      {items.length === 0 ? (
        <EmptySectionState
          icon={<Briefcase className="w-5 h-5" />}
          title="No experience added yet"
          description="Add your internships, full-time roles, or freelance work with measurable achievements."
          actionLabel="Add Experience"
          onAction={handleAdd}
        />
      ) : (
        <div className="space-y-4">
          {items.map((exp, index) => {
            const isItemEnhancing = enhancingKey === `experience_${exp.id}`;
            return (
              <EntryCard
                key={exp.id}
                title={exp.position || `Role #${index + 1}`}
                subtitle={
                  [exp.company, exp.duration].filter(Boolean).join(" · ") ||
                  undefined
                }
                index={index}
                total={items.length}
                onMoveUp={() => onMove(index, "up")}
                onMoveDown={() => onMove(index, "down")}
                onDelete={() => onRemove(index)}
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FieldInput
                    label="Position / Title"
                    icon={<User className="w-3.5 h-3.5" />}
                    value={exp.position}
                    onChange={(v) => onUpdate(index, "position", v)}
                    placeholder="Senior Software Engineer"
                  />
                  <FieldInput
                    label="Company"
                    icon={<Briefcase className="w-3.5 h-3.5" />}
                    value={exp.company}
                    onChange={(v) => onUpdate(index, "company", v)}
                    placeholder="Nimbus Cloud Systems"
                  />
                  <FieldInput
                    label="Duration"
                    icon={<Calendar className="w-3.5 h-3.5" />}
                    value={exp.duration}
                    onChange={(v) => onUpdate(index, "duration", v)}
                    placeholder="Mar 2022 – Present"
                  />
                  <FieldInput
                    label="Location (optional)"
                    icon={<MapPin className="w-3.5 h-3.5" />}
                    value={exp.location || ""}
                    onChange={(v) => onUpdate(index, "location", v)}
                    placeholder="Remote / San Francisco, CA"
                  />
                </div>

                <FieldTextarea
                  label="Key Achievements & Responsibilities"
                  value={exp.description}
                  onChange={(v) => onUpdate(index, "description", v)}
                  placeholder="• Led migration to Next.js App Router, reducing p95 latency by 45%&#10;• Mentored 3 junior engineers and instituted automated CI testing"
                  rows={4}
                  helperText="Start each bullet on a new line (• or -) for clean formatting on your PDF."
                  headerAction={
                    <button
                      type="button"
                      onClick={() => onEnhanceItem(index)}
                      disabled={Boolean(enhancingKey)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600/10 hover:bg-blue-600 text-blue-600 dark:text-blue-400 hover:text-white border border-blue-500/30 px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-50"
                    >
                      {isItemEnhancing ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5" />
                      )}
                      {isItemEnhancing ? "Polishing..." : "AI Polish Bullets"}
                    </button>
                  }
                />
              </EntryCard>
            );
          })}
          <AddEntryButton label="Add Another Role" onClick={handleAdd} />
        </div>
      )}
    </div>
  );
};

export default Experience;
