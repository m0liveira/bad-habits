-- Custom SQL migration file, put your code below! --
-- Existing decisions get their per-habit insertion order (rowid order) as seq.
UPDATE `decisions` SET `seq` = (
	SELECT COUNT(*) FROM `decisions` AS `d`
	WHERE `d`.`habit_id` = `decisions`.`habit_id` AND `d`.`rowid` <= `decisions`.`rowid`
);
