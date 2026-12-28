import { describe, expect, it } from "vitest";
import { generateDeterministic } from "@/lib/ai/fallback";
import { applyIntakeToDocument, emptyIntake } from "@/lib/intake/schema";
import { buildPageTemplate } from "@/puck/page-templates";
import {
  businessMetaLines,
  normalizeFaqs,
  parseBriefingInput,
  parseFaqsText,
  resolveOfficialContact,
} from "@/puck/business-info";
import { pageDataSchema, type Briefing } from "@/puck/schema";

const baseBriefing: Briefing = {
  clientName: "Clínica Aurora",
  segment: "clinica",
  audience: "",
  tone: "",
  differentials: "",
  services: "Consulta, Retorno",
  colors: "",
  references: "",
  goal: "agendar",
  slug: "clinica-aurora",
  address: "Rua das Palmeiras, 10",
  whatsapp: "11987654321",
  hours: "Seg–Sex 8h–18h",
  faqs: [],
  templateId: "classic",
  headline: "",
  tagline: "",
  backgroundColor: "",
};

describe("normalizeFaqs / parseFaqsText", () => {
  it("ignora perguntas incompletas e limita a 5", () => {
    expect(
      normalizeFaqs([
        { question: "A?", answer: "1" },
        { question: "  ", answer: "x" },
        { question: "B?", answer: "" },
        { question: "C?", answer: "3" },
        { question: "D?", answer: "4" },
        { question: "E?", answer: "5" },
        { question: "F?", answer: "6" },
        { question: "G?", answer: "7" },
      ]),
    ).toEqual([
      { question: "A?", answer: "1" },
      { question: "C?", answer: "3" },
      { question: "D?", answer: "4" },
      { question: "E?", answer: "5" },
      { question: "F?", answer: "6" },
    ]);
  });

  it("parseia texto Pergunta :: Resposta", () => {
    expect(
      parseFaqsText("Como agendar? :: Pelo WhatsApp.\nO que levar? | Documento com foto.\nlinha sem separador"),
    ).toEqual([
      { question: "Como agendar?", answer: "Pelo WhatsApp." },
      { question: "O que levar?", answer: "Documento com foto." },
    ]);
  });
});

describe("FAQ no template padrão", () => {
  it("preenche FAQ a partir do briefing e inclui o bloco", () => {
    const faqs = [
      { question: "Como agendar?", answer: "Pelo WhatsApp desta página." },
      { question: "Aceitam convênio?", answer: "Confirmamos na recepção." },
      { question: "Onde fica?", answer: "No endereço publicado no mapa." },
    ];
    const doc = generateDeterministic({ ...baseBriefing, faqs }, 0);
    const faq = doc.content.find((block) => block.type === "Faq");
    expect(faq?.type).toBe("Faq");
    if (faq?.type === "Faq") {
      expect(faq.props.items).toEqual(faqs);
      expect(normalizeFaqs(faq.props.items).length).toBe(3);
    }
  });

  it("com briefing sem FAQ, o bloco clássico fica com itens vazios (oculto no render)", () => {
    const doc = generateDeterministic({ ...baseBriefing, faqs: [], templateId: "classic" }, 0);
    const faq = doc.content.find((block) => block.type === "Faq");
    expect(faq?.type).toBe("Faq");
    if (faq?.type === "Faq") {
      expect(normalizeFaqs(faq.props.items)).toEqual([]);
    }
  });

  it("parseBriefingInput aceita faqsText do formulário", () => {
    const parsed = parseBriefingInput({
      clientName: "Clínica Aurora",
      segment: "clinica",
      goal: "agendar",
      hours: "Seg–Sex 8h–18h",
      whatsapp: "11987654321",
      faqsText: "Como agendar? :: Pelo WhatsApp.\nAceitam convênio? :: Confirmamos na recepção.\nOnde fica? :: No mapa.",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data.faqs).toHaveLength(3);
    expect(parsed.data.hours).toBe("Seg–Sex 8h–18h");
  });
});

describe("fonte única de horário e canal oficial", () => {
  it("grava hours e officialContact no root e mantém consistência topo/rodapé", () => {
    const doc = generateDeterministic(baseBriefing, 0);
    expect(doc.root.props.hours).toBe("Seg–Sex 8h–18h");
    expect(doc.root.props.officialContact.value).toBe("11987654321");
    expect(doc.root.props.whatsapp.phone).toBe("11987654321");

    const lines = businessMetaLines(doc.root.props);
    expect(lines).toEqual(["Seg–Sex 8h–18h", "WhatsApp: 11987654321"]);

    const contact = resolveOfficialContact(doc.root.props);
    expect(contact).toEqual({ label: "WhatsApp", value: "11987654321" });

    // Navbar e Footer leem a mesma fonte (BusinessMeta) — não há cópia divergente no note.
    const footer = doc.content.find((block) => block.type === "Footer");
    expect(footer?.type).toBe("Footer");
    if (footer?.type === "Footer") {
      expect(footer.props.note).not.toMatch(/Seg–Sex 8h–18h/);
      expect(footer.props.note).not.toMatch(/11987654321/);
    }
  });

  it("applyIntakeToDocument centraliza horário/contato e aplica FAQ", () => {
    const base = buildPageTemplate("classic", "Clínica Aurora", "clinica");
    const next = applyIntakeToDocument(base, {
      ...emptyIntake({ segment: "clinica", clientName: "Clínica Aurora", templateId: "classic" }),
      clientName: "Clínica Aurora",
      goal: "agendar",
      whatsapp: "11999990000",
      hours: "Ter–Sáb 10h–19h",
      faqsText:
        "Primeira consulta? :: Traga exames recentes.\nComo remarcar? :: Pelo WhatsApp oficial.\nTem estacionamento? :: Sim, na lateral.",
    });

    expect(next.root.props.hours).toBe("Ter–Sáb 10h–19h");
    expect(next.root.props.officialContact.value).toBe("11999990000");
    expect(next.root.props.whatsapp.phone).toBe("11999990000");
    expect(businessMetaLines(next.root.props)[0]).toBe("Ter–Sáb 10h–19h");
    expect(businessMetaLines(next.root.props)[1]).toBe("WhatsApp: 11999990000");

    const faq = next.content.find((block) => block.type === "Faq");
    expect(faq?.type).toBe("Faq");
    if (faq?.type === "Faq") {
      expect(faq.props.items).toHaveLength(3);
      expect(faq.props.items[0]?.question).toMatch(/Primeira consulta/);
    }
  });

  it("páginas publicadas antigas (sem hours/officialContact) continuam válidas", () => {
    const legacy = buildPageTemplate("blank", "Espaço Antigo", "local");
    const raw = structuredClone(legacy) as {
      root: { props: Record<string, unknown> };
      content: unknown[];
      zones?: unknown;
    };
    delete raw.root.props.hours;
    delete raw.root.props.officialContact;
    const parsed = pageDataSchema.safeParse(raw);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data.root.props.hours).toBe("");
    expect(parsed.data.root.props.officialContact).toEqual({ label: "WhatsApp", value: "" });
    expect(businessMetaLines(parsed.data.root.props)).toEqual([]);
  });
});
