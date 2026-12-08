CREATE TABLE `stories` (
	`id` text PRIMARY KEY NOT NULL,
	`universe` integer NOT NULL,
	`title` text NOT NULL,
	`narrator` text NOT NULL,
	`kind` text DEFAULT 'A narrated story' NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`tags` text DEFAULT '[]' NOT NULL,
	`duration_seconds` integer DEFAULT 0 NOT NULL,
	`cover_key` text NOT NULL,
	`cover_type` text NOT NULL,
	`audio_key` text NOT NULL,
	`audio_type` text NOT NULL,
	`audio_name` text NOT NULL,
	`room` text DEFAULT 'Unsorted Universes' NOT NULL,
	`is_favourite` integer DEFAULT false NOT NULL,
	`progress_seconds` integer DEFAULT 0 NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
