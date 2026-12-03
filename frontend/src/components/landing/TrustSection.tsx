import { Reveal } from './Reveal';

/** Safety and audit properties, each backed by a concrete mechanism in the codebase. */
const ITEMS = [
  { title: 'Every attempt audited', text: 'One row per agent attempt, including failures: SHA-256 of the canonical input, the output, timings.', mono: 'agent_audit · sha256', wide: true },
  { title: 'Agents cannot act', text: 'Agents get no database, executor or HTTP access. Only actionExecutor.ts changes a case.', mono: 'actions/actionExecutor.ts' },
  { title: 'Idempotent actions', text: 'One outcome per case, enforced by the database and recorded with who or what authorised it.', mono: 'UNIQUE(case_id)' },
  { title: 'Never "all clear" by default', text: 'Each fallback is the cautious answer: incomplete, inconsistent, high risk, refer.', mono: 'degraded: true' },
  { title: 'Typed end to end', text: 'zod contracts on every HTTP body, agent input and output, and database read. The UI shares the types.', mono: 'z.infer<…>' },
  { title: 'Synthetic data only', text: 'Cases without "synthetic": true are rejected. SYN- IDs, ZZ postcodes, example.test e-mails.', mono: '"synthetic": true', wide: true },
];

export function TrustSection() {
  return (
    <div className="bento">
      {ITEMS.map((item, i) => (
        <Reveal key={item.title} delay={i * 70} className={`bento__item ${item.wide ? 'bento__item--wide' : ''}`}>
          <h4>{item.title}</h4>
          <p>{item.text}</p>
          <span className="bento__mono mono">{item.mono}</span>
        </Reveal>
      ))}
    </div>
  );
}
