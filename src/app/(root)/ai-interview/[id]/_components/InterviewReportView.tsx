"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import {
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Lightbulb,
  MessageSquare,
  Printer,
  RotateCcw,
  Sparkles,
  Target,
  TrendingUp,
  AlertTriangle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import Link from "next/link";
import type {
  AIInterviewReportOutput,
  TranscriptMessage,
} from "@/lib/ai/schemas";

interface InterviewReportViewProps {
  role: string;
  company: string;
  experienceLevel: string;
  interviewType: string;
  techStack: string[];
  durationSeconds: number;
  completedAt?: number;
  transcript: TranscriptMessage[];
  report: AIInterviewReportOutput;
}

const RECOMMENDATION_STYLES: Record<string, string> = {
  "Strong Hire":
    "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40",
  Hire: "bg-blue-500/20 text-blue-300 border border-blue-500/40",
  "Lean Hire": "bg-amber-500/20 text-amber-300 border border-amber-500/40",
  "No Hire": "bg-rose-500/20 text-rose-300 border border-rose-500/40",
};

function formatDuration(totalSeconds: number) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = Math.floor(totalSeconds % 60);
  return `${mins}m ${secs}s`;
}

function getScoreColor(score: number) {
  if (score >= 85) return "text-emerald-400";
  if (score >= 70) return "text-blue-400";
  if (score >= 55) return "text-amber-400";
  return "text-rose-400";
}

function getBarColor(score: number) {
  if (score >= 85) return "from-emerald-500 to-teal-400";
  if (score >= 70) return "from-blue-600 to-cyan-400";
  if (score >= 55) return "from-amber-500 to-yellow-400";
  return "from-rose-600 to-pink-400";
}

