CREATE TABLE `daily_match_events` (
	`user_id` text NOT NULL,
	`game` text NOT NULL,
	`match_id` text NOT NULL,
	`day_key` text NOT NULL,
	`completed_at` integer NOT NULL,
	PRIMARY KEY(`user_id`, `game`, `match_id`)
);
--> statement-breakpoint
CREATE INDEX `daily_match_events_member_day` ON `daily_match_events` (`user_id`,`day_key`);