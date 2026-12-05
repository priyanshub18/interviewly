import { v } from "convex/values";
import { mutation, query, type QueryCtx } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";
import { getTargetForType } from "./activities";
import {
  getCurrentUser,
  getOrCreateCompany,
  requireInterviewer,
  requireUser,
} from "./lib/db";
import {
  applicationStatusValidator,
  experienceLevelValidator,
  jobStatusValidator,
  jobTypeValidator,
} from "./lib/validators";

async function hydrateJob(ctx: QueryCtx, job: Doc<"jobs">) {
  const [company, poster] = await Promise.all([
    job.companyId ? ctx.db.get(job.companyId) : null,
    job.postedByRef ? ctx.db.get(job.postedByRef) : null,
  ]);

  return {
    ...job,
    company: company?.name ?? "Unknown Company",
    postedBy: poster?.clerkId ?? "",
  };
}

async function hydrateApplication(
  ctx: QueryCtx,
  app: Doc<"jobApplications">,
) {
  const [applicant, reviewer] = await Promise.all([
    app.applicantRef ? ctx.db.get(app.applicantRef) : null,
    app.reviewedByRef ? ctx.db.get(app.reviewedByRef) : null,
  ]);

  return {
    ...app,
    applicantId: applicant?.clerkId ?? "",
    reviewedBy: reviewer?.clerkId,
  };
}

// Create a new job (Admin/Interviewer only)
export const createJob = mutation({
  args: {
    title: v.string(),
    company: v.string(),
    location: v.string(),
    type: jobTypeValidator,
    description: v.string(),
    requirements: v.array(v.string()),
    responsibilities: v.array(v.string()),
    salary: v.optional(v.string()),
    experienceLevel: experienceLevelValidator,
    skills: v.array(v.string()),
    deadline: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const user = await requireInterviewer(ctx);
    const companyId = await getOrCreateCompany(ctx, args.company);

    return await ctx.db.insert("jobs", {
      companyId,
      postedByRef: user._id,
      title: args.title,
      location: args.location,
      type: args.type,
      description: args.description,
      requirements: args.requirements,
      responsibilities: args.responsibilities,
      salary: args.salary,
      experienceLevel: args.experienceLevel,
      skills: args.skills,
      deadline: args.deadline,
      status: "Active",
      postedAt: Date.now(),
      applicationsCount: 0,
    });
  },
});

// Get all active jobs (for candidates to browse) using compound indexes
export const getAllActiveJobs = query({
  args: {
    limit: v.optional(v.number()),
    offset: v.optional(v.number()),
    type: v.optional(jobTypeValidator),
    experienceLevel: v.optional(experienceLevelValidator),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return { jobs: [], total: 0, hasMore: false };

    let jobs: Doc<"jobs">[];

    if (args.type) {
      jobs = await ctx.db
        .query("jobs")
        .withIndex("by_status_and_type", (q) =>
          q.eq("status", "Active").eq("type", args.type!),
        )
        .order("desc")
        .collect();
      if (args.experienceLevel) {
        jobs = jobs.filter((j) => j.experienceLevel === args.experienceLevel);
      }
    } else if (args.experienceLevel) {
      jobs = await ctx.db
        .query("jobs")
        .withIndex("by_status_and_level", (q) =>
          q
            .eq("status", "Active")
            .eq("experienceLevel", args.experienceLevel!),
        )
        .order("desc")
        .collect();
    } else {
      jobs = await ctx.db
        .query("jobs")
        .withIndex("by_status", (q) => q.eq("status", "Active"))
        .order("desc")
        .collect();
    }

    const offset = args.offset || 0;
    const limit = args.limit || 10;
    const paginatedJobs = await Promise.all(
      jobs.slice(offset, offset + limit).map((j) => hydrateJob(ctx, j)),
    );

    return {
      jobs: paginatedJobs,
      total: jobs.length,
      hasMore: offset + limit < jobs.length,
    };
  },
});

// Get a specific job by ID
export const getJobById = query({
  args: { jobId: v.id("jobs") },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;

    const job = await ctx.db.get(args.jobId);
    return job ? await hydrateJob(ctx, job) : null;
  },
});

// Check if user has already applied for a specific job (O(1) compound index lookup)
export const getUserApplicationForJob = query({
  args: { jobId: v.id("jobs") },
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    if (!user) return null;

    const application = await ctx.db
      .query("jobApplications")
      .withIndex("by_job_and_applicant_ref", (q) =>
        q.eq("jobId", args.jobId).eq("applicantRef", user._id),
      )
      .first();

    return application ? await hydrateApplication(ctx, application) : null;
  },
});

