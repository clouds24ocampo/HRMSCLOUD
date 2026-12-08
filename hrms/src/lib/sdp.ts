import { z } from "zod";

// Shared by every WebRTC signalling action (voice/video calls, live camera share): the browser
// gathers its network candidates before sending, so one offer and one answer is all the server ever
// relays or stores, and it is always a short-ish SDP blob, never megabytes of arbitrary text.
export const sdp = z.string().min(20).max(100_000);
