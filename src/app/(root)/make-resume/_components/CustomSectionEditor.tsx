"use client";

import React from "react";
import { Calendar, Layers, Trash2, Type } from "lucide-react";
import { CustomEntryItem, CustomSection } from "../types";
import {
  AddEntryButton,
  EmptySectionState,
  EntryCard,
  FieldInput,
  FieldTextarea,
  SectionHeader,
} from "./FormPrimitives";

interface CustomSectionEditorProps {
  section: CustomSection;
  onUpdateTitle: (title: string) => void;
  onRemoveSection: () => void;
  onAddItem: () => void;
  onUpdateItem: <F extends keyof CustomEntryItem>(
    index: number,
    field: F,
    value: CustomEntryItem[F],
  ) => void;
  onRemoveItem: (index: number) => void;
}

export default function CustomSectionEditor({
  section,
  onUpdateTitle,
  onRemoveSection,
  onAddItem,
  onUpdateItem,
  onRemoveItem,
}: CustomSectionEditorProps) {
  return (
    <div className="space-y-5">
      <SectionHeader
        title={section.title || "Custom Section"}
        description="Modular custom block — rename, reorder, or hide it anytime from the left panel."
        action={
          <button
            type="button"
            onClick={onRemoveSection}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-500/20 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete Section
          </button>
        }
      />

      <FieldInput
        label="Section Heading (appears on resume)"
        icon={<Type className="w-3.5 h-3.5" />}
        value={section.title}
        onChange={onUpdateTitle}
        placeholder="Awards & Leadership / Publications / Open Source"
      />

      {section.items.length === 0 ? (
        <EmptySectionState
          icon={<Layers className="w-5 h-5" />}
          title="No entries in this section"
          description="Add entries such as awards, publications, talks, or volunteer roles."
          actionLabel="Add Entry"
          onAction={onAddItem}
        />
      ) : (
        <div className="space-y-4">
          {section.items.map((item, index) => (
            <EntryCard
              key={item.id}
              title={item.heading || `Entry #${index + 1}`}
              subtitle={
                [item.subheading, item.date].filter(Boolean).join(" · ") ||
                undefined
              }
              index={index}
              total={section.items.length}
              onDelete={() => onRemoveItem(index)}
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <FieldInput
                  label="Title / Heading"
                  value={item.heading}
                  onChange={(v) => onUpdateItem(index, "heading", v)}
                  placeholder="Best Paper Award"
                />
                <FieldInput
                  label="Organization / Context"
                  value={item.subheading}
                  onChange={(v) => onUpdateItem(index, "subheading", v)}
                  placeholder="ACM Symposium"
                />
                <FieldInput
                  label="Date / Year"
                  icon={<Calendar className="w-3.5 h-3.5" />}
                  value={item.date}
                  onChange={(v) => onUpdateItem(index, "date", v)}
                  placeholder="2024"
                />
              </div>
              <FieldTextarea
                label="Details / Bullets"
                value={item.description}
                onChange={(v) => onUpdateItem(index, "description", v)}
                placeholder="Brief details or bullet points..."
                rows={3}
              />
            </EntryCard>
          ))}
          <AddEntryButton label="Add Another Entry" onClick={onAddItem} />
        </div>
      )}
    </div>
  );
}
