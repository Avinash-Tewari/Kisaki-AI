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
  type SeniorityLevel,
  type SpeechTelemetry,
} from "@/types/interview";

// ============================================================================
// 1. RESUME EXTRACTION (DYNAMIC SKILL + EXPERIENCE + SENIORITY PARSER)
// ============================================================================

const TECH_RECOGNITION_LIST = [
  "TypeScript",
  "JavaScript",
  "React",
  "Next.js",
  "Vue",
  "Angular",
  "Svelte",
  "HTML",
  "CSS",
  "Tailwind",
  "Node.js",
  "Express",
  "NestJS",
  "FastAPI",
  "Django",
  "Flask",
  "Spring Boot",
  "Ruby on Rails",
  "Laravel",
  "Go",
  "Golang",
  "Rust",
  "Python",
  "Java",
  "C++",
  "C#",
  ".NET",
  "Swift",
  "Kotlin",
  "Flutter",
  "React Native",
  "PostgreSQL",
  "MySQL",
  "SQLite",
  "SQL",
  "MongoDB",
  "Redis",
  "Supabase",
  "Firebase",
  "Prisma",
  "Kafka",
  "Apache Kafka",
  "RabbitMQ",
  "GraphQL",
  "REST",
  "gRPC",
  "WebSockets",
  "Kubernetes",
  "Docker",
  "Terraform",
  "AWS",
  "GCP",
  "Azure",
  "Vercel",
  "WebGL",
  "Three.js",
  "OpenTelemetry",
  "Prometheus",
  "PyTorch",
  "TensorFlow",
  "Scikit-learn",
  "Pandas",
  "LLM",
  "RAG",
  "pgvector",
  "Spark",
  "Jest",
  "Playwright",
  "Cypress",
  "Microservices",
  "CI/CD",
  "GitHub Actions",
  "Linux",
];

const ROLE_TITLE_WORDS =
  /\b(engineer|developer|architect|lead|scientist|analyst|manager|designer|director|intern|trainee|apprentice|consultant|programmer)\b/i;

function isSeniorityBandJunior(seniority: SeniorityLevel): boolean {
  return seniority === "Junior";
}

function isSeniorityBandSeniorPlus(seniority: SeniorityLevel): boolean {
  return (
    seniority === "Senior" ||
    seniority === "Staff / Principal" ||
    seniority === "Lead / Architect"
  );
}

function extractExplicitSkillsFromLines(lines: string[]): string[] {
  const extracted: string[] = [];
  let inSkillsSection = false;

  for (const line of lines) {
    if (
      /^(?:technical\s+)?(?:skills|tech\s*stack|technologies|tools|languages(?:\s*&\s*frameworks)?|frameworks)\b/i.test(
        line
      )
    ) {
      inSkillsSection = true;
      const afterColon = line.split(/[:\-–—]/).slice(1).join(":");
      if (afterColon.trim()) {
        extracted.push(...splitSkillTokens(afterColon));
      }
      continue;
    }

    if (inSkillsSection) {
      if (
        /^(?:experience|work\s+experience|projects|education|summary|certifications|achievements|awards)\b/i.test(
          line
        )
      ) {
        inSkillsSection = false;
        continue;
      }
      if (line.length <= 160) {
        extracted.push(...splitSkillTokens(line));
      }
    }
  }

  return extracted;
}

function splitSkillTokens(raw: string): string[] {
  // Strip category prefixes like "Languages:" or "Frontend -"
  const withoutLabel = raw.replace(/^[A-Za-z\s/&]+:\s*/, "");
  return withoutLabel
    .split(/[,|•·/]/)
    .map((token) => token.replace(/^[•\-*\s]+|[.\s]+$/g, "").trim())
    .filter(
      (token) =>
        token.length >= 2 &&
        token.length <= 32 &&
        !/^(?:and|or|with|using|proficient|familiar|experience)$/i.test(token)
    );
}

function estimateExperienceYears(resumeText: string, lines: string[]): number {
  const explicitYearsMatches = Array.from(
    resumeText.matchAll(
      /(\d{1,2})\+?\s*years?\s*(?:of\s+)?(?:professional\s+|industry\s+|software\s+|hands-on\s+)?(?:experience|exp)?/gi
    )
  );
  if (explicitYearsMatches.length > 0) {
    const nums = explicitYearsMatches
      .map((m) => Number(m[1]))
      .filter((n) => Number.isFinite(n) && n >= 0 && n <= 35);
    if (nums.length > 0) {
      return Math.max(...nums);
    }
  }

  // Estimate from date ranges inside non-education sections
  let inEducation = false;
  const workYears = new Set<number>();
  const currentYear = new Date().getFullYear();

  for (const line of lines) {
    if (/^(?:education|academic|university|coursework)\b/i.test(line)) {
      inEducation = true;
      continue;
    }
    if (
      /^(?:experience|work\s+experience|employment|career|projects|internships)\b/i.test(
        line
      )
    ) {
      inEducation = false;
    }
    if (inEducation) continue;

    // Ignore lines that look purely like degrees
    if (/\b(?:b\.?tech|b\.?e\.?|b\.?s\.?|m\.?s\.?|bachelor|master|gpa|cgpa)\b/i.test(line)) {
      continue;
    }

    const rangeMatches = Array.from(
      line.matchAll(/\b(20\d{2}|19\d{2})\s*[-–—to]+\s*(20\d{2}|19\d{2}|present|current|now)\b/gi)
    );
    for (const match of rangeMatches) {
      const start = Number(match[1]);
      const endRaw = match[2].toLowerCase();
      const end =
        endRaw === "present" || endRaw === "current" || endRaw === "now"
          ? currentYear
          : Number(endRaw);
      if (start >= 1985 && end >= start && end <= currentYear + 1) {
        for (let y = start; y < Math.max(start + 1, end); y++) {
          workYears.add(y);
        }
      }
    }
  }

  if (workYears.size > 0) {
    return Math.min(30, workYears.size);
  }

  const monthsMatch = resumeText.match(
    /(\d{1,2})\+?\s*months?\s*(?:of\s+)?(?:experience|internship)?/i
  );
  if (monthsMatch) {
    const months = Number(monthsMatch[1]);
    return months >= 9 ? 1 : 0;
  }

  if (
    /\b(intern|internship|fresher|new\s+grad|entry[\s-]level|junior|student|bootcamp|capstone|graduate)\b/i.test(
      resumeText
    )
  ) {
    return 1;
  }

  return 2;
}

