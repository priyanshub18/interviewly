import type { Id } from "../../../../../convex/_generated/dataModel";

export interface StudyPlanTopic {
  topic: string;
  hours_allocated: number;
  focus_area: string;
  notes?: string;
  completed?: boolean;
}

export interface StudyPlanDay {
  day: number;
  topics?: StudyPlanTopic[];
  notes?: string;
}

export interface SavedStudyPlanRecord {
  _id: Id<"studyPlans">;
  jobTitle: string;
  companyName: string;
  jobLevel: string;
  userSkills: string[];
  requiredSkills: string[];
  prepDays: number;
  hoursPerDay: number;
  studyPlan: StudyPlanDay[];
  completedTopics?: string[];
  createdAt: number;
  updatedAt: number;
}

export function getTopicKey(dayNumber: number, topicIndex: number): string {
  return `${dayNumber}-${topicIndex}`;
}

/**
 * Strictly sanitizes AI-generated or loaded study plan arrays so they always
 * pass Convex's strict schema validators (no null values, no NaN, no extra keys).
 */
export function sanitizeStudyPlanForDb(
  rawPlan: unknown,
  includeCompleted = false,
): StudyPlanDay[] {
  if (!Array.isArray(rawPlan)) return [];

  return rawPlan.map((rawDay, dayIdx) => {
    const dayObj =
      rawDay && typeof rawDay === "object"
        ? (rawDay as Record<string, unknown>)
        : {};

    const parsedDay = Number(dayObj.day);
    const day =
      Number.isFinite(parsedDay) && parsedDay >= 0
        ? Math.floor(parsedDay)
        : dayIdx + 1;

    const rawTopics = Array.isArray(dayObj.topics) ? dayObj.topics : [];
    const topics: StudyPlanTopic[] = rawTopics
      .filter((t) => t && typeof t === "object")
      .map((rawTopic) => {
        const topicObj = rawTopic as Record<string, unknown>;
        const parsedHours = Number(topicObj.hours_allocated);
        const hours_allocated =
          Number.isFinite(parsedHours) && parsedHours >= 0
            ? Math.round(parsedHours * 10) / 10
            : 1;

        const focusRaw =
          typeof topicObj.focus_area === "string" && topicObj.focus_area.trim()
            ? topicObj.focus_area.trim()
            : "learning";

        const topicName =
          typeof topicObj.topic === "string" && topicObj.topic.trim()
            ? topicObj.topic.trim()
            : "Interview Preparation Topic";

        const cleanTopic: StudyPlanTopic = {
          topic: topicName,
          hours_allocated,
          focus_area: focusRaw,
        };

        if (typeof topicObj.notes === "string" && topicObj.notes.trim()) {
          cleanTopic.notes = topicObj.notes.trim();
        }

        if (includeCompleted && typeof topicObj.completed === "boolean") {
          cleanTopic.completed = topicObj.completed;
        }

        return cleanTopic;
      });

    const cleanDay: StudyPlanDay = {
      day,
      topics,
    };

    if (typeof dayObj.notes === "string" && dayObj.notes.trim()) {
      cleanDay.notes = dayObj.notes.trim();
    }

    return cleanDay;
  });
}

export function extractCompletedTopics(
  studyPlan: StudyPlanDay[],
  completedTopicsField?: string[],
): string[] {
  const keys = new Set<string>(
    Array.isArray(completedTopicsField) ? completedTopicsField : [],
  );

  for (const day of studyPlan) {
    (day.topics || []).forEach((topic, idx) => {
      if (topic.completed) {
        keys.add(getTopicKey(day.day, idx));
      }
    });
  }

  return Array.from(keys);
}

export function applyCompletedTopics(
  studyPlan: StudyPlanDay[],
  completedKeys: Set<string> | string[],
): StudyPlanDay[] {
  const keySet =
    completedKeys instanceof Set ? completedKeys : new Set(completedKeys);

  return studyPlan.map((day) => ({
    ...day,
    topics: (day.topics || []).map((topic, idx) => ({
      ...topic,
      completed: keySet.has(getTopicKey(day.day, idx)),
    })),
  }));
}

export function computePlanProgress(
  studyPlan: StudyPlanDay[],
  completedKeys: Set<string> | string[],
) {
  const keySet =
    completedKeys instanceof Set ? completedKeys : new Set(completedKeys);

  let totalTopics = 0;
  let completedTopics = 0;
  let totalHours = 0;
  let completedHours = 0;
  let completedDays = 0;

  for (const day of studyPlan) {
    const topics = day.topics || [];
    let dayDoneCount = 0;

    topics.forEach((topic, idx) => {
      totalTopics += 1;
      const hrs = Number.isFinite(topic.hours_allocated)
        ? topic.hours_allocated
        : 0;
      totalHours += hrs;

      const isDone =
        keySet.has(getTopicKey(day.day, idx)) || Boolean(topic.completed);
      if (isDone) {
        completedTopics += 1;
        completedHours += hrs;
        dayDoneCount += 1;
      }
    });

    if (topics.length > 0 && dayDoneCount === topics.length) {
      completedDays += 1;
    }
  }

  const percentage =
    totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;

  return {
    totalTopics,
    completedTopics,
    totalHours: Math.round(totalHours * 10) / 10,
    completedHours: Math.round(completedHours * 10) / 10,
    totalDays: studyPlan.length,
    completedDays,
    percentage,
  };
}
