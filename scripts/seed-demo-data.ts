/**
 * HelpDesk Pro demo seed script.
 *
 * Usage:
 *   npm run seed
 *
 * Requires env vars (load from .env.local):
 *   NEXT_PUBLIC_SUPABASE_URL
 *   SUPABASE_SECRET_KEY  (server-only secret key)
 *
 * Idempotent: safe to re-run. It upserts profiles/categories and creates
 * tickets/comments only when the seed marker tickets are missing.
 * Does NOT overwrite existing user passwords unless RESET_PASSWORDS=true.
 */
import { createClient } from "@supabase/supabase-js";
import * as dotenv from "dotenv";
import path from "path";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });
dotenv.config(); // fallback

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
if (!url) throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL");
if (!secret) throw new Error("Missing SUPABASE_SECRET_KEY (server-only).");

const admin = createClient(url, secret, { auth: { autoRefreshToken: false, persistSession: false } });

const RESET_PASSWORDS = process.env.RESET_PASSWORDS === "true";

const DEMO_USERS = [
  { email: "admin@helpdeskpro.test", password: "HelpDeskPro@2027", fullName: "Alex Admin", role: "Admin" },
  { email: "agent@helpdeskpro.test", password: "HelpDeskPro@2027", fullName: "Sam Support", role: "Support Agent" },
  { email: "agent2@helpdeskpro.test", password: "HelpDeskPro@2027", fullName: "Jordan Blake", role: "Support Agent" },
  { email: "agent3@helpdeskpro.test", password: "HelpDeskPro@2027", fullName: "Casey Morgan", role: "Support Agent" },
  { email: "employee@helpdeskpro.test", password: "HelpDeskPro@2027", fullName: "Taylor Employee", role: "Employee" },
  { email: "employee2@helpdeskpro.test", password: "HelpDeskPro@2027", fullName: "Riley Patel", role: "Employee" },
  { email: "employee3@helpdeskpro.test", password: "HelpDeskPro@2027", fullName: "Morgan Lee", role: "Employee" },
  { email: "employee4@helpdeskpro.test", password: "HelpDeskPro@2027", fullName: "Jamie Rivera", role: "Employee" },
] as const;

const CATEGORIES = [
  { name: "Hardware", description: "Computers, peripherals, and physical equipment." },
  { name: "Software", description: "Installed applications and software issues." },
  { name: "Network", description: "Connectivity, Wi-Fi, VPN, and network access." },
  { name: "Account Access", description: "Account permissions, logins, and access requests." },
  { name: "Email", description: "Email delivery, mailbox, and calendar issues." },
  { name: "Other", description: "General IT requests not covered by other categories." },
];

async function ensureUser(u: typeof DEMO_USERS[number]) {
  // find existing by email
  const { data: list } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  const existing = list?.users?.find((x) => x.email?.toLowerCase() === u.email.toLowerCase());
  let userId: string;
  if (existing) {
    userId = existing.id;
    const patch: { user_metadata: { full_name: string; role: string }; email_confirm: boolean; password?: string } = { user_metadata: { full_name: u.fullName, role: u.role }, email_confirm: true };
    if (RESET_PASSWORDS) patch.password = u.password;
    await admin.auth.admin.updateUserById(userId, patch);
    console.log(`  updated auth user: ${u.email}`);
  } else {
    const { data, error } = await admin.auth.admin.createUser({
      email: u.email,
      password: u.password,
      email_confirm: true,
      user_metadata: { full_name: u.fullName, role: u.role },
    });
    if (error || !data.user) throw new Error(`Failed to create ${u.email}: ${error?.message}`);
    userId = data.user.id;
    console.log(`  created auth user: ${u.email}`);
  }

  const { error: pErr } = await admin.from("profiles").upsert({
    id: userId,
    full_name: u.fullName,
    email: u.email,
    role: u.role,
    is_active: true,
  }, { onConflict: "id" });
  if (pErr) throw new Error(`Profile upsert failed for ${u.email}: ${pErr.message}`);

  return { ...u, id: userId };
}

