"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronRight,
  BookOpen,
  Timer,
  CheckCircle2,
  XCircle,
  Sparkles,
  Zap,
  Clock,
  AlertCircle,
  ArrowLeft,
  Trophy,
  SlidersHorizontal,
  Layers,
  Flame,
  Gauge,
} from "lucide-react";
import toast from "react-hot-toast";
import QuizLoader from "./_components/QuizLoader";
import axios from "axios";
import { Button } from "@/components/ui/button";
import { useUser } from "@clerk/nextjs";
import { useMutation } from "convex/react";
import { api } from "../../../../../convex/_generated/api";
import { useSavingToast } from "./_components/useSavingToast";
import { useRouter } from "next/navigation";
import ResultsScreen from "./_components/ResultsScreen";

const POPULAR_TOPICS = [
  "JavaScript Promises & Async",
  "React Hooks & Rendering",
  "Data Structures & Algorithms",
  "System Design Basics",
  "TypeScript Types & Generics",
  "SQL & Database Indexing",
  "Node.js Event Loop",
  "Docker & Kubernetes",
];

const QUESTION_COUNT_PRESETS = [5, 8, 10, 15, 20];

function getTimeLimitForDifficulty(difficulty: string): number {
  if (difficulty === "easy") return 15;
  if (difficulty === "hard") return 35;
  return 25;
}

