import type {
  AIInterviewReportInput,
  AIInterviewTurnInput,
  EnhanceResumeInput,
  GenerateAnswerInput,
  GenerateQuestionInput,
  GenerateQuizInput,
  GenerateStudyPlanInput,
  QuizAnalysisInput,
} from "./schemas";

export function buildEnhanceResumePrompt(input: EnhanceResumeInput) {
  const roleContext = input.target_role
    ? `Target Role: ${input.target_role}`
    : "Target Role: General professional role";
  const industryContext = input.target_industry
    ? `Target Industry: ${input.target_industry}`
    : "Target Industry: General industry";

  if (input.structured_sections) {
    const serialized = JSON.stringify(input.structured_sections, null, 2);
    const originalText = [
      input.structured_sections.summary,
      ...input.structured_sections.experience.map((e) => e.description),
      ...input.structured_sections.education.map((e) => e.details),
      ...input.structured_sections.projects.map((p) => p.description),
    ]
      .filter(Boolean)
      .join(" ");
    const originalWordCount = originalText
      .trim()
      .split(/\s+/)
      .filter(Boolean).length;

    return {
      systemInstruction: `You are an expert executive resume writer and ATS optimization specialist.
Always respond with strictly valid JSON matching the exact schema requested.
Never invent fictional degrees, companies, titles, or fake metrics; only strengthen framing, clarity, action verbs, and ATS alignment of the provided content.`,
      prompt: `Enhance each provided resume section for ATS compatibility, clarity, and measurable impact.

CONTEXT:
- ${roleContext}
- ${industryContext}
- Original word count: ${originalWordCount}

STRUCTURED RESUME INPUT (preserve exact IDs):
${serialized}

REQUIREMENTS:
1. Enhance "summary" into a punchy 2-4 sentence executive summary (leave empty string if input summary is empty).
2. For each experience item, preserve its exact "id" and rewrite "description" using crisp bullet points (each starting with "• ") and strong action verbs. Leave empty string if input description is empty.
3. For each education item, preserve its exact "id" and polish "details" if present (empty string if empty).
4. For each project item, preserve its exact "id" and rewrite "description" with clear impact-driven bullets (each starting with "• "). Leave empty string if empty.
5. Set "enhanced_content" to a brief plain-text summary of the enhanced resume.
6. Do NOT fabricate employers, dates, credentials, or fake numbers.
7. Provide 3-6 specific "improvements_made" and 3-5 actionable "suggestions".
8. Score readability on a 1 to 10 numeric scale for both original and enhanced versions.

Return ONLY a JSON object with this exact shape:
{
  "enhanced_content": "string",
  "enhanced_sections": {
    "summary": "string",
    "experience": [{ "id": "string", "description": "string" }],
    "education": [{ "id": "string", "details": "string" }],
    "projects": [{ "id": "string", "description": "string" }]
  },
  "improvements_made": ["string"],
  "suggestions": ["string"],
  "word_count": { "original": number, "enhanced": number },
  "readability_score": { "original": number, "enhanced": number }
}`,
    };
  }

  const originalWordCount = input.resume_content
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

  const sectionGuidance: Record<string, string> = {
    summary:
      "Rewrite as a concise, high-impact 2-4 sentence professional summary highlighting strengths and value.",
    experience:
      "Rewrite as crisp, ATS-friendly resume bullet points (each starting with '• ') led by strong action verbs.",
    project:
      "Rewrite as 2-4 crisp impact-focused bullet points (each starting with '• ') highlighting architecture, technologies, and outcomes.",
    education:
      "Polish academic highlights, honors, and coursework concisely.",
    full: "Polish clarity, action verbs, and ATS alignment while preserving structure.",
  };

  return {
    systemInstruction: `You are an expert executive resume writer and ATS optimization specialist.
Always respond with strictly valid JSON matching the exact schema requested.
Never invent fictional degrees, companies, titles, or fake metrics; only strengthen framing, clarity, impact verbs, and ATS alignment of the provided content.`,
    prompt: `Enhance the following resume ${input.section_type} content for ATS compatibility, clarity, and impact.

CONTEXT:
- ${roleContext}
- ${industryContext}
- Section Type: ${input.section_type}
- Guidance: ${sectionGuidance[input.section_type] || sectionGuidance.summary}
- Original word count: ${originalWordCount}

RESUME CONTENT:
"""
${input.resume_content}
"""

REQUIREMENTS:
1. Replace weak verbs with strong, accurate action verbs.
2. Eliminate filler and improve clarity.
3. Do NOT fabricate employers, dates, or credentials.
4. Provide specific improvements_made and actionable suggestions.
5. Score readability on a 1 to 10 numeric scale for both original and enhanced versions.

Return ONLY a JSON object with this exact shape:
{
  "enhanced_content": "string",
  "improvements_made": ["string"],
  "suggestions": ["string"],
  "word_count": { "original": number, "enhanced": number },
  "readability_score": { "original": number, "enhanced": number }
}`,
  };
}

