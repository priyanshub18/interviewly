"use client";

import React, { useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Plus,
  Trash2,
  X,
} from "lucide-react";

const INPUT_BASE =
  "w-full rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-colors";

export function SectionHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-border">
      <div>
        <h2 className="text-lg font-semibold text-foreground">{title}</h2>
        {description && (
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            {description}
          </p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function FieldInput({
  label,
  icon,
  value,
  onChange,
  placeholder,
  type = "text",
}: {
  label: string;
  icon?: React.ReactNode;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
}) {
  return (
    <div className="space-y-1.5">
      <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
        {icon}
        <span>{label}</span>
      </label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={INPUT_BASE}
      />
    </div>
  );
}

export function FieldTextarea({
  label,
  value,
  onChange,
  placeholder,
  rows = 4,
  helperText,
  headerAction,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
  helperText?: string;
  headerAction?: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-medium text-muted-foreground">
          {label}
        </label>
        {headerAction}
      </div>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={rows}
        className={`${INPUT_BASE} resize-y leading-relaxed`}
      />
      {helperText && (
        <p className="text-[11px] text-muted-foreground">{helperText}</p>
      )}
    </div>
  );
}

export function EntryCard({
  title,
  subtitle,
  index,
  total,
  onMoveUp,
  onMoveDown,
  onDelete,
  children,
}: {
  title: string;
  subtitle?: string;
  index: number;
  total: number;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onDelete: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-border bg-card/60 p-4 sm:p-5 space-y-4 transition-colors hover:border-blue-500/30">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-border/70">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground truncate">
            {title}
          </p>
          {subtitle && (
            <p className="text-xs text-muted-foreground truncate">{subtitle}</p>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {onMoveUp && (
            <button
              type="button"
              onClick={onMoveUp}
              disabled={index === 0}
              title="Move up"
              className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-30 disabled:pointer-events-none transition-colors"
            >
              <ChevronUp className="w-4 h-4" />
            </button>
          )}
          {onMoveDown && (
            <button
              type="button"
              onClick={onMoveDown}
              disabled={index === total - 1}
              title="Move down"
              className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-30 disabled:pointer-events-none transition-colors"
            >
              <ChevronDown className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onDelete}
            title="Remove entry"
            className="p-1.5 rounded-md text-muted-foreground hover:text-red-500 hover:bg-red-500/10 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
      {children}
    </div>
  );
}

export function AddEntryButton({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full py-2.5 px-4 rounded-xl border border-dashed border-blue-500/40 bg-blue-500/5 text-blue-600 dark:text-blue-400 hover:bg-blue-500/10 hover:border-blue-500/70 transition-colors flex items-center justify-center gap-2 text-sm font-medium"
    >
      <Plus className="w-4 h-4" />
      <span>{label}</span>
    </button>
  );
}

export function EmptySectionState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <div className="rounded-xl border border-dashed border-border bg-muted/20 p-8 text-center space-y-3">
      <div className="mx-auto w-10 h-10 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
        {icon}
      </div>
      <div>
        <p className="text-sm font-semibold text-foreground">{title}</p>
        <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
          {description}
        </p>
      </div>
      <button
        type="button"
        onClick={onAction}
        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 text-xs font-medium transition-colors"
      >
        <Plus className="w-3.5 h-3.5" />
        {actionLabel}
      </button>
    </div>
  );
}

export function TagInput({
  title,
  placeholder,
  tags,
  onAdd,
  onRemove,
  suggestions,
  badgeClassName = "bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/20",
}: {
  title: string;
  placeholder: string;
  tags: string[];
  onAdd: (rawInput: string) => void;
  onRemove: (index: number) => void;
  suggestions?: string[];
  badgeClassName?: string;
}) {
  const [draft, setDraft] = useState("");

  const handleCommit = () => {
    if (!draft.trim()) return;
    onAdd(draft);
    setDraft("");
  };

  const remainingSuggestions = (suggestions || []).filter(
    (item) => !tags.some((t) => t.toLowerCase() === item.toLowerCase()),
  );

  return (
    <div className="rounded-xl border border-border bg-card/60 p-4 sm:p-5 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        <span className="text-xs text-muted-foreground">
          {tags.length} added
        </span>
      </div>

      <div className="flex gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleCommit();
            }
          }}
          placeholder={placeholder}
          className={INPUT_BASE}
        />
        <button
          type="button"
          onClick={handleCommit}
          className="shrink-0 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-colors"
        >
          Add
        </button>
      </div>
      <p className="text-[11px] text-muted-foreground">
        Tip: Press Enter to add, or paste a comma-separated list (e.g. React, TypeScript, Docker).
      </p>

      {tags.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-1">
          {tags.map((tag, index) => (
            <span
              key={`${tag}-${index}`}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${badgeClassName}`}
            >
              {tag}
              <button
                type="button"
                onClick={() => onRemove(index)}
                aria-label={`Remove ${tag}`}
                className="opacity-70 hover:opacity-100 hover:text-red-500 transition-colors"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      {remainingSuggestions.length > 0 && (
        <div className="pt-2 border-t border-border/60">
          <p className="text-[11px] text-muted-foreground mb-2">Quick add:</p>
          <div className="flex flex-wrap gap-1.5">
            {remainingSuggestions.slice(0, 8).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => onAdd(item)}
                className="px-2.5 py-1 rounded-full text-[11px] border border-border bg-background hover:border-blue-500/50 hover:text-blue-600 dark:hover:text-blue-400 text-muted-foreground transition-colors"
              >
                + {item}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
