import { v } from "convex/values";

export const userRoleValidator = v.union(
  v.literal("candidate"),
  v.literal("interviewer"),
);

export const interviewStatusValidator = v.union(
  v.literal("upcoming"),
  v.literal("ongoing"),
  v.literal("live"),
  v.literal("completed"),
  v.literal("succeeded"),
  v.literal("failed"),
  v.literal("cancelled"),
);

export const participantRoleValidator = v.union(
  v.literal("candidate"),
  v.literal("interviewer"),
);

export const questionDifficultyValidator = v.union(
  v.literal("Easy"),
  v.literal("Medium"),
  v.literal("Hard"),
);

export const quizDifficultyValidator = v.union(
  v.literal("easy"),
  v.literal("medium"),
  v.literal("hard"),
);

export const jobTypeValidator = v.union(
  v.literal("Full-time"),
  v.literal("Part-time"),
  v.literal("Contract"),
  v.literal("Internship"),
  v.literal("Remote"),
);

export const experienceLevelValidator = v.union(
  v.literal("Entry"),
  v.literal("Mid"),
  v.literal("Senior"),
  v.literal("Lead"),
  v.literal("Executive"),
);

export const aiExperienceLevelValidator = v.union(
  v.literal("Entry"),
  v.literal("Mid"),
  v.literal("Senior"),
  v.literal("Lead"),
);

export const jobStatusValidator = v.union(
  v.literal("Active"),
  v.literal("Closed"),
  v.literal("Draft"),
);

export const applicationStatusValidator = v.union(
  v.literal("Pending"),
  v.literal("Under Review"),
  v.literal("Shortlisted"),
  v.literal("Rejected"),
  v.literal("Hired"),
);

export const activityTypeValidator = v.union(
  v.literal("application_submitted"),
  v.literal("application_reviewed"),
  v.literal("application_shortlisted"),
  v.literal("application_rejected"),
  v.literal("application_hired"),
  v.literal("application_withdrawn"),
  v.literal("job_posted"),
  v.literal("job_closed"),
  v.literal("meeting_scheduled"),
);

export const activityTargetValidator = v.union(
  v.literal("user"),
  v.literal("admin"),
);

export const aiInterviewTypeValidator = v.union(
  v.literal("Technical"),
  v.literal("Behavioral"),
  v.literal("System Design"),
  v.literal("Mixed"),
);

export const aiInterviewStatusValidator = v.union(
  v.literal("created"),
  v.literal("in_progress"),
  v.literal("completed"),
);

export const studyPlanDayValidator = v.object({
  day: v.number(),
  topics: v.optional(
    v.array(
      v.object({
        topic: v.string(),
        hours_allocated: v.number(),
        focus_area: v.string(),
        notes: v.optional(v.string()),
        completed: v.optional(v.boolean()),
      }),
    ),
  ),
  notes: v.optional(v.string()),
});

export const aiCategoryScoreValidator = v.object({
  score: v.number(),
  rationale: v.string(),
});

export const aiReportFieldsValidator = {
  overallScore: v.number(),
  recommendation: v.union(
    v.literal("Strong Hire"),
    v.literal("Hire"),
    v.literal("Lean Hire"),
    v.literal("No Hire"),
  ),
  executiveSummary: v.string(),
  categoryScores: v.object({
    technicalDepth: aiCategoryScoreValidator,
    communicationClarity: aiCategoryScoreValidator,
    problemSolving: aiCategoryScoreValidator,
    structureAndConfidence: aiCategoryScoreValidator,
    roleFit: aiCategoryScoreValidator,
  }),
  strengths: v.array(v.string()),
  areasForImprovement: v.array(v.string()),
  questionBreakdown: v.array(
    v.object({
      question: v.string(),
      candidateSummary: v.string(),
      score: v.number(),
      feedback: v.string(),
      idealAnswerTip: v.string(),
    }),
  ),
  actionPlan: v.array(v.string()),
};

export const aiReportObjectValidator = v.object(aiReportFieldsValidator);

export const quizQuestionValidator = v.object({
  question: v.string(),
  options: v.array(v.string()),
  correct: v.number(),
});

export const quizAttemptAnswerValidator = v.object({
  id: v.string(),
  question: v.string(),
  yourAnswer: v.string(),
  correctAnswer: v.string(),
  isCorrect: v.boolean(),
  timeSpent: v.string(),
});

export const quizResourceValidator = v.object({
  title: v.string(),
  type: v.string(),
  url: v.string(),
});
