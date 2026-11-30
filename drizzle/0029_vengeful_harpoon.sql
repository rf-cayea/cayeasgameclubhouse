CREATE TABLE `social_direct_invites` (
	`id` text PRIMARY KEY NOT NULL,
	`sender_id` text NOT NULL,
	`recipient_id` text NOT NULL,
	`game` text NOT NULL,
	`room_code` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`created_at` integer NOT NULL,
	`expires_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `direct_invite_pair` ON `social_direct_invites` (`sender_id`,`recipient_id`,`game`,`room_code`);--> statement-breakpoint
CREATE INDEX `direct_invite_recipient` ON `social_direct_invites` (`recipient_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `social_notifications` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`sender_id` text NOT NULL,
	`kind` text NOT NULL,
	`title` text NOT NULL,
	`href` text NOT NULL,
	`created_at` integer NOT NULL,
	`read_at` integer
);
--> statement-breakpoint
CREATE INDEX `social_notification_inbox` ON `social_notifications` (`user_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `social_presence` (
	`user_id` text PRIMARY KEY NOT NULL,
	`seen_at` integer NOT NULL,
	`visible` integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `social_push_subscriptions` (
	`endpoint` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `social_push_user` ON `social_push_subscriptions` (`user_id`);