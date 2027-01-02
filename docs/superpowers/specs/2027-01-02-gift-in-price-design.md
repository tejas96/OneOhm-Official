# New quotation: a gift's cost in the price

Asked for by the owner on 2 January 2027.

**Why:** a gift is free on the quotation and its cost comes out of OneOhm's margin. Sometimes the
owner wants the price to carry that cost, without the customer seeing what the gift costs.

**What:** a gift has a switch, "Charge this gift to the customer". Off (the default) is today's rule.

| | Off | On |
|---|---|---|
| Price | Does not change | Goes up by the gift's cost, plus the system's GST |
| Margin | Goes down by the cost | Stays as it was |
| Quotation and PDF | The gift, "Free" | The gift, "Included"; no amount |
| Inside (people who see costs) | Gift cost | Gift cost and "added to the price" |

**Rules**

- The cost is shared over the system's own lines in proportion to their price, like a higher
  margin. No line looks odd, and quantity × rate still adds up. Site charges and adjustments keep
  the amount that was typed.
- Each line saves the part of its rate that pays for gifts (`gift_unit_paise`). Pricing an accepted
  quotation again (survey, scope change) takes that part off first, so it is never added twice.
- A switched-on gift must have a cost; the server refuses one without.
- On an accepted quotation the switch is part of the line and stays as accepted.
- The words are "Included", not "Free", when the customer pays for it in the price.

**Approaches:** one "gift" amount on the quotation (the customer sees it, rejected); all of it in
one line, such as installation (that line looks dear, rejected); shared over all lines (chosen).

**Not in this work:** the switch in the field app, where a gift stays free.
