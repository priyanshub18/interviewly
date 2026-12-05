"use client";

import { LANGUAGES } from "@/constants";
import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { useUser } from "@clerk/nextjs";
import { api } from "../../../../../convex/_generated/api";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import InterviewNotesApp from "@/app/(root)/meeting/_components/Notes";
import {
  AlertCircleIcon,
  BookIcon,
  LightbulbIcon,
  ChevronDownIcon,
  Code2,
  FileText,
  Columns2,
  Eye,
  Pencil,
  Radio,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import Editor from "@monaco-editor/react";
import { motion, AnimatePresence } from "framer-motion";
import { Badge } from "@/components/ui/badge";
import { useTheme } from "next-themes";
import convertQuestionFormat from "../utils";
import { useUserRoles } from "@/hooks/useUserRoles";

type LanguageId = "javascript" | "python" | "java" | "cpp";

interface NormalizedQuestion {
  id: string;
  title: string;
  description: string;
  examples: Array<{ input: string; output: string; explanation?: string }>;
  constraints?: string[];
  starterCode: Record<string, string>;
}

const SCRATCHPAD_DEFAULTS: Record<LanguageId, string> = {
  javascript:
    "// Shared collaborative scratchpad\n// Code written here syncs live between candidate and interviewer.\n\nfunction solve() {\n  \n}\n",
  python:
    "# Shared collaborative scratchpad\n# Code written here syncs live between candidate and interviewer.\n\ndef solve():\n    pass\n",
  java:
    "// Shared collaborative scratchpad\n// Code written here syncs live between candidate and interviewer.\n\nclass Solution {\n    public void solve() {\n        \n    }\n}\n",
  cpp:
    "// Shared collaborative scratchpad\n// Code written here syncs live between candidate and interviewer.\n\n#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    return 0;\n}\n",
};

const VALID_LANGUAGES: LanguageId[] = ["javascript", "python", "java", "cpp"];
const SYNC_DEBOUNCE_MS = 750;
const SYNC_MAX_WAIT_MS = 2000;

function isLanguageId(value: string): value is LanguageId {
  return VALID_LANGUAGES.includes(value as LanguageId);
}

function getDefaultCode(
  question: NormalizedQuestion | null,
  lang: LanguageId,
): string {
  if (question?.starterCode?.[lang]) {
    return question.starterCode[lang];
  }
  return SCRATCHPAD_DEFAULTS[lang];
}

function CodeEditor({
  questions,
  streamCallId,
}: {
  questions: any;
  streamCallId: string;
}) {
  const { user } = useUser();
  const { isCandidate } = useUserRoles();
  const { theme } = useTheme();

  const assignedQuestions = useMemo<NormalizedQuestion[]>(() => {
    const converted = convertQuestionFormat(questions);
    return Array.isArray(converted) ? (converted as NormalizedQuestion[]) : [];
  }, [questions]);

  const hasAssignedQuestions = assignedQuestions.length > 0;

  const [selectedQuestion, setSelectedQuestion] =
    useState<NormalizedQuestion | null>(
      assignedQuestions.length > 0 ? assignedQuestions[0] : null,
    );
  const [language, setLanguage] = useState<LanguageId>(
    (LANGUAGES[0]?.id as LanguageId) || "javascript",
  );
  const [code, setCode] = useState<string>(() =>
    getDefaultCode(
      assignedQuestions.length > 0 ? assignedQuestions[0] : null,
      (LANGUAGES[0]?.id as LanguageId) || "javascript",
    ),
  );
  const [activeSection, setActiveSection] = useState<
    "examples" | "constraints" | null
  >(null);

  // Interviewer workspace controls (Notes are ALWAYS available)
  const [interviewerTab, setInterviewerTab] = useState<
    "split" | "code" | "notes"
  >(hasAssignedQuestions ? "split" : "notes");
  const [interviewerCanEdit, setInterviewerCanEdit] = useState(false);

  // Sync status
  const [syncStatus, setSyncStatus] = useState<"idle" | "syncing" | "synced">(
    "idle",
  );
  const [lastRemoteEditor, setLastRemoteEditor] = useState<{
    name: string;
    role: string;
    at: number;
  } | null>(null);

  // Per-tab client ID to prevent echoing our own updates back into our editor
  const clientSessionIdRef = useRef<string>("");
  if (!clientSessionIdRef.current) {
    clientSessionIdRef.current =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `tab-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }

  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const maxWaitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSyncedSignatureRef = useRef<string>("");
  const lastAppliedRemoteAtRef = useRef<number>(0);
  const hasHydratedFromRemoteRef = useRef<boolean>(false);
  const latestPayloadRef = useRef<{
    questionId?: string;
    language: LanguageId;
    code: string;
  }>({
    questionId: assignedQuestions[0]?.id,
    language,
    code,
  });

  // Convex real-time subscription & throttled upsert mutation
  const remoteSession = useQuery(
    api.codeSessions.getCodeSession,
    streamCallId ? { streamCallId } : "skip",
  );
  const syncCodeSession = useMutation(api.codeSessions.syncCodeSession);

  // Keep selectedQuestion synced when assignedQuestions loads asynchronously
  useEffect(() => {
    if (assignedQuestions.length > 0) {
      setSelectedQuestion((prev) => {
        if (prev) {
          const match = assignedQuestions.find((q) => q.id === prev.id);
          if (match) return match;
        }
        return assignedQuestions[0];
      });
    } else {
      setSelectedQuestion(null);
    }
  }, [assignedQuestions]);

  // Set default interviewer view once questions finish loading
  const didSetInitialTabRef = useRef(false);
  useEffect(() => {
    if (!didSetInitialTabRef.current && questions !== undefined) {
      didSetInitialTabRef.current = true;
      setInterviewerTab(assignedQuestions.length > 0 ? "split" : "notes");
    }
  }, [questions, assignedQuestions.length]);

  // Flush code to Convex (deduplicated so identical code never causes extra writes)
  const flushSync = useCallback(
    async (payload: {
      questionId?: string;
      language: LanguageId;
      code: string;
    }) => {
      if (!streamCallId) return;

      const questionKey = payload.questionId || "scratchpad";
      const codeKey = `${questionKey}:${payload.language}`;
      const signature = `${codeKey}::${payload.code}`;

      if (signature === lastSyncedSignatureRef.current) {
        return;
      }

      setSyncStatus("syncing");
      try {
        await syncCodeSession({
          streamCallId,
          ...(payload.questionId ? { activeQuestionId: payload.questionId } : {}),
          language: payload.language,
          code: payload.code,
          codeKey,
          updatedByName:
            user?.fullName ||
            user?.firstName ||
            (isCandidate ? "Candidate" : "Interviewer"),
          updatedByRole: isCandidate ? "candidate" : "interviewer",
          clientSessionId: clientSessionIdRef.current,
        });
        lastSyncedSignatureRef.current = signature;
        setSyncStatus("synced");
      } catch (err) {
        console.error("[CodeEditor] Failed to sync code to Convex:", err);
        setSyncStatus("idle");
      }
    },
    [streamCallId, syncCodeSession, user, isCandidate],
  );

  // Schedule debounced + max-wait throttled sync so Convex is never bombarded
  const scheduleSync = useCallback(
    (payload: { questionId?: string; language: LanguageId; code: string }) => {
      latestPayloadRef.current = payload;

      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }

      debounceTimerRef.current = setTimeout(() => {
        if (maxWaitTimerRef.current) {
          clearTimeout(maxWaitTimerRef.current);
          maxWaitTimerRef.current = null;
        }
        void flushSync(latestPayloadRef.current);
      }, SYNC_DEBOUNCE_MS);

      if (!maxWaitTimerRef.current) {
        maxWaitTimerRef.current = setTimeout(() => {
          maxWaitTimerRef.current = null;
          if (debounceTimerRef.current) {
            clearTimeout(debounceTimerRef.current);
            debounceTimerRef.current = null;
          }
          void flushSync(latestPayloadRef.current);
        }, SYNC_MAX_WAIT_MS);
      }
    },
    [flushSync],
  );

  // Clean up timers on unmount
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      if (maxWaitTimerRef.current) clearTimeout(maxWaitTimerRef.current);
    };
  }, []);

  // Apply remote updates from Convex (real-time reactive sync!)
  useEffect(() => {
    if (!remoteSession) return;

    // Ignore our own echoes after initial hydration
    if (
      hasHydratedFromRemoteRef.current &&
      remoteSession.clientSessionId === clientSessionIdRef.current
    ) {
      return;
    }

    if (remoteSession.updatedAt <= lastAppliedRemoteAtRef.current) {
      return;
    }

    hasHydratedFromRemoteRef.current = true;
    lastAppliedRemoteAtRef.current = remoteSession.updatedAt;

    const remoteLang = isLanguageId(remoteSession.language)
      ? remoteSession.language
      : "javascript";

    setLanguage(remoteLang);
    setCode(remoteSession.code);

    if (remoteSession.activeQuestionId && assignedQuestions.length > 0) {
      const matched = assignedQuestions.find(
        (q) => q.id === remoteSession.activeQuestionId,
      );
      if (matched) {
        setSelectedQuestion(matched);
      }
    }

    const questionKey = remoteSession.activeQuestionId || "scratchpad";
    lastSyncedSignatureRef.current = `${questionKey}:${remoteLang}::${remoteSession.code}`;

    if (remoteSession.clientSessionId !== clientSessionIdRef.current) {
      setLastRemoteEditor({
        name: remoteSession.updatedByName,
        role: remoteSession.updatedByRole,
        at: remoteSession.updatedAt,
      });
      setSyncStatus("synced");
    }
  }, [remoteSession, assignedQuestions]);

  // Initialize starter code when question loads and no remote session exists yet
  useEffect(() => {
    if (remoteSession === null && !hasHydratedFromRemoteRef.current) {
      hasHydratedFromRemoteRef.current = true;
      const initialCode = getDefaultCode(selectedQuestion, language);
      setCode(initialCode);
      const questionKey = selectedQuestion?.id || "scratchpad";
      lastSyncedSignatureRef.current = `${questionKey}:${language}::${initialCode}`;
    }
  }, [remoteSession, selectedQuestion, language]);

  const handleCodeChange = (value: string | undefined) => {
    const nextCode = value ?? "";
    setCode(nextCode);
    scheduleSync({
      questionId: selectedQuestion?.id,
      language,
      code: nextCode,
    });
  };

  const handleQuestionChange = (questionId: string) => {
    const question = assignedQuestions.find((q) => q.id === questionId);
    if (!question) return;

    setSelectedQuestion(question);
    setActiveSection(null);

    const savedKey = `${question.id}:${language}`;
    const existingSavedCode = remoteSession?.codeByKey?.[savedKey];
    const nextCode =
      existingSavedCode !== undefined
        ? existingSavedCode
        : getDefaultCode(question, language);

    setCode(nextCode);

    if (isCandidate || interviewerCanEdit) {
      void flushSync({
        questionId: question.id,
        language,
        code: nextCode,
      });
    }
  };

  const handleLanguageChange = (newLanguage: LanguageId) => {
    setLanguage(newLanguage);

    const questionKey = selectedQuestion?.id || "scratchpad";
    const savedKey = `${questionKey}:${newLanguage}`;
    const existingSavedCode = remoteSession?.codeByKey?.[savedKey];
    const nextCode =
      existingSavedCode !== undefined
        ? existingSavedCode
        : getDefaultCode(selectedQuestion, newLanguage);

    setCode(nextCode);

    if (isCandidate || interviewerCanEdit) {
      void flushSync({
        questionId: selectedQuestion?.id,
        language: newLanguage,
        code: nextCode,
      });
    }
  };

  const isDarkMode = theme === "dark";
  const toggleSection = (section: "examples" | "constraints") => {
    setActiveSection((prev) => (prev === section ? null : section));
  };

  const getCardHeaderStyle = () =>
    isDarkMode ? "bg-zinc-900" : "bg-gradient-to-r from-blue-50 to-transparent";

  const canEditCode = isCandidate || interviewerCanEdit;

  const renderSyncPill = () => (
    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-zinc-900 border border-zinc-700 text-zinc-200">
      {syncStatus === "syncing" ? (
        <>
          <Loader2 className="h-3 w-3 animate-spin text-blue-400" />
          <span>Syncing...</span>
        </>
      ) : lastRemoteEditor && !isCandidate ? (
        <>
          <Radio className="h-3 w-3 text-emerald-400 animate-pulse" />
          <span>Live · {lastRemoteEditor.name}</span>
        </>
      ) : syncStatus === "synced" ? (
        <>
          <CheckCircle2 className="h-3 w-3 text-emerald-400" />
          <span>Live Synced</span>
        </>
      ) : (
        <>
          <Radio className="h-3 w-3 text-blue-400" />
          <span>{isCandidate ? "Shared Live" : "Live Code"}</span>
        </>
      )}
    </div>
  );

  const renderLanguageSelector = () => (
    <Select
      value={language}
      onValueChange={(val) => {
        if (isLanguageId(val)) handleLanguageChange(val);
      }}
    >
      <SelectTrigger className="w-[140px] h-8 text-xs border-zinc-700 bg-zinc-900 text-zinc-100">
        <SelectValue>
          <div className="flex items-center gap-2">
            <Image
              src={`/${language}.png`}
              alt={language}
              width={16}
              height={16}
              className="w-4 h-4 object-contain"
            />
            {LANGUAGES.find((l) => l.id === language)?.name}
          </div>
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {LANGUAGES.map((lang) => (
          <SelectItem key={lang.id} value={lang.id}>
            <div className="flex items-center gap-2">
              <Image
                src={`/${lang.id}.png`}
                alt={lang.name}
                width={16}
                height={16}
                className="w-4 h-4 object-contain"
              />
              {lang.name}
            </div>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  const renderSharedEditor = () => (
    <div className="h-full w-full flex flex-col bg-[#1e1e1e]">
      {/* Editor Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-zinc-950 border-b border-zinc-800 shrink-0">
        <div className="flex items-center gap-2">
          <Code2 className="h-4 w-4 text-blue-400" />
          <span className="text-xs font-semibold text-zinc-100">
            {hasAssignedQuestions
              ? "Collaborative Code Editor"
              : "Live Code Scratchpad"}
          </span>
          {renderSyncPill()}
        </div>

        <div className="flex items-center gap-2">
          {!isCandidate && (
            <button
              type="button"
              onClick={() => setInterviewerCanEdit((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
                interviewerCanEdit
                  ? "bg-blue-600/20 border-blue-500 text-blue-300"
                  : "bg-zinc-900 border-zinc-700 text-zinc-300 hover:bg-zinc-800"
              }`}
              title={
                interviewerCanEdit
                  ? "You can edit the shared code alongside the candidate"
                  : "Read-only mode so you don't interrupt candidate typing"
              }
            >
              {interviewerCanEdit ? (
                <>
                  <Pencil className="h-3 w-3" /> Pair Edit
                </>
              ) : (
                <>
                  <Eye className="h-3 w-3" /> View Only
                </>
              )}
            </button>
          )}
          {renderLanguageSelector()}
        </div>
      </div>

      {/* Monaco Editor */}
      <div className="flex-1 min-h-0">
        <Editor
          height="100%"
          defaultLanguage={language}
          language={language}
          theme="vs-dark"
          value={code}
          onChange={canEditCode ? handleCodeChange : undefined}
          options={{
            readOnly: !canEditCode,
            minimap: { enabled: false },
            fontSize: 15,
            lineNumbers: "on",
            scrollBeyondLastLine: false,
            automaticLayout: true,
            padding: { top: 14, bottom: 14 },
            wordWrap: "on",
            wrappingIndent: "indent",
          }}
        />
      </div>
    </div>
  );

  // Interviewer workspace switcher (keeps Notes ALWAYS accessible alongside Live Code)
  const renderInterviewerWorkspace = () => (
    <div className="h-full w-full flex flex-col">
      {/* Workspace Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-zinc-950 border-b border-zinc-800 shrink-0">
        <div className="inline-flex items-center rounded-lg bg-zinc-900 p-0.5 border border-zinc-800">
          <button
            type="button"
            onClick={() => setInterviewerTab("split")}
            className={`px-2.5 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
              interviewerTab === "split"
                ? "bg-blue-600 text-white"
                : "text-zinc-400 hover:text-zinc-100"
            }`}
          >
            <Columns2 size={13} /> Split
          </button>
          <button
            type="button"
            onClick={() => setInterviewerTab("code")}
            className={`px-2.5 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
              interviewerTab === "code"
                ? "bg-blue-600 text-white"
                : "text-zinc-400 hover:text-zinc-100"
            }`}
          >
            <Code2 size={13} /> Live Code
            {lastRemoteEditor && interviewerTab === "notes" && (
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setInterviewerTab("notes")}
            className={`px-2.5 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
              interviewerTab === "notes"
                ? "bg-purple-600 text-white"
                : "text-zinc-400 hover:text-zinc-100"
            }`}
          >
            <FileText size={13} /> Notes
          </button>
        </div>

        <span className="text-[11px] text-zinc-400 hidden sm:inline">
          {hasAssignedQuestions
            ? "Candidate code updates live · Notes stay private"
            : "Discussion interview · Notes & live code scratchpad ready"}
        </span>
      </div>

      {/* Workspace Body */}
      <div className="flex-1 min-h-0">
        {interviewerTab === "split" ? (
          <ResizablePanelGroup direction="horizontal" className="h-full">
            <ResizablePanel defaultSize={55} minSize={30}>
              {renderSharedEditor()}
            </ResizablePanel>
            <ResizableHandle
              withHandle
              className="bg-zinc-800 hover:bg-blue-500/40"
            />
            <ResizablePanel defaultSize={45} minSize={28}>
              <InterviewNotesApp streamCallId={streamCallId} />
            </ResizablePanel>
          </ResizablePanelGroup>
        ) : interviewerTab === "code" ? (
          renderSharedEditor()
        ) : (
          <InterviewNotesApp streamCallId={streamCallId} />
        )}
      </div>
    </div>
  );

  // If NO coding questions were assigned to this interview:
  // - Interviewer gets full-height Notes + Live Code Scratchpad switcher
  // - Candidate gets full-height Live Code Scratchpad
  if (!hasAssignedQuestions) {
    return (
      <div className="h-[calc(100vh-4rem-1px)] w-full flex flex-col">
        {isCandidate ? renderSharedEditor() : renderInterviewerWorkspace()}
      </div>
    );
  }

  // Interview WITH assigned coding question(s):
  // Top panel = Problem Statement, Bottom panel = Live Shared Code (+ Notes for interviewer)
  return (
    <ResizablePanelGroup
      direction="vertical"
      className="h-[calc(100vh-4rem-1px)]"
    >
      {/* QUESTION SECTION */}
      <ResizablePanel defaultSize={40} minSize={20}>
        <ScrollArea className="h-full">
          <div className="p-5">
            <div className="max-w-4xl mx-auto space-y-5">
              {/* HEADER */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h2 className="text-xl font-semibold tracking-tight">
                      {selectedQuestion?.title}
                    </h2>
                    <Badge className="bg-blue-600 hover:bg-blue-700 text-white">
                      Challenge
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {isCandidate
                      ? "Your code is shared live with your interviewer as you write"
                      : "Watching candidate progress in real time"}
                  </p>
                </div>

                {assignedQuestions.length > 1 && selectedQuestion && (
                  <Select
                    value={selectedQuestion.id}
                    onValueChange={handleQuestionChange}
                  >
                    <SelectTrigger className="w-[200px] border-blue-200 focus:ring-blue-500">
                      <SelectValue placeholder="Select question" />
                    </SelectTrigger>
                    <SelectContent>
                      {assignedQuestions.map((q) => (
                        <SelectItem key={q.id} value={q.id}>
                          {q.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>

              {/* PROBLEM DESC */}
              {selectedQuestion && (
                <Card className="shadow-sm border-blue-100 dark:border-zinc-800">
                  <CardHeader
                    className={`flex flex-row items-center gap-2 py-3 ${getCardHeaderStyle()}`}
                  >
                    <BookIcon className="h-4 w-4 text-blue-600" />
                    <CardTitle className="text-base">
                      Problem Description
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="text-sm leading-relaxed py-3">
                    <p className="whitespace-pre-line leading-6">
                      {selectedQuestion.description}
                    </p>
                  </CardContent>
                </Card>
              )}

              {/* EXAMPLES */}
              {selectedQuestion &&
                selectedQuestion.examples &&
                selectedQuestion.examples.length > 0 && (
                  <Card className="shadow-sm border-blue-100 dark:border-zinc-800">
                    <CardHeader
                      className={`flex flex-row items-center justify-between cursor-pointer py-3 ${getCardHeaderStyle()}`}
                      onClick={() => toggleSection("examples")}
                    >
                      <div className="flex items-center gap-2">
                        <LightbulbIcon className="h-4 w-4 text-yellow-500" />
                        <CardTitle className="text-base">Examples</CardTitle>
                      </div>
                      <motion.div
                        animate={{
                          rotate: activeSection === "examples" ? 180 : 0,
                        }}
                        transition={{ duration: 0.2 }}
                      >
                        <ChevronDownIcon className="h-4 w-4 text-blue-500" />
                      </motion.div>
                    </CardHeader>
                    <AnimatePresence>
                      {activeSection === "examples" && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.2 }}
                          style={{ overflow: "hidden" }}
                        >
                          <CardContent className="pt-2 pb-4 space-y-3">
                            {selectedQuestion.examples.map((example, index) => (
                              <div key={index} className="space-y-1">
                                <p className="font-medium text-xs text-blue-700 dark:text-blue-400">
                                  Example {index + 1}:
                                </p>
                                <pre className="bg-blue-50 dark:bg-blue-900/20 p-3 rounded-lg text-xs font-mono overflow-x-auto">
                                  <div>
                                    <strong>Input:</strong> {example.input}
                                  </div>
                                  <div>
                                    <strong>Output:</strong> {example.output}
                                  </div>
                                  {example.explanation && (
                                    <div className="pt-1.5 text-muted-foreground border-t border-blue-100 dark:border-blue-600/30 mt-1.5">
                                      <strong>Explanation:</strong>{" "}
                                      {example.explanation}
                                    </div>
                                  )}
                                </pre>
                              </div>
                            ))}
                          </CardContent>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </Card>
                )}

              {/* CONSTRAINTS */}
              {selectedQuestion &&
                selectedQuestion.constraints &&
                selectedQuestion.constraints.length > 0 && (
                  <Card className="shadow-sm border-blue-100 dark:border-zinc-800">
                    <CardHeader
                      className={`flex flex-row items-center justify-between cursor-pointer py-3 ${getCardHeaderStyle()}`}
                      onClick={() => toggleSection("constraints")}
                    >
                      <div className="flex items-center gap-2">
                        <AlertCircleIcon className="h-4 w-4 text-blue-500" />
                        <CardTitle className="text-base">Constraints</CardTitle>
                      </div>
                      <motion.div
                        animate={{
                          rotate: activeSection === "constraints" ? 180 : 0,
                        }}
                        transition={{ duration: 0.2 }}
                      >
                        <ChevronDownIcon className="h-4 w-4 text-blue-500" />
                      </motion.div>
                    </CardHeader>
                    <AnimatePresence>
                      {activeSection === "constraints" && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.2 }}
                          style={{ overflow: "hidden" }}
                        >
                          <CardContent className="pt-2 pb-4">
                            <ul className="list-disc pl-5 space-y-1.5 text-xs">
                              {selectedQuestion.constraints.map(
                                (constraint, index) => (
                                  <li
                                    key={index}
                                    className="text-muted-foreground"
                                  >
                                    <span className="font-mono bg-blue-50 dark:bg-blue-900/20 px-1 py-0.5 rounded text-blue-700 dark:text-blue-300">
                                      {constraint}
                                    </span>
                                  </li>
                                ),
                              )}
                            </ul>
                          </CardContent>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </Card>
                )}
            </div>
          </div>
          <ScrollBar />
        </ScrollArea>
      </ResizablePanel>

      <ResizableHandle withHandle>
        <div className="h-3 w-full flex items-center justify-center">
          <div className="bg-blue-400 h-1 w-8 rounded-full" />
        </div>
      </ResizableHandle>

      {/* BOTTOM WORKSPACE: LIVE SHARED CODE (+ NOTES FOR INTERVIEWER) */}
      <ResizablePanel defaultSize={60} minSize={30}>
        {isCandidate ? renderSharedEditor() : renderInterviewerWorkspace()}
      </ResizablePanel>
    </ResizablePanelGroup>
  );
}

export default CodeEditor;
