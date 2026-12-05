import { GoogleGenerativeAI } from "@google/generative-ai";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(
      () => reject(new Error(`Gemini request timed out after ${ms / 1000}s`)),
      ms,
    );
  });
  return Promise.race([promise, timeout]).finally(() => {
    if (timeoutId) clearTimeout(timeoutId);
  });
}

function extractJSON(input: string | object) {
  try {
    if (typeof input === "object") return input;

    if (typeof input === "string") {
      const trimmed = input.trim();
      try {
        return JSON.parse(trimmed);
      } catch {
        // try fenced fallback
      }

      const backtickMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
      if (backtickMatch?.[1]) {
        try {
          return JSON.parse(backtickMatch[1].trim());
        } catch (error) {
          console.error("Error parsing JSON from backticks:", error);
          return null;
        }
      }

      const start = trimmed.indexOf("{");
      const end = trimmed.lastIndexOf("}");
      if (start !== -1 && end > start) {
        try {
          return JSON.parse(trimmed.slice(start, end + 1));
        } catch {
          return null;
        }
      }
    }
    return null;
  } catch (error) {
    console.error("Unexpected error in extractJSON function:", error);
    return null;
  }
}

function sanitizeStudyPlan(rawPlan: unknown) {
  if (!Array.isArray(rawPlan)) return [];

  return rawPlan.map((rawDay, dayIdx) => {
    const dayObj =
      rawDay && typeof rawDay === "object"
        ? (rawDay as Record<string, unknown>)
        : {};
    const parsedDay = Number(dayObj.day);
    const day =
      Number.isFinite(parsedDay) && parsedDay > 0
        ? Math.floor(parsedDay)
        : dayIdx + 1;

    const rawTopics = Array.isArray(dayObj.topics) ? dayObj.topics : [];
    const topics = rawTopics
      .filter((t) => t && typeof t === "object")
      .map((rawTopic) => {
        const topicObj = rawTopic as Record<string, unknown>;
        const parsedHours = Number(topicObj.hours_allocated);
        const hours_allocated =
          Number.isFinite(parsedHours) && parsedHours >= 0
            ? Math.round(parsedHours * 10) / 10
            : 1;

        const cleanTopic: {
          topic: string;
          hours_allocated: number;
          focus_area: string;
          notes?: string;
        } = {
          topic:
            typeof topicObj.topic === "string" && topicObj.topic.trim()
              ? topicObj.topic.trim()
              : "Interview Preparation Topic",
          hours_allocated,
          focus_area:
            typeof topicObj.focus_area === "string" &&
            topicObj.focus_area.trim()
              ? topicObj.focus_area.trim()
              : "learning",
        };

        if (typeof topicObj.notes === "string" && topicObj.notes.trim()) {
          cleanTopic.notes = topicObj.notes.trim();
        }

        return cleanTopic;
      });

    const cleanDay: {
      day: number;
      topics: typeof topics;
      notes?: string;
    } = {
      day,
      topics,
    };

    if (typeof dayObj.notes === "string" && dayObj.notes.trim()) {
      cleanDay.notes = dayObj.notes.trim();
    }

    return cleanDay;
  });
}

