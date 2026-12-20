import Intro from "@/components/Intro";

export default function Home() {
  return (
    <div className="flex min-h-screen justify-center bg-gray-50 font-[family-name:var(--font-geist-sans)]">
      <main className="row-start-2 flex flex-col items-center gap-8 text-white sm:items-start">
        <Intro />
      </main>
    </div>
  );
}
