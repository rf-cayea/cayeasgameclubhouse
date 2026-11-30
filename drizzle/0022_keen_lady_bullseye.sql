CREATE TABLE `poker_accounts` (
	`principal` text PRIMARY KEY NOT NULL,
	`data` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `poker_requests` (
	`principal` text NOT NULL,
	`request_id` text NOT NULL,
	`payload` text NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`principal`, `request_id`)
);
--> statement-breakpoint
CREATE TABLE `poker_rooms` (
	`code` text PRIMARY KEY NOT NULL,
	`data` text NOT NULL
);
