"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import {
  CheckCircle2,
  Code,
  User,
  Briefcase,
  ChevronLeft,
  ChevronRight,
  Loader2,
  AlertCircle,
  Clock,
  Target,
  Sparkles,
  Plus,
  X,
  Copy,
  Calendar,
  Zap,
  Building2,
  Trash2,
  FileText,
} from "lucide-react";

interface StepConfig {
  id: number;
  title: string;
  description: string;
  icon: React.ComponentType<{ size?: number | string; className?: string }>;
}

interface TimelineProps {
  currentStep: number;
  setCurrentStep: (step: number) => void;
  prevStep: () => void;
  nextStep: () => void;
  isLoading: boolean;
  getButtonText: () => string;
  jobTitle: string;
  setJobTitle: (val: string) => void;
  companyName: string;
  setCompanyName: (val: string) => void;
  jobLevel: string;
  setJobLevel: (val: string) => void;
  userSkills: string[];
  setUserSkills: (val: string[]) => void;
  newSkill: string;
  setNewSkill: (val: string) => void;
  addUserSkill: (rawInput?: string) => void;
  steps: StepConfig[];
  getSkillIcon: (skill: string) => React.ReactNode;
  newRequiredSkill: string;
  setNewRequiredSkill: (val: string) => void;
  addRequiredSkill: (rawInput?: string) => void;
  requiredSkills: string[];
  setRequiredSkills: (val: string[]) => void;
  skillsToImprove: string[];
  hoursPerDay: number;
  prepDays: number;
  setPrepDays: (val: number) => void;
  setHoursPerDay: (val: number) => void;
  customPrompt: string;
  setCustomPrompt: (val: string) => void;
}

const ROLE_PRESETS: Array<{
  title: string;
  suggestedSkills: string[];
  suggestedRequired: string[];
}> = [
  {
    title: "Frontend Developer",
    suggestedSkills: [
      "JavaScript",
      "TypeScript",
      "React",
      "Next.js",
      "HTML/CSS",
      "Tailwind CSS",
      "Redux",
      "REST APIs",
      "Git",
    ],
    suggestedRequired: [
      "React",
      "TypeScript",
      "Next.js",
      "State Management",
      "Web Performance",
      "Testing (Jest/RTL)",
      "Frontend System Design",
      "Accessibility",
    ],
  },
  {
    title: "Backend Engineer",
    suggestedSkills: [
      "Node.js",
      "Python",
      "Java",
      "Go",
      "SQL",
      "PostgreSQL",
      "MongoDB",
      "REST APIs",
      "Docker",
      "Git",
    ],
    suggestedRequired: [
      "Node.js",
      "PostgreSQL",
      "Redis",
      "System Design",
      "Microservices",
      "Docker & Kubernetes",
      "Data Structures & Algorithms",
      "API Security",
    ],
  },
  {
    title: "Full Stack Engineer",
    suggestedSkills: [
      "JavaScript",
      "TypeScript",
      "React",
      "Node.js",
      "Next.js",
      "SQL",
      "MongoDB",
      "Git",
      "Docker",
    ],
    suggestedRequired: [
      "TypeScript",
      "React",
      "Node.js",
      "PostgreSQL",
      "System Design",
      "Data Structures & Algorithms",
      "CI/CD & Cloud",
      "Testing",
    ],
  },
  {
    title: "Software Engineer (DSA)",
    suggestedSkills: [
      "C++",
      "Java",
      "Python",
      "JavaScript",
      "Arrays & Strings",
      "Trees & Graphs",
      "SQL",
      "Git",
    ],
    suggestedRequired: [
      "Data Structures & Algorithms",
      "Dynamic Programming",
      "Graphs & Trees",
      "System Design",
      "Object-Oriented Design",
      "Concurrency",
      "Behavioral (STAR)",
    ],
  },
  {
    title: "Data Scientist",
    suggestedSkills: [
      "Python",
      "SQL",
      "Pandas",
      "NumPy",
      "Scikit-Learn",
      "Statistics",
      "Data Visualization",
    ],
    suggestedRequired: [
      "Python",
      "SQL",
      "Machine Learning",
      "Deep Learning",
      "Statistics & Probability",
      "A/B Testing",
      "Feature Engineering",
      "ML System Design",
    ],
  },
  {
    title: "DevOps / Cloud Engineer",
    suggestedSkills: [
      "Linux",
      "Docker",
      "Git",
      "AWS",
      "CI/CD",
      "Bash",
      "Python",
      "Networking",
    ],
    suggestedRequired: [
      "AWS / GCP",
      "Kubernetes",
      "Terraform",
      "Docker",
      "CI/CD Pipelines",
      "Monitoring & Observability",
      "Security & IAM",
      "Networking",
    ],
  },
];

