export const SAMPLE_RESUME_TEXT = `Aarav Mehta
Senior Distributed Systems & Full-Stack Engineer
San Francisco, CA | 6+ years experience

SUMMARY
Staff-track software engineer specializing in high-throughput event-driven architectures, low-latency React/TypeScript web applications, and production LLM orchestration platforms.

EXPERIENCE
Senior Software Engineer — PulseStream Cloud (2023 – Present)
• Architected a multi-region Kafka + Go ingestion pipeline processing 1.4M events/minute with p99 latency under 85ms, cutting cloud compute spend by 34%.
• Led migration of monolithic billing service to event-sourced PostgreSQL + Redis microservices, eliminating double-charge race conditions across 120K enterprise tenants.
• Built an internal AI incident triage copilot using RAG (pgvector + OpenAI embeddings) that reduced mean-time-to-resolution (MTTR) by 41%.

Software Engineer II — Veridian Analytics (2020 – 2023)
• Designed a real-time WebGL and React observability canvas rendering 50,000 live telemetry nodes at 60fps using custom GLSL shaders and Web Workers.
• Implemented zero-downtime blue/green Kubernetes deployments with automated canary rollback gates on Prometheus SLO regressions.
• Mentored 5 engineers through system design reviews and established OpenTelemetry tracing standards across 18 services.

PROJECTS
FluxCache — Distributed consistent-hashing in-memory cache written in Rust with Raft consensus for metadata coordination.

SKILLS
TypeScript, React, Next.js, Go, Rust, Node.js, PostgreSQL, Redis, Apache Kafka, Kubernetes, Docker, WebGL/Three.js, OpenTelemetry, RAG / LLM Systems, AWS`;

export async function extractTextFromResumeFile(file: File): Promise<string> {
  const lower = file.name.toLowerCase();

  if (lower.endsWith(".txt") || lower.endsWith(".md") || file.type.startsWith("text/")) {
    const text = await file.text();
    return normalizeExtractedText(text);
  }

  if (lower.endsWith(".pdf") || file.type === "application/pdf") {
    const pdfjsLib = await import("pdfjs-dist");
    pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

    const arrayBuffer = await file.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
    const pdf = await loadingTask.promise;

    const pages: string[] = [];
    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const content = await page.getTextContent();
      const strings = content.items
        .map((item) => ("str" in item ? item.str : ""))
        .filter(Boolean);
      pages.push(strings.join(" "));
    }

    const joined = normalizeExtractedText(pages.join("\n\n"));
    if (!joined) {
      throw new Error(
        "No readable text was found in this PDF (it may be a scanned image). Please paste your resume text or upload a text-based PDF."
      );
    }
    return joined;
  }

  if (
    lower.endsWith(".docx") ||
    file.type ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    const mammoth = await import("mammoth");
    const arrayBuffer = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer });
    const text = normalizeExtractedText(result.value);
    if (!text) {
      throw new Error("Could not extract readable text from the DOCX file.");
    }
    return text;
  }

  throw new Error(
    "Unsupported file format. Please upload a PDF, DOCX, TXT, or Markdown resume, or paste the text directly."
  );
}

export function normalizeExtractedText(raw: string): string {
  return raw
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
