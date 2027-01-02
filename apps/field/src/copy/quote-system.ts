/** Words for the system on a quick quote: type, counts, battery, warnings and gifts. */
export const QUOTE_SYSTEM = {
  category: {
    label: 'Customer category',
    hint: 'From the site; it decides the subsidy rule.',
    choices: { individual: 'Home', society: 'Society', commercial: 'Commercial' },
  },
  type: {
    label: 'System type',
    choices: { on_grid: 'On-grid', hybrid: 'Hybrid', off_grid: 'Off-grid' },
    hint: {
      on_grid: 'Exports to the grid through a net meter. Subsidy eligible.',
      hybrid: 'Grid-tied with battery backup. Subsidy eligible.',
      off_grid: 'Battery only, no grid export. No subsidy.',
    },
  },
  stepper: {
    less: (item: string) => `One less: ${item}`,
    more: (item: string) => `One more: ${item}`,
  },
  panelCount: 'Number of panels',
  panelFacts: (watt: string, kind: string, size: string | null) =>
    [`${watt} each`, kind, size ? `${size} in all` : null].filter(Boolean).join(' · '),
  dcr: 'DCR',
  nonDcr: 'non-DCR',
  inverters: {
    mode: 'How the inverters are picked',
    auto: 'Auto',
    manual: 'Manual',
    autoHint: 'Auto picks the lowest-cost inverters that fit. Change one to pick by hand.',
    howMany: 'How many',
  },
  battery: {
    label: 'Battery',
    none: 'No battery',
    count: 'Number of batteries',
    hint: 'For hybrid and off-grid systems.',
    total: (size: string) => `${size} in all`,
  },
  phase: { single: 'single phase', three: 'three phase' },
  warnings: {
    title: (count: number) =>
      count === 1 ? 'Check this first' : `Check these ${count} things first`,
    description: 'You can still go on if this is what you want.',
    back: 'Go back',
    continue: 'Save anyway',
    overLoad: (size: number, load: number) =>
      `${size} kW of panels is more than the site’s sanctioned load of ${load} kW. The DISCOM may ask for a load change first.`,
    phaseMismatch: (name: string, inverter: string, site: string) =>
      `${name} is ${inverter}, but the site is ${site}. Check before sending.`,
    batteryTwice: (name: string) =>
      `${name} already includes a battery. The battery added here is charged on top.`,
    gridOnly: 'An on-grid inverter cannot run a battery. Pick a hybrid inverter.',
    tooSmall:
      'The panels are more than 130% of the inverters. Power will be clipped at midday. Add an inverter or pick a larger one.',
    tooLarge:
      'The inverters are more than 120% of the panels. The extra capacity is never used. A smaller inverter costs less.',
    noBattery: 'This system has no battery. Add one, or change the system type to on-grid.',
  },
  gift: {
    addToPrice: 'Charge this gift to the customer',
    on: 'Its cost + GST is added to the total price. The customer sees only “Included”, not the amount.',
    off: 'Free for the customer. We pay for it from our margin.',
    onAmount: (amount: string) =>
      `${amount} + GST is added to the total price. The customer sees only “Included”, not the amount.`,
    offAmount: (amount: string) => `Free for the customer. We pay ${amount} from our margin.`,
  },
} as const;
