export const MAX_INTERVIEW_QUESTIONS = 10;

export type InterviewStage = "intake" | "interview" | "report";

export type AcousticOrbState =
  | "idle"
  | "ai_speaking"
  | "listening"
  | "analyzing"
  | "completed";

export type QuestionKind = "CORE" | "FOLLOW_UP";

export type EngineProvider = "gemini" | "openai" | "local-adaptive";

export type SeniorityLevel =
  | "Junior"
  | "Mid-Level"
  | "Senior"
  | "Staff / Principal"
  | "Lead / Architect";

export interface ResumeProject {
  title: string;
  summary: string;
  technologies: string[];
  metrics: string[];
}

export interface ResumeProfile {
  candidateName: string;
  headlineRole: string;
  seniority: SeniorityLevel;
  yearsOfExperience: number;
  skills: string[];
  domains: string[];
  projects: ResumeProject[];
  achievements: string[];
  rawSummary: string;
}

export interface SpeechTelemetry {
  durationSeconds: number;
  wordCount: number;
  wordsPerMinute: number;
  fillerCount: number;
  fillerWordsFound: string[];
  pauseCount: number;
  avgPauseSeconds: number;
  longestPauseSeconds: number;
  vocalEnergyScore: number; // 0-100
  clarityIndex: number; // 0-100
  speechPaceRating:
    | "Too Slow"
    | "Measured"
    | "Optimal"
    | "Fast"
    | "Rushed";
  isVoiceInput: boolean;
}

export interface InterviewQuestion {
  index: number; // Strictly 1 to 10
  kind: QuestionKind;
  parentIndex?: number; // If FOLLOW_UP, which question index it drills into
  topic: string;
  resumeAnchor: string;
  prompt: string;
  evaluationFocus: string;
}

export interface AnswerEvaluation {
  technicalDepth: number; // 0-100
  systemThinking: number; // 0-100
  resumeAlignment: number; // 0-100
  speechDelivery: number; // 0-100
  communicationClarity: number; // 0-100
  overallScore: number; // 0-100
  strengths: string[];
  gaps: string[];
  speechFeedback: string;
  followUpTriggerReason?: string;
}

export interface InterviewTurn {
  question: InterviewQuestion;
  spokenAnswer: string;
  telemetry: SpeechTelemetry;
  evaluation: AnswerEvaluation;
}

export interface FinalReport {
  overallScore: number;
  hireRecommendation:
    | "Strong Hire"
    | "Hire"
    | "Lean Hire"
    | "Needs Calibration";
  executiveSummary: string;
  categoryAverages: {
    technicalDepth: number;
    systemThinking: number;
    resumeAlignment: number;
    speechDelivery: number;
    communicationClarity: number;
  };
  speechProfileSummary: {
    avgWpm: number;
    totalWordsSpoken: number;
    totalSpeakingSeconds: number;
    totalFillers: number;
    avgVocalEnergy: number;
    deliveryVerdict: string;
  };
  coreQuestionsCount: number;
  followUpQuestionsCount: number;
  topStrengths: string[];
  priorityGrowthAreas: string[];
  turns: InterviewTurn[];
}

export interface ApiKeysConfig {
  provider: "auto" | "gemini" | "openai" | "local";
  apiKey?: string;
}