// Get jobs posted by the current interviewer
export const getJobsByPoster = query({
  args: {
    limit: v.optional(v.number()),
    offset: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    if (!user) return { jobs: [], total: 0, hasMore: false };

    if (user.role !== "interviewer") {
      throw new Error("Only interviewers can view their posted jobs");
    }

    const jobs = await ctx.db
      .query("jobs")
      .withIndex("by_posted_by_ref", (q) => q.eq("postedByRef", user._id))
      .order("desc")
      .collect();

    const offset = args.offset || 0;
    const limit = args.limit || 10;
    const paginatedJobs = await Promise.all(
      jobs.slice(offset, offset + limit).map((j) => hydrateJob(ctx, j)),
    );

    return {
      jobs: paginatedJobs,
      total: jobs.length,
      hasMore: offset + limit < jobs.length,
    };
  },
});

// Apply for a job
export const applyForJob = mutation({
  args: {
    jobId: v.id("jobs"),
    coverLetter: v.string(),
    resume: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const applicant = await requireUser(ctx);

    // O(1) duplicate application check using compound index
    const existingApplication = await ctx.db
      .query("jobApplications")
      .withIndex("by_job_and_applicant_ref", (q) =>
        q.eq("jobId", args.jobId).eq("applicantRef", applicant._id),
      )
      .first();

    if (existingApplication) {
      throw new Error("You have already applied for this job");
    }

    const job = await ctx.db.get(args.jobId);
    if (!job) {
      throw new Error("Job not found");
    }
    if (job.status !== "Active") {
      throw new Error("This job is no longer accepting applications");
    }

    const now = Date.now();
    const applicationId = await ctx.db.insert("jobApplications", {
      jobId: args.jobId,
      applicantRef: applicant._id,
      coverLetter: args.coverLetter,
      resume: args.resume,
      status: "Pending",
      appliedAt: now,
    });

    await ctx.db.patch(args.jobId, {
      applicationsCount: job.applicationsCount + 1,
    });

    const [company, jobPoster] = await Promise.all([
      job.companyId ? ctx.db.get(job.companyId) : null,
      job.postedByRef ? ctx.db.get(job.postedByRef) : null,
    ]);
    const companyName = company?.name ?? "Unknown Company";

    if (jobPoster) {
      await ctx.db.insert("activities", {
        type: "application_submitted",
        target: getTargetForType("application_submitted"),
        title: "New Application Received",
        description: `A new application has been submitted for the ${job.title} position at ${companyName}`,
        userRef: jobPoster._id,
        relatedUserRef: applicant._id,
        jobId: args.jobId,
        applicationId,
        metadata: {
          jobTitle: job.title,
          companyName,
          applicantName: applicant.name,
          notes: "",
        },
        isRead: false,
        createdAt: now,
        emailSent: false,
      });
    }

    return {
      application: applicationId,
      activityData: {
        user: jobPoster ? { name: jobPoster.name, email: jobPoster.email } : null,
        metadata: {
          jobTitle: job.title,
          companyName,
          applicantName: applicant.name,
          notes: "",
        },
        type: "application_submitted",
      },
    };
  },
});

// Get applications for a specific job (Admin/Interviewer only)
export const getJobApplications = query({
  args: { jobId: v.id("jobs") },
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    if (!user) return [];

    const job = await ctx.db.get(args.jobId);
    if (!job) throw new Error("Job not found");

    if (job.postedByRef !== user._id) {
      throw new Error("You can only view applications for jobs you posted");
    }

    const applications = await ctx.db
      .query("jobApplications")
      .withIndex("by_job_id", (q) => q.eq("jobId", args.jobId))
      .order("desc")
      .collect();

    return await Promise.all(
      applications.map(async (application) => {
        const [hydrated, applicant] = await Promise.all([
          hydrateApplication(ctx, application),
          application.applicantRef ? ctx.db.get(application.applicantRef) : null,
        ]);
        return {
          ...hydrated,
          applicant,
        };
      }),
    );
  },
});

