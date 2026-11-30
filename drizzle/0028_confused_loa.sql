CREATE TABLE `social_facebook_links` (
	`user_id` text PRIMARY KEY NOT NULL,
	`facebook_id` text NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `social_profiles`(`user_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `social_facebook_id_unique` ON `social_facebook_links` (`facebook_id`);