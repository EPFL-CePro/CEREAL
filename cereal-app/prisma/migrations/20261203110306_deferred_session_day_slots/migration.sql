-- CreateTable
CREATE TABLE `deferred_session_day_slot` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `day_id` INTEGER NOT NULL,
    `slot` ENUM('morning', 'afternoon') NOT NULL,
    `start_time` VARCHAR(5) NOT NULL,
    `end_time` VARCHAR(5) NOT NULL,
    `extra_time_placement` ENUM('before', 'after') NOT NULL,

    UNIQUE INDEX `deferred_session_day_slot_day_id_slot_key`(`day_id`, `slot`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `deferred_session_day_slot` ADD CONSTRAINT `deferred_session_day_slot_day_id_fkey` FOREIGN KEY (`day_id`) REFERENCES `deferred_session_day`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
