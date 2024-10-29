import Divisions from "@/components/Divisions";

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return (
    <div>
      <Divisions id={slug}></Divisions>
    </div>
  );
}
