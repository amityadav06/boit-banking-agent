import type { CaseForm } from '../../../hooks/useCaseForm';
import { COUNTRY_RISK, SANCTIONS_RESULTS } from '../../../lib/caseOptions';
import { FormSection, NumberField, SelectField, ToggleField } from '../../common/form/Fields';

/** Upstream screening results and risk flags that the Risk Indicator agent scores. */
export function RiskSection({ form }: { form: CaseForm }) {
  return (
    <FormSection title="Risk indicators" description="Screening results as received from upstream systems. A confirmed sanctions match is a hard stop.">
      <SelectField form={form} path="riskIndicators.sanctionsScreening" label="Sanctions screening" options={SANCTIONS_RESULTS} />
      <SelectField form={form} path="riskIndicators.countryRisk" label="Country risk" options={COUNTRY_RISK} />
      <NumberField
        form={form}
        path="riskIndicators.expectedMonthlyTurnover"
        label="Expected monthly turnover"
        step={500}
        suffix="GBP"
        hint="Over 10,000 requires a source-of-funds document"
      />
      <ToggleField form={form} path="riskIndicators.pepStatus" label="Politically exposed person (PEP)" />
      <ToggleField form={form} path="riskIndicators.adverseMedia" label="Adverse media found" />
      <ToggleField form={form} path="riskIndicators.cashIntensive" label="Cash-intensive activity" />
    </FormSection>
  );
}
