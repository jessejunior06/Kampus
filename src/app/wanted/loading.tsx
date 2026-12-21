import { LoadingScreen, PillPlaceholder, RowsPlaceholder, TitlePlaceholder } from "@/components/loading/Placeholders";

export default function Loading() {
  return (
    <LoadingScreen label="Loading requests" tab="home">
      <TitlePlaceholder width="w-36" />
      <PillPlaceholder />
      <RowsPlaceholder />
    </LoadingScreen>
  );
}
