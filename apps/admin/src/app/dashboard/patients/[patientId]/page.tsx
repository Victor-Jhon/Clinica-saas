import PatientDetailsClient from "./PatientDetailsClient";

export const instant = false;

export default async function PatientDetailsPage({
  params,
}: {
  params: Promise<{ patientId: string }>;
}) {
  const { patientId } = await params;
  return <PatientDetailsClient patientId={patientId} />;
}
