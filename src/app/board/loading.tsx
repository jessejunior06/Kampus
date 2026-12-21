import { LoadingScreen, PillPlaceholder, RowsPlaceholder, TitlePlaceholder } from "@/components/loading/Placeholders";

export default function Loading() {
  return (
    <LoadingScreen label="Loading the noticeboard" tab="home">
      <TitlePlaceholder width="w-40" />
      <PillPlaceholder />
      <RowsPlaceholder />
    </LoadingScreen>
  );
}
