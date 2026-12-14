-- A customer's Aadhaar in full: Admin, Accounts, Liaisoning and Super Admin (owner, 2026-12-09).
INSERT INTO "role_capabilities" ("role_id", "capability")
SELECT r."id", 'customers.identity'
FROM "roles" r
WHERE r."key" IN ('accounts', 'liaisoning', 'admin', 'super_admin')
ON CONFLICT DO NOTHING;
