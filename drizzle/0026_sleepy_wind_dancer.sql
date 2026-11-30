CREATE TABLE `multiplayer_win_events` (
	`user_id` text NOT NULL,
	`game` text NOT NULL,
	`match_id` text NOT NULL,
	`week_key` text NOT NULL,
	`month_key` text NOT NULL,
	`completed_at` integer NOT NULL,
	PRIMARY KEY(`user_id`, `game`, `match_id`)
);
--> statement-breakpoint
CREATE INDEX `multiplayer_wins_week` ON `multiplayer_win_events` (`week_key`,`user_id`);--> statement-breakpoint
CREATE INDEX `multiplayer_wins_month` ON `multiplayer_win_events` (`month_key`,`user_id`);