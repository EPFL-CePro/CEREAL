-- AlterTable
ALTER TABLE `deferred_exam_registration` ADD COLUMN `tablet_requested` BOOLEAN NULL;

-- AlterTable
ALTER TABLE `exam_student_absence` ADD COLUMN `sae_breaks_cap_percent` DECIMAL(5, 2) NULL,
    ADD COLUMN `sae_extra_time_percent` DECIMAL(5, 2) NULL,
    ADD COLUMN `sae_reviewed_at` DATETIME(0) NULL,
    ADD COLUMN `sae_reviewed_by` INTEGER NULL;
