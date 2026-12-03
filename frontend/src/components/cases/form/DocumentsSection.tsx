import type { CaseForm } from '../../../hooks/useCaseForm';
import { DOCUMENT_STATUSES, DOCUMENT_TYPE_LABEL, DOCUMENT_TYPES, PHOTO_ID_TYPES } from '../../../lib/caseOptions';
import { emptyDocument } from '../../../lib/syntheticCase';
import type { DocumentType } from '../../../types';
import { DateField, FormSection, SelectField, TextField } from '../../common/form/Fields';

/** Supporting documents. Each card shows only the fields relevant to its document type. */
export function DocumentsSection({ form }: { form: CaseForm }) {
  const docs = form.draft.documents;
  return (
    <FormSection
      title={`Supporting documents (${docs.length})`}
      description="What the applicant has provided. Leave a required document out to see the Document agent refer the case."
    >
      <div className="span-all doc-list">
        {docs.length === 0 && <p className="muted small">No documents yet.</p>}
        {docs.map((doc, i) => {
          const isPhotoId = PHOTO_ID_TYPES.has(doc.type);
          const isAddress = doc.type === 'PROOF_OF_ADDRESS';
          const base = `documents.${i}`;
          return (
            <div key={i} className="doc-card">
              <div className="doc-card__head">
                <strong>
                  {i + 1}. {DOCUMENT_TYPE_LABEL[doc.type]}
                </strong>
                <span className="mono small muted">{doc.id}</span>
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  aria-label={`Remove document ${i + 1}`}
                  onClick={() => form.update((d) => (d.documents.splice(i, 1), d))}
                >
                  Remove
                </button>
              </div>
              <div className="fsec__grid">
                <SelectField<DocumentType> form={form} path={`${base}.type`} label="Type" options={DOCUMENT_TYPES} />
                <SelectField form={form} path={`${base}.status`} label="Verification status" options={DOCUMENT_STATUSES} />
                <DateField form={form} path={`${base}.issuedDate`} label="Issued on" />
                {isPhotoId && <DateField form={form} path={`${base}.expiryDate`} label="Expires on" />}
                <TextField form={form} path={`${base}.nameOnDocument`} label="Name on document" />
                {isPhotoId && <DateField form={form} path={`${base}.dateOfBirthOnDocument`} label="Date of birth on document" />}
                {isPhotoId && <TextField form={form} path={`${base}.documentNumber`} label="Document number" />}
                {isAddress && <TextField form={form} path={`${base}.postcodeOnDocument`} label="Postcode on document" />}
              </div>
            </div>
          );
        })}
        <button
          type="button"
          className="btn btn--secondary btn--sm"
          onClick={() => form.update((d) => (d.documents.push(emptyDocument(d.reference, d.documents.length + 1)), d))}
        >
          + Add document
        </button>
      </div>
    </FormSection>
  );
}
