import { LoadingScreen, PillPlaceholder, RowsPlaceholder, TitlePlaceholder } from "@/components/loading/Placeholders";

export default function Loading() {
  return (
    <LoadingScreen label="Loading people">
      <TitlePlaceholder width="w-36" />
      <PillPlaceholder />
      <RowsPlaceholder />
    </LoadingScreen>
  );
}
