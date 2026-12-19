import { getDivisionByID } from "@/backend/division";
import DivisionDeleteDialog from "@/components/Division/DivisionDeleteDialog";
import LoadingIndicator from "@/components/LoadingIndicator";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { format } from "date-fns";

export const Route = createFileRoute("/division/$divisionId")({
  component: DivisionPage,
});

function DivisionPage() {
  const { divisionId } = Route.useParams();
  const divisionQuery = useQuery({
    queryKey: ["division", divisionId],
    queryFn: () => getDivisionByID(Number(divisionId)),
  });

  const queryClient = useQueryClient();

  if (divisionQuery.isLoading) {
    return <LoadingIndicator />;
  }

  const division = divisionQuery.data;

  return (
    <main className="base-font flex min-h-[calc(100vh-102px)] min-w-screen flex-col items-center">
      <h1 className="header-font text-2xl">Spielklasse {division?.name}</h1>
      <p>Typ: {division?.division_type}</p>
      <p>Geschlecht: {division?.gender}</p>
      <p>
        Geburtsjahr:
        {division?.birth_year_from}-{division?.birth_year_till}
      </p>
      <p>Datum: {format(new Date(division?.date ?? ""), "dd.MM.yyyy")}</p>
      <p>Startzeit: {division?.time}</p>
      <p>
        TTR: {division?.ttr_from}-{division?.ttr_until}
      </p>
      <p>Gewinnsätze: {division?.win_sets}</p>
      <p>Startgeld: {division?.start_money}</p>
      <p>Nachmeldegebühr: {division?.late_registration_fee}</p>
      <p>Siegpunkte: {division?.winning_points}</p>
      <p>KO Runden: {division?.ko_rounds}</p>
      <p>3. Platz im KO ausspielen: {String(division?.play_out_third_place)}</p>
      <p>im KO alle Plätze ausspielen: {String(division?.play_out_all_ko_places)}</p>
      <p>mit KO trostrunde: {String(division?.ko_troust_round)}</p>
      <div className="mt-5 flex flex-row gap-4">
        <Link
          to="/division/update/$divisionId"
          params={{ divisionId }}
          className="rounded bg-green-600 px-4 py-2 text-center font-semibold text-white transition-colors duration-200 hover:bg-green-700"
        >
          Bearbeiten
        </Link>
        {division && <DivisionDeleteDialog division={division} queryClient={queryClient} />}
      </div>
    </main>
  );
}