export default function QuizUI() {
  const { user } = useUser();
  const router = useRouter();
  const [quizConfig, setQuizConfig] = useState({
    topic: "",
    difficulty: "medium",
    questionType: "multiple-choice",
    numberOfQuestions: 5,
    timePerQuestion: 25,
    description: "",
  });
  const [quizStarted, setQuizStarted] = useState(false);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [timeLeft, setTimeLeft] = useState(25);
  const [isSaving, setIsSaving] = useState(false);
  const [quizFinished, setQuizFinished] = useState(false);
  const [quizResults, setQuizResults] = useState<{
    score: number;
    totalTime: number;
    questionTimes: number[];
    answers: Array<{
      questionIndex: number;
      selectedAnswer: number | null;
      isCorrect: boolean;
      timeTaken: number;
    } | null>;
  }>({
    score: 0,
    totalTime: 0,
    questionTimes: [],
    answers: [],
  });
  const [isLoading, setIsLoading] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const questionStartTimeRef = useRef<number>(Date.now());
  const [demoQuestions, setDemoQuestions] = useState<
    Array<{ question: string; options: string[]; correct: number }>
  >([]);

  const addToDB = useMutation(api.quizzes.saveQuizRecord);
  const { startSaving, endSaving } = useSavingToast();

  const maxQuestionTime = getTimeLimitForDifficulty(quizConfig.difficulty);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const saveQuizToDB = async () => {
    try {
      setIsSaving(true);
      startSaving();
      const correctAnswers = quizResults.answers.filter(
        (ans) => ans && ans.isCorrect,
      ).length;
      const incorrectAnswers = quizResults.answers.filter(
        (ans) => ans && !ans.isCorrect,
      ).length;
      const skippedAnswers = quizResults.answers.filter(
        (ans) => ans === null,
      ).length;

      const scorePercentage = Math.round(
        (correctAnswers / Math.max(1, demoQuestions.length)) * 100,
      );
      const totalTimeFormatted = formatTime(quizResults.totalTime);

      let badges: string[] = [];

      if (scorePercentage >= 90) badges.push("Expert");
      else if (scorePercentage >= 75) badges.push("Proficient");
      else if (scorePercentage >= 50) badges.push("Intermediate");
      else badges.push("Beginner");

      if (quizResults.totalTime / Math.max(1, demoQuestions.length) < 15) {
        badges.push("Speed Demon");
      }
      if (correctAnswers === demoQuestions.length) badges.push("Perfect Score");
      if (quizConfig.difficulty === "hard") badges.push("Challenger");

      const questionsData = demoQuestions.map((q, idx) => {
        const answer = quizResults.answers[idx];
        const selectedText =
          answer && answer.selectedAnswer !== null
            ? (q.options[answer.selectedAnswer] ?? "Skipped")
            : "Skipped";
        return {
          id: `q-${idx + 1}`,
          question: q.question,
          yourAnswer: selectedText,
          correctAnswer: q.options[q.correct] ?? "",
          isCorrect: answer ? answer.isCorrect : false,
          timeSpent: formatTime(quizResults.questionTimes[idx] || 0),
        };
      });

      const req_body = {
        quizId: `quiz-${Date.now()}`,
        title: `${quizConfig.topic} Quiz`,
        category: quizConfig.topic,
        description:
          quizConfig.description.trim() ||
          `A ${quizConfig.difficulty} level quiz on ${quizConfig.topic} with ${demoQuestions.length} questions`,
        totalQuestions: demoQuestions.length,
        attempts: 1,
        attemptsHistory: [
          {
            attemptId: 1,
            completedOn: new Date().toISOString(),
            score: scorePercentage,
            correctAnswers,
            incorrectAnswers,
            skippedAnswers,
            timeSpent: totalTimeFormatted,
            questions: questionsData,
          },
        ],
      };

      if (!user) {
        toast.error("Please sign in to save quiz results");
        endSaving(false);
        setIsSaving(false);
        return null;
      }

      const res = await axios.post("/api/get-user-personal", req_body);
      if (res.data.error) {
        toast.error(res.data.error);
        endSaving(false);
        setIsSaving(false);
        return null;
      }

      const strongAreas = res.data.strong_topics || [];
      const weakAreas = res.data.weak_topics || [];
      const recommendedResources = res.data.study_materials || [];

      badges = [
        ...badges,
        ...(res.data.badges
          ?.map((b: { title?: string } | string) =>
            typeof b === "string" ? b : b.title || "",
          )
          .filter(Boolean) || []),
      ];

      const quizRecord = {
        userId: user.id,
        quizId: req_body.quizId,
        title: req_body.title,
        category: req_body.category,
        description: req_body.description,
        totalQuestions: req_body.totalQuestions,
        totalTime: quizResults.totalTime,
        badges,
        questions: demoQuestions,
        strongAreas,
        weakAreas,
        attempts: 1,
        attemptsHistory: req_body.attemptsHistory,
        recommendedResources,
      };

      await addToDB(quizRecord);
      setIsSaving(false);
      setSaveSuccess(true);
      endSaving(true);
      return quizRecord;
    } catch (error) {
      console.error("Error saving quiz results:", error);
      toast.error("Failed to save quiz results");
      setIsSaving(false);
      setSaveSuccess(false);
      endSaving(false);
      return null;
    }
  };

  const handleTimeUpRef = useRef<() => void>(() => {});
  const handleSelectAnswerRef = useRef<(idx: number) => void>(() => {});
  const handleNextQuestionRef = useRef<() => void>(() => {});

  // Question countdown timer
  useEffect(() => {
    if (quizStarted && !quizFinished && demoQuestions.length > 0) {
      const timeLimit = getTimeLimitForDifficulty(quizConfig.difficulty);
      setTimeLeft(timeLimit);
      questionStartTimeRef.current = Date.now();

      if (timerRef.current) clearInterval(timerRef.current);

      timerRef.current = setInterval(() => {
        setTimeLeft((prevTime) => {
          if (prevTime <= 1) {
            if (timerRef.current) clearInterval(timerRef.current);
            handleTimeUpRef.current();
            return 0;
          }
          return prevTime - 1;
        });
      }, 1000);
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [currentQuestion, quizStarted, quizFinished, quizConfig.difficulty, demoQuestions.length]);

  const handleNextQuestion = () => {
    if (currentQuestion < demoQuestions.length - 1) {
      setCurrentQuestion((q) => q + 1);
      setSelectedAnswer(null);
      setShowResult(false);
    } else {
      void saveQuizToDB();
      setQuizFinished(true);
    }
  };
  handleNextQuestionRef.current = handleNextQuestion;

  const handleTimeUp = () => {
    const timeSpent = Math.floor(
      (Date.now() - questionStartTimeRef.current) / 1000,
    );
    setQuizResults((prev) => {
      const nextTimes = [...prev.questionTimes];
      const nextAnswers = [...prev.answers];
      nextTimes[currentQuestion] = timeSpent;
      nextAnswers[currentQuestion] = {
        questionIndex: currentQuestion,
        selectedAnswer: null,
        isCorrect: false,
        timeTaken: timeSpent,
      };
      return {
        ...prev,
        totalTime: prev.totalTime + timeSpent,
        questionTimes: nextTimes,
        answers: nextAnswers,
      };
    });

    setShowResult(true);
    setTimeout(() => {
      handleNextQuestionRef.current();
    }, 1500);
  };
  handleTimeUpRef.current = handleTimeUp;

  const handleSelectAnswer = useCallback(
    (index: number) => {
      if (showResult || !demoQuestions[currentQuestion]) return;
      if (timerRef.current) clearInterval(timerRef.current);

      const timeSpent = Math.floor(
        (Date.now() - questionStartTimeRef.current) / 1000,
      );
      const isCorrect = index === demoQuestions[currentQuestion].correct;

      setQuizResults((prev) => {
        const nextTimes = [...prev.questionTimes];
        const nextAnswers = [...prev.answers];
        nextTimes[currentQuestion] = timeSpent;
        nextAnswers[currentQuestion] = {
          questionIndex: currentQuestion,
          selectedAnswer: index,
          isCorrect,
          timeTaken: timeSpent,
        };
        return {
          score: prev.score + (isCorrect ? 1 : 0),
          totalTime: prev.totalTime + timeSpent,
          questionTimes: nextTimes,
          answers: nextAnswers,
        };
      });

      setSelectedAnswer(index);
      setShowResult(true);
    },
    [showResult, demoQuestions, currentQuestion],
  );
  handleSelectAnswerRef.current = handleSelectAnswer;

  // Keyboard shortcuts during live quiz (1-4 / A-D to answer, Enter for next)
  useEffect(() => {
    if (!quizStarted || quizFinished || isLoading) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const currentQ = demoQuestions[currentQuestion];
      if (!currentQ) return;

      if (!showResult) {
        const key = e.key.toLowerCase();
        const numMap: Record<string, number> = {
          "1": 0,
          "2": 1,
          "3": 2,
          "4": 3,
          a: 0,
          b: 1,
          c: 2,
          d: 3,
        };
        if (key in numMap && numMap[key] < currentQ.options.length) {
          e.preventDefault();
          handleSelectAnswerRef.current(numMap[key]);
        }
      } else if (e.key === "Enter") {
        e.preventDefault();
        handleNextQuestionRef.current();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [quizStarted, quizFinished, isLoading, showResult, currentQuestion, demoQuestions]);

  const generateQuiz = async () => {
    if (!quizConfig.topic.trim()) {
      toast.error("Please enter a quiz topic");
      return;
    }

    const perQTime = getTimeLimitForDifficulty(quizConfig.difficulty);
    setIsLoading(true);

    try {
      const res = await axios.post("/api/generate-quiz", {
        topic: quizConfig.topic.trim(),
        difficulty: quizConfig.difficulty,
        question_type: quizConfig.questionType,
        number_of_questions: quizConfig.numberOfQuestions,
        time_per_question: perQTime,
      });

      if (res.data.error) {
        toast.error(res.data.error);
        return;
      }

      const data = res.data;
      if (Array.isArray(data) && data.length > 0) {
        setDemoQuestions(data);
        setCurrentQuestion(0);
        setSelectedAnswer(null);
        setShowResult(false);
        setQuizFinished(false);
        setSaveSuccess(false);
        setQuizResults({
          score: 0,
          totalTime: 0,
          questionTimes: Array(data.length).fill(0),
          answers: Array(data.length).fill(null),
        });
        setQuizStarted(true);
      } else {
        toast.error("Failed to generate valid quiz questions");
      }
    } catch (error) {
      console.error("Error generating quiz:", error);
      toast.error("Failed to generate quiz. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const resetQuiz = () => {
    setQuizFinished(false);
    setQuizStarted(false);
    setCurrentQuestion(0);
    setSelectedAnswer(null);
    setShowResult(false);
    setSaveSuccess(false);
    setQuizResults({
      score: 0,
      totalTime: 0,
      questionTimes: [],
      answers: [],
    });
  };

  if (isLoading) return <QuizLoader />;

  if (quizFinished) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-950 px-4 sm:px-6 lg:px-8 pt-20 pb-12">
        <ResultsScreen
          quizResults={quizResults}
          demoQuestions={demoQuestions}
          resetQuiz={resetQuiz}
          saveSuccess={saveSuccess}
          isSaving={isSaving}
          saveQuizToDB={saveQuizToDB}
        />
      </div>
    );
  }

  // ==========================================
  // 1. SLEEK SINGLE-SCREEN QUIZ MAKER
  // ==========================================
  if (!quizStarted) {
    const estMinutes = Math.max(
      1,
      Math.round((quizConfig.numberOfQuestions * maxQuestionTime) / 60),
    );

    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100 pt-24 pb-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto space-y-6">
          {/* Top nav + Header */}
          <div className="flex items-center justify-between">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => router.push("/quiz/view")}
              className="gap-1.5"
            >
              <ArrowLeft className="h-4 w-4" />
              My Quizzes
            </Button>

            <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/70">
              <Sparkles className="h-3.5 w-3.5" />
              AI Quiz Studio
            </span>
          </div>

          <div className="text-center space-y-2 pb-2">
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-gray-900 dark:text-white">
              Build a Practice{" "}
              <span className="bg-gradient-to-r from-blue-600 to-indigo-500 bg-clip-text text-transparent">
                Quiz
              </span>
            </h1>
            <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400 max-w-xl mx-auto">
              Pick any technical topic, calibrate difficulty and length, and
              launch a timed assessment in seconds.
            </p>
          </div>

          {/* Main Studio Card */}
          <div className="rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 shadow-sm overflow-hidden">
            <div className="p-6 sm:p-8 space-y-7">
              {/* Topic Input + Quick Suggestions */}
              <div className="space-y-3">
                <label
                  htmlFor="quiz-topic"
                  className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-2"
                >
                  <BookOpen className="h-4 w-4 text-blue-500" />
                  Quiz Topic <span className="text-red-500">*</span>
                </label>

                <input
                  id="quiz-topic"
                  type="text"
                  value={quizConfig.topic}
                  onChange={(e) =>
                    setQuizConfig((prev) => ({ ...prev, topic: e.target.value }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && quizConfig.topic.trim()) {
                      e.preventDefault();
                      void generateQuiz();
                    }
                  }}
                  placeholder="e.g. React Hooks, System Design Caching, Python Generators, SQL Joins..."
                  className="w-full px-4 py-3.5 rounded-xl bg-gray-50 dark:bg-gray-950 border border-gray-300 dark:border-gray-700 text-gray-900 dark:text-white placeholder-gray-400 text-base focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
                />

                <div className="flex flex-wrap gap-2">
                  {POPULAR_TOPICS.map((topic) => {
                    const active = quizConfig.topic === topic;
                    return (
                      <button
                        key={topic}
                        type="button"
                        onClick={() =>
                          setQuizConfig((prev) => ({ ...prev, topic }))
                        }
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                          active
                            ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                            : "bg-gray-50 dark:bg-gray-800/70 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:border-blue-400"
                        }`}
                      >
                        {topic}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Difficulty & Format Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 border-t border-gray-100 dark:border-gray-800">
                {/* Difficulty */}
                <div className="space-y-3">
                  <label className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                    <Gauge className="h-4 w-4 text-blue-500" />
                    Difficulty
                  </label>
                  <div className="grid grid-cols-3 gap-2.5">
                    {[
                      {
                        id: "easy",
                        label: "Easy",
                        time: "15s/q",
                        icon: Sparkles,
                        accent: "emerald",
                      },
                      {
                        id: "medium",
                        label: "Medium",
                        time: "25s/q",
                        icon: Flame,
                        accent: "blue",
                      },
                      {
                        id: "hard",
                        label: "Hard",
                        time: "35s/q",
                        icon: Zap,
                        accent: "amber",
                      },
                    ].map((diff) => {
                      const Icon = diff.icon;
                      const selected = quizConfig.difficulty === diff.id;
                      return (
                        <button
                          key={diff.id}
                          type="button"
                          onClick={() =>
                            setQuizConfig((prev) => ({
                              ...prev,
                              difficulty: diff.id,
                              timePerQuestion: getTimeLimitForDifficulty(
                                diff.id,
                              ),
                            }))
                          }
                          className={`p-3 rounded-xl border text-center transition-all flex flex-col items-center gap-1 ${
                            selected
                              ? "bg-blue-600 text-white border-blue-600 shadow-md shadow-blue-600/20"
                              : "bg-gray-50 dark:bg-gray-800/60 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:border-blue-400"
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                          <span className="text-sm font-bold">{diff.label}</span>
                          <span
                            className={`text-[11px] ${
                              selected ? "text-blue-100" : "text-gray-400"
                            }`}
                          >
                            {diff.time}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Format */}
                <div className="space-y-3">
                  <label className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                    <Layers className="h-4 w-4 text-blue-500" />
                    Question Format
                  </label>
                  <div className="grid grid-cols-2 gap-2.5">
                    {[
                      {
                        id: "multiple-choice",
                        title: "Multiple Choice",
                        desc: "4 options (A–D)",
                      },
                      {
                        id: "true-false",
                        title: "True / False",
                        desc: "Fast concept check",
                      },
                    ].map((fmt) => {
                      const selected = quizConfig.questionType === fmt.id;
                      return (
                        <button
                          key={fmt.id}
                          type="button"
                          onClick={() =>
                            setQuizConfig((prev) => ({
                              ...prev,
                              questionType: fmt.id,
                            }))
                          }
                          className={`p-3 rounded-xl border text-left transition-all ${
                            selected
                              ? "bg-blue-600 text-white border-blue-600 shadow-md shadow-blue-600/20"
                              : "bg-gray-50 dark:bg-gray-800/60 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:border-blue-400"
                          }`}
                        >
                          <div className="text-sm font-bold">{fmt.title}</div>
                          <div
                            className={`text-[11px] mt-0.5 ${
                              selected ? "text-blue-100" : "text-gray-400"
                            }`}
                          >
                            {fmt.desc}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Number of Questions */}
              <div className="space-y-3 pt-2 border-t border-gray-100 dark:border-gray-800">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                    <SlidersHorizontal className="h-4 w-4 text-blue-500" />
                    Number of Questions
                  </label>

                  <div className="flex items-center gap-1.5">
                    {QUESTION_COUNT_PRESETS.map((count) => (
                      <button
                        key={count}
                        type="button"
                        onClick={() =>
                          setQuizConfig((prev) => ({
                            ...prev,
                            numberOfQuestions: count,
                          }))
                        }
                        className={`px-2.5 py-1 rounded-md text-xs font-bold border transition-colors ${
                          quizConfig.numberOfQuestions === count
                            ? "bg-blue-600 text-white border-blue-600"
                            : "bg-gray-50 dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:border-blue-400"
                        }`}
                      >
                        {count}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <input
                    type="range"
                    min={3}
                    max={20}
                    value={quizConfig.numberOfQuestions}
                    onChange={(e) =>
                      setQuizConfig((prev) => ({
                        ...prev,
                        numberOfQuestions: Number(e.target.value),
                      }))
                    }
                    className="flex-1 accent-blue-600 cursor-pointer"
                  />
                  <span className="w-20 text-right text-sm font-bold text-blue-600 dark:text-blue-400">
                    {quizConfig.numberOfQuestions} Qs
                  </span>
                </div>
              </div>

              {/* Optional Focus Notes */}
              <div className="space-y-2 pt-2 border-t border-gray-100 dark:border-gray-800">
                <label
                  htmlFor="quiz-desc"
                  className="text-sm font-semibold text-gray-900 dark:text-white"
                >
                  Focus Note{" "}
                  <span className="text-xs font-normal text-gray-400">
                    (optional)
                  </span>
                </label>
                <input
                  id="quiz-desc"
                  type="text"
                  value={quizConfig.description}
                  onChange={(e) =>
                    setQuizConfig((prev) => ({
                      ...prev,
                      description: e.target.value,
                    }))
                  }
                  placeholder="e.g. Focus on edge cases and real production debugging scenarios"
                  className="w-full px-4 py-2.5 rounded-xl bg-gray-50 dark:bg-gray-950 border border-gray-200 dark:border-gray-700 text-sm text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            {/* Footer Action Bar */}
            <div className="px-6 sm:px-8 py-4 bg-gray-50 dark:bg-gray-950/70 border-t border-gray-200 dark:border-gray-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500 dark:text-gray-400">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Clock className="h-3.5 w-3.5 text-blue-500" />~{estMinutes}{" "}
                  min total
                </span>
                <span>•</span>
                <span className="capitalize">
                  {quizConfig.difficulty} ({maxQuestionTime}s / question)
                </span>
                <span>•</span>
                <span className="capitalize">
                  {quizConfig.questionType.replace("-", " ")}
                </span>
              </div>

              <Button
                type="button"
                size="lg"
                disabled={!quizConfig.topic.trim()}
                onClick={() => void generateQuiz()}
                className="bg-blue-600 hover:bg-blue-700 text-white px-7 shadow-md shadow-blue-600/20"
              >
                <Sparkles className="h-4 w-4 mr-2" />
                Generate &amp; Start Quiz
                <ChevronRight className="h-4 w-4 ml-1" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==========================================
  // 2. FOCUSED LIVE QUIZ RUNNER INTERFACE
  // ==========================================
  const currentQ = demoQuestions[currentQuestion];
  if (!currentQ) return null;

  const timerPercent = Math.max(
    0,
    Math.min(100, (timeLeft / maxQuestionTime) * 100),
  );
  const isLowTime = timeLeft <= 5;
  const isWarnTime = timeLeft > 5 && timeLeft <= 10;

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100 pt-24 pb-16 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto space-y-5">
        {/* Top Assessment HUD */}
        <div className="rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 p-4 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300">
                  {quizConfig.difficulty}
                </span>
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  Question {currentQuestion + 1} of {demoQuestions.length}
                </span>
              </div>
              <h1 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white truncate mt-0.5">
                {quizConfig.topic} Quiz
              </h1>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {/* Live Score Pill */}
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                <Trophy className="h-3.5 w-3.5" />
                {quizResults.score}/{demoQuestions.length}
              </div>

              {/* Countdown Timer Pill */}
              <div
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-mono text-sm font-bold border transition-colors ${
                  isLowTime
                    ? "bg-red-50 dark:bg-red-950/50 border-red-300 dark:border-red-800 text-red-600 dark:text-red-400 animate-pulse"
                    : isWarnTime
                      ? "bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-800 text-amber-600 dark:text-amber-400"
                      : "bg-gray-100 dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-800 dark:text-gray-100"
                }`}
              >
                <Timer className="h-4 w-4" />
                {formatTime(timeLeft)}
              </div>
            </div>
          </div>

          {/* Accurate Countdown Progress Bar */}
          <div className="h-1.5 w-full bg-gray-200 dark:bg-gray-800 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-1000 ease-linear ${
                isLowTime
                  ? "bg-red-500"
                  : isWarnTime
                    ? "bg-amber-500"
                    : "bg-blue-600"
              }`}
              style={{ width: `${timerPercent}%` }}
            />
          </div>

          {/* Question Stepper Dots */}
          <div className="flex items-center gap-1.5 pt-0.5">
            {demoQuestions.map((_, idx) => {
              const ans = quizResults.answers[idx];
              const isCurrent = idx === currentQuestion;
              let color = "bg-gray-200 dark:bg-gray-800";
              if (ans) {
                color = ans.isCorrect ? "bg-emerald-500" : "bg-red-500";
              } else if (isCurrent) {
                color = "bg-blue-500";
              }
              return (
                <div
                  key={idx}
                  className={`h-1.5 flex-1 rounded-full transition-all ${color} ${
                    isCurrent ? "ring-2 ring-blue-400/40" : ""
                  }`}
                />
              );
            })}
          </div>
        </div>

        {/* Question Card */}
        <AnimatePresence mode="wait">
          <motion.div
            key={currentQuestion}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.2 }}
            className="rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 p-6 sm:p-8 shadow-sm space-y-6"
          >
            <h2 className="text-lg sm:text-2xl font-bold text-gray-900 dark:text-white leading-snug">
              {currentQ.question}
            </h2>

            {/* Options */}
            <div className="space-y-3">
              {currentQ.options.map((option, index) => {
                const letter = ["A", "B", "C", "D", "E", "F"][index] ?? index + 1;
                const isCorrectOption = index === currentQ.correct;
                const isSelected = selectedAnswer === index;

                let cardStyle =
                  "bg-gray-50 dark:bg-gray-950/70 border-gray-200 dark:border-gray-800 text-gray-800 dark:text-gray-100 hover:border-blue-500 hover:bg-blue-50/50 dark:hover:bg-blue-950/30";
                let badgeStyle =
                  "bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700";

                if (showResult && isCorrectOption) {
                  cardStyle =
                    "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-900 dark:text-emerald-100";
                  badgeStyle =
                    "bg-emerald-500 text-white border-emerald-500";
                } else if (showResult && isSelected && !isCorrectOption) {
                  cardStyle =
                    "bg-red-50 dark:bg-red-950/40 border-red-500 text-red-900 dark:text-red-100";
                  badgeStyle = "bg-red-500 text-white border-red-500";
                } else if (showResult) {
                  cardStyle =
                    "bg-gray-50/50 dark:bg-gray-950/40 border-gray-200/60 dark:border-gray-800/60 text-gray-400 dark:text-gray-500 opacity-70";
                }

                return (
                  <button
                    key={index}
                    type="button"
                    disabled={showResult}
                    onClick={() => handleSelectAnswer(index)}
                    className={`w-full p-4 rounded-xl border text-left transition-all flex items-center gap-3.5 ${cardStyle} ${
                      showResult ? "cursor-default" : "cursor-pointer"
                    }`}
                  >
                    <span
                      className={`w-8 h-8 rounded-lg border text-xs font-bold flex items-center justify-center shrink-0 transition-colors ${badgeStyle}`}
                    >
                      {letter}
                    </span>

                    <span className="flex-1 text-sm sm:text-base font-medium leading-snug">
                      {option}
                    </span>

                    {showResult && isCorrectOption && (
                      <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" />
                    )}
                    {showResult && isSelected && !isCorrectOption && (
                      <XCircle className="h-5 w-5 text-red-500 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Instant Feedback Banner */}
            {showResult && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className={`p-4 rounded-xl border flex items-start gap-3 ${
                  selectedAnswer === currentQ.correct
                    ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/70"
                    : "bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-800/70"
                }`}
              >
                {selectedAnswer === currentQ.correct ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-500 mt-0.5 shrink-0" />
                ) : (
                  <AlertCircle className="h-5 w-5 text-red-500 mt-0.5 shrink-0" />
                )}
                <div className="text-sm">
                  <p
                    className={`font-bold ${
                      selectedAnswer === currentQ.correct
                        ? "text-emerald-700 dark:text-emerald-300"
                        : "text-red-700 dark:text-red-300"
                    }`}
                  >
                    {selectedAnswer === currentQ.correct
                      ? "Correct!"
                      : selectedAnswer === null
                        ? "Time's up!"
                        : "Not quite right"}
                  </p>
                  <p className="text-gray-600 dark:text-gray-300 mt-0.5">
                    {selectedAnswer === currentQ.correct
                      ? "Nice job — press Enter or click Next to continue."
                      : `Correct answer: "${currentQ.options[currentQ.correct]}"`}
                  </p>
                </div>
              </motion.div>
            )}

            {/* Footer Controls */}
            <div className="flex items-center justify-between pt-2 border-t border-gray-100 dark:border-gray-800">
              <span className="text-xs text-gray-400 hidden sm:inline">
                Tip: Press <kbd className="px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-800 font-mono">1</kbd>–
                <kbd className="px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-800 font-mono">4</kbd> to answer ·{" "}
                <kbd className="px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-800 font-mono">Enter</kbd> for next
              </span>

              {showResult ? (
                <Button
                  type="button"
                  onClick={handleNextQuestion}
                  className="ml-auto bg-blue-600 hover:bg-blue-700 text-white px-6"
                >
                  {currentQuestion < demoQuestions.length - 1 ? (
                    <>
                      Next Question
                      <ChevronRight className="h-4 w-4 ml-1" />
                    </>
                  ) : (
                    <>
                      Finish &amp; View Results
                      <CheckCircle2 className="h-4 w-4 ml-1.5" />
                    </>
                  )}
                </Button>
              ) : (
                <span className="ml-auto text-xs text-gray-400">
                  Select an option to continue
                </span>
              )}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
