import { Bone, LoadingScreen, PillPlaceholder, PostCardPlaceholder, TitlePlaceholder } from "@/components/loading/Placeholders";

/** Home while the feed loads. */
export default function Loading() {
  return (
    <LoadingScreen label="Loading posts" tab="home">
      <TitlePlaceholder width="w-28" />
      <PillPlaceholder />
      <PillPlaceholder />
      <Bone className="h-7 w-48" />
      <PostCardPlaceholder />
      <PostCardPlaceholder />
    </LoadingScreen>
  );
}