export async function POST(req: Request) {
  try {
    let requestBody: Record<string, unknown>;
    try {
      const text = await req.text();
      requestBody = JSON.parse(text);
    } catch (error: any) {
      return new Response(
        JSON.stringify({
          error: "Invalid JSON in request body",
          details: error.message,
        }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    }

    const {
      job_title,
      company_name,
      job_level,
      number_of_days,
      hours_per_day,
      my_current_skills,
      required_job_skills,
    } = requestBody;

    if (
      !job_title ||
      !number_of_days ||
      !hours_per_day ||
      !my_current_skills ||
      !required_job_skills
    ) {
      return new Response(
        JSON.stringify({
          error: "Missing required fields",
          required: [
            "job_title",
            "number_of_days",
            "hours_per_day",
            "my_current_skills",
            "required_job_skills",
          ],
          received: Object.keys(requestBody),
        }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return new Response(JSON.stringify({ error: "API key not found" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }

    const daysCount = Math.min(60, Math.max(1, Number(number_of_days) || 7));
    const dailyHours = Math.min(12, Math.max(0.5, Number(hours_per_day) || 2));
    const currentSkillsList = Array.isArray(my_current_skills)
      ? my_current_skills.join(", ")
      : String(my_current_skills);
    const requiredSkillsList = Array.isArray(required_job_skills)
      ? required_job_skills.join(", ")
      : String(required_job_skills);
    const companyText =
      typeof company_name === "string" && company_name.trim()
        ? company_name.trim()
        : "a top tech company";
    const levelText =
      typeof job_level === "string" && job_level.trim()
        ? ` (${job_level.trim()} level)`
        : "";

    const genAI = new GoogleGenerativeAI(apiKey);
    const primaryModel =
      process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
    const modelsToTry = Array.from(
      new Set([
        primaryModel,
        "gemini-3.5-flash-lite",
        "gemini-flash-lite-latest",
      ]),
    );

    const generationConfig = {
      temperature: 0.7,
      topP: 0.95,
      topK: 40,
      maxOutputTokens: 8192,
      responseMimeType: "application/json",
    };

    const startDate = new Date();
    const interviewDate = new Date(
      Date.now() + daysCount * 24 * 60 * 60 * 1000,
    );

    const prompt = `Build a personalized ${daysCount}-day interview preparation study plan.

CANDIDATE PROFILE:
- Target Role: ${job_title}${levelText}
- Target Company: ${companyText}
- Preparation Window: ${daysCount} days (${startDate.toDateString()} to ${interviewDate.toDateString()})
- Daily Study Budget: ${dailyHours} hours/day
- Current Skills: ${currentSkillsList}
- Required Job Skills: ${requiredSkillsList}

RULES:
1. "study_plan" MUST contain exactly ${daysCount} entries numbered day 1 through ${daysCount}.
2. Prioritize learning missing/gap skills early, then schedule targeted revision and mock interviews near the interview date. If there are no skill gaps, create a focused deep-dive revision and mock-interview schedule.
3. For each day, the sum of "hours_allocated" across "topics" should equal ${dailyHours}.
4. Set "focus_area" to "learning", "revision", or "practice".
5. Include practical, actionable topic names and helpful concise "notes".

Return ONLY a valid JSON object matching this exact schema:
{
  "interview_date": "${interviewDate.toDateString()}",
  "preparation_start_date": "${startDate.toDateString()}",
  "study_plan": [
    {
      "day": 1,
      "topics": [
        {
          "topic": "Specific actionable topic",
          "hours_allocated": 1,
          "focus_area": "learning",
          "notes": "Brief tip or sub-topics"
        }
      ],
      "notes": "Short daily focus summary"
    }
  ]
}`;

    let rawText: string | null = null;
    let lastError: unknown = null;

    for (const modelName of modelsToTry) {
      try {
        const model = genAI.getGenerativeModel(
          { model: modelName, generationConfig },
          { timeout: 20_000 },
        );
        const result = await withTimeout(model.generateContent(prompt), 20_000);
        rawText = result.response.text();
        break;
      } catch (err) {
        lastError = err;
        console.warn(
          `[api/generate-studyplan] Model "${modelName}" failed, trying fallback:`,
          err instanceof Error ? err.message : err,
        );
      }
    }

    if (!rawText) {
      const msg =
        lastError instanceof Error ? lastError.message : "AI service error";
      return new Response(
        JSON.stringify({
          error: "Failed to communicate with Gemini API",
          details: msg,
        }),
        { status: 500, headers: { "Content-Type": "application/json" } },
      );
    }

    const parsed = extractJSON(rawText) as Record<string, unknown> | null;
    const sanitizedPlan = sanitizeStudyPlan(parsed?.study_plan);

    if (!parsed || sanitizedPlan.length === 0) {
      return new Response(
        JSON.stringify({
          error: "Failed to parse valid study plan JSON from Gemini",
        }),
        { status: 500, headers: { "Content-Type": "application/json" } },
      );
    }

    return new Response(
      JSON.stringify({
        interview_date:
          typeof parsed.interview_date === "string"
            ? parsed.interview_date
            : interviewDate.toDateString(),
        preparation_start_date:
          typeof parsed.preparation_start_date === "string"
            ? parsed.preparation_start_date
            : startDate.toDateString(),
        study_plan: sanitizedPlan,
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  } catch (error: any) {
    console.error("Unhandled error in /api/generate-studyplan:", error);
    return new Response(
      JSON.stringify({
        error: "Internal server error",
        details: error.message,
      }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
}