function classifySeniorityFromResume(
  resumeText: string,
  lines: string[],
  yearsOfExperience: number,
  targetRoleOverride?: string
): SeniorityLevel {
  const roleHeaderLines = lines
    .slice(0, 18)
    .concat(
      lines.filter(
        (l) =>
          ROLE_TITLE_WORDS.test(l) &&
          !/^(?:•|-|\*)/.test(l) &&
          l.length < 110
      )
    )
    .join("\n");

  const combinedTitleText = `${targetRoleOverride ?? ""}\n${roleHeaderLines}`;

  if (/\b(staff|principal|distinguished)\b/i.test(combinedTitleText)) {
    return "Staff / Principal";
  }

  if (
    /\b(tech\s+lead|team\s+lead|engineering\s+lead|architect|engineering\s+manager|director|vp\s+of\s+engineering)\b/i.test(
      combinedTitleText
    ) &&
    yearsOfExperience >= 4
  ) {
    return "Lead / Architect";
  }

  // Match "Senior" / "Sr." only in engineering/role context (not "Senior Year" or "Senior High")
  const hasSeniorTitle =
    /\b(?:senior|sr\.?)\s+(?:software|frontend|front-end|backend|back-end|full[\s-]?stack|distributed|systems|cloud|platform|data|ml|ai|devops|sre|mobile|web|qa|security|product)?\s*(?:engineer|developer|architect|scientist|analyst|designer|consultant)/i.test(
      combinedTitleText
    ) ||
    /\b(?:senior|sr\.?)\s+(?:engineer|developer|swe|sde)\b/i.test(
      combinedTitleText
    );

  const hasJuniorTitle =
    /\b(junior|jr\.?|entry[\s-]level|fresher|new\s+grad|trainee|apprentice|intern\b|internship|sde[\s-]?1|swe[\s-]?1|associate\s+(?:software\s+)?(?:engineer|developer))\b/i.test(
      combinedTitleText
    );

  // Resume experience years take precedence if clearly junior (<2 yrs) unless explicit senior title
  if (hasJuniorTitle && yearsOfExperience <= 2) {
    return "Junior";
  }
  if (hasSeniorTitle && yearsOfExperience >= 3) {
    return "Senior";
  }
  if (yearsOfExperience <= 2) {
    return "Junior";
  }
  if (yearsOfExperience <= 4) {
    return "Mid-Level";
  }
  if (yearsOfExperience <= 8) {
    return "Senior";
  }
  return "Staff / Principal";
}

function extractResumeLocally(
  resumeText: string,
  targetRoleOverride?: string
): ResumeProfile {
  const lines = resumeText
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  const candidateName =
    lines[0] &&
    lines[0].length < 55 &&
    !lines[0].includes("@") &&
    !ROLE_TITLE_WORDS.test(lines[0])
      ? lines[0].replace(/[|•]/g, "").trim()
      : "Candidate";

  const yearsOfExperience = estimateExperienceYears(resumeText, lines);
  const seniority = classifySeniorityFromResume(
    resumeText,
    lines,
    yearsOfExperience,
    targetRoleOverride
  );

  const defaultRoleBySeniority =
    seniority === "Junior"
      ? "Junior Software Engineer"
      : seniority === "Mid-Level"
        ? "Software Engineer"
        : seniority === "Staff / Principal"
          ? "Staff Software Engineer"
          : seniority === "Lead / Architect"
            ? "Lead Software Architect"
            : "Senior Software Engineer";

  const roleLine =
    targetRoleOverride?.trim() ||
    lines.find(
      (l, i) =>
        i >= 0 &&
        i < 6 &&
        l !== candidateName &&
        ROLE_TITLE_WORDS.test(l) &&
        l.length < 90
    ) ||
    defaultRoleBySeniority;

  // Combine recognized tech tokens + explicit skills section tokens
  const lower = resumeText.toLowerCase();
  const matchedKnown = TECH_RECOGNITION_LIST.filter((skill) => {
    const escaped = skill.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, "i").test(lower);
  });
  const explicitSkills = extractExplicitSkillsFromLines(lines);

  const skillSet = new Map<string, string>();
  for (const s of [...matchedKnown, ...explicitSkills]) {
    const key = s.toLowerCase();
    if (!skillSet.has(key)) {
      skillSet.set(key, s);
    }
  }
  const skills = Array.from(skillSet.values());
  if (skills.length === 0) {
    skills.push("Application Logic", "API Integration", "Debugging");
  }

  // Extract substantive bullet points or sentences ONLY from Experience/Projects (skip Summary, Skills, Education)
  const experienceLines: string[] = [];
  let activeSection: "other" | "summary" | "skills" | "education" | "experience" =
    "other";

  for (const l of lines) {
    if (/^(?:summary|profile|about|objective)\b/i.test(l)) {
      activeSection = "summary";
      continue;
    }
    if (
      /^(?:technical\s+)?(?:skills|tech\s*stack|technologies|tools|languages(?:\s*&\s*frameworks)?|frameworks|core\s+competencies)\b/i.test(
        l
      )
    ) {
      activeSection = "skills";
      continue;
    }
    if (/^(?:education|academic|university|coursework|certifications)\b/i.test(l)) {
      activeSection = "education";
      continue;
    }
    if (
      /^(?:experience|work\s+experience|employment|career|projects|key\s+projects|personal\s+projects|internships)\b/i.test(
        l
      )
    ) {
      activeSection = "experience";
      continue;
    }

    if (activeSection === "skills" || activeSection === "education" || activeSection === "summary") {
      continue;
    }
    if (l === candidateName || l === roleLine) continue;
    if (
      !/^[•\-*]/.test(l) &&
      /\b(?:19|20)\d{2}\b|\bpresent\b/i.test(l) &&
      ROLE_TITLE_WORDS.test(l) &&
      l.length < 105
    ) {
      continue;
    }
    if (/^[•\-*]/.test(l) || l.length > 48) {
      experienceLines.push(l);
    }
  }

  // Fallback if resume had no Experience/Projects headers (only prose/bullets)
  const candidateBullets =
    experienceLines.length > 0
      ? experienceLines
      : lines.filter(
          (l) =>
            (/^[•\-*]/.test(l) || l.length > 48) &&
            !/^(summary|experience|work\s+experience|skills|tech\s*stack|education|projects|contact|certifications)/i.test(
              l
            ) &&
            l !== candidateName &&
            l !== roleLine
        );

  // If the resume is paragraph-heavy with few bullets, split into sentences
  const expandedStatements: string[] = [];
  for (const item of candidateBullets) {
    const clean = item.replace(/^[•\-*\s]+/, "").trim();
    if (clean.length > 180 && !/^[•\-*]/.test(item)) {
      const parts = clean
        .split(/(?<=[.!?])\s+/)
        .map((p) => p.trim())
        .filter((p) => p.length >= 35);
      expandedStatements.push(...parts);
    } else {
      expandedStatements.push(clean);
    }
  }

  const projects: ResumeProject[] = [];
  const usedTitles = new Set<string>();

  for (const clean of expandedStatements) {
    if (clean.length < 30) continue;

    const lineSkills = skills.filter((s) => {
      const escaped = s.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, "i").test(clean);
    });

    const metricMatches =
      clean.match(
        /\b\d+(?:,\d{3})*(?:\.\d+)?(?:\s*(?:%|ms|s|x|k|m|b|fps|rps|qps)\b|\+?\s+(?:latency|throughput|users|tenants|events\/minute|events|uptime|reduction|faster|spend|mttr|requests))\b/gi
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
      title: `${roleLine} Experience`,
      summary: resumeText.slice(0, 260),
      technologies: skills.slice(0, 4),
      metrics: [],
    });
  }

  const domains: string[] = [];
  if (/kafka|distributed|microservice|raft|consensus|pipeline|queue/i.test(resumeText)) {
    domains.push("Distributed & Event-Driven Systems");
  }
  if (/react|next\.js|vue|angular|webgl|three\.js|frontend|css|tailwind|ui/i.test(resumeText)) {
    domains.push("Frontend Engineering & UI State");
  }
  if (/node|express|fastapi|django|flask|spring|rails|api|backend|rest|graphql/i.test(resumeText)) {
    domains.push("Backend Services & APIs");
  }
  if (/llm|rag|ai|ml|pytorch|tensorflow|scikit|vector|embedding/i.test(resumeText)) {
    domains.push("AI / Machine Learning Systems");
  }
  if (/kubernetes|docker|aws|gcp|azure|prometheus|opentelemetry|ci\/cd/i.test(resumeText)) {
    domains.push("Cloud & DevOps Reliability");
  }
  if (/postgres|mysql|sqlite|mongo|redis|sql|database|prisma/i.test(resumeText)) {
    domains.push("Data Modeling & Storage");
  }
  if (domains.length === 0) {
    domains.push("Software Engineering", "Problem Solving");
  }

  const achievements = projects
    .flatMap((p) => (p.metrics.length > 0 ? [p.summary] : []))
    .slice(0, 4);

  return {
    candidateName,
    headlineRole: roleLine.replace(/[•|]/g, "").trim(),
    seniority,
    yearsOfExperience,
    skills: skills.slice(0, 16),
    domains,
    projects,
    achievements,
    rawSummary: `${candidateName} (${seniority} · ${yearsOfExperience} yrs | ${roleLine}) with skills in ${skills
      .slice(0, 6)
      .join(", ")}.`,
  };
}

