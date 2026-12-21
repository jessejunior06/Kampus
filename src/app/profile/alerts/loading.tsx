import { LoadingScreen, RowsPlaceholder, TitlePlaceholder } from "@/components/loading/Placeholders";

/** Overrides the profile placeholder for this simpler page. */
export default function Loading() {
  return (
    <LoadingScreen label="Loading alerts">
      <TitlePlaceholder width="w-24" />
      <RowsPlaceholder count={3} />
    </LoadingScreen>
  );
}
