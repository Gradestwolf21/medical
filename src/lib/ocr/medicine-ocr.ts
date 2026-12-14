import type { OcrSuggestion } from "@/types/domain";

/**
 * Pure parser for OCR-extracted label text.
 * Suggests candidate medicine name and label strength for USER VERIFICATION ONLY.
 * Never assumes identity or prescribed dosage automatically.
 */
export function parseMedicineLabelText(rawText: string): OcrSuggestion {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 2);

  const strengthMatch = rawText.match(/\b(\d+(?:\.\d+)?\s?(?:mg|mcg|g|ml|IU|%))\b/i);

  // Pick first meaningful line that isn't purely numeric or generic packaging text
  const ignored = /^(rx|batch|exp|mfg|mrp|lot|store|keep|warning|dosage|tablets|capsules)$/i;
  const candidateLine =
    lines.find((line) => /[a-zA-Z]{3,}/.test(line) && !ignored.test(line)) ?? null;

  return {
    rawText: rawText.trim(),
    suggestedName: candidateLine ? candidateLine.slice(0, 80) : null,
    suggestedStrength: strengthMatch ? strengthMatch[1] : null,
    confidenceNote:
      "OCR text is only an assistive draft. Verify the medicine label carefully and enter your doctor's exact prescribed dosage.",
  };
}

/**
 * Runs browser-side OCR using Tesseract.js on an uploaded/captured image File.
 */
export async function extractMedicineLabelFromImage(file: File): Promise<OcrSuggestion> {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("eng");
  try {
    const {
      data: { text },
    } = await worker.recognize(file);
    return parseMedicineLabelText(text || "");
  } finally {
    await worker.terminate();
  }
}
