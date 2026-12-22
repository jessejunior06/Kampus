import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";

// Same size as the website's toJpeg (src/lib/media/to-jpeg.ts): the long edge at most 1600px, 85% JPEG.
const MAX_EDGE = 1600;
const QUALITY = 0.85;

export type Picked = { uri: string } | { error: string } | null;

/** Pick from the gallery or take one with the camera, then shrink to JPEG. Null when cancelled. */
export async function pickPhoto(source: "library" | "camera"): Promise<Picked> {
  const permission = source === "camera"
    ? await ImagePicker.requestCameraPermissionsAsync()
    : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    return { error: source === "camera" ? "Allow camera access in Settings to take a photo." : "Allow photo access in Settings to send a photo." };
  }
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 1, exif: false };
  const result = source === "camera" ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  if (result.canceled || !result.assets[0]) return null;
  const asset = result.assets[0];
  const long = Math.max(asset.width, asset.height);
  const context = ImageManipulator.manipulate(asset.uri);
  if (long > MAX_EDGE) {
    context.resize(asset.width >= asset.height ? { width: MAX_EDGE } : { height: MAX_EDGE });
  }
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: QUALITY });
  return { uri: saved.uri };
}
