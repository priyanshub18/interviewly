import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import {
  activityTargetValidator,
  activityTypeValidator,
  aiExperienceLevelValidator,
  aiInterviewStatusValidator,
  aiInterviewTypeValidator,
  aiReportFieldsValidator,
  applicationStatusValidator,
  experienceLevelValidator,
  interviewStatusValidator,
  jobStatusValidator,
  jobTypeValidator,
  participantRoleValidator,
  questionDifficultyValidator,
  quizAttemptAnswerValidator,
  quizDifficultyValidator,
  quizQuestionValidator,
  quizResourceValidator,
  studyPlanDayValidator,
  userRoleValidator,
} from "./lib/validators";

/**
 * STRICT NORMALIZED (3NF) RELATIONAL SCHEMA FOR INTERVIEWLY
 *
 * Design principles:
 * - Every cross-table relationship uses strongly-typed Convex `v.id("...")` foreign keys.
 * - Unbounded arrays (flashcards, quiz attempts, AI interview turns/reports) are normalized
 *   into dedicated child tables so documents stay small, fast, and safely under Convex limits.
 * - Many-to-many relationships (interview participants, interview coding problems) use
 *   explicit indexed join tables (`interviewParticipants`, `interviewQuestions`).
 * - Shared entities (`companies`, `users`) are deduplicated into canonical tables.
 * - All high-frequency query patterns are backed by compound indexes (no `.filter()` scans).
 */
