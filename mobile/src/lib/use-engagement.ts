import { useState } from "react";
import { Alert } from "react-native";
import { setLike, setSave } from "./browse";
import { tap } from "./haptics";

type State = { liked: boolean; likes: number; saved: boolean };

/**
 * Like and save with an instant change on screen, undone if the server says no.
 * The server keys every like and save on the signed-in user (§10).
 */
export function useEngagement(postId: string, initial: State) {
  const [state, setState] = useState(initial);

  async function toggleLike() {
    const before = state;
    const liked = !before.liked;
    tap();
    setState({ ...before, liked, likes: Math.max(0, before.likes + (liked ? 1 : -1)) });
    const res = await setLike(postId, liked);
    if (!res.ok) { setState(before); Alert.alert(res.error); }
  }

  async function toggleSave() {
    const before = state;
    tap();
    setState({ ...before, saved: !before.saved });
    const res = await setSave(postId, !before.saved);
    if (!res.ok) { setState(before); Alert.alert(res.error); }
  }

  return { ...state, toggleLike, toggleSave };
}