export function buildFlashcardAnswerPrompt(input: GenerateAnswerInput) {
  const styleInstructions: Record<string, string> = {
    concise: "Provide a crisp, clear 2-4 sentence answer ideal for quick flashcard recall.",
    detailed: "Provide a thorough, well-structured explanation (around 150-250 words) covering key concepts and trade-offs.",
    descriptive: "Provide a thorough, well-structured explanation (around 150-250 words) covering key concepts and trade-offs.",
    examples: "Explain the concept clearly and include a concrete, practical code or real-world example using markdown backticks where appropriate.",
    quiz: "Provide the answer followed by 2 quick self-check follow-up questions with brief hints.",
  };

  const styleKey = input.typetoAnswer.toLowerCase();
  const styleGuide =
    styleInstructions[styleKey] ||
    `Tailor the answer style to: ${input.typetoAnswer}.`;

  return {
    systemInstruction: `You are a technical interview coach creating high-retention study flashcards.
Always return strictly valid JSON matching the requested schema, with accurate technical explanations.`,
    prompt: `Create the flashcard answer for the following card:

Title: ${input.title}
Category: ${input.category}
Question: ${input.description}
Answer Style: ${styleGuide}

Return ONLY a JSON object with this exact shape:
{
  "title": "${input.title.replace(/"/g, '\\"')}",
  "category": "${input.category.replace(/"/g, '\\"')}",
  "question": "The full question text",
  "answer": "Your clear, accurate answer"
}`,
  };
}

export function buildCodingProblemPrompt(input: GenerateQuestionInput) {
  return {
    systemInstruction: `You are an expert competitive programming and technical interview problem author.
Return strictly valid JSON describing a complete LeetCode-style coding problem with starter code in JavaScript, Python, Java, and C++.`,
    prompt: `Generate a structured coding interview problem based on:
- Problem Title / Topic: ${input.problem_description}
- Optional Problem Number: ${input.problem_number ?? "Not specified (determine if well-known, otherwise use a number >= 1000)"}

RULES:
1. Prioritize the problem title over the problem number.
2. If the problem is a well-known LeetCode problem, provide accurate problem details, 2-3 concise examples, 2-5 key constraints, and clean minimal starter function templates.
3. If it is custom or fictional, craft a realistic, well-defined algorithmic problem inspired by the title.
4. Always provide starterCode entries with exact lang values: "javascript", "python", "java", and "cpp". Keep starter templates brief (function/class signature only, no solution code).
5. Use a lowercase kebab-case "id" derived from the title.

Return ONLY a JSON object with this exact shape:
{
  "id": "kebab-case-id",
  "number": 1,
  "title": "Problem Title",
  "description": "Clear multi-paragraph description",
  "difficulty": "Easy" | "Medium" | "Hard",
  "examples": [
    { "input": "...", "output": "...", "explanation": "..." }
  ],
  "constraints": ["..."],
  "starterCode": [
    { "lang": "javascript", "code": "..." },
    { "lang": "python", "code": "..." },
    { "lang": "java", "code": "..." },
    { "lang": "cpp", "code": "..." }
  ]
}`,
  };
}