// Get applications submitted by the current user
export const getMyApplications = query({
  args: {
    limit: v.optional(v.number()),
    offset: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    if (!user) return { applications: [], total: 0, hasMore: false };

    const applications = await ctx.db
      .query("jobApplications")
      .withIndex("by_applicant_ref", (q) => q.eq("applicantRef", user._id))
      .order("desc")
      .collect();

    const offset = args.offset || 0;
    const limit = args.limit || 10;
    const paginatedApplications = applications.slice(offset, offset + limit);

    const applicationsWithJobs = await Promise.all(
      paginatedApplications.map(async (application) => {
        const [hydratedApp, rawJob] = await Promise.all([
          hydrateApplication(ctx, application),
          ctx.db.get(application.jobId),
        ]);
        const job = rawJob ? await hydrateJob(ctx, rawJob) : null;
        return {
          ...hydratedApp,
          job,
        };
      }),
    );

    return {
      applications: applicationsWithJobs,
      total: applications.length,
      hasMore: offset + limit < applications.length,
    };
  },
});

// Update application status (Admin/Interviewer only)
export const updateApplicationStatus = mutation({
  args: {
    applicationId: v.id("jobApplications"),
    status: applicationStatusValidator,
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const reviewer = await requireUser(ctx);

    const application = await ctx.db.get(args.applicationId);
    if (!application) throw new Error("Application not found");

    const job = await ctx.db.get(application.jobId);
    if (!job || job.postedByRef !== reviewer._id) {
      throw new Error("You can only update applications for jobs you posted");
    }

    const oldStatus = application.status;
    const newStatus = args.status;
    const now = Date.now();

    await ctx.db.patch(args.applicationId, {
      status: newStatus,
      notes: args.notes,
      reviewedAt: now,
      reviewedByRef: reviewer._id,
    });

    const [applicant, company] = await Promise.all([
      application.applicantRef ? ctx.db.get(application.applicantRef) : null,
      job.companyId ? ctx.db.get(job.companyId) : null,
    ]);
    const companyName = company?.name ?? "Unknown Company";

    let activityType:
      | "application_reviewed"
      | "application_shortlisted"
      | "application_rejected"
      | "application_hired" = "application_reviewed";

    if (newStatus === "Shortlisted") {
      activityType = "application_shortlisted";
    } else if (newStatus === "Rejected") {
      activityType = "application_rejected";
    } else if (newStatus === "Hired") {
      activityType = "application_hired";
    }

    if (applicant) {
      await ctx.db.insert("activities", {
        type: activityType,
        target: getTargetForType(activityType),
        title: `Application ${newStatus}`,
        description: `Your application for ${job.title} at ${companyName} has been ${newStatus.toLowerCase()}`,
        userRef: applicant._id,
        relatedUserRef: reviewer._id,
        jobId: application.jobId,
        applicationId: args.applicationId,
        metadata: {
          jobTitle: job.title,
          companyName,
          applicantName: applicant.name,
          oldStatus,
          newStatus,
          notes: args.notes || "",
        },
        isRead: false,
        createdAt: now,
        emailSent: false,
      });
    }

    return {
      success: true,
      activityData: {
        user: applicant ? { name: applicant.name, email: applicant.email } : null,
        metadata: {
          jobTitle: job.title,
          companyName,
          applicantName: applicant?.name || "Unknown Applicant",
          oldStatus,
          newStatus,
          notes: args.notes || "",
        },
        type: activityType,
      },
    };
  },
});

// Update job status (Admin/Interviewer only)
export const updateJobStatus = mutation({
  args: {
    jobId: v.id("jobs"),
    status: jobStatusValidator,
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);

    const job = await ctx.db.get(args.jobId);
    if (!job || job.postedByRef !== user._id) {
      throw new Error("You can only update jobs you posted");
    }

    return await ctx.db.patch(args.jobId, {
      status: args.status,
    });
  },
});

// Delete a job (Admin/Interviewer only) with clean cascade
export const deleteJob = mutation({
  args: { jobId: v.id("jobs") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);

    const job = await ctx.db.get(args.jobId);
    if (!job || job.postedByRef !== user._id) {
      throw new Error("You can only delete jobs you posted");
    }

    const applications = await ctx.db
      .query("jobApplications")
      .withIndex("by_job_id", (q) => q.eq("jobId", args.jobId))
      .collect();

    await Promise.all(applications.map((app) => ctx.db.delete(app._id)));

    // Clear dangling FKs on activity records pointing to this deleted job/applications
    const relatedActivities = await ctx.db
      .query("activities")
      .withIndex("by_job_id", (q) => q.eq("jobId", args.jobId))
      .collect();
    await Promise.all(
      relatedActivities.map((act) =>
        ctx.db.patch(act._id, {
          jobId: undefined,
          applicationId: undefined,
        }),
      ),
    );

    await ctx.db.delete(args.jobId);
    return { success: true };
  },
});

