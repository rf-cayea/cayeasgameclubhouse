CREATE TABLE `game_emotes` (
	`id` text PRIMARY KEY NOT NULL,
	`principal` text NOT NULL,
	`game` text NOT NULL,
	`room_code` text NOT NULL,
	`emote_id` text NOT NULL,
	`name` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `game_emotes_room` ON `game_emotes` (`game`,`room_code`,`created_at`);--> statement-breakpoint
CREATE INDEX `game_emotes_sender` ON `game_emotes` (`principal`,`created_at`);--> statement-breakpoint
CREATE INDEX `game_emotes_expiry` ON `game_emotes` (`created_at`);