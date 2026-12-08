import { buildSpeechFeedbackNote } from "@/lib/speech-metrics";
import {
  MAX_INTERVIEW_QUESTIONS,
  type AnswerEvaluation,
  type ApiKeysConfig,
  type EngineProvider,
  type FinalReport,
  type InterviewQuestion,
  type InterviewTurn,
  type ResumeProfile,
  type ResumeProject,
  type SpeechTelemetry,
} from "@/types/interview";

// ============================================================================
// 1. RESUME EXTRACTION (LLM + DETERMINISTIC RESUME PARSER)
// ============================================================================

const KNOWN_SKILLS = [
  "TypeScript",
  "JavaScript",
  "React",
  "Next.js",
  "Vue",
  "Angular",
  "Node.js",
  "Go",
  "Golang",
  "Rust",
  "Python",
  "Java",
  "C++",
  "C#",
  "PostgreSQL",
  "MySQL",
  "MongoDB",
  "Redis",
  "Kafka",
  "Apache Kafka",
  "RabbitMQ",
  "GraphQL",
  "gRPC",
  "Kubernetes",
  "Docker",
  "Terraform",
  "AWS",
  "GCP",
  "Azure",
  "WebGL",
  "Three.js",
  "OpenTelemetry",
  "Prometheus",
  "PyTorch",
  "TensorFlow",
  "LLM",
  "RAG",
  "pgvector",
  "Spark",
  "Microservices",
  "CI/CD",
  "System Design",
  "Distributed Systems",
];

function extractResumeLocally(
  resumeText: string,
  targetRoleOverride?: string
): ResumeProfile {
  const lines = resumeText
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  const candidateName =
    lines[0] && lines[0].length < 55 && !lines[0].includes("@")
      ? lines[0].replace(/[|•]/g, "").trim()
      : "Candidate";

  const roleLine =
    targetRoleOverride?.trim() ||
    lines.find(
      (l, i) =>
        i > 0 &&
        i < 5 &&
        /engineer|developer|architect|lead|scientist|manager|designer|director/i.test(
          l
        )
    ) ||
    "Senior Software Engineer";

  const yearsMatch = resumeText.match(/(\d{1,2})\+?\s*years?/i);
  const yearsOfExperience = yearsMatch ? Math.min(30, Number(yearsMatch[1])) : 4;

  let seniority: ResumeProfile["seniority"] = "Senior";
  if (/staff|principal|distinguished/i.test(resumeText)) {
    seniority = "Staff / Principal";
  } else if (/lead|architect|manager|director|vp/i.test(resumeText)) {
    seniority = "Lead / Architect";
  } else if (yearsOfExperience <= 3 && !/senior/i.test(resumeText)) {
    seniority = "Mid-Level";
  }

  const lower = resumeText.toLowerCase();
  const skills = KNOWN_SKILLS.filter((skill) => {
    const escaped = skill.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, "i").test(lower);
  });

  if (skills.length === 0) {
    skills.push("System Architecture", "API Design", "Cloud Infrastructure");
  }

  // Extract bullet points or substantive sentences as projects/experiences
  const bulletLines = lines
    .filter((l) => /^[•\-*]/.test(l) || l.length > 55)
    .filter(
      (l) =>
        !/^(summary|experience|skills|education|projects|contact)/i.test(l) &&
        l !== candidateName &&
        l !== roleLine
    );

  const projects: ResumeProject[] = [];
  const usedTitles = new Set<string>();

  for (const line of bulletLines) {
    const clean = line.replace(/^[•\-*\s]+/, "").trim();
    if (clean.length < 35) continue;

    const lineSkills = skills.filter((s) =>
      clean.toLowerCase().includes(s.toLowerCase())
    );
    const metricMatches =
      clean.match(
        /\b\d+(?:\.\d+)?(?:%|ms|s|x|k|m|b|\+)?(?:\s*(?:latency|throughput|users|tenants|events|uptime|reduction|faster|spend|mttr))?/gi
      ) || [];

    const title = buildProjectAnchorTitle(clean, lineSkills);
    if (usedTitles.has(title)) continue;
    usedTitles.add(title);

    projects.push({
      title,
      summary: clean,
      technologies: lineSkills.slice(0, 5),
      metrics: metricMatches.slice(0, 3),
    });

    if (projects.length >= 6) break;
  }

  if (projects.length === 0) {
    projects.push({
      title: `${roleLine} Core Architecture`,
      summary: resumeText.slice(0, 260),
      technologies: skills.slice(0, 4),
      metrics: [],
    });
  }

  const domains: string[] = [];
  if (/kafka|distributed|microservice|raft|consensus|pipeline/i.test(resumeText)) {
    domains.push("Distributed Systems & Scalability");
  }
  if (/react|next\.js|webgl|three\.js|frontend|ui|typescript/i.test(resumeText)) {
    domains.push("Frontend Performance & Rendering");
  }
  if (/llm|rag|ai|ml|pytorch|vector|embedding/i.test(resumeText)) {
    domains.push("Production AI / LLM Systems");
  }
  if (/kubernetes|aws|gcp|prometheus|opentelemetry|slo|ci\/cd/i.test(resumeText)) {
    domains.push("Cloud Reliability & Observability");
  }
  if (/postgres|redis|sql|database|billing|transaction/i.test(resumeText)) {
    domains.push("Data Consistency & Storage");
  }
  if (domains.length === 0) {
    domains.push("System Design", "Technical Leadership", "Production Reliability");
  }

  const achievements = projects
    .flatMap((p) => (p.metrics.length > 0 ? [p.summary] : []))
    .slice(0, 4);

  return {
    candidateName,
    headlineRole: roleLine.replace(/[•|]/g, "").trim(),
    seniority,
    yearsOfExperience,
    skills: skills.slice(0, 14),
    domains,
    projects,
    achievements,
    rawSummary: `${candidateName} (${seniority} ${roleLine}) with strengths in ${skills
      .slice(0, 6)
      .join(", ")}.`,
  };
}

