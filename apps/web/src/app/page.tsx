import Intro from "@/components/Intro";

export default function Home() {
  return (
    <div className="flex justify-center min-h-screen font-[family-name:var(--font-geist-sans)] bg-gray-50">
      <main className="flex flex-col gap-8 row-start-2 items-center sm:items-start text-white">
        <Intro />
      </main>
    </div>
  );
}