const POPULAR_COMPANIES = [
  "Google",
  "Amazon",
  "Microsoft",
  "Meta",
  "Stripe",
  "Startup",
];

const SCHEDULE_PRESETS = [
  { label: "3-Day Sprint", days: 3, hours: 4, desc: "High-intensity cram" },
  { label: "7-Day Focused", days: 7, hours: 2, desc: "Balanced 1-week plan" },
  { label: "14-Day Deep Dive", days: 14, hours: 2, desc: "Thorough coverage" },
  { label: "30-Day Mastery", days: 30, hours: 2, desc: "Full prep runway" },
];

const DEFAULT_SKILLS = [
  "JavaScript",
  "TypeScript",
  "React",
  "Node.js",
  "Python",
  "SQL",
  "Git",
  "Docker",
  "AWS",
  "System Design",
  "Data Structures & Algorithms",
  "Testing",
];

export const Timeline: React.FC<TimelineProps> = ({
  currentStep,
  setCurrentStep,
  prevStep,
  nextStep,
  isLoading,
  getButtonText,
  jobTitle,
  setJobTitle,
  companyName,
  setCompanyName,
  jobLevel,
  setJobLevel,
  userSkills,
  setUserSkills,
  newSkill,
  setNewSkill,
  addUserSkill,
  steps,
  getSkillIcon,
  newRequiredSkill,
  setNewRequiredSkill,
  addRequiredSkill,
  requiredSkills,
  setRequiredSkills,
  skillsToImprove,
  hoursPerDay,
  prepDays,
  setPrepDays,
  setHoursPerDay,
  customPrompt,
  setCustomPrompt,
}) => {
  const matchedPreset = ROLE_PRESETS.find((preset) =>
    jobTitle.toLowerCase().includes(preset.title.split(" ")[0].toLowerCase()),
  );

  const suggestedUserSkills = matchedPreset?.suggestedSkills ?? DEFAULT_SKILLS;
  const suggestedRequiredSkills =
    matchedPreset?.suggestedRequired ?? DEFAULT_SKILLS;

  const matchedSkillsCount = requiredSkills.filter((skill) =>
    userSkills.some((u) => u.toLowerCase() === skill.toLowerCase()),
  ).length;

  const readinessPercent =
    requiredSkills.length > 0
      ? Math.round((matchedSkillsCount / requiredSkills.length) * 100)
      : 0;

  const totalHours = prepDays * hoursPerDay;
  const targetDate = new Date(
    Date.now() + prepDays * 24 * 60 * 60 * 1000,
  ).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  const copyUserSkillsToRequired = () => {
    const merged = Array.from(new Set([...requiredSkills, ...userSkills]));
    setRequiredSkills(merged);
  };

  return (
    <div className="max-w-4xl mx-auto">
      <motion.div
        key="prep-form"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -12 }}
        transition={{ duration: 0.25 }}
        className="space-y-6"
      >
        {/* Interactive Progress Stepper */}
        <Card className="bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800 shadow-sm">
          <CardContent className="p-5 sm:p-6">
            <div className="relative">
              <div className="hidden sm:block absolute top-5 left-10 right-10 h-0.5 bg-gray-200 dark:bg-gray-800">
                <motion.div
                  className="h-full bg-gradient-to-r from-blue-600 to-indigo-500"
                  initial={false}
                  animate={{
                    width: `${((currentStep - 1) / (steps.length - 1)) * 100}%`,
                  }}
                  transition={{ duration: 0.35 }}
                />
              </div>

              <div className="grid grid-cols-4 gap-2 relative z-10">
                {steps.map((step) => {
                  const isCompleted = currentStep > step.id;
                  const isActive = currentStep === step.id;
                  const StepIcon = step.icon;

                  return (
                    <button
                      key={step.id}
                      type="button"
                      onClick={() => {
                        if (step.id < currentStep) {
                          setCurrentStep(step.id);
                        } else if (step.id === 2 && jobTitle.trim()) {
                          setCurrentStep(2);
                        } else if (
                          step.id === 3 &&
                          jobTitle.trim() &&
                          userSkills.length > 0
                        ) {
                          setCurrentStep(3);
                        } else if (
                          step.id === 4 &&
                          jobTitle.trim() &&
                          userSkills.length > 0 &&
                          requiredSkills.length > 0
                        ) {
                          setCurrentStep(4);
                        }
                      }}
                      className="flex flex-col items-center group focus:outline-none"
                    >
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all duration-200 ${
                          isCompleted
                            ? "bg-blue-600 border-blue-600 text-white"
                            : isActive
                              ? "bg-blue-600 border-blue-600 text-white shadow-md shadow-blue-500/30 ring-4 ring-blue-100 dark:ring-blue-900/40"
                              : "bg-white dark:bg-gray-900 border-gray-300 dark:border-gray-700 text-gray-500 dark:text-gray-400 group-hover:border-blue-400"
                        }`}
                      >
                        {isCompleted ? (
                          <CheckCircle2 size={18} />
                        ) : (
                          <StepIcon size={18} />
                        )}
                      </div>
                      <span
                        className={`text-xs mt-2 font-semibold text-center ${
                          isActive
                            ? "text-blue-600 dark:text-blue-400"
                            : isCompleted
                              ? "text-gray-800 dark:text-gray-200"
                              : "text-gray-500 dark:text-gray-400"
                        }`}
                      >
                        {step.title}
                      </span>
                      <span className="hidden md:block text-[11px] text-gray-400 dark:text-gray-500 text-center">
                        {step.description}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Step Content */}
        <AnimatePresence mode="wait">
          {currentStep === 1 && (
            <motion.div
              key="step1"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.2 }}
            >
              <Card className="bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800 shadow-sm">
                <CardHeader className="border-b border-gray-100 dark:border-gray-800 pb-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 bg-blue-100 dark:bg-blue-900/30 rounded-xl">
                      <Briefcase className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                    </div>
                    <div>
                      <CardTitle className="text-xl font-bold text-gray-900 dark:text-white">
                        Target Role & Company
                      </CardTitle>
                      <CardDescription className="text-gray-500 dark:text-gray-400">
                        Tell us what position you&apos;re interviewing for so we
                        can tailor topics and depth
                      </CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="p-6 space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="space-y-2">
                      <Label
                        htmlFor="title"
                        className="text-gray-700 dark:text-gray-300 font-medium"
                      >
                        Job Title <span className="text-red-500">*</span>
                      </Label>
                      <Input
                        id="title"
                        value={jobTitle}
                        onChange={(e) => setJobTitle(e.target.value)}
                        placeholder="e.g., Senior Frontend Developer"
                        className="bg-gray-50 dark:bg-gray-800/80 border-gray-300 dark:border-gray-700"
                        required
                      />
                    </div>

                    <div className="space-y-2">
                      <Label
                        htmlFor="level"
                        className="text-gray-700 dark:text-gray-300 font-medium"
                      >
                        Experience Level <span className="text-red-500">*</span>
                      </Label>
                      <Select value={jobLevel} onValueChange={setJobLevel}>
                        <SelectTrigger className="bg-gray-50 dark:bg-gray-800/80 border-gray-300 dark:border-gray-700">
                          <SelectValue placeholder="Select experience level" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Intern / Entry">
                            Intern / Entry-Level
                          </SelectItem>
                          <SelectItem value="Junior">Junior</SelectItem>
                          <SelectItem value="Mid-Level">Mid-Level</SelectItem>
                          <SelectItem value="Senior">Senior</SelectItem>
                          <SelectItem value="Staff / Lead">
                            Staff / Lead
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2 md:col-span-2">
                      <Label
                        htmlFor="company"
                        className="text-gray-700 dark:text-gray-300 font-medium"
                      >
                        Target Company{" "}
                        <span className="text-xs text-gray-400 font-normal">
                          (optional)
                        </span>
                      </Label>
                      <Input
                        id="company"
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        placeholder="e.g., Google, Stripe, or leave blank for general prep"
                        className="bg-gray-50 dark:bg-gray-800/80 border-gray-300 dark:border-gray-700"
                      />
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <span className="text-xs text-gray-400 flex items-center gap-1">
                          <Building2 size={12} /> Quick pick:
                        </span>
                        {POPULAR_COMPANIES.map((company) => (
                          <button
                            key={company}
                            type="button"
                            onClick={() => setCompanyName(company)}
                            className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
                              companyName === company
                                ? "bg-blue-100 dark:bg-blue-900/40 border-blue-400 text-blue-700 dark:text-blue-300"
                                : "bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                            }`}
                          >
                            {company}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Quick Role Presets */}
                  <div className="pt-2 border-t border-gray-100 dark:border-gray-800">
                    <Label className="text-gray-700 dark:text-gray-300 font-medium mb-3 flex items-center gap-1.5">
                      <Zap size={14} className="text-amber-500" />
                      Quick Role Templates
                    </Label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {ROLE_PRESETS.map((preset) => (
                        <button
                          key={preset.title}
                          type="button"
                          onClick={() => {
                            setJobTitle(preset.title);
                            if (!jobLevel) setJobLevel("Mid-Level");
                          }}
                          className={`px-3.5 py-2.5 rounded-xl text-sm font-medium text-left transition-all border ${
                            jobTitle === preset.title
                              ? "bg-blue-50 dark:bg-blue-900/30 border-blue-500 text-blue-700 dark:text-blue-300 shadow-sm"
                              : "bg-gray-50 dark:bg-gray-800/70 border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:border-blue-300 dark:hover:border-blue-700"
                          }`}
                        >
                          {preset.title}
                        </button>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}

          {currentStep === 2 && (
            <motion.div
              key="step2"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.2 }}
            >
              <Card className="bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800 shadow-sm">
                <CardHeader className="border-b border-gray-100 dark:border-gray-800 pb-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 bg-blue-100 dark:bg-blue-900/30 rounded-xl">
                      <User className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                    </div>
                    <div>
                      <CardTitle className="text-xl font-bold text-gray-900 dark:text-white">
                        Your Current Skills
                      </CardTitle>
                      <CardDescription className="text-gray-500 dark:text-gray-400">
                        Add what you already know — tip: separate multiple
                        skills with commas and press Enter
                      </CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="p-6 space-y-6">
                  <div>
                    <Label className="text-gray-700 dark:text-gray-300 font-medium mb-2 block">
                      Add Skills
                    </Label>
                    <div className="flex gap-2.5">
                      <Input
                        value={newSkill}
                        onChange={(e) => setNewSkill(e.target.value)}
                        placeholder="e.g. React, TypeScript, Node.js, Git"
                        className="bg-gray-50 dark:bg-gray-800/80 border-gray-300 dark:border-gray-700"
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            addUserSkill();
                          }
                        }}
                      />
                      <Button
                        type="button"
                        onClick={() => addUserSkill()}
                        className="bg-blue-600 hover:bg-blue-700 text-white px-5 shrink-0"
                      >
                        <Plus size={16} className="mr-1" /> Add
                      </Button>
                    </div>
                  </div>

                  {/* Selected user skills */}
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 flex items-center gap-2">
                        Added Skills
                        <span className="bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded-full text-xs">
                          {userSkills.length}
                        </span>
                      </h3>
                      {userSkills.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setUserSkills([])}
                          className="text-xs text-gray-400 hover:text-red-500 flex items-center gap-1 transition-colors"
                        >
                          <Trash2 size={12} /> Clear all
                        </button>
                      )}
                    </div>

                    {userSkills.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-gray-300 dark:border-gray-700 p-6 text-center">
                        <Code
                          size={32}
                          className="mx-auto text-gray-400 mb-2"
                        />
                        <p className="text-sm text-gray-500 dark:text-gray-400">
                          No skills added yet. Type above or pick from suggested
                          skills below.
                        </p>
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {userSkills.map((skill) => (
                          <span
                            key={skill}
                            className="bg-blue-50 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 px-3 py-1.5 rounded-lg text-sm font-medium inline-flex items-center gap-1.5"
                          >
                            {getSkillIcon(skill)}
                            {skill}
                            <button
                              type="button"
                              onClick={() =>
                                setUserSkills(
                                  userSkills.filter((s) => s !== skill),
                                )
                              }
                              className="ml-1 text-blue-400 hover:text-blue-700 dark:hover:text-blue-200"
                              aria-label={`Remove ${skill}`}
                            >
                              <X size={14} />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Role-aware skill suggestions */}
                  <div className="pt-2 border-t border-gray-100 dark:border-gray-800">
                    <h3 className="text-sm font-medium text-gray-600 dark:text-gray-400 mb-3">
                      Suggested for {jobTitle || "this role"} (click to add)
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {suggestedUserSkills
                        .filter(
                          (skill) =>
                            !userSkills.some(
                              (u) => u.toLowerCase() === skill.toLowerCase(),
                            ),
                        )
                        .map((skill) => (
                          <button
                            key={skill}
                            type="button"
                            onClick={() =>
                              setUserSkills([...userSkills, skill])
                            }
                            className="bg-gray-100 dark:bg-gray-800 hover:bg-blue-50 dark:hover:bg-blue-900/30 text-gray-700 dark:text-gray-300 hover:text-blue-700 dark:hover:text-blue-300 px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1 border border-gray-200 dark:border-gray-700 transition-colors"
                          >
                            <Plus size={13} />
                            {skill}
                          </button>
                        ))}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}

          {currentStep === 3 && (
            <motion.div
              key="step3"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.2 }}
            >
              <Card className="bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800 shadow-sm">
                <CardHeader className="border-b border-gray-100 dark:border-gray-800 pb-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="p-2.5 bg-purple-100 dark:bg-purple-900/30 rounded-xl">
                        <Target className="h-5 w-5 text-purple-600 dark:text-purple-400" />
                      </div>
                      <div>
                        <CardTitle className="text-xl font-bold text-gray-900 dark:text-white">
                          Required Job Skills
                        </CardTitle>
                        <CardDescription className="text-gray-500 dark:text-gray-400">
                          Paste comma-separated skills from the job description
                          or pick below
                        </CardDescription>
                      </div>
                    </div>

                    {userSkills.length > 0 && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={copyUserSkillsToRequired}
                        className="text-xs"
                      >
                        <Copy size={13} className="mr-1.5" />
                        Include My Skills
                      </Button>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="p-6 space-y-6">
                  <div>
                    <Label className="text-gray-700 dark:text-gray-300 font-medium mb-2 block">
                      Add Required Skills
                    </Label>
                    <div className="flex gap-2.5">
                      <Input
                        value={newRequiredSkill}
                        onChange={(e) => setNewRequiredSkill(e.target.value)}
                        placeholder="e.g. System Design, GraphQL, Kubernetes, Testing"
                        className="bg-gray-50 dark:bg-gray-800/80 border-gray-300 dark:border-gray-700"
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            addRequiredSkill();
                          }
                        }}
                      />
                      <Button
                        type="button"
                        onClick={() => addRequiredSkill()}
                        className="bg-blue-600 hover:bg-blue-700 text-white px-5 shrink-0"
                      >
                        <Plus size={16} className="mr-1" /> Add
                      </Button>
                    </div>
                  </div>

                  {/* Required skills list */}
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 flex items-center gap-2">
                        Job Requirements
                        <span className="bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300 px-2 py-0.5 rounded-full text-xs">
                          {requiredSkills.length}
                        </span>
                      </h3>
                      {requiredSkills.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setRequiredSkills([])}
                          className="text-xs text-gray-400 hover:text-red-500 flex items-center gap-1 transition-colors"
                        >
                          <Trash2 size={12} /> Clear all
                        </button>
                      )}
                    </div>

                    {requiredSkills.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-gray-300 dark:border-gray-700 p-6 text-center">
                        <Target
                          size={32}
                          className="mx-auto text-gray-400 mb-2"
                        />
                        <p className="text-sm text-gray-500 dark:text-gray-400">
                          Add the skills tested in the interview so we can
                          prioritize your gaps.
                        </p>
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {requiredSkills.map((skill) => {
                          const alreadyHas = userSkills.some(
                            (u) => u.toLowerCase() === skill.toLowerCase(),
                          );
                          return (
                            <span
                              key={skill}
                              className={`px-3 py-1.5 rounded-lg text-sm font-medium inline-flex items-center gap-1.5 border ${
                                alreadyHas
                                  ? "bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300"
                                  : "bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300"
                              }`}
                            >
                              {getSkillIcon(skill)}
                              {skill}
                              <button
                                type="button"
                                onClick={() =>
                                  setRequiredSkills(
                                    requiredSkills.filter((s) => s !== skill),
                                  )
                                }
                                className="ml-1 opacity-70 hover:opacity-100"
                                aria-label={`Remove ${skill}`}
                              >
                                <X size={14} />
                              </button>
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Role-aware required skill suggestions */}
                  <div className="pt-2 border-t border-gray-100 dark:border-gray-800">
                    <h3 className="text-sm font-medium text-gray-600 dark:text-gray-400 mb-3">
                      Common Requirements for {jobTitle || "this role"}
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {suggestedRequiredSkills
                        .filter(
                          (skill) =>
                            !requiredSkills.some(
                              (r) => r.toLowerCase() === skill.toLowerCase(),
                            ),
                        )
                        .map((skill) => (
                          <button
                            key={skill}
                            type="button"
                            onClick={() =>
                              setRequiredSkills([...requiredSkills, skill])
                            }
                            className="bg-gray-100 dark:bg-gray-800 hover:bg-purple-50 dark:hover:bg-purple-900/30 text-gray-700 dark:text-gray-300 hover:text-purple-700 dark:hover:text-purple-300 px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1 border border-gray-200 dark:border-gray-700 transition-colors"
                          >
                            <Plus size={13} />
                            {skill}
                          </button>
                        ))}
                    </div>
                  </div>

                  {/* Live Skills Gap Analysis */}
                  {requiredSkills.length > 0 && (
                    <div className="bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700 rounded-xl p-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-semibold text-gray-800 dark:text-gray-200 flex items-center gap-2">
                          <AlertCircle size={16} className="text-amber-500" />
                          Skills Readiness Analysis
                        </h3>
                        <span className="text-sm font-bold text-blue-600 dark:text-blue-400">
                          {readinessPercent}% match ({matchedSkillsCount}/
                          {requiredSkills.length})
                        </span>
                      </div>

                      <div className="h-2 w-full bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-emerald-500 to-blue-500 rounded-full transition-all duration-300"
                          style={{ width: `${readinessPercent}%` }}
                        />
                      </div>

                      {skillsToImprove.length === 0 ? (
                        <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1.5">
                          <CheckCircle2 size={14} />
                          You already cover all required skills! We&apos;ll
                          create a targeted revision &amp; mock-interview plan.
                        </p>
                      ) : (
                        <p className="text-xs text-gray-600 dark:text-gray-400">
                          <span className="font-semibold text-amber-600 dark:text-amber-400">
                            Priority gaps ({skillsToImprove.length}):
                          </span>{" "}
                          {skillsToImprove.join(", ")}
                        </p>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          )}

          {currentStep === 4 && (
            <motion.div
              key="step4"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.2 }}
            >
              <Card className="bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800 shadow-sm">
                <CardHeader className="border-b border-gray-100 dark:border-gray-800 pb-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 bg-blue-100 dark:bg-blue-900/30 rounded-xl">
                      <Clock className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                    </div>
                    <div>
                      <CardTitle className="text-xl font-bold text-gray-900 dark:text-white">
                        Study Schedule &amp; Review
                      </CardTitle>
                      <CardDescription className="text-gray-500 dark:text-gray-400">
                        Pick your preparation window and review your plan setup
                      </CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="p-6 space-y-6">
                  {/* Schedule Presets */}
                  <div>
                    <Label className="text-gray-700 dark:text-gray-300 font-medium mb-2.5 block">
                      Quick Presets
                    </Label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {SCHEDULE_PRESETS.map((preset) => {
                        const selected =
                          prepDays === preset.days &&
                          hoursPerDay === preset.hours;
                        return (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => {
                              setPrepDays(preset.days);
                              setHoursPerDay(preset.hours);
                            }}
                            className={`p-3 rounded-xl border text-left transition-all ${
                              selected
                                ? "bg-blue-50 dark:bg-blue-900/30 border-blue-500 shadow-sm"
                                : "bg-gray-50 dark:bg-gray-800/70 border-gray-200 dark:border-gray-700 hover:border-blue-300"
                            }`}
                          >
                            <div className="text-sm font-semibold text-gray-900 dark:text-white">
                              {preset.label}
                            </div>
                            <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                              {preset.days}d · {preset.hours}h/day
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Sliders + Numeric Inputs */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-3 p-4 rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700">
                      <div className="flex items-center justify-between">
                        <Label
                          htmlFor="days"
                          className="text-gray-700 dark:text-gray-300 font-medium"
                        >
                          Days until interview
                        </Label>
                        <span className="text-sm font-bold text-blue-600 dark:text-blue-400">
                          {prepDays} {prepDays === 1 ? "day" : "days"}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={1}
                        max={30}
                        value={Math.min(30, Math.max(1, prepDays))}
                        onChange={(e) => setPrepDays(Number(e.target.value))}
                        className="w-full accent-blue-600 cursor-pointer"
                      />
                      <Input
                        id="days"
                        type="number"
                        min={1}
                        max={60}
                        value={prepDays}
                        onChange={(e) => {
                          const val = parseInt(e.target.value, 10);
                          if (!Number.isNaN(val)) {
                            setPrepDays(Math.min(60, Math.max(1, val)));
                          }
                        }}
                        className="bg-white dark:bg-gray-900 border-gray-300 dark:border-gray-700"
                      />
                    </div>

                    <div className="space-y-3 p-4 rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700">
                      <div className="flex items-center justify-between">
                        <Label
                          htmlFor="hours"
                          className="text-gray-700 dark:text-gray-300 font-medium"
                        >
                          Study hours per day
                        </Label>
                        <span className="text-sm font-bold text-blue-600 dark:text-blue-400">
                          {hoursPerDay} {hoursPerDay === 1 ? "hour" : "hours"}
                          /day
                        </span>
                      </div>
                      <input
                        type="range"
                        min={1}
                        max={10}
                        step={0.5}
                        value={Math.min(10, Math.max(1, hoursPerDay))}
                        onChange={(e) => setHoursPerDay(Number(e.target.value))}
                        className="w-full accent-blue-600 cursor-pointer"
                      />
                      <Input
                        id="hours"
                        type="number"
                        min={0.5}
                        max={12}
                        step={0.5}
                        value={hoursPerDay}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          if (!Number.isNaN(val)) {
                            setHoursPerDay(Math.min(12, Math.max(0.5, val)));
                          }
                        }}
                        className="bg-white dark:bg-gray-900 border-gray-300 dark:border-gray-700"
                      />
                    </div>
                  </div>

                  {/* Detailed Custom Prompt (In-Depth Instructions) */}
                  <div className="space-y-3 p-4 rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700">
                    <div className="flex items-center justify-between gap-2">
                      <Label
                        htmlFor="custom-prompt"
                        className="text-gray-800 dark:text-gray-200 font-semibold flex items-center gap-2"
                      >
                        <FileText size={15} className="text-blue-500" />
                        Detailed Prompt &amp; Interview Context
                        <span className="text-xs font-normal text-gray-400">
                          (optional, recommended for in-depth plans)
                        </span>
                      </Label>
                      <span className="text-[11px] text-gray-400">
                        {customPrompt.length}/4000
                      </span>
                    </div>

                    <Textarea
                      id="custom-prompt"
                      rows={5}
                      maxLength={4000}
                      value={customPrompt}
                      onChange={(e) => setCustomPrompt(e.target.value)}
                      placeholder="Write a detailed prompt or paste the job description... e.g. 'I have 3 rounds: Round 1 DSA (graphs, DP, sliding window), Round 2 React/TypeScript machine coding, Round 3 System Design (caching, queues). I struggle with DP and concurrency—give me specific problem patterns and hands-on daily exercises.'"
                      className="bg-white dark:bg-gray-900 border-gray-300 dark:border-gray-700 text-sm leading-relaxed"
                    />

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] text-gray-500 dark:text-gray-400">
                        Prompt starters:
                      </span>
                      {[
                        {
                          label: "DSA + Timed Mocks",
                          text: "Focus heavily on LeetCode Medium/Hard patterns (Sliding Window, Trees, Graphs, Dynamic Programming). Include 2-3 specific problem types each day plus timed mock sessions on the final days.",
                        },
                        {
                          label: "System Design Deep Dive",
                          text: "Go deep on distributed system design (load balancing, caching, sharding, message queues, consistency tradeoffs) and walk through concrete case studies like Rate Limiter, URL Shortener, and Chat System.",
                        },
                        {
                          label: "Machine Coding + UI",
                          text: "Focus on practical machine coding rounds (building reusable components, state management, debouncing, performance optimization, accessibility) with real coding exercises every day.",
                        },
                        {
                          label: "Full-Loop (Tech + Behavioral)",
                          text: "Balance coding fundamentals, architecture discussions, and STAR behavioral stories (leadership, conflict resolution, project deep dives) leading up to a full mock interview loop.",
                        },
                      ].map((starter) => (
                        <button
                          key={starter.label}
                          type="button"
                          onClick={() =>
                            setCustomPrompt(
                              customPrompt.trim()
                                ? `${customPrompt.trim()}\n${starter.text}`
                                : starter.text,
                            )
                          }
                          className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-white dark:bg-gray-900 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 hover:bg-blue-50 dark:hover:bg-blue-900/30 transition-colors"
                        >
                          + {starter.label}
                        </button>
                      ))}
                      {customPrompt.trim() && (
                        <button
                          type="button"
                          onClick={() => setCustomPrompt("")}
                          className="ml-auto text-[11px] text-gray-400 hover:text-red-500 transition-colors"
                        >
                          Clear prompt
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Pre-generation Plan Summary */}
                  <div className="rounded-xl bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-950/40 dark:to-indigo-950/30 border border-blue-200 dark:border-blue-800/70 p-5 space-y-3">
                    <div className="flex items-center gap-2 text-blue-800 dark:text-blue-200 font-semibold text-sm">
                      <Sparkles size={16} className="text-blue-600" />
                      Plan Blueprint Summary
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                      <div className="bg-white/80 dark:bg-gray-900/60 rounded-lg p-3 border border-blue-100 dark:border-blue-900/50">
                        <div className="text-gray-500 dark:text-gray-400">
                          Target Role
                        </div>
                        <div className="font-semibold text-gray-900 dark:text-white mt-0.5 truncate">
                          {jobTitle || "Not set"}
                        </div>
                      </div>
                      <div className="bg-white/80 dark:bg-gray-900/60 rounded-lg p-3 border border-blue-100 dark:border-blue-900/50">
                        <div className="text-gray-500 dark:text-gray-400">
                          Total Study Time
                        </div>
                        <div className="font-semibold text-gray-900 dark:text-white mt-0.5">
                          {totalHours} hrs ({prepDays}d)
                        </div>
                      </div>
                      <div className="bg-white/80 dark:bg-gray-900/60 rounded-lg p-3 border border-blue-100 dark:border-blue-900/50">
                        <div className="text-gray-500 dark:text-gray-400 flex items-center gap-1">
                          <Calendar size={11} /> Target Date
                        </div>
                        <div className="font-semibold text-gray-900 dark:text-white mt-0.5">
                          {targetDate}
                        </div>
                      </div>
                      <div className="bg-white/80 dark:bg-gray-900/60 rounded-lg p-3 border border-blue-100 dark:border-blue-900/50">
                        <div className="text-gray-500 dark:text-gray-400">
                          Priority Gaps
                        </div>
                        <div className="font-semibold text-gray-900 dark:text-white mt-0.5">
                          {skillsToImprove.length > 0
                            ? `${skillsToImprove.length} to learn`
                            : "Revision & Mocks"}
                        </div>
                      </div>
                    </div>
                    {skillsToImprove.length > 0 && (
                      <p className="text-xs text-blue-700 dark:text-blue-300">
                        <span className="font-semibold">Focus areas:</span>{" "}
                        {skillsToImprove.join(", ")}
                      </p>
                    )}
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Navigation Buttons */}
        <div className="flex items-center justify-between pt-2">
          {currentStep > 1 ? (
            <Button
              type="button"
              onClick={prevStep}
              variant="outline"
              disabled={isLoading}
              className="px-5"
            >
              <ChevronLeft className="h-4 w-4 mr-1.5" />
              Back
            </Button>
          ) : (
            <div />
          )}

          <Button
            type="button"
            onClick={nextStep}
            disabled={isLoading}
            className="px-7 bg-blue-600 hover:bg-blue-700 text-white shadow-sm"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Generating &amp; Saving...
              </>
            ) : currentStep === steps.length ? (
              <>
                <Sparkles className="h-4 w-4 mr-2" />
                {getButtonText()}
              </>
            ) : (
              <>
                {getButtonText()}
                <ChevronRight className="h-4 w-4 ml-1.5" />
              </>
            )}
          </Button>
        </div>
      </motion.div>
    </div>
  );
};
