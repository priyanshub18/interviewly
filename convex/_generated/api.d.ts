/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";
import type * as activities from "../activities.js";
import type * as aiInterviews from "../aiInterviews.js";
import type * as codeSessions from "../codeSessions.js";
import type * as comments from "../comments.js";
import type * as companies from "../companies.js";
import type * as crons from "../crons.js";
import type * as flashcards from "../flashcards.js";
import type * as http from "../http.js";
import type * as interviewNotes from "../interviewNotes.js";
import type * as interviews from "../interviews.js";
import type * as jobs from "../jobs.js";
import type * as lib_db from "../lib/db.js";
import type * as lib_validators from "../lib/validators.js";
import type * as migrations from "../migrations.js";
import type * as questions from "../questions.js";
import type * as quizzes from "../quizzes.js";
import type * as studyPlans from "../studyPlans.js";
import type * as users from "../users.js";

/**
 * A utility for referencing Convex functions in your app's API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
declare const fullApi: ApiFromModules<{
  activities: typeof activities;
  aiInterviews: typeof aiInterviews;
  codeSessions: typeof codeSessions;
  comments: typeof comments;
  companies: typeof companies;
  crons: typeof crons;
  flashcards: typeof flashcards;
  http: typeof http;
  interviewNotes: typeof interviewNotes;
  interviews: typeof interviews;
  jobs: typeof jobs;
  "lib/db": typeof lib_db;
  "lib/validators": typeof lib_validators;
  migrations: typeof migrations;
  questions: typeof questions;
  quizzes: typeof quizzes;
  studyPlans: typeof studyPlans;
  users: typeof users;
}>;
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;
