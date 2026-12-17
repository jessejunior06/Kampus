import { Button } from "@/components/ui/Button";

export type RequestCardData = {
  name: string;
  username?: string | null;
  campus: string;
  memberSince: string;
  about: string;
  preview?: string;
};

type Props = {
  request: RequestCardData;
  onAccept?: () => void;
  onDecline?: () => void;
  busy?: boolean;
};

/** Message request (§8): "About:" chip, dark Accept, outline Decline. No handlers = static (/style). */
export function RequestCard({ request, onAccept, onDecline, busy = false }: Props) {
  return (
    <div className="space-y-3 rounded border border-ink/10 p-4">
      <div className="flex items-center gap-3">
        <span aria-hidden className="flex h-10 w-10 items-center justify-center rounded-full bg-ink/[0.08] font-medium">
          {request.name.charAt(0).toUpperCase()}
        </span>
        <div>
          <p className="font-medium">
            {request.name}
            {request.username && <span className="ml-1.5 font-normal text-ink-soft">@{request.username}</span>}
          </p>
          <p className="text-xs text-ink-soft">{request.campus} · member since {request.memberSince}</p>
        </div>
      </div>
      <span className="inline-flex rounded-sm border border-accent/50 px-2 py-0.5 text-xs">About: {request.about}</span>
      {request.preview && <p className="text-sm text-ink-soft">{request.preview}</p>}
      <div className="flex gap-2">
        <Button size="sm" onClick={onAccept} disabled={busy}>Accept</Button>
        <Button size="sm" variant="outline" onClick={onDecline} disabled={busy}>Decline</Button>
      </div>
    </div>
  );
}
