"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Badge, Card } from "@/components/ui";
import { Alert } from "@/components/Fields";
import { mediaErrorMessage } from "@/lib/media-error";
import { pendingCameraViewers, postCameraOffer, cameraShareState, endAllMyCameraBroadcasts } from "@/app/(app)/location/actions";

const ICE: RTCIceServer[] = [
  { urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] },
  ...(process.env.NEXT_PUBLIC_TURN_URL ? [{ urls: process.env.NEXT_PUBLIC_TURN_URL, username: process.env.NEXT_PUBLIC_TURN_USER, credential: process.env.NEXT_PUBLIC_TURN_PASS }] : []),
];

function gathered(pc: RTCPeerConnection) {
  if (pc.iceGatheringState === "complete") return Promise.resolve();
  return new Promise<void>((resolve) => {
    const t = setTimeout(resolve, 4000);
    pc.addEventListener("icegatheringstatechange", () => {
      if (pc.iceGatheringState === "complete") {
        clearTimeout(t);
        resolve();
      }
    });
  });
}

/**
 * Employee-side live camera & mic broadcast. Not a call: nobody rings, nobody has to answer. The
 * employee turns it on, their camera and mic open right away, and it keeps running — with a clear
 * on-screen indicator and this Stop button — until the employee turns it off. There is no other way
 * to open it.
 *
 * Who is allowed to watch is decided server-side (requestToWatchCamera → canViewEmployee): the
 * employee's own team leaders/managers up their reporting chain, nobody from another team. This
 * component does not know or care who ends up watching — it just answers whoever the server already
 * cleared, one peer connection per viewer, all sharing the one camera/mic stream.
 */
export function CameraShareCard() {
  const [sharing, setSharing] = useState(false);
  const [starting, setStarting] = useState(false);
  const [viewerCount, setViewerCount] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const stream = useRef<MediaStream | null>(null);
  const peers = useRef<Map<string, RTCPeerConnection>>(new Map());
  const pollTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const attachPreview = useCallback((el: HTMLVideoElement | null) => {
    if (el && stream.current) el.srcObject = stream.current;
  }, []);

  const stop = useCallback(async () => {
    if (pollTimer.current) {
      clearInterval(pollTimer.current);
      pollTimer.current = null;
    }
    await endAllMyCameraBroadcasts().catch(() => {});
    for (const pc of peers.current.values()) pc.close();
    peers.current.clear();
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    setSharing(false);
    setViewerCount(0);
  }, []);

  // Closing the tab/browser should stop the camera and mic too, not leave them open.
  useEffect(() => {
    if (!sharing) return;
    const onUnload = () => void stop();
    window.addEventListener("beforeunload", onUnload);
    return () => window.removeEventListener("beforeunload", onUnload);
  }, [sharing, stop]);

  // One peer connection per viewer row: answer any newly-requested viewer, and drop any whose row ended.
  const syncViewers = useCallback(async () => {
    const s = stream.current;
    if (!s) return;

    const pending = await pendingCameraViewers().catch(() => []);
    for (const { id } of pending) {
      if (peers.current.has(id)) continue;
      const p = new RTCPeerConnection({ iceServers: ICE });
      s.getTracks().forEach((t) => p.addTrack(t, s));
      peers.current.set(id, p);
      try {
        await p.setLocalDescription(await p.createOffer());
        await gathered(p);
        const res = await postCameraOffer(id, JSON.stringify(p.localDescription));
        if (res.error) {
          p.close();
          peers.current.delete(id);
        }
      } catch {
        p.close();
        peers.current.delete(id);
      }
    }

    let connected = 0;
    for (const [id, p] of peers.current) {
      const st = await cameraShareState(id).catch(() => null);
      if (!st || st.status === "ENDED") {
        p.close();
        peers.current.delete(id);
        continue;
      }
      if (st.answer && !p.currentRemoteDescription) {
        await p.setRemoteDescription(JSON.parse(st.answer)).catch(() => {});
      }
      if (p.currentRemoteDescription) connected++;
    }
    setViewerCount(connected);
  }, []);

  const start = async () => {
    setError(null);
    setStarting(true);
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      stream.current = s;
      setSharing(true); // preview and ON indicator right away — the camera is already live
      pollTimer.current = setInterval(() => void syncViewers(), 3000);
    } catch (err) {
      setError(mediaErrorMessage(err, true));
      await stop();
    } finally {
      setStarting(false);
    }
  };

  return (
    <Card className={`space-y-4 ${sharing ? "border-emerald-500/50 bg-emerald-500/[0.03]" : ""}`}>
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-line pb-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-bold text-ink">📷 Live Camera &amp; Mic Share</h2>
            {sharing && (
              <Badge tone="success">
                {viewerCount > 0 ? `● LIVE — ${viewerCount} of your team's leaders watching` : "● LIVE — camera & mic are on"}
              </Badge>
            )}
          </div>
          <p className="text-xs text-muted mt-0.5">
            Turns your camera and mic on for your team&apos;s leaders and managers only — not other teams. Nobody can turn this on for you — you start it, you stop it, any time.
          </p>
        </div>
      </div>

      {sharing && (
        <div className="relative mx-auto aspect-video w-full max-w-sm overflow-hidden rounded-2xl bg-black">
          <video ref={attachPreview} autoPlay playsInline muted className="h-full w-full object-cover" />
          <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-bold text-white">
            <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" /> LIVE
          </span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2.5">
        {!sharing ? (
          <button
            type="button"
            disabled={starting}
            onClick={start}
            className="rounded-xl bg-brand px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:opacity-90 disabled:opacity-60"
          >
            {starting ? "Starting camera & mic…" : "📷 Start Sharing My Camera & Mic"}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void stop()}
            className="rounded-xl border border-danger/50 bg-danger/10 px-4 py-2.5 text-xs font-bold text-danger transition hover:bg-danger/15"
          >
            ⏹ Stop Sharing
          </button>
        )}
      </div>

      {error && <Alert kind="error">{error}</Alert>}
    </Card>
  );
}
