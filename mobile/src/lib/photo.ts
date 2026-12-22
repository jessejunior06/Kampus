import { File } from "expo-file-system";
import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";

// Same size as the website's toJpeg (src/lib/media/to-jpeg.ts): the long edge at most 1600px, 85% JPEG.
const MAX_EDGE = 1600;
const QUALITY = 0.85;

export type Picked = { uri: string } | { error: string } | null;

type Source = "library" | "camera";

/**
 * A picked photo as an upload part. Expo's fetch only sends real files in a form, not
 * React Native's { uri, name, type } shorthand: with that it fails before sending.
 */
export const photoFile = (uri: string): Blob => new File(uri);

async function allowed(source: Source): Promise<string | null> {
  const permission = source === "camera"
    ? await ImagePicker.requestCameraPermissionsAsync()
    : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (permission.granted) return null;
  return source === "camera" ? "Allow camera access in Settings to take a photo." : "Allow photo access in Settings to add a photo.";
}

/** Shrink one picked photo to a JPEG the server accepts. */
async function toJpeg(asset: ImagePicker.ImagePickerAsset, edge: number): Promise<string> {
  const context = ImageManipulator.manipulate(asset.uri);
  if (Math.max(asset.width, asset.height) > edge) {
    context.resize(asset.width >= asset.height ? { width: edge } : { height: edge });
  }
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: QUALITY });
  return saved.uri;
}

export type PickedMany = { uris: string[] } | { error: string } | null;

/** Up to `max` photos from the gallery, or one from the camera, each shrunk to JPEG. Null when cancelled. */
export async function pickPhotos(source: Source, max: number, edge = MAX_EDGE): Promise<PickedMany> {
  const denied = await allowed(source);
  if (denied) return { error: denied };
  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ["images"], quality: 1, exif: false,
    allowsMultipleSelection: source === "library" && max > 1, selectionLimit: max,
  };
  const result = source === "camera" ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  if (result.canceled || result.assets.length === 0) return null;
  try {
    return { uris: await Promise.all(result.assets.slice(0, max).map((a) => toJpeg(a, edge))) };
  } catch {
    return { error: "Couldn't read that photo. Try a different one." };
  }
}

/** One photo (chats; profile photos pass 512, as the website does). */
export async function pickPhoto(source: Source, edge = MAX_EDGE): Promise<Picked> {
  const picked = await pickPhotos(source, 1, edge);
  if (!picked) return null;
  return "error" in picked ? picked : { uri: picked.uris[0] };
}