function buildProjectAnchorTitle(line: string, lineSkills: string[]): string {
  const dashSplit = line.split(/[—–-]/);
  if (dashSplit[0] && dashSplit[0].trim().length >= 5 && dashSplit[0].trim().length <= 42) {
    return dashSplit[0].trim();
  }
  const words = line
    .replace(/[^a-zA-Z0-9\s/+.-]/g, "")
    .split(/\s+/)
    .filter((w) => w.length > 2)
    .slice(0, 5)
    .join(" ");
  if (words.length > 8) return words;
  return lineSkills.length > 0 ? `${lineSkills[0]} Initiative` : "Key Initiative";
}

// ============================================================================
// 2. LLM CALL HELPER (GEMINI / OPENAI)
// ============================================================================

function resolveProvider(config?: ApiKeysConfig): {
  provider: EngineProvider;
  apiKey?: string;
} {
  const reqPref = config?.provider ?? "auto";
  const userKey = config?.apiKey?.trim();

  if (reqPref === "local") {
    return { provider: "local-adaptive" };
  }

  if (reqPref === "gemini" && (userKey || process.env.GEMINI_API_KEY)) {
    return {
      provider: "gemini",
      apiKey: userKey || process.env.GEMINI_API_KEY,
    };
  }

  if (reqPref === "openai" && (userKey || process.env.OPENAI_API_KEY)) {
    return {
      provider: "openai",
      apiKey: userKey || process.env.OPENAI_API_KEY,
    };
  }

  if (reqPref === "auto") {
    if (userKey) {
      if (userKey.startsWith("sk-")) {
        return { provider: "openai", apiKey: userKey };
      }
      return { provider: "gemini", apiKey: userKey };
    }
    if (process.env.GEMINI_API_KEY) {
      return { provider: "gemini", apiKey: process.env.GEMINI_API_KEY };
    }
    if (process.env.OPENAI_API_KEY) {
      return { provider: "openai", apiKey: process.env.OPENAI_API_KEY };
    }
  }

  return { provider: "local-adaptive" };
}

