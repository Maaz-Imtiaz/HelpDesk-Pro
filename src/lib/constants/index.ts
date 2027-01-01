export const APP_NAME = "HelpDesk Pro";
export const APP_TAGLINE = "Manage requests. Resolve issues. Keep everyone connected.";

export const ROLES = ["Admin", "Support Agent", "Employee"] as const;
export type Role = (typeof ROLES)[number];

export const TICKET_STATUSES = ["Open", "In Progress", "Resolved", "Closed"] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

export const TICKET_PRIORITIES = ["Low", "Medium", "High", "Critical"] as const;
export type TicketPriority = (typeof TICKET_PRIORITIES)[number];

export const STATUS_TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  Open: ["In Progress"],
  "In Progress": ["Resolved"],
  Resolved: ["Closed", "In Progress"],
  Closed: ["In Progress"],
};

export const DEFAULT_CATEGORIES = [
  { name: "Hardware", description: "Computers, peripherals, and physical equipment." },
  { name: "Software", description: "Installed applications and software issues." },
  { name: "Network", description: "Connectivity, Wi-Fi, VPN, and network access." },
  { name: "Account Access", description: "Account permissions, logins, and access requests." },
  { name: "Email", description: "Email delivery, mailbox, and calendar issues." },
  { name: "Other", description: "General IT requests not covered by other categories." },
] as const;

export const DEMO_USERS = [
  { email: "admin@helpdeskpro.test", password: "HelpDeskPro@2027", fullName: "Alex Admin", role: "Admin" as Role },
  { email: "agent@helpdeskpro.test", password: "HelpDeskPro@2027", fullName: "Sam Support", role: "Support Agent" as Role },
  { email: "agent2@helpdeskpro.test", password: "HelpDeskPro@2027", fullName: "Jordan Blake", role: "Support Agent" as Role },
  { email: "agent3@helpdeskpro.test", password: "HelpDeskPro@2027", fullName: "Casey Morgan", role: "Support Agent" as Role },
  { email: "employee@helpdeskpro.test", password: "HelpDeskPro@2027", fullName: "Taylor Employee", role: "Employee" as Role },
  { email: "employee2@helpdeskpro.test", password: "HelpDeskPro@2027", fullName: "Riley Patel", role: "Employee" as Role },
  { email: "employee3@helpdeskpro.test", password: "HelpDeskPro@2027", fullName: "Morgan Lee", role: "Employee" as Role },
  { email: "employee4@helpdeskpro.test", password: "HelpDeskPro@2027", fullName: "Jamie Rivera", role: "Employee" as Role },
] as const;

export const PAGE_SIZE_DEFAULT = 10;
export const PAGE_SIZE_MAX = 100;
