import { ResultClient } from "@/components/ResultClient";

export default async function ResultadoPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; ref?: string }>;
}) {
  const params = await searchParams;

  return (
    <main className="status-page">
      <ResultClient id={params.id} reference={params.ref} />
    </main>
  );
}