async function callLLMJson<T>(
  provider: EngineProvider,
  apiKey: string | undefined,
  systemPrompt: string,
  userPrompt: string
): Promise<T | null> {
  if (!apiKey || provider === "local-adaptive") return null;

  try {
    if (provider === "gemini") {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        apiKey
      )}`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: "user", parts: [{ text: userPrompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.35,
          },
        }),
      });
      if (!res.ok) return null;
      const data = await res.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) return null;
      return JSON.parse(stripJsonFences(rawText)) as T;
    }

    if (provider === "openai") {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          response_format: { type: "json_object" },
          temperature: 0.35,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
        }),
      });
      if (!res.ok) return null;
      const data = await res.json();
      const rawText = data?.choices?.[0]?.message?.content;
      if (!rawText) return null;
      return JSON.parse(stripJsonFences(rawText)) as T;
    }
  } catch {
    return null;
  }

  return null;
}

function stripJsonFences(text: string): string {
  return text
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();
}

// ============================================================================
// 3. START INTERVIEW -> PARSE RESUME + GENERATE QUESTION 1 OF 10
// ============================================================================

export async function startInterviewFromResume(
  resumeText: string,
  targetRoleOverride?: string,
  apiConfig?: ApiKeysConfig
): Promise<{
  profile: ResumeProfile;
  firstQuestion: InterviewQuestion;
  providerUsed: EngineProvider;
}> {
  const { provider, apiKey } = resolveProvider(apiConfig);
  const localProfile = extractResumeLocally(resumeText, targetRoleOverride);

  if (provider !== "local-adaptive" && apiKey) {
    const systemPrompt = `You are a Principal Engineering Interviewer conducting a strict 10-question high-level spoken interview grounded in the candidate's resume.
Return strict JSON with keys:
{
  "profile": {
    "candidateName": string,
    "headlineRole": string,
    "seniority": "Mid-Level" | "Senior" | "Staff / Principal" | "Lead / Architect",
    "yearsOfExperience": number,
    "skills": string[],
    "domains": string[],
    "projects": [{ "title": string, "summary": string, "technologies": string[], "metrics": string[] }],
    "achievements": string[],
    "rawSummary": string
  },
  "firstQuestion": {
    "topic": string,
    "resumeAnchor": string,
    "prompt": string,
    "evaluationFocus": string
  }
}
Rules for firstQuestion:
- Must be Question 1 of 10 (high-level system architecture, trade-offs, scalability, or ownership decision—never basic syntax trivia).
- Must directly cite a specific project, architecture, or metric from the resume.
- Keep prompt conversational and clear for spoken delivery (2-3 sentences max).`;

    const llmResult = await callLLMJson<{
      profile: ResumeProfile;
      firstQuestion: Omit<InterviewQuestion, "index" | "kind">;
    }>(
      provider,
      apiKey,
      systemPrompt,
      `Target Role Override: ${targetRoleOverride || "None"}\n\nRESUME:\n${resumeText.slice(0, 9000)}`
    );

    if (llmResult?.profile && llmResult?.firstQuestion?.prompt) {
      return {
        profile: llmResult.profile,
        firstQuestion: {
          index: 1,
          kind: "CORE",
          topic: llmResult.firstQuestion.topic || "Flagship Architecture",
          resumeAnchor:
            llmResult.firstQuestion.resumeAnchor ||
            llmResult.profile.projects[0]?.title ||
            "Primary Experience",
          prompt: llmResult.firstQuestion.prompt,
          evaluationFocus:
            llmResult.firstQuestion.evaluationFocus ||
            "Architectural trade-offs, bottlenecks, and ownership decisions.",
        },
        providerUsed: provider,
      };
    }
  }

  const firstQuestion = generateLocalCoreQuestion(localProfile, 1, []);
  return {
    profile: localProfile,
    firstQuestion,
    providerUsed: "local-adaptive",
  };
}

// ============================================================================
// 4. EVALUATE SPOKEN ANSWER & DECIDE NEXT QUESTION (IN-BUDGET FOLLOW-UP vs CORE)
// ============================================================================

export async function processInterviewTurn(params: {
  resumeText: string;
  profile: ResumeProfile;
  previousTurns: InterviewTurn[];
  currentQuestion: InterviewQuestion;
  spokenAnswer: string;
  telemetry: SpeechTelemetry;
  apiConfig?: ApiKeysConfig;
}): Promise<{
  completedTurn: InterviewTurn;
  nextQuestion: InterviewQuestion | null;
  finalReport: FinalReport | null;
  providerUsed: EngineProvider;
}> {
  const {
    resumeText,
    profile,
    previousTurns,
    currentQuestion,
    spokenAnswer,
    telemetry,
    apiConfig,
  } = params;

  const { provider, apiKey } = resolveProvider(apiConfig);
  const currentIndex = currentQuestion.index;
  const remainingSlots = MAX_INTERVIEW_QUESTIONS - currentIndex;

  // Count consecutive follow-ups in the current thread so we don't over-fixate on 1 topic
  let consecutiveFollowUps = 0;
  if (currentQuestion.kind === "FOLLOW_UP") {
    consecutiveFollowUps = 1;
    for (let i = previousTurns.length - 1; i >= 0; i--) {
      if (previousTurns[i].question.kind === "FOLLOW_UP") {
        consecutiveFollowUps++;
      } else {
        break;
      }
    }
  }

  let evaluation: AnswerEvaluation | null = null;
  let nextQuestion: InterviewQuestion | null = null;
  let usedProvider: EngineProvider = "local-adaptive";

  if (provider !== "local-adaptive" && apiKey) {
    const historyDigest = previousTurns
      .map(
        (t) =>
          `Q${t.question.index} [${t.question.kind}${
            t.question.parentIndex ? ` -> Q${t.question.parentIndex}` : ""
          } | ${t.question.topic}]: ${t.question.prompt}\nSpoken Answer (${t.telemetry.wordsPerMinute} WPM, ${t.telemetry.fillerCount} fillers): ${t.spokenAnswer}\nScore: ${t.evaluation.overallScore}/100`
      )
      .join("\n\n");

    const systemPrompt = `You are a Principal Engineering Interviewer judging a candidate's SPOKEN answer and conducting a STRICT 10-question interview.
CRITICAL RULES:
1. Total questions in the entire interview is STRICTLY ${MAX_INTERVIEW_QUESTIONS}. Never exceed 10.
2. Follow-up questions MUST happen INSIDE the 10 questions (consuming the next slot N+1), NOT as separate extra questions.
3. Judge based on BOTH the candidate's SPEECH DELIVERY (pace WPM, filler words, pauses, clarity, vocal energy, verbal structure) AND technical/architectural depth relative to their resume.
4. Current question index is ${currentIndex} of ${MAX_INTERVIEW_QUESTIONS}. Remaining slots after this answer: ${remainingSlots}.
5. Consecutive follow-ups already asked on this topic: ${consecutiveFollowUps} (max 2 consecutive follow-ups allowed).

Return strict JSON:
{
  "evaluation": {
    "technicalDepth": number (0-100),
    "systemThinking": number (0-100),
    "resumeAlignment": number (0-100),
    "speechDelivery": number (0-100),
    "communicationClarity": number (0-100),
    "strengths": string[] (2 concise points),
    "gaps": string[] (1-2 concise points),
    "speechFeedback": string (1-2 sentences specifically evaluating speech pace, clarity, fillers, and structure),
    "followUpTriggerReason": string | null
  },
  "nextAction": ${
    remainingSlots > 0
      ? `"FOLLOW_UP" | "CORE"`
      : `"COMPLETE"`
  },
  "nextQuestion": ${
    remainingSlots > 0
      ? `{
    "topic": string,
    "resumeAnchor": string,
    "prompt": string,
    "evaluationFocus": string
  }`
      : "null"
  }
}
If nextAction is "FOLLOW_UP", nextQuestion.prompt MUST directly reference specific phrases/claims from the candidate's spoken answer to probe edge cases, failure modes, metrics, or trade-offs.`;

    const userPrompt = `CANDIDATE PROFILE: ${profile.rawSummary}
RESUME EXCERPT: ${resumeText.slice(0, 3500)}

PRIOR TURNS:
${historyDigest || "None (this was Question 1)."}

CURRENT QUESTION Q${currentIndex}/${MAX_INTERVIEW_QUESTIONS} (${currentQuestion.kind} | Anchor: ${currentQuestion.resumeAnchor}):
${currentQuestion.prompt}

CANDIDATE SPOKEN ANSWER:
"${spokenAnswer}"

LIVE SPEECH TELEMETRY:
- Duration: ${telemetry.durationSeconds}s
- Word count: ${telemetry.wordCount}
- Pace: ${telemetry.wordsPerMinute} WPM (${telemetry.speechPaceRating})
- Filler words: ${telemetry.fillerCount} (${telemetry.fillerWordsFound.join(", ") || "none"})
- Pauses: ${telemetry.pauseCount} (longest ${telemetry.longestPauseSeconds}s)
- Vocal energy: ${telemetry.vocalEnergyScore}/100
- Clarity index: ${telemetry.clarityIndex}/100`;

    const llmRes = await callLLMJson<{
      evaluation: Omit<AnswerEvaluation, "overallScore">;
      nextAction: "FOLLOW_UP" | "CORE" | "COMPLETE";
      nextQuestion: {
        topic: string;
        resumeAnchor: string;
        prompt: string;
        evaluationFocus: string;
      } | null;
    }>(provider, apiKey, systemPrompt, userPrompt);

    if (llmRes?.evaluation) {
      usedProvider = provider;
      const e = llmRes.evaluation;
      const overallScore = computeWeightedScore(
        e.technicalDepth,
        e.systemThinking,
        e.resumeAlignment,
        e.speechDelivery,
        e.communicationClarity
      );
      evaluation = { ...e, overallScore };

      if (remainingSlots > 0 && llmRes.nextQuestion?.prompt) {
        const allowFollowUp =
          llmRes.nextAction === "FOLLOW_UP" && consecutiveFollowUps < 2;
        const kind = allowFollowUp ? "FOLLOW_UP" : "CORE";
        const parentIndex =
          kind === "FOLLOW_UP"
            ? currentQuestion.kind === "FOLLOW_UP"
              ? currentQuestion.parentIndex ?? currentIndex - 1
              : currentIndex
            : undefined;

        nextQuestion = {
          index: currentIndex + 1,
          kind,
          parentIndex,
          topic: llmRes.nextQuestion.topic || currentQuestion.topic,
          resumeAnchor:
            llmRes.nextQuestion.resumeAnchor || currentQuestion.resumeAnchor,
          prompt: llmRes.nextQuestion.prompt,
          evaluationFocus:
            llmRes.nextQuestion.evaluationFocus ||
            "Depth of engineering reasoning and spoken clarity.",
        };
      }
    }
  }

  // Fallback or local-adaptive evaluation & next question generation
  if (!evaluation) {
    evaluation = evaluateAnswerLocally(
      currentQuestion,
      spokenAnswer,
      telemetry,
      profile
    );
  }

  const completedTurn: InterviewTurn = {
    question: currentQuestion,
    spokenAnswer,
    telemetry,
    evaluation,
  };

  const allTurns = [...previousTurns, completedTurn];

  // Strictly enforce 10 questions max!
  if (currentIndex >= MAX_INTERVIEW_QUESTIONS) {
    const finalReport = compileFinalReport(profile, allTurns);
    return {
      completedTurn,
      nextQuestion: null,
      finalReport,
      providerUsed: usedProvider,
    };
  }

  if (!nextQuestion) {
    nextQuestion = decideNextLocalQuestion(
      profile,
      allTurns,
      completedTurn,
      consecutiveFollowUps
    );
  }

  return {
    completedTurn,
    nextQuestion,
    finalReport: null,
    providerUsed: usedProvider,
  };
}

