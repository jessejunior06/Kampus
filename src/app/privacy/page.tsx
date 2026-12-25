import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/LegalPage";

export const metadata: Metadata = { title: "Privacy Policy · SlydThru" };

const SECTIONS = [
  {
    heading: "What we collect",
    body: (
      <>
        <p>Your email, display name, campus, date of birth check, bio and avatar. What you post, like, save, comment and send in messages. Social links you add, each with the visibility you choose.</p>
        <p>A device fingerprint at sign-up, used only to spot many accounts on one device. We never collect your location or phone number.</p>
      </>
    ),
  },
  {
    heading: "Student ID documents",
    body: <p>Stored in a private folder, seen only by the reviewer, and deleted within 24 hours of review. We never share them.</p>,
  },
  {
    heading: "How long we keep things",
    body: (
      <ul className="list-disc space-y-1 pl-5">
        <li>Photos sent in chats: 24 hours.</li>
        <li>Messages: 90 days. We notify you 7 days before.</li>
        <li>Notifications: 90 days.</li>
        <li>Unanswered message requests: 14 days.</li>
        <li>Deleted accounts: 30 days, then everything is removed.</li>
      </ul>
    ),
  },
  {
    heading: "Who can see what",
    body: <p>Signed-in students see published posts and public profile details. Messages are visible only to the people in the conversation. Moderators can see reported content to review it. We don&apos;t sell your data or show ads.</p>,
  },
  {
    heading: "Services we use",
    body: <p>Supabase (database, sign-in and files), Cloudflare Turnstile (bot checks), Resend (email), an image-safety scanner for uploaded photos, Upstash (rate limits) and Sentry (error reports, without personal details).</p>,
  },
  {
    heading: "Your choices",
    body: <p>In Settings you can download your data as a zip, log out other devices, turn on two-factor, and delete your account.</p>,
  },
];

export default function PrivacyPage() {
  return <LegalPage title="Privacy Policy" sections={SECTIONS} />;
}