function buildProjectAnchorTitle(line: string, lineSkills: string[]): string {
  const dashSplit = line.split(/\s+[—–-]\s+/);
  if (
    dashSplit.length >= 2 &&
    dashSplit[0] &&
    dashSplit[0].trim().length >= 3 &&
    dashSplit[0].trim().length <= 42
  ) {
    const first = dashSplit[0].trim();
    if (ROLE_TITLE_WORDS.test(first) && dashSplit[1]) {
      const org = dashSplit[1].replace(/\([^)]*\)/g, "").trim();
      if (org.length >= 2 && org.length <= 42) return org;
    }
    return first;
  }

  const withoutLeadingVerb = line
    .replace(
      /^(?:architected|built|designed|led|implemented|developed|created|engineered|migrated|optimized|reduced|scaled|launched|established|automated|spearheaded|owned|managed|worked on|contributed to)\s+(?:an?\s+|the\s+)?/i,
      ""
    )
    .trim();

  const words = withoutLeadingVerb
    .replace(/[^a-zA-Z0-9\s/+.-]/g, "")
    .split(/\s+/)
    .filter((w) => w.length > 2)
    .slice(0, 5)
    .join(" ")
    .replace(/\.+$/, "");

  if (words.length > 8) return words;
  return lineSkills.length > 0 ? `${lineSkills[0]} Work` : "Core Project";
}

// ============================================================================
// 2. ROLE CALIBRATION GUIDANCE & LLM CLIENT (GEMINI / OPENAI)
// ============================================================================

function buildRoleCalibrationGuidance(
  seniority: SeniorityLevel,
  yearsOfExperience: number
): string {
  if (isSeniorityBandJunior(seniority)) {
    return `ROLE LEVEL CALIBRATION: JUNIOR / ENTRY-LEVEL (~${yearsOfExperience} yrs experience).
- Ask practical, hands-on engineering questions grounded in the candidate's actual projects, internships, or coursework.
- Focus on: how components/APIs/queries work end-to-end, debugging real bugs they encountered, edge-case & invalid-input handling, state/data flow, testing, and fundamental reasoning behind their implementation choices.
- Do NOT ask senior-only distributed consensus, multi-region sharding, or org-wide leadership questions unless those exact systems appear in their resume.`;
  }

  if (seniority === "Mid-Level") {
    return `ROLE LEVEL CALIBRATION: MID-LEVEL (~${yearsOfExperience} yrs experience).
- Ask feature-ownership and practical systems questions grounded in their resume projects.
- Focus on: API/schema boundaries, query or rendering bottlenecks, async/retry/error handling, testing & monitoring, and trade-offs between concrete implementation approaches.`;
  }

  return `ROLE LEVEL CALIBRATION: ${seniority.toUpperCase()} (~${yearsOfExperience} yrs experience).
- Ask high-bar engineering and architecture questions grounded in the candidate's production systems.
- Focus on: scaling bottlenecks under load, distributed consistency & concurrency, failure modes & blast-radius containment, latency/cost trade-offs, operational reliability/SLOs, and technical ownership.`;
}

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
            temperature: 0.75,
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
          temperature: 0.75,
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
// 3. START INTERVIEW -> PARSE RESUME + GENERATE DYNAMIC Q1 OF 10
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
    const calibrationNote = buildRoleCalibrationGuidance(
      localProfile.seniority,
      localProfile.yearsOfExperience
    );

    const systemPrompt = `You are a Principal Engineering Interviewer conducting a strict 10-question spoken interview dynamically tailored to the candidate's resume experience and seniority level.
Return strict JSON with keys:
{
  "profile": {
    "candidateName": string,
    "headlineRole": string,
    "seniority": "Junior" | "Mid-Level" | "Senior" | "Staff / Principal" | "Lead / Architect",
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
CRITICAL RULES:
1. Determine "seniority" and "yearsOfExperience" strictly from the resume's actual work history, internships, dates, and project scope (do NOT assume Senior if the candidate is Junior/Entry-Level/Intern).
2. ${calibrationNote}
3. NEVER use canned/hardcoded generic boilerplate questions (no "walk me through the end-to-end architecture" or unrelated system-design trivia). Craft Question 1 dynamically from a real project or skill in this resume.
4. Do NOT recite resume bullet points or say "I see on your resume..."; anchor briefly to the project or tech name and ask a crisp 1-2 sentence spoken question.`;

    const llmResult = await callLLMJson<{
      profile: ResumeProfile;
      firstQuestion: Omit<InterviewQuestion, "index" | "kind">;
    }>(
      provider,
      apiKey,
      systemPrompt,
      `Target Role Override: ${targetRoleOverride || "None"}\nPre-detected Resume Seniority Hint: ${localProfile.seniority} (${localProfile.yearsOfExperience} yrs)\n\nRESUME:\n${resumeText.slice(0, 9000)}`
    );

    if (llmResult?.profile && llmResult?.firstQuestion?.prompt) {
      return {
        profile: llmResult.profile,
        firstQuestion: {
          index: 1,
          kind: "CORE",
          topic: llmResult.firstQuestion.topic || "Primary Project",
          resumeAnchor:
            llmResult.firstQuestion.resumeAnchor ||
            llmResult.profile.projects[0]?.title ||
            "Primary Experience",
          prompt: llmResult.firstQuestion.prompt,
          evaluationFocus:
            llmResult.firstQuestion.evaluationFocus ||
            (isSeniorityBandJunior(llmResult.profile.seniority)
              ? "Implementation clarity, debugging reasoning, and edge-case handling."
              : "Architectural trade-offs, bottlenecks, and ownership decisions."),
        },
        providerUsed: provider,
      };
    }
  }

  const firstQuestion = composeDynamicCoreQuestion(localProfile, 1, []);
  return {
    profile: localProfile,
    firstQuestion,
    providerUsed: "local-adaptive",
  };
}

