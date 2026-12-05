import { z } from "zod";

// ==========================================
// 1. Enhance Resume
// ==========================================
export const structuredResumeSectionsSchema = z.object({
  summary: z.string().max(4_000).optional().default(""),
  experience: z
    .array(
      z.object({
        id: z.string(),
        position: z.string().optional().default(""),
        company: z.string().optional().default(""),
        duration: z.string().optional().default(""),
        description: z.string().max(4_000).optional().default(""),
      }),
    )
    .max(20)
    .optional()
    .default([]),
  education: z
    .array(
      z.object({
        id: z.string(),
        degree: z.string().optional().default(""),
        institution: z.string().optional().default(""),
        year: z.string().optional().default(""),
        details: z.string().max(2_000).optional().default(""),
      }),
    )
    .max(15)
    .optional()
    .default([]),
  projects: z
    .array(
      z.object({
        id: z.string(),
        name: z.string().optional().default(""),
        technologies: z.string().optional().default(""),
        description: z.string().max(4_000).optional().default(""),
      }),
    )
    .max(20)
    .optional()
    .default([]),
});

export const enhanceResumeInputSchema = z
  .object({
    resume_content: z.string().trim().max(25_000).optional().default(""),
    target_role: z.string().trim().max(200).optional().default(""),
    target_industry: z.string().trim().max(200).optional().default(""),
    section_type: z
      .enum(["summary", "experience", "project", "education", "full"])
      .optional()
      .default("summary"),
    structured_sections: structuredResumeSectionsSchema.optional(),
  })
  .refine(
    (data) =>
      data.resume_content.length > 0 || Boolean(data.structured_sections),
    { message: "Resume content or structured sections are required" },
  );

export const enhancedStructuredSectionsOutputSchema = z.object({
  summary: z.string().optional(),
  experience: z
    .array(
      z.object({
        id: z.string(),
        description: z.string(),
      }),
    )
    .optional()
    .default([]),
  education: z
    .array(
      z.object({
        id: z.string(),
        details: z.string(),
      }),
    )
    .optional()
    .default([]),
  projects: z
    .array(
      z.object({
        id: z.string(),
        description: z.string(),
      }),
    )
    .optional()
    .default([]),
});

export const enhancedResumeOutputSchema = z.object({
  enhanced_content: z.string().min(1),
  enhanced_sections: enhancedStructuredSectionsOutputSchema.optional(),
  improvements_made: z.array(z.string()).default([]),
  suggestions: z.array(z.string()).default([]),
  word_count: z.object({
    original: z.number().nonnegative(),
    enhanced: z.number().nonnegative(),
  }),
  readability_score: z.object({
    original: z.number().min(1).max(10),
    enhanced: z.number().min(1).max(10),
  }),
});

export type EnhanceResumeInput = z.infer<typeof enhanceResumeInputSchema>;
export type EnhancedResumeOutput = z.infer<typeof enhancedResumeOutputSchema>;

// ==========================================
// 2. Generate Flashcard Answer
// ==========================================
export const generateAnswerInputSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  description: z.string().trim().min(1, "Question description is required").max(2_000),
  category: z.string().trim().min(1, "Category is required").max(120),
  typetoAnswer: z
    .string()
    .trim()
    .optional()
    .default("concise"),
});

export const flashcardAnswerOutputSchema = z.object({
  title: z.string().min(1),
  category: z.string().min(1),
  question: z.string().min(1),
  answer: z.string().min(1),
});

export type GenerateAnswerInput = z.infer<typeof generateAnswerInputSchema>;
export type FlashcardAnswerOutput = z.infer<typeof flashcardAnswerOutputSchema>;