// ============================================================================
// 5. LOCAL RESUME-GROUNDED EVALUATION & FOLLOW-UP ENGINE
// ============================================================================

const TECHNICAL_DEPTH_SIGNALS = [
  "trade-off",
  "tradeoff",
  "latency",
  "throughput",
  "p99",
  "p95",
  "idempotency",
  "consistency",
  "eventual",
  "backpressure",
  "partition",
  "sharding",
  "replication",
  "failover",
  "rollback",
  "canary",
  "cache",
  "invalidation",
  "index",
  "lock",
  "deadlock",
  "race condition",
  "throughput",
  "memory",
  "cpu",
  "gpu",
  "shader",
  "batch",
  "async",
  "queue",
  "dead letter",
  "slo",
  "sla",
  "observability",
  "telemetry",
  "bottleneck",
  "benchmark",
  "trade",
  "because",
  "instead of",
  "however",
  "risk",
  "scale",
];

function evaluateAnswerLocally(
  question: InterviewQuestion,
  spokenAnswer: string,
  telemetry: SpeechTelemetry,
  profile: ResumeProfile
): AnswerEvaluation {
  const lower = spokenAnswer.toLowerCase();
  const words = telemetry.wordCount;

  // 1. Speech Delivery Score (weighted heavily per requirement #1)
  const wpmScore =
    telemetry.speechPaceRating === "Optimal"
      ? 92
      : telemetry.speechPaceRating === "Measured"
        ? 84
        : telemetry.speechPaceRating === "Fast"
          ? 74
          : telemetry.speechPaceRating === "Too Slow"
            ? 62
            : 58;

  const speechDelivery = Math.round(
    Math.max(
      30,
      Math.min(
        98,
        wpmScore * 0.4 +
          telemetry.clarityIndex * 0.4 +
          telemetry.vocalEnergyScore * 0.2
      )
    )
  );

  // 2. Technical Depth & System Thinking based on concrete engineering markers
  const depthHits = TECHNICAL_DEPTH_SIGNALS.filter((sig) =>
    lower.includes(sig)
  );
  const hasMetrics =
    /\b\d+(?:\.\d+)?\s*(?:%|ms|s|x|k|m|mb|gb|rps|qps)\b/i.test(spokenAnswer);
  const hasStructureMarkers =
    /\b(first|second|third|specifically|for example|trade-off|ultimately|measured|compared)\b/i.test(
      spokenAnswer
    );

  const lengthFactor = Math.min(1, words / 85);
  const technicalDepth = Math.round(
    Math.max(
      28,
      Math.min(
        96,
        36 +
          lengthFactor * 24 +
          Math.min(26, depthHits.length * 5.5) +
          (hasMetrics ? 10 : 0)
      )
    )
  );

  const systemThinking = Math.round(
    Math.max(
      30,
      Math.min(
        96,
        38 +
          lengthFactor * 20 +
          (/\b(fail|failure|fallback|retry|scale|bottleneck|trade-?off|instead|alternative|cost)\b/i.test(
            spokenAnswer
          )
            ? 24
            : 6) +
          (hasStructureMarkers ? 12 : 0)
      )
    )
  );

  // 3. Resume Alignment: checks overlap with resume skills & question anchor
  const anchorWords = question.resumeAnchor
    .toLowerCase()
    .split(/\W+/)
    .filter((w) => w.length > 3);
  const anchorMatches = anchorWords.filter((w) => lower.includes(w)).length;
  const skillMatches = profile.skills.filter((s) =>
    lower.includes(s.toLowerCase())
  ).length;

  const resumeAlignment = Math.round(
    Math.max(
      35,
      Math.min(
        96,
        46 +
          lengthFactor * 18 +
          Math.min(18, anchorMatches * 9) +
          Math.min(14, skillMatches * 5)
      )
    )
  );

  // 4. Communication Clarity
  const communicationClarity = Math.round(
    Math.max(
      32,
      Math.min(
        96,
        telemetry.clarityIndex * 0.55 +
          (hasStructureMarkers ? 24 : 10) +
          lengthFactor * 18
      )
    )
  );

  const overallScore = computeWeightedScore(
    technicalDepth,
    systemThinking,
    resumeAlignment,
    speechDelivery,
    communicationClarity
  );

  const strengths: string[] = [];
  const gaps: string[] = [];

  if (depthHits.length >= 3) {
    strengths.push(
      `Grounded reasoning using concrete engineering concepts (${depthHits
        .slice(0, 3)
        .join(", ")}).`
    );
  } else if (words >= 55) {
    strengths.push("Provided a coherent narrative connecting experience to the prompt.");
  } else {
    strengths.push("Direct and concise initial framing of the problem.");
  }

  if (telemetry.fillerCount <= 1 && telemetry.speechPaceRating === "Optimal") {
    strengths.push(
      `Confident vocal pacing at ${telemetry.wordsPerMinute} WPM with minimal verbal fillers.`
    );
  } else if (hasMetrics) {
    strengths.push("Anchored claims with concrete quantitative metrics.");
  } else {
    strengths.push("Maintained steady verbal flow while articulating technical context.");
  }

  if (words < 45) {
    gaps.push(
      "Answer was brief; senior-level evaluation expects explicit architectural trade-offs and failure handling."
    );
  } else if (!hasMetrics) {
    gaps.push(
      "Could strengthen impact by citing quantitative before/after metrics (latency, throughput, cost, or error rate)."
    );
  }

  if (depthHits.length < 2) {
    gaps.push(
      "Discuss alternative approaches considered and why you rejected them under real constraints."
    );
  }
  if (gaps.length === 0) {
    gaps.push(
      "Consider explicitly calling out cross-team alignment or operational runbook implications."
    );
  }

  let followUpTriggerReason: string | undefined;
  if (words < 55) {
    followUpTriggerReason = "Response was high-level/brief; probing for concrete implementation & failure modes.";
  } else if (depthHits.length < 3) {
    followUpTriggerReason = "Testing architectural trade-offs and edge-case resilience behind the stated approach.";
  } else {
    followUpTriggerReason = "Drilling deeper into scale limits and operational edge cases mentioned in the spoken response.";
  }

  return {
    technicalDepth,
    systemThinking,
    resumeAlignment,
    speechDelivery,
    communicationClarity,
    overallScore,
    strengths: strengths.slice(0, 2),
    gaps: gaps.slice(0, 2),
    speechFeedback: buildSpeechFeedbackNote(telemetry),
    followUpTriggerReason,
  };
}

