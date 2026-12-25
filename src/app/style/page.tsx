import { notFound } from "next/navigation";
import { Button, type ButtonVariant } from "@/components/ui/Button";
import { Field, INPUT_CLASS, SELECT_CLASS } from "@/components/ui/Field";
import { PriceTag } from "@/components/ui/PriceTag";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { SearchBar } from "@/components/ui/SearchBar";
import { TabBar } from "@/components/layout/TabBar";
import { PostCard, type PostCardData } from "@/components/feed/PostCard";
import { RequestCard } from "@/components/messages/RequestCard";
import { TierBadge } from "@/components/trust/TierBadge";
import { SafetyMenu } from "@/components/safety/SafetyMenu";
import { ExploreCard } from "@/components/explore/ExploreCard";
import { NotificationList } from "@/components/notifications/NotificationList";
import { NotificationsLink } from "@/components/notifications/NotificationsLink";
import { SaleChip } from "@/components/posts/SaleChip";
import { SaleControl } from "@/components/posts/SaleControl";
import { AlertList } from "@/components/alerts/AlertList";
import { BoardCard } from "@/components/board/BoardCard";
import { HomeShortcuts } from "@/components/home/HomeShortcuts";
import { BOARD_FORM } from "@/lib/board/kinds";
import { GridPlaceholder, PostCardPlaceholder, ProfilePlaceholder, RowsPlaceholder } from "@/components/loading/Placeholders";
import { GetAlertsButton } from "@/components/alerts/GetAlertsButton";
import { HandoverReviews } from "@/components/reviews/HandoverReviews";
import { ratingLabel } from "@/lib/reviews/input";
import type { ReviewView } from "@/lib/reviews/load";
import { ProfileReviews } from "@/components/reviews/ProfileReviews";
import { WantedCard } from "@/components/wanted/WantedCard";
import { ExploreFilters } from "@/components/explore/ExploreFilters";
import { ExploreTabs } from "@/components/explore/ExploreTabs";
import { PeopleResults } from "@/components/explore/PeopleResults";
import { ActionPanel } from "@/components/admin/ActionPanel";
import { ReviewPanel } from "@/components/admin/ReviewPanel";
import { PushCard } from "@/components/push/PushCard";
import { HandoverScanner } from "@/components/handover/HandoverScanner";
import { formatCode, receiptTime } from "@/lib/handover/input";
import { ProfileHeader } from "@/components/profile/ProfileHeader";
import { SocialLinks } from "@/components/profile/SocialLinks";
import { SocialLinksEditor } from "@/components/profile/SocialLinksEditor";
import { AvatarEditor } from "@/components/profile/AvatarEditor";
import { BioEditor } from "@/components/profile/BioEditor";
import { UsernameForm } from "@/components/profile/UsernameForm";
import { AddPeopleList } from "@/components/people/AddPeopleList";
import { AddFriendsLink } from "@/components/people/AddFriendsLink";
import { ConnectButtons } from "@/components/people/ConnectButtons";
import { DeleteAccountSection } from "@/components/settings/DeleteAccountSection";
import { PasskeySection } from "@/components/settings/PasskeySection";
import { SessionsSection } from "@/components/settings/SessionsSection";
import { TwoFactorSection } from "@/components/settings/TwoFactorSection";
import type { ProfileView } from "@/lib/profile/load";
import { actionsFor } from "@/lib/admin/actions";
import { ChatBubblesDemo, FeedSwitcher, ImagePickerDemo, ReportSheetDemo } from "./InteractiveDemos";

const SAMPLE_ID = "00000000-0000-4000-8000-000000000000";
// The only design reference (§8, §9). Dev only.
const COLORS = [
  ["paper", "bg-paper"], ["ink", "bg-ink"], ["ink-soft", "bg-ink-soft"],
  ["accent", "bg-accent"], ["accent-soft", "bg-accent-soft"], ["indigo", "bg-indigo"],
] as const;
const VARIANTS: ButtonVariant[] = ["primary", "accent", "outline", "ghost", "disabled"];
const VOICE = [
  ["Welcome back! 👋", "Good morning. 3 new requests, 2 need a reply."],
  ["Nothing here yet! ✨", "No printing sellers yet. We're inviting 20 this week."],
  ["Post created successfully!", "Posted. 2 more today."],
  ["Error: request failed", "Couldn't send that. Check your connection and try again."],
  ["Are you sure?", "Block Nana? You won't see each other's posts or messages."],
] as const;
/** Plain squares in the palette, as data: URLs, so the carousel and photo badge show here. */
const swatch = (fill: string) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><rect width="1" height="1" fill="${fill}"/></svg>`)}`;
const SAMPLE_PHOTOS = [swatch("#F2C6B5"), swatch("#57534E"), swatch("#312E81")];

