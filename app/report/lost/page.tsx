import { requireUser } from "@/lib/auth";
import { ReportItemForm } from "@/components/report-item-form";

export default async function ReportLostPage() {
  const user = await requireUser("/report/lost");
  return <ReportItemForm type="lost" userId={user.id} />;
}