// ============================================================================
// 4. EVALUATE SPOKEN ANSWER & GENERATE ANSWER-DRIVEN FOLLOW-UP OR NEXT CORE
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

  const mustFollowUpAfterCore =
    currentQuestion.kind === "CORE" && remainingSlots > 0;
  const mustPivotAfterDeepThread =
    currentQuestion.kind === "FOLLOW_UP" &&
    consecutiveFollowUps >= 2 &&
    remainingSlots > 0;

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

    const calibrationNote = buildRoleCalibrationGuidance(
      profile.seniority,
      profile.yearsOfExperience
    );

    const allowedNextActions =
      remainingSlots === 0
        ? `"COMPLETE"`
        : mustFollowUpAfterCore
          ? `"FOLLOW_UP"`
          : mustPivotAfterDeepThread
            ? `"CORE"`
            : `"FOLLOW_UP" | "CORE"`;

    const followUpInstruction = mustFollowUpAfterCore
      ? `MANDATORY FOLLOW-UP RULE: The candidate just answered a CORE question (Q${currentIndex}). Do NOT start a new topic or new unrelated question yet. You MUST set "nextAction": "FOLLOW_UP" and generate a follow-up question that directly quotes or references a specific claim, decision, mechanism, or omission from the candidate's spoken answer above.`
      : mustPivotAfterDeepThread
        ? `THREAD CAP REACHED: You already asked 2 consecutive follow-ups on this topic. Set "nextAction": "CORE" and move to an uncovered project or skill from the candidate's resume.`
        : `Choose "FOLLOW_UP" if the candidate's spoken answer left a concrete gap, vague statement, or interesting thread worth probing once more; choose "CORE" only when ready to transition to an uncovered resume project or skill.`;

    const systemPrompt = `You are an Engineering Interviewer judging a candidate's SPOKEN answer and conducting a STRICT ${MAX_INTERVIEW_QUESTIONS}-question interview.
${calibrationNote}

CRITICAL RULES:
1. Total questions in the entire interview is STRICTLY ${MAX_INTERVIEW_QUESTIONS}. Follow-ups consume the next slot (N+1) inside the 10-question cap.
2. Judge BOTH speech delivery (WPM pace, fillers, pauses, clarity, vocal energy) AND technical reasoning calibrated to the candidate's ${profile.seniority} bar.
3. Current question index: ${currentIndex}/${MAX_INTERVIEW_QUESTIONS}. Remaining slots after this turn: ${remainingSlots}.
4. ${remainingSlots > 0 ? followUpInstruction : "Interview is complete after evaluating this answer."}
5. Never ask hardcoded/generic trivia questions and never repeat previously asked topics. Keep prompts sharp (1-2 sentences) for spoken delivery.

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
  "nextAction": ${allowedNextActions},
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
}`;

    const userPrompt = `CANDIDATE PROFILE: ${profile.rawSummary}
ROLE BAR: ${profile.seniority} (${profile.yearsOfExperience} years)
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
        const kind: "FOLLOW_UP" | "CORE" = mustFollowUpAfterCore
          ? "FOLLOW_UP"
          : mustPivotAfterDeepThread
            ? "CORE"
            : llmRes.nextAction === "FOLLOW_UP" && consecutiveFollowUps < 2
              ? "FOLLOW_UP"
              : "CORE";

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
            "Depth of engineering reasoning grounded in the candidate's answer.",
        };
      }
    }
  }

  // Fallback or local-adaptive evaluation & dynamic question synthesis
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
// 5. ROLE-CALIBRATED EVALUATION & DYNAMIC QUESTION SYNTHESIS (NO HARDCODED BANK)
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
  "memory",
  "cpu",
  "gpu",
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
  "because",
  "instead of",
  "however",
  "risk",
  "scale",
  "validation",
  "error",
  "timeout",
  "retry",
  "state",
  "query",
  "test",
  "debug",
  "edge case",
  "complexity",
];

function evaluateAnswerLocally(
  question: InterviewQuestion,
  spokenAnswer: string,
  telemetry: SpeechTelemetry,
  profile: ResumeProfile
): AnswerEvaluation {
  const lower = spokenAnswer.toLowerCase();
  const words = telemetry.wordCount;
  const isJunior = isSeniorityBandJunior(profile.seniority);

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

  const depthHits = TECHNICAL_DEPTH_SIGNALS.filter((sig) =>
    lower.includes(sig)
  );
  const hasMetrics =
    /\b\d+(?:\.\d+)?\s*(?:%|ms|s|x|k|m|mb|gb|rps|qps)\b/i.test(spokenAnswer);
  const hasStructureMarkers =
    /\b(first|second|third|specifically|for example|trade-off|ultimately|measured|compared|because|so that)\b/i.test(
      spokenAnswer
    );

  // Calibrate length expectations to seniority (Junior ~55 words vs Senior ~85 words)
  const targetWordFloor = isJunior ? 55 : profile.seniority === "Mid-Level" ? 70 : 85;
  const lengthFactor = Math.min(1, words / targetWordFloor);

  const technicalDepth = Math.round(
    Math.max(
      28,
      Math.min(
        96,
        36 +
          lengthFactor * 24 +
          Math.min(26, depthHits.length * (isJunior ? 6.5 : 5.5)) +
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
          (/\b(fail|failure|fallback|retry|scale|bottleneck|trade-?off|instead|alternative|cost|edge case|invalid|error|timeout)\b/i.test(
            spokenAnswer
          )
            ? 24
            : 6) +
          (hasStructureMarkers ? 12 : 0)
      )
    )
  );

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
      `Grounded reasoning with concrete engineering concepts (${depthHits
        .slice(0, 3)
        .join(", ")}).`
    );
  } else if (words >= 45) {
    strengths.push("Provided a clear walkthrough connecting implementation to the question.");
  } else {
    strengths.push("Direct and concise initial framing of the solution.");
  }

  if (telemetry.fillerCount <= 1 && telemetry.speechPaceRating === "Optimal") {
    strengths.push(
      `Confident vocal pacing at ${telemetry.wordsPerMinute} WPM with minimal verbal fillers.`
    );
  } else if (hasMetrics) {
    strengths.push("Anchored explanation with concrete quantitative numbers.");
  } else {
    strengths.push("Maintained steady verbal flow while explaining technical context.");
  }

  if (words < (isJunior ? 35 : 45)) {
    gaps.push(
      isJunior
        ? "Answer was brief; walk through concrete execution steps, error handling, and edge cases."
        : "Answer was brief; senior-level evaluation expects explicit architectural trade-offs and failure handling."
    );
  } else if (!hasMetrics && isSeniorityBandSeniorPlus(profile.seniority)) {
    gaps.push(
      "Strengthen impact by citing quantitative before/after metrics (latency, throughput, cost, or error rate)."
    );
  } else if (
    isJunior &&
    !/\b(error|fail|edge|invalid|null|empty|test|debug)\b/i.test(spokenAnswer)
  ) {
    gaps.push(
      "Explain how you tested the happy path vs. edge cases or failed inputs."
    );
  }

  if (depthHits.length < 2) {
    gaps.push(
      isJunior
        ? "Elaborate on why you chose this implementation over a simpler approach."
        : "Discuss alternative architectures considered and why you rejected them under real constraints."
    );
  }

  if (gaps.length === 0) {
    gaps.push(
      isJunior
        ? "Call out how you would verify behavior with automated tests or logging."
        : "Explicitly call out operational monitoring, runbooks, or cross-service blast radius."
    );
  }

  const followUpTriggerReason =
    question.kind === "CORE"
      ? "Following up directly on the candidate's spoken answer before transitioning to a new resume topic."
      : words < 45
        ? "Probing deeper for concrete implementation details and edge-case behavior."
        : "Drilling into trade-offs and failure behavior behind the candidate's explanation.";

  return {
    technicalDepth,
    systemThinking,
    resumeAlignment,
    speechDelivery,
    communicationClarity,
    overallScore,
    strengths: strengths.slice(0, 2),
    gaps: gaps.slice(0, 2),
    speechFeedback: buildSpeechFeedbackNote(telemetry, profile.seniority),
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
  const remainingAfterNext = MAX_INTERVIEW_QUESTIONS - nextIndex;

  // MANDATORY: After any CORE question, ALWAYS ask an answer-driven FOLLOW_UP (never jump straight to a new topic).
  if (question.kind === "CORE") {
    return composeDynamicFollowUpQuestion(
      profile,
      nextIndex,
      question.index,
      question,
      spokenAnswer,
      evaluation,
      consecutiveFollowUps,
      allTurns
    );
  }

  // If already in a FOLLOW_UP, allow a 2nd follow-up ONLY when the answer clearly warrants deeper probing
  // and we still have room for remaining core topics.
  const totalFollowUpsSoFar = allTurns.filter(
    (t) => t.question.kind === "FOLLOW_UP"
  ).length;
  const needsSecondProbe =
    lastTurn.telemetry.wordCount < 42 ||
    evaluation.technicalDepth < 72 ||
    evaluation.systemThinking < 72;

  if (
    consecutiveFollowUps < 2 &&
    totalFollowUpsSoFar < 6 &&
    remainingAfterNext >= 1 &&
    needsSecondProbe
  ) {
    const parentIndex = question.parentIndex ?? question.index - 1;
    return composeDynamicFollowUpQuestion(
      profile,
      nextIndex,
      parentIndex,
      question,
      spokenAnswer,
      evaluation,
      consecutiveFollowUps,
      allTurns
    );
  }

  return composeDynamicCoreQuestion(profile, nextIndex, allTurns);
}

// ============================================================================
// DYNAMIC RESUME-DRIVEN CORE QUESTION COMPOSER (ZERO HARDCODED QUESTIONS)
// ============================================================================

type CoreFacet =
  | "data-flow"
  | "debugging"
  | "error-edge-cases"
  | "implementation-choice"
  | "testing-verification"
  | "boundary-design"
  | "performance-bottleneck"
  | "failure-recovery"
  | "trade-off-alternative"
  | "observability-rollout"
  | "scale-bottleneck"
  | "failure-blast-radius"
  | "architecture-tradeoff"
  | "zero-downtime-evolution"
  | "cross-team-bar";

function cleanProjectSubject(project: ResumeProject): string {
  let text = project.summary
    .replace(/^[•\-*\s]+/, "")
    .replace(
      /^(?:architected|built|designed|led|implemented|developed|created|engineered|migrated|optimized|reduced|scaled|launched|established|automated|spearheaded|owned|managed|worked\s+on|contributed\s+to|integrated|added|maintained|wrote|deployed|configured)\s+/i,
      ""
    )
    .replace(/\s+(?:that|which)\s+(?:reduced|cut|improved|increased|eliminated|achieved|resulted).*$/i, "")
    .replace(/,\s*(?:cutting|reducing|eliminating|improving|achieving).*$/i, "")
    .trim();

  if (text.length > 95) {
    const cut = text.slice(0, 95);
    const lastSpace = cut.lastIndexOf(" ");
    text = (lastSpace > 40 ? cut.slice(0, lastSpace) : cut).trim();
  }
  text = text
    .replace(/\s+(?:at|with|using|via|for|in|on|of|and|to)$/i, "")
    .replace(/[.,;:]+$/, "");

  if (text.length < 12) {
    return project.title;
  }
  if (/^(?:a|an|the|my|our)\s+/i.test(text)) {
    return text.replace(/^(?:a|an)\s+/i, "your ");
  }
  return `your ${text}`;
}

function formatTechList(techs: string[]): string {
  if (techs.length === 0) return "";
  if (techs.length === 1) return techs[0];
  return `${techs[0]} and ${techs[1]}`;
}

function getFacetsForSeniority(seniority: SeniorityLevel): CoreFacet[] {
  if (isSeniorityBandJunior(seniority)) {
    return [
      "data-flow",
      "debugging",
      "error-edge-cases",
      "implementation-choice",
      "testing-verification",
    ];
  }
  if (seniority === "Mid-Level") {
    return [
      "boundary-design",
      "performance-bottleneck",
      "failure-recovery",
      "trade-off-alternative",
      "observability-rollout",
    ];
  }
  return [
    "scale-bottleneck",
    "failure-blast-radius",
    "architecture-tradeoff",
    "zero-downtime-evolution",
    "cross-team-bar",
  ];
}

function buildCorePromptFromResumeContext(
  facet: CoreFacet,
  subject: string,
  techText: string,
  metricText: string
): { topic: string; prompt: string; focus: string } {
  const subjectAlreadyMentionsTech =
    techText.length > 0 &&
    techText
      .split(/\s+and\s+/i)
      .some((t) => subject.toLowerCase().includes(t.toLowerCase()));
  const techClause =
    techText && !subjectAlreadyMentionsTech ? ` using ${techText}` : "";
  const metricClause =
    metricText && !subject.toLowerCase().includes(metricText.toLowerCase())
      ? ` (aiming for ${metricText})`
      : "";

  switch (facet) {
    // --- JUNIOR BAR ---
    case "data-flow":
      return {
        topic: "End-to-End Flow",
        prompt: `In ${subject}${techClause}, walk me through what happens step-by-step from the user or caller action until the data is processed and returned.`,
        focus: "Core request/data flow, component responsibilities, and clarity of explanation.",
      };
    case "debugging":
      return {
        topic: "Debugging & Root Cause",
        prompt: `While building ${subject}${techClause}, what was the trickiest bug or unexpected behavior you ran into, and how did you trace and fix it?`,
        focus: "Debugging methodology, isolating symptoms vs. root cause, and practical understanding.",
      };
    case "error-edge-cases":
      return {
        topic: "Validation & Error Handling",
        prompt: `In ${subject}${techClause}, what happens if an API call fails, returns unexpected data, or a user submits invalid input?`,
        focus: "Defensive coding, error states, input validation, and user/caller feedback.",
      };
    case "implementation-choice":
      return {
        topic: "Implementation Reasoning",
        prompt: `Why did you choose ${techText || "that specific structure"} for ${subject}, and how does a core piece of it work under the hood?`,
        focus: "Foundational grasp of chosen tools, state/data structures, and code organization.",
      };
    case "testing-verification":
      return {
        topic: "Testing & Verification",
        prompt: `Before considering ${subject} complete, how did you test it and verify that edge cases didn't break${techClause ? ` in ${techText}` : ""}?`,
        focus: "Test coverage thinking, reproducing edge cases, and verification habits.",
      };

    // --- MID-LEVEL BAR ---
    case "boundary-design":
      return {
        topic: "API & Data Boundaries",
        prompt: `In ${subject}${techClause}, how did you structure the data model or API boundaries, and what constraint shaped that interface?`,
        focus: "Clean modular boundaries, schema/API ergonomics, and practical constraints.",
      };
    case "performance-bottleneck":
      return {
        topic: "Performance & Profiling",
        prompt: `Where did ${subject}${techClause} hit a latency or throughput bottleneck${metricClause}, and how did you measure and fix it?`,
        focus: "Profiling evidence, bottleneck isolation, and measurable optimization.",
      };
    case "failure-recovery":
      return {
        topic: "Failure & Retry Handling",
        prompt: `In ${subject}${techClause}, how do you handle partial failures, slow dependencies, or duplicate requests without leaving inconsistent state?`,
        focus: "Error isolation, retries/idempotency, and graceful degradation.",
      };
    case "trade-off-alternative":
      return {
        topic: "Design Trade-Offs",
        prompt: `For ${subject}, what simpler alternative to ${techText || "your current approach"} did you consider, and what forced the design you shipped?`,
        focus: "Evaluating alternatives, avoiding over-engineering, and pragmatic judgment.",
      };
    case "observability-rollout":
      return {
        topic: "Monitoring & Rollout",
        prompt: `Once ${subject}${techClause} shipped, what signals or logs did you rely on to catch regressions before users reported them?`,
        focus: "Operational visibility, metrics/alerts, and safe release practices.",
      };

    // --- SENIOR / STAFF / LEAD BAR ---
    case "scale-bottleneck":
      return {
        topic: "10x Scale & Bottlenecks",
        prompt: `If ${subject}${techClause} had to absorb 10x current traffic or data volume tomorrow${metricClause}, which component saturates first and how would you redesign it?`,
        focus: "Capacity modeling, contention/backpressure, and horizontal scaling limits.",
      };
    case "failure-blast-radius":
      return {
        topic: "Failure Modes & Blast Radius",
        prompt: `In ${subject}${techClause}, what is the single riskiest failure mode or race condition in production, and how does your architecture contain the blast radius?`,
        focus: "Distributed failure isolation, concurrency safety, and recovery guarantees.",
      };
    case "architecture-tradeoff":
      return {
        topic: "Constraint-Driven Architecture",
        prompt: `Looking back at ${subject}${techClause}${metricClause}, what architectural complexity or cost did you consciously trade off, and what would you change today?`,
        focus: "Principal-level judgment, hindsight clarity, and cost/latency/complexity trade-offs.",
      };
    case "zero-downtime-evolution":
      return {
        topic: "Live Evolution & Consistency",
        prompt: `How did you evolve schemas, state, or deployments in ${subject}${techClause} under live traffic without downtime or stale data races?`,
        focus: "Backward-compatible migrations, dual-write/consistency hazards, and safe rollouts.",
      };
    case "cross-team-bar":
      return {
        topic: "Operational Standards & Impact",
        prompt: `Around ${subject}${techClause}, how did you define reliability targets or engineering standards so other engineers could operate and extend it safely?`,
        focus: "SLOs, cross-team contracts, and force-multiplying engineering leadership.",
      };
  }
}

