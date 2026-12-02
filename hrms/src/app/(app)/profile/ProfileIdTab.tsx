import { IdCard, type IdCardData } from "@/app/(app)/id/IdCard";
import { PrintButton } from "@/app/(app)/payslips/[id]/PrintButton";
import { Card } from "@/components/ui";
import { MyPhotoForm } from "./ProfileForms";

export function ProfileIdTab({
  card,
  hasPhoto,
}: {
  card: IdCardData | null;
  hasPhoto: boolean;
}) {
  if (!card) {
    return (
      <Card className="p-8 text-center space-y-3">
        <p className="text-base font-bold text-ink">Digital ID unavailable</p>
        <p className="text-xs text-muted">Your digital ID card has not been generated yet. Please contact HR.</p>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Header & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-4 shadow-xs">
        <div>
          <h3 className="text-sm font-bold text-ink">Official Digital Employee ID</h3>
          <p className="text-xs text-muted">
            Front and back credential. Scanning the QR code verifies authenticity for security and HR.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <PrintButton />
        </div>
      </div>

      {/* Embedded Digital ID Component */}
      <div className="py-2">
        <IdCard key={`${card.employeeNo}_${card.photoUrl ?? "no-photo"}`} d={card} />
      </div>

      {/* Picture update section */}
      <div className="grid gap-6 md:grid-cols-2">
        <Card className="h-fit space-y-3">
          <h2 className="text-base font-semibold text-ink">
            {hasPhoto ? "Update ID Picture" : "Upload ID Picture"}
          </h2>
          <p className="text-xs text-muted">
            A clear front-facing portrait on a plain background. This photo is automatically rendered on your digital ID card.
          </p>
          <MyPhotoForm />
        </Card>

        <Card className="h-fit space-y-3">
          <h2 className="text-base font-semibold text-ink">Digital ID Verification Info</h2>
          <dl className="space-y-2 text-xs">
            <div className="flex justify-between border-b border-line pb-1.5">
              <dt className="text-muted">Cardholder Name</dt>
              <dd className="font-semibold text-ink">{card.name}</dd>
            </div>
            <div className="flex justify-between border-b border-line pb-1.5">
              <dt className="text-muted">Employee ID</dt>
              <dd className="font-mono font-semibold text-ink">{card.employeeNo}</dd>
            </div>
            <div className="flex justify-between border-b border-line pb-1.5">
              <dt className="text-muted">Position</dt>
              <dd className="font-medium text-ink">{card.position ?? "–"}</dd>
            </div>
            <div className="flex justify-between border-b border-line pb-1.5">
              <dt className="text-muted">Department</dt>
              <dd className="font-medium text-ink">{card.department ?? "–"}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">Issued Date</dt>
              <dd className="font-medium text-ink">{card.issuedOn ?? "Active"}</dd>
            </div>
          </dl>
        </Card>
      </div>
    </div>
  );
}
