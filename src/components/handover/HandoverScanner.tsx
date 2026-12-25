"use client";

import { useRouter } from "next/navigation";
import jsQR from "jsqr";
import { ScanLine } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Field, INPUT_CLASS } from "@/components/ui/Field";
import { TOKEN_PATTERN } from "@/lib/handover/input";
import { NETWORK_ERROR, postJson } from "@/lib/post-json";

type Camera = "off" | "starting" | "on" | "denied" | "unavailable";

const SCAN_EVERY_MS = 250;
/** Frames are scaled down to this width before decoding: plenty for a phone-held QR. */
const FRAME_WIDTH = 640;

const CAMERA_HINT: Record<Camera, string> = {
  off: "Point your camera at the buyer's QR.",
  starting: "Point your camera at the buyer's QR.",
  on: "",
  denied: "Camera is blocked. Allow it for SlydThru in your browser settings, or type the code below.",
  unavailable: "No camera found. Type the code below.",
};

/** §9 /handover/scan: camera QR scanner, or "Enter code manually" (6 digits). */
export function HandoverScanner() {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const lastSeen = useRef<string | null>(null);
  const inFlight = useRef(false);
  const [camera, setCamera] = useState<Camera>("off");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);
  useEffect(() => stopCamera, [stopCamera]);

  const confirm = useCallback(async (body: { token: string } | { code: string }) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    try {
      const res = await postJson("/api/handovers/confirm", body);
      if (!res.ok) {
        setError(res.data.error ?? NETWORK_ERROR);
        return;
      }
      stopCamera();
      router.push(`/handover/${res.data.id}`);
    } catch {
      setError(NETWORK_ERROR);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }, [router, stopCamera]);

  async function startCamera() {
    if (!navigator.mediaDevices?.getUserMedia) return setCamera("unavailable");
    setCamera("starting");
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) return stopCamera();
      video.srcObject = stream;
      await video.play();
      setCamera("on");
    } catch (err) {
      setCamera(err instanceof DOMException && err.name === "NotAllowedError" ? "denied" : "unavailable");
    }
  }

  useEffect(() => {
    if (camera !== "on") return;
    const timer = setInterval(() => {
      const video = videoRef.current;
      if (!video || video.readyState < video.HAVE_CURRENT_DATA || inFlight.current || !video.videoWidth) return;
      const scale = Math.min(1, FRAME_WIDTH / video.videoWidth);
      const width = Math.round(video.videoWidth * scale);
      const height = Math.round(video.videoHeight * scale);
      const canvas = canvasRef.current ?? (canvasRef.current = document.createElement("canvas"));
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(video, 0, 0, width, height);
      const found = jsQR(ctx.getImageData(0, 0, width, height).data, width, height, { inversionAttempts: "dontInvert" });
      // Each distinct QR is sent once; a regenerated code is a new one.
      if (!found || found.data === lastSeen.current) return;
      lastSeen.current = found.data;
      if (!TOKEN_PATTERN.test(found.data)) return setError("That isn't a SlydThru handover code.");
      void confirm({ token: found.data });
    }, SCAN_EVERY_MS);
    return () => clearInterval(timer);
  }, [camera, confirm]);

  function submitCode(e: FormEvent) {
    e.preventDefault();
    void confirm({ code });
  }

  const digits = code.replace(/[\s-]/g, "");

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <video ref={videoRef} muted playsInline aria-label="Camera view"
          className={camera === "on" ? "aspect-square w-full rounded border border-ink/10 bg-ink object-cover" : "hidden"} />
        {camera !== "on" && (
          <div className="flex aspect-square w-full flex-col items-center justify-center gap-4 rounded border border-dashed border-ink/20 px-6 text-center">
            <ScanLine aria-hidden strokeWidth={2.4} className="h-10 w-10 text-ink-soft" />
            <p className="text-sm text-ink-soft">{CAMERA_HINT[camera]}</p>
            {(camera === "off" || camera === "starting") && (
              <Button onClick={startCamera} disabled={camera === "starting"}>
                {camera === "starting" ? "Starting camera" : "Start camera"}
              </Button>
            )}
          </div>
        )}
        {busy && <p className="text-sm text-ink-soft">Checking the code</p>}
      </div>

      <form onSubmit={submitCode} className="space-y-3 border-t border-dashed border-ink/15 pt-5">
        <Field label="Enter code manually">
          <input className={`${INPUT_CLASS} font-mono tracking-[0.3em]`} inputMode="numeric" autoComplete="off"
            maxLength={7} placeholder="000 000" value={code} onChange={(e) => setCode(e.target.value)} />
        </Field>
        <Button type="submit" variant="outline" disabled={busy || !/^\d{6}$/.test(digits)}>Confirm handover</Button>
      </form>
      {error && <p role="alert" className="text-sm text-ink">{error}</p>}
    </div>
  );
}
