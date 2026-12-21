import { LoadingScreen, RowsPlaceholder, TitlePlaceholder } from "@/components/loading/Placeholders";

export default function Loading() {
  return (
    <LoadingScreen label="Loading notifications" tab="home">
      <TitlePlaceholder width="w-44" />
      <RowsPlaceholder count={8} />
    </LoadingScreen>
  );
}