export default function InterviewReportView({
  role,
  company,
  experienceLevel,
  interviewType,
  techStack,
  durationSeconds,
  completedAt,
  transcript,
  report,
}: InterviewReportViewProps) {
  const [showTranscript, setShowTranscript] = useState(false);

  const categories = [
    {
      label: "Technical Depth",
      ...report.categoryScores.technicalDepth,
    },
    {
      label: "Communication Clarity",
      ...report.categoryScores.communicationClarity,
    },
    {
      label: "Problem Solving",
      ...report.categoryScores.problemSolving,
    },
    {
      label: "Structure & Confidence",
      ...report.categoryScores.structureAndConfidence,
    },
    {
      label: "Role Fit",
      ...report.categoryScores.roleFit,
    },
  ];

  const circumference = 2 * Math.PI * 52;
  const strokeDashoffset =
    circumference - (Math.min(100, Math.max(0, report.overallScore)) / 100) * circumference;

  return (
    <div className="min-h-screen bg-black text-white pt-24 pb-20 px-4 sm:px-6">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Header Banner */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative overflow-hidden rounded-3xl border border-blue-500/30 bg-gradient-to-br from-slate-900 via-slate-950 to-blue-950/50 p-6 sm:p-10 shadow-2xl"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div className="space-y-4 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge className="bg-blue-500/20 text-blue-300 border border-blue-500/30">
                  <Sparkles className="w-3.5 h-3.5 mr-1.5" />
                  AI Interview Evaluation Report
                </Badge>
                <Badge
                  className={
                    RECOMMENDATION_STYLES[report.recommendation] ||
                    RECOMMENDATION_STYLES.Hire
                  }
                >
                  <Award className="w-3.5 h-3.5 mr-1.5" />
                  {report.recommendation}
                </Badge>
              </div>

              <div>
                <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-white">
                  {role}
                </h1>
                <p className="text-blue-300 text-base mt-1">
                  {company} • {experienceLevel} Level • {interviewType} Voice Interview
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-sm text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-blue-400" />
                  Duration: {formatDuration(durationSeconds)}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MessageSquare className="w-4 h-4 text-blue-400" />
                  {transcript.length} dialogue turns
                </span>
                {completedAt && (
                  <span>
                    Completed {new Date(completedAt).toLocaleDateString()}
                  </span>
                )}
              </div>

              {techStack.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {techStack.map((skill) => (
                    <span
                      key={skill}
                      className="px-2.5 py-1 rounded-full text-xs bg-white/5 border border-white/10 text-slate-300"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap gap-3 pt-2 print:hidden">
                <Button
                  onClick={() => window.print()}
                  variant="outline"
                  className="border-blue-500/40 text-blue-300 hover:bg-blue-500/10"
                >
                  <Printer className="w-4 h-4 mr-2" />
                  Print / Save PDF
                </Button>
                <Link href="/ai-interview">
                  <Button className="bg-blue-600 hover:bg-blue-700 text-white">
                    <RotateCcw className="w-4 h-4 mr-2" />
                    New AI Interview
                  </Button>
                </Link>
              </div>
            </div>

            {/* Score Gauge */}
            <div className="flex flex-col items-center justify-center shrink-0">
              <div className="relative w-36 h-36">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
                  <circle
                    cx="60"
                    cy="60"
                    r="52"
                    fill="none"
                    stroke="rgba(148,163,184,0.15)"
                    strokeWidth="10"
                  />
                  <motion.circle
                    cx="60"
                    cy="60"
                    r="52"
                    fill="none"
                    stroke="url(#scoreGrad)"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    initial={{ strokeDashoffset: circumference }}
                    animate={{ strokeDashoffset }}
                    transition={{ duration: 1.1, ease: "easeOut" }}
                  />
                  <defs>
                    <linearGradient id="scoreGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#3b82f6" />
                      <stop offset="100%" stopColor="#22d3ee" />
                    </linearGradient>
                  </defs>
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span
                    className={`text-4xl font-black ${getScoreColor(report.overallScore)}`}
                  >
                    {Math.round(report.overallScore)}
                  </span>
                  <span className="text-xs uppercase tracking-wider text-slate-400">
                    / 100
                  </span>
                </div>
              </div>
              <span className="text-xs text-slate-400 mt-2 font-medium">
                Overall Readiness Score
              </span>
            </div>
          </div>
        </motion.div>

        {/* Executive Summary */}
        <Card className="bg-slate-900/60 border-slate-800">
          <CardHeader>
            <CardTitle className="text-xl text-white flex items-center gap-2">
              <Target className="w-5 h-5 text-blue-400" />
              Hiring Committee Summary
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-slate-300 leading-relaxed text-base">
              {report.executiveSummary}
            </p>
          </CardContent>
        </Card>

        {/* 5-Axis Category Scorecard */}
        <Card className="bg-slate-900/60 border-slate-800">
          <CardHeader>
            <CardTitle className="text-xl text-white flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-cyan-400" />
              Competency Breakdown
            </CardTitle>
            <CardDescription className="text-slate-400">
              Evaluated against the {experienceLevel}-level bar for {role}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {categories.map((cat) => (
              <div key={cat.label} className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold text-white">{cat.label}</span>
                  <span className={`font-bold ${getScoreColor(cat.score)}`}>
                    {Math.round(cat.score)} / 100
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-800 overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.min(100, Math.max(0, cat.score))}%` }}
                    transition={{ duration: 0.8, ease: "easeOut" }}
                    className={`h-full rounded-full bg-gradient-to-r ${getBarColor(cat.score)}`}
                  />
                </div>
                <p className="text-xs text-slate-400">{cat.rationale}</p>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Strengths & Improvement Areas */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card className="bg-emerald-950/20 border-emerald-500/30">
            <CardHeader>
              <CardTitle className="text-lg text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5" />
                Key Strengths
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-3">
                {report.strengths.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-200">
                    <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card className="bg-amber-950/20 border-amber-500/30">
            <CardHeader>
              <CardTitle className="text-lg text-amber-300 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5" />
                Areas for Improvement
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-3">
                {report.areasForImprovement.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-200">
                    <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>

        {/* Question-by-Question Breakdown */}
        {report.questionBreakdown.length > 0 && (
          <Card className="bg-slate-900/60 border-slate-800">
            <CardHeader>
              <CardTitle className="text-xl text-white flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-violet-400" />
                Question-by-Question Feedback
              </CardTitle>
              <CardDescription className="text-slate-400">
                Specific critique and ideal framing tips for each question covered
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {report.questionBreakdown.map((item, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-slate-800 bg-slate-950/70 p-5 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <h4 className="font-semibold text-white text-base">
                      Q{idx + 1}. {item.question}
                    </h4>
                    <Badge
                      className={`shrink-0 ${
                        item.score >= 8
                          ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
                          : item.score >= 6
                            ? "bg-blue-500/20 text-blue-300 border-blue-500/30"
                            : "bg-amber-500/20 text-amber-300 border-amber-500/30"
                      }`}
                    >
                      Score: {item.score}/10
                    </Badge>
                  </div>

                  <p className="text-sm text-slate-400">
                    <span className="font-medium text-slate-300">Your Response: </span>
                    {item.candidateSummary}
                  </p>

                  <p className="text-sm text-slate-300">
                    <span className="font-medium text-blue-300">Feedback: </span>
                    {item.feedback}
                  </p>

                  <div className="rounded-xl bg-blue-500/10 border border-blue-500/20 p-3.5 text-sm text-blue-200 flex items-start gap-2.5">
                    <Lightbulb className="w-4 h-4 text-yellow-400 mt-0.5 shrink-0" />
                    <div>
                      <span className="font-semibold text-white">Ideal Answer Tip: </span>
                      {item.idealAnswerTip}
                    </div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Action Plan */}
        <Card className="bg-gradient-to-r from-blue-950/40 to-indigo-950/40 border-blue-500/30">
          <CardHeader>
            <CardTitle className="text-xl text-white flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-blue-400" />
              Recommended Action Plan
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ol className="space-y-3">
              {report.actionPlan.map((step, idx) => (
                <li key={idx} className="flex items-start gap-3 text-sm text-slate-200">
                  <span className="w-6 h-6 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <span className="leading-relaxed">{step}</span>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>

        {/* Full Transcript Toggle */}
        <Card className="bg-slate-900/60 border-slate-800">
          <CardHeader
            className="cursor-pointer select-none flex flex-row items-center justify-between"
            onClick={() => setShowTranscript((prev) => !prev)}
          >
            <div>
              <CardTitle className="text-lg text-white">
                Full Voice Transcript ({transcript.length} messages)
              </CardTitle>
              <CardDescription className="text-slate-400">
                Review the exact dialogue recorded during your session
              </CardDescription>
            </div>
            {showTranscript ? (
              <ChevronUp className="w-5 h-5 text-slate-400" />
            ) : (
              <ChevronDown className="w-5 h-5 text-slate-400" />
            )}
          </CardHeader>
          {showTranscript && (
            <CardContent className="space-y-3 pt-0">
              {transcript.map((msg) => (
                <div
                  key={msg.id}
                  className={`p-4 rounded-xl border ${
                    msg.role === "interviewer"
                      ? "bg-blue-950/30 border-blue-500/20"
                      : "bg-slate-800/60 border-slate-700"
                  }`}
                >
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span
                      className={`font-semibold uppercase tracking-wider ${
                        msg.role === "interviewer"
                          ? "text-blue-400"
                          : "text-emerald-400"
                      }`}
                    >
                      {msg.role === "interviewer" ? "Alex (AI Interviewer)" : "You"}
                    </span>
                    {msg.topic && (
                      <span className="text-slate-400">{msg.topic}</span>
                    )}
                  </div>
                  <p className="text-sm text-slate-200 leading-relaxed">
                    {msg.text}
                  </p>
                </div>
              ))}
            </CardContent>
          )}
        </Card>
      </div>
    </div>
  );
}
