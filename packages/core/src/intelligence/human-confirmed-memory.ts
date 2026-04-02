import { type ClassifiedField, type ResolvedAnswer } from "../types/index.js";
import { appendJsonLine, readJsonLines } from "../io/fs.js";

export interface HumanConfirmedMemoryRecord {
  platform: string;
  countryContext?: string;
  semanticSignature: string;
  labelFingerprint: string;
  nearbyTextFingerprint: string;
  optionSetFingerprint: string;
  answer: ResolvedAnswer;
  createdAt: string;
}

export async function lookupHumanConfirmedAnswer(
  memoryPath: string,
  platform: string,
  countryCode: string | undefined,
  field: ClassifiedField,
  optionFingerprint = ""
): Promise<ResolvedAnswer | null> {
  const records = await readJsonLines<HumanConfirmedMemoryRecord>(memoryPath);
  const match = records
    .slice()
    .reverse()
    .find(
      (item) =>
        item.platform === platform &&
        item.semanticSignature === field.normalizedSignature &&
        item.labelFingerprint === field.detection.labelText &&
        item.nearbyTextFingerprint === field.detection.nearbyTextFingerprint &&
        item.optionSetFingerprint ===
          (optionFingerprint || field.detection.optionSetFingerprint || "") &&
        item.countryContext === (countryCode || "")
    );
  return match?.answer || null;
}

export async function saveHumanConfirmedAnswer(
  memoryPath: string,
  record: HumanConfirmedMemoryRecord
): Promise<void> {
  await appendJsonLine(memoryPath, record);
}