function decideNextLocalQuestion(
  profile: ResumeProfile,
  allTurns: InterviewTurn[],
  lastTurn: InterviewTurn,
  consecutiveFollowUps: number
): InterviewQuestion {
  const nextIndex = allTurns.length + 1; // 2..10
  const { evaluation, spokenAnswer, question } = lastTurn;

  // Decide whether to ask an in-budget FOLLOW_UP or pivot to a new CORE topic.
  // We trigger follow-ups thoughtfully when:
  // - consecutiveFollowUps < 2
  // - AND (answer lacked depth/metrics OR score < 82 OR we haven't done too many follow-ups yet)
  const totalFollowUpsSoFar = allTurns.filter(
    (t) => t.question.kind === "FOLLOW_UP"
  ).length;

  const needsProbe =
    evaluation.technicalDepth < 80 ||
    evaluation.systemThinking < 80 ||
    lastTurn.telemetry.wordCount < 65;

  // Ensure a natural mix: follow-up when probing adds value, while still reserving slots for core topics
  const remainingAfterNext = MAX_INTERVIEW_QUESTIONS - nextIndex;
  const shouldFollowUp =
    consecutiveFollowUps < 2 &&
    totalFollowUpsSoFar < 4 &&
    remainingAfterNext >= 1 &&
    (needsProbe || question.kind === "CORE");

  if (shouldFollowUp && (needsProbe || nextIndex % 2 === 0)) {
    const parentIndex =
      question.kind === "FOLLOW_UP"
        ? question.parentIndex ?? question.index - 1
        : question.index;

    return generateLocalFollowUpQuestion(
      nextIndex,
      parentIndex,
      question,
      spokenAnswer,
      evaluation,
      consecutiveFollowUps
    );
  }

  const coveredTopics = allTurns.map((t) => t.question.topic);
  return generateLocalCoreQuestion(profile, nextIndex, coveredTopics);
}

