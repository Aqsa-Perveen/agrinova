-- CreateTable
CREATE TABLE `users` (
    `id` VARCHAR(191) NOT NULL,
    `role` ENUM('farmer', 'buyer', 'storage_provider', 'transport_provider', 'admin') NOT NULL,
    `email` VARCHAR(255) NOT NULL,
    `password_hash` VARCHAR(255) NOT NULL,
    `full_name` VARCHAR(120) NOT NULL,
    `phone` VARCHAR(30) NULL,
    `province` VARCHAR(60) NULL,
    `district` VARCHAR(60) NULL,
    `tehsil` VARCHAR(60) NULL,
    `village` VARCHAR(120) NULL,
    `address` VARCHAR(255) NULL,
    `farm_size` DECIMAL(12, 2) NULL,
    `land_unit` VARCHAR(20) NULL,
    `soil_type` VARCHAR(60) NULL,
    `irrigation` VARCHAR(60) NULL,
    `experience_years` INTEGER NULL,
    `business_name` VARCHAR(160) NULL,
    `description` TEXT NULL,
    `registration_status` ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'approved',
    `registration_note` TEXT NULL,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `failed_login_count` INTEGER NOT NULL DEFAULT 0,
    `locked_until` DATETIME(3) NULL,
    `last_login_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `users_email_key`(`email`),
    INDEX `users_role_active_idx`(`role`, `active`),
    INDEX `users_province_district_idx`(`province`, `district`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `refresh_tokens` (
    `id` VARCHAR(191) NOT NULL,
    `user_id` VARCHAR(191) NOT NULL,
    `token_hash` VARCHAR(64) NOT NULL,
    `family_id` VARCHAR(64) NOT NULL,
    `expires_at` DATETIME(3) NOT NULL,
    `revoked_at` DATETIME(3) NULL,
    `replaced_by` VARCHAR(64) NULL,
    `user_agent` VARCHAR(255) NULL,
    `ip` VARCHAR(45) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `refresh_tokens_token_hash_key`(`token_hash`),
    INDEX `refresh_tokens_user_id_family_id_idx`(`user_id`, `family_id`),
    INDEX `refresh_tokens_expires_at_idx`(`expires_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_preferences` (
    `user_id` VARCHAR(191) NOT NULL,
    `email_updates` BOOLEAN NOT NULL DEFAULT true,
    `booking_alerts` BOOLEAN NOT NULL DEFAULT true,
    `market_digest` BOOLEAN NOT NULL DEFAULT false,
    `compact` BOOLEAN NOT NULL DEFAULT false,
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`user_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `images` (
    `id` VARCHAR(191) NOT NULL,
    `owner_type` ENUM('user', 'harvest', 'service') NOT NULL,
    `owner_id` VARCHAR(191) NOT NULL,
    `url` VARCHAR(500) NOT NULL,
    `position` INTEGER NOT NULL DEFAULT 0,
    `is_cover` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `images_owner_type_owner_id_idx`(`owner_type`, `owner_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `harvests` (
    `id` VARCHAR(191) NOT NULL,
    `farmer_id` VARCHAR(191) NOT NULL,
    `crop` VARCHAR(60) NOT NULL,
    `category` VARCHAR(60) NULL,
    `quantity` DECIMAL(14, 2) NOT NULL,
    `unit` VARCHAR(20) NOT NULL,
    `quantity_kg` DECIMAL(14, 2) NOT NULL,
    `price_per_unit` DECIMAL(12, 2) NOT NULL,
    `harvest_date` DATE NOT NULL,
    `province` VARCHAR(60) NOT NULL,
    `district` VARCHAR(60) NOT NULL,
    `village` VARCHAR(120) NULL,
    `grade` VARCHAR(10) NULL,
    `description` TEXT NULL,
    `listing_status` ENUM('draft', 'published', 'sold') NOT NULL DEFAULT 'draft',
    `availability` ENUM('available', 'reserved', 'sold') NOT NULL DEFAULT 'available',
    `admin_note` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `harvests_listing_status_availability_crop_district_idx`(`listing_status`, `availability`, `crop`, `district`),
    INDEX `harvests_farmer_id_created_at_idx`(`farmer_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `services` (
    `id` VARCHAR(191) NOT NULL,
    `provider_id` VARCHAR(191) NOT NULL,
    `kind` ENUM('storage', 'transport') NOT NULL,
    `title` VARCHAR(160) NOT NULL,
    `storage_type` VARCHAR(60) NULL,
    `vehicle_type` VARCHAR(60) NULL,
    `province` VARCHAR(60) NOT NULL,
    `district` VARCHAR(60) NOT NULL,
    `capacity_kg` DECIMAL(14, 2) NOT NULL,
    `available_capacity_kg` DECIMAL(14, 2) NULL,
    `price_per_kg_per_month` DECIMAL(12, 2) NULL,
    `base_fee` DECIMAL(12, 2) NULL,
    `price_per_km` DECIMAL(12, 2) NULL,
    `facilities` JSON NULL,
    `transport_types` JSON NULL,
    `service_areas` JSON NULL,
    `description` TEXT NULL,
    `listing_status` ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
    `availability` ENUM('available', 'unavailable') NOT NULL DEFAULT 'available',
    `admin_note` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `services_kind_listing_status_availability_district_idx`(`kind`, `listing_status`, `availability`, `district`),
    INDEX `services_provider_id_created_at_idx`(`provider_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `service_crops` (
    `id` VARCHAR(191) NOT NULL,
    `service_id` VARCHAR(191) NOT NULL,
    `crop` VARCHAR(60) NOT NULL,

    INDEX `service_crops_crop_idx`(`crop`),
    UNIQUE INDEX `service_crops_service_id_crop_key`(`service_id`, `crop`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `inquiries` (
    `id` VARCHAR(191) NOT NULL,
    `harvest_id` VARCHAR(191) NOT NULL,
    `farmer_id` VARCHAR(191) NOT NULL,
    `buyer_id` VARCHAR(191) NOT NULL,
    `quantity` DECIMAL(14, 2) NOT NULL,
    `offered_price` DECIMAL(12, 2) NOT NULL,
    `message` TEXT NOT NULL,
    `status` ENUM('pending', 'accepted', 'declined', 'withdrawn') NOT NULL DEFAULT 'pending',
    `reply` TEXT NULL,
    `buyer_phone` VARCHAR(30) NULL,
    `farmer_phone` VARCHAR(30) NULL,
    `answered_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `inquiries_harvest_id_buyer_id_status_idx`(`harvest_id`, `buyer_id`, `status`),
    INDEX `inquiries_farmer_id_status_created_at_idx`(`farmer_id`, `status`, `created_at`),
    INDEX `inquiries_buyer_id_created_at_idx`(`buyer_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bookings` (
    `id` VARCHAR(191) NOT NULL,
    `kind` ENUM('storage', 'transport') NOT NULL,
    `service_id` VARCHAR(191) NOT NULL,
    `provider_id` VARCHAR(191) NOT NULL,
    `farmer_id` VARCHAR(191) NOT NULL,
    `crop` VARCHAR(60) NOT NULL,
    `quantity_kg` DECIMAL(14, 2) NOT NULL,
    `date` DATE NOT NULL,
    `duration_months` INTEGER NULL,
    `pickup_location` VARCHAR(120) NULL,
    `destination` VARCHAR(120) NULL,
    `distance_km` DECIMAL(8, 2) NULL,
    `estimated_cost` DECIMAL(12, 2) NOT NULL,
    `status` ENUM('pending', 'accepted', 'rejected', 'completed', 'cancelled') NOT NULL DEFAULT 'pending',
    `provider_note` TEXT NULL,
    `shared_plan_key` VARCHAR(64) NULL,
    `responded_at` DATETIME(3) NULL,
    `completed_at` DATETIME(3) NULL,
    `cancelled_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `bookings_provider_id_status_created_at_idx`(`provider_id`, `status`, `created_at`),
    INDEX `bookings_farmer_id_created_at_idx`(`farmer_id`, `created_at`),
    INDEX `bookings_service_id_idx`(`service_id`),
    INDEX `bookings_shared_plan_key_idx`(`shared_plan_key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `notifications` (
    `id` VARCHAR(191) NOT NULL,
    `user_id` VARCHAR(191) NOT NULL,
    `title` VARCHAR(160) NOT NULL,
    `message` TEXT NOT NULL,
    `type` VARCHAR(40) NOT NULL,
    `is_read` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `notifications_user_id_is_read_created_at_idx`(`user_id`, `is_read`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `activities` (
    `id` VARCHAR(191) NOT NULL,
    `title` VARCHAR(160) NOT NULL,
    `message` TEXT NOT NULL,
    `type` VARCHAR(40) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `activities_created_at_idx`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `activity_users` (
    `activity_id` VARCHAR(191) NOT NULL,
    `user_id` VARCHAR(191) NOT NULL,

    INDEX `activity_users_user_id_idx`(`user_id`),
    PRIMARY KEY (`activity_id`, `user_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `reports` (
    `id` VARCHAR(191) NOT NULL,
    `reporter_id` VARCHAR(191) NOT NULL,
    `target_type` ENUM('harvest', 'service', 'user') NOT NULL,
    `target_id` VARCHAR(191) NOT NULL,
    `reason` TEXT NOT NULL,
    `status` ENUM('open', 'resolved', 'dismissed') NOT NULL DEFAULT 'open',
    `admin_note` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `reports_status_created_at_idx`(`status`, `created_at`),
    INDEX `reports_target_type_target_id_idx`(`target_type`, `target_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `recommendations` (
    `id` VARCHAR(191) NOT NULL,
    `farmer_id` VARCHAR(191) NOT NULL,
    `input` JSON NOT NULL,
    `recommended_crop` VARCHAR(60) NOT NULL,
    `app_crop` VARCHAR(60) NOT NULL,
    `probability` DECIMAL(5, 4) NULL,
    `alternatives` JSON NULL,
    `confidence` VARCHAR(20) NULL,
    `model_used` VARCHAR(60) NULL,
    `engine` ENUM('ml', 'rules') NOT NULL DEFAULT 'rules',
    `model_version` VARCHAR(40) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `recommendations_farmer_id_created_at_idx`(`farmer_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `shared_plan_responses` (
    `id` VARCHAR(191) NOT NULL,
    `plan_key` VARCHAR(64) NOT NULL,
    `farmer_id` VARCHAR(191) NOT NULL,
    `response` ENUM('accepted', 'declined') NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `shared_plan_responses_plan_key_farmer_id_key`(`plan_key`, `farmer_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `districts` (
    `id` VARCHAR(191) NOT NULL,
    `province` VARCHAR(60) NOT NULL,
    `name` VARCHAR(60) NOT NULL,
    `latitude` DECIMAL(9, 6) NOT NULL,
    `longitude` DECIMAL(9, 6) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `districts_name_idx`(`name`),
    UNIQUE INDEX `districts_province_name_key`(`province`, `name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `refresh_tokens` ADD CONSTRAINT `refresh_tokens_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_preferences` ADD CONSTRAINT `user_preferences_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `harvests` ADD CONSTRAINT `harvests_farmer_id_fkey` FOREIGN KEY (`farmer_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `services` ADD CONSTRAINT `services_provider_id_fkey` FOREIGN KEY (`provider_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `service_crops` ADD CONSTRAINT `service_crops_service_id_fkey` FOREIGN KEY (`service_id`) REFERENCES `services`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inquiries` ADD CONSTRAINT `inquiries_harvest_id_fkey` FOREIGN KEY (`harvest_id`) REFERENCES `harvests`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inquiries` ADD CONSTRAINT `inquiries_farmer_id_fkey` FOREIGN KEY (`farmer_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inquiries` ADD CONSTRAINT `inquiries_buyer_id_fkey` FOREIGN KEY (`buyer_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bookings` ADD CONSTRAINT `bookings_service_id_fkey` FOREIGN KEY (`service_id`) REFERENCES `services`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bookings` ADD CONSTRAINT `bookings_provider_id_fkey` FOREIGN KEY (`provider_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bookings` ADD CONSTRAINT `bookings_farmer_id_fkey` FOREIGN KEY (`farmer_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `notifications` ADD CONSTRAINT `notifications_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `activity_users` ADD CONSTRAINT `activity_users_activity_id_fkey` FOREIGN KEY (`activity_id`) REFERENCES `activities`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `activity_users` ADD CONSTRAINT `activity_users_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reports` ADD CONSTRAINT `reports_reporter_id_fkey` FOREIGN KEY (`reporter_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `recommendations` ADD CONSTRAINT `recommendations_farmer_id_fkey` FOREIGN KEY (`farmer_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `shared_plan_responses` ADD CONSTRAINT `shared_plan_responses_farmer_id_fkey` FOREIGN KEY (`farmer_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
