import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { errorMessage } from "@/utils/errorMessage";
import { cn } from "@/utils/cn";
import { zodResolver } from "@hookform/resolvers/zod";
import { SubmitHandler, useForm, useWatch } from "react-hook-form";
import { useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { IconCalendar } from "@tabler/icons-react";
import { format } from "date-fns";
import { Checkbox } from "@/components/ui/checkbox";
import { getDivisionByID, updateDivision } from "@/backend/division";
import { useQuery } from "@tanstack/react-query";

export const Route = createFileRoute("/division/update/$divisionId")({
  component: RouteComponent,
});

function RouteComponent() {
  return <CreateDivision />;
}

const schema = z.object({
  name: z.string().min(1, { message: "Bitte geben den Namen von der Spielklasse ein" }),
  division_type: z.enum(["single", "double", "mixed", "team"]),
  gender: z.enum(["men", "woman", "mixed"]),
  birth_year_from: z.number().nonnegative({ message: "Bitte geben Sie ein gültiges Geburtsjahr ein" }),
  birth_year_till: z.number().nonnegative({ message: "Bitte geben Sie ein gültiges Geburtsjahr ein" }),
  ttr_from: z.number().nonnegative({ message: "Bitte geben Sie ein gültiges TTR ein" }),
  ttr_until: z.number().nonnegative({ message: "Bitte geben Sie ein gültiges TTR ein" }),
  date: z.date({ error: "Bitte wählen Sie ein Datum aus" }),
  time: z.string(),
  start_money: z.number({
    message: "Bitte geben Sie ein gültiges Startgeld ein",
  }),
  late_registration_fee: z.number({
    message: "Bitte geben Sie ein gültiges Nachmeldegebühr ein",
  }),
  win_sets: z.union([z.literal(2), z.literal(3), z.literal(4), z.literal(34)]),
  play_out_third_place: z.boolean(),
  play_out_all_ko_places: z.boolean(),
  ko_troust_round: z.boolean(),
  winning_points: z.number({
    message: "Bitte geben Sie eine gültige Siepunktanzahl ein",
  }),
  ko_rounds: z.number({
    message: "Bitte geben Sie eine gültige KO Rundenanzahl ein",
  }),
});

export type DivisionFormData = z.infer<typeof schema>;
function CreateDivision() {
  const { divisionId } = Route.useParams();
  const navigate = useNavigate();

  const divisionQuery = useQuery({
    queryKey: ["division", divisionId],
    queryFn: () => getDivisionByID(Number(divisionId)),
  });

  const division = divisionQuery.data;
  const [today] = useState(() => new Date());

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
    control,
    setValue,
  } = useForm<DivisionFormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: division?.name || "",
      division_type: (division?.division_type as "single" | "double" | "mixed" | "team") || "single",
      gender: (division?.gender as "mixed" | "men" | "woman") || "men",
      birth_year_from: division?.birth_year_from || 1934,
      birth_year_till: division?.birth_year_till || today.getFullYear(),
      ttr_from: division?.ttr_from || 0,
      ttr_until: division?.ttr_until || 9999,
      date: division?.date ? new Date(division.date) : today,
      time: division?.time || "00:00",
      start_money: division?.start_money || 0,
      late_registration_fee: division?.late_registration_fee || 0,
      win_sets: (division?.win_sets as 2 | 3 | 4 | 34) || 3,
      play_out_third_place: division?.play_out_third_place || false,
      play_out_all_ko_places: division?.play_out_all_ko_places || false,
      ko_troust_round: division?.ko_troust_round || false,
      winning_points: division?.winning_points || 11,
      ko_rounds: division?.ko_rounds || 0,
    },
  });

  const [divisionType, gender, date, win_sets, playOutThirdPlace, playOutAllKoPlaces, koTroustRound] = useWatch({
    control,
    name: [
      "division_type",
      "gender",
      "date",
      "win_sets",
      "play_out_third_place",
      "play_out_all_ko_places",
      "ko_troust_round",
    ],
  });

  const onSubmit: SubmitHandler<DivisionFormData> = async (data) => {
    try {
      await updateDivision(Number(divisionId), { ...data, date: data.date.toISOString() });
      toast.success("Spielklasse wurde bearbeitet");
      reset();
      navigate({ to: "/division/list" });
    } catch (error: unknown) {
      setError("name", { message: errorMessage(error) });
    }
  };

  return (
    <main className="base-font mt-3 flex min-h-screen min-w-screen flex-col items-center">
      <h1 className="header-font text-3xl font-bold">Spielklasse bearbeiten</h1>
      <form
        className="page-padding mt-8 flex flex-col items-center gap-12 text-center"
        onSubmit={handleSubmit(onSubmit)}
      >
        <div className="flex flex-col gap-3">
          <div className="grid w-full grid-cols-2 gap-5">
            <input
              {...register("name")}
              id="name"
              className={cn("rounded-md border-4 border-solid border-gray-200 p-4", {
                "border-red-500": errors.name,
              })}
              placeholder="Name"
            />
            <Select
              items={{ single: "Einzel", double: "Doppel", mixed: "Mixed", team: "Mannschaft" }}
              onValueChange={(value) => setValue("division_type", value as "single" | "double" | "mixed" | "team")}
              value={divisionType}
              defaultValue="single"
            >
              <SelectTrigger
                className={cn("h-full rounded-md border-4 border-solid border-gray-200 p-4", {
                  "border-red-500": errors.division_type,
                })}
              >
                <SelectValue placeholder="Typ" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="single">Einzel</SelectItem>
                <SelectItem value="double">Doppel</SelectItem>
                <SelectItem value="mixed">Mixed</SelectItem>
                <SelectItem value="team">Mannschaft</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex w-full flex-row gap-48">
            <div className="grid grid-cols-2 gap-x-4 gap-y-3">
              <div className="flex flex-row items-center justify-center gap-12">
                <span>Jahr von</span>
                <input
                  {...register("birth_year_from", { valueAsNumber: true })}
                  defaultValue={1934}
                  type="number"
                  className={cn("h-full w-fit rounded-md border-4 border-solid border-gray-200 p-4", {
                    "border-red-500": errors.birth_year_from,
                  })}
                />
              </div>
              <div className="flex flex-row items-center justify-center gap-12">
                <span>Jahr bis*</span>
                <input
                  {...register("birth_year_till", { valueAsNumber: true })}
                  defaultValue={2025}
                  type="number"
                  className={cn("h-full rounded-md border-4 border-solid border-gray-200 p-4", {
                    "border-red-500": errors.birth_year_till,
                  })}
                />
              </div>

              <div className="flex flex-row items-center justify-center gap-12">
                <span>TTR von</span>
                <input
                  {...register("ttr_from", { valueAsNumber: true })}
                  defaultValue={0}
                  type="number"
                  className={cn("h-full w-fit rounded-md border-4 border-solid border-gray-200 p-4", {
                    "border-red-500": errors.ttr_from,
                  })}
                />
              </div>
              <div className="flex flex-row items-center justify-center gap-12">
                <span>TTR bis*</span>
                <input
                  {...register("ttr_until", { valueAsNumber: true })}
                  defaultValue={9999}
                  type="number"
                  className={cn("h-full rounded-md border-4 border-solid border-gray-200 p-4", {
                    "border-red-500": errors.ttr_until,
                  })}
                />
              </div>
            </div>
            <RadioGroup
              defaultValue={(gender as "mixed" | "men" | "woman") || "men"}
              onValueChange={(value) => setValue("gender", value as "mixed" | "men" | "woman")}
            >
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="men" id="men" className="text-green-600" />
                <Label htmlFor="men">männl.</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="woman" id="woman" className="text-green-600" />
                <Label htmlFor="woman">weibl.</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="mixed" id="mixed" className="text-green-600" />
                <Label htmlFor="mixed">gemischt</Label>
              </div>
            </RadioGroup>
          </div>
        </div>
        <div className="flex flex-col self-start">
          <div className="flex flex-row gap-4">
            <Popover>
              <PopoverTrigger
                render={<Button variant={"outline"} />}
                className={cn(
                  "h-[66px] w-[280px] justify-start border-4 border-solid border-gray-200 p-4 text-left",
                  !date && "text-muted-foreground",
                )}
              >
                <IconCalendar className="mr-2 h-4 w-4" />
                {date ? format(date, "PPP") : <span>Pick a date</span>}
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0">
                <Calendar mode="single" selected={date} onSelect={(selectedDate) => setValue("date", selectedDate!)} />
              </PopoverContent>
            </Popover>
            <input
              {...register("time")}
              defaultValue={"00:00"}
              type="time"
              className={cn("h-full w-fit border-4 border-solid border-gray-200 p-4", {
                "border-red-500": errors.birth_year_from,
              })}
            />
          </div>
        </div>
        <div className="flex w-full flex-row gap-20 self-start">
          <div className="grid min-w-fit grid-cols-1 gap-y-4">
            <div className="flex h-max min-w-fit flex-row items-center justify-center gap-12">
              <span className="w-full text-left">Startgeld</span>
              <input
                {...register("start_money", { valueAsNumber: true })}
                defaultValue={0}
                type="number"
                className={cn("h-full w-fit rounded-md border-4 border-solid border-gray-200 p-4", {
                  "border-red-500": errors.birth_year_from,
                })}
              />
            </div>
            <div className="flex h-max min-w-fit flex-row items-center justify-center gap-12">
              <span className="w-full text-left">Nachmeldegebühr</span>
              <input
                {...register("late_registration_fee", { valueAsNumber: true })}
                defaultValue={0}
                type="number"
                className={cn("h-full w-fit rounded-md border-4 border-solid border-gray-200 p-4", {
                  "border-red-500": errors.late_registration_fee,
                })}
              />
            </div>
          </div>
          <div className="flex flex-col gap-3">
            <Select
              items={{ "3": "3 Gewinnsätze", "4": "4 Gewinnsätze", "34": "3 und 4 Gewinnsätze", "2": "2 Gewinnsätze" }}
              onValueChange={(value) => setValue("win_sets", Number(value) as 2 | 3 | 4 | 34)}
              value={String(win_sets)}
              defaultValue="3"
            >
              <SelectTrigger
                className={cn("h-full border-4 border-solid border-gray-200 p-4", {
                  "border-red-500": errors.division_type,
                })}
              >
                <SelectValue placeholder="abc" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="3">3 Gewinnsätze</SelectItem>
                <SelectItem value="4">4 Gewinnsätze</SelectItem>
                <SelectItem value="34">3 und 4 Gewinnsätze</SelectItem>
                <SelectItem value="2">2 Gewinnsätze</SelectItem>
              </SelectContent>
            </Select>
            <div className="flex min-w-fit flex-row items-center justify-center gap-12">
              <span className="w-full text-left">Siegpunkte</span>
              <input
                {...register("winning_points", { valueAsNumber: true })}
                defaultValue={11}
                type="number"
                className={cn("h-full w-fit border-4 border-solid border-gray-200 p-4", {
                  "border-red-500": errors.winning_points,
                })}
              />
            </div>
            <div className="flex min-w-fit flex-row items-center justify-center gap-12">
              <span className="w-full text-left">KO Runden</span>
              <input
                {...register("ko_rounds", { valueAsNumber: true })}
                defaultValue={0}
                type="number"
                className={cn("h-full w-fit rounded-md border-4 border-solid border-gray-200 p-4", {
                  "border-red-500": errors.ko_rounds,
                })}
              />
            </div>
          </div>
        </div>
        <div className="flex flex-col self-start">
          <div className="flex flex-row items-center justify-center gap-2">
            <span className="w-full text-left">Dritten Platz ausspielen</span>
            <Checkbox
              id="play_out_third_place"
              checked={playOutThirdPlace}
              onCheckedChange={(value) => setValue("play_out_third_place", Boolean(value))}
              {...register("play_out_third_place")}
            />
          </div>
          <div className="flex flex-row items-center justify-center gap-2">
            <span className="w-full text-left">im KO alle Plätze ausspielen</span>
            <Checkbox
              id="play_out_all_ko_places"
              checked={playOutAllKoPlaces}
              onCheckedChange={(value) => setValue("play_out_all_ko_places", Boolean(value))}
              {...register("play_out_all_ko_places")}
            />
          </div>
          <div className="flex flex-row items-center justify-center gap-2">
            <span className="w-full text-left">mit KO Trostrunde</span>
            <Checkbox
              id="ko_troust_round"
              checked={koTroustRound}
              onCheckedChange={(value) => setValue("ko_troust_round", Boolean(value))}
              {...register("ko_troust_round")}
            />
          </div>
        </div>
        <ul className="text-red-500">
          {Object.values(errors).map((error, index) => (
            <li key={index}>{error.message}</li>
          ))}
        </ul>
        <button
          className="w-1/2 rounded bg-green-600 px-4 py-2 text-center font-semibold text-white transition-colors duration-200 hover:bg-green-700"
          type="submit"
        >
          Spielklasse bearbeiten
        </button>
      </form>
    </main>
  );
}