function composeDynamicCoreQuestion(
  profile: ResumeProfile,
  index: number,
  previousTurns: InterviewTurn[]
): InterviewQuestion {
  const usedAnchors = new Set(
    previousTurns
      .filter((t) => t.question.kind === "CORE")
      .map((t) => t.question.resumeAnchor)
  );
  const usedTopics = new Set(previousTurns.map((t) => t.question.topic));

  const facets = getFacetsForSeniority(profile.seniority);
  const unusedFacet =
    facets.find((f) => {
      const probe = buildCorePromptFromResumeContext(f, "project", "", "");
      return !usedTopics.has(probe.topic);
    }) ?? facets[(index - 1) % facets.length];

  // Prefer an uncovered resume project first
  const nextProject = profile.projects.find((p) => !usedAnchors.has(p.title));

  if (nextProject) {
    const subject = cleanProjectSubject(nextProject);
    const techs =
      nextProject.technologies.length > 0
        ? nextProject.technologies
        : profile.skills.slice(0, 2);
    const techText = formatTechList(techs);
    const metricText = nextProject.metrics[0] ?? "";
    const built = buildCorePromptFromResumeContext(
      unusedFacet,
      subject,
      techText,
      metricText
    );

    return {
      index,
      kind: "CORE",
      topic: built.topic,
      resumeAnchor: nextProject.title,
      prompt: built.prompt,
      evaluationFocus: built.focus,
    };
  }

  // If all project entries have been anchored, synthesize from uncovered resume skills
  const uncoveredSkill =
    profile.skills.find((s) => !usedAnchors.has(s)) ??
    profile.skills[(index - 1) % profile.skills.length] ??
    profile.headlineRole;

  const matchingProject = profile.projects.find((p) =>
    p.technologies.some((t) => t.toLowerCase() === uncoveredSkill.toLowerCase())
  );
  const anchorSubject = matchingProject
    ? cleanProjectSubject(matchingProject)
    : `your ${profile.headlineRole} work`;
  const built = buildCorePromptFromResumeContext(
    unusedFacet,
    anchorSubject,
    uncoveredSkill,
    ""
  );

  return {
    index,
    kind: "CORE",
    topic: `${uncoveredSkill} — ${built.topic}`,
    resumeAnchor: uncoveredSkill,
    prompt: built.prompt,
    evaluationFocus: built.focus,
  };
}

