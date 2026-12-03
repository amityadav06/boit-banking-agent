import type { CaseForm } from '../../../hooks/useCaseForm';
import { EMPLOYMENT_STATUSES } from '../../../lib/caseOptions';
import { DateField, FormSection, NumberField, SelectField, TextField, ToggleField } from '../../common/form/Fields';

/** Employment and income. The employer field appears only for employed applicants. */
export function EmploymentSection({ form }: { form: CaseForm }) {
  const status = form.get('employment.status');
  const employed = status === 'EMPLOYED';
  return (
    <FormSection title="Employment and income">
      <SelectField form={form} path="employment.status" label="Employment status" options={EMPLOYMENT_STATUSES} />
      {employed && <TextField form={form} path="employment.employerName" label="Employer" hint="Fictional company" />}
      <TextField form={form} path="employment.occupation" label="Occupation" />
      <NumberField form={form} path="employment.annualIncome" label="Annual income" step={1000} suffix="GBP" />
      <TextField form={form} path="employment.sourceOfFunds" label="Source of funds" required className="span-2" hint="e.g. Salary, business income" />
    </FormSection>
  );
}

/** Company details and beneficial owners — shown only for company applicants. */
export function CompanySection({ form }: { form: CaseForm }) {
  const owners = form.draft.company?.beneficialOwners ?? [];
  const total = owners.reduce((s, o) => s + (Number.isFinite(o.ownershipPct) ? o.ownershipPct : 0), 0);
  return (
    <FormSection title="Company" description="Required for company applicants. Ownership below 75% is treated as a risk factor.">
      <TextField form={form} path="company.legalName" label="Legal name" required className="span-2" />
      <TextField form={form} path="company.registrationNumber" label="Registration number" required hint="Synthetic, e.g. SYN-CO-1234" />
      <TextField form={form} path="company.incorporationCountry" label="Country of incorporation" required hint="2-letter code" />
      <DateField form={form} path="company.incorporationDate" label="Incorporated on" required />
      <TextField form={form} path="company.industry" label="Industry" required />

      <div className="span-all subform">
        <div className="subform__head">
          <strong>Beneficial owners</strong>
          <span className={`small ${total < 75 ? 'text-warning' : 'muted'}`}>{total}% of ownership disclosed</span>
        </div>
        {owners.map((_, i) => (
          <div key={i} className="subform__row">
            <TextField form={form} path={`company.beneficialOwners.${i}.name`} label="Owner name" required />
            <NumberField form={form} path={`company.beneficialOwners.${i}.ownershipPct`} label="Ownership" suffix="%" />
            <ToggleField form={form} path={`company.beneficialOwners.${i}.isPep`} label="Politically exposed" />
            <button
              type="button"
              className="btn btn--ghost btn--sm subform__remove"
              aria-label={`Remove owner ${i + 1}`}
              disabled={owners.length === 1}
              onClick={() => form.update((d) => (d.company?.beneficialOwners.splice(i, 1), d))}
            >
              Remove
            </button>
          </div>
        ))}
        <button
          type="button"
          className="btn btn--secondary btn--sm"
          onClick={() => form.update((d) => (d.company?.beneficialOwners.push({ name: '', ownershipPct: 0, isPep: false }), d))}
        >
          + Add owner
        </button>
      </div>
    </FormSection>
  );
}
