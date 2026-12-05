"use client";

import React from "react";
import {
  Code,
  FolderOpen,
  Globe,
  Loader2,
  Sparkles,
} from "lucide-react";
import { createItemId, ProjectItem } from "../types";
import {
  AddEntryButton,
  EmptySectionState,
  EntryCard,
  FieldInput,
  FieldTextarea,
  SectionHeader,
} from "./FormPrimitives";

interface ProjectsProps {
  items: ProjectItem[];
  onAdd: (item: ProjectItem) => void;
  onUpdate: <F extends keyof ProjectItem>(
    index: number,
    field: F,
    value: ProjectItem[F],
  ) => void;
  onRemove: (index: number) => void;
  onMove: (index: number, direction: "up" | "down") => void;
  onEnhanceItem: (index: number) => void;
  enhancingKey: string | null;
}

const Projects = ({
  items,
  onAdd,
  onUpdate,
  onRemove,
  onMove,
  onEnhanceItem,
  enhancingKey,
}: ProjectsProps) => {
  const handleAdd = () =>
    onAdd({
      id: createItemId("proj"),
      name: "",
      technologies: "",
      link: "",
      description: "",
    });

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Projects"
        description="Showcase technical builds, open-source contributions, or product launches."
      />

      {items.length === 0 ? (
        <EmptySectionState
          icon={<FolderOpen className="w-5 h-5" />}
          title="No projects added yet"
          description="Highlight 2–3 strong projects with the stack used, live link, and measurable outcomes."
          actionLabel="Add Project"
          onAction={handleAdd}
        />
      ) : (
        <div className="space-y-4">
          {items.map((project, index) => {
            const isItemEnhancing = enhancingKey === `project_${project.id}`;
            return (
              <EntryCard
                key={project.id}
                title={project.name || `Project #${index + 1}`}
                subtitle={project.technologies || undefined}
                index={index}
                total={items.length}
                onMoveUp={() => onMove(index, "up")}
                onMoveDown={() => onMove(index, "down")}
                onDelete={() => onRemove(index)}
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FieldInput
                    label="Project Name"
                    icon={<FolderOpen className="w-3.5 h-3.5" />}
                    value={project.name}
                    onChange={(v) => onUpdate(index, "name", v)}
                    placeholder="Interviewly — Collaborative Tech Platform"
                  />
                  <FieldInput
                    label="Technologies Used"
                    icon={<Code className="w-3.5 h-3.5" />}
                    value={project.technologies}
                    onChange={(v) => onUpdate(index, "technologies", v)}
                    placeholder="Next.js, TypeScript, Convex, Tailwind"
                  />
                </div>

                <FieldInput
                  label="Repository / Live URL"
                  icon={<Globe className="w-3.5 h-3.5" />}
                  value={project.link}
                  onChange={(v) => onUpdate(index, "link", v)}
                  placeholder="https://github.com/username/project"
                />

                <FieldTextarea
                  label="Description & Impact"
                  value={project.description}
                  onChange={(v) => onUpdate(index, "description", v)}
                  placeholder="• Built real-time collaborative coding interviews backed by Convex reactive queries&#10;• Reduced cold-start AI latency by 70% through structured prompt caching"
                  rows={3}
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
                      {isItemEnhancing ? "Polishing..." : "AI Polish"}
                    </button>
                  }
                />
              </EntryCard>
            );
          })}
          <AddEntryButton label="Add Another Project" onClick={handleAdd} />
        </div>
      )}
    </div>
  );
};

export default Projects;
