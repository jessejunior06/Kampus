import { Bone, GridPlaceholder, LoadingScreen, PillPlaceholder, TitlePlaceholder } from "@/components/loading/Placeholders";

export default function Loading() {
  return (
    <LoadingScreen label="Loading Explore" tab="explore" wide>
      <TitlePlaceholder />
      <PillPlaceholder />
      <PillPlaceholder />
      <div className="flex gap-2">{[0, 1, 2, 3].map((i) => <Bone key={i} className="h-9 w-20" />)}</div>
      <GridPlaceholder />
    </LoadingScreen>
  );
}
