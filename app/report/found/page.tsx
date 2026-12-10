import { requireUser } from "@/lib/auth";
import { ReportItemForm } from "@/components/report-item-form";

export default async function ReportFoundPage() {
  const user = await requireUser("/report/found");
  return <ReportItemForm type="found" userId={user.id} />;
}

