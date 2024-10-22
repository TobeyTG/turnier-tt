import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { IconSettings } from "@tabler/icons-react";
import { motion } from "framer-motion";
import { Checkbox } from "../ui/checkbox";
import deleteAllData from "@/backend/general";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { createOrUpdateTournament, getTournament } from "@/backend/tournament";
import { CheckedState } from "@radix-ui/react-checkbox";
import LoadingIndicator from "../LoadingIndicator";
import { debounce } from "@/utils/debounce";
import { createWindow } from "@/backend/window";

interface tournamentData {
  name: string;
  place: string;
  printOnShout: boolean;
}

export default function SettingsSheet() {
  const queryClient = useQueryClient();

  const {
    data: tournamentData,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["tournament"],
    queryFn: getTournament,
  });

  const [name, setName] = useState("");
  const [place, setPlace] = useState("");
  const [printOnShout, setPrintOnShout] = useState(false);

  const debouncedUpdateTournament = useRef(
    debounce(async (updatedData: tournamentData) => {
      await createOrUpdateTournament({
        name: updatedData.name,
        place: updatedData.place,
        print_on_shout: updatedData.printOnShout,
      });
      queryClient.invalidateQueries({ queryKey: ["tournament"] });
    }, 500),
  ).current;

  useEffect(() => {
    if (tournamentData) {
      setName(tournamentData.name || "");
      setPlace(tournamentData.place || "");
      setPrintOnShout(tournamentData.print_on_shout || false);
    }
  }, [tournamentData]);

  const updateTournament = useCallback(
    (updatedData: tournamentData) => {
      debouncedUpdateTournament(updatedData);
    },
    [debouncedUpdateTournament],
  );

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newName = e.target.value;
    setName(newName);
    updateTournament({ name: newName, place, printOnShout });
  };

  const handlePlaceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newPlace = e.target.value;
    setPlace(newPlace);
    updateTournament({ name, place: newPlace, printOnShout });
  };

  const handlePrintOnShoutChange = (checked: CheckedState) => {
    const newPrintOnShout = Boolean(checked);
    setPrintOnShout(newPrintOnShout);
    updateTournament({ name, place, printOnShout: newPrintOnShout });
  };

  const handleDelete = async () => {
    try {
      await deleteAllData();
      queryClient.invalidateQueries();
    } catch (error) {
      console.error("Error deleting data", error);
    }
  };

  const showOnSecondaryScreen = async () => {
    await createWindow("http://localhost:3000/show-results", "results", "Ergebnisse Turnier-TT");
  };

  if (isLoading) {
    return <LoadingIndicator />;
  }

  if (isError) {
    return <div>Error loading tournament data.</div>;
  }

  return (
    <Sheet>
      <SheetTrigger>
        <motion.div whileHover={{ rotate: 90, scale: 1.1 }} whileTap={{ scale: 0.9 }} className="text-gray-700">
          <IconSettings className="h-8 w-8 transition-colors duration-200 hover:cursor-pointer hover:text-gray-900" />
        </motion.div>
      </SheetTrigger>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>Einstellungen</SheetTitle>
          <SheetDescription>Hier können Sie Ihre Einstellungen anpassen.</SheetDescription>
        </SheetHeader>
        <div className="mt-4 flex flex-col">
          <h2 className="font-bold text-green-600">Turnier</h2>
          <div className="p-2">
            <label className="font-semibold text-gray-800" htmlFor="tournamentName">
              Name
            </label>
            <input
              id="tournamentName"
              className="w-full rounded-md border-2 border-solid border-gray-200 p-2"
              onChange={handleNameChange}
              value={name}
            />
            <label className="font-semibold text-gray-800" htmlFor="tournamentPlace">
              Ort
            </label>
            <input
              id="tournamentPlace"
              className="w-full rounded-md border-2 border-solid border-gray-200 p-2"
              onChange={handlePlaceChange}
              value={place}
            />
          </div>

          <h2 className="font-bold text-green-600">Schirizettel</h2>
          <div className="flex items-center gap-3 p-2">
            <label className="font-semibold text-gray-800">Ausdruck bei Aufruf</label>
            <Checkbox checked={printOnShout} onCheckedChange={handlePrintOnShoutChange} />
          </div>

          <h2 className="font-bold text-green-600">Drucker</h2>
          <div className="p-2">TODO</div>

          <h2 className="font-bold text-green-600">Ergebnisanzeige</h2>
          <div className="p-2">
            <button
              className="rounded bg-green-500 p-4 px-4 py-2 text-center font-semibold text-white transition-colors duration-200 hover:bg-green-700"
              onClick={showOnSecondaryScreen}
            >
              Ergebnisse anzeigen
            </button>
          </div>

          <h2 className="font-bold text-green-600">Daten Synchronisieren</h2>
          <div className="p-2">TODO</div>

          <button
            className="mt-36 w-full rounded bg-red-500 p-4 px-4 py-2 text-center font-semibold text-white transition-colors duration-200 hover:bg-red-700"
            onClick={handleDelete}
          >
            Alle Daten löschen
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
