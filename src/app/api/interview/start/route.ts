import { NextResponse } from "next/server";
import { startInterviewFromResume } from "@/lib/interview-engine";
import type { ApiKeysConfig } from "@/types/interview";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      resumeText?: string;
      targetRole?: string;
      apiConfig?: ApiKeysConfig;
    };

    const resumeText = body.resumeText?.trim();
    if (!resumeText || resumeText.length < 40) {
      return NextResponse.json(
        {
          error:
            "Please provide a valid resume with enough content to generate high-level technical questions (at least 40 characters).",
        },
        { status: 400 }
      );
    }

    const result = await startInterviewFromResume(
      resumeText,
      body.targetRole,
      body.apiConfig
    );

    return NextResponse.json(result);
  } catch (err) {
    console.error("Failed to start interview:", err);
    return NextResponse.json(
      { error: "Unable to analyze resume and start the interview." },
      { status: 500 }
    );
  }
}
