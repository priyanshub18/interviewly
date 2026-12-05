"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Bot,
  Clock,
  FileBarChart2,
  Keyboard,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  PhoneOff,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  Waves,
} from "lucide-react";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useVoiceInterview } from "@/hooks/useVoiceInterview";
import type {
  AIInterviewConfig,
  AIInterviewReportOutput,
  AIInterviewTurnOutput,
  TranscriptMessage,
} from "@/lib/ai/schemas";

interface VoiceInterviewRoomProps {
  interviewId: string;
  candidateName: string;
  config: AIInterviewConfig;
  initialTranscript: TranscriptMessage[];
  initialDurationSeconds: number;
  initialHandsFree: boolean;
  initialSpeechRate: number;
  onPersistProgress: (
    transcript: TranscriptMessage[],
    durationSeconds: number,
  ) => Promise<void>;
  onCompleteWithReport: (
    transcript: TranscriptMessage[],
    durationSeconds: number,
    report: AIInterviewReportOutput,
  ) => Promise<void>;
}

function formatTimer(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function VoiceInterviewRoom({
  candidateName,
  config,
  initialTranscript,
  initialDurationSeconds,
  initialHandsFree,
  initialSpeechRate,
  onPersistProgress,
  onCompleteWithReport,
}: VoiceInterviewRoomProps) {
  const [transcript, setTranscript] =
    useState<TranscriptMessage[]>(initialTranscript);
  const [questionsAsked, setQuestionsAsked] = useState<number>(() =>
    Math.max(
      0,
      initialTranscript.filter((m) => m.role === "interviewer").length,
    ),
  );
  const [currentTopic, setCurrentTopic] = useState<string>("Introduction");
  const [reaction, setReaction] = useState<string>("encouraging");
  const [isAIThinking, setIsAIThinking] = useState(false);
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);
  const [handsFree, setHandsFree] = useState(initialHandsFree);
  const [isMuted, setIsMuted] = useState(false);
  const [speechRate, setSpeechRate] = useState(initialSpeechRate);
  const [showTextInput, setShowTextInput] = useState(false);
  const [manualText, setManualText] = useState("");
  const [showTranscriptPanel, setShowTranscriptPanel] = useState(true);
  const [elapsedSeconds, setElapsedSeconds] = useState(initialDurationSeconds);

  const transcriptRef = useRef(transcript);
  transcriptRef.current = transcript;

  const questionsAskedRef = useRef(questionsAsked);
  questionsAskedRef.current = questionsAsked;

  const elapsedRef = useRef(elapsedSeconds);
  elapsedRef.current = elapsedSeconds;

  const hasStartedRef = useRef(false);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  // Live session timer
  useEffect(() => {
    const interval = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Auto-scroll transcript panel
  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [transcript]);

  const generateReportNow = useCallback(
    async (finalTranscript: TranscriptMessage[]) => {
      if (isGeneratingReport) return;
      if (finalTranscript.length < 2) {
        toast.error(
          "Please answer at least one question before generating a report.",
        );
        return;
      }

      setIsGeneratingReport(true);
      try {
        const res = await fetch("/api/ai-interview/report", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            config,
            transcript: finalTranscript,
            durationSeconds: elapsedRef.current,
          }),
        });

        const data = await res.json();
        if (!res.ok || data.error) {
          throw new Error(data.error || "Failed to generate evaluation report");
        }

        await onCompleteWithReport(
          finalTranscript,
          elapsedRef.current,
          data as AIInterviewReportOutput,
        );
        toast.success("Interview evaluation report ready!");
      } catch (error) {
        console.error("Failed to generate report:", error);
        toast.error(
          error instanceof Error
            ? error.message
            : "Could not generate report. Please try again.",
        );
        setIsGeneratingReport(false);
      }
    },
    [config, isGeneratingReport, onCompleteWithReport],
  );

  // Ref for voice hook circular reference
  const handleCandidateTurnRef = useRef<(spokenText: string) => void>(() => {});

  const voice = useVoiceInterview({
    handsFree,
    isMuted,
    speechRate,
    onFinalUtterance: (spokenText) => {
      handleCandidateTurnRef.current(spokenText);
    },
  });

  const requestAITurn = useCallback(
    async (updatedTranscript: TranscriptMessage[], isOpening: boolean) => {
      setIsAIThinking(true);
      try {
        const res = await fetch("/api/ai-interview/turn", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            config,
            transcript: updatedTranscript,
            questionsAsked: questionsAskedRef.current,
            candidateName,
            isOpening,
          }),
        });

        const data = (await res.json()) as AIInterviewTurnOutput & {
          error?: string;
        };
        if (!res.ok || data.error) {
          throw new Error(data.error || "AI interviewer failed to respond");
        }

        const aiMsg: TranscriptMessage = {
          id: crypto.randomUUID(),
          role: "interviewer",
          text: data.spokenResponse,
          topic: data.questionTopic,
          timestamp: Date.now(),
        };

        const nextTranscript = [...updatedTranscript, aiMsg];
        setTranscript(nextTranscript);
        setCurrentTopic(data.questionTopic);
        setReaction(data.interviewerReaction);
        setQuestionsAsked(data.questionNumber);

        // Persist progress to Convex in background
        onPersistProgress(nextTranscript, elapsedRef.current).catch((err) =>
          console.warn("Background transcript sync failed:", err),
        );

        setIsAIThinking(false);

        // Speak the AI interviewer's response aloud
        await voice.speak(data.spokenResponse);

        if (data.shouldEndInterview) {
          await generateReportNow(nextTranscript);
          return;
        }

        // In hands-free mode, automatically open candidate's mic when AI finishes speaking
        if (handsFree && voice.speechRecognitionSupported) {
          await voice.startListening();
        }
      } catch (error) {
        setIsAIThinking(false);
        console.error("AI interview turn error:", error);
        toast.error(
          error instanceof Error
            ? error.message
            : "Connection issue with AI interviewer. Try speaking again.",
        );
      }
    },
    [
      candidateName,
      config,
      generateReportNow,
      handsFree,
      onPersistProgress,
      voice,
    ],
  );

  const handleCandidateTurn = useCallback(
    async (spokenText: string) => {
      const cleaned = spokenText.trim();
      if (!cleaned || isAIThinking || isGeneratingReport) return;

      const userMsg: TranscriptMessage = {
        id: crypto.randomUUID(),
        role: "candidate",
        text: cleaned,
        topic: currentTopic,
        timestamp: Date.now(),
      };

      const nextTranscript = [...transcriptRef.current, userMsg];
      setTranscript(nextTranscript);

      await requestAITurn(nextTranscript, false);
    },
    [currentTopic, isAIThinking, isGeneratingReport, requestAITurn],
  );

  handleCandidateTurnRef.current = handleCandidateTurn;

  // Kick off opening interviewer greeting on mount
  useEffect(() => {
    if (hasStartedRef.current) return;
    hasStartedRef.current = true;

    if (initialTranscript.length === 0) {
      requestAITurn([], true);
    } else if (handsFree && voice.speechRecognitionSupported) {
      voice.startListening();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Spacebar shortcut for push-to-talk / interrupt
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.code !== "Space" ||
        showTextInput ||
        isAIThinking ||
        isGeneratingReport
      ) {
        return;
      }
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON") return;
      e.preventDefault();

      if (voice.isSpeaking) {
        voice.stopSpeaking();
        voice.startListening();
      } else if (voice.isListening) {
        voice.stopListening(true);
      } else {
        voice.startListening();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isAIThinking, isGeneratingReport, showTextInput, voice]);

  const handleEndInterviewClick = async () => {
    voice.cleanup();
    await generateReportNow(transcriptRef.current);
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualText.trim()) return;
    const text = manualText.trim();
    setManualText("");
    voice.stopListening(false);
    voice.stopSpeaking();
    await handleCandidateTurn(text);
  };

  const latestAIMessage = [...transcript]
    .reverse()
    .find((m) => m.role === "interviewer");

  const orbState = isGeneratingReport
    ? "evaluating"
    : isAIThinking
      ? "thinking"
      : voice.isSpeaking
        ? "speaking"
        : voice.isListening
          ? "listening"
          : "idle";

  const progressPct = Math.min(
    100,
    Math.round((questionsAsked / Math.max(1, config.questionCount)) * 100),
  );

  if (isGeneratingReport) {
    return (
      <div className="min-h-screen bg-black text-white flex flex-col items-center justify-center px-6 text-center">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
          className="w-20 h-20 rounded-full border-4 border-blue-500/20 border-t-blue-500 border-r-cyan-400 mb-6"
        />
        <h2 className="text-3xl font-black bg-gradient-to-r from-white via-blue-300 to-cyan-400 bg-clip-text text-transparent mb-3">
          Evaluating Your Interview Performance
        </h2>
        <p className="text-slate-400 max-w-md">
          Analyzing your voice transcript across technical depth, clarity,
          problem solving, and role fit to build your personalized hiring report...
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white pt-20 pb-8 px-4 sm:px-6 flex flex-col">
      <div className="max-w-7xl w-full mx-auto flex-1 flex flex-col gap-5">
        {/* Top Studio Status Bar */}
        <div className="rounded-2xl border border-slate-800 bg-slate-950/90 px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
            <div>
              <div className="font-bold text-white text-sm sm:text-base flex items-center gap-2">
                {config.role}
                <span className="text-slate-500 font-normal">•</span>
                <span className="text-blue-400 font-medium">{config.company}</span>
              </div>
              <div className="text-xs text-slate-400 flex items-center gap-2">
                <span>Topic: {currentTopic}</span>
                <span>•</span>
                <span>
                  Question {Math.min(questionsAsked || 1, config.questionCount)} of{" "}
                  {config.questionCount}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Badge className="bg-slate-800 text-slate-300 border-slate-700 font-mono">
              <Clock className="w-3.5 h-3.5 mr-1.5 text-blue-400" />
              {formatTimer(elapsedSeconds)}
            </Badge>

            <Badge className="bg-blue-500/15 text-blue-300 border-blue-500/30 text-xs">
              <Waves className="w-3.5 h-3.5 mr-1.5" />
              {voice.ttsProvider === "elevenlabs"
                ? "ElevenLabs Neural Voice"
                : "Browser Speech Engine"}
            </Badge>

            <Button
              size="sm"
              variant="outline"
              onClick={() => setShowTranscriptPanel((p) => !p)}
              className="border-slate-700 text-slate-300 hover:bg-slate-800"
            >
              <MessageSquare className="w-4 h-4 mr-1.5" />
              {showTranscriptPanel ? "Hide Transcript" : "Transcript"}
            </Button>

            <Button
              size="sm"
              onClick={handleEndInterviewClick}
              disabled={transcript.length < 2}
              className="bg-rose-600 hover:bg-rose-700 text-white"
            >
              <PhoneOff className="w-4 h-4 mr-1.5" />
              End &amp; Report
            </Button>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="h-1.5 w-full rounded-full bg-slate-900 overflow-hidden">
          <motion.div
            animate={{ width: `${progressPct}%` }}
            transition={{ duration: 0.4 }}
            className="h-full bg-gradient-to-r from-blue-600 via-cyan-400 to-violet-500"
          />
        </div>

        {/* Main Studio Grid */}
        <div
          className={`flex-1 grid gap-5 ${
            showTranscriptPanel ? "grid-cols-1 lg:grid-cols-12" : "grid-cols-1"
          }`}
        >
          {/* Voice Stage */}
          <div
            className={`${
              showTranscriptPanel ? "lg:col-span-8" : ""
            } rounded-3xl border border-slate-800 bg-gradient-to-b from-slate-950 via-slate-900/60 to-black p-6 sm:p-8 flex flex-col justify-between relative overflow-hidden min-h-[540px]`}
          >
            {/* Ambient Glow */}
            <div
              className={`pointer-events-none absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-80 h-80 rounded-full blur-3xl transition-colors duration-700 ${
                orbState === "speaking"
                  ? "bg-blue-600/25"
                  : orbState === "listening"
                    ? "bg-emerald-500/25"
                    : orbState === "thinking"
                      ? "bg-violet-600/25"
                      : "bg-slate-700/15"
              }`}
            />

            {/* Top Persona Header */}
            <div className="relative z-10 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-500/25">
                  <Bot className="w-5 h-5 text-white" />
                </div>
                <div>
                  <div className="font-semibold text-white text-sm">
                    Alex — AI Staff Interviewer
                  </div>
                  <div className="text-xs text-slate-400 capitalize">
                    Status:{" "}
                    <span className="text-blue-300 font-medium">
                      {orbState === "speaking"
                        ? "Speaking..."
                        : orbState === "listening"
                          ? "Listening to you..."
                          : orbState === "thinking"
                            ? "Thinking..."
                            : `Ready (${reaction})`}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <select
                  aria-label="Speech speed"
                  value={speechRate}
                  onChange={(e) => setSpeechRate(Number(e.target.value))}
                  className="bg-slate-900 border border-slate-700 text-slate-200 text-xs rounded-lg px-2.5 py-1.5 outline-none"
                >
                  <option value={0.9}>0.9x Speed</option>
                  <option value={1}>1.0x Speed</option>
                  <option value={1.1}>1.1x Speed</option>
                  <option value={1.2}>1.2x Speed</option>
                </select>
                <button
                  type="button"
                  onClick={() => {
                    if (!isMuted) voice.stopSpeaking();
                    setIsMuted((m) => !m);
                  }}
                  className="p-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 hover:text-white"
                  title={isMuted ? "Unmute AI Voice" : "Mute AI Voice"}
                >
                  {isMuted ? (
                    <VolumeX className="w-4 h-4 text-rose-400" />
                  ) : (
                    <Volume2 className="w-4 h-4 text-blue-400" />
                  )}
                </button>
              </div>
            </div>

            {/* Centerpiece Voice Orb & Subtitles */}
            <div className="relative z-10 flex flex-col items-center justify-center my-8 gap-6">
              <div className="relative flex items-center justify-center">
                {/* Outer Pulse Ring */}
                <motion.div
                  animate={{
                    scale:
                      orbState === "listening"
                        ? 1 + voice.micLevel * 0.55
                        : orbState === "speaking"
                          ? [1, 1.22, 1.05, 1.18, 1]
                          : orbState === "thinking"
                            ? [1, 1.1, 1]
                            : 1,
                    opacity: orbState === "idle" ? 0.25 : 0.65,
                  }}
                  transition={
                    orbState === "listening"
                      ? { duration: 0.08 }
                      : { duration: 1.8, repeat: Infinity, ease: "easeInOut" }
                  }
                  className={`w-44 h-44 rounded-full border-2 ${
                    orbState === "speaking"
                      ? "border-blue-400/60 bg-blue-500/10"
                      : orbState === "listening"
                        ? "border-emerald-400/70 bg-emerald-500/10"
                        : orbState === "thinking"
                          ? "border-violet-400/60 bg-violet-500/10"
                          : "border-slate-700 bg-slate-800/20"
                  }`}
                />

                {/* Core Orb */}
                <motion.div
                  animate={{
                    scale:
                      orbState === "speaking"
                        ? [1, 1.07, 0.97, 1.05, 1]
                        : orbState === "listening"
                          ? 1 + voice.micLevel * 0.18
                          : 1,
                  }}
                  transition={
                    orbState === "listening"
                      ? { duration: 0.08 }
                      : { duration: 1.4, repeat: Infinity }
                  }
                  className={`absolute w-32 h-32 rounded-full flex items-center justify-center shadow-2xl ${
                    orbState === "speaking"
                      ? "bg-gradient-to-br from-blue-500 via-cyan-500 to-indigo-600 shadow-blue-500/40"
                      : orbState === "listening"
                        ? "bg-gradient-to-br from-emerald-500 via-teal-500 to-cyan-600 shadow-emerald-500/40"
                        : orbState === "thinking"
                          ? "bg-gradient-to-br from-violet-600 via-indigo-600 to-blue-700 shadow-violet-500/40"
                          : "bg-gradient-to-br from-slate-700 to-slate-900 shadow-black/50"
                  }`}
                >
                  {orbState === "thinking" ? (
                    <Loader2 className="w-11 h-11 text-white animate-spin" />
                  ) : orbState === "listening" ? (
                    <Mic className="w-11 h-11 text-white" />
                  ) : (
                    <Sparkles className="w-11 h-11 text-white" />
                  )}
                </motion.div>
              </div>

              {/* Audio Visualizer Bars when speaking or listening */}
              <div className="flex items-center justify-center gap-1.5 h-8">
                {[0.5, 0.9, 0.65, 1, 0.75, 0.85, 0.55].map((weight, i) => {
                  const barHeight =
                    orbState === "listening"
                      ? Math.max(6, Math.round(voice.micLevel * 32 * weight))
                      : orbState === "speaking"
                        ? Math.round(10 + weight * 18)
                        : 6;
                  return (
                    <motion.div
                      key={i}
                      animate={{
                        height:
                          orbState === "speaking"
                            ? [8, barHeight, 10, Math.max(8, barHeight - 6), 8]
                            : barHeight,
                      }}
                      transition={
                        orbState === "speaking"
                          ? {
                              duration: 0.65 + i * 0.08,
                              repeat: Infinity,
                              ease: "easeInOut",
                            }
                          : { duration: 0.1 }
                      }
                      className={`w-1.5 rounded-full ${
                        orbState === "listening"
                          ? "bg-emerald-400"
                          : orbState === "speaking"
                            ? "bg-blue-400"
                            : "bg-slate-700"
                      }`}
                    />
                  );
                })}
              </div>

              {/* Current AI Prompt Caption */}
              <div className="max-w-2xl w-full text-center space-y-3">
                <AnimatePresence mode="wait">
                  {latestAIMessage && (
                    <motion.p
                      key={latestAIMessage.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      className="text-base sm:text-lg text-slate-100 leading-relaxed font-medium px-4"
                    >
                      &quot;{latestAIMessage.text}&quot;
                    </motion.p>
                  )}
                </AnimatePresence>

                {/* Candidate Live Speech Caption */}
                {voice.isListening && (
                  <div className="mx-auto max-w-xl rounded-2xl bg-emerald-500/10 border border-emerald-500/30 px-4 py-3 text-sm text-emerald-200">
                    <span className="text-xs uppercase tracking-wider text-emerald-400 font-bold block mb-1">
                      You (live voice transcript)
                    </span>
                    {voice.liveTranscript || "Listening... speak naturally now."}
                  </div>
                )}
              </div>
            </div>

            {/* Bottom Controls */}
            <div className="relative z-10 space-y-4">
              {showTextInput && (
                <form
                  onSubmit={handleManualSubmit}
                  className="flex items-center gap-2 max-w-2xl mx-auto"
                >
                  <input
                    type="text"
                    value={manualText}
                    onChange={(e) => setManualText(e.target.value)}
                    placeholder="Type your response instead of speaking..."
                    disabled={isAIThinking}
                    className="flex-1 rounded-xl bg-slate-900 border border-slate-700 px-4 py-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <Button
                    type="submit"
                    disabled={isAIThinking || !manualText.trim()}
                    className="bg-blue-600 hover:bg-blue-700 text-white px-5"
                  >
                    <Send className="w-4 h-4" />
                  </Button>
                </form>
              )}

              <div className="flex flex-wrap items-center justify-center gap-3">
                {/* Main Voice Action Button */}
                {voice.isSpeaking ? (
                  <Button
                    size="lg"
                    onClick={() => {
                      voice.stopSpeaking();
                      voice.startListening();
                    }}
                    className="rounded-full px-7 bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-600/30"
                  >
                    <Mic className="w-5 h-5 mr-2" />
                    Interrupt &amp; Speak
                  </Button>
                ) : voice.isListening ? (
                  <Button
                    size="lg"
                    onClick={() => voice.stopListening(true)}
                    className="rounded-full px-7 bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-600/30"
                  >
                    <Send className="w-5 h-5 mr-2" />
                    Done Speaking — Send
                  </Button>
                ) : (
                  <Button
                    size="lg"
                    disabled={isAIThinking || !voice.speechRecognitionSupported}
                    onClick={() => voice.startListening()}
                    className="rounded-full px-7 bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-600/30"
                  >
                    <Mic className="w-5 h-5 mr-2" />
                    {isAIThinking ? "Interviewer Thinking..." : "Tap to Speak"}
                  </Button>
                )}

                {voice.isListening && (
                  <Button
                    variant="outline"
                    onClick={() => voice.stopListening(false)}
                    className="rounded-full border-slate-700 text-slate-300 hover:bg-slate-800"
                  >
                    <MicOff className="w-4 h-4 mr-1.5" />
                    Cancel
                  </Button>
                )}

                <Button
                  variant="outline"
                  onClick={() => setHandsFree((h) => !h)}
                  className={`rounded-full text-xs ${
                    handsFree
                      ? "border-emerald-500/50 text-emerald-300 bg-emerald-500/10"
                      : "border-slate-700 text-slate-400"
                  }`}
                >
                  Hands-Free: {handsFree ? "ON" : "OFF"}
                </Button>

                <Button
                  variant="outline"
                  onClick={() => setShowTextInput((s) => !s)}
                  className="rounded-full border-slate-700 text-slate-300 hover:bg-slate-800 text-xs"
                >
                  <Keyboard className="w-4 h-4 mr-1.5" />
                  {showTextInput ? "Hide Keyboard" : "Type Instead"}
                </Button>
              </div>

              <p className="text-center text-xs text-slate-500">
                {voice.speechRecognitionSupported
                  ? handsFree
                    ? "Hands-free active: pause ~2 seconds after answering to auto-send, or press Space."
                    : "Push-to-talk mode: press Space or click the microphone button to speak and send."
                  : "Speech recognition is unavailable in this browser — use Chrome/Edge/Safari for voice or click 'Type Instead'."}
              </p>
            </div>
          </div>

          {/* Live Transcript Side Panel */}
          {showTranscriptPanel && (
            <div className="lg:col-span-4 rounded-3xl border border-slate-800 bg-slate-950/80 flex flex-col max-h-[640px]">
              <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
                <span className="font-semibold text-sm text-white flex items-center gap-2">
                  <FileBarChart2 className="w-4 h-4 text-blue-400" />
                  Live Transcript
                </span>
                <span className="text-xs text-slate-500">
                  {transcript.length} turns
                </span>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {transcript.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-12">
                    Waiting for Alex to open the interview...
                  </p>
                ) : (
                  transcript.map((msg) => (
                    <div
                      key={msg.id}
                      className={`rounded-2xl p-3.5 text-sm leading-relaxed ${
                        msg.role === "interviewer"
                          ? "bg-blue-950/40 border border-blue-500/20 text-slate-200"
                          : "bg-slate-800/80 border border-slate-700 text-white ml-4"
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] mb-1">
                        <span
                          className={`font-bold uppercase tracking-wide ${
                            msg.role === "interviewer"
                              ? "text-blue-400"
                              : "text-emerald-400"
                          }`}
                        >
                          {msg.role === "interviewer" ? "Alex" : "You"}
                        </span>
                        {msg.topic && (
                          <span className="text-slate-500">{msg.topic}</span>
                        )}
                      </div>
                      {msg.text}
                    </div>
                  ))
                )}
                <div ref={transcriptEndRef} />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
