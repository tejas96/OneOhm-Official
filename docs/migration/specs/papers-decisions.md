# Customer papers — rules

Owner, 2026-12-22: all customer data moves, with its papers, by the new app's own structure, and
no edge case is missed. Tool: `tooling/legacy-import/src/03b-papers.ts`, after `03-customers.ts`.

## Which files
| Old files | Step |
|---|---|
| On a site, a customer or a loan, and papers sales added to a quote | This one |
| In a site's own file list but not in the old documents table | This one |
| Project papers, receipts, payment proofs, the old app's own quote PDFs | With projects, payments and quotations |
| Deleted in the old app | Not moved |

## How a paper is stored
- In the private file storage under `customers/<customer>/<id>/<name>`, as an upload in the app.
- Linked to the customer and the site. When a lead becomes a project the app moves the site's
  papers to the project itself; ID papers stay on the customer.
- The type and the ending come from the content, never from the name.
- The old upload date stays, because a bill counts for 90 days only.
- The uploader stays when that person is in the new app; else it is empty.
- Counted as checked: the old team filed them. So no "to check" list fills up.
- The old label goes in front of the name ("PAN card - IMG_2031.jpg"), because one folder holds
  PAN, Aadhaar and voter cards. A loan paper gets "(loan)".

## Which folder
| Old label | Folder |
|---|---|
| Electricity or light bill | Electricity bill |
| Aadhaar (all spellings), PAN, voter card | Customer ID and KYC |
| Roof, front, side view, meter box, site image, geo tag, earthing, inverter or panel place | Site photo |
| 8-A, 7/12, tax receipt | Property papers |
| Quotation | Quotation |
| Invoice: sales invoice, meter invoice, credit note | Invoice or receipt |
| Invoice: **stock journal**; material lists | Vendor document (staff only) |
| Passbook, cheque, bank details | Subsidy; a loan paper: Bank and loan |
| Bank statement, loan report, loan application | Bank and loan |
| Sanction letter | DISCOM; a site that takes a loan: Bank and loan |
| Feasibility, e-token, release order, RTS status, net metering, SD receipt | DISCOM |
| Death certificate (name change) | DISCOM |
| DCR certificate | DCR certificate (staff only) |
| WCR | Statutory report |
| Anything else (`other`, `contract`, a new label) | Staff only, and on the list "papers to sort" |

The customer app shows most folders, also "Other". So a file with an unclear label never goes there.

## The same file twice
Kept once per site, an ID paper once per customer. The copy with a clear label wins, then the first
one uploaded. The other copies are counted in the report.

## When something is wrong
- An old file that is gone, empty, or not a photo or PDF: skipped, counted with its reason.
- A file that did not come, or has another size than the old app wrote down: the run stops and
  nothing is saved.
- The storage does not hold the files this database knows: the run stops (wrong storage).
- Every stored file is compared with the original before the rows are saved. `--check` reads them
  all back once more.
