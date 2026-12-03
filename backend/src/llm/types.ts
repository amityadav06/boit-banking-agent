import type { AgentName } from '../contracts/index.js';

/**
 * The LLM is deliberately constrained: it receives the outcome that the RULES already
 * produced, written up as structured plain-language content (free of raw PII), and is
 * asked only to phrase it for a reader. It can never change a decision, score or status.
 */
export interface ExplanationRequest {
  agent: AgentName;
  /** The rule-derived outcome in machine form, e.g. "INCOMPLETE" or "REFER". */
  outcome: string;
  /** One plain-language sentence stating the conclusion, e.g. "2 of 3 document requirements are not met". */
  headline: string;
  /** Optional supporting sentence. */
  summary?: string;
  /** Titled groups of plain-language points, e.g. { title: 'Missing', items: [...] }. */
  sections?: ExplanationSection[];
  /** What a reader should do next (advice only — execution is decided by the autonomy policy). */
  nextStep?: string;
}

export interface ExplanationSection {
  title: string;
  items: string[];
}

/**
 * Explanations use a deliberately tiny text format so they read well in the UI and stay
 * safe to render: paragraphs, `**bold**` and `- ` bullet lines. No links, HTML or headings.
 */
export interface LLMProvider {
  readonly name: string;
  explain(request: ExplanationRequest, signal?: AbortSignal): Promise<string>;
}
