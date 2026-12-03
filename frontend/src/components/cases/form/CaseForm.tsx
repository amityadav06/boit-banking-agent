import type { CaseForm as CaseFormState } from '../../../hooks/useCaseForm';
import { AddressSection, CaseDetailsSection, CustomerSection, IdentitySection } from './ApplicantSections';
import { DocumentsSection } from './DocumentsSection';
import { CompanySection, EmploymentSection } from './EmploymentSection';
import { RiskSection } from './RiskSection';

/** The guided case form: one section per part of the onboarding case contract. */
export function CaseForm({ form }: { form: CaseFormState }) {
  return (
    <div className="case-form">
      <CaseDetailsSection form={form} />
      <CustomerSection form={form} />
      <IdentitySection form={form} />
      <AddressSection form={form} />
      <EmploymentSection form={form} />
      {form.draft.customer.customerType === 'COMPANY' && <CompanySection form={form} />}
      <DocumentsSection form={form} />
      <RiskSection form={form} />
    </div>
  );
}
