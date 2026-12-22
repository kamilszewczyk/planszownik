import { relations } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  integer,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth-schema";

export * from "./auth-schema";

export type ScoringType = "points" | "win_lose" | "cooperative";

/** Shared game catalog. Games from BGG have bggId; custom games have bggId = null. */
export const game = pgTable("game", {
  id: uuid("id").primaryKey().defaultRandom(),
  bggId: integer("bgg_id").unique(),
  name: text("name").notNull(),
  displayName: text("display_name"),
  year: integer("year"),
  imageUrl: text("image_url"),
  thumbnailUrl: text("thumbnail_url"),
  minPlayers: integer("min_players"),
  maxPlayers: integer("max_players"),
  playingTime: integer("playing_time"),
  weight: real("weight"),
  scoringType: text("scoring_type").$type<ScoringType>().default("points").notNull(),
  createdById: text("created_by_id").references(() => user.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

/** All names of a game (primary + alternate from BGG, e.g. Polish editions), for local search. */
export const gameName = pgTable(
  "game_name",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    gameId: uuid("game_id")
      .notNull()
      .references(() => game.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
  },
  (t) => [unique("game_name_game_id_name_unique").on(t.gameId, t.name), index("game_name_name_idx").on(t.name)],
);

/** A user's personal collection. */
export const collectionItem = pgTable(
  "collection_item",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    gameId: uuid("game_id")
      .notNull()
      .references(() => game.id, { onDelete: "cascade" }),
    status: text("status").$type<"owned" | "wishlist">().default("owned").notNull(),
    addedAt: timestamp("added_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.gameId] })],
);

/** A person at the table: either a registered user (userId set) or a guest (userId null). */
export const player = pgTable(
  "player",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .unique()
      .references(() => user.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    createdById: text("created_by_id").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("player_created_by_id_idx").on(t.createdById)],
);

/** Several plays of the same day with the same people, e.g. one evening at someone's place. */
export const gameNight = pgTable(
  "game_night",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Calendar day in Europe/Warsaw. */
    day: date("day", { mode: "string" }).notNull(),
    location: text("location"),
    notes: text("notes"),
    createdById: text("created_by_id").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("game_night_day_idx").on(t.day)],
);

export const play = pgTable(
  "play",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    gameId: uuid("game_id")
      .notNull()
      .references(() => game.id, { onDelete: "restrict" }),
    status: text("status").$type<"in_progress" | "finished">().default("finished").notNull(),
    playedAt: timestamp("played_at", { withTimezone: true }).defaultNow().notNull(),
    /** Set when the play was timed with the in-app timer. */
    startedAt: timestamp("started_at", { withTimezone: true }),
    /** Timer pause: when the current pause began (null = running) and total paused seconds so far. */
    pausedAt: timestamp("paused_at", { withTimezone: true }),
    pausedSeconds: integer("paused_seconds").default(0).notNull(),
    durationMin: integer("duration_min"),
    scoringType: text("scoring_type").$type<ScoringType>().default("points").notNull(),
    location: text("location"),
    notes: text("notes"),
    nightId: uuid("night_id").references(() => gameNight.id, { onDelete: "set null" }),
    createdById: text("created_by_id").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (t) => [
    index("play_game_id_idx").on(t.gameId),
    index("play_played_at_idx").on(t.playedAt),
    index("play_status_idx").on(t.status),
    index("play_night_id_idx").on(t.nightId),
  ],
);

export const playParticipant = pgTable(
  "play_participant",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    playId: uuid("play_id")
      .notNull()
      .references(() => play.id, { onDelete: "cascade" }),
    playerId: uuid("player_id")
      .notNull()
      .references(() => player.id, { onDelete: "restrict" }),
    score: integer("score"),
    isWinner: boolean("is_winner").default(false).notNull(),
    position: integer("position"),
    team: text("team"),
    isStartingPlayer: boolean("is_starting_player").default(false).notNull(),
  },
  (t) => [
    unique("play_participant_play_id_player_id_unique").on(t.playId, t.playerId),
    index("play_participant_player_id_idx").on(t.playerId),
  ],
);

export const playPhoto = pgTable(
  "play_photo",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    playId: uuid("play_id")
      .notNull()
      .references(() => play.id, { onDelete: "cascade" }),
    url: text("url").notNull(),
    uploadedById: text("uploaded_by_id").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("play_photo_play_id_idx").on(t.playId)],
);

export const gameRelations = relations(game, ({ many }) => ({
  names: many(gameName),
  plays: many(play),
  collectionItems: many(collectionItem),
}));

export const gameNameRelations = relations(gameName, ({ one }) => ({
  game: one(game, { fields: [gameName.gameId], references: [game.id] }),
}));

export const collectionItemRelations = relations(collectionItem, ({ one }) => ({
  game: one(game, { fields: [collectionItem.gameId], references: [game.id] }),
  user: one(user, { fields: [collectionItem.userId], references: [user.id] }),
}));

export const playerRelations = relations(player, ({ one, many }) => ({
  user: one(user, { fields: [player.userId], references: [user.id] }),
  participations: many(playParticipant),
}));

export const playRelations = relations(play, ({ one, many }) => ({
  game: one(game, { fields: [play.gameId], references: [game.id] }),
  participants: many(playParticipant),
  photos: many(playPhoto),
  night: one(gameNight, { fields: [play.nightId], references: [gameNight.id] }),
}));

export const gameNightRelations = relations(gameNight, ({ many }) => ({
  plays: many(play),
}));

export const playParticipantRelations = relations(playParticipant, ({ one }) => ({
  play: one(play, { fields: [playParticipant.playId], references: [play.id] }),
  player: one(player, { fields: [playParticipant.playerId], references: [player.id] }),
}));

export const playPhotoRelations = relations(playPhoto, ({ one }) => ({
  play: one(play, { fields: [playPhoto.playId], references: [play.id] }),
}));
