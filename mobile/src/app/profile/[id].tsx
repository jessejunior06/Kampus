import { Redirect, useLocalSearchParams } from "expo-router";
import { ProfileScreen } from "~/components/ProfileScreen";

/** §9 /profile/[id]: another student's profile. */
export default function OtherProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  if (!id) return <Redirect href="/profile" />;
  return <ProfileScreen userId={id} />;
}
