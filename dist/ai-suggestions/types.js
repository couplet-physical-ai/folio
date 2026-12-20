// src/ai-suggestions/types.ts
var DEFAULT_AI_SUGGESTION_PRESETS = [
  {
    id: "summary",
    label: "Summarise this document",
    description: "Quick overview of the parties, subject, and key terms.",
    prompt: "Summarise this document. List parties, subject matter, and key terms.",
    mode: "ask"
  },
  {
    id: "governing-law",
    label: "Identify governing law",
    description: "Surface the governing-law clause and the chosen forum.",
    prompt: "What is the governing law and the dispute-resolution forum?",
    mode: "ask"
  },
  {
    id: "typos",
    label: "Catch typos and spelling",
    description: "Flag misspellings and small surface errors only.",
    prompt: "Find typos, misspellings, and small surface errors only.",
    mode: "edit"
  },
  {
    id: "concision",
    label: "Tighten language",
    description: "Cut verbose phrases and prefer plain alternatives.",
    prompt: "Tighten verbose phrases and prefer plain alternatives.",
    mode: "edit"
  },
  {
    id: "defined-terms",
    label: "Check defined terms",
    description: "Flag inconsistent capitalization of defined terms.",
    prompt: "Flag inconsistent capitalization or usage of defined terms across the document.",
    mode: "edit"
  },
  {
    id: "shall",
    label: "Plain-language pass",
    description: "Replace “shall” and other archaisms with modern equivalents.",
    prompt: "Replace “shall” and other legal archaisms with modern equivalents.",
    mode: "edit"
  },
  {
    id: "general",
    label: "General review",
    description: "Surface anything notable — typos, style, substantive.",
    prompt: "",
    mode: "edit"
  }
];
export {
  DEFAULT_AI_SUGGESTION_PRESETS
};
