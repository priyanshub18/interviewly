"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { useUser } from "@clerk/nextjs";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Bot,
  CheckCircle2,
  Headphones,
  Mic,
  Play,
  ShieldCheck,
  Sparkles,
  Volume2,
} from "lucide-react";
import Link from "next/link";
import toast from "react-hot-toast";
import { api } from "../../../../../convex/_generated/api";
import type { Id } from "../../../../../convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import LoaderUI from "@/components/LoaderUI";
import VoiceInterviewRoom from "./_components/VoiceInterviewRoom";
import InterviewReportView from "./_components/InterviewReportView";
import type {
  AIInterviewReportOutput,
  TranscriptMessage,
} from "@/lib/ai/schemas";

export default function AIInterviewSessionPage() {
  const params = useParams();
  const router = useRouter();
  const { user, isLoaded } = useUser();
  const { isAuthenticated, isLoading: isConvexAuthLoading } = useConvexAuth();

  const rawId = Array.isArray(params?.id) ? params.id[0] : params?.id;
  const interviewId = rawId as Id<"aiInterviews"> | undefined;

  const interview = useQuery(
    api.aiInterviews.getAIInterviewById,
    isAuthenticated && interviewId ? { id: interviewId } : "skip",
  );

  const updateProgress = useMutation(
    api.aiInterviews.updateTranscriptAndStatus,
  );
  const completeInterview = useMutation(api.aiInterviews.completeAIInterview);

  const [inStudio, setInStudio] = useState(false);
  const [handsFree, setHandsFree] = useState(true);
  const [speechRate, setSpeechRate] = useState(1.0);
  const [micTested, setMicTested] = useState<"idle" | "ok" | "denied">("idle");
  const [isTestingVoice, setIsTestingVoice] = useState(false);

  if (!isLoaded || isConvexAuthLoading || (isAuthenticated && interview === undefined)) {
    return <LoaderUI />;
  }

  if (!interview) {
    return (
      <div className="min-h-screen bg-black text-white flex flex-col items-center justify-center px-6 text-center gap-4">
        <h1 className="text-2xl font-bold">AI Interview Not Found</h1>
        <p className="text-slate-400 max-w-md">
          This interview session doesn&apos;t exist or belongs to another account.
        </p>
        <Button
          onClick={() => router.push("/ai-interview")}
          className="bg-blue-600 hover:bg-blue-700 text-white"
        >
          Back to AI Interview Hub
        </Button>
      </div>
    );
  }

  // Show evaluation report if completed
  if (interview.status === "completed" && interview.report) {
    return (
      <InterviewReportView
        role={interview.role}
        company={interview.company}
        experienceLevel={interview.experienceLevel}
        interviewType={interview.interviewType}
        techStack={interview.techStack}
        durationSeconds={interview.durationSeconds}
        completedAt={interview.completedAt}
        transcript={interview.transcript}
        report={interview.report}
      />
    );
  }

  // Active Voice-to-Voice Studio
  if (inStudio) {
    const candidateName =
      [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim() ||
      user?.username ||
      "Candidate";

    return (
      <VoiceInterviewRoom
        interviewId={interview._id}
        candidateName={candidateName}
        config={{
          role: interview.role,
          company: interview.company,
          experienceLevel: interview.experienceLevel,
          interviewType: interview.interviewType,
          techStack: interview.techStack,
          questionCount: interview.questionCount,
        }}
        initialTranscript={interview.transcript}
        initialDurationSeconds={interview.durationSeconds}
        initialHandsFree={handsFree}
        initialSpeechRate={speechRate}
        onPersistProgress={async (
          transcript: TranscriptMessage[],
          durationSeconds: number,
        ) => {
          await updateProgress({
            id: interview._id,
            status: "in_progress",
            transcript,
            durationSeconds,
          });
        }}
        onCompleteWithReport={async (
          transcript: TranscriptMessage[],
          durationSeconds: number,
          report: AIInterviewReportOutput,
        ) => {
          await completeInterview({
            id: interview._id,
            transcript,
            durationSeconds,
            report,
          });
          setInStudio(false);
        }}
      />
    );
  }

  const handleTestMic = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      setMicTested("ok");
      toast.success("Microphone access granted!");
    } catch {
      setMicTested("denied");
      toast.error(
        "Microphone access denied. Check browser permissions or use Type mode.",
      );
    }
  };

  const handleTestSpeaker = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      toast.error("Browser speech synthesis unavailable");
      return;
    }
    setIsTestingVoice(true);
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(
      `Hi, I am Alex, your AI interviewer for ${interview.role}. Everything sounds clear and ready.`,
    );
    u.rate = speechRate;
    u.onend = () => setIsTestingVoice(false);
    u.onerror = () => setIsTestingVoice(false);
    window.speechSynthesis.speak(u);
  };

  // Pre-Interview Voice Check Lobby
  return (
    <div className="min-h-screen bg-black text-white pt-24 pb-16 px-4 sm:px-6 flex items-center justify-center">
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-3xl w-full space-y-6"
      >
        <Link
          href="/ai-interview"
          className="inline-flex items-center gap-2 text-sm text-blue-400 hover:text-blue-300"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to AI Interviews
        </Link>

        <div className="rounded-3xl border border-blue-500/30 bg-gradient-to-b from-slate-900 to-slate-950 p-6 sm:p-10 shadow-2xl space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-6">
            <div className="space-y-1.5">
              <Badge className="bg-blue-500/20 text-blue-300 border-blue-500/30">
                <Sparkles className="w-3.5 h-3.5 mr-1.5" />
                Voice Studio Pre-Check
              </Badge>
              <h1 className="text-2xl sm:text-3xl font-black text-white">
                {interview.role}
              </h1>
              <p className="text-slate-400 text-sm">
                {interview.company} • {interview.experienceLevel} Level •{" "}
                {interview.interviewType} • {interview.questionCount} questions
              </p>
            </div>
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-600/30 shrink-0">
              <Bot className="w-8 h-8 text-white" />
            </div>
          </div>

          {interview.techStack.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {interview.techStack.map((skill) => (
                <Badge
                  key={skill}
                  className="bg-slate-800 text-slate-200 border-slate-700"
                >
                  {skill}
                </Badge>
              ))}
            </div>
          )}

          {/* Device Checks */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-500/15 flex items-center justify-center">
                  <Mic className="w-5 h-5 text-blue-400" />
                </div>
                <div>
                  <div className="font-semibold text-sm text-white">
                    Microphone
                  </div>
                  <div className="text-xs text-slate-400">
                    {micTested === "ok"
                      ? "Ready & permitted"
                      : micTested === "denied"
                        ? "Permission denied"
                        : "Click to verify mic"}
                  </div>
                </div>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={handleTestMic}
                className="border-slate-700 text-slate-200 hover:bg-slate-800"
              >
                {micTested === "ok" ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                ) : (
                  "Test"
                )}
              </Button>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-cyan-500/15 flex items-center justify-center">
                  <Volume2 className="w-5 h-5 text-cyan-400" />
                </div>
                <div>
                  <div className="font-semibold text-sm text-white">
                    AI Voice Output
                  </div>
                  <div className="text-xs text-slate-400">
                    {isTestingVoice ? "Speaking sample..." : "Test speaker volume"}
                  </div>
                </div>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={handleTestSpeaker}
                disabled={isTestingVoice}
                className="border-slate-700 text-slate-200 hover:bg-slate-800"
              >
                Test
              </Button>
            </div>
          </div>

          {/* Preferences */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-medium text-sm text-white">
                  Hands-Free Voice Conversation
                </div>
                <div className="text-xs text-slate-400">
                  Automatically listens after Alex speaks and submits your answer
                  after a natural pause.
                </div>
              </div>
              <Switch checked={handsFree} onCheckedChange={setHandsFree} />
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-800">
              <div>
                <div className="font-medium text-sm text-white">
                  Interviewer Speaking Pace
                </div>
                <div className="text-xs text-slate-400">
                  Adjust how quickly Alex speaks during the call.
                </div>
              </div>
              <select
                value={speechRate}
                onChange={(e) => setSpeechRate(Number(e.target.value))}
                className="bg-slate-950 border border-slate-700 text-white text-sm rounded-lg px-3 py-1.5 outline-none"
              >
                <option value={0.9}>0.9x (Relaxed)</option>
                <option value={1}>1.0x (Natural)</option>
                <option value={1.1}>1.1x (Brisk)</option>
                <option value={1.2}>1.2x (Fast)</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-400 bg-blue-950/30 border border-blue-500/20 rounded-xl p-3.5">
            <Headphones className="w-5 h-5 text-blue-400 shrink-0" />
            <span>
              Tip: Use headphones for the cleanest voice-to-voice experience. For
              full Web Speech support, Chrome, Edge, or Safari is recommended
              (keyboard fallback is always available).
            </span>
          </div>

          <Button
            size="lg"
            onClick={() => setInStudio(true)}
            className="w-full py-6 text-base font-semibold bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 text-white rounded-xl shadow-lg shadow-blue-600/30"
          >
            <Play className="w-5 h-5 mr-2" />
            {interview.transcript.length > 0
              ? "Resume Voice Interview"
              : "Start Voice-to-Voice Interview"}
          </Button>

          <div className="flex items-center justify-center gap-2 text-xs text-slate-500">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            Your transcript and AI evaluation report are privately saved to your
            account.
          </div>
        </div>
      </motion.div>
    </div>
  );
}
