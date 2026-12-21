import { Bone, LoadingScreen } from "@/components/loading/Placeholders";

/** A chat while its messages load: header, safety banner, a few bubbles. */
export default function Loading() {
  return (
    <LoadingScreen label="Loading messages">
      <div className="flex items-center gap-3">
        <Bone className="h-9 w-9 rounded-full" />
        <Bone className="h-5 w-32" />
      </div>
      <Bone className="h-14 w-full rounded" />
      <div className="space-y-3 pt-4">
        <Bone className="h-10 w-2/3 rounded" />
        <Bone className="ml-auto h-10 w-1/2 rounded" />
        <Bone className="h-16 w-3/4 rounded" />
        <Bone className="ml-auto h-10 w-2/5 rounded" />
      </div>
    </LoadingScreen>
  );
}
