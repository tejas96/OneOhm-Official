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
| Aluminium rail ₹840/kW vs 6 parts | Open: owner asked for a before/after example |
| Contractor from old vendors | Imported with the details the old app has |
| Office name spelling | Kept as in the old app |
