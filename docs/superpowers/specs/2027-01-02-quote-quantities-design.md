# New quotation: panel, inverter and battery counts

Approved by the owner on 2 January 2027 (clickable sample, then "this looks okay").

**Why:** a customer asks for 5 panels instead of 6, or 2 batteries, and sales cannot quote it.

**What**

1. Panels: − count + next to the panel. Size, price, subsidy and materials follow at once. The
   watt peak and DCR show after a panel is picked.
2. Inverters: an Auto / Manual switch. Auto is the old app's rule and can be switched back on.
3. Batteries: − count + for hybrid and off-grid.
4. Warnings show under their field at once. Saving or sending lists them all in one pop-up:
   go back, or continue. Warnings never block.

**Rules**

- The panel count is the size in whole panels (`targetWp` = count × watt peak), so it needs no
  new field. A count set by hand stays when the panel model changes; a typed size stays a size.
- Auto picks the cheapest inverters that carry the array (DC up to 110% of AC), at most 2 models
  and 5 units; larger systems fall back to `suggestInverterMix`. It prefers the site's phase, three
  phase above 7 kW, and models without a battery in the price. When only a far too large set
  carries the array at 110%, one still inside the normal range (130%) is taken.
- `batteryQuantity` (1 to 50) is saved on the quotation; older quotations and clients mean 1.

**Approaches:** a separate saved panel count (two sources for one size, rejected); picking the
inverter on the server (slower to react, rejected); this one, on the screen with shared rules.

**Not in this work:** the field app's quote screen (on-grid only today).
