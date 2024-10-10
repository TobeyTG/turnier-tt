import { zodResolver } from "@hookform/resolvers/zod";
import { Checkbox } from "@/components/ui/checkbox";
import { useForm, UseFormRegister } from "react-hook-form";
import { z } from "zod";
import { toast } from "sonner";
import { useEffect } from "react";
import { createPlayer, updatePlayer } from "@/backend/player";
import { Player, Division } from "@/types/db";
import { cn } from "@/utils/cn";
import { useQueryClient } from "@tanstack/react-query";
import { RadioGroup } from "@radix-ui/react-radio-group";
import { Label } from "../ui/label";
import { RadioGroupItem } from "../ui/radio-group";
import PlayerDeleteDialog from "./PlayerDeleteDialog";
import { getPlayerDivisionByPlayerId } from "@/backend/player-division";

const schema = z.object({
  first_name: z.string().min(2, { message: "Der Vorname muss mindestens 2 Zeichen lang sein" }),
  last_name: z.string().min(2, { message: "Der Nachname muss mindestens 2 Zeichen lang sein" }),
  club: z.string().min(2, { message: "Der Verein muss mindestens 2 Zeichen lang sein" }),
  birth_year: z.number({ message: "Das Geburtsjahr muss eine Zahl sein" }),
  ttr: z.number({ message: "Der TTR-Wert muss eine Zahl sein" }),
  paid: z.boolean(),
  divisions: z.record(z.boolean()),
  gender: z.enum(["men", "woman"]),
});

type PlayerFormData = z.infer<typeof schema>;

interface PlayerFormProps {
  selectedPlayer: Player | null;
  divisions: Division[];
  resetSelectedPlayer: () => void;
  divisionValues: Record<string, boolean>;
  setDivisionValues: (value: React.SetStateAction<Record<string, boolean>>) => void;
}

export default function PlayerForm({
  selectedPlayer,
  divisions,
  resetSelectedPlayer,
  divisionValues,
  setDivisionValues,
}: PlayerFormProps) {
  const {
    register,
    handleSubmit,
    reset,
    setError,
    setValue,
    watch,
    formState: { errors },
  } = useForm<PlayerFormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      first_name: "",
      last_name: "",
      club: "",
      birth_year: 2009,
      ttr: 0,
      paid: false,
      divisions: {},
      gender: "men",
    },
  });

  const queryClient = useQueryClient();

  useEffect(() => {
    async function setSelectedPlayerAndSetFormValues() {
      if (selectedPlayer) {
        setValue("first_name", selectedPlayer.first_name);
        setValue("last_name", selectedPlayer.last_name);
        setValue("club", selectedPlayer.club ?? "");
        setValue("birth_year", selectedPlayer.birth_year);
        setValue("ttr", selectedPlayer.ttr);
        setValue("paid", selectedPlayer.paid ?? false);
        setValue("gender", selectedPlayer.gender ?? "men");

        const divisions = await getPlayerDivisionByPlayerId(selectedPlayer.id);
        const divisionValues = divisions.reduce(
          (acc: Record<string, boolean>, curr: { division_id: string | number }) => {
            acc[curr.division_id] = true;
            return acc;
          },
          {} as Record<string, boolean>,
        );

        setValue("divisions", divisionValues);
        setDivisionValues(divisionValues);
      } else {
        reset();
      }
    }
    setSelectedPlayerAndSetFormValues();
  }, [selectedPlayer, reset, setValue, setDivisionValues]);

  const onSubmit = async (data: PlayerFormData) => {
    const player = data as Player;
    try {
      let message = "";
      if (selectedPlayer) {
        const player = { ...data, id: selectedPlayer.id };
        await updatePlayer(player, divisionValues);
        message = "Spieler wurde aktualisiert";
        resetSelectedPlayer();
      } else {
        await createPlayer(player);
        message = "Spieler wurde erstellt";
      }
      toast.success(message);
      queryClient.invalidateQueries({ queryKey: ["players-list"] });
      queryClient.invalidateQueries({ queryKey: ["player-division"] });
      queryClient.invalidateQueries({ queryKey: ["players-list-no-group"] });
      reset();
    } catch (error: unknown) {
      setError("first_name", { message: error as string });
    }
  };

  const gender = watch("gender");

  return (
    <form className="flex h-max flex-col gap-2 bg-white p-8 shadow-md" onSubmit={handleSubmit(onSubmit)}>
      <FormInput label="Vorname" type="text" register={register("first_name")} error={errors.first_name?.message} />
      <FormInput label="Nachname" type="text" register={register("last_name")} error={errors.last_name?.message} />
      <FormInput label="Verein" type="text" register={register("club")} error={errors.club?.message} />
      <FormInput
        label="Geburtsjahr"
        type="number"
        register={register("birth_year", { valueAsNumber: true })}
        error={errors.birth_year?.message}
      />
      <FormInput
        label="TTR"
        type="number"
        register={register("ttr", { valueAsNumber: true })}
        error={errors.ttr?.message}
      />

      <RadioGroup
        className="flex flex-row justify-evenly p-4"
        value={gender}
        onValueChange={(value) => setValue("gender", value as "men" | "woman")}
      >
        <div className="flex items-center space-x-2">
          <RadioGroupItem value="men" id="men" className="text-green-600" />
          <Label htmlFor="men">männl.</Label>
        </div>
        <div className="flex items-center space-x-2">
          <RadioGroupItem value="woman" id="woman" className="text-green-600" />
          <Label htmlFor="woman">weibl.</Label>
        </div>
      </RadioGroup>
      <div className="flex min-w-fit flex-col items-center justify-center gap-2 rounded-md border-2 border-solid">
        {divisions.map((division: Division) => (
          <div key={division.id} className="flex flex-row items-center justify-center gap-2">
            <span className="w-full text-left">{division.name}</span>
            <Checkbox
              checked={!!divisionValues[division.id]}
              onCheckedChange={(value) => {
                setDivisionValues((prev) => ({
                  ...prev,
                  [division.id]: !!value,
                }));
                setValue(`divisions.${division.id}`, !!value);
              }}
            />
          </div>
        ))}
      </div>
      <div className="flex gap-2">
        <PlayerDeleteDialog
          player={selectedPlayer as Player}
          resetSelectedPlayer={resetSelectedPlayer}
          queryClient={queryClient}
          reset={reset}
        />
        <button
          className="w-1/2 rounded bg-green-600 p-4 px-4 py-2 text-center font-semibold text-white transition-colors duration-200 hover:bg-green-700"
          type="submit"
        >
          {selectedPlayer ? "Spieler aktualisieren" : "Spieler erstellen"}
        </button>
      </div>
    </form>
  );
}

interface FormInputProps {
  label: string;
  type: string;
  register: ReturnType<UseFormRegister<PlayerFormData>>;
  error?: string;
  className?: string;
}

const FormInput = ({ label, type, register, error, className }: FormInputProps) => {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex min-w-fit flex-row items-center justify-center gap-12">
        <span className="w-full text-left font-semibold text-gray-800">{label}</span>
        <input
          {...register}
          type={type}
          className={cn(
            "h-full w-fit rounded-md border-4 border-solid border-gray-200 p-4",
            {
              "border-red-500": !!error,
            },
            className,
          )}
        />
      </div>
      {error && <span className="text-red-500">{error}</span>}
    </div>
  );
};
