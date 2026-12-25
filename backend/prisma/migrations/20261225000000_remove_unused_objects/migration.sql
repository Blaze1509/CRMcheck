-- OTP codes live in memory (services/auth/otp.ts); no code reads or writes this table.
DROP TABLE IF EXISTS "OtpToken";

-- Each of these repeats the leading columns of an existing unique index.
DROP INDEX IF EXISTS "Area_name_idx";
DROP INDEX IF EXISTS "Brand_name_idx";
DROP INDEX IF EXISTS "BrandProduct_brandName_idx";
DROP INDEX IF EXISTS "City_name_idx";
DROP INDEX IF EXISTS "Location_name_idx";
DROP INDEX IF EXISTS "PublicAccessToken_token_idx";
DROP INDEX IF EXISTS "SalesEntry_gstNo_idx";
