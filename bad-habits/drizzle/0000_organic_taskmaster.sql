CREATE TABLE `decisions` (
	`id` text PRIMARY KEY NOT NULL,
	`habit_id` text NOT NULL,
	`type` text NOT NULL,
	`at` text NOT NULL,
	`payload` text,
	FOREIGN KEY (`habit_id`) REFERENCES `habits`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `habit_revisions` (
	`id` text PRIMARY KEY NOT NULL,
	`habit_id` text NOT NULL,
	`effective_from` text NOT NULL,
	`final_goal` integer,
	`start_percent` integer,
	`start_target` integer,
	`baseline` integer,
	`limit_value` integer,
	`target` integer,
	`final_total` integer,
	`endless` integer NOT NULL,
	FOREIGN KEY (`habit_id`) REFERENCES `habits`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `habits` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`emoji` text NOT NULL,
	`kind` text NOT NULL,
	`measure` text NOT NULL,
	`period` text NOT NULL,
	`week_start` integer NOT NULL,
	`why` text,
	`identity` text,
	`created_on` text NOT NULL,
	`status` text NOT NULL,
	`sort_order` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `logs` (
	`id` text PRIMARY KEY NOT NULL,
	`habit_id` text NOT NULL,
	`date` text NOT NULL,
	`value` integer NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`habit_id`) REFERENCES `habits`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `logs_habit_date_idx` ON `logs` (`habit_id`,`date`);--> statement-breakpoint
CREATE TABLE `reminders` (
	`habit_id` text PRIMARY KEY NOT NULL,
	`enabled` integer NOT NULL,
	`time` text NOT NULL,
	`days_mask` integer NOT NULL,
	`when_where` text,
	FOREIGN KEY (`habit_id`) REFERENCES `habits`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
