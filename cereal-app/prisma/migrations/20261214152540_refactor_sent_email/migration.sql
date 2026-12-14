/*
  Warnings:

  - You are about to drop the column `attachment_csv` on the `sent_email` table. All the data in the column will be lost.
  - You are about to drop the column `deferred_session_exam_id` on the `sent_email` table. All the data in the column will be lost.
  - You are about to drop the column `exam_code` on the `sent_email` table. All the data in the column will be lost.
  - You are about to drop the column `exam_name` on the `sent_email` table. All the data in the column will be lost.
  - Added the required column `kind` to the `sent_email` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE `sent_email` DROP FOREIGN KEY `sent_email_deferred_session_exam_id_fkey`;

-- DropIndex
DROP INDEX `sent_email_deferred_session_exam_id_key` ON `sent_email`;

-- AlterTable
ALTER TABLE `sent_email` DROP COLUMN `attachment_csv`,
    DROP COLUMN `deferred_session_exam_id`,
    DROP COLUMN `exam_code`,
    DROP COLUMN `exam_name`,
    ADD COLUMN `context` JSON NULL,
    ADD COLUMN `error` TEXT NULL,
    ADD COLUMN `kind` VARCHAR(64) NOT NULL,
    ADD COLUMN `status` ENUM('sent', 'failed', 'disabled') NOT NULL DEFAULT 'sent',
    MODIFY `sent_by` INTEGER NULL;

-- CreateTable
CREATE TABLE `sent_email_attachment` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `sent_email_id` INTEGER NOT NULL,
    `file_name` VARCHAR(255) NOT NULL,
    `content_type` VARCHAR(100) NOT NULL,
    `content` MEDIUMTEXT NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `sent_email_deferred_session_exam` (
    `sent_email_id` INTEGER NOT NULL,
    `deferred_session_exam_id` INTEGER NOT NULL,

    UNIQUE INDEX `sent_email_deferred_session_exam_deferred_session_exam_id_key`(`deferred_session_exam_id`),
    PRIMARY KEY (`sent_email_id`, `deferred_session_exam_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `sent_email_kind_idx` ON `sent_email`(`kind`);

-- CreateIndex
CREATE INDEX `sent_email_sent_at_idx` ON `sent_email`(`sent_at`);

-- AddForeignKey
ALTER TABLE `sent_email_attachment` ADD CONSTRAINT `sent_email_attachment_sent_email_id_fkey` FOREIGN KEY (`sent_email_id`) REFERENCES `sent_email`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sent_email_deferred_session_exam` ADD CONSTRAINT `sent_email_deferred_session_exam_sent_email_id_fkey` FOREIGN KEY (`sent_email_id`) REFERENCES `sent_email`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sent_email_deferred_session_exam` ADD CONSTRAINT `sent_email_deferred_session_exam_deferred_session_exam_id_fkey` FOREIGN KEY (`deferred_session_exam_id`) REFERENCES `deferred_session_exam`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
