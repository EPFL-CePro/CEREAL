-- Recreate the trigger with an ASCII separator (the old '·' was garbled by a latin1 client)
DROP TRIGGER IF EXISTS crep_file_after_update;

CREATE TRIGGER crep_file_after_update AFTER UPDATE ON crep_file FOR EACH ROW BEGIN
    DECLARE c JSON DEFAULT JSON_OBJECT();
DECLARE prefix VARCHAR(270) DEFAULT CONCAT(COALESCE(NEW.file_name, '(no file)'), ' - ');

IF NOT (OLD.file_name <=> NEW.file_name) THEN
    SET c = JSON_MERGE_PATCH(c, JSON_OBJECT('file', JSON_OBJECT('old', OLD.file_name, 'new', NEW.file_name)));
END IF;
IF NOT (OLD.exam_students <=> NEW.exam_students) THEN
    SET c = JSON_MERGE_PATCH(c, JSON_OBJECT(CONCAT(prefix, 'exam_students'), JSON_OBJECT('old', OLD.exam_students, 'new', NEW.exam_students)));
END IF;
IF NOT (OLD.exam_pages <=> NEW.exam_pages) THEN
    SET c = JSON_MERGE_PATCH(c, JSON_OBJECT(CONCAT(prefix, 'exam_pages'), JSON_OBJECT('old', OLD.exam_pages, 'new', NEW.exam_pages)));
END IF;
IF NOT (OLD.paper_format <=> NEW.paper_format) THEN
    SET c = JSON_MERGE_PATCH(c, JSON_OBJECT(CONCAT(prefix, 'paper_format'), JSON_OBJECT('old', OLD.paper_format, 'new', NEW.paper_format)));
END IF;
IF NOT (OLD.paper_color <=> NEW.paper_color) THEN
    SET c = JSON_MERGE_PATCH(c, JSON_OBJECT(CONCAT(prefix, 'paper_color'), JSON_OBJECT('old', OLD.paper_color, 'new', NEW.paper_color)));
END IF;
IF NOT (OLD.print <=> NEW.print) THEN
    SET c = JSON_MERGE_PATCH(c, JSON_OBJECT(CONCAT(prefix, 'print'), JSON_OBJECT('old', OLD.print, 'new', NEW.print)));
END IF;
IF NOT (OLD.need_scan <=> NEW.need_scan) THEN
    SET c = JSON_MERGE_PATCH(c, JSON_OBJECT(CONCAT(prefix, 'need_scan'), JSON_OBJECT('old', OLD.need_scan, 'new', NEW.need_scan)));
END IF;

IF JSON_LENGTH(c) > 0 THEN
    INSERT INTO crep_log (action, date_time, crep_id, exam_name, delivery_date, exam_date, contact, exam_code, changes)
SELECT 'update', NOW(), cr.id, cr.exam_name, cr.print_date, cr.exam_date, cr.contact, cr.exam_code, c
FROM crep cr WHERE cr.id = NEW.crep_id;
END IF;
END;

-- Fix rows already logged with the garbled separator (hex = 'Â·', so this works under any client charset)
UPDATE crep_log
SET changes = CAST(REPLACE(CAST(changes AS CHAR CHARACTER SET utf8mb4), _utf8mb4 X'C382C2B7', '-') AS JSON)
WHERE CAST(changes AS CHAR CHARACTER SET utf8mb4) LIKE CONCAT('%', _utf8mb4 X'C382C2B7', '%');