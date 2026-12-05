"use client";
import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import {
  ChevronRight,
  BookOpen,
  Timer,
  Award,
  CheckCircle,
  XCircle,
  Moon,
  Sun,
  Lightbulb,
  ChevronLeft,
  Brain,
  Clock,
  AlertCircle,
  BarChart,
} from "lucide-react";
import { useTheme } from "next-themes";
import toast from "react-hot-toast";
import { useParams, useRouter } from "next/navigation";
import axios from "axios";
import { useUser } from "@clerk/nextjs";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../../../../convex/_generated/api";
import { useSavingToast } from "../../create/_components/useSavingToast";

// Quiz Loader Component
const QuizLoader = () => {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen">
      <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-blue-500 mb-4"></div>
      <h2 className="text-xl font-semibold text-gray-700 dark:text-gray-300">
        Loading Quiz...
      </h2>
      <p className="text-gray-500 dark:text-gray-400 mt-2">
        Please wait while we prepare your questions
      </p>
    </div>
  );
};

export default function QuizPage() {
  const params = useParams();
  const quizId = params?.quizId;
  const router = useRouter();
  const { user } = useUser();
  const { theme, setTheme } = useTheme();

  // State variables
  const [darkMode, setDarkMode] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [quiz, setQuiz] = useState({
    userId: "",
    quizId: "",
    title: "",
    category: "",
    description: "",
    totalQuestions: 0,
    badges: [],
    totalTime: 0,
    questions: [
      {
        question: "",
        options: ["", "", "", ""],
        correct: 0,
      },
    ],
    strongAreas: [],
    weakAreas: [],
    attempts: 0,
    attemptsHistory: [],
    recommendedResources: [],
  });
  const [quizStarted, setQuizStarted] = useState(false);
  const [quizFinished, setQuizFinished] = useState(false);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const [showResult, setShowResult] = useState(false);
  const [timeLeft, setTimeLeft] = useState(45);
  const [isSaving, setIsSaving] = useState(false);
  const [savedSuccess, setSaveSuccess] = useState(false);
  const [savedQuizData, setSavedQuizData] = useState(null);
  const [quizResults, setQuizResults] = useState({
    score: 0,
    totalTime: 0,
    questionTimes: [],
    answers: [],
  });
  const [quizConfig, setQuizConfig] = useState({
    topic: "",
    difficulty: "medium",
  });
  const { startSaving, endSaving } = useSavingToast();

  const timerRef = useRef(null);
  const questionStartTimeRef = useRef(null);

  // Theme effect
  useEffect(() => {
    setDarkMode(theme === "dark");
  }, [theme]);

  const normalizedQuizId = Array.isArray(quizId) ? quizId[0] : quizId;

  // Fetch quiz data from Convex DB
  const quizData = useQuery(
    api.quizzes.getQuizByQuizId,
    normalizedQuizId ? { quizId: normalizedQuizId } : "skip",
  );

  const quizConfigData = useQuery(
    api.quizzes.getQuizConfig,
    normalizedQuizId ? { quizId: normalizedQuizId } : "skip",
  );
  const hasInitialized = useRef(false);
  // Fetch quiz data effect
  useEffect(() => {
    if (!normalizedQuizId) {
      toast.error("Quiz ID is missing");
      router.push("/quiz/view");
      return;
    }

    if (quizData === undefined) {
      setIsLoading(true);
      return;
    }

    if (quizData === null) {
      toast.error("Quiz not found");
      router.push("/quiz/view");
      return;
    }

    if (quizData && !hasInitialized.current) {
      setQuiz(quizData);

      const questionCount = quizData.questions?.length || 0;
      setQuizResults({
        score: 0,
        totalTime: 0,
        questionTimes: Array(questionCount).fill(0),
        answers: Array(questionCount).fill(null),
      });

      if (quizConfigData) {
        setQuizConfig(quizConfigData);
      }

      setIsLoading(false);
      hasInitialized.current = true;
    }
  }, [normalizedQuizId, quizData, quizConfigData, router]);

  const handleTimeUpRef = useRef<() => void>(() => {});

  // Timer effect
  useEffect(() => {
    if (
      quizStarted &&
      !quizFinished &&
      quiz.questions &&
      quiz.questions.length > 0
    ) {
      // Set time per question based on quiz difficulty
      let timeLimit = 45; // Default
      if (quizConfig.difficulty === "easy") timeLimit = 15;
      if (quizConfig.difficulty === "medium") timeLimit = 25;
      if (quizConfig.difficulty === "hard") timeLimit = 35;

      setTimeLeft(timeLimit);
      questionStartTimeRef.current = Date.now();

      // Clear existing timer
      if (timerRef.current) clearInterval(timerRef.current);

      // Start new timer
      timerRef.current = setInterval(() => {
        setTimeLeft((prevTime) => {
          if (prevTime <= 1) {
            clearInterval(timerRef.current);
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
  }, [
    currentQuestion,
    quizStarted,
    quizFinished,
    quiz.questions,
    quizConfig.difficulty,
  ]);

  // Cleanup timer on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const toggleTheme = () => {
    setTheme(darkMode ? "light" : "dark");
    setDarkMode(!darkMode);
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const handleTimeUp = () => {
    if (!questionStartTimeRef.current) return;

    const timeSpent = Math.floor(
      (Date.now() - questionStartTimeRef.current) / 1000,
    );

    const updatedResults = { ...quizResults };
    if (
      Array.isArray(updatedResults.questionTimes) &&
      currentQuestion < updatedResults.questionTimes.length
    ) {
      updatedResults.questionTimes[currentQuestion] = timeSpent;
      updatedResults.totalTime += timeSpent;

      if (
        Array.isArray(updatedResults.answers) &&
        currentQuestion < updatedResults.answers.length
      ) {
        updatedResults.answers[currentQuestion] = {
          questionIndex: currentQuestion,
          selectedAnswer: null,
          isCorrect: false,
          timeTaken: timeSpent,
        };
      }

      setQuizResults(updatedResults);
      setShowResult(true);

      setTimeout(() => {
        handleNextQuestion();
      }, 1500);
    }
  };
  handleTimeUpRef.current = handleTimeUp;

  const addToDB = useMutation(api.quizzes.saveQuizRecord);

  const startQuiz = () => {
    setQuizStarted(true);
    questionStartTimeRef.current = Date.now();
  };

  const handleSelectAnswer = (index) => {
    if (showResult || !quiz.questions || !quiz.questions[currentQuestion])
      return;

    clearInterval(timerRef.current);

    // Record time spent
    const timeSpent = Math.floor(
      (Date.now() - questionStartTimeRef.current) / 1000,
    );

    // Update quiz results
    const updatedResults = { ...quizResults };
    if (
      Array.isArray(updatedResults.questionTimes) &&
      currentQuestion < updatedResults.questionTimes.length
    ) {
      updatedResults.questionTimes[currentQuestion] = timeSpent;
      updatedResults.totalTime += timeSpent;

      const isCorrect = index === quiz.questions[currentQuestion].correct;
      if (isCorrect) {
        updatedResults.score += 1;
      }

      if (
        Array.isArray(updatedResults.answers) &&
        currentQuestion < updatedResults.answers.length
      ) {
        updatedResults.answers[currentQuestion] = {
          questionIndex: currentQuestion,
          selectedAnswer: index,
          isCorrect,
          timeTaken: timeSpent,
        };
      }

      setQuizResults(updatedResults);
      setSelectedAnswer(index);
      setShowResult(true);
    }
  };

  const handleNextQuestion = () => {
    if (!quiz.questions || quiz.questions.length === 0) return;

    if (currentQuestion < quiz.questions.length - 1) {
      setCurrentQuestion(currentQuestion + 1);
      setSelectedAnswer(null);
      setShowResult(false);
      questionStartTimeRef.current = Date.now();
    } else {
      // Quiz completed
      setQuizFinished(true);
      saveQuizToDB();
    }
  };

  function getQuizTitle(quizConfig) {
    if (!quizConfig || quizConfig.trim() === "") {
      return "Quiz";
    }

    const normalized = quizConfig.toLowerCase();

    if (normalized.includes("quiz")) {
      return quizConfig;
    }

    return `${quizConfig} Quiz`;
  }
  const saveQuizToDB = async () => {
    if (!user || !quiz.questions) return;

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
        (correctAnswers / quiz.questions.length) * 100,
      );

      const totalTimeFormatted = formatTime(quizResults.totalTime);

      let badges = [];

      if (scorePercentage >= 90) badges.push("Expert");
      else if (scorePercentage >= 75) badges.push("Proficient");
      else if (scorePercentage >= 50) badges.push("Intermediate");
      else badges.push("Beginner");

      if (quizResults.totalTime / quiz.questions.length < 15)
        badges.push("Speed Demon");
      if (correctAnswers === quiz.questions.length)
        badges.push("Perfect Score");
      if (quizConfig.difficulty === "hard") badges.push("Challenger");

      const questionsData = quiz.questions.map((q, idx) => {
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

      const uniqueQuizId = quiz.quizId;
      const req_body = {
        quizId: uniqueQuizId,
        title: `${getQuizTitle(quizConfig.topic)}`,
        category: quizConfig.topic || "General",
        description: `A ${quizConfig.difficulty} level quiz on ${quizConfig.topic || "various topics"} with ${quiz.questions.length} questions`,
        totalQuestions: quiz.questions.length,
        attempts: 1,
        attemptsHistory: [
          {
            attemptId: Math.floor(Math.random() * 1000),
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

      try {
        const res = await axios.post("/api/get-user-personal", req_body);

        if (res.data.error) {
          toast.error(res.data.error);
          return;
        }

        const strongAreas = res.data.strong_topics || [];
        const weakAreas = res.data.weak_topics || [];
        const recommendedResources = res.data.study_materials || [];

        badges = [...badges, ...(res.data.badges?.map((b) => b.title) || [])];

        const quizRecord = {
          userId: user.id,
          quizId: uniqueQuizId,
          title: req_body.title,
          category: req_body.category,
          description: req_body.description,
          totalQuestions: req_body.totalQuestions,
          totalTime: quizResults.totalTime,
          badges,
          questions: quiz.questions,
          strongAreas,
          weakAreas,
          attempts: 1,
          attemptsHistory: req_body.attemptsHistory,
          recommendedResources,
        };

        const dbres = await addToDB(quizRecord);
        setSavedQuizData(quizRecord);
        setSaveSuccess(true);
        endSaving(true);
      } catch (error) {
        console.error("API error:", error.message);
        // Continue saving locally even if API fails
        const quizRecord = {
          userId: user.id,
          quizId: uniqueQuizId,
          title: req_body.title,
          category: req_body.category,
          description: req_body.description,
          totalQuestions: req_body.totalQuestions,
          totalTime: quizResults.totalTime,
          badges,
          questions: quiz.questions,
          strongAreas: [],
          weakAreas: [],
          attempts: 1,
          attemptsHistory: req_body.attemptsHistory,
          recommendedResources: [],
        };

        const dbres = await addToDB(quizRecord);
        setSavedQuizData(quizRecord);
        setSaveSuccess(true);
        endSaving(true);
      }
    } catch (error) {
      console.error("Error saving quiz results:", error);
      toast.error("Failed to save quiz results");
      setIsSaving(false);
      setSaveSuccess(false);
      endSaving(false);
    } finally {
      setIsSaving(false);
    }
  };

  const resetQuiz = () => {
    setQuizFinished(false);
    setQuizStarted(false);
    setCurrentQuestion(0);
    setSelectedAnswer(null);
    setShowResult(false);

    // Reset results with correct array lengths
    const questionCount = quiz?.questions?.length || 0;
    setQuizResults({
      score: 0,
      totalTime: 0,
      questionTimes: Array(questionCount).fill(0),
      answers: Array(questionCount).fill(null),
    });
  };

  // Loading screen
  if (isLoading) {
    return <QuizLoader />;
  }

  // Safety check - make sure quiz has questions
  if (!quiz.questions || quiz.questions.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen">
        <div className="text-red-500 mb-4">
          <AlertCircle className="w-16 h-16" />
        </div>
        <h2 className="text-xl font-semibold text-gray-700 dark:text-gray-300">
          Quiz Error
        </h2>
        <p className="text-gray-500 dark:text-gray-400 mt-2">
          This quiz has no questions or is improperly formatted
        </p>
        <button
          onClick={() => router.push("/quiz/view")}
          className="mt-6 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
        >
          Back to Quizzes
        </button>
      </div>
    );
  }

  // Results screen
  if (quizFinished) {
    const correctAnswers = quizResults.answers.filter(
      (answer) => answer && answer.isCorrect,
    ).length;
    const totalQuestions = quiz.questions.length;
    const scorePercentage = Math.round((correctAnswers / totalQuestions) * 100);

    // Filter out zeros before sorting
    const nonZeroTimes = quizResults.questionTimes.filter((time) => time > 0);
    const fastestQuestion =
      nonZeroTimes.length > 0 ? [...nonZeroTimes].sort((a, b) => a - b)[0] : 0;
    const slowestQuestion =
      nonZeroTimes.length > 0 ? [...nonZeroTimes].sort((a, b) => b - a)[0] : 0;

    return (
      <div
        className={`min-h-screen py-16 px-4 sm:px-6 lg:px-8 transition-colors duration-300 ${darkMode ? "" : ""} mt-16`}
      >
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="max-w-3xl mx-auto mt-8"
        >
          <div className="text-center mb-8">
            <div className="inline-block mb-4">
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.2, type: "spring", stiffness: 150 }}
                className="w-20 h-20 bg-gradient-to-r from-blue-500 to-indigo-600 rounded-full flex items-center justify-center shadow-lg mx-auto"
              >
                <BarChart className="w-10 h-10 text-white" />
              </motion.div>
            </div>
            <h1 className="text-4xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-blue-500 to-indigo-600 mb-2">
              Quiz Complete!
            </h1>
            <p
              className={`text-lg ${darkMode ? "text-gray-300" : "text-gray-600"}`}
            >
              You scored {correctAnswers} out of {totalQuestions} (
              {scorePercentage}%)
            </p>
          </div>

          {/* Results Card */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className={`${
              darkMode
                ? "bg-gray-800 shadow-md shadow-gray-900/60"
                : "bg-white shadow-xl"
            } rounded-xl p-6 mb-8`}
          >
            <h3
              className={`text-xl font-bold ${darkMode ? "text-gray-100" : "text-gray-800"} mb-6`}
            >
              Performance Summary
            </h3>

            <div className="grid grid-cols-2 gap-4 mb-6">
              <div
                className={`p-4 rounded-xl ${darkMode ? "bg-gray-700" : "bg-blue-50"} flex flex-col items-center`}
              >
                <Clock
                  className={`w-6 h-6 mb-2 ${darkMode ? "text-blue-400" : "text-blue-600"}`}
                />
                <span
                  className={`text-sm ${darkMode ? "text-gray-400" : "text-gray-500"}`}
                >
                  Total Time
                </span>
                <span
                  className={`text-xl font-bold ${darkMode ? "text-white" : "text-gray-800"}`}
                >
                  {formatTime(quizResults.totalTime)}
                </span>
              </div>

              <div
                className={`p-4 rounded-xl ${darkMode ? "bg-gray-700" : "bg-blue-50"} flex flex-col items-center`}
              >
                <Timer
                  className={`w-6 h-6 mb-2 ${darkMode ? "text-yellow-400" : "text-yellow-500"}`}
                />
                <span
                  className={`text-sm ${darkMode ? "text-gray-400" : "text-gray-500"}`}
                >
                  Avg. Time per Question
                </span>
                <span
                  className={`text-xl font-bold ${darkMode ? "text-white" : "text-gray-800"}`}
                >
                  {formatTime(
                    Math.round(quizResults.totalTime / quiz.questions.length) ||
                      0,
                  )}
                </span>
              </div>
            </div>

            <div className="mb-6">
              <h4
                className={`font-medium mb-3 ${darkMode ? "text-gray-300" : "text-gray-700"}`}
              >
                Question Performance
              </h4>
              <div
                className={`rounded-lg ${darkMode ? "bg-gray-700" : ""} p-4`}
              >
                <div className="space-y-3">
                  {quizResults.answers.map((answer, index) => (
                    <div
                      key={index}
                      className={`p-3 rounded-lg flex justify-between items-center ${
                        answer && answer.isCorrect
                          ? darkMode
                            ? "bg-green-900/30 border border-green-800"
                            : "bg-green-50 border border-green-200"
                          : darkMode
                            ? "bg-red-900/30 border border-red-800"
                            : "bg-red-50 border border-red-200"
                      }`}
                    >
                      <div className="flex items-center">
                        {answer && answer.isCorrect ? (
                          <CheckCircle
                            className={`w-4 h-4 mr-2 ${darkMode ? "text-green-400" : "text-green-500"}`}
                          />
                        ) : (
                          <XCircle
                            className={`w-4 h-4 mr-2 ${darkMode ? "text-red-400" : "text-red-500"}`}
                          />
                        )}
                        <span
                          className={
                            darkMode ? "text-gray-300" : "text-gray-700"
                          }
                        >
                          Question {index + 1}
                        </span>
                      </div>
                      <div className="flex items-center">
                        <Timer
                          className={`w-4 h-4 mr-1 ${darkMode ? "text-gray-400" : "text-gray-500"}`}
                        />
                        <span
                          className={`text-sm ${darkMode ? "text-gray-400" : "text-gray-500"}`}
                        >
                          {formatTime(answer ? answer.timeTaken : 0)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 mb-6">
              <div
                className={`p-4 rounded-xl ${darkMode ? "bg-gray-700" : ""} flex flex-col`}
              >
                <div className="flex items-center mb-2">
                  <Timer
                    className={`w-5 h-5 mr-2 ${darkMode ? "text-blue-400" : "text-blue-500"}`}
                  />
                  <span
                    className={`${darkMode ? "text-gray-300" : "text-gray-700"} font-medium`}
                  >
                    Fastest Answer
                  </span>
                </div>
                <span
                  className={`text-lg font-bold ${darkMode ? "text-white" : "text-gray-800"}`}
                >
                  {formatTime(fastestQuestion || 0)}
                </span>
              </div>

              <div
                className={`p-4 rounded-xl ${darkMode ? "bg-gray-700" : ""} flex flex-col`}
              >
                <div className="flex items-center mb-2">
                  <Clock
                    className={`w-5 h-5 mr-2 ${darkMode ? "text-blue-400" : "text-blue-500"}`}
                  />
                  <span
                    className={`${darkMode ? "text-gray-300" : "text-gray-700"} font-medium`}
                  >
                    Slowest Answer
                  </span>
                </div>
                <span
                  className={`text-lg font-bold ${darkMode ? "text-white" : "text-gray-800"}`}
                >
                  {formatTime(slowestQuestion || 0)}
                </span>
              </div>
            </div>

            <div className="flex justify-center mt-8 gap-6">
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={resetQuiz}
                className="px-8 py-3 rounded-xl font-medium bg-gradient-to-r from-blue-600 to-indigo-600 text-white hover:from-blue-700 hover:to-indigo-700 shadow-lg"
              >
                Try Again
              </motion.button>

              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => router.push("/quiz/view")}
                className="px-8 flex items-center py-3 rounded-xl font-medium bg-gradient-to-r from-blue-600 to-indigo-600 text-white hover:from-blue-700 hover:to-indigo-700 shadow-lg"
              >
                <ChevronLeft className="w-5 h-5 mr-1" />
                Back to Quizzes
              </motion.button>
            </div>
          </motion.div>
        </motion.div>
      </div>
    );
  }

  // Quiz intro screen
  if (!quizStarted) {
    const timePerQ =
      quizConfig.difficulty === "easy"
        ? 15
        : quizConfig.difficulty === "hard"
          ? 35
          : 25;
    const totalSeconds = (quiz.questions?.length || 0) * timePerQ;

    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100 pt-24 pb-16 px-4 sm:px-6">
        <div className="max-w-3xl mx-auto space-y-6">
          <button
            type="button"
            onClick={() => router.push("/quiz/view")}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
            Back to My Quizzes
          </button>

          <div className="rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 shadow-sm overflow-hidden">
            <div className="p-6 sm:p-8 border-b border-gray-100 dark:border-gray-800 space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-xs font-semibold text-blue-700 dark:text-blue-300">
                <Brain className="w-3.5 h-3.5" />
                Quiz Retake Session
              </div>
              <h1 className="text-2xl sm:text-4xl font-black text-gray-900 dark:text-white tracking-tight">
                {quiz.title ||
                  (quizConfig.topic ? `${quizConfig.topic} Quiz` : "Quiz")}
              </h1>
              <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400">
                {quiz.description ||
                  `A ${quizConfig.difficulty} level quiz on ${quiz.category || quizConfig.topic || "various topics"}`}
              </p>
            </div>

            <div className="p-6 sm:p-8 space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-gray-950 border border-gray-200 dark:border-gray-800">
                  <div className="text-xs text-gray-500">Category</div>
                  <div className="text-sm font-bold text-gray-900 dark:text-white mt-0.5 truncate">
                    {quiz.category || quizConfig.topic || "General"}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-gray-950 border border-gray-200 dark:border-gray-800">
                  <div className="text-xs text-gray-500">Difficulty</div>
                  <div className="text-sm font-bold text-gray-900 dark:text-white mt-0.5 capitalize">
                    {quizConfig.difficulty || "Medium"}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-gray-950 border border-gray-200 dark:border-gray-800">
                  <div className="text-xs text-gray-500">Questions</div>
                  <div className="text-sm font-bold text-gray-900 dark:text-white mt-0.5">
                    {quiz.questions ? quiz.questions.length : 0} Questions
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-gray-950 border border-gray-200 dark:border-gray-800">
                  <div className="text-xs text-gray-500">Total Time</div>
                  <div className="text-sm font-bold text-gray-900 dark:text-white mt-0.5 font-mono">
                    {formatTime(totalSeconds)}
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/70 dark:border-blue-900/60 p-4 text-sm text-blue-800 dark:text-blue-200 flex items-start gap-3">
                <Lightbulb className="w-5 h-5 text-blue-500 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">
                    {timePerQ} seconds per question
                  </p>
                  <p className="text-xs opacity-85 mt-0.5">
                    Your attempt will be saved to your quiz history with updated
                    weak-area analytics and badges.
                  </p>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={startQuiz}
                  className="px-7 py-3 inline-flex items-center gap-2 rounded-xl font-semibold bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-600/20 transition-all"
                >
                  Start Retake
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Actual quiz screen
  const currentQ = quiz.questions[currentQuestion];
  const maxQuestionTime =
    quizConfig.difficulty === "easy"
      ? 15
      : quizConfig.difficulty === "hard"
        ? 35
        : 25;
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
                  {quizConfig.difficulty || "medium"}
                </span>
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  Question {currentQuestion + 1} of {quiz.questions.length}
                </span>
              </div>
              <h1 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white truncate mt-0.5">
                {quiz.title || `${quizConfig.topic} Quiz`}
              </h1>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                <Award className="h-3.5 w-3.5" />
                {quizResults.score}/{quiz.questions.length}
              </div>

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
            {quiz.questions.map((_, idx) => {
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
        <motion.div
          key={currentQuestion}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 p-6 sm:p-8 shadow-sm space-y-6"
        >
          <h2 className="text-lg sm:text-2xl font-bold text-gray-900 dark:text-white leading-snug">
            {currentQ.question}
          </h2>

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
                badgeStyle = "bg-emerald-500 text-white border-emerald-500";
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
                  onClick={() => !showResult && handleSelectAnswer(index)}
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
                    <CheckCircle className="h-5 w-5 text-emerald-500 shrink-0" />
                  )}
                  {showResult && isSelected && !isCorrectOption && (
                    <XCircle className="h-5 w-5 text-red-500 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          {showResult && (
            <div
              className={`p-4 rounded-xl border flex items-start gap-3 ${
                selectedAnswer === currentQ.correct
                  ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/70"
                  : "bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-800/70"
              }`}
            >
              {selectedAnswer === currentQ.correct ? (
                <CheckCircle className="h-5 w-5 text-emerald-500 mt-0.5 shrink-0" />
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
                      : "Incorrect"}
                </p>
                <p className="text-gray-600 dark:text-gray-300 mt-0.5">
                  {selectedAnswer === currentQ.correct
                    ? "Great answer — click Next to continue."
                    : `Correct answer: "${currentQ.options[currentQ.correct]}"`}
                </p>
              </div>
            </div>
          )}

          <div className="flex justify-end pt-2 border-t border-gray-100 dark:border-gray-800">
            <button
              type="button"
              onClick={handleNextQuestion}
              disabled={!showResult}
              className={`px-6 py-2.5 inline-flex items-center gap-1.5 rounded-xl text-sm font-semibold transition-all ${
                showResult
                  ? "bg-blue-600 hover:bg-blue-700 text-white shadow-sm"
                  : "bg-gray-200 dark:bg-gray-800 text-gray-400 cursor-not-allowed"
              }`}
            >
              {currentQuestion < quiz.questions.length - 1
                ? "Next Question"
                : "Finish Quiz"}
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
