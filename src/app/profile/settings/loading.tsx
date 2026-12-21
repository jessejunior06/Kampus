import { LoadingScreen, RowsPlaceholder, TitlePlaceholder } from "@/components/loading/Placeholders";

export default function Loading() {
  return (
    <LoadingScreen label="Loading settings">
      <TitlePlaceholder />
      <RowsPlaceholder count={6} />
    </LoadingScreen>
  );
}
