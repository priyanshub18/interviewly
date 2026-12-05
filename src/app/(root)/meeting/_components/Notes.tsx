"use client";

import { useCallback, useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../../../convex/_generated/api";
import toast from "react-hot-toast";
import {
  Trash2,
  Edit3,
  Save,
  X,
  ArrowDown,
  ArrowUp,
  Clock,
  FileText,
  Tag,
  Send,
  PanelLeftClose,
  PanelLeftOpen,
  CheckCircle2,
  Loader2,
} from "lucide-react";

export interface NoteItem {
  text: string;
  tag: string;
  time: string;
  elapsedTime: string;
}

const TAGS = ["general", "question", "answer", "highlight", "follow-up"] as const;

const TAG_COLORS: Record<string, string> = {
  general: "bg-gray-700",
  question: "bg-blue-900",
  answer: "bg-green-900",
  highlight: "bg-amber-900",
  "follow-up": "bg-purple-900",
};

const TAG_TEXT_COLORS: Record<string, string> = {
  general: "text-gray-200",
  question: "text-blue-200",
  answer: "text-green-200",
  highlight: "text-amber-200",
  "follow-up": "text-purple-200",
};

export default function InterviewNotesApp({
  streamCallId,
}: {
  streamCallId?: string;
}) {
  const storageKey = streamCallId
    ? `interviewly_interviewer_notes_${streamCallId}`
    : null;

  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [notesHydrated, setNotesHydrated] = useState(false);
  const [currentNote, setCurrentNote] = useState("");
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editingText, setEditingText] = useState("");
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const [interviewStarted, setInterviewStarted] = useState(false);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [currentTag, setCurrentTag] = useState<string>("general");
  const [showSidebar, setShowSidebar] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">(
    "idle",
  );

  const remoteNotesDoc = useQuery(
    api.interviewNotes.getNotesByStreamCallId,
    streamCallId ? { streamCallId } : "skip",
  );
  const saveInterviewNotesMutation = useMutation(
    api.interviewNotes.saveInterviewNotes,
  );

  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSavedJsonRef = useRef<string>("");
  const elapsedRef = useRef<number>(0);
  elapsedRef.current = elapsedTime;

  // Hydrate once from Convex (preferring DB) with localStorage fallback
  useEffect(() => {
    if (notesHydrated) return;
    if (streamCallId && remoteNotesDoc === undefined) return;

    let initialNotes: NoteItem[] = [];
    let initialElapsed = 0;

    if (remoteNotesDoc && Array.isArray(remoteNotesDoc.notes)) {
      initialNotes = remoteNotesDoc.notes;
      initialElapsed = remoteNotesDoc.elapsedTime || 0;
      lastSavedJsonRef.current = JSON.stringify(initialNotes);
      setSaveState("saved");
    } else if (storageKey) {
      try {
        const saved = localStorage.getItem(storageKey);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) {
            initialNotes = parsed;
          }
        }
      } catch {
        // ignore corrupted local storage
      }
    }

    setNotes(initialNotes);
    if (initialElapsed > 0) setElapsedTime(initialElapsed);
    setNotesHydrated(true);
  }, [notesHydrated, streamCallId, remoteNotesDoc, storageKey]);

  // Persist notes to localStorage on every change
  useEffect(() => {
    if (!storageKey || !notesHydrated) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(notes));
    } catch {
      // ignore quota errors
    }
  }, [notes, storageKey, notesHydrated]);

  const persistNotesToDb = useCallback(
    async (notesToSave: NoteItem[], showToast = false) => {
      if (!streamCallId) return;
      const serialized = JSON.stringify(notesToSave);
      if (!showToast && serialized === lastSavedJsonRef.current) {
        return;
      }

      setSaveState("saving");
      try {
        await saveInterviewNotesMutation({
          streamCallId,
          notes: notesToSave,
          elapsedTime: elapsedRef.current,
        });
        lastSavedJsonRef.current = serialized;
        setSaveState("saved");
        if (showToast) {
          toast.success("Interviewer notes saved!");
        }
      } catch (err) {
        console.error("[Notes] Failed to save notes to Convex:", err);
        setSaveState("idle");
        if (showToast) {
          toast.error("Failed to save notes to cloud");
        }
      }
    },
    [streamCallId, saveInterviewNotesMutation],
  );

  // Debounced auto-save when committed notes change (zero writes while typing draft)
  useEffect(() => {
    if (!notesHydrated || !streamCallId) return;
    const serialized = JSON.stringify(notes);
    if (serialized === lastSavedJsonRef.current) return;

    setSaveState("idle");
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }

    autoSaveTimerRef.current = setTimeout(() => {
      void persistNotesToDb(notes, false);
    }, 1000);

    return () => {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
      }
    };
  }, [notes, notesHydrated, streamCallId, persistNotesToDb]);

  // Main clock
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Interview elapsed timer
  useEffect(() => {
    if (!interviewStarted) return;
    const interval = setInterval(() => {
      setElapsedTime((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [interviewStarted]);

  const formatTime = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hrs.toString().padStart(2, "0")}:${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const toggleTimer = () => setInterviewStarted((prev) => !prev);
  const resetTimer = () => {
    setElapsedTime(0);
    setInterviewStarted(false);
  };

  const addNote = () => {
    if (currentNote.trim() !== "") {
      const timestamp = new Date().toLocaleTimeString();
      setNotes((prev) => [
        ...prev,
        {
          text: currentNote.trim(),
          tag: currentTag,
          time: timestamp,
          elapsedTime: formatTime(elapsedTime),
        },
      ]);
      setCurrentNote("");
      inputRef.current?.focus();
    }
  };

  const deleteNote = (index: number) => {
    setNotes((prev) => prev.filter((_, i) => i !== index));
  };

  const startEdit = (index: number) => {
    setEditingIndex(index);
    setEditingText(notes[index].text);
  };

  const saveEdit = () => {
    if (editingIndex !== null && editingText.trim() !== "") {
      setNotes((prev) =>
        prev.map((item, i) =>
          i === editingIndex ? { ...item, text: editingText.trim() } : item,
        ),
      );
    }
    setEditingIndex(null);
  };

  const cancelEdit = () => setEditingIndex(null);

  const moveNoteUp = (index: number) => {
    if (index <= 0) return;
    setNotes((prev) => {
      const next = [...prev];
      [next[index], next[index - 1]] = [next[index - 1], next[index]];
      return next;
    });
  };

  const moveNoteDown = (index: number) => {
    setNotes((prev) => {
      if (index >= prev.length - 1) return prev;
      const next = [...prev];
      [next[index], next[index + 1]] = [next[index + 1], next[index]];
      return next;
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      addNote();
    }
  };

  const handleEditKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      saveEdit();
    } else if (e.key === "Escape") {
      cancelEdit();
    }
  };

  const changeNoteTag = (index: number, newTag: string) => {
    setNotes((prev) =>
      prev.map((item, i) => (i === index ? { ...item, tag: newTag } : item)),
    );
  };

  return (
    <div className="flex h-full w-full bg-zinc-950 text-gray-200 overflow-hidden">
      {/* Collapsible Sidebar */}
      <AnimatePresence>
        {showSidebar && (
          <motion.div
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 224, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="bg-zinc-900 border-r border-zinc-800 flex flex-col shrink-0 overflow-hidden"
          >
            <div className="p-3 border-b border-zinc-800">
              <h2 className="text-xs font-semibold text-gray-400 mb-2 uppercase tracking-wider">
                Interview Timer
              </h2>
              <div className="bg-zinc-950 rounded-lg p-2.5 border border-zinc-800">
                <div className="text-xl font-mono text-purple-300 mb-2">
                  {formatTime(elapsedTime)}
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={toggleTimer}
                    className={`flex-1 py-1 px-2 rounded text-xs font-medium ${
                      interviewStarted
                        ? "bg-red-900/80 hover:bg-red-800 text-red-100"
                        : "bg-emerald-900/80 hover:bg-emerald-800 text-emerald-100"
                    }`}
                  >
                    {interviewStarted ? "PAUSE" : "START"}
                  </button>
                  <button
                    type="button"
                    onClick={resetTimer}
                    className="flex-1 py-1 px-2 bg-zinc-800 hover:bg-zinc-700 rounded text-xs font-medium"
                  >
                    RESET
                  </button>
                </div>
              </div>
            </div>

            <div className="p-3 border-b border-zinc-800">
              <h2 className="text-xs font-semibold text-gray-400 mb-2 uppercase tracking-wider">
                Note Tag
              </h2>
              <div className="space-y-1">
                {TAGS.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setCurrentTag(tag)}
                    className={`w-full text-left px-2.5 py-1.5 rounded-md text-xs flex items-center ${
                      currentTag === tag
                        ? `${TAG_COLORS[tag]} ${TAG_TEXT_COLORS[tag]}`
                        : "hover:bg-zinc-800 text-gray-300"
                    }`}
                  >
                    <Tag size={12} className="mr-2" />
                    {tag.charAt(0).toUpperCase() + tag.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-auto p-3 text-[11px] text-gray-500">
              <p>Private to interviewers only.</p>
              <p className="mt-0.5">Saved to database for post-interview review.</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Notes Panel */}
      <div className="flex-1 flex flex-col min-w-0 h-full">
        {/* Compact Header */}
        <div className="bg-zinc-900/90 px-3 py-2 border-b border-zinc-800 flex flex-wrap justify-between items-center gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowSidebar((prev) => !prev)}
              className="p-1.5 hover:bg-zinc-800 rounded-md text-gray-400 hover:text-gray-200"
              title={showSidebar ? "Hide sidebar" : "Show timer & tags"}
            >
              {showSidebar ? (
                <PanelLeftClose size={15} />
              ) : (
                <PanelLeftOpen size={15} />
              )}
            </button>
            <FileText className="text-purple-400" size={16} />
            <span className="text-sm font-semibold text-gray-100">
              Interviewer Notes
            </span>
            <span className="text-[11px] px-1.5 py-0.5 rounded bg-purple-900/50 text-purple-300 border border-purple-800/60">
              Private
            </span>
          </div>

          <div className="flex items-center gap-2 text-xs">
            {streamCallId && (
              <button
                type="button"
                onClick={() => void persistNotesToDb(notes, true)}
                disabled={saveState === "saving"}
                className={`px-2 py-1 rounded text-[11px] font-medium flex items-center gap-1 border transition-colors ${
                  saveState === "saved"
                    ? "bg-emerald-950/60 border-emerald-800 text-emerald-300"
                    : "bg-purple-900/60 hover:bg-purple-800 border-purple-700 text-purple-100"
                }`}
                title="Save interviewer notes to database"
              >
                {saveState === "saving" ? (
                  <>
                    <Loader2 size={11} className="animate-spin" /> Saving...
                  </>
                ) : saveState === "saved" ? (
                  <>
                    <CheckCircle2 size={11} /> Saved
                  </>
                ) : (
                  <>
                    <Save size={11} /> Save Notes
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={toggleTimer}
              className={`px-2 py-1 rounded font-mono text-[11px] flex items-center gap-1.5 border ${
                interviewStarted
                  ? "bg-emerald-950/60 border-emerald-800 text-emerald-300"
                  : "bg-zinc-800 border-zinc-700 text-gray-300 hover:bg-zinc-700"
              }`}
              title="Click to start/pause interview timer"
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  interviewStarted ? "bg-emerald-400 animate-pulse" : "bg-gray-500"
                }`}
              />
              {formatTime(elapsedTime)}
            </button>
            <span className="hidden sm:inline font-mono text-gray-400">
              {currentTime.toLocaleTimeString()}
            </span>
          </div>
        </div>

        {/* Quick Tag Pills */}
        <div className="px-3 py-1.5 border-b border-zinc-800/80 bg-zinc-900/40 flex items-center gap-1.5 overflow-x-auto shrink-0">
          {TAGS.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => setCurrentTag(tag)}
              className={`px-2 py-0.5 rounded text-[11px] font-medium capitalize shrink-0 transition-colors ${
                currentTag === tag
                  ? `${TAG_COLORS[tag]} ${TAG_TEXT_COLORS[tag]}`
                  : "bg-zinc-800/80 text-gray-400 hover:text-gray-200"
              }`}
            >
              {tag}
            </button>
          ))}
        </div>

        {/* Notes List */}
        <div className="flex-1 overflow-y-auto p-3 min-h-0 space-y-2.5">
          <AnimatePresence>
            {notes.length === 0 ? (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="text-center py-8 px-4 text-gray-500 bg-zinc-900/50 rounded-lg border border-dashed border-zinc-800"
              >
                <Clock className="mx-auto mb-2 text-gray-600" size={24} />
                <p className="text-sm font-medium text-gray-400">
                  No interview notes yet
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  Jot down candidate observations, strengths, or follow-ups
                  below. They save automatically for post-interview review.
                </p>
              </motion.div>
            ) : (
              notes.map((note, index) => (
                <motion.div
                  key={`${note.time}-${index}`}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: 16 }}
                  transition={{ duration: 0.15 }}
                >
                  {editingIndex === index ? (
                    <div className="flex flex-col bg-zinc-900 rounded-lg border border-zinc-700 p-2.5">
                      <div className="flex justify-between text-xs text-gray-500 mb-2">
                        <div className="flex items-center">
                          <Clock size={12} className="mr-1" />
                          {note.time} ({note.elapsedTime})
                        </div>
                        <div className="flex gap-1">
                          {TAGS.map((tag) => (
                            <button
                              key={tag}
                              type="button"
                              onClick={() => changeNoteTag(index, tag)}
                              className={`px-1.5 py-0.5 rounded text-[11px] ${
                                note.tag === tag
                                  ? `${TAG_COLORS[tag]} ${TAG_TEXT_COLORS[tag]}`
                                  : "bg-zinc-800 hover:bg-zinc-700"
                              }`}
                            >
                              {tag.charAt(0).toUpperCase()}
                            </button>
                          ))}
                        </div>
                      </div>
                      <textarea
                        value={editingText}
                        onChange={(e) => setEditingText(e.target.value)}
                        onKeyDown={handleEditKeyDown}
                        autoFocus
                        className="w-full p-2 bg-zinc-800 text-gray-100 text-sm focus:outline-none border border-zinc-700 rounded mb-2"
                        rows={2}
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={cancelEdit}
                          className="px-2.5 py-1 bg-zinc-800 hover:bg-zinc-700 rounded text-xs flex items-center"
                        >
                          <X size={13} className="mr-1" /> Cancel
                        </button>
                        <button
                          type="button"
                          onClick={saveEdit}
                          className="px-2.5 py-1 bg-purple-700 hover:bg-purple-600 rounded text-xs flex items-center text-white"
                        >
                          <Save size={13} className="mr-1" /> Save
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-zinc-900/80 rounded-lg border border-zinc-800 p-2.5 hover:border-zinc-700 transition-colors">
                      <div className="flex justify-between items-center text-[11px] mb-1">
                        <div className="flex items-center text-gray-500">
                          <Clock size={11} className="mr-1" />
                          {note.time} ({note.elapsedTime})
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded ${TAG_COLORS[note.tag] ?? "bg-gray-700"} ${TAG_TEXT_COLORS[note.tag] ?? "text-gray-200"} text-[10px] font-medium flex items-center capitalize`}
                        >
                          <Tag size={9} className="mr-1" />
                          {note.tag}
                        </span>
                      </div>
                      <p className="text-sm text-gray-100 whitespace-pre-wrap leading-relaxed">
                        {note.text}
                      </p>
                      <div className="flex justify-end gap-1 mt-1.5">
                        <button
                          type="button"
                          onClick={() => moveNoteUp(index)}
                          disabled={index === 0}
                          className={`p-1 rounded ${
                            index === 0
                              ? "text-zinc-700"
                              : "text-gray-500 hover:text-gray-200 hover:bg-zinc-800"
                          }`}
                        >
                          <ArrowUp size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveNoteDown(index)}
                          disabled={index === notes.length - 1}
                          className={`p-1 rounded ${
                            index === notes.length - 1
                              ? "text-zinc-700"
                              : "text-gray-500 hover:text-gray-200 hover:bg-zinc-800"
                          }`}
                        >
                          <ArrowDown size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => startEdit(index)}
                          className="p-1 text-blue-400 hover:text-blue-300 hover:bg-zinc-800 rounded"
                        >
                          <Edit3 size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteNote(index)}
                          className="p-1 text-red-400 hover:text-red-300 hover:bg-zinc-800 rounded"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  )}
                </motion.div>
              ))
            )}
          </AnimatePresence>
        </div>

        {/* Input Area */}
        <div className="p-2.5 border-t border-zinc-800 bg-zinc-900/90 shrink-0">
          <div className="flex rounded-lg border border-zinc-700 overflow-hidden bg-zinc-950">
            <div
              className={`${TAG_COLORS[currentTag] ?? "bg-gray-700"} ${TAG_TEXT_COLORS[currentTag] ?? "text-gray-200"} px-2.5 flex items-center text-[11px] font-semibold uppercase border-r border-zinc-800 shrink-0`}
            >
              {currentTag}
            </div>
            <textarea
              ref={inputRef}
              value={currentNote}
              onChange={(e) => setCurrentNote(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Write a private interview note... (Enter to save)"
              className="flex-1 p-2.5 text-sm focus:outline-none bg-transparent text-gray-100 resize-none"
              rows={1}
            />
            <button
              type="button"
              onClick={addNote}
              className="px-3.5 bg-purple-700 hover:bg-purple-600 text-white flex items-center transition-colors shrink-0"
              title="Add note"
            >
              <Send size={15} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
