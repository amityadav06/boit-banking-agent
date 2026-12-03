import type { ReactNode } from 'react';
import type { OnboardingCase } from '../../types';
import { humanize } from '../../lib/format';
import { Badge } from '../common/Badge';

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="kv">
      <dt>{label}</dt>
      <dd>{children ?? '—'}</dd>
    </div>
  );
}

const yesNo = (b: boolean) => (b ? <Badge tone="warning">Yes</Badge> : 'No');

/** Read-only view of the case data the agents receive. */
export function CaseProfile({ kase }: { kase: OnboardingCase }) {
  const { customer, identity, address, employment, company, riskIndicators: r, documents } = kase;
  return (
    <div className="profile-grid">
      <section className="card">
        <h4>Customer profile</h4>
        <dl>
          <Field label="Name">{customer.fullName}</Field>
          <Field label="Type">{humanize(customer.customerType)}</Field>
          <Field label="Date of birth">{customer.dateOfBirth}</Field>
          <Field label="Nationality">{customer.nationality}</Field>
          <Field label="Email">{customer.email}</Field>
          <Field label="Product">{humanize(customer.productRequested)}</Field>
          <Field label="Submitted">{kase.submittedDate}</Field>
        </dl>
      </section>
      <section className="card">
        <h4>Identity</h4>
        <dl>
          <Field label="ID type">{humanize(identity.idType)}</Field>
          <Field label="ID number">
            <span className="mono">{identity.idNumber}</span>
          </Field>
          <Field label="Issuing country">{identity.issuingCountry}</Field>
          <Field label="Expiry">{identity.expiryDate}</Field>
        </dl>
        <h4>Address</h4>
        <dl>
          <Field label="Address">
            {address.line1}
            {address.line2 ? `, ${address.line2}` : ''}, {address.city}
          </Field>
          <Field label="Postcode">{address.postcode}</Field>
          <Field label="Country">{address.country}</Field>
          <Field label="Years at address">{address.yearsAtAddress}</Field>
        </dl>
      </section>
      <section className="card">
        <h4>Employment</h4>
        <dl>
          <Field label="Status">{humanize(employment.status)}</Field>
          <Field label="Employer">{employment.employerName}</Field>
          <Field label="Occupation">{employment.occupation}</Field>
          <Field label="Annual income">{employment.annualIncome.toLocaleString()}</Field>
          <Field label="Source of funds">{employment.sourceOfFunds}</Field>
        </dl>
        {company && (
          <>
            <h4>Company</h4>
            <dl>
              <Field label="Legal name">{company.legalName}</Field>
              <Field label="Registration">{company.registrationNumber}</Field>
              <Field label="Incorporated">
                {company.incorporationDate} ({company.incorporationCountry})
              </Field>
              <Field label="Industry">{company.industry}</Field>
              <Field label="Beneficial owners">
                {company.beneficialOwners.map((o) => `${o.name} ${o.ownershipPct}%${o.isPep ? ' (PEP)' : ''}`).join(', ')}
              </Field>
            </dl>
          </>
        )}
      </section>
      <section className="card">
        <h4>Risk indicators</h4>
        <dl>
          <Field label="PEP">{yesNo(r.pepStatus)}</Field>
          <Field label="Sanctions screening">
            <Badge tone={r.sanctionsScreening === 'CLEAR' ? 'success' : 'danger'}>{humanize(r.sanctionsScreening)}</Badge>
          </Field>
          <Field label="Adverse media">{yesNo(r.adverseMedia)}</Field>
          <Field label="Country risk">{humanize(r.countryRisk)}</Field>
          <Field label="Monthly turnover">{r.expectedMonthlyTurnover.toLocaleString()}</Field>
          <Field label="Cash intensive">{yesNo(r.cashIntensive)}</Field>
        </dl>
      </section>
      <section className="card card--full">
        <h4>Supporting documents ({documents.length})</h4>
        <div className="table-wrap">
          <table className="table table--compact">
            <thead>
              <tr>
                <th>ID</th>
                <th>Type</th>
                <th>Status</th>
                <th>Issued</th>
                <th>Expires</th>
                <th>Name on document</th>
              </tr>
            </thead>
            <tbody>
              {documents.map((d) => (
                <tr key={d.id}>
                  <td className="mono small">{d.id}</td>
                  <td>{humanize(d.type)}</td>
                  <td>
                    <Badge tone={d.status === 'VERIFIED' ? 'success' : d.status === 'PENDING' ? 'warning' : 'danger'}>{humanize(d.status)}</Badge>
                  </td>
                  <td>{d.issuedDate ?? '—'}</td>
                  <td>{d.expiryDate ?? '—'}</td>
                  <td>{d.nameOnDocument ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
