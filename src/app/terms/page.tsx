import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/LegalPage";

export const metadata: Metadata = { title: "Terms of Service · SlydThru" };

const SECTIONS = [
  {
    heading: "What SlydThru is",
    body: <p>A place for students at Ghanaian universities to list things and services they sell, browse what others sell, and message sellers. SlydThru is not a payment service and never holds money.</p>,
  },
  {
    heading: "Your account",
    body: (
      <>
        <p>One person, one account, one email address you will keep. You must be 18 or older.</p>
        <p>To sell, you confirm you are a student by uploading a student ID or enrollment letter. We review it by hand and delete the file within 24 hours.</p>
      </>
    ),
  },
  {
    heading: "Buying and selling",
    body: (
      <>
        <p>Payment is arranged between buyer and seller, by MoMo or cash. SlydThru can&apos;t refund money sent outside the app. Never pay before you see the item, and meet on campus.</p>
        <p>A handover code is a record that an item changed hands. It is not a guarantee of quality or payment.</p>
      </>
    ),
  },
  {
    heading: "What you can't post",
    body: <p>Scams, counterfeits, nudity, harassment, spam, impersonation, or anything illegal in Ghana. Sellers can post up to 3 times a day. New accounts wait 24 hours before sending message requests.</p>,
  },
  {
    heading: "Reports and moderation",
    body: <p>Anyone can report a post, comment, message or account. A person reviews every report. We may hide content, warn, mute, suspend or ban accounts. A suspended account can appeal from its suspended screen.</p>,
  },
  {
    heading: "Leaving",
    body: <p>You can delete your account in Settings. It is hidden at once and deleted for good after 30 days, unless you sign in and restore it first. Records under an open legal hold may be kept longer.</p>,
  },
];

export default function TermsPage() {
  return <LegalPage title="Terms of Service" sections={SECTIONS} />;
}
