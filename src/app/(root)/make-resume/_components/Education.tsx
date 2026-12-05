"use client";

import React from "react";
import { Award, Calendar, GraduationCap } from "lucide-react";
import { createItemId, EducationItem } from "../types";
import {
  AddEntryButton,
  EmptySectionState,
  EntryCard,
  FieldInput,
  FieldTextarea,
  SectionHeader,
} from "./FormPrimitives";

interface EducationProps {
  items: EducationItem[];
  onAdd: (item: EducationItem) => void;
  onUpdate: <F extends keyof EducationItem>(
    index: number,
    field: F,
    value: EducationItem[F],
  ) => void;
  onRemove: (index: number) => void;
  onMove: (index: number, direction: "up" | "down") => void;
}

const Education = ({
  items,
  onAdd,
  onUpdate,
  onRemove,
  onMove,
}: EducationProps) => {
  const handleAdd = () =>
    onAdd({
      id: createItemId("edu"),
      institution: "",
      degree: "",
      year: "",
      details: "",
    });

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Education"
        description="Degrees, universities, bootcamps, and notable academic achievements."
      />

      {items.length === 0 ? (
        <EmptySectionState
          icon={<GraduationCap className="w-5 h-5" />}
          title="No education added yet"
          description="Add your university degrees, graduation dates, GPA, or relevant coursework."
          actionLabel="Add Education"
          onAction={handleAdd}
        />
      ) : (
        <div className="space-y-4">
          {items.map((edu, index) => (
            <EntryCard
              key={edu.id}
              title={edu.degree || `Education #${index + 1}`}
              subtitle={
                [edu.institution, edu.year].filter(Boolean).join(" · ") ||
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
                  label="Institution"
                  icon={<GraduationCap className="w-3.5 h-3.5" />}
                  value={edu.institution}
                  onChange={(v) => onUpdate(index, "institution", v)}
                  placeholder="Stanford University"
                />
                <FieldInput
                  label="Degree / Program"
                  icon={<Award className="w-3.5 h-3.5" />}
                  value={edu.degree}
                  onChange={(v) => onUpdate(index, "degree", v)}
                  placeholder="B.S. in Computer Science"
                />
                <FieldInput
                  label="Graduation Year / Range"
                  icon={<Calendar className="w-3.5 h-3.5" />}
                  value={edu.year}
                  onChange={(v) => onUpdate(index, "year", v)}
                  placeholder="2019 – 2023"
                />
              </div>
              <FieldTextarea
                label="Highlights (GPA, Honors, Coursework)"
                value={edu.details}
                onChange={(v) => onUpdate(index, "details", v)}
                placeholder="GPA: 3.85/4.0 · Dean's List · Relevant Coursework: Distributed Systems, Algorithms"
                rows={2}
              />
            </EntryCard>
          ))}
          <AddEntryButton label="Add Education" onClick={handleAdd} />
        </div>
      )}
    </div>
  );
};

export default Education;