export default defineSchema({
  // =========================================================================
  // 1. CORE IDENTITY & ORGANIZATIONS
  // =========================================================================
  users: defineTable({
    clerkId: v.string(),
    name: v.string(),
    email: v.string(),
    image: v.optional(v.string()),
    role: userRoleValidator,
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_clerk_id", ["clerkId"])
    .index("by_email", ["email"])
    .index("by_role", ["role"]),

  companies: defineTable({
    name: v.string(),
    slug: v.string(),
    industry: v.optional(v.string()),
    website: v.optional(v.string()),
    logoUrl: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_slug", ["slug"])
    .index("by_name", ["name"]),

  // =========================================================================
  // 2. HIRING & RECRUITING DOMAIN
  // =========================================================================
  jobs: defineTable({
    companyId: v.id("companies"),
    postedByRef: v.id("users"),
    title: v.string(),
    location: v.string(),
    type: jobTypeValidator,
    description: v.string(),
    requirements: v.array(v.string()),
    responsibilities: v.array(v.string()),
    salary: v.optional(v.string()),
    experienceLevel: experienceLevelValidator,
    skills: v.array(v.string()),
    status: jobStatusValidator,
    postedAt: v.number(),
    deadline: v.optional(v.number()),
    applicationsCount: v.number(),
  })
    .index("by_company_id", ["companyId"])
    .index("by_posted_by_ref", ["postedByRef"])
    .index("by_status", ["status"])
    .index("by_status_and_type", ["status", "type"])
    .index("by_status_and_level", ["status", "experienceLevel"])
    .index("by_posted_at", ["postedAt"]),

  jobApplications: defineTable({
    jobId: v.id("jobs"),
    applicantRef: v.id("users"),
    reviewedByRef: v.optional(v.id("users")),
    coverLetter: v.string(),
    resume: v.optional(v.string()),
    status: applicationStatusValidator,
    appliedAt: v.number(),
    reviewedAt: v.optional(v.number()),
    notes: v.optional(v.string()),
  })
    .index("by_job_id", ["jobId"])
    .index("by_applicant_ref", ["applicantRef"])
    .index("by_job_and_applicant_ref", ["jobId", "applicantRef"])
    .index("by_job_and_status", ["jobId", "status"])
    .index("by_status", ["status"])
    .index("by_applied_at", ["appliedAt"]),

  // =========================================================================
  // 3. LIVE INTERVIEWS, PARTICIPANTS, CODING PROBLEMS & FEEDBACK
  // =========================================================================
  interviews: defineTable({
    candidateRef: v.id("users"),
    jobId: v.optional(v.id("jobs")),
    applicationId: v.optional(v.id("jobApplications")),
    title: v.string(),
    description: v.optional(v.string()),
    startTime: v.number(),
    endTime: v.optional(v.number()),
    status: interviewStatusValidator,
    streamCallId: v.string(),
  })
    .index("by_candidate_ref", ["candidateRef"])
    .index("by_candidate_ref_and_status", ["candidateRef", "status"])
    .index("by_job_id", ["jobId"])
    .index("by_stream_id", ["streamCallId"])
    .index("by_status", ["status"])
    .index("by_status_and_time", ["status", "startTime"]),

  // M:N join table: Interviews <-> Users (candidates & interviewers)
  interviewParticipants: defineTable({
    interviewId: v.id("interviews"),
    userRef: v.id("users"),
    role: participantRoleValidator,
    joinedAt: v.number(),
  })
    .index("by_interview", ["interviewId"])
    .index("by_user_ref", ["userRef"])
    .index("by_interview_and_user", ["interviewId", "userRef"])
    .index("by_user_and_role", ["userRef", "role"]),

  questions: defineTable({
    q_id: v.string(),
    number: v.number(),
    title: v.string(),
    description: v.string(),
    difficulty: questionDifficultyValidator,
    examples: v.array(
      v.object({
        input: v.string(),
        output: v.string(),
        explanation: v.optional(v.string()),
      }),
    ),
    constraints: v.array(v.string()),
    starterCode: v.array(
      v.object({
        lang: v.string(),
        code: v.string(),
      }),
    ),
    createdByRef: v.optional(v.id("users")),
    createdAt: v.number(),
  })
    .index("by_qid", ["q_id", "number"])
    .index("by_difficulty", ["difficulty"]),

  // M:N join table: Interviews <-> Coding Questions
  interviewQuestions: defineTable({
    interviewId: v.id("interviews"),
    questionId: v.id("questions"),
    order: v.number(),
  })
    .index("by_interview", ["interviewId"])
    .index("by_question", ["questionId"])
    .index("by_interview_and_question", ["interviewId", "questionId"]),

  // Real-time collaborative code state synced via Convex reactive queries
  interviewCodeSessions: defineTable({
    streamCallId: v.string(),
    interviewId: v.optional(v.id("interviews")),
    activeQuestionId: v.optional(v.string()),
    language: v.string(),
    code: v.string(),
    codeByKey: v.optional(v.record(v.string(), v.string())),
    updatedByClerkId: v.string(),
    updatedByName: v.string(),
    updatedByRole: v.union(v.literal("candidate"), v.literal("interviewer")),
    clientSessionId: v.string(),
    updatedAt: v.number(),
  })
    .index("by_stream_call_id", ["streamCallId"])
    .index("by_interview_id", ["interviewId"]),

  // Private interviewer notes persisted per interview call
  interviewNotes: defineTable({
    streamCallId: v.string(),
    interviewId: v.optional(v.id("interviews")),
    interviewerRef: v.id("users"),
    interviewerName: v.string(),
    notes: v.array(
      v.object({
        text: v.string(),
        tag: v.string(),
        time: v.string(),
        elapsedTime: v.string(),
      }),
    ),
    elapsedTime: v.number(),
    updatedAt: v.number(),
  })
    .index("by_stream_call_id", ["streamCallId"])
    .index("by_interview_id", ["interviewId"]),

  comments: defineTable({
    interviewId: v.id("interviews"),
    interviewerRef: v.id("users"),
    content: v.string(),
    rating: v.number(),
    createdAt: v.number(),
  })
    .index("by_interview_id", ["interviewId"])
    .index("by_interviewer_ref", ["interviewerRef"])
    .index("by_interview_and_interviewer", ["interviewId", "interviewerRef"]),

  // =========================================================================
  // 4. LEARNING & PREPARATION DOMAIN (FLASHCARDS, QUIZZES, STUDY PLANS)
  // =========================================================================
  flashcardDecks: defineTable({
    userRef: v.id("users"),
    name: v.string(),
    slug: v.string(),
    createdAt: v.number(),
  })
    .index("by_user_ref", ["userRef"])
    .index("by_user_and_slug", ["userRef", "slug"]),

  flashcardItems: defineTable({
    userRef: v.id("users"),
    deckId: v.id("flashcardDecks"),
    title: v.string(),
    question: v.string(),
    answer: v.string(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_user_ref", ["userRef"])
    .index("by_deck_id", ["deckId"])
    .index("by_user_and_deck", ["userRef", "deckId"]),

  quizzes: defineTable({
    userRef: v.id("users"),
    quizId: v.string(),
    title: v.string(),
    category: v.string(),
    difficulty: quizDifficultyValidator,
    description: v.string(),
    totalTime: v.number(),
    questions: v.array(quizQuestionValidator),
    badges: v.array(v.string()),
    strongAreas: v.array(v.string()),
    weakAreas: v.array(v.string()),
    recommendedResources: v.array(quizResourceValidator),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_user_ref", ["userRef"])
    .index("by_user_ref_and_category", ["userRef", "category"])
    .index("by_quizId", ["quizId"]),

  quizAttempts: defineTable({
    quizRef: v.id("quizzes"),
    userRef: v.id("users"),
    attemptNumber: v.number(),
    completedOn: v.string(),
    completedAt: v.number(),
    score: v.number(),
    correctAnswers: v.number(),
    incorrectAnswers: v.number(),
    skippedAnswers: v.number(),
    timeSpent: v.string(),
    answers: v.array(quizAttemptAnswerValidator),
  })
    .index("by_quiz_ref", ["quizRef"])
    .index("by_user_ref", ["userRef"])
    .index("by_quiz_and_attempt", ["quizRef", "attemptNumber"]),

  studyPlans: defineTable({
    userRef: v.id("users"),
    companyId: v.id("companies"),
    jobId: v.optional(v.id("jobs")),
    jobTitle: v.string(),
    jobLevel: v.string(),
    userSkills: v.array(v.string()),
    requiredSkills: v.array(v.string()),
    prepDays: v.number(),
    hoursPerDay: v.number(),
    studyPlan: v.array(studyPlanDayValidator),
    completedTopics: v.optional(v.array(v.string())),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_user_ref", ["userRef"])
    .index("by_user_ref_and_created_at", ["userRef", "createdAt"])
    .index("by_company_id", ["companyId"])
    .index("by_created_at", ["createdAt"])
    .index("by_updated_at", ["updatedAt"]),

  // =========================================================================
  // 5. AI VOICE-TO-VOICE INTERVIEWER DOMAIN
  // =========================================================================
  aiInterviews: defineTable({
    userRef: v.id("users"),
    companyId: v.id("companies"),
    jobId: v.optional(v.id("jobs")),
    role: v.string(),
    experienceLevel: aiExperienceLevelValidator,
    interviewType: aiInterviewTypeValidator,
    techStack: v.array(v.string()),
    questionCount: v.number(),
    status: aiInterviewStatusValidator,
    durationSeconds: v.number(),
    createdAt: v.number(),
    completedAt: v.optional(v.number()),
  })
    .index("by_user_ref", ["userRef"])
    .index("by_user_ref_and_status", ["userRef", "status"])
    .index("by_company_id", ["companyId"])
    .index("by_created_at", ["createdAt"]),

  aiInterviewTurns: defineTable({
    aiInterviewId: v.id("aiInterviews"),
    turnIndex: v.number(),
    turnKey: v.string(),
    role: v.union(v.literal("interviewer"), v.literal("candidate")),
    text: v.string(),
    topic: v.optional(v.string()),
    timestamp: v.number(),
  })
    .index("by_ai_interview", ["aiInterviewId"])
    .index("by_ai_interview_and_index", ["aiInterviewId", "turnIndex"]),

  aiInterviewReports: defineTable({
    aiInterviewId: v.id("aiInterviews"),
    userRef: v.id("users"),
    ...aiReportFieldsValidator,
    createdAt: v.number(),
  })
    .index("by_ai_interview", ["aiInterviewId"])
    .index("by_user_ref", ["userRef"]),

  // =========================================================================
  // 6. NOTIFICATIONS & ACTIVITY AUDIT STREAM
  // =========================================================================
  activities: defineTable({
    type: activityTypeValidator,
    target: activityTargetValidator,
    title: v.string(),
    description: v.string(),
    userRef: v.id("users"),
    relatedUserRef: v.optional(v.id("users")),
    jobId: v.optional(v.id("jobs")),
    applicationId: v.optional(v.id("jobApplications")),
    interviewId: v.optional(v.id("interviews")),
    aiInterviewId: v.optional(v.id("aiInterviews")),
    metadata: v.optional(
      v.object({
        jobTitle: v.optional(v.string()),
        companyName: v.optional(v.string()),
        applicantName: v.optional(v.string()),
        oldStatus: v.optional(v.string()),
        newStatus: v.optional(v.string()),
        notes: v.optional(v.string()),
      }),
    ),
    isRead: v.boolean(),
    createdAt: v.number(),
    emailSent: v.boolean(),
  })
    .index("by_user_ref", ["userRef"])
    .index("by_user_ref_and_read", ["userRef", "isRead"])
    .index("by_user_ref_and_target", ["userRef", "target"])
    .index("by_user_ref_and_type", ["userRef", "type"])
    .index("by_job_id", ["jobId"])
    .index("by_application_id", ["applicationId"])
    .index("by_interview_id", ["interviewId"])
    .index("by_created_at", ["createdAt"]),
});