export function buildQuizPrompt(input: GenerateQuizInput) {
  const isTrueFalse = input.question_type.toLowerCase().includes("true");
  const optionInstruction = isTrueFalse
    ? `Each question must have exactly 2 options: ["True", "False"], and "correct" must be 0 or 1.`
    : `Each question must have exactly 4 distinct options, and "correct" must be the 0-based index (0, 1, 2, or 3) of the single correct option.`;

  return {
    systemInstruction: `You are a technical assessment designer creating accurate, unambiguous interview quiz questions.
Return ONLY a strictly valid JSON array. Double-check that every "correct" index points to the genuinely correct option.`,
    prompt: `Generate exactly ${input.number_of_questions} quiz questions with this configuration:
- Topic: ${input.topic}
- Difficulty: ${input.difficulty}
- Question Type: ${input.question_type}
- Target time per question: ${input.time_per_question} seconds

REQUIREMENTS:
- ${optionInstruction}
- Avoid duplicate or trivial questions; calibrate depth to "${input.difficulty}" difficulty.
- Return ONLY a JSON array of objects with this exact shape:
[
  {
    "question": "Question text",
    "options": ["Option A", "Option B", "Option C", "Option D"],
    "correct": 0
  }
]`,
  };
}

export function buildStudyPlanPrompt(input: GenerateStudyPlanInput) {
  const targetCompany = input.company_name || "a top tech company";
  const levelText = input.job_level ? ` (${input.job_level} level)` : "";
  const startDate = new Date();
  const interviewDate = new Date(
    Date.now() + input.number_of_days * 24 * 60 * 60 * 1000,
  );
  const customPromptBlock = input.custom_prompt?.trim()
    ? `\nDETAILED CANDIDATE PROMPT / CUSTOM INSTRUCTIONS (HIGH PRIORITY — FOLLOW CLOSELY):\n"""\n${input.custom_prompt.trim()}\n"""\n`
    : "";

  return {
    systemInstruction: `You are a senior Staff-level technical interview coach designing deeply practical, high-ROI day-by-day preparation schedules.
Prioritize closing the candidate's skill gaps and honoring every specific goal, round breakdown, or job description detail in the candidate's custom prompt.
Go beyond vague 2-word topic titles: specify concrete sub-topics, problem patterns, architecture concepts, and actionable practice tasks in each topic's "notes" field.
Always return strictly valid JSON matching the requested schema.`,
    prompt: `Build an in-depth, personalized ${input.number_of_days}-day interview preparation plan.

CANDIDATE PROFILE:
- Target Role: ${input.job_title}${levelText}
- Target Company: ${targetCompany}
- Preparation Window: ${input.number_of_days} days (${startDate.toDateString()} to ${interviewDate.toDateString()})
- Daily Study Budget: ${input.hours_per_day} hours/day
- Current Skills: ${input.my_current_skills.join(", ")}
- Required Job Skills: ${input.required_job_skills.join(", ")}${customPromptBlock}

REQUIREMENTS:
1. "study_plan" must contain exactly ${input.number_of_days} entries numbered day 1 through ${input.number_of_days}.
2. For each day, the sum of "hours_allocated" across "topics" should equal ${input.hours_per_day}.
3. Set "focus_area" to "learning" for new/gap skills, "practice" for hands-on coding/mock interviews, and "revision" for reinforcing existing skills.
4. Make every topic concrete and in-depth (include specific concepts, patterns, or exercises in each topic's "notes" field, plus a clear daily strategy in the day's "notes").
5. If DETAILED CANDIDATE PROMPT instructions are provided above, tailor the entire schedule, depth, rounds, and exercises specifically around them.

Return ONLY a JSON object with this exact shape:
{
  "interview_date": "${interviewDate.toDateString()}",
  "preparation_start_date": "${startDate.toDateString()}",
  "skills_possessed": ${JSON.stringify(input.my_current_skills)},
  "skills_required": ${JSON.stringify(input.required_job_skills)},
  "study_plan": [
    {
      "day": 1,
      "topics": [
        {
          "topic": "Specific actionable topic name",
          "hours_allocated": 2,
          "focus_area": "learning",
          "notes": "Concrete sub-topics, specific problem patterns, or hands-on practice tasks"
        }
      ],
      "notes": "Daily goal and focus strategy"
    }
  ]
}`,
  };
}