async function ensureCategories(adminId: string) {
  const map = new Map<string, string>();
  for (const c of CATEGORIES) {
    const { data: existing } = await admin.from("categories").select("id,name").ilike("name", c.name);
    const found = (existing || []).find((x: { name: string }) => x.name.toLowerCase() === c.name.toLowerCase());
    if (found) {
      await admin.from("categories").update({ description: c.description, is_active: true }).eq("id", found.id);
      map.set(c.name, found.id);
      console.log(`  category exists: ${c.name}`);
    } else {
      const { data, error } = await admin.from("categories").insert({ name: c.name, description: c.description, is_active: true, created_by: adminId }).select("id").single();
      if (error || !data) throw new Error(`Category create failed ${c.name}: ${error?.message}`);
      map.set(c.name, data.id);
      console.log(`  created category: ${c.name}`);
    }
  }
  return map;
}

function daysAgo(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString();
}

type SeedUser = typeof DEMO_USERS[number] & { id: string };
async function seedTickets(users: Record<string, SeedUser>, cats: Map<string, string>) {
  // Check if seed already applied by looking for a known seed subject
  const { data: existing } = await admin.from("tickets").select("id").eq("subject", "[Seed] Laptop battery draining quickly").maybeSingle();
  if (existing) {
    console.log("Seed tickets already exist; skipping ticket/comment seed.");
    return;
  }

  const adminU = users["admin@helpdeskpro.test"];
  const agent1 = users["agent@helpdeskpro.test"];
  const agent2 = users["agent2@helpdeskpro.test"];
  const agent3 = users["agent3@helpdeskpro.test"];
  const emp1 = users["employee@helpdeskpro.test"];
  const emp2 = users["employee2@helpdeskpro.test"];
  const emp3 = users["employee3@helpdeskpro.test"];
  const emp4 = users["employee4@helpdeskpro.test"];

  type TSeed = {
    subject: string; description: string; category: string; priority: string; status: string;
    created_by: string; assigned_to: string | null; created_at: string; resolved_at?: string | null; closed_at?: string | null;
  };

  const tickets: TSeed[] = [
    { subject: "[Seed] Laptop battery draining quickly", description: "My laptop battery drains from 100% to 20% in about one hour even with light use. I have tried restarting and closing background apps.", category: "Hardware", priority: "High", status: "Open", created_by: emp1.id, assigned_to: agent1.id, created_at: daysAgo(1) },
    { subject: "[Seed] Cannot connect to office Wi-Fi", description: "My laptop sees the office Wi-Fi network but fails to connect after entering credentials. Other networks work fine at home.", category: "Network", priority: "High", status: "In Progress", created_by: emp2.id, assigned_to: agent1.id, created_at: daysAgo(2) },
    { subject: "[Seed] Email account locked after password attempts", description: "I entered the wrong password too many times and now my email account is locked. I need access to respond to customer messages.", category: "Email", priority: "Critical", status: "Open", created_by: emp3.id, assigned_to: agent2.id, created_at: daysAgo(0) },
    { subject: "[Seed] VPN connection failing from home", description: "When I try to connect to VPN from home I get a timeout error. This started yesterday evening and blocks access to internal tools.", category: "Network", priority: "Critical", status: "In Progress", created_by: emp4.id, assigned_to: agent2.id, created_at: daysAgo(3) },
    { subject: "[Seed] Need Microsoft Visio installed", description: "I need Microsoft Visio installed on my work laptop for process diagrams. My manager approved the request last week.", category: "Software", priority: "Low", status: "Open", created_by: emp1.id, assigned_to: null, created_at: daysAgo(5) },
    { subject: "[Seed] Monitor not detected by docking station", description: "My external monitor is not detected when connected through the docking station. HDMI cable works when plugged directly into the laptop.", category: "Hardware", priority: "Medium", status: "In Progress", created_by: emp2.id, assigned_to: agent3.id, created_at: daysAgo(4) },
    { subject: "[Seed] Password reset request for HR portal", description: "I forgot my HR portal password and the self-service reset link is not arriving in my inbox. Please help me regain access.", category: "Account Access", priority: "Medium", status: "Resolved", created_by: emp3.id, assigned_to: agent1.id, created_at: daysAgo(10), resolved_at: daysAgo(8) },
    { subject: "[Seed] Printer not printing on 3rd floor", description: "The shared printer on the 3rd floor shows as online but print jobs stay in queue and never print.", category: "Hardware", priority: "Medium", status: "Open", created_by: emp4.id, assigned_to: null, created_at: daysAgo(1) },
    { subject: "[Seed] Outlook calendar not syncing", description: "Meetings I accept on my phone do not appear in Outlook desktop calendar. This is causing missed meetings.", category: "Email", priority: "High", status: "Resolved", created_by: emp1.id, assigned_to: agent2.id, created_at: daysAgo(12), resolved_at: daysAgo(9) },
    { subject: "[Seed] Request access to shared finance folder", description: "I need read access to the Finance shared folder for monthly reporting. My manager is aware and approved.", category: "Account Access", priority: "Low", status: "Closed", created_by: emp2.id, assigned_to: agent3.id, created_at: daysAgo(20), resolved_at: daysAgo(18), closed_at: daysAgo(17) },
    { subject: "[Seed] Slack desktop app crashes on launch", description: "Slack desktop app closes immediately after opening. Web version works. I already tried reinstalling once.", category: "Software", priority: "Medium", status: "In Progress", created_by: emp3.id, assigned_to: agent3.id, created_at: daysAgo(2) },
    { subject: "[Seed] Keyboard keys sticking on laptop", description: "Several keys on my laptop keyboard are sticking, especially E and R. It makes typing difficult during the day.", category: "Hardware", priority: "Low", status: "Open", created_by: emp4.id, assigned_to: agent1.id, created_at: daysAgo(6) },
    { subject: "[Seed] Cannot access internal wiki", description: "I get a permission denied message when opening the internal wiki. I could access it last month.", category: "Account Access", priority: "Medium", status: "Open", created_by: emp1.id, assigned_to: null, created_at: daysAgo(3) },
    { subject: "[Seed] Teams audio not working in meetings", description: "Other participants cannot hear me in Teams meetings. My microphone works in other apps.", category: "Software", priority: "High", status: "In Progress", created_by: emp2.id, assigned_to: agent2.id, created_at: daysAgo(1) },
    { subject: "[Seed] New starter laptop setup request", description: "A new team member starts Monday and needs a laptop setup with standard software and email account.", category: "Other", priority: "High", status: "Resolved", created_by: emp3.id, assigned_to: agent3.id, created_at: daysAgo(7), resolved_at: daysAgo(5) },
    { subject: "[Seed] Wi-Fi drops every 10 minutes", description: "My connection to office Wi-Fi drops every 10 minutes and reconnects automatically. It interrupts video calls.", category: "Network", priority: "Medium", status: "Closed", created_by: emp4.id, assigned_to: agent1.id, created_at: daysAgo(15), resolved_at: daysAgo(13), closed_at: daysAgo(12) },
    { subject: "[Seed] Unable to install approved browser extension", description: "Chrome blocks an approved extension install with a policy message. I need it for the support dashboard.", category: "Software", priority: "Low", status: "Open", created_by: emp1.id, assigned_to: agent2.id, created_at: daysAgo(4) },
    { subject: "[Seed] Email attachments failing to send", description: "Emails with PDF attachments fail with an error while plain emails send fine. This affects sending invoices.", category: "Email", priority: "Critical", status: "Resolved", created_by: emp2.id, assigned_to: agent1.id, created_at: daysAgo(9), resolved_at: daysAgo(8) },
    { subject: "[Seed] Shared drive mapping missing", description: "The shared drive S: is missing after this morning's reboot. I need it to access team files.", category: "Account Access", priority: "High", status: "Closed", created_by: emp3.id, assigned_to: agent2.id, created_at: daysAgo(14), resolved_at: daysAgo(14), closed_at: daysAgo(13) },
    { subject: "[Seed] Headset microphone has static noise", description: "People hear static noise when I use my USB headset. I tested on two different USB ports with same result.", category: "Hardware", priority: "Low", status: "In Progress", created_by: emp4.id, assigned_to: null, created_at: daysAgo(2) },
  ];

  for (const t of tickets) {
    const { data: inserted, error } = await admin.from("tickets").insert({
      subject: t.subject,
      description: t.description,
      category_id: cats.get(t.category),
      priority: t.priority,
      status: t.status,
      created_by: t.created_by,
      assigned_to: t.assigned_to,
      created_at: t.created_at,
      updated_at: t.resolved_at || t.created_at,
      resolved_at: t.resolved_at || null,
      closed_at: t.closed_at || null,
    }).select("id, ticket_number, subject, status, created_by, assigned_to").single();
    if (error || !inserted) { console.error("Ticket insert failed:", t.subject, error?.message); continue; }

    await admin.from("activity_logs").insert({
      ticket_id: inserted.id,
      actor_id: t.created_by,
      action: "ticket_created",
      old_value: null,
      new_value: { subject: t.subject, priority: t.priority, status: "Open", category: t.category },
      created_at: t.created_at,
    });

    if (t.assigned_to) {
      await admin.from("activity_logs").insert({
        ticket_id: inserted.id,
        actor_id: adminU.id,
        action: "ticket_assigned",
        old_value: { assigned_to: null, assignee_name: null },
        new_value: { assigned_to: t.assigned_to, assignee_name: Object.values(users).find((u) => u.id === t.assigned_to)?.fullName || null },
        created_at: t.created_at,
      });
    }
    if (t.status !== "Open") {
      const actor = t.assigned_to || adminU.id;
      const steps: string[] = [];
      if (t.status === "In Progress") steps.push("In Progress");
      if (t.status === "Resolved") { steps.push("In Progress", "Resolved"); }
      if (t.status === "Closed") { steps.push("In Progress", "Resolved", "Closed"); }
      let prev = "Open";
      for (const s of steps) {
        await admin.from("activity_logs").insert({
          ticket_id: inserted.id,
          actor_id: actor,
          action: "ticket_status_changed",
          old_value: { status: prev },
          new_value: { status: s },
          created_at: t.resolved_at || t.created_at,
        });
        prev = s;
      }
    }
  }

  // Seed comments on some tickets
  const { data: seeded } = await admin.from("tickets").select("id,subject,created_by,assigned_to,status").ilike("subject", "[Seed]%");
  const bySubject = new Map((seeded || []).map((t: { subject: string; id: string; status: string }) => [t.subject, t]));
  const commentSeeds: Array<{ subject: string; author: string; body: string; daysAgo: number }> = [
    { subject: "[Seed] Laptop battery draining quickly", author: agent1.id, body: "Thanks for reporting this. Can you confirm the laptop model and whether this happens on battery only?", daysAgo: 1 },
    { subject: "[Seed] Laptop battery draining quickly", author: emp1.id, body: "It's a Dell Latitude 5440. It happens on battery only; plugged in is fine.", daysAgo: 1 },
    { subject: "[Seed] Cannot connect to office Wi-Fi", author: agent1.id, body: "I can see your device in the logs. I'll reset your network profile and share next steps.", daysAgo: 2 },
    { subject: "[Seed] Cannot connect to office Wi-Fi", author: emp2.id, body: "Thank you. I'm available this afternoon if you need me to test.", daysAgo: 2 },
    { subject: "[Seed] Email account locked after password attempts", author: agent2.id, body: "Account lock confirmed. I'm verifying your identity before unlocking.", daysAgo: 0 },
    { subject: "[Seed] VPN connection failing from home", author: agent2.id, body: "Please share the exact VPN error message and a screenshot if possible.", daysAgo: 3 },
    { subject: "[Seed] VPN connection failing from home", author: emp4.id, body: "The error says 'Connection timed out' after about 30 seconds.", daysAgo: 3 },
    { subject: "[Seed] VPN connection failing from home", author: agent2.id, body: "Got it. I'm checking the gateway status now.", daysAgo: 2 },
    { subject: "[Seed] Monitor not detected by docking station", author: agent3.id, body: "Please try a different DisplayPort cable and let me know the result.", daysAgo: 4 },
    { subject: "[Seed] Monitor not detected by docking station", author: emp2.id, body: "I tried another cable but the monitor is still not detected through the dock.", daysAgo: 3 },
    { subject: "[Seed] Password reset request for HR portal", author: agent1.id, body: "I sent a manual reset link to your backup email. Please confirm once you can sign in.", daysAgo: 9 },
    { subject: "[Seed] Password reset request for HR portal", author: emp3.id, body: "Confirmed, I can access the HR portal now. Thank you!", daysAgo: 8 },
    { subject: "[Seed] Outlook calendar not syncing", author: agent2.id, body: "We re-synced your mailbox profile. Please monitor for the next day.", daysAgo: 10 },
    { subject: "[Seed] Outlook calendar not syncing", author: emp1.id, body: "Calendar sync is working now on both phone and desktop.", daysAgo: 9 },
    { subject: "[Seed] Request access to shared finance folder", author: agent3.id, body: "Access granted. Please sign out and back in to see the folder.", daysAgo: 18 },
    { subject: "[Seed] Request access to shared finance folder", author: emp2.id, body: "I can see the folder now. Thanks.", daysAgo: 17 },
    { subject: "[Seed] Slack desktop app crashes on launch", author: agent3.id, body: "Can you confirm your macOS version and Slack app version?", daysAgo: 2 },
    { subject: "[Seed] Slack desktop app crashes on launch", author: emp3.id, body: "macOS Sonoma 14.6, Slack 4.39. I can share logs if needed.", daysAgo: 2 },
    { subject: "[Seed] Teams audio not working in meetings", author: agent2.id, body: "Please check Teams > Settings > Devices and confirm the selected microphone.", daysAgo: 1 },
    { subject: "[Seed] Teams audio not working in meetings", author: emp2.id, body: "It was set to the wrong input device. Switching fixed it in a test call, but I'll monitor.", daysAgo: 1 },
    { subject: "[Seed] New starter laptop setup request", author: agent3.id, body: "Laptop imaged and standard apps installed. Email account created.", daysAgo: 6 },
    { subject: "[Seed] New starter laptop setup request", author: emp3.id, body: "Received the laptop. Everything looks good.", daysAgo: 5 },
    { subject: "[Seed] Wi-Fi drops every 10 minutes", author: agent1.id, body: "We updated the Wi-Fi driver and adjusted roaming settings.", daysAgo: 13 },
    { subject: "[Seed] Wi-Fi drops every 10 minutes", author: emp4.id, body: "Connection has been stable since yesterday.", daysAgo: 12 },
    { subject: "[Seed] Email attachments failing to send", author: agent1.id, body: "Issue was caused by a mail rule. I removed it and tested a PDF attachment successfully.", daysAgo: 8 },
    { subject: "[Seed] Email attachments failing to send", author: emp2.id, body: "Confirmed, attachments are sending normally now.", daysAgo: 8 },
  ];

  for (const c of commentSeeds) {
    const ticket = bySubject.get(c.subject);
    if (!ticket) continue;
    const { error } = await admin.from("comments").insert({
      ticket_id: ticket.id,
      author_id: c.author,
      body: c.body,
      created_at: daysAgo(c.daysAgo),
    });
    if (error) console.error("Comment seed failed:", c.subject, error.message);
  }

  console.log(`Seeded ${tickets.length} tickets and comments.`);
}

async function main() {
  console.log("Seeding HelpDesk Pro demo data...");
  console.log("URL:", url);

  const userMap: Record<string, SeedUser> = {};
  for (const u of DEMO_USERS) {
    const row = await ensureUser(u);
    userMap[u.email] = row;
  }

  const cats = await ensureCategories(userMap["admin@helpdeskpro.test"].id);
  await seedTickets(userMap, cats);

  console.log("\nDone.");
  console.log("Demo accounts:");
  for (const u of DEMO_USERS) {
    console.log(`  ${u.role.padEnd(14)} ${u.email}  /  ${u.password}`);
  }
  console.log("\nNOTE: Change demo passwords before using outside a disposable training environment.");
}

main().catch((e) => {
  console.error("Seed failed:", e);
  process.exit(1);
});