// ==========================================
// 3. Generate Coding Problem
// ==========================================
export const generateQuestionInputSchema = z.object({
  problem_description: z
    .string()
    .trim()
    .min(1, "Problem name or description is required")
    .max(500),
  problem_number: z
    .union([z.string(), z.number()])
    .optional()
    .transform((val) => {
      if (val === undefined || val === null || val === "") return undefined;
      const num = typeof val === "number" ? val : parseInt(val, 10);
      return Number.isFinite(num) && num > 0 ? num : undefined;
    }),
});

export const leetCodeProblemOutputSchema = z.object({
  id: z.string().min(1),
  number: z.number().int().positive(),
  title: z.string().min(1),
  description: z.string().min(1),
  difficulty: z.enum(["Easy", "Medium", "Hard"]),
  examples: z
    .array(
      z.object({
        input: z.string(),
        output: z.string(),
        explanation: z.string().optional(),
      }),
    )
    .min(1),
  constraints: z.array(z.string()).min(1),
  starterCode: z
    .array(
      z.object({
        lang: z.string().min(1),
        code: z.string().min(1),
      }),
    )
    .min(1),
});

export type GenerateQuestionInput = z.infer<typeof generateQuestionInputSchema>;
export type LeetCodeProblemOutput = z.infer<typeof leetCodeProblemOutputSchema>;

// ==========================================
// 4. Generate Quiz
// ==========================================
export const generateQuizInputSchema = z.object({
  topic: z.string().trim().min(1, "Topic is required").max(200),
  difficulty: z.string().trim().min(1, "Difficulty is required").max(50),
  question_type: z.string().trim().min(1, "Question type is required").max(80),
  number_of_questions: z.coerce.number().int().min(1).max(30),
  time_per_question: z.coerce.number().int().min(5).max(300).optional().default(30),
});

export const quizQuestionSchema = z
  .object({
    question: z.string().min(1),
    options: z.array(z.string().min(1)).min(2).max(6),
    correct: z.number().int().nonnegative(),
  })
  .refine((q) => q.correct < q.options.length, {
    message: "Correct option index out of bounds",
  });

export const quizQuestionsOutputSchema = z.array(quizQuestionSchema).min(1);

export type GenerateQuizInput = z.infer<typeof generateQuizInputSchema>;
export type QuizQuestionsOutput = z.infer<typeof quizQuestionsOutputSchema>;

// ==========================================
// 5. Generate Study Plan
// ==========================================
const skillsListSchema = z
  .union([z.array(z.string().trim().min(1)), z.string().trim().min(1)])
  .transform((val) =>
    Array.isArray(val)
      ? val
      : val
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
  );

export const generateStudyPlanInputSchema = z.object({
  job_title: z.string().trim().min(1, "Job title is required").max(200),
  company_name: z.string().trim().max(200).optional().default(""),
  job_level: z.string().trim().max(100).optional().default(""),
  number_of_days: z.coerce.number().int().min(1).max(90),
  hours_per_day: z.coerce.number().min(0.5).max(16),
  my_current_skills: skillsListSchema,
  required_job_skills: skillsListSchema,
  custom_prompt: z.string().trim().max(4_000).optional().default(""),
});

export const studyPlanOutputSchema = z.object({
  interview_date: z.string().optional(),
  preparation_start_date: z.string().optional(),
  skills_possessed: z.array(z.string()).optional(),
  skills_required: z.array(z.string()).optional(),
  study_plan: z
    .array(
      z.object({
        day: z.number().int().nonnegative(),
        topics: z
          .array(
            z.object({
              topic: z.string().min(1),
              hours_allocated: z.number().nonnegative(),
              focus_area: z.string().min(1),
              notes: z.string().optional(),
            }),
          )
          .default([]),
        notes: z.string().optional(),
      }),
    )
    .min(1),
});

export type GenerateStudyPlanInput = z.infer<typeof generateStudyPlanInputSchema>;
export type StudyPlanOutput = z.infer<typeof studyPlanOutputSchema>;

