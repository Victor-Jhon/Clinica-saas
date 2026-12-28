import { Suspense } from "react";
import ClinicMembersClient from "./ClinicMembersClient";

async function ClinicMembersPageContent({
  params,
}: {
  params: Promise<{ clinicId: string }>;
}) {
  const { clinicId } = await params;
  return <ClinicMembersClient clinicId={clinicId} />;
}

export default function ClinicMembersPage({
  params,
}: {
  params: Promise<{ clinicId: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-8 text-sm">Carregando clínica...</p>}>
      <ClinicMembersPageContent params={params} />
    </Suspense>
  );
}