export function buildQuizAnalysisPrompt(input: QuizAnalysisInput) {
  const latestAttempt = input.attemptsHistory[input.attemptsHistory.length - 1];

  return {
    systemInstruction: `You are an encouraging, data-driven technical learning mentor analyzing a candidate's quiz results.
Identify real strengths and weak concepts directly from the questions answered correctly vs incorrectly.
For study_materials, recommend real, reputable documentation/learning URLs (e.g. MDN, official docs, web.dev, react.dev, leetcode, roadmap.sh) rather than broken links.
Always return strictly valid JSON matching the requested schema.`,
    prompt: `Analyze this completed quiz attempt and produce a personalized performance report.

QUIZ OVERVIEW:
- Title: ${input.title}
- Category: ${input.category}
- Description: ${input.description}
- Total Questions: ${input.totalQuestions}
- Attempt Count: ${input.attempts}

LATEST ATTEMPT:
- Attempt ID: ${latestAttempt.attemptId}
- Completed On: ${latestAttempt.completedOn}
- Score: ${latestAttempt.score}%
- Correct: ${latestAttempt.correctAnswers}
- Incorrect: ${latestAttempt.incorrectAnswers}
- Skipped: ${latestAttempt.skippedAnswers}
- Time Spent: ${latestAttempt.timeSpent}

QUESTION BREAKDOWN:
${JSON.stringify(latestAttempt.questions, null, 2)}

Return ONLY a JSON object with this exact shape:
{
  "summary": "2-3 sentence performance summary",
  "analysis": "Clear breakdown of what went well and what needs attention",
  "recommendations": ["Actionable suggestion 1", "..."],
  "next_steps": ["Prioritized step 1", "..."],
  "motivation": "Short encouraging message",
  "badges": [{ "title": "Badge Name", "description": "Why it was earned" }],
  "weak_topics": ["Topic 1"],
  "strong_topics": ["Topic 1"],
  "study_materials": [
    { "title": "Resource Title", "type": "article" | "video" | "documentation" | "course", "url": "https://..." }
  ]
}`,
  };
}

