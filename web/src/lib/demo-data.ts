export interface DemoCardSeed {
  id: number;
  name: string;
  proxy_address: string;
  contact_info: string;
  demo_pin: string;
  scenario: string;
}

export interface DemoMailSeed {
  card_id: number;
  date: string;
  description: string;
  ready_for_pickup: boolean;
  picked_up: boolean;
}

export const DEMO_CARDS: DemoCardSeed[] = [
  {
    id: 1,
    name: "Jordan Lee",
    proxy_address: "Central Public Library — Mail Locker 12",
    contact_info: "Shelter Desk 555-0142 (ask for Caseworker Sam)",
    demo_pin: "482910",
    scenario: "Active card with incoming mail",
  },
  {
    id: 2,
    name: "Elena Morales",
    proxy_address: "Hope Community Shelter — Front Desk Box 4",
    contact_info: "Front Desk 555-0177",
    demo_pin: "319402",
    scenario: "Expiring within 14 days (renewal warning)",
  },
  {
    id: 3,
    name: "Devon Brooks",
    proxy_address: "Eastside Neighborhood Center — Mail Cubby 9",
    contact_info: "Outreach Team 555-0188",
    demo_pin: "775219",
    scenario: "Pending card awaiting Community Partner approval",
  },
];

export const DEMO_MAIL: DemoMailSeed[] = [
  {
    card_id: 1,
    date: "2026-12-07",
    description: "State ID replacement envelope",
    ready_for_pickup: true,
    picked_up: false,
  },
  {
    card_id: 1,
    date: "2026-12-03",
    description: "Community clinic appointment letter",
    ready_for_pickup: true,
    picked_up: true,
  },
  {
    card_id: 2,
    date: "2026-12-08",
    description: "Housing voucher notice",
    ready_for_pickup: false,
    picked_up: false,
  },
];
