import { internalMutation, internalQuery } from "./_generated/server";

/**
 * Post-migration database health & referential integrity verifier.
 * Run anytime via `npx convex run migrations:getDatabaseHealth`.
 */
export const getDatabaseHealth = internalQuery({
  args: {},
  handler: async (ctx) => {
    const [
      users,
      companies,
      jobs,
      jobApplications,
      interviews,
      interviewParticipants,
      interviewQuestions,
      comments,
      questions,
      flashcardDecks,
      flashcardItems,
      quizzes,
      quizAttempts,
      studyPlans,
      aiInterviews,
      aiInterviewTurns,
      aiInterviewReports,
      activities,
    ] = await Promise.all([
      ctx.db.query("users").collect(),
      ctx.db.query("companies").collect(),
      ctx.db.query("jobs").collect(),
      ctx.db.query("jobApplications").collect(),
      ctx.db.query("interviews").collect(),
      ctx.db.query("interviewParticipants").collect(),
      ctx.db.query("interviewQuestions").collect(),
      ctx.db.query("comments").collect(),
      ctx.db.query("questions").collect(),
      ctx.db.query("flashcardDecks").collect(),
      ctx.db.query("flashcardItems").collect(),
      ctx.db.query("quizzes").collect(),
      ctx.db.query("quizAttempts").collect(),
      ctx.db.query("studyPlans").collect(),
      ctx.db.query("aiInterviews").collect(),
      ctx.db.query("aiInterviewTurns").collect(),
      ctx.db.query("aiInterviewReports").collect(),
      ctx.db.query("activities").collect(),
    ]);

    const userIds = new Set(users.map((u) => u._id));
    const companyIds = new Set(companies.map((c) => c._id));
    const jobIds = new Set(jobs.map((j) => j._id));
    const interviewIds = new Set(interviews.map((i) => i._id));
    const questionIds = new Set(questions.map((q) => q._id));
    const deckIds = new Set(flashcardDecks.map((d) => d._id));
    const quizIds = new Set(quizzes.map((q) => q._id));
    const aiInterviewIds = new Set(aiInterviews.map((a) => a._id));

    const brokenLinks: string[] = [];

    for (const j of jobs) {
      if (!companyIds.has(j.companyId)) brokenLinks.push(`job:${j._id}->company`);
      if (!userIds.has(j.postedByRef)) brokenLinks.push(`job:${j._id}->user`);
    }
    for (const a of jobApplications) {
      if (!jobIds.has(a.jobId)) brokenLinks.push(`app:${a._id}->job`);
      if (!userIds.has(a.applicantRef)) brokenLinks.push(`app:${a._id}->user`);
    }
    for (const i of interviews) {
      if (!userIds.has(i.candidateRef)) brokenLinks.push(`interview:${i._id}->candidate`);
    }
    for (const p of interviewParticipants) {
      if (!interviewIds.has(p.interviewId)) brokenLinks.push(`participant:${p._id}->interview`);
      if (!userIds.has(p.userRef)) brokenLinks.push(`participant:${p._id}->user`);
    }
    for (const iq of interviewQuestions) {
      if (!interviewIds.has(iq.interviewId)) brokenLinks.push(`iq:${iq._id}->interview`);
      if (!questionIds.has(iq.questionId)) brokenLinks.push(`iq:${iq._id}->question`);
    }
    for (const item of flashcardItems) {
      if (!deckIds.has(item.deckId)) brokenLinks.push(`flashcard:${item._id}->deck`);
      if (!userIds.has(item.userRef)) brokenLinks.push(`flashcard:${item._id}->user`);
    }
    for (const attempt of quizAttempts) {
      if (!quizIds.has(attempt.quizRef)) brokenLinks.push(`attempt:${attempt._id}->quiz`);
      if (!userIds.has(attempt.userRef)) brokenLinks.push(`attempt:${attempt._id}->user`);
    }
    for (const plan of studyPlans) {
      if (!userIds.has(plan.userRef)) brokenLinks.push(`studyPlan:${plan._id}->user`);
      if (!companyIds.has(plan.companyId)) brokenLinks.push(`studyPlan:${plan._id}->company`);
    }
    for (const ai of aiInterviews) {
      if (!userIds.has(ai.userRef)) brokenLinks.push(`aiInterview:${ai._id}->user`);
      if (!companyIds.has(ai.companyId)) brokenLinks.push(`aiInterview:${ai._id}->company`);
    }
    for (const turn of aiInterviewTurns) {
      if (!aiInterviewIds.has(turn.aiInterviewId)) brokenLinks.push(`aiTurn:${turn._id}->aiInterview`);
    }
    for (const rep of aiInterviewReports) {
      if (!aiInterviewIds.has(rep.aiInterviewId)) brokenLinks.push(`aiReport:${rep._id}->aiInterview`);
    }
    for (const act of activities) {
      if (!userIds.has(act.userRef)) brokenLinks.push(`activity:${act._id}->user`);
    }

    return {
      healthy: brokenLinks.length === 0,
      brokenLinksCount: brokenLinks.length,
      brokenLinksSample: brokenLinks.slice(0, 10),
      tableCounts: {
        users: users.length,
        companies: companies.length,
        jobs: jobs.length,
        jobApplications: jobApplications.length,
        interviews: interviews.length,
        interviewParticipants: interviewParticipants.length,
        interviewQuestions: interviewQuestions.length,
        comments: comments.length,
        questions: questions.length,
        flashcardDecks: flashcardDecks.length,
        flashcardItems: flashcardItems.length,
        quizzes: quizzes.length,
        quizAttempts: quizAttempts.length,
        studyPlans: studyPlans.length,
        aiInterviews: aiInterviews.length,
        aiInterviewTurns: aiInterviewTurns.length,
        aiInterviewReports: aiInterviewReports.length,
        activities: activities.length,
      },
    };
  },
});

/**
 * Reconciles cached `jobs.applicationsCount` counters against actual `jobApplications` rows.
 */
export const reconcileJobCounters = internalMutation({
  args: {},
  handler: async (ctx) => {
    const jobs = await ctx.db.query("jobs").collect();
    let updated = 0;
    for (const job of jobs) {
      const actual = (
        await ctx.db
          .query("jobApplications")
          .withIndex("by_job_id", (q) => q.eq("jobId", job._id))
          .collect()
      ).length;
      if (job.applicationsCount !== actual) {
        await ctx.db.patch(job._id, { applicationsCount: actual });
        updated++;
      }
    }
    return { checkedJobs: jobs.length, updated };
  },
});