const SAMPLE_POSTS: PostCardData[] = [
  { id: "1", title: "Engineering maths textbook, 3rd ed.", priceGhs: 120, category: "Thrift", campus: "KNUST", sellerName: "Esi Mensah", postedAgo: "2h", likes: 4, liked: true, saved: false,
    imageUrl: SAMPLE_PHOTOS[0], photos: SAMPLE_PHOTOS },
  { id: "2", title: "Braids, any style, Saturday slots", priceGhs: null, category: "Hair", campus: "KNUST", sellerName: "Akua B.", postedAgo: "1d", likes: 11, liked: false, saved: true },
];

const SAMPLE_REVIEWS: ReviewView[] = [
  { id: "r1", rating: 5, body: "On time, and the book was exactly as described.", role: "buyer", createdAt: "2026-12-20T10:00:00Z",
    reviewerId: "r1", reviewerName: "Kojo Asante" },
  { id: "r2", rating: 4, body: null, role: "seller", createdAt: "2026-12-20T11:00:00Z",
    reviewerId: "r2", reviewerName: "Efua Mensah", avatarUrl: SAMPLE_PHOTOS[0] },
];

const SAMPLE_REQUESTS: PostCardData[] = [
  { id: "w1", kind: "wanted", title: "Scientific calculator, fx-991", priceGhs: 100, category: "Tech", campus: "KNUST", sellerName: "Kojo Asante",
    postedAgo: "40m", likes: 0, liked: false, saved: false, photos: [SAMPLE_PHOTOS[1]], imageUrl: SAMPLE_PHOTOS[1] },
  { id: "w2", kind: "wanted", title: "Someone to print 40 pages tonight", priceGhs: null, category: "Printing", campus: "UG", sellerName: "Efua Mensah",
    postedAgo: "3h", likes: 0, liked: false, saved: false },
];

const SAMPLE_BOARD: PostCardData[] = [
  { id: "b1", kind: "lost", title: "Blue Casio calculator, near the Main Library", priceGhs: null, category: "Other", campus: "KNUST",
    sellerName: "Ama Owusu", postedAgo: "1h", likes: 0, liked: false, saved: false,
    body: "Black case with my name on a sticker inside. Last had it on the second floor on Tuesday afternoon. Please message me if you see it, I have a test on Friday and need it back." },
  { id: "b2", kind: "found", title: "Black umbrella in Hall 3 common room", priceGhs: null, category: "Other", campus: "UG",
    sellerName: "Kojo Asante", postedAgo: "5h", likes: 0, liked: false, saved: false, photos: [SAMPLE_PHOTOS[1]] },
  { id: "b3", kind: "notice", title: "Maths study group, Thursdays 6pm", priceGhs: null, category: "Other", campus: "UCC",
    sellerName: "Efua Mensah", postedAgo: "2d", likes: 0, liked: false, saved: false },
];

/** A stand-in profile photo (inline SVG: /style loads nothing from storage). */
const SAMPLE_PHOTO =
  "data:image/svg+xml;utf8," +
  encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#F2C6B5"/><circle cx="32" cy="26" r="11" fill="#57534E"/><path d="M12 60c2-12 10-18 20-18s18 6 20 18z" fill="#57534E"/></svg>');

const SAMPLE_PROFILE: ProfileView = {
  id: SAMPLE_ID, name: "Ama Owusu", username: "ama.owusu", campus: "KNUST", memberSince: "Sep 2026",
  bio: "Thrift finds and lash sets. Hall 6, evenings.", tier: 1, handovers: 0,
};

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4">
      <h2 className="font-display text-2xl font-bold">{title}</h2>
      {children}
    </section>
  );
}

