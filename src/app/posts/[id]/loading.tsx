import { Bone, LoadingScreen, PostCardPlaceholder } from "@/components/loading/Placeholders";

export default function Loading() {
  return (
    <LoadingScreen label="Loading post">
      <Bone className="h-5 w-16" />
      <PostCardPlaceholder />
    </LoadingScreen>
  );
}