// ==========================================
// 6. Quiz Performance Analysis
// ==========================================
export const quizAnalysisInputSchema = z.object({
  title: z.string().trim().min(1),
  category: z.string().trim().min(1),
  description: z.string().trim().optional().default(""),
  totalQuestions: z.number().int().positive(),
  attempts: z.number().int().positive().optional().default(1),
  attemptsHistory: z
    .array(
      z.object({
        attemptId: z.number(),
        completedOn: z.string(),
        score: z.number(),
        correctAnswers: z.number(),
        incorrectAnswers: z.number(),
        skippedAnswers: z.number(),
        timeSpent: z.string(),
        questions: z.array(
          z.object({
            id: z.string(),
            question: z.string(),
            yourAnswer: z.string(),
            correctAnswer: z.string(),
            isCorrect: z.boolean(),
            timeSpent: z.string(),
          }),
        ),
      }),
    )
    .min(1, "At least one quiz attempt is required"),
});

export const quizAnalysisOutputSchema = z.object({
  summary: z.string().min(1),
  analysis: z.union([z.string(), z.record(z.unknown())]).transform((val) =>
    typeof val === "string" ? val : JSON.stringify(val),
  ),
  recommendations: z.array(z.string()).default([]),
  next_steps: z.array(z.string()).default([]),
  motivation: z.string().default("Keep practicing and building momentum!"),
  badges: z
    .array(
      z.object({
        title: z.string(),
        description: z.string().optional().default(""),
      }),
    )
    .default([]),
  weak_topics: z.array(z.string()).default([]),
  strong_topics: z.array(z.string()).default([]),
  study_materials: z
    .array(
      z.object({
        title: z.string(),
        type: z.string(),
        url: z.string(),
      }),
    )
    .default([]),
});

export type QuizAnalysisInput = z.infer<typeof quizAnalysisInputSchema>;
export type QuizAnalysisOutput = z.infer<typeof quizAnalysisOutputSchema>;

// ==========================================
// 7. Email Notification Payloads
// ==========================================
export const sendScheduledEmailInputSchema = z.object({
  name: z.string().trim().min(1, "Recipient name is required"),
  title: z.string().trim().min(1, "Interview title is required"),
  email: z.string().trim().email("Valid recipient email is required"),
  date: z.union([z.string().min(1), z.number()]).transform((val) => String(val)),
  time: z.string().trim().min(1, "Interview time is required"),
  type: z.string().trim().min(1, "Interview format is required"),
});

export const sendJobNotificationInputSchema = z.object({
  recipientName: z.string().trim().min(1),
  recipientEmail: z.string().trim().email(),
  jobTitle: z.string().trim().min(1),
  companyName: z.string().trim().min(1),
  applicantName: z.string().trim().min(1),
  applicationDate: z.string().trim().min(1),
  applicationType: z.enum(["new_application", "status_update"]),
  oldStatus: z.string().optional(),
  newStatus: z.string().optional(),
  notes: z.string().optional(),
});

// ==========================================
// 8. AI Voice-to-Voice Interviewer
// ==========================================
export const transcriptMessageSchema = z.object({
  id: z.string(),
  role: z.enum(["interviewer", "candidate"]),
  text: z.string().min(1),
  topic: z.string().optional(),
  timestamp: z.number(),
});

export const aiInterviewConfigSchema = z.object({
  role: z.string().trim().min(1).max(150),
  company: z.string().trim().max(150).optional().default("a leading tech company"),
  experienceLevel: z.enum(["Entry", "Mid", "Senior", "Lead"]),
  interviewType: z.enum(["Technical", "Behavioral", "System Design", "Mixed"]),
  techStack: z.array(z.string().trim().min(1)).max(15).default([]),
  questionCount: z.coerce.number().int().min(2).max(12).default(5),
});