// ============================================================================
// DYNAMIC ANSWER-DRIVEN FOLLOW-UP COMPOSER (GROUNDED IN CANDIDATE RESPONSE)
// ============================================================================

interface SpokenAnswerSignals {
  answerSnippet: string;
  mentionedTechs: string[];
  areas: {
    caching: boolean;
    database: boolean;
    asyncQueue: boolean;
    apiNetwork: boolean;
    authSecurity: boolean;
    frontendState: boolean;
    concurrency: boolean;
    testingDebug: boolean;
  };
  hasFailureHandling: boolean;
  hasTradeOff: boolean;
  hasMetrics: boolean;
  isBrief: boolean;
}

function extractAnswerSnippet(
  spokenAnswer: string,
  profile: ResumeProfile
): string {
  const cleaned = spokenAnswer
    .replace(/\b(?:um|uh|like|you know|basically|actually|sort of|kind of)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();

  const clauses = cleaned
    .split(/[.!?;]+|\b(?:so that|and then|which)\b/i)
    .map((c) => c.trim())
    .filter((c) => c.split(/\s+/).length >= 4);

  // Prefer a clause mentioning a skill/tech or a concrete action verb
  const scoredClauses = clauses.map((clause) => {
    const lower = clause.toLowerCase();
    let score = 0;
    for (const s of [...profile.skills, ...TECH_RECOGNITION_LIST]) {
      if (lower.includes(s.toLowerCase())) score += 3;
    }
    if (
      /\b(used|using|built|stored|cached|indexed|validated|retried|queued|partitioned|batched|checked|updated|sent|fetched|locked|tested|debugged|logged|handled|decided|switched)\b/i.test(
        clause
      )
    ) {
      score += 2;
    }
    const wordCount = clause.split(/\s+/).length;
    if (wordCount >= 5 && wordCount <= 16) score += 2;
    return { clause, score };
  });

  scoredClauses.sort((a, b) => b.score - a.score);
  const best = scoredClauses[0]?.clause ?? cleaned;

  // Normalize first-person lead-ins into a clean gerund/noun reference
  let snippet = best
    .replace(/^(?:so|well|yeah|and|then|basically)\s+/i, "")
    .replace(/^(?:we|i)\s+(?:just\s+|actually\s+)?/i, "")
    .trim();

  const words = snippet.split(/\s+/);
  if (words.length > 16) {
    const commaCut = snippet.slice(0, 95);
    const lastComma = commaCut.lastIndexOf(",");
    snippet =
      lastComma > 32
        ? commaCut.slice(0, lastComma).trim()
        : words.slice(0, 15).join(" ");
  }
  snippet = snippet
    .replace(/\s+(?:to|a|an|the|and|or|for|with|in|on|of|from|into|onto|before|after|through|at|your|their|his|her)$/i, "")
    .replace(/[.,;:]+$/, "");

  return snippet || "that approach";
}

function extractSpokenAnswerSignals(
  spokenAnswer: string,
  profile: ResumeProfile
): SpokenAnswerSignals {
  const lower = spokenAnswer.toLowerCase();
  const wordCount = spokenAnswer.trim().split(/\s+/).filter(Boolean).length;

  const allTechCandidates = Array.from(
    new Set([...profile.skills, ...TECH_RECOGNITION_LIST])
  );
  const mentionedTechs = allTechCandidates.filter((t) => {
    const escaped = t.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, "i").test(lower);
  });

  return {
    answerSnippet: extractAnswerSnippet(spokenAnswer, profile),
    mentionedTechs,
    areas: {
      caching: /\b(cache|cached|caching|redis|memcached|ttl|invalidate|memoize)\b/i.test(
        lower
      ),
      database: /\b(sql|postgres|postgresql|mysql|sqlite|mongo|mongodb|query|index|table|schema|migration|orm|prisma|database|db|transaction)\b/i.test(
        lower
      ),
      asyncQueue: /\b(queue|kafka|rabbitmq|worker|job|webhook|event|stream|async|background|batch|cron|consumer|producer)\b/i.test(
        lower
      ),
      apiNetwork: /\b(api|endpoint|rest|graphql|grpc|fetch|axios|http|request|response|webhook|payload|rate limit)\b/i.test(
        lower
      ),
      authSecurity: /\b(auth|jwt|token|session|oauth|cookie|login|permission|role|password|hash)\b/i.test(
        lower
      ),
      frontendState: /\b(react|state|hook|useeffect|render|re-render|component|redux|context|dom|form|ui|browser|localstorage)\b/i.test(
        lower
      ),
      concurrency: /\b(lock|mutex|race|concurrent|concurrency|thread|goroutine|atomic|idempotent|idempotency|duplicate)\b/i.test(
        lower
      ),
      testingDebug: /\b(test|unit|integration|mock|log|logging|debug|monitor|metric|trace|alert)\b/i.test(
        lower
      ),
    },
    hasFailureHandling: /\b(fail|fails|failed|failure|error|exception|timeout|crash|fallback|rollback|retry|400|401|500|edge case|invalid|null)\b/i.test(
      lower
    ),
    hasTradeOff: /\b(trade-?off|instead of|alternative|downside|drawback|cost|simpler|overhead|why we chose)\b/i.test(
      lower
    ),
    hasMetrics: /\b\d+(?:\.\d+)?\s*(?:%|ms|s|x|k|m|mb|gb|rps|qps|users|requests)\b/i.test(
      spokenAnswer
    ),
    isBrief: wordCount < 18,
  };
}

