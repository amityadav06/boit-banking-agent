/** Synthetic starter template for the "New case" editor. */
export const CASE_TEMPLATE = {
  reference: 'CASE-2001',
  synthetic: true,
  submittedDate: new Date().toISOString().slice(0, 10),
  customer: {
    customerType: 'INDIVIDUAL',
    fullName: 'Alex Samplewell',
    dateOfBirth: '1992-03-15',
    nationality: 'GB',
    email: 'alex.samplewell@example.test',
    phone: '+44 7700 900999',
    productRequested: 'CURRENT_ACCOUNT',
  },
  identity: { idType: 'PASSPORT', idNumber: 'SYN-P-200101', issuingCountry: 'GB', expiryDate: '2032-03-14' },
  address: { line1: '9 Template Terrace', city: 'Fictionton', postcode: 'ZZ9 9ZZ', country: 'GB', yearsAtAddress: 2 },
  employment: { status: 'EMPLOYED', employerName: 'Sample Co', occupation: 'Engineer', annualIncome: 52000, sourceOfFunds: 'Salary' },
  documents: [
    {
      id: 'DOC-2001-1',
      type: 'PASSPORT',
      status: 'VERIFIED',
      expiryDate: '2032-03-14',
      nameOnDocument: 'Alex Samplewell',
      dateOfBirthOnDocument: '1992-03-15',
      documentNumber: 'SYN-P-200101',
    },
    { id: 'DOC-2001-2', type: 'PROOF_OF_ADDRESS', status: 'VERIFIED', issuedDate: new Date().toISOString().slice(0, 10), postcodeOnDocument: 'ZZ9 9ZZ' },
    { id: 'DOC-2001-3', type: 'PAYSLIP', status: 'VERIFIED', issuedDate: new Date().toISOString().slice(0, 10) },
  ],
  riskIndicators: {
    pepStatus: false,
    sanctionsScreening: 'CLEAR',
    adverseMedia: false,
    countryRisk: 'LOW',
    expectedMonthlyTurnover: 3000,
    cashIntensive: false,
  },
};
