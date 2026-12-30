# Moving data from the old SQL Server system

**The old table structure below is invented.** We were not given the real one. The method stays the same, but the column names must be checked against the real database first.

## Steps

1. **Freeze.** Make the old system read-only, and take a backup.
2. **Export** each table as UTF-8 CSV, for example:
   `bcp "SELECT CustomerId, FullName, Email, Phone, Country FROM Rental.dbo.Customers" queryout customers.csv -c -t"," -C 65001 -S server -T`
   `bcp` does not quote text that contains commas. For notes and addresses, use the SQL Server export wizard with a text qualifier.
3. **Load** the files into temporary tables in PostgreSQL, where every column is text. Nothing is lost if a value is malformed.
4. **Convert and copy** with [import.sql](import.sql), in one transaction. Rows that break a rule go to a list of rejected rows with the reason, for a person to fix.
5. **Compare** the counts and totals that the script prints with the same figures from SQL Server.
6. **Rehearse** on a copy first, then repeat for real and switch over.

Run the sample from this folder, on an empty copy of the database with the app's tables:

```sh
psql "$TARGET" -v ON_ERROR_STOP=1 -f import.sql
```

## What changes

| Old (SQL Server) | New (PostgreSQL) | Why |
|---|---|---|
| `INT IDENTITY` keys | `uuid` | Cannot be guessed. The script keeps a list of old and new ids. |
| `MONEY` | whole cents in `bigint` | No rounding errors |
| `DATETIME` for stays | `date` | A stay is counted in days |
| `BIT`, status numbers | `boolean`, named statuses | Readable, and checked by the database |
| Overlapping bookings possible | Exclusion constraint | The later overlapping booking is rejected and listed |
| Names repeated on each booking | One contact, linked | Normalised |

**Passwords are not moved.** Everyone gets a one-time link to choose a new one. **ID documents and home addresses** are encrypted by the app, not by SQL, so they need a small Java job that uses the same `FieldCipher`. That job is not written.