function MiniHome() {
  return (
    <div className="mx-auto max-w-sm overflow-hidden rounded border border-ink/10">
      <div className="space-y-4 p-4">
        <p className="font-display text-[28px] font-extrabold">SlydThru<span className="text-accent">.</span></p>
        <FeedSwitcher />
        <SearchBar />
        <SectionHeader title="New on campus" sub="posted in the last 3 days" />
        {SAMPLE_POSTS.map((p) => <PostCard key={p.id} post={p} live={false} />)}
      </div>
      <TabBar active="home" chatsBadge="3" />
    </div>
  );
}

export default function StylePage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <main className="mx-auto max-w-3xl space-y-12 px-4 py-10">
      <h1 className="font-display text-4xl font-extrabold">SlydThru<span className="text-accent">.</span> style</h1>

      <Block title="Colours">
        <div className="grid grid-cols-3 gap-3">
          {COLORS.map(([name, bg]) => (
            <div key={name} className="space-y-1">
              <div className={`h-14 rounded border border-ink/10 ${bg}`} />
              <p className="font-mono text-xs">{name}</p>
            </div>
          ))}
        </div>
      </Block>

      <Block title="Type">
        <p className="font-display text-3xl font-extrabold">Bricolage Grotesque — display, 20px and up</p>
        <p>Gabarito — body, buttons, labels, inputs, chips.</p>
        <p className="font-mono text-sm">Space Mono — GH₵ 45 · 14:32 · 482913</p>
      </Block>

      <Block title="Buttons">
        {(["sm", "md", "lg"] as const).map((size) => (
          <div key={size} className="flex flex-wrap gap-2">
            {VARIANTS.map((v) => <Button key={v} variant={v} size={size}>{v}</Button>)}
          </div>
        ))}
      </Block>

      <Block title="Price tags">
        <div className="flex flex-wrap items-center gap-3">
          <PriceTag price={15} size="sm" /><PriceTag price={120} /><PriceTag price={2500} size="lg" />
        </div>
      </Block>

      <Block title="Chips and badges">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-sm bg-accent px-3 py-1 text-sm text-paper">Thrift</span>
          <span className="rounded-sm border border-ink/10 px-3 py-1 text-sm">Food</span>
          <TierBadge tier={0} /><TierBadge tier={1} /><TierBadge tier={2} handovers={12} />
          <SaleChip state="reserved" /><SaleChip state="sold" />
          <a href="#" className="text-sm text-indigo underline">Indigo is for links</a>
        </div>
      </Block>

      <Block title="Controls">
        <FeedSwitcher />
        <SearchBar />
        <SectionHeader title="New on campus" sub="posted in the last 3 days" />
      </Block>

      <Block title="Form fields">
        <div className="max-w-sm space-y-4">
          <div className="space-y-1.5">
            <span className="text-sm font-medium">Photos</span>
            <ImagePickerDemo />
          </div>
          <Field label="Display name" hint="Use the name on your student ID.">
            <input defaultValue="Esi Mensah" className={INPUT_CLASS} />
          </Field>
          <Field label="Campus">
            <select defaultValue="knust" className={SELECT_CLASS}>
              <option value="knust">KNUST</option>
            </select>
          </Field>
          <Field label="Date of birth" hint="SlydThru is for students 18 and over. We check it and don't store it.">
            <input type="date" defaultValue="2004-05-12" className={`${INPUT_CLASS} font-mono`} />
          </Field>
        </div>
      </Block>
      <Block title="Cards">
        <PostCard post={SAMPLE_POSTS[0]} live={false} />
        <RequestCard request={{ name: "Kojo Asante", username: "kojo.a", campus: "KNUST", memberSince: "Sep 2026", about: "Engineering maths textbook", preview: "Is it still available? I can pick up at Unity Hall." }} />
      </Block>

      <Block title="Explore">
        <div className="space-y-4">
          <ExploreFilters query={{ q: "", category: "Hair", campus: null, offset: 0 }}
            campuses={[{ id: SAMPLE_ID, name: "KNUST" }]} />
          <ul className="grid max-w-md grid-cols-2 gap-3">
            {SAMPLE_POSTS.slice(0, 2).map((p) => <li key={p.id}><ExploreCard post={p} /></li>)}
            {/* Profiles and saved lists still show these; Home and Explore leave sold posts out. */}
            <li><ExploreCard post={{ ...SAMPLE_POSTS[0], id: "sample-reserved", saleState: "reserved" }} /></li>
            <li><ExploreCard post={{ ...SAMPLE_POSTS[1], id: "sample-sold", saleState: "sold" }} /></li>
          </ul>
          {/* On your own post, not live: tap to see what the seller is told. */}
          <SaleControl live={false} postId={SAMPLE_ID} initial="available" />
        </div>
      </Block>

      <Block title="Loading placeholders">
        {/* Each main page's loading.tsx builds from these while the server page loads. */}
        <div className="grid max-w-3xl gap-6 md:grid-cols-2">
          <PostCardPlaceholder />
          <div className="space-y-5">
            <ProfilePlaceholder />
            <RowsPlaceholder count={3} />
            <GridPlaceholder count={2} />
          </div>
        </div>
      </Block>

      <Block title="Alerts">
        <div className="max-w-md space-y-4">
          {/* Saved searches and price drops (migration 30). */}
          <GetAlertsButton live={false} alert={{ keywords: ["printing"], category: "Printing", campusId: null }} />
          <AlertList live={false} now="2026-12-21T12:00:00Z" alerts={[
            { id: "a1", label: "\"colour printing\" in Printing at KNUST", keywords: ["colour", "printing"], category: "Printing", campusId: null, lastUsedAt: "2026-12-20T12:00:00Z" },
            { id: "a2", label: "Food at UCC", keywords: [], category: "Food", campusId: null, lastUsedAt: "2026-09-01T12:00:00Z" },
          ]} />
          <AlertList live={false} now="2026-12-21T12:00:00Z" alerts={[]} />
        </div>
      </Block>

      <Block title="Reviews">
        <div className="max-w-md space-y-4">
          {/* Only after a confirmed handover; blind until both are in or 14 days pass (migration 28). */}
          <ProfileHeader profile={SAMPLE_PROFILE} rating={ratingLabel(12, 4.83)} />
          <HandoverReviews live={false} handoverId={SAMPLE_ID} otherName="Kojo" mine={null} theirs={null} open revealOn="4 Jan" />
          <HandoverReviews live={false} handoverId={SAMPLE_ID} otherName="Kojo" mine={SAMPLE_REVIEWS[0]} theirs={null} open revealOn="4 Jan" />
          <HandoverReviews live={false} handoverId={SAMPLE_ID} otherName="Kojo" mine={SAMPLE_REVIEWS[0]} theirs={SAMPLE_REVIEWS[1]} open revealOn="4 Jan" />
          <ProfileReviews reviews={SAMPLE_REVIEWS} viewerId="nobody" />
        </div>
      </Block>

      <Block title="Noticeboard">
        <div className="max-w-md space-y-4">
          {/* Lost, found and notices (migration 31): their own section at /board. */}
          <HomeShortcuts />
          {SAMPLE_BOARD.map((p) => <BoardCard key={p.id} post={p} />)}
          <BoardCard post={{ ...SAMPLE_BOARD[0], mine: true }} />
          <SaleControl live={false} postId={SAMPLE_ID} initial="available" kind="lost" />
          <p className="rounded-sm border border-ink/20 p-3 text-sm text-ink">{BOARD_FORM.found.note}</p>
        </div>
      </Block>

      <Block title="Looking for">
        <div className="max-w-md space-y-4">
          {/* Requests have their own section: never mixed into the feed or Explore. */}
          <WantedCard post={SAMPLE_REQUESTS[0]} />
          <WantedCard post={{ ...SAMPLE_REQUESTS[1], mine: true }} />
          <SaleControl live={false} postId={SAMPLE_ID} initial="available" kind="wanted" />
          <ExploreCard post={{ ...SAMPLE_REQUESTS[0], id: "sample-found", saleState: "sold" }} />
        </div>
      </Block>

      <Block title="People">
        {/* Explore's People tab. The tabs are live links to /explore. */}
        <div className="max-w-md space-y-4">
          <ExploreTabs tab="people" q="ama" />
          <PeopleResults q="ama" people={[
            { id: SAMPLE_ID, username: "ama.owusu", displayName: "Ama Owusu", campus: "KNUST", confirmed: true },
            { id: "00000000-0000-4000-8000-000000000002", username: "amaprints", displayName: "Ama Prints", campus: "UG", confirmed: false },
            { id: "00000000-0000-4000-8000-000000000003", username: null, displayName: "Kwame Ama", campus: null, confirmed: false },
          ]} />
          <PeopleResults q="@kofi" people={[]} />
          {/* Not live: buttons change state here without saving. */}
          <ConnectButtons live={false} person={{ id: SAMPLE_ID, name: "Ama" }} requestHref="/style"
            initial={{ iAdded: false, theyAdded: false, conversationId: null }} />
          <ConnectButtons live={false} person={{ id: SAMPLE_ID, name: "Kofi" }} requestHref={null}
            initial={{ iAdded: false, theyAdded: true, conversationId: null }} />
          <ConnectButtons live={false} person={{ id: SAMPLE_ID, name: "Esi" }} requestHref="/style"
            initial={{ iAdded: true, theyAdded: true, conversationId: SAMPLE_ID }} />
          {/* Chats, top right: nobody waiting, 3 waiting, more than 9. Live links to /add. */}
          <div className="flex items-center gap-4">
            <AddFriendsLink count={0} />
            <AddFriendsLink count={3} />
            <AddFriendsLink count={12} />
          </div>
          <AddPeopleList live={false} title="Added you" actionLabel="Add back" people={[
            { id: SAMPLE_ID, username: "kojo.a", displayName: "Kojo Asante", detail: "KNUST" },
            { id: "00000000-0000-4000-8000-000000000004", username: "efua", displayName: "Efua Mensah", detail: "UCC" },
          ]} />
          <AddPeopleList live={false} title="People you may know" actionLabel="Add" people={[
            { id: "00000000-0000-4000-8000-000000000005", username: "yaw.d", displayName: "Yaw Darko", detail: "4 mutual friends", avatarUrl: SAMPLE_PHOTO },
            { id: "00000000-0000-4000-8000-000000000006", username: "abena", displayName: "Abena Ofori", detail: "KNUST" },
          ]} />
        </div>
      </Block>

      <Block title="Safety">
        <div className="flex flex-wrap items-center gap-4">
          <ReportSheetDemo />
          {/* Live menu on a sample id: the API refuses it, which shows the error states. */}
          <SafetyMenu report={{ targetType: "post", targetId: SAMPLE_ID }}
            block={{ userId: SAMPLE_ID, name: "Nana", after: "/style" }} />
          <span className="text-sm text-ink-soft">⋯ menu on a post or chat: Report, Block</span>
        </div>
      </Block>

      <Block title="Profile">
        <div className="max-w-md space-y-6">
          <ProfileHeader profile={SAMPLE_PROFILE} />
          <ProfileHeader profile={{ ...SAMPLE_PROFILE, name: "Kofi", username: "kofi.prints", tier: 2, handovers: 12, bio: null, avatarUrl: SAMPLE_PHOTO }} />
          {/* Own profile photo, not live: no photo yet, then with one. */}
          <AvatarEditor live={false} />
          <AvatarEditor live={false} avatarUrl={SAMPLE_PHOTO} />
          {/* Own profile bio, not live. Empty, then with text (tap Edit to see the form). */}
          <BioEditor live={false} initial={null} />
          <BioEditor live={false} initial={SAMPLE_PROFILE.bio} />
          {/* Username in settings, not live: can change now, then waiting for the 30 days. */}
          <UsernameForm live={false} mode="settings" initial="ama.owusu" nextChange={null} />
          <UsernameForm live={false} mode="settings" initial="ama.owusu" nextChange="2027-01-09T12:00:00Z" />
          <SocialLinks links={[
            { platform: "instagram", url: "https://instagram.com/ama.thrift", visibility: "everyone" },
            { platform: "whatsapp", url: "https://wa.me/233200000000", visibility: "request_accepted" },
          ]} />
          {/* Not live: Save does nothing here. */}
          <SocialLinksEditor live={false}
            initial={{ instagram: { url: "https://instagram.com/ama.thrift", visibility: "everyone" } }} />
        </div>
      </Block>

      <Block title="Settings">
        {/* Live sections on sample data: their buttons call the real API, which answers for the signed-in user. */}
        <div className="grid max-w-3xl gap-3 sm:grid-cols-2">
          <PasskeySection passkeys={[{ id: "demo", name: "Chrome on Android", added: "3d", lastUsed: "now" }]} />
          <TwoFactorSection enabled isAdmin={false} />
          <SessionsSection sessions={[
            { id: "a", device: "Safari on iPhone", lastActive: "now", isCurrent: true },
            { id: "b", device: "Chrome on Windows", lastActive: "2d", isCurrent: false },
          ]} />
          <DeleteAccountSection />
        </div>
      </Block>

      <Block title="Chat">
        {/* Live photos need a real message, so only the expired state shows here. */}
        <ChatBubblesDemo />
      </Block>

      <Block title="Handover">
        {/* The scanner is live but idle until "Start camera". The buyer's QR isn't shown: it makes a real code on load. */}
        <div className="grid max-w-3xl gap-6 sm:grid-cols-2">
          <HandoverScanner />
          <div className="space-y-1 text-center">
            <p className="font-mono text-[28px] tracking-[0.2em]">{formatCode("042913")}</p>
            <p className="text-sm text-ink-soft">No signal? The seller can type this code instead.</p>
            <p className="font-mono text-sm text-ink-soft">Expires in 14:05</p>
            <p className="pt-4 font-mono text-sm">Confirmed at {receiptTime("2026-12-11T14:05:09Z")}</p>
          </div>
        </div>
      </Block>

      <Block title="Notifications">
        {/* Pinned states: the live card on /chats picks one from the browser. */}
        <div className="grid max-w-3xl gap-3 sm:grid-cols-2">
          <PushCard publicKey="demo" preview="offer" />
          <PushCard publicKey="demo" preview="failed" />
          <PushCard publicKey="demo" preview="homescreen" />
          <PushCard publicKey="demo" preview="blocked" />
        </div>
        {/* The bell on Home: no unread, 3, then capped. */}
        <div className="flex items-center gap-4">
          <NotificationsLink count={0} />
          <NotificationsLink count={3} />
          <NotificationsLink count={14} />
        </div>
        <div className="max-w-md space-y-3">
          <NotificationList items={[
            { id: "n1", text: "Kojo and 3 others liked Engineering maths textbook, 3rd ed.", href: "#", time: "5m", unread: true, actorName: "Kojo Asante", avatarUrl: SAMPLE_PHOTO },
            { id: "n2", text: "Efua (@efua) added you. Add them back to chat.", href: "#", time: "2h", unread: true, actorName: "Efua Mensah" },
            { id: "n3", text: "You're a confirmed seller. You can post now.", href: "#", time: "1d", unread: false, actorName: null },
          ]} />
          <NotificationList items={[]} />
        </div>
      </Block>

      <Block title="Admin">
        {/* Live panel on a sample id: the API refuses it (non-admin or no report), which shows the error state. */}
        <div className="max-w-xl rounded border border-ink/10 p-4">
          <ActionPanel reportId={SAMPLE_ID} actions={actionsFor("post")} personName="Nana" />
        </div>
        <div className="mt-4 max-w-xl rounded border border-ink/10 p-4">
          <ReviewPanel submissionId={SAMPLE_ID} name="Nana" />
        </div>
      </Block>

      <Block title="Voice">
        <table className="w-full text-left text-sm">
          <thead><tr className="border-b border-ink/10"><th className="py-2">Not this</th><th>This</th></tr></thead>
          <tbody>
            {VOICE.map(([bad, good]) => (
              <tr key={good} className="border-b border-dashed border-ink/10">
                <td className="py-2 pr-4 text-ink-soft line-through">{bad}</td><td>{good}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Block>

      <Block title="Reference screen">
        <MiniHome />
      </Block>
    </main>
  );
}
