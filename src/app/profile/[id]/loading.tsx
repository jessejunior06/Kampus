import { Bone, GridPlaceholder, LoadingScreen, ProfilePlaceholder } from "@/components/loading/Placeholders";

export default function Loading() {
  return (
    <LoadingScreen label="Loading profile" tab="profile" wide>
      <ProfilePlaceholder />
      <Bone className="h-4 w-2/3" />
      <Bone className="h-7 w-40" />
      <GridPlaceholder />
    </LoadingScreen>
  );
}