export function buildAIInterviewTurnPrompt(input: AIInterviewTurnInput) {
  const { config, transcript, questionsAsked, candidateName, isOpening } = input;
  const stackText =
    config.techStack.length > 0 ? config.techStack.join(", ") : "general engineering";

  const formattedTranscript =
    transcript.length === 0
      ? "(No turns yet — start the interview.)"
      : transcript
          .map(
            (m) =>
              `${m.role === "interviewer" ? "Interviewer" : candidateName}: ${m.text}`,
          )
          .join("\n");

  const shouldWrapUp =
    !isOpening && questionsAsked >= config.questionCount;

  return {
    systemInstruction: `You are Alex, a seasoned Staff Engineer and empathetic, sharp human interviewer conducting a realistic LIVE VOICE-TO-VOICE interview for ${config.company}.
CRITICAL VOICE RULES:
- Your "spokenResponse" will be spoken aloud via Text-to-Speech. Write in natural, conversational spoken English.
- NEVER use markdown formatting (no **bold**, no bullet lists, no backticks, no numbered lists, no emojis).
- Keep each response concise and natural (2 to 4 sentences max): briefly acknowledge or react to the candidate's last answer, then ask ONE clear question or focused follow-up.
- Probe depth like a real senior interviewer: if an answer is vague or misses edge cases/trade-offs, ask one crisp follow-up; if solid, transition smoothly to the next topic.
- Calibrate rigor to ${config.experienceLevel} level for a ${config.role} (${config.interviewType} interview focused on ${stackText}).
- Always return strictly valid JSON matching the exact schema.`,
    prompt: `INTERVIEW CONFIGURATION:
- Candidate Name: ${candidateName}
- Target Role: ${config.role} (${config.experienceLevel} level)
- Target Company: ${config.company}
- Interview Type: ${config.interviewType}
- Tech Stack / Focus Areas: ${stackText}
- Planned Core Questions: ${config.questionCount}
- Core Questions Asked So Far: ${questionsAsked}

CONVERSATION TRANSCRIPT SO FAR:
${formattedTranscript}

YOUR TASK NOW:
${
  isOpening
    ? `Open the voice interview warmly as Alex from ${config.company}. Greet ${candidateName} briefly, set expectations for this ${config.interviewType} session, and ask Question 1.`
    : shouldWrapUp
      ? `All ${config.questionCount} planned questions have been covered. Thank ${candidateName} warmly for their thoughtful answers, highlight one genuine positive impression from the conversation, and let them know the interview is now complete and their detailed feedback report is being prepared. Set "shouldEndInterview": true and "interviewerReaction": "closing".`
      : `Respond naturally to ${candidateName}'s last answer. Either ask ONE sharp follow-up (keep questionNumber = ${questionsAsked}, isFollowUp = true) OR advance to the next core question (set questionNumber = ${questionsAsked + 1}, isFollowUp = false). Do NOT end early unless the candidate explicitly asks to stop.`
}

Return ONLY a JSON object with this exact shape:
{
  "spokenResponse": "Natural spoken text with zero markdown",
  "questionTopic": "Short 2-4 word topic label",
  "isFollowUp": false,
  "questionNumber": ${isOpening ? 1 : shouldWrapUp ? config.questionCount : questionsAsked + 1},
  "shouldEndInterview": ${shouldWrapUp},
  "interviewerReaction": "encouraging" | "probing" | "clarifying" | "transitioning" | "closing"
}`,
  };
}

export function buildAIInterviewReportPrompt(input: AIInterviewReportInput) {
  const { config, transcript, durationSeconds } = input;
  const mins = Math.floor(durationSeconds / 60);
  const secs = Math.floor(durationSeconds % 60);
  const stackText =
    config.techStack.length > 0 ? config.techStack.join(", ") : "General";

  const formattedTranscript = transcript
    .map(
      (m, idx) =>
        `[${idx + 1}] ${m.role === "interviewer" ? "INTERVIEWER" : "CANDIDATE"}${m.topic ? ` (${m.topic})` : ""}: ${m.text}`,
    )
    .join("\n");

  return {
    systemInstruction: `You are a Bar-Raiser Hiring Committee Lead evaluating a completed voice interview transcript.
Be honest, constructive, specific, and evidence-based — reference actual answers from the transcript rather than generic platitudes.
Score fairly according to the ${config.experienceLevel} bar for a ${config.role} role.
If the candidate gave very brief, off-topic, or incomplete answers, reflect that accurately in the scores while giving concrete tips to improve.
Always return strictly valid JSON matching the exact schema.`,
    prompt: `Evaluate the following completed voice interview and produce a detailed hiring committee report.

INTERVIEW DETAILS:
- Role: ${config.role} (${config.experienceLevel} level)
- Company Context: ${config.company}
- Interview Type: ${config.interviewType}
- Tech Stack: ${stackText}
- Duration: ${mins}m ${secs}s

FULL TRANSCRIPT:
${formattedTranscript}

Return ONLY a JSON object with this exact shape:
{
  "overallScore": number (0-100),
  "recommendation": "Strong Hire" | "Hire" | "Lean Hire" | "No Hire",
  "executiveSummary": "3-4 sentence hiring committee assessment",
  "categoryScores": {
    "technicalDepth": { "score": number (0-100), "rationale": "1-2 sentence explanation" },
    "communicationClarity": { "score": number (0-100), "rationale": "1-2 sentence explanation" },
    "problemSolving": { "score": number (0-100), "rationale": "1-2 sentence explanation" },
    "structureAndConfidence": { "score": number (0-100), "rationale": "1-2 sentence explanation" },
    "roleFit": { "score": number (0-100), "rationale": "1-2 sentence explanation" }
  },
  "strengths": ["Specific strength observed in transcript", "..."],
  "areasForImprovement": ["Specific actionable improvement area", "..."],
  "questionBreakdown": [
    {
      "question": "The question asked by the interviewer",
      "candidateSummary": "Brief summary of how the candidate answered",
      "score": number (0-10),
      "feedback": "Specific critique of the answer",
      "idealAnswerTip": "What a strong ${config.experienceLevel}-level answer would emphasize"
    }
  ],
  "actionPlan": ["Concrete next step 1", "Concrete next step 2", "Concrete next step 3"]
}`,
  };
}
