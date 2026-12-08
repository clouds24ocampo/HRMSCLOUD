"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui";
import { requestToWatchCamera, watchRowState, answerCameraWatch, endMyCameraWatch } from "./actions";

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
 * Shows one employee's live camera/mic feed inline, with no Accept step on this side — they already
 * decided to share by turning it on. This view-only tile connects automatically while they are
 * sharing, and shows nothing when they are not.
 *
 * Team isolation lives entirely server-side (requestToWatchCamera → canViewEmployee): if this viewer
 * is not that employee's team leader/manager up the chain (or doesn't hold view-all), the request
 * comes back with an error and nothing ever renders here. This component does not re-check who is
 * allowed — the server already refuses to hand it an offer for anyone outside the viewer's team.
 */
export function LiveCameraViewer({ employeeId, employeeName }: { employeeId: string; employeeName: string }) {
  const [state, setState] = useState<"idle" | "connecting" | "connected" | "offline" | "denied">("idle");
  const pc = useRef<RTCPeerConnection | null>(null);
  const rowId = useRef<string | null>(null);
  const videoEl = useRef<HTMLVideoElement | null>(null);

  const attach = useCallback((el: HTMLVideoElement | null) => {
    videoEl.current = el;
  }, []);

  const teardown = useCallback(() => {
    if (rowId.current) void endMyCameraWatch(rowId.current).catch(() => {});
    pc.current?.close();
    pc.current = null;
    rowId.current = null;
    if (videoEl.current) videoEl.current.srcObject = null;
  }, []);

  useEffect(() => {
    teardown();

    const tick = async () => {
      if (!rowId.current) {
        const req = await requestToWatchCamera(employeeId).catch(() => null);
        if (!req || req.error) {
          setState(req?.error === "This person is not on your team — you can only watch your own team's camera shares." ? "denied" : "idle");
          return;
        }
        rowId.current = req.id ?? null;
        setState("connecting");
        if (req.offer && !pc.current) await connect(req.offer);
        return;
      }

      const row = await watchRowState(rowId.current).catch(() => null);
      if (!row || row.status === "ENDED") {
        teardown();
        setState("offline");
        return;
      }
      if (row.offer && !pc.current) await connect(row.offer);
    };

    const connect = async (offer: string) => {
      try {
        const p = new RTCPeerConnection({ iceServers: ICE });
        p.ontrack = (e) => {
          if (videoEl.current) videoEl.current.srcObject = e.streams[0];
        };
        pc.current = p;
        await p.setRemoteDescription(JSON.parse(offer));
        await p.setLocalDescription(await p.createAnswer());
        await gathered(p);
        if (!rowId.current) return;
        const res = await answerCameraWatch(rowId.current, JSON.stringify(p.localDescription));
        if (res.error) throw new Error(res.error);
        setState("connected");
      } catch {
        pc.current?.close();
        pc.current = null;
        setState("offline");
      }
    };

    void tick();
    const poll = setInterval(tick, 3000);

    return () => {
      clearInterval(poll);
      teardown();
    };
  }, [employeeId, teardown]);

  if (state === "denied") return null; // not this viewer's team — show nothing, not even that sharing exists
  if (state === "idle" || state === "offline") {
    return (
      <div className="rounded-2xl border border-dashed border-line bg-bg/40 p-6 text-center text-xs text-muted">
        📷 {employeeName} is not sharing their camera right now.
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <Badge tone={state === "connected" ? "success" : "neutral"}>
          {state === "connected" ? "● LIVE camera & mic" : "Connecting…"}
        </Badge>
      </div>
      <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-black">
        <video ref={attach} autoPlay playsInline className="h-full w-full object-cover" />
      </div>
    </div>
  );
}
