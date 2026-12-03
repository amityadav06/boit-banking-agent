/** Form sections for the applicant: case details, customer profile, identity and address. */

import type { CaseForm } from '../../../hooks/useCaseForm';
import { CUSTOMER_TYPES, ID_TYPES, PRODUCTS } from '../../../lib/caseOptions';
import { defaultCompany } from '../../../lib/syntheticCase';
import { DateField, FormSection, NumberField, SelectField, TextField } from '../../common/form/Fields';

/** Case reference and submission date (document freshness is judged against this date). */
export function CaseDetailsSection({ form }: { form: CaseForm }) {
  return (
    <FormSection title="Case" description="Reference and the date the application was submitted (documents are judged against this date).">
      <TextField form={form} path="reference" label="Case reference" required hint="Uppercase letters, digits and dashes" />
      <DateField form={form} path="submittedDate" label="Submitted on" required />
    </FormSection>
  );
}

/** Customer profile. Choosing Company adds a company block and switches the product to a business account. */
export function CustomerSection({ form }: { form: CaseForm }) {
  return (
    <FormSection title="Customer profile">
      <SelectField
        form={form}
        path="customer.customerType"
        label="Customer type"
        options={CUSTOMER_TYPES}
        onSelect={(type) =>
          form.update((d) => {
            // Keep dependent fields coherent: companies need company details and a business account.
            if (type === 'COMPANY') {
              d.company = d.company ?? defaultCompany();
              d.customer.productRequested = 'BUSINESS_ACCOUNT';
            } else {
              delete d.company;
            }
            return d;
          })
        }
      />
      <SelectField form={form} path="customer.productRequested" label="Product requested" options={PRODUCTS} />
      <TextField form={form} path="customer.fullName" label="Full name" required className="span-2" hint="Fictional names only" />
      <DateField form={form} path="customer.dateOfBirth" label="Date of birth" required />
      <TextField form={form} path="customer.nationality" label="Nationality" required hint="2-letter country code, e.g. GB" />
      <TextField form={form} path="customer.email" label="Email" type="email" required hint="Use an example.test address" />
      <TextField form={form} path="customer.phone" label="Phone" type="tel" required />
    </FormSection>
  );
}

/** The identity the applicant declares; the Identity agent checks it against the documents. */
export function IdentitySection({ form }: { form: CaseForm }) {
  return (
    <FormSection title="Identity details" description="The identity the applicant declares. The Identity agent checks it against the documents.">
      <SelectField form={form} path="identity.idType" label="ID type" options={ID_TYPES} />
      <TextField form={form} path="identity.idNumber" label="ID number" required hint="Synthetic, e.g. SYN-P-123456" />
      <TextField form={form} path="identity.issuingCountry" label="Issuing country" required hint="2-letter code" />
      <DateField form={form} path="identity.expiryDate" label="ID expiry date" required />
    </FormSection>
  );
}

/** Residential address; the postcode is matched against the proof of address. */
export function AddressSection({ form }: { form: CaseForm }) {
  return (
    <FormSection title="Address">
      <TextField form={form} path="address.line1" label="Address line 1" required className="span-2" />
      <TextField form={form} path="address.line2" label="Address line 2" className="span-2" />
      <TextField form={form} path="address.city" label="City" required />
      <TextField form={form} path="address.postcode" label="Postcode" required hint="Synthetic, e.g. ZZ1 1AA" />
      <TextField form={form} path="address.country" label="Country" required hint="2-letter code" />
      <NumberField form={form} path="address.yearsAtAddress" label="Years at address" step={0.5} />
    </FormSection>
  );
}
