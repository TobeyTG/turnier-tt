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
import { generateTestSheet, getPrinters, printfile } from "@/backend/print";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { Printer } from "@/types/print";

interface tournamentData {
  name: string;
  place: string;
  printOnShout: boolean;
  printer: string;
  liveResults: boolean;
  tableNumber: number;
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
  const [selectedPrinter, setSelectedPrinter] = useState<string>("");
  const [liveResults, setLiveResults] = useState(false);
  const [tableNumber, setTableNumber] = useState(tournamentData?.table_number || 0);

  const printersQuery = useQuery({
    queryKey: ["printers"],
    queryFn: getPrinters,
  });

  const printers = printersQuery.data || [];

  const debouncedUpdateTournament = useRef(
    debounce(async (updatedData: tournamentData) => {
      await createOrUpdateTournament({
        name: updatedData.name,
        place: updatedData.place,
        print_on_shout: updatedData.printOnShout,
        printer: updatedData.printer,
        sync_data: updatedData.liveResults,
        table_number: updatedData.tableNumber,
      });
      queryClient.invalidateQueries({ queryKey: ["tournament"] });
    }, 500),
  ).current;

  useEffect(() => {
    if (tournamentData) {
      setName(tournamentData.name || "");
      setPlace(tournamentData.place || "");
      setPrintOnShout(tournamentData.print_on_shout || false);
      setSelectedPrinter(tournamentData.printer || "");
      setLiveResults(tournamentData.sync_data || false);
      setTableNumber(tournamentData.table_number || 0);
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
    updateTournament({
      name: newName,
      place,
      printOnShout,
      printer: selectedPrinter,
      liveResults,
      tableNumber,
    });
  };

  const handlePlaceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newPlace = e.target.value;
    setPlace(newPlace);
    updateTournament({
      name,
      place: newPlace,
      printOnShout,
      printer: selectedPrinter,
      liveResults,
      tableNumber,
    });
  };

  const handlePrintOnShoutChange = (checked: CheckedState) => {
    const newPrintOnShout = Boolean(checked);
    setPrintOnShout(newPrintOnShout);
    updateTournament({
      name,
      place,
      printOnShout: newPrintOnShout,
      printer: selectedPrinter,
      liveResults,
      tableNumber,
    });
  };

  const handlePrinterChange = (printer: string) => {
    setSelectedPrinter(printer);
    updateTournament({
      name,
      place,
      printOnShout,
      printer,
      liveResults,
      tableNumber,
    });
  };

  const handleTableNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newTableNumber = Number(e.target.value);
    setTableNumber(newTableNumber);
    updateTournament({
      name,
      place,
      printOnShout,
      printer: selectedPrinter,
      liveResults,
      tableNumber: newTableNumber,
    });
  };

  const handleLiveResultsChange = (checked: CheckedState) => {
    const newLiveResults = Boolean(checked);
    setLiveResults(newLiveResults);
    updateTournament({
      name,
      place,
      printOnShout,
      printer: selectedPrinter,
      liveResults: newLiveResults,
      tableNumber,
    });
  };

  const handleDelete = async () => {
    try {
      await deleteAllData();
      queryClient.invalidateQueries();
    } catch (error) {
      console.error("Error deleting data", error);
    }
  };

  const handleTestPrint = async () => {
    const path = await generateTestSheet();
    await printfile({
      id: selectedPrinter || "",
      name: "Testdruck",
      path: path,
      remove_temp: true,
      print_setting: {
        paper: "A4",
        color_type: "monochrome",
        orientation: "portrait",
        method: "simplex",
        range: {
          from: 1,
          to: 1,
        },
      },
    });
  };

  const showOnSecondaryScreen = async () => {
    await createWindow("/show-results", "results", "Ergebnisse Turnier-TT");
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
          <div className="p-2">
            <Select value={selectedPrinter || ""} onValueChange={handlePrinterChange}>
              <SelectTrigger className="w-44 border-4 border-solid border-gray-200 p-4">
                <SelectValue placeholder="Drucker wählen" />
              </SelectTrigger>
              <SelectContent>
                {printersQuery.isLoading ? (
                  <div>Loading...</div>
                ) : printersQuery.data ? (
                  <>
                    {printers.map((printer: Printer) => (
                      <SelectItem key={printer.Name} value={printer.Name}>
                        {printer.Name}
                      </SelectItem>
                    ))}
                  </>
                ) : (
                  <div>Keine Drucker verfügbar</div>
                )}
              </SelectContent>
            </Select>
            <button
              className="mt-5 rounded bg-green-500 p-4 px-4 py-2 text-center font-semibold text-white transition-colors duration-200 hover:bg-green-700"
              onClick={handleTestPrint}
            >
              Drucker testen
            </button>
          </div>

          <h2 className="mt-5 font-bold text-green-600">Ergebnisanzeige bei Turnier-TT Live</h2>
          <div className="flex items-center gap-3 p-2">
            <label className="font-semibold text-gray-800">Ergebnisse bei Turnier-TT Live anzeigen</label>
            <Checkbox checked={liveResults} onCheckedChange={handleLiveResultsChange} />
          </div>
          <h2 className="mt-5 font-bold text-green-600">Ergebnisanzeige auf zweiten Bildschirm</h2>
          <div className="p-2">
            <button
              className="rounded bg-green-500 p-4 px-4 py-2 text-center font-semibold text-white transition-colors duration-200 hover:bg-green-700"
              onClick={showOnSecondaryScreen}
            >
              Ergebnisse anzeigen
            </button>
          </div>
          <h2 className="mt-5 font-bold text-green-600">Anzahl Tische</h2>
          <div className="p-2">
            <input
              type="number"
              value={tableNumber}
              onChange={handleTableNumberChange}
              className="w-full rounded-md border-2 border-solid border-gray-200 p-2"
              placeholder="Anzahl Tische"
            />
          </div>
          <button
            className="mt-36 w-full rounded bg-red-500 p-4 px-4 py-2 text-center font-semibold text-white transition-colors duration-200 hover:bg-red-700"
            onClick={handleDelete}
          >
            ALLE DATEN LÖSCHEN
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
