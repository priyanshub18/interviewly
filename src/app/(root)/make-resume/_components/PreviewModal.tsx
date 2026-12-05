"use client";

import React from "react";
import { Download, Loader2, X } from "lucide-react";
import {
  ACCENT_PRESETS,
  AccentColorId,
  ResumeData,
  ResumeTemplateId,
  TEMPLATE_OPTIONS,
} from "../types";
import ResumeDocument from "./ResumeDocument";

interface PreviewModalProps {
  formData: ResumeData;
  onClose: () => void;
  onDownloadPdf: () => void;
  isExportingPdf: boolean;
  onTemplateChange: (template: ResumeTemplateId) => void;
  onAccentChange: (accent: AccentColorId) => void;
}

const PreviewModal = ({
  formData,
  onClose,
  onDownloadPdf,
  isExportingPdf,
  onTemplateChange,
  onAccentChange,
}: PreviewModalProps) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl border border-border bg-card shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky modal toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-border bg-card">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="text-sm font-semibold text-foreground">
              Resume Preview
            </h3>
            <div className="flex items-center rounded-lg bg-muted p-0.5">
              {TEMPLATE_OPTIONS.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => onTemplateChange(tpl.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                    formData.style.template === tpl.id
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {tpl.name}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              {(Object.keys(ACCENT_PRESETS) as AccentColorId[]).map((key) => {
                const preset = ACCENT_PRESETS[key];
                const active = formData.style.accent === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onAccentChange(key)}
                    title={preset.label}
                    className={`w-5 h-5 rounded-full ${preset.swatchClass} transition-transform ${
                      active
                        ? "ring-2 ring-offset-2 ring-offset-card ring-blue-500 scale-110"
                        : "opacity-75 hover:opacity-100"
                    }`}
                  />
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onDownloadPdf}
              disabled={isExportingPdf}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-2 text-xs font-semibold transition-colors disabled:opacity-60"
            >
              {isExportingPdf ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              {isExportingPdf ? "Exporting..." : "Download PDF"}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close preview"
              className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable A4 sheet */}
        <div className="flex-1 overflow-y-auto bg-muted/40 p-4 sm:p-8">
          <div className="max-w-[794px] mx-auto shadow-xl rounded-lg overflow-hidden border border-gray-200">
            <ResumeDocument
              formData={formData}
              id="resume-preview-modal-content"
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default PreviewModal;