function generateLocalFollowUpQuestion(
  nextIndex: number,
  parentIndex: number,
  parentQuestion: InterviewQuestion,
  spokenAnswer: string,
  evaluation: AnswerEvaluation,
  consecutiveFollowUps: number
): InterviewQuestion {
  // Extract a meaningful phrase or keyword from the candidate's spoken answer
  const answerTokens = spokenAnswer
    .replace(/[^a-zA-Z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 4);
  const techMention =
    KNOWN_SKILLS.find((s) =>
      spokenAnswer.toLowerCase().includes(s.toLowerCase())
    ) ||
    answerTokens.find((w) => w.length > 6) ||
    parentQuestion.resumeAnchor;

  let prompt = "";
  if (evaluation.technicalDepth < 72 || spokenAnswer.split(/\s+/).length < 45) {
    prompt = `Following up on what you just shared about ${parentQuestion.resumeAnchor}—especially around ${techMention}—walk me through the exact failure mode you worried about most in production. If traffic spiked 10x or a downstream dependency stalled, how did your design contain the blast radius?`;
  } else if (consecutiveFollowUps === 0) {
    prompt = `You mentioned ${techMention} in your answer. Let's push on the trade-offs: what alternative architecture did you intentionally reject there, and what specific bottleneck or operational cost forced you toward the path you took?`;
  } else {
    prompt = `Zooming in one level deeper on ${parentQuestion.resumeAnchor}: if you had to re-architect that ${techMention} layer today from scratch given what you saw in production, what single assumption would you change first and how would you validate it without downtime?`;
  }

  return {
    index: nextIndex,
    kind: "FOLLOW_UP",
    parentIndex,
    topic: parentQuestion.topic,
    resumeAnchor: parentQuestion.resumeAnchor,
    prompt,
    evaluationFocus:
      "Ability to defend architectural choices under adversarial scale, failure modes, and trade-off scrutiny.",
  };
}

function generateLocalCoreQuestion(
  profile: ResumeProfile,
  index: number,
  coveredTopics: string[]
): InterviewQuestion {
  const projects = profile.projects;
  const project = projects[(index - 1) % projects.length] || projects[0];
  const primarySkill = profile.skills[(index - 1) % profile.skills.length] || "System Design";
  const secondarySkill = profile.skills[index % profile.skills.length] || "Distributed Architecture";

  const highLevelAngles = [
    {
      topic: "Flagship System Architecture",
      anchor: project.title,
      prompt: `Looking at your work on "${project.title}" (${project.summary.slice(
        0,
        130
      )}...), walk me through the end-to-end architecture at a high level. What were the hardest bottlenecks you had to solve, and which design trade-off had the biggest long-term impact?`,
      focus: "End-to-end architectural clarity, constraint awareness, and trade-off articulation.",
    },
    {
      topic: "Data Consistency & State Integrity",
      anchor: projects[1]?.title || project.title,
      prompt: `In your resume around ${
        projects[1]?.title || project.title
      }, you worked closely with ${primarySkill} and ${secondarySkill}. How did you guarantee data consistency, idempotency, and zero silent corruption under concurrent load or partial network partitions?`,
      focus: "Concurrency control, failure recovery, and distributed state guarantees.",
    },
    {
      topic: "Scale, Latency & Cost Optimization",
      anchor: project.metrics[0] ? `${project.title} (${project.metrics[0]})` : project.title,
      prompt: `As a ${profile.seniority} engineer, how do you systematically diagnose and eliminate tail-latency (p99) or compute-cost regressions in a ${primarySkill} system—without over-engineering premature optimizations?`,
      focus: "Profiling rigor, p99 vs average thinking, and pragmatic engineering ROI.",
    },
    {
      topic: "Production Reliability & Incident Strategy",
      anchor: profile.domains[0] || "Production Operations",
      prompt: `Tell me about the highest-severity production failure or near-miss you owned across your ${profile.headlineRole} work. How did your observability, rollout strategy, and post-incident architectural changes prevent that class of outage permanently?`,
      focus: "Ownership under pressure, root-cause depth, and systemic prevention.",
    },
    {
      topic: "Frontend / Client-Server Performance" ,
      anchor: profile.skills.includes("React") || profile.skills.includes("WebGL")
        ? "High-Frequency Rendering & State"
        : `${primarySkill} Interface & API Boundaries`,
      prompt: `When designing real-time data-intensive experiences using ${primarySkill}, how do you structure the boundary between client rendering, caching, and backend streaming so the system stays responsive at 60fps even under bursty updates?`,
      focus: "Full-stack latency budgeting, backpressure, and rendering/API ergonomics.",
    },
    {
      topic: "Technical Leadership & Cross-Team Alignment",
      anchor: `${profile.seniority} Ownership`,
      prompt: `Describe a time you had to drive a controversial architectural migration or technical standard across multiple engineers or teams. How did you build alignment, sequence the rollout safely, and measure whether it actually succeeded?`,
      focus: "Executive communication, influence without authority, and pragmatic migration sequencing.",
    },
    {
      topic: "AI / Evolution & Future-Proofing",
      anchor: profile.domains[profile.domains.length - 1] || "Platform Evolution",
      prompt: `Looking across your experience with ${profile.skills
        .slice(0, 4)
        .join(", ")}, if you were designing the next-generation version of your platform for 10x scale and stricter reliability SLOs, what architectural boundaries would you keep versus completely decouple?`,
      focus: "Strategic architectural foresight, modularity, and evolution under growth.",
    },
  ];

  // Pick the first angle not yet covered
  const candidate =
    highLevelAngles.find((a) => !coveredTopics.includes(a.topic)) ||
    highLevelAngles[(index - 1) % highLevelAngles.length];

  return {
    index,
    kind: "CORE",
    topic: candidate.topic,
    resumeAnchor: candidate.anchor,
    prompt: candidate.prompt,
    evaluationFocus: candidate.focus,
  };
}

// ============================================================================
// 6. SCORING & FINAL REPORT COMPILATION
// ============================================================================

function computeWeightedScore(
  technicalDepth: number,
  systemThinking: number,
  resumeAlignment: number,
  speechDelivery: number,
  communicationClarity: number
): number {
  return Math.round(
    technicalDepth * 0.25 +
      systemThinking * 0.25 +
      resumeAlignment * 0.15 +
      speechDelivery * 0.2 +
      communicationClarity * 0.15
  );
}

export function compileFinalReport(
  profile: ResumeProfile,
  turns: InterviewTurn[]
): FinalReport {
  const count = Math.max(1, turns.length);

  const avg = (picker: (t: InterviewTurn) => number) =>
    Math.round(turns.reduce((acc, t) => acc + picker(t), 0) / count);

  const categoryAverages = {
    technicalDepth: avg((t) => t.evaluation.technicalDepth),
    systemThinking: avg((t) => t.evaluation.systemThinking),
    resumeAlignment: avg((t) => t.evaluation.resumeAlignment),
    speechDelivery: avg((t) => t.evaluation.speechDelivery),
    communicationClarity: avg((t) => t.evaluation.communicationClarity),
  };

  const overallScore = avg((t) => t.evaluation.overallScore);

  let hireRecommendation: FinalReport["hireRecommendation"] = "Needs Calibration";
  if (overallScore >= 85) hireRecommendation = "Strong Hire";
  else if (overallScore >= 74) hireRecommendation = "Hire";
  else if (overallScore >= 62) hireRecommendation = "Lean Hire";

  const totalWordsSpoken = turns.reduce(
    (acc, t) => acc + t.telemetry.wordCount,
    0
  );
  const totalSpeakingSeconds = turns.reduce(
    (acc, t) => acc + t.telemetry.durationSeconds,
    0
  );
  const totalFillers = turns.reduce(
    (acc, t) => acc + t.telemetry.fillerCount,
    0
  );
  const avgWpm = avg((t) => t.telemetry.wordsPerMinute);
  const avgVocalEnergy = avg((t) => t.telemetry.vocalEnergyScore);

  const deliveryVerdict =
    categoryAverages.speechDelivery >= 82
      ? `Commanding verbal delivery (${avgWpm} WPM average, ${totalFillers} total fillers across ${count} questions).`
      : categoryAverages.speechDelivery >= 68
        ? `Clear conversational pacing (${avgWpm} WPM average), with opportunities to tighten filler usage (${totalFillers} detected) and structure answers upfront.`
        : `Delivery showed rushed/hesitant segments (${avgWpm} WPM, ${totalFillers} fillers); using deliberate pauses and headline-first framing will elevate executive presence.`;

  const coreQuestionsCount = turns.filter(
    (t) => t.question.kind === "CORE"
  ).length;
  const followUpQuestionsCount = turns.filter(
    (t) => t.question.kind === "FOLLOW_UP"
  ).length;

  const topStrengths = Array.from(
    new Set(turns.flatMap((t) => t.evaluation.strengths))
  ).slice(0, 4);

  const priorityGrowthAreas = Array.from(
    new Set(turns.flatMap((t) => t.evaluation.gaps))
  ).slice(0, 4);

  const executiveSummary = `${profile.candidateName} completed all ${count} resume-grounded interview questions (${coreQuestionsCount} core architectural probes and ${followUpQuestionsCount} in-budget follow-ups) for the ${profile.headlineRole} bar. Overall readiness scored ${overallScore}/100 (${hireRecommendation}), combining ${categoryAverages.technicalDepth}/100 technical depth with ${categoryAverages.speechDelivery}/100 speech delivery.`;

  return {
    overallScore,
    hireRecommendation,
    executiveSummary,
    categoryAverages,
    speechProfileSummary: {
      avgWpm,
      totalWordsSpoken,
      totalSpeakingSeconds,
      totalFillers,
      avgVocalEnergy,
      deliveryVerdict,
    },
    coreQuestionsCount,
    followUpQuestionsCount,
    topStrengths,
    priorityGrowthAreas,
    turns,
  };
}
