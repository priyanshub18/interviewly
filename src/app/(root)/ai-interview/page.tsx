"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { useUser } from "@clerk/nextjs";
import { motion } from "framer-motion";
import toast from "react-hot-toast";
import {
  ArrowRight,
  Award,
  Bot,
  Briefcase,
  Building2,
  Clock,
  FileBarChart2,
  Mic,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type ExperienceLevel = "Entry" | "Mid" | "Senior" | "Lead";
type InterviewType = "Technical" | "Behavioral" | "System Design" | "Mixed";

const PRESETS: Array<{
  label: string;
  role: string;
  company: string;
  experienceLevel: ExperienceLevel;
  interviewType: InterviewType;
  techStack: string[];
  questionCount: number;
}> = [
  {
    label: "Frontend React",
    role: "Senior Frontend Engineer",
    company: "Stripe",
    experienceLevel: "Senior",
    interviewType: "Technical",
    techStack: ["React", "TypeScript", "Next.js", "Performance"],
    questionCount: 5,
  },
  {
    label: "Full-Stack",
    role: "Full-Stack Software Engineer",
    company: "Vercel",
    experienceLevel: "Mid",
    interviewType: "Mixed",
    techStack: ["TypeScript", "Node.js", "PostgreSQL", "React"],
    questionCount: 5,
  },
  {
    label: "Backend Systems",
    role: "Backend Engineer",
    company: "Google",
    experienceLevel: "Senior",
    interviewType: "System Design",
    techStack: ["Distributed Systems", "Go", "Caching", "Databases"],
    questionCount: 5,
  },
  {
    label: "Behavioral / Leadership",
    role: "Engineering Manager",
    company: "Amazon",
    experienceLevel: "Lead",
    interviewType: "Behavioral",
    techStack: ["Leadership", "Conflict Resolution", "Delivery"],
    questionCount: 5,
  },
];

const RECOMMENDATION_COLORS: Record<string, string> = {
  "Strong Hire": "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
  Hire: "bg-blue-500/20 text-blue-300 border-blue-500/40",
  "Lean Hire": "bg-amber-500/20 text-amber-300 border-amber-500/40",
  "No Hire": "bg-rose-500/20 text-rose-300 border-rose-500/40",
};

export default function AIInterviewHubPage() {
  const router = useRouter();
  const { user, isLoaded } = useUser();
  const { isAuthenticated, isLoading: isConvexAuthLoading } = useConvexAuth();

  const [role, setRole] = useState("Full-Stack Software Engineer");
  const [company, setCompany] = useState("TechCorp");
  const [experienceLevel, setExperienceLevel] =
    useState<ExperienceLevel>("Mid");
  const [interviewType, setInterviewType] = useState<InterviewType>("Mixed");
  const [techStack, setTechStack] = useState<string[]>([
    "TypeScript",
    "React",
    "Node.js",
  ]);
  const [skillInput, setSkillInput] = useState("");
  const [questionCount, setQuestionCount] = useState(5);
  const [isCreating, setIsCreating] = useState(false);

  const pastInterviews = useQuery(
    api.aiInterviews.getMyAIInterviews,
    isAuthenticated ? {} : "skip",
  );
  const createAIInterview = useMutation(api.aiInterviews.createAIInterview);
  const deleteAIInterview = useMutation(api.aiInterviews.deleteAIInterview);

  const applyPreset = (preset: (typeof PRESETS)[number]) => {
    setRole(preset.role);
    setCompany(preset.company);
    setExperienceLevel(preset.experienceLevel);
    setInterviewType(preset.interviewType);
    setTechStack(preset.techStack);
    setQuestionCount(preset.questionCount);
    toast.success(`Loaded "${preset.label}" template`);
  };

  const handleAddSkill = () => {
    const trimmed = skillInput.trim();
    if (!trimmed) return;
    if (techStack.includes(trimmed)) {
      toast.error("Skill already added");
      return;
    }
    if (techStack.length >= 12) {
      toast.error("Maximum 12 focus skills");
      return;
    }
    setTechStack((prev) => [...prev, trimmed]);
    setSkillInput("");
  };

  const handleRemoveSkill = (skill: string) => {
    setTechStack((prev) => prev.filter((s) => s !== skill));
  };

  const handleCreateInterview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLoaded || isConvexAuthLoading) {
      toast.error("Finishing sign-in sync, please try again in a moment");
      return;
    }
    if (!user) {
      toast.error("Please sign in to start an AI voice interview");
      router.push("/sign-in");
      return;
    }
    if (!isAuthenticated) {
      toast.error(
        "Session is not authenticated with Convex yet. Please refresh the page or sign in again.",
      );
      return;
    }
    if (!role.trim()) {
      toast.error("Please enter a target role");
      return;
    }

    setIsCreating(true);
    try {
      const id = await createAIInterview({
        role: role.trim(),
        company: company.trim() || "a leading tech company",
        experienceLevel,
        interviewType,
        techStack,
        questionCount,
      });
      toast.success("AI Voice Interview created!");
      router.push(`/ai-interview/${id}`);
    } catch (error) {
      console.error("Failed to create AI interview:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to create interview",
      );
      setIsCreating(false);
    }
  };

  const handleDelete = async (id: Id<"aiInterviews">) => {
    try {
      await deleteAIInterview({ id });
      toast.success("Interview deleted");
    } catch {
      toast.error("Failed to delete interview");
    }
  };

  return (
    <div className="min-h-screen bg-black text-white pt-24 pb-20 px-4 sm:px-6">
      <div className="max-w-7xl mx-auto space-y-12">
        {/* Hero Header */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center flex flex-col items-center"
        >
          <div className="inline-flex items-center gap-2.5 bg-blue-500/10 border border-blue-500/30 rounded-full px-5 py-2 mb-6">
            <Mic className="w-4 h-4 text-blue-400" />
            <span className="text-sm font-semibold text-blue-300">
              Real-Time Voice-to-Voice AI Interviewer
            </span>
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          </div>

          <h1 className="text-4xl md:text-6xl font-black tracking-tight bg-gradient-to-r from-white via-blue-300 to-cyan-400 bg-clip-text text-transparent mb-4">
            Practice Live Voice Interviews
          </h1>
          <p className="text-slate-400 text-lg max-w-2xl">
            Speak naturally with Alex, your AI Staff Interviewer. Experience
            adaptive follow-up questions in real time and receive a hiring
            committee scorecard report the moment you finish.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Create New Interview Card */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="lg:col-span-7"
          >
            <Card className="bg-slate-950/90 border-blue-500/25 shadow-2xl shadow-blue-950/20">
              <CardHeader className="border-b border-slate-800/80">
                <CardTitle className="text-2xl text-white flex items-center gap-2.5">
                  <Bot className="w-6 h-6 text-blue-400" />
                  Create Voice Mock Interview
                </CardTitle>
                <CardDescription className="text-slate-400">
                  Customize the role, bar, and tech stack — or pick a quick preset below.
                </CardDescription>

                {/* Quick Presets */}
                <div className="flex flex-wrap gap-2 pt-3">
                  {PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => applyPreset(preset)}
                      className="text-xs px-3 py-1.5 rounded-full bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30 text-blue-300 transition-colors"
                    >
                      <Sparkles className="w-3 h-3 inline mr-1" />
                      {preset.label}
                    </button>
                  ))}
                </div>
              </CardHeader>

              <CardContent className="p-6">
                <form onSubmit={handleCreateInterview} className="space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="ai-role" className="text-slate-300">
                        Target Role *
                      </Label>
                      <div className="relative">
                        <Briefcase className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                        <Input
                          id="ai-role"
                          value={role}
                          onChange={(e) => setRole(e.target.value)}
                          placeholder="e.g. Senior Frontend Engineer"
                          className="pl-9 bg-slate-900 border-slate-700 text-white"
                          required
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="ai-company" className="text-slate-300">
                        Target Company
                      </Label>
                      <div className="relative">
                        <Building2 className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                        <Input
                          id="ai-company"
                          value={company}
                          onChange={(e) => setCompany(e.target.value)}
                          placeholder="e.g. Google, Stripe, Startup"
                          className="pl-9 bg-slate-900 border-slate-700 text-white"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="text-slate-300">Experience Level</Label>
                      <Select
                        value={experienceLevel}
                        onValueChange={(v) =>
                          setExperienceLevel(v as ExperienceLevel)
                        }
                      >
                        <SelectTrigger className="bg-slate-900 border-slate-700 text-white">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="bg-slate-900 border-slate-700 text-white">
                          <SelectItem value="Entry">Entry / New Grad</SelectItem>
                          <SelectItem value="Mid">Mid-Level</SelectItem>
                          <SelectItem value="Senior">Senior</SelectItem>
                          <SelectItem value="Lead">Staff / Lead</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label className="text-slate-300">Interview Format</Label>
                      <Select
                        value={interviewType}
                        onValueChange={(v) =>
                          setInterviewType(v as InterviewType)
                        }
                      >
                        <SelectTrigger className="bg-slate-900 border-slate-700 text-white">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="bg-slate-900 border-slate-700 text-white">
                          <SelectItem value="Mixed">
                            Mixed (Technical + Behavioral)
                          </SelectItem>
                          <SelectItem value="Technical">
                            Technical Deep-Dive
                          </SelectItem>
                          <SelectItem value="System Design">
                            System Design &amp; Architecture
                          </SelectItem>
                          <SelectItem value="Behavioral">
                            Behavioral (STAR Method)
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {/* Focus Skills / Tech Stack */}
                  <div className="space-y-2.5">
                    <Label htmlFor="ai-skill" className="text-slate-300">
                      Focus Topics / Tech Stack
                    </Label>
                    <div className="flex gap-2">
                      <Input
                        id="ai-skill"
                        value={skillInput}
                        onChange={(e) => setSkillInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddSkill();
                          }
                        }}
                        placeholder="Add a skill (e.g. Kubernetes, GraphQL, STAR) and press Enter"
                        className="bg-slate-900 border-slate-700 text-white"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        onClick={handleAddSkill}
                        className="border-slate-700 text-slate-200 hover:bg-slate-800"
                      >
                        <Plus className="w-4 h-4" />
                      </Button>
                    </div>
                    {techStack.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {techStack.map((skill) => (
                          <Badge
                            key={skill}
                            className="bg-blue-600/20 text-blue-300 border border-blue-500/30 px-3 py-1 flex items-center gap-1.5"
                          >
                            {skill}
                            <button
                              type="button"
                              onClick={() => handleRemoveSkill(skill)}
                              className="hover:text-white"
                              aria-label={`Remove ${skill}`}
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Question Count Slider */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <Label className="text-slate-300">
                        Interview Length (Core Questions)
                      </Label>
                      <span className="font-bold text-blue-400">
                        {questionCount} questions (~{questionCount * 3} min)
                      </span>
                    </div>
                    <input
                      type="range"
                      min={3}
                      max={10}
                      value={questionCount}
                      onChange={(e) => setQuestionCount(Number(e.target.value))}
                      className="w-full accent-blue-500 cursor-pointer"
                    />
                    <div className="flex justify-between text-xs text-slate-500">
                      <span>3 (Quick)</span>
                      <span>6 (Standard)</span>
                      <span>10 (Full Loop)</span>
                    </div>
                  </div>

                  <Button
                    type="submit"
                    size="lg"
                    disabled={isCreating}
                    className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-semibold py-6 text-base rounded-xl shadow-lg shadow-blue-600/25"
                  >
                    {isCreating ? (
                      "Setting up Voice Studio..."
                    ) : (
                      <>
                        <Mic className="w-5 h-5 mr-2" />
                        Launch Voice Interview Studio
                        <ArrowRight className="w-5 h-5 ml-2" />
                      </>
                    )}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </motion.div>

          {/* Past AI Interviews & Reports */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="lg:col-span-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-white flex items-center gap-2">
                <FileBarChart2 className="w-5 h-5 text-cyan-400" />
                Your AI Interviews &amp; Reports
              </h2>
              <span className="text-xs text-slate-400">
                {pastInterviews?.length ?? 0} total
              </span>
            </div>

            {!pastInterviews ? (
              <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-8 text-center text-slate-400 text-sm">
                Loading your interviews...
              </div>
            ) : pastInterviews.length === 0 ? (
              <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-8 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center mx-auto">
                  <Mic className="w-6 h-6 text-blue-400" />
                </div>
                <h3 className="font-semibold text-white">No AI interviews yet</h3>
                <p className="text-sm text-slate-400">
                  Create your first voice mock interview on the left to practice
                  speaking aloud and get a detailed evaluation report.
                </p>
              </div>
            ) : (
              <div className="space-y-3 max-h-[640px] overflow-y-auto pr-1">
                {pastInterviews.map((item) => (
                  <div
                    key={item._id}
                    className="rounded-2xl border border-slate-800 hover:border-blue-500/40 bg-slate-950/90 p-5 transition-all space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="font-bold text-white text-base">
                          {item.role}
                        </h3>
                        <p className="text-xs text-slate-400 mt-0.5">
                          {item.company} • {item.experienceLevel} •{" "}
                          {item.interviewType}
                        </p>
                      </div>

                      {item.report ? (
                        <div className="text-right shrink-0">
                          <div className="text-xl font-black text-blue-400">
                            {Math.round(item.report.overallScore)}
                            <span className="text-xs text-slate-500 font-normal">
                              /100
                            </span>
                          </div>
                          <Badge
                            className={`text-[10px] ${
                              RECOMMENDATION_COLORS[item.report.recommendation] ||
                              ""
                            }`}
                          >
                            <Award className="w-2.5 h-2.5 mr-1" />
                            {item.report.recommendation}
                          </Badge>
                        </div>
                      ) : (
                        <Badge className="bg-slate-800 text-slate-300 border-slate-700 capitalize">
                          {item.status.replace("_", " ")}
                        </Badge>
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-800/80">
                      <span className="text-xs text-slate-500 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5" />
                        {new Date(item.createdAt).toLocaleDateString()} •{" "}
                        {Math.floor(item.durationSeconds / 60)}m{" "}
                        {item.durationSeconds % 60}s
                      </span>

                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDelete(item._id)}
                          className="text-slate-500 hover:text-rose-400 h-8 w-8 p-0"
                          title="Delete interview"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                        <Button
                          size="sm"
                          onClick={() =>
                            router.push(`/ai-interview/${item._id}`)
                          }
                          className="bg-blue-600 hover:bg-blue-700 text-white h-8 text-xs"
                        >
                          {item.status === "completed" && item.report
                            ? "View Report"
                            : "Enter Studio"}
                          <ArrowRight className="w-3.5 h-3.5 ml-1" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        </div>
      </div>
    </div>
  );
}
