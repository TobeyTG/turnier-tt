import { z } from "zod";

const id = z.int().min(1).max(2_147_483_647);
const int = z.int().min(-2_147_483_648).max(2_147_483_647);
const text = (max: number) => z.string().max(max);
// SQLite sends 0 and 1.
const bool = z.union([z.boolean(), z.literal(0), z.literal(1)]);

/** What each table takes from the desktop app; anything else in a row is dropped. */
export const rowSchemas = {
  tournament: z.object({
    id: int.optional(),
    uuid: z.guid(),
    name: text(255),
    place: text(255),
    print_on_shout: bool,
    sync_data: bool,
    self_scoring: bool.optional(),
  }),
  division: z.object({
    id,
    name: text(255),
    division_type: text(255).nullish(),
    gender: text(255).nullish(),
    birth_year_from: int.nullish(),
    birth_year_till: int.nullish(),
    date: text(255).nullish(),
    time: text(255).nullish(),
    ttr_from: int.nullish(),
    ttr_until: int.nullish(),
    win_sets: int.nullish(),
    start_money: int.nullish(),
    late_registration_fee: int.nullish(),
    winning_points: int.nullish(),
    ko_rounds: int.nullish(),
    play_out_third_place: bool.nullish(),
    play_out_all_ko_places: bool.nullish(),
    ko_troust_round: bool.nullish(),
    qualifying_places: int.nullish(),
  }),
  player: z.object({
    id,
    first_name: text(255),
    last_name: text(255),
    club: text(255).nullish(),
    birth_year: int,
    ttr: int,
    gender: text(50).nullish(),
    pin: z
      .string()
      .regex(/^\d{6}$/)
      .nullish(),
  }),
  player_division: z.object({ player_id: id, division_id: id, partner_id: id.nullish() }),
  group: z.object({ id, name: text(255), division_id: id }),
  group_player: z.object({ group_id: id, player_id: id }),
  match: z.object({
    id,
    group_id: id.nullish(),
    player1: id.nullish(),
    player2: id.nullish(),
    division_id: id,
    match_date: text(64).nullish(),
    table_name: text(64).nullish(),
    match_type: z.enum(["group", "ko", "cup"]),
    winner: id.nullish(),
    parent_match_id: id.nullish(),
    round: int.nullish(),
    done: bool,
    place: int.nullish(),
    walkover: bool.optional(),
    bracket: text(10).nullish(),
  }),
  set: z.object({ id, match_id: id, set_number: int, player1_score: int, player2_score: int }),
  team_game: z.object({
    id,
    match_id: id,
    number: int,
    sets: text(100),
    winner: z.union([z.literal(1), z.literal(2)]),
    home: text(255),
    away: text(255),
  }),
};

const keySchemas: Record<string, z.ZodType<Record<string, unknown>>> = {
  tournament: z.object({ uuid: z.guid() }),
  player_division: z.object({ player_id: id, division_id: id }),
  group_player: z.object({ group_id: id, player_id: id }),
};

/** Only real push services: the server sends requests to this address. Chrome Beta uses jmt17. */
const PUSH_HOSTS =
  /^(fcm\.googleapis\.com|jmt17\.google\.com|([a-z0-9-]+\.)*(push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com))$/;

export const pushSubscriptionSchema = z.object({
  endpoint: z
    .url({ protocol: /^https$/, hostname: PUSH_HOSTS })
    // No port, no login and one spelling per address, or one browser could sign up many times.
    .regex(/^https:\/\/[a-z0-9.-]+\/(([\w:=~+-]+\/)*[\w:=~+-]+|w\/\?token=[^&#]+)$/)
    .max(2000),
  keys: z.object({
    p256dh: z.string().regex(/^[\w-]{87}=?$/),
    auth: z.string().regex(/^[\w-]{22}(==)?$/),
  }),
});

const eventSchema = z
  .object({
    destination_table: text(50),
    method: z.enum(["INSERT", "UPDATE", "DELETE"]),
    data: z.record(z.string(), z.unknown()),
  })
  .transform((event, ctx) => {
    const { destination_table: table, method, data } = event;
    // A newer app may know more tables; refusing them would hold up every later change.
    if (!Object.hasOwn(rowSchemas, table)) return { ...event, data: {} };
    const schema: z.ZodType<Record<string, unknown>> =
      method === "DELETE" ? (keySchemas[table] ?? z.object({ id })) : rowSchemas[table as keyof typeof rowSchemas];
    const row = schema.safeParse(data);
    if (row.success) return { ...event, data: row.data };
    ctx.addIssue({ code: "custom", message: `${method} ${table}: ${z.prettifyError(row.error)}` });
    return z.NEVER;
  });

export const syncSchema = z
  .object({
    tournament: z.object({ uuid: z.guid() }),
    events: z.array(eventSchema).max(1000).optional(),
    /** Desktop apps up to v0.1.0 send one event per request. */
    event: eventSchema.optional(),
  })
  .transform(({ tournament, event, events = event ? [event] : [] }) => ({ uuid: tournament.uuid, events }));

export type SyncType = z.output<typeof syncSchema>;
export type SyncEvent = SyncType["events"][number];
