-- CreateTable
CREATE TABLE `deferred_mailing` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `session_id` INTEGER NOT NULL,
    `exam_date` DATE NOT NULL,
    `file_name` VARCHAR(255) NOT NULL,
    `row_count` INTEGER NOT NULL,
    `created_by` INTEGER NOT NULL,
    `created_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `deferred_mailing_session_id_exam_date_idx`(`session_id`, `exam_date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `sent_email_deferred_mailing` (
    `sent_email_id` INTEGER NOT NULL,
    `mailing_id` INTEGER NOT NULL,
    `student_email` VARCHAR(255) NOT NULL,
    `exam_code` VARCHAR(30) NOT NULL,
    `start_time` VARCHAR(5) NOT NULL,
    `end_time` VARCHAR(5) NOT NULL,
    `room` VARCHAR(100) NOT NULL,

    INDEX `sent_email_deferred_mailing_mailing_id_idx`(`mailing_id`),
    PRIMARY KEY (`sent_email_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `deferred_mailing` ADD CONSTRAINT `deferred_mailing_session_id_fkey` FOREIGN KEY (`session_id`) REFERENCES `deferred_session`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sent_email_deferred_mailing` ADD CONSTRAINT `sent_email_deferred_mailing_sent_email_id_fkey` FOREIGN KEY (`sent_email_id`) REFERENCES `sent_email`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sent_email_deferred_mailing` ADD CONSTRAINT `sent_email_deferred_mailing_mailing_id_fkey` FOREIGN KEY (`mailing_id`) REFERENCES `deferred_mailing`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

