import { GoogleGenerativeAI } from "@google/generative-ai";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

// Define interfaces for the response
interface Example {
  input: string;
  output: string;
  explanation?: string;
}

interface CodeSnippet {
  lang: string;
  code: string;
}

interface LeetCodeProblem {
  id: string;
  number: number;
  title: string;
  description: string;
  difficulty: "Easy" | "Medium" | "Hard";
  examples: Example[];
  constraints: string[];
  starterCode: CodeSnippet[];
}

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

/**
 * Extracts and parses JSON from various string formats
 */
function extractJSON(input: string | object): any {
  try {
    if (typeof input === "object") return input;

    if (typeof input === "string") {
      const backtickMatch = input.match(/```json([\s\S]*?)```/);
      if (backtickMatch) {
        try {
          return JSON.parse(backtickMatch[1].trim());
        } catch (error) {
          console.error("Error parsing JSON from backticks:", error);
          return null;
        }
      }

      try {
        return JSON.parse(input);
      } catch (error) {
        console.error("Error parsing direct JSON:", error);
        return null;
      }
    }
    console.error("No valid JSON could be extracted");
    return null;
  } catch (error) {
    console.error("Unexpected error in extractJSON function:", error);
    return null;
  }
}

/**
 * Validates that the response matches the LeetCodeProblem interface
 */
function validateLeetCodeProblem(data: any): LeetCodeProblem | null {
  // Basic validation
  if (!data || typeof data !== "object") return null;

  const requiredFields = [
    "id",
    "number",
    "title",
    "description",
    "difficulty",
    "examples",
    "constraints",
    "starterCode",
  ];

  for (const field of requiredFields) {
    if (!data[field]) {
      console.error(`Missing required field: ${field}`);
      return null;
    }
  }

  // Check difficulty is valid
  if (!["Easy", "Medium", "Hard"].includes(data.difficulty)) {
    console.error(`Invalid difficulty: ${data.difficulty}`);
    return null;
  }

  // Validate examples and starterCode are arrays
  if (
    !Array.isArray(data.examples) ||
    !Array.isArray(data.constraints) ||
    !Array.isArray(data.starterCode)
  ) {
    console.error("examples, constraints, and starterCode must be arrays");
    return null;
  }

  return data as LeetCodeProblem;
}

/**
 * Convert the old starterCode format to the new CodeSnippet[] format
 */
function convertStarterCode(starterCode: any): CodeSnippet[] {
  if (!starterCode || typeof starterCode !== "object") return [];

  return Object.entries(starterCode).map(([lang, code]) => ({
    lang,
    code: code as string,
  }));
}

export async function POST(req: Request) {
  try {
    // Improved error handling for request body parsing
    let requestBody;
    try {
      const text = await req.text();
      requestBody = JSON.parse(text);
    } catch (error: any) {
      console.error("Error parsing request body:", error);
      return new Response(
        JSON.stringify({
          error: "Invalid JSON in request body",
          details: error.message,
          position: error.message.match(/position (\d+)/)?.[1] || "unknown",
        }),
        {
          status: 400,
          headers: {
            "Content-Type": "application/json",
          },
        },
      );
    }

    const { problem_number, problem_description } = requestBody;

    // Validate required fields
    if (!problem_description) {
      return new Response(
        JSON.stringify({
          error: "Missing required fields",
          required: ["problem_number", "problem_description"],
          received: Object.keys(requestBody),
        }),
        {
          status: 400,
          headers: {
            "Content-Type": "application/json",
          },
        },
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return new Response(JSON.stringify({ error: "API key not found" }), {
        status: 500,
        headers: {
          "Content-Type": "application/json",
        },
      });
    }

    try {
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
        maxOutputTokens: 4096,
        responseMimeType: "application/json",
      };

      const prompt = `You are given a LeetCode problem with the following details:
• LeetCode Problem Title: ${problem_description}
• (Optional) LeetCode Problem Number: ${problem_number || "Not specified"}

Your tasks:
1. Give higher priority to the problem title than the problem number.
2. If the given problem number is incorrect or missing, try to determine the correct one based on the title.
3. If the problem does not exist or the title is invalid, generate a realistic and original LeetCode-style problem using the given title as inspiration.

Return ONLY a valid JSON object matching this exact structure:
{
  "id": "kebab-case-id",
  "number": 1,
  "title": "Problem Title",
  "description": "Clear problem description",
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
}

Important:
- Return ONLY valid JSON with no explanation, text, or markdown around it.
- Include 2-3 concise examples, 2-5 constraints, and clean minimal starter code templates for "javascript", "python", "java", and "cpp".`;

      try {
        let rawText: string | null = null;
        let lastError: unknown = null;

        for (const modelName of modelsToTry) {
          try {
            const model = genAI.getGenerativeModel(
              {
                model: modelName,
                generationConfig,
              },
              { timeout: 15_000 },
            );
            const result = await withTimeout(
              model.generateContent(prompt),
              15_000,
            );
            rawText = result.response.text();
            break;
          } catch (err) {
            lastError = err;
            console.warn(
              `[api/generate-questions] Model "${modelName}" failed, trying fallback:`,
              err instanceof Error ? err.message : err,
            );
          }
        }

        if (!rawText) {
          throw lastError ?? new Error("All Gemini models failed to respond");
        }

        let responseData = extractJSON(rawText);

        if (!responseData) {
          return new Response(
            JSON.stringify({
              error: "Failed to parse JSON response from Gemini",
            }),
            {
              status: 500,
              headers: {
                "Content-Type": "application/json",
              },
            },
          );
        }

        // Handle old format response (convert if needed)
        if (
          responseData.starterCode &&
          typeof responseData.starterCode === "object" &&
          !Array.isArray(responseData.starterCode)
        ) {
          responseData.starterCode = convertStarterCode(
            responseData.starterCode,
          );
        }

        // Ensure number field is present and is a number
        if (!responseData.number && problem_number) {
          responseData.number = parseInt(problem_number, 10);
        }

        // Validate the response structure
        const validatedResponse = validateLeetCodeProblem(responseData);

        if (!validatedResponse) {
          return new Response(
            JSON.stringify({
              error: "Invalid response structure from Gemini",
              received: responseData,
            }),
            {
              status: 500,
              headers: {
                "Content-Type": "application/json",
              },
            },
          );
        }

        return new Response(JSON.stringify(validatedResponse), {
          status: 200,
          headers: {
            "Content-Type": "application/json",
          },
        });
      } catch (error: any) {
        console.error("Error in Gemini communication:", error);
        return new Response(
          JSON.stringify({
            error: "Failed to communicate with Gemini API",
            details: error.message,
          }),
          {
            status: 500,
            headers: {
              "Content-Type": "application/json",
            },
          },
        );
      }
    } catch (error: any) {
      console.error("Error initializing Gemini API:", error);
      return new Response(
        JSON.stringify({
          error: "Failed to initialize Gemini API",
          details: error.message,
        }),
        {
          status: 500,
          headers: {
            "Content-Type": "application/json",
          },
        },
      );
    }
  } catch (error: any) {
    console.error("Unhandled error in POST handler:", error);
    return new Response(
      JSON.stringify({
        error: "Internal server error",
        details: error.message,
      }),
      {
        status: 500,
        headers: {
          "Content-Type": "application/json",
        },
      },
    );
  }
}