export const aiInterviewTurnInputSchema = z.object({
  config: aiInterviewConfigSchema,
  transcript: z.array(transcriptMessageSchema).max(60).default([]),
  questionsAsked: z.coerce.number().int().nonnegative().default(0),
  candidateName: z.string().trim().max(100).optional().default("Candidate"),
  isOpening: z.boolean().optional().default(false),
});

export const aiInterviewTurnOutputSchema = z.object({
  spokenResponse: z.string().min(1),
  questionTopic: z.string().min(1),
  isFollowUp: z.boolean().default(false),
  questionNumber: z.number().int().nonnegative(),
  shouldEndInterview: z.boolean().default(false),
  interviewerReaction: z
    .enum(["encouraging", "probing", "clarifying", "transitioning", "closing"])
    .default("encouraging"),
});

export const aiInterviewReportInputSchema = z.object({
  config: aiInterviewConfigSchema,
  transcript: z
    .array(transcriptMessageSchema)
    .min(2, "Interview needs at least one exchange to generate a report"),
  durationSeconds: z.coerce.number().nonnegative().default(0),
});

const categoryScoreSchema = z.object({
  score: z.number().min(0).max(100),
  rationale: z.string().min(1),
});

export const aiInterviewReportOutputSchema = z.object({
  overallScore: z.number().min(0).max(100),
  recommendation: z.enum(["Strong Hire", "Hire", "Lean Hire", "No Hire"]),
  executiveSummary: z.string().min(1),
  categoryScores: z.object({
    technicalDepth: categoryScoreSchema,
    communicationClarity: categoryScoreSchema,
    problemSolving: categoryScoreSchema,
    structureAndConfidence: categoryScoreSchema,
    roleFit: categoryScoreSchema,
  }),
  strengths: z.array(z.string().min(1)).min(1),
  areasForImprovement: z.array(z.string().min(1)).min(1),
  questionBreakdown: z
    .array(
      z.object({
        question: z.string().min(1),
        candidateSummary: z.string().min(1),
        score: z.number().min(0).max(10),
        feedback: z.string().min(1),
        idealAnswerTip: z.string().min(1),
      }),
    )
    .default([]),
  actionPlan: z.array(z.string().min(1)).min(1),
});

export const aiSpeakInputSchema = z.object({
  text: z.string().trim().min(1).max(2000),
  voiceId: z.string().trim().optional(),
});

export interface TranscriptMessage {
  id: string;
  role: "interviewer" | "candidate";
  text: string;
  topic?: string;
  timestamp: number;
}

export interface AIInterviewConfig {
  role: string;
  company: string;
  experienceLevel: "Entry" | "Mid" | "Senior" | "Lead";
  interviewType: "Technical" | "Behavioral" | "System Design" | "Mixed";
  techStack: string[];
  questionCount: number;
}

export type AIInterviewTurnInput = z.infer<typeof aiInterviewTurnInputSchema>;

export interface AIInterviewTurnOutput {
  spokenResponse: string;
  questionTopic: string;
  isFollowUp: boolean;
  questionNumber: number;
  shouldEndInterview: boolean;
  interviewerReaction:
    | "encouraging"
    | "probing"
    | "clarifying"
    | "transitioning"
    | "closing";
}

export type AIInterviewReportInput = z.infer<typeof aiInterviewReportInputSchema>;

export interface CategoryScore {
  score: number;
  rationale: string;
}

export interface AIInterviewReportOutput {
  overallScore: number;
  recommendation: "Strong Hire" | "Hire" | "Lean Hire" | "No Hire";
  executiveSummary: string;
  categoryScores: {
    technicalDepth: CategoryScore;
    communicationClarity: CategoryScore;
    problemSolving: CategoryScore;
    structureAndConfidence: CategoryScore;
    roleFit: CategoryScore;
  };
  strengths: string[];
  areasForImprovement: string[];
  questionBreakdown: Array<{
    question: string;
    candidateSummary: string;
    score: number;
    feedback: string;
    idealAnswerTip: string;
  }>;
  actionPlan: string[];
}
