-- Store per-practitioner Ghost publishing configuration.
ALTER TABLE "PractitionerProfile"
  ADD COLUMN "ghostUrl" TEXT,
  ADD COLUMN "ghostAdminApiKeyCiphertext" TEXT;
