CREATE TABLE "patients" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "cpf" TEXT,
    "password_hash" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX "patients_cpf_key" ON "patients"("cpf");

CREATE TABLE "doctors" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "specialty" TEXT NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "doctor_availabilities" (
    "doctor_id" INTEGER NOT NULL,
    "weekday" TEXT NOT NULL CHECK ("weekday" IN (
        'DOMINGO', 'SEGUNDA', 'TERCA', 'QUARTA', 'QUINTA', 'SEXTA', 'SABADO'
    )),
    "start_time" TEXT NOT NULL,
    "end_time" TEXT NOT NULL,
    PRIMARY KEY ("doctor_id", "weekday", "start_time"),
    CONSTRAINT "doctor_availabilities_time_range_check" CHECK ("start_time" < "end_time"),
    FOREIGN KEY ("doctor_id") REFERENCES "doctors" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "appointments" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "patient_id" INTEGER NOT NULL,
    "doctor_id" INTEGER NOT NULL,
    "starts_at" DATETIME NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'AGENDADA'
        CHECK ("status" IN ('AGENDADA', 'CANCELADA', 'CONCLUIDA')),
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY ("patient_id") REFERENCES "patients" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    FOREIGN KEY ("doctor_id") REFERENCES "doctors" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "appointments_patient_id_starts_at_idx"
    ON "appointments"("patient_id", "starts_at");

CREATE INDEX "appointments_doctor_id_starts_at_idx"
    ON "appointments"("doctor_id", "starts_at");

CREATE UNIQUE INDEX "appointments_active_doctor_time_key"
    ON "appointments"("doctor_id", "starts_at")
    WHERE "status" = 'AGENDADA';