// Search active jobs by keyword
export const searchJobs = query({
  args: {
    query: v.string(),
    limit: v.optional(v.number()),
    offset: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return { jobs: [], total: 0, hasMore: false };

    const allJobs = await ctx.db
      .query("jobs")
      .withIndex("by_status", (q) => q.eq("status", "Active"))
      .collect();

    const hydratedJobs = await Promise.all(
      allJobs.map((j) => hydrateJob(ctx, j)),
    );

    const searchTerm = args.query.toLowerCase();
    const filteredJobs = hydratedJobs.filter(
      (job) =>
        job.title.toLowerCase().includes(searchTerm) ||
        job.company.toLowerCase().includes(searchTerm) ||
        job.description.toLowerCase().includes(searchTerm) ||
        job.location.toLowerCase().includes(searchTerm) ||
        job.skills.some((skill) => skill.toLowerCase().includes(searchTerm)),
    );

    const offset = args.offset || 0;
    const limit = args.limit || 10;
    const paginatedJobs = filteredJobs.slice(offset, offset + limit);

    return {
      jobs: paginatedJobs,
      total: filteredJobs.length,
      hasMore: offset + limit < filteredJobs.length,
    };
  },
});

// Get job statistics for admin dashboard
export const getJobStats = query({
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    if (!user) {
      return {
        totalJobsPosted: 0,
        activeJobs: 0,
        totalApplications: 0,
        pendingApplications: 0,
        shortlistedApplications: 0,
        hiredApplications: 0,
      };
    }

    if (user.role !== "interviewer") {
      throw new Error("Only interviewers can view job statistics");
    }

    const allJobs = await ctx.db
      .query("jobs")
      .withIndex("by_posted_by_ref", (q) => q.eq("postedByRef", user._id))
      .collect();

    const applicationsPerJob = await Promise.all(
      allJobs.map((job) =>
        ctx.db
          .query("jobApplications")
          .withIndex("by_job_id", (q) => q.eq("jobId", job._id))
          .collect(),
      ),
    );
    const allApplications = applicationsPerJob.flat();

    return {
      totalJobsPosted: allJobs.length,
      activeJobs: allJobs.filter((job) => job.status === "Active").length,
      totalApplications: allApplications.length,
      pendingApplications: allApplications.filter(
        (app) => app.status === "Pending",
      ).length,
      shortlistedApplications: allApplications.filter(
        (app) => app.status === "Shortlisted",
      ).length,
      hiredApplications: allApplications.filter((app) => app.status === "Hired")
        .length,
    };
  },
});

// Withdraw (delete) an application by the applicant (no dangling applicationId FK!)
export const withdrawApplication = mutation({
  args: { applicationId: v.id("jobApplications") },
  handler: async (ctx, args) => {
    const applicant = await requireUser(ctx);

    const application = await ctx.db.get(args.applicationId);
    if (!application) throw new Error("Application not found");
    if (application.applicantRef !== applicant._id) {
      throw new Error("You can only withdraw your own application");
    }

    const job = await ctx.db.get(application.jobId);

    if (job && job.applicationsCount > 0) {
      await ctx.db.patch(application.jobId, {
        applicationsCount: job.applicationsCount - 1,
      });
    }

    // Clear references to this soon-to-be-deleted application on older activities
    const existingActivities = await ctx.db
      .query("activities")
      .withIndex("by_application_id", (q) =>
        q.eq("applicationId", args.applicationId),
      )
      .collect();
    await Promise.all(
      existingActivities.map((act) =>
        ctx.db.patch(act._id, { applicationId: undefined }),
      ),
    );

    if (job && job.postedByRef) {
      const company = job.companyId ? await ctx.db.get(job.companyId) : null;
      const companyName = company?.name ?? "Unknown Company";

      await ctx.db.insert("activities", {
        type: "application_withdrawn",
        target: getTargetForType("application_withdrawn"),
        title: "Application Withdrawn",
        description: `An application has been withdrawn for the ${job.title} position at ${companyName}`,
        userRef: job.postedByRef,
        relatedUserRef: applicant._id,
        jobId: application.jobId,
        metadata: {
          jobTitle: job.title,
          companyName,
          applicantName: applicant.name,
          notes: "",
        },
        isRead: false,
        createdAt: Date.now(),
        emailSent: false,
      });
    }

    await ctx.db.delete(args.applicationId);
    return { success: true };
  },
});
