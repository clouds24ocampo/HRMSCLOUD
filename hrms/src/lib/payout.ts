// How pay can be handed over. Kept here (not in the server actions file, which may only export actions).
export const PAYOUT_METHODS = [
  "Bank Account",
  "Bank transfer",
  "Cash",
  "E-Wallet (GCash / Maya)",
  "GCash",
  "Maya",
  "Check",
  "Other",
] as const;

export type PayoutMethod = (typeof PAYOUT_METHODS)[number];

export const PRIMARY_PAYOUT_CHANNELS = [
  {
    value: "Bank Account" as const,
    label: "Bank Account",
    icon: "🏦",
    hint: "Bank transfer / payroll deposit",
    refPlaceholder: "Bank transfer ref no. or last 4 digits",
  },
  {
    value: "Cash" as const,
    label: "Cash",
    icon: "💵",
    hint: "Cash disbursement / signed voucher",
    refPlaceholder: "Cash voucher or receipt no.",
  },
  {
    value: "E-Wallet (GCash / Maya)" as const,
    label: "E-Wallet",
    icon: "📱",
    hint: "GCash, Maya, or digital wallet",
    refPlaceholder: "GCash / Maya reference no.",
  },
] as const;

export function payoutMethodBadgeLabel(method: string | null | undefined): string {
  if (!method) return "Paid";
  if (method === "E-Wallet (GCash / Maya)") return "E-Wallet";
  if (method === "Bank transfer") return "Bank";
  return method;
}
