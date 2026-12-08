import { NextResponse } from "next/server";
import { processInterviewTurn } from "@/lib/interview-engine";
import {
  MAX_INTERVIEW_QUESTIONS,
  type ApiKeysConfig,
  type InterviewQuestion,
  type InterviewTurn,
  type ResumeProfile,
  type SpeechTelemetry,
} from "@/types/interview";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      resumeText?: string;
      profile?: ResumeProfile;
      previousTurns?: InterviewTurn[];
      currentQuestion?: InterviewQuestion;
      spokenAnswer?: string;
      telemetry?: SpeechTelemetry;
      apiConfig?: ApiKeysConfig;
    };

    if (
      !body.resumeText ||
      !body.profile ||
      !body.currentQuestion ||
      !body.telemetry ||
      typeof body.spokenAnswer !== "string"
    ) {
      return NextResponse.json(
        { error: "Missing required interview turn payload." },
        { status: 400 }
      );
    }

    if (body.currentQuestion.index > MAX_INTERVIEW_QUESTIONS) {
      return NextResponse.json(
        { error: "Interview question budget (10) has already been reached." },
        { status: 400 }
      );
    }

    const answerTrimmed = body.spokenAnswer.trim();
    if (!answerTrimmed) {
      return NextResponse.json(
        { error: "Spoken answer cannot be empty." },
        { status: 400 }
      );
    }

    const result = await processInterviewTurn({
      resumeText: body.resumeText,
      profile: body.profile,
      previousTurns: body.previousTurns ?? [],
      currentQuestion: body.currentQuestion,
      spokenAnswer: answerTrimmed,
      telemetry: body.telemetry,
      apiConfig: body.apiConfig,
    });

    return NextResponse.json(result);
  } catch (err) {
    console.error("Failed to process interview answer:", err);
    return NextResponse.json(
      { error: "Unable to evaluate spoken response." },
      { status: 500 }
    );
  }
}
