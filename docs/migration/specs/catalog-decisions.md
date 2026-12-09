# Step 13 catalog — owner decisions (2026-12-08)

Field list and counts: `docs/migration/step13-catalog-gap-register.md`.

| Question | Decision |
|---|---|
| 10 "Starter catalog" sample products | Remove |
| 8 inactive old products | Import as archived |
| Panel price per Wp → per panel | Per-Wp rate × lowest wattage of the range |
| Cost price (old app has none) | Leave 0; the team fills it later |
| 7 structure products | Keep all 7 kinds: structure kinds become an editable list in Settings → Rate card; each keeps its old per-kW price (base × cost multiplier) |
| Aluminium rail price | Old ₹840 per kW |
| Price history (5 older prices) | Archive |
| Cost multiplier | Not archived: it is part of the structure price (₹700 × multiplier = price per kW) |
| Brand extras (manufacturer, description, website, type links) | Archive |
| Vendor code | Put into vendor notes |
| Contractor-type vendor | Move to the Contractors page |
| 10 MSEDCL division offices (579 customer sites) | Add DISCOM offices (dev plan first) |
| Warehouse contact person, phone, email | Add contact fields to stock locations (dev plan first) |
| Add to products | Model number, description (all); wattage range (panels); phase, MPPT channels, voltage (inverters) |
| System size range (inverters) | Archive |
| Performance warranty (panels) | Add per panel; the warranty record uses it, else the company value |

## Owner answers to the open points (2026-12-09)
| Point | Decision |
|---|---|
| Panel with no old price | Not imported |
| Store name | "AVI Assocaites" (as in the old app) |
| Aluminium rail ₹840/kW vs 6 parts | New app's way: priced from its parts; ₹840/kW kept as the benchmark used when a kind has no parts |
| Contractor from old vendors | Imported with the details the old app has |
| Office name spelling | Kept as in the old app |

## Owner rule (2026-12-09): the new app is the reference
The old app's way of working is not copied. Migration moves the old **data** correctly into the new
app's way; when the new app lacks a place for important data (e.g. model number), we add a field.
- Old installation pricing table (`installation_pricing`: per-size packages, profit % by size,
  transport ₹35/km, floor +25 %, GST 5 %/18 % split): **not migrated as pricing**. Quotes are
  priced by the new Rate card. The table is kept in the archive file for reference.
- Old quotations will move as records with their own old totals; they are not re-priced.
| Product selling prices | Bring the old prices (team reviews them in Settings → Products) |
