import { briefingSchema, type Briefing, type RootProps } from "@/puck/schema";

export type FaqItem = { question: string; answer: string };

export type OfficialContact = {
  label: string;
  value: string;
};

/** Perguntas válidas do briefing (3–5 ideais; aceita 1–5). */
export function normalizeFaqs(faqs: FaqItem[] | undefined | null): FaqItem[] {
  return (faqs ?? [])
    .map((item) => ({
      question: (item.question ?? "").trim(),
      answer: (item.answer ?? "").trim(),
    }))
    .filter((item) => item.question.length > 0 && item.answer.length > 0)
    .slice(0, 5);
}

/** Converte texto livre do intake/briefing em FAQ (uma por linha: `Pergunta :: Resposta`). */
export function parseFaqsText(raw: string | undefined | null): FaqItem[] {
  const text = (raw ?? "").trim();
  if (!text) return [];
  if (text.startsWith("[")) {
    try {
      const parsed = JSON.parse(text) as unknown;
      if (Array.isArray(parsed)) {
        return normalizeFaqs(
          parsed.map((item) => {
            if (!item || typeof item !== "object") return { question: "", answer: "" };
            const row = item as Record<string, unknown>;
            return {
              question: typeof row.question === "string" ? row.question : "",
              answer: typeof row.answer === "string" ? row.answer : "",
            };
          }),
        );
      }
    } catch {
      // segue para o parser linha a linha
    }
  }
  const items: FaqItem[] = [];
  for (const line of text.split(/\n+/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const sep = trimmed.includes("::") ? "::" : trimmed.includes("|") ? "|" : null;
    if (!sep) continue;
    const at = trimmed.indexOf(sep);
    const question = trimmed.slice(0, at).trim();
    const answer = trimmed.slice(at + sep.length).trim();
    if (question && answer) items.push({ question, answer });
  }
  return normalizeFaqs(items);
}

export function formatFaqsText(faqs: FaqItem[] | undefined | null): string {
  return normalizeFaqs(faqs)
    .map((item) => `${item.question} :: ${item.answer}`)
    .join("\n");
}

export function resolveBusinessHours(settings: Pick<RootProps, "hours"> | null | undefined): string {
  return (settings?.hours ?? "").trim();
}

/**
 * Canal oficial único: `officialContact` no root, com fallback para WhatsApp global.
 * Evita divergência entre topo, corpo e rodapé.
 */
export function resolveOfficialContact(
  settings: Pick<RootProps, "officialContact" | "whatsapp"> | null | undefined,
): OfficialContact | null {
  if (!settings) return null;
  const label = (settings.officialContact?.label ?? "WhatsApp").trim() || "WhatsApp";
  const value =
    (settings.officialContact?.value ?? "").trim() || (settings.whatsapp?.phone ?? "").trim();
  if (!value) return null;
  return { label, value };
}

export function businessMetaLines(
  settings: Pick<RootProps, "hours" | "officialContact" | "whatsapp"> | null | undefined,
): string[] {
  const lines: string[] = [];
  const hours = resolveBusinessHours(settings);
  if (hours) lines.push(hours);
  const contact = resolveOfficialContact(settings);
  if (contact) lines.push(`${contact.label}: ${contact.value}`);
  return lines;
}

/** Aceita `faqs` (array) ou `faqsText` (linhas `Pergunta :: Resposta`) no payload do formulário. */
export function parseBriefingInput(raw: unknown):
  | { success: true; data: Briefing }
  | { success: false; error: unknown } {
  const data =
    raw && typeof raw === "object" ? { ...(raw as Record<string, unknown>) } : ({} as Record<string, unknown>);
  const hasFaqs = Array.isArray(data.faqs) && normalizeFaqs(data.faqs as FaqItem[]).length > 0;
  if (!hasFaqs && typeof data.faqsText === "string") {
    data.faqs = parseFaqsText(data.faqsText);
  }
  delete data.faqsText;
  return briefingSchema.safeParse(data);
}
