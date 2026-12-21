import { LoadingScreen, PillPlaceholder, RowsPlaceholder, TitlePlaceholder } from "@/components/loading/Placeholders";

export default function Loading() {
  return (
    <LoadingScreen label="Loading chats" tab="chats">
      <TitlePlaceholder width="w-24" />
      <PillPlaceholder />
      <RowsPlaceholder />
    </LoadingScreen>
  );
}