function composeDynamicFollowUpQuestion(
  profile: ResumeProfile,
  nextIndex: number,
  parentIndex: number,
  parentQuestion: InterviewQuestion,
  spokenAnswer: string,
  evaluation: AnswerEvaluation,
  consecutiveFollowUps: number,
  previousTurns: InterviewTurn[]
): InterviewQuestion {
  const signals = extractSpokenAnswerSignals(spokenAnswer, profile);
  const isJunior = isSeniorityBandJunior(profile.seniority);
  const isMid = profile.seniority === "Mid-Level";
  const usedPrompts = new Set(previousTurns.map((t) => t.question.prompt));

  const techFocus = signals.mentionedTechs[0] || "this path";
  const quoted = `"${signals.answerSnippet}"`;

  const hasAnyConcreteArea = Object.values(signals.areas).some(Boolean);
  const candidates: string[] = [];

  if (signals.isBrief || (!hasAnyConcreteArea && spokenAnswer.split(/\s+/).length < 28)) {
    if (isJunior) {
      candidates.push(
        `You mentioned ${quoted}—can you walk me through a concrete example of how that actually runs in code and what happens if something unexpected occurs?`
      );
    } else {
      candidates.push(
        `You touched on ${quoted}—can you unpack the exact mechanism behind that and walk through what fails first under real constraints?`
      );
    }
  }

  // Area-specific probes directly anchored to what the candidate just said
  if (signals.areas.caching && !signals.hasFailureHandling) {
    candidates.push(
      isJunior
        ? `You mentioned ${quoted}—how do you make sure users don't see stale data when the underlying record changes?`
        : `You mentioned ${quoted}—if ${techFocus} returns stale data or misses simultaneously under peak traffic, how do you prevent cache stampedes and write races?`
    );
  }

  if (signals.areas.database) {
    candidates.push(
      isJunior
        ? `Following up on ${quoted}—what happens if that query gets slow as the table grows or returns empty or duplicate rows?`
        : `Following up on ${quoted}—how does ${techFocus} behave under concurrent writes or table growth, and what indexing or locking trade-off did you make?`
    );
  }

  if (signals.areas.asyncQueue) {
    candidates.push(
      isJunior
        ? `You described ${quoted}—what happens if a background task fails halfway through or runs twice for the same item?`
        : `You described ${quoted}—if a worker crashes mid-batch or a poison message blocks ${techFocus}, how do you guarantee idempotency without stalling healthy work?`
    );
  }

  if (signals.areas.authSecurity) {
    candidates.push(
      isJunior
        ? `You noted ${quoted}—what happens on the client and server if the token or session expires mid-action or is tampered with?`
        : `You noted ${quoted}—how do you handle immediate revocation, expiry races, or privilege boundaries across ${techFocus}?`
    );
  }

  if (signals.areas.frontendState) {
    candidates.push(
      isJunior
        ? `You mentioned ${quoted}—what happens in the UI if an API request is slow, arrives out of order, or fails after updating state?`
        : `You mentioned ${quoted}—how do you prevent stale closures, race conditions from overlapping requests, or unnecessary re-renders across ${techFocus}?`
    );
  }

  if (signals.areas.apiNetwork && !signals.hasFailureHandling) {
    candidates.push(
      isJunior
        ? `Building on ${quoted}—what status codes, timeouts, or error handling did you put in place when that request fails or receives bad input?`
        : `Building on ${quoted}—if the downstream call stalls at 5 seconds instead of failing fast, how do you prevent cascading retries from exhausting ${techFocus}?`
    );
  }

  if (signals.areas.concurrency) {
    candidates.push(
      isJunior
        ? `You mentioned ${quoted}—what happens if two users trigger that same action at the exact same moment?`
        : `You mentioned ${quoted}—how do you prove that ${techFocus} remains safe if a lock expires or two instances write concurrently?`
    );
  }

  // Missing trade-off or verification probes calibrated by seniority
  if (!signals.hasTradeOff) {
    candidates.push(
      isJunior
        ? `Going deeper on ${quoted}—what simpler way could you have implemented that, and why was this approach better for your use case?`
        : isMid
          ? `Going deeper on ${quoted}—what alternative design did you rule out, and which concrete constraint made you choose this path?`
          : `Going deeper on ${quoted}—what operational complexity or latency cost did that choice introduce, and what simpler alternative did you reject?`
    );
  }

  if (!signals.areas.testingDebug && !signals.hasMetrics) {
    candidates.push(
      isJunior
        ? `Regarding ${quoted}—how did you test that behavior to be sure edge cases wouldn't break it?`
        : `Regarding ${quoted}—how did you measure or verify in production that it actually solved the problem without introducing regressions?`
    );
  }

  // Second consecutive follow-up escalation if still needed (vary angles across turns)
  if (consecutiveFollowUps >= 1) {
    const priorFollowUpPrompts = previousTurns
      .filter((t) => t.question.kind === "FOLLOW_UP")
      .map((t) => t.question.prompt)
      .join(" ");

    const escalations = isJunior
      ? [
          `Sticking with ${quoted}—if a user gave completely unexpected input or lost network connectivity mid-way, where would that break?`,
          `Following that thread on ${quoted}—how would you write a quick test or reproduce a bug if that behavior started failing silently?`,
          `Still on ${quoted}—if you had to simplify that logic for a teammate reading the code for the first time, what part is trickiest?`,
        ]
      : [
          `Sticking with ${quoted}—if traffic spiked 10x or a single tenant flooded ${techFocus}, what breaks first and how do you isolate it?`,
          `Following that thread on ${quoted}—how would you detect silent degradation or partial data corruption there before customers notice?`,
          `Still on ${quoted}—if you had to roll back a bad change to ${techFocus} under live traffic without downtime, where is the riskiest edge?`,
        ];

    const unusedEscalation = escalations.find((esc) => {
      const probeTail = esc.split("—")[1]?.slice(0, 32) ?? esc.slice(0, 32);
      return !priorFollowUpPrompts.includes(probeTail);
    });
    if (unusedEscalation) {
      candidates.unshift(unusedEscalation);
    }
  }

  // Default fallback anchored directly to their answer snippet (still zero hardcoded trivia)
  if (candidates.length === 0) {
    candidates.push(
      isJunior
        ? `Looking closely at ${quoted}—what edge case gave you the most trouble there, and how did you verify your fix?`
        : `Looking closely at ${quoted}—if ${techFocus} degraded in production, how would you detect it early and contain the impact?`
    );
  }

  const fresh = candidates.find((p) => !usedPrompts.has(p)) ?? candidates[0];

  return {
    index: nextIndex,
    kind: "FOLLOW_UP",
    parentIndex,
    topic: parentQuestion.topic,
    resumeAnchor:
      signals.mentionedTechs[0] || parentQuestion.resumeAnchor,
    prompt: fresh,
    evaluationFocus: isJunior
      ? "Concrete code/data reasoning, edge cases, and debugging clarity based on the candidate's answer."
      : evaluation.technicalDepth < 72
        ? "Depth of failure-mode reasoning and concrete mechanisms behind the candidate's stated approach."
        : "Trade-off rigor, edge-case isolation, and operational precision under direct follow-up probing.",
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
        : `Delivery showed rushed/hesitant segments (${avgWpm} WPM, ${totalFillers} fillers); using deliberate pauses and headline-first framing will elevate presence.`;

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

  const executiveSummary = `${profile.candidateName} completed all ${count} resume-grounded interview questions (${coreQuestionsCount} core probes and ${followUpQuestionsCount} answer-driven follow-ups) calibrated for the ${profile.seniority} (${profile.headlineRole}) bar. Overall readiness scored ${overallScore}/100 (${hireRecommendation}), combining ${categoryAverages.technicalDepth}/100 technical depth with ${categoryAverages.speechDelivery}/100 speech delivery.`;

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
