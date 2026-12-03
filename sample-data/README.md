# Synthetic sample onboarding cases

**All data in this folder is synthetic.** Names, ID numbers (`SYN-*`), postcodes (`ZZ*`),
e-mail domains (`*.example.test`) and companies are invented and do not refer to real
people, documents or institutions. `"synthetic": true` is required by the API schema.

| File | Scenario | Expected recommendation |
|---|---|---|
| case-1001-clean-individual.json | All checks pass, low risk | APPROVE (auto-executes in EXCEPTION_ONLY) |
| case-1002-missing-documents.json | No proof of address, stale + pending payslip | REFER |
| case-1003-identity-mismatch.json | DOB / passport number / postcode mismatches | REFER |
| case-1004-sanctions-hit.json | Confirmed sanctions match (hard stop) | REJECT (auto-executes in EXCEPTION_ONLY) |
| case-1005-company-pep.json | New company, PEP beneficial owner, opaque ownership | REFER |
| case-1006-medium-risk-sole-trader.json | Cash-intensive, medium country risk | APPROVE at reduced confidence → human review |

These files are loaded by `npm run db:seed` and can also be uploaded through the UI.
