"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../../../../convex/_generated/api";
import LoaderUI from "@/components/LoaderUI";
import { getCandidateInfo } from "@/lib/utils";
import { format } from "date-fns";
import Editor from "@monaco-editor/react";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Code2,
  Copy,
  FileText,
  Loader2,
  Plus,
  Save,
  Star,
  Tag,
  Trash2,
  User,
  XCircle,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import CommentDialog from "../../_components/CommentDialog";
import type { NoteItem } from "../../../../(root)/meeting/_components/Notes";

const TAGS = ["all", "general", "question", "answer", "highlight", "follow-up"] as const;

const TAG_BADGE_STYLES: Record<string, string> = {
  general: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
  question: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300",
  answer: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300",
  highlight: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
  "follow-up": "bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300",
};

interface CodeSnapshot {
  key: string;
  questionId: string;
  questionTitle: string;
  language: string;
  code: string;
}

export default function InterviewReviewPage() {
  const params = useParams();
  const router = useRouter();
  const streamCallId = Array.isArray(params.streamCallId)
    ? params.streamCallId[0]
    : (params.streamCallId as string);

  const interview = useQuery(
    api.interviews.getInterviewByStreamCallId,
    streamCallId ? { streamCallId } : "skip",
  );
  const users = useQuery(api.users.getUsers);
  const codeSession = useQuery(
    api.codeSessions.getCodeSession,
    streamCallId ? { streamCallId } : "skip",
  );
  const savedNotesDoc = useQuery(
    api.interviewNotes.getNotesByStreamCallId,
    streamCallId ? { streamCallId } : "skip",
  );
  const assignedQuestions = useQuery(
    api.questions.getQuestionsById,
    interview && interview.questions && interview.questions.length > 0
      ? { ids: interview.questions }
      : "skip",
  );
  const comments = useQuery(
    api.comments.getComments,
    interview ? { interviewId: interview._id } : "skip",
  );

  const saveInterviewNotes = useMutation(api.interviewNotes.saveInterviewNotes);
  const updateInterviewStatus = useMutation(
    api.interviews.updateInterviewStatus,
  );

  // Code snapshot viewer state
  const [selectedSnapshotKey, setSelectedSnapshotKey] = useState<string>("");
  const [copied, setCopied] = useState(false);

  // Editable notes state
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [notesLoaded, setNotesLoaded] = useState(false);
  const [tagFilter, setTagFilter] = useState<string>("all");
  const [newNoteText, setNewNoteText] = useState("");
  const [newNoteTag, setNewNoteTag] = useState<string>("general");
  const [isSavingNotes, setIsSavingNotes] = useState(false);

  // Build readable list of all saved code snapshots for this interview
  const snapshots = useMemo<CodeSnapshot[]>(() => {
    if (!codeSession) return [];

    const titleBySlug = new Map<string, string>();
    (assignedQuestions || []).forEach((q: any) => {
      if (q?.q_id && q?.title) {
        titleBySlug.set(q.q_id, q.title);
      }
    });

    const entries: CodeSnapshot[] = [];
    const byKey = codeSession.codeByKey || {};
    const keys = Object.keys(byKey);

    if (keys.length > 0) {
      keys.forEach((key) => {
        const lastColon = key.lastIndexOf(":");
        const qId = lastColon > 0 ? key.slice(0, lastColon) : "scratchpad";
        const lang = lastColon > 0 ? key.slice(lastColon + 1) : codeSession.language;
        const qTitle =
          qId === "scratchpad"
            ? "Live Scratchpad"
            : titleBySlug.get(qId) || qId;

        entries.push({
          key,
          questionId: qId,
          questionTitle: qTitle,
          language: lang || "javascript",
          code: byKey[key],
        });
      });
    } else if (codeSession.code) {
      const qId = codeSession.activeQuestionId || "scratchpad";
      entries.push({
        key: `${qId}:${codeSession.language}`,
        questionId: qId,
        questionTitle:
          qId === "scratchpad"
            ? "Live Scratchpad"
            : titleBySlug.get(qId) || qId,
        language: codeSession.language || "javascript",
        code: codeSession.code,
      });
    }

    return entries;
  }, [codeSession, assignedQuestions]);

  // Select active snapshot by default
  useEffect(() => {
    if (snapshots.length === 0) return;
    if (
      !selectedSnapshotKey ||
      !snapshots.some((s) => s.key === selectedSnapshotKey)
    ) {
      const activeKey = codeSession
        ? `${codeSession.activeQuestionId || "scratchpad"}:${codeSession.language}`
        : "";
      const preferred =
        snapshots.find((s) => s.key === activeKey) || snapshots[0];
      setSelectedSnapshotKey(preferred.key);
    }
  }, [snapshots, selectedSnapshotKey, codeSession]);

  // Hydrate notes from Convex (with localStorage fallback)
  useEffect(() => {
    if (notesLoaded || savedNotesDoc === undefined) return;
    if (savedNotesDoc && Array.isArray(savedNotesDoc.notes)) {
      setNotes(savedNotesDoc.notes);
    } else if (streamCallId) {
      try {
        const raw = localStorage.getItem(
          `interviewly_interviewer_notes_${streamCallId}`,
        );
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) setNotes(parsed);
        }
      } catch {
        // ignore
      }
    }
    setNotesLoaded(true);
  }, [savedNotesDoc, notesLoaded, streamCallId]);

  const activeSnapshot =
    snapshots.find((s) => s.key === selectedSnapshotKey) || snapshots[0] || null;

  const filteredNotes = useMemo(() => {
    if (tagFilter === "all") return notes;
    return notes.filter((n) => n.tag === tagFilter);
  }, [notes, tagFilter]);

  const handleCopyCode = async () => {
    if (!activeSnapshot?.code) return;
    try {
      await navigator.clipboard.writeText(activeSnapshot.code);
      setCopied(true);
      toast.success("Code copied to clipboard");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Failed to copy code");
    }
  };

  const handleSaveNotes = async (nextNotes: NoteItem[]) => {
    if (!streamCallId) return;
    setIsSavingNotes(true);
    try {
      await saveInterviewNotes({
        streamCallId,
        notes: nextNotes,
        elapsedTime: savedNotesDoc?.elapsedTime ?? 0,
      });
      try {
        localStorage.setItem(
          `interviewly_interviewer_notes_${streamCallId}`,
          JSON.stringify(nextNotes),
        );
      } catch {
        // ignore
      }
      toast.success("Interviewer notes saved to database");
    } catch (err) {
      console.error("Failed to save notes:", err);
      toast.error("Failed to save notes");
    } finally {
      setIsSavingNotes(false);
    }
  };

  const handleAddNote = async () => {
    if (!newNoteText.trim()) return;
    const item: NoteItem = {
      text: newNoteText.trim(),
      tag: newNoteTag,
      time: new Date().toLocaleTimeString(),
      elapsedTime: "Post-interview",
    };
    const next = [...notes, item];
    setNotes(next);
    setNewNoteText("");
    await handleSaveNotes(next);
  };

  const handleDeleteNote = async (indexInNotes: number) => {
    const next = notes.filter((_, idx) => idx !== indexInNotes);
    setNotes(next);
    await handleSaveNotes(next);
  };

  const handleStatusChange = async (status: "succeeded" | "failed") => {
    if (!interview) return;
    try {
      await updateInterviewStatus({ id: interview._id, status });
      toast.success(
        status === "succeeded"
          ? "Candidate marked as Passed"
          : "Candidate marked as Failed",
      );
    } catch {
      toast.error("Failed to update interview status");
    }
  };

  if (
    interview === undefined ||
    users === undefined ||
    codeSession === undefined ||
    savedNotesDoc === undefined
  ) {
    return <LoaderUI />;
  }

  if (!interview) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 pt-20 px-4">
        <h1 className="text-2xl font-bold">Interview Not Found</h1>
        <p className="text-muted-foreground text-sm">
          No interview record matched this call ID.
        </p>
        <Button onClick={() => router.push("/dashboard")}>
          <ArrowLeft className="h-4 w-4 mr-2" /> Back to Dashboard
        </Button>
      </div>
    );
  }

  const candidateInfo = getCandidateInfo(users, interview.candidateId);
  const candidateUser = users.find((u) => u.clerkId === interview.candidateId);
  const startTime = new Date(interview.startTime);

  const statusBadgeColor =
    interview.status === "succeeded"
      ? "bg-emerald-600 text-white"
      : interview.status === "failed"
        ? "bg-red-600 text-white"
        : interview.status === "completed"
          ? "bg-blue-600 text-white"
          : "bg-amber-600 text-white";

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 pt-20 pb-16 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => router.push("/dashboard")}
          >
            <ArrowLeft className="h-4 w-4 mr-1.5" />
            Back to Dashboard
          </Button>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
              onClick={() => void handleStatusChange("succeeded")}
            >
              <CheckCircle2 className="h-4 w-4 mr-1.5" />
              Mark Passed
            </Button>
            <Button
              size="sm"
              variant="destructive"
              onClick={() => void handleStatusChange("failed")}
            >
              <XCircle className="h-4 w-4 mr-1.5" />
              Mark Failed
            </Button>
            <CommentDialog interviewId={interview._id} />
          </div>
        </div>

        {/* Interview Summary Header Card */}
        <Card className="bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800 shadow-sm">
          <CardContent className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="flex items-start gap-4">
              <Avatar className="h-14 w-14 ring-2 ring-blue-500/40">
                <AvatarImage src={candidateInfo.image} />
                <AvatarFallback className="bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-200 font-bold">
                  {candidateInfo.initials}
                </AvatarFallback>
              </Avatar>

              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
                    {interview.title}
                  </h1>
                  <Badge className={`capitalize ${statusBadgeColor}`}>
                    {interview.status}
                  </Badge>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-500 dark:text-gray-400">
                  <span className="inline-flex items-center gap-1.5 font-medium text-gray-700 dark:text-gray-200">
                    <User className="h-4 w-4 text-blue-500" />
                    {candidateInfo.name}
                    {candidateUser?.email ? ` (${candidateUser.email})` : ""}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-4 w-4 text-blue-500" />
                    {format(startTime, "PPP")}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-4 w-4 text-blue-500" />
                    {format(startTime, "p")}
                  </span>
                </div>

                {interview.description && (
                  <p className="text-sm text-gray-600 dark:text-gray-400 pt-1">
                    {interview.description}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-4 text-xs text-gray-500 dark:text-gray-400 shrink-0">
              <div className="px-3.5 py-2 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 text-center">
                <div className="text-lg font-bold text-blue-600 dark:text-blue-400">
                  {snapshots.length}
                </div>
                <div>Code Snapshots</div>
              </div>
              <div className="px-3.5 py-2 rounded-xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-900 text-center">
                <div className="text-lg font-bold text-purple-600 dark:text-purple-400">
                  {notes.length}
                </div>
                <div>Saved Notes</div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Main 2-Column Split: Candidate Code (Left) + Interviewer Notes & Feedback (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT: CANDIDATE CODE */}
          <Card className="lg:col-span-7 bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800 shadow-sm overflow-hidden">
            <CardHeader className="border-b border-gray-200 dark:border-gray-800 pb-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-lg bg-blue-100 dark:bg-blue-900/40">
                    <Code2 className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                  </div>
                  <div>
                    <CardTitle className="text-lg font-bold">
                      Candidate&apos;s Written Code
                    </CardTitle>
                    {codeSession && (
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Last updated by {codeSession.updatedByName} (
                        {codeSession.updatedByRole}) ·{" "}
                        {format(new Date(codeSession.updatedAt), "PPp")}
                      </p>
                    )}
                  </div>
                </div>

                {activeSnapshot && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void handleCopyCode()}
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 mr-1.5 text-emerald-500" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 mr-1.5" />
                        Copy Code
                      </>
                    )}
                  </Button>
                )}
              </div>

              {/* Snapshot Switcher Pills */}
              {snapshots.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-3">
                  {snapshots.map((snap) => (
                    <button
                      key={snap.key}
                      type="button"
                      onClick={() => setSelectedSnapshotKey(snap.key)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                        activeSnapshot?.key === snap.key
                          ? "bg-blue-600 text-white border-blue-600"
                          : "bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:border-blue-400"
                      }`}
                    >
                      {snap.questionTitle} ·{" "}
                      <span className="uppercase">{snap.language}</span>
                    </button>
                  ))}
                </div>
              )}
            </CardHeader>

            <CardContent className="p-0">
              {activeSnapshot ? (
                <div className="h-[540px] w-full bg-[#1e1e1e]">
                  <Editor
                    height="100%"
                    language={activeSnapshot.language}
                    theme="vs-dark"
                    value={activeSnapshot.code}
                    options={{
                      readOnly: true,
                      minimap: { enabled: false },
                      fontSize: 14,
                      lineNumbers: "on",
                      scrollBeyondLastLine: false,
                      automaticLayout: true,
                      padding: { top: 16, bottom: 16 },
                      wordWrap: "on",
                    }}
                  />
                </div>
              ) : (
                <div className="py-24 px-6 text-center text-gray-500 dark:text-gray-400">
                  <Code2 className="h-12 w-12 mx-auto mb-3 opacity-30" />
                  <p className="font-medium text-gray-700 dark:text-gray-300">
                    No code was written during this interview
                  </p>
                  <p className="text-xs mt-1 max-w-sm mx-auto">
                    When a candidate writes code in the meeting editor or
                    scratchpad, every language snapshot is automatically saved
                    here.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* RIGHT: SAVED INTERVIEWER NOTES + RATINGS */}
          <div className="lg:col-span-5 space-y-6">
            <Card className="bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800 shadow-sm">
              <CardHeader className="border-b border-gray-200 dark:border-gray-800 pb-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-lg bg-purple-100 dark:bg-purple-900/40">
                      <FileText className="h-5 w-5 text-purple-600 dark:text-purple-400" />
                    </div>
                    <div>
                      <CardTitle className="text-lg font-bold">
                        Interviewer Notes
                      </CardTitle>
                      <p className="text-xs text-muted-foreground">
                        {savedNotesDoc
                          ? `Saved by ${savedNotesDoc.interviewerName} · ${format(
                              new Date(savedNotesDoc.updatedAt),
                              "PPp",
                            )}`
                          : "Private to interviewers"}
                      </p>
                    </div>
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={isSavingNotes}
                    onClick={() => void handleSaveNotes(notes)}
                  >
                    {isSavingNotes ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <>
                        <Save className="h-3.5 w-3.5 mr-1" /> Save
                      </>
                    )}
                  </Button>
                </div>

                {/* Tag Filter Pills */}
                <div className="flex flex-wrap gap-1.5 pt-3">
                  {TAGS.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setTagFilter(tag)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold capitalize transition-colors ${
                        tagFilter === tag
                          ? "bg-purple-600 text-white"
                          : "bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700"
                      }`}
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </CardHeader>

              <CardContent className="p-4 space-y-4">
                {/* Notes List */}
                <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                  {filteredNotes.length === 0 ? (
                    <div className="text-center py-8 px-4 rounded-xl border border-dashed border-gray-300 dark:border-gray-700 text-sm text-gray-500">
                      {notes.length === 0
                        ? "No live notes recorded yet. Add a post-interview note below."
                        : `No notes tagged "${tagFilter}".`}
                    </div>
                  ) : (
                    filteredNotes.map((note, idx) => {
                      const originalIndex = notes.indexOf(note);
                      return (
                        <div
                          key={`${note.time}-${idx}`}
                          className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700/80 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="text-gray-500 dark:text-gray-400 inline-flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {note.time} ({note.elapsedTime})
                            </span>
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`px-2 py-0.5 rounded font-semibold capitalize inline-flex items-center gap-1 ${
                                  TAG_BADGE_STYLES[note.tag] ??
                                  TAG_BADGE_STYLES.general
                                }`}
                              >
                                <Tag className="h-2.5 w-2.5" />
                                {note.tag}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  void handleDeleteNote(originalIndex)
                                }
                                className="text-gray-400 hover:text-red-500 p-0.5"
                                title="Delete note"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                          <p className="text-sm text-gray-800 dark:text-gray-100 whitespace-pre-wrap leading-relaxed">
                            {note.text}
                          </p>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Add Post-Interview Follow-Up Note */}
                <div className="pt-3 border-t border-gray-200 dark:border-gray-800 space-y-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] font-medium text-gray-500">
                      Add note tag:
                    </span>
                    {TAGS.filter((t) => t !== "all").map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => setNewNoteTag(tag)}
                        className={`px-2 py-0.5 rounded text-[11px] font-medium capitalize ${
                          newNoteTag === tag
                            ? "bg-purple-600 text-white"
                            : "bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300"
                        }`}
                      >
                        {tag}
                      </button>
                    ))}
                  </div>

                  <div className="flex gap-2">
                    <textarea
                      rows={2}
                      value={newNoteText}
                      onChange={(e) => setNewNoteText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          void handleAddNote();
                        }
                      }}
                      placeholder="Add a follow-up interviewer note..."
                      className="flex-1 rounded-lg border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 p-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                    <Button
                      type="button"
                      disabled={!newNoteText.trim() || isSavingNotes}
                      onClick={() => void handleAddNote()}
                      className="bg-purple-600 hover:bg-purple-700 text-white self-end"
                    >
                      <Plus className="h-4 w-4 mr-1" /> Add
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Formal Submitted Ratings / Comments */}
            {comments && comments.length > 0 && (
              <Card className="bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800 shadow-sm">
                <CardHeader className="pb-3 border-b border-gray-200 dark:border-gray-800">
                  <CardTitle className="text-base font-bold flex items-center gap-2">
                    <Star className="h-4 w-4 text-amber-500 fill-amber-500" />
                    Submitted Feedback ({comments.length})
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-4 space-y-3">
                  {comments.map((c: any) => (
                    <div
                      key={c._id}
                      className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-gray-800 dark:text-gray-200">
                          {c.interviewer?.name || "Interviewer"}
                        </span>
                        <span className="inline-flex items-center gap-1 text-amber-500 font-bold">
                          <Star className="h-3.5 w-3.5 fill-amber-500" />
                          {c.rating}/5
                        </span>
                      </div>
                      <p className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap">
                        {c.content}
                      </p>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
