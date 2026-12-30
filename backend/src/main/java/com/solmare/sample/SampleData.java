package com.solmare.sample;

import com.solmare.contacts.Contact;
import com.solmare.contacts.ContactKind;
import com.solmare.contacts.ContactRepository;
import com.solmare.finance.FeeCalculator;
import com.solmare.finance.FeeKind;
import com.solmare.finance.FeeRule;
import com.solmare.finance.FeeRules;
import com.solmare.transport.Vehicle;
import com.solmare.transport.VehicleRepository;
import com.solmare.trips.TripRepository;
import com.solmare.trips.TripStatus;
import com.solmare.villas.Closure;
import com.solmare.villas.Villa;
import com.solmare.villas.VillaRepository;
import java.text.Normalizer;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Invented sample data. No real guests, staff or villas. Dates follow the day it is loaded, so it looks current. */
@Component
public class SampleData implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(SampleData.class);
    private final JdbcClient db;
    private final ContactRepository contacts;
    private final VillaRepository villas;
    private final VehicleRepository vehicles;
    private final TripRepository trips;
    private final FeeRules feeRules;
    private final FeeCalculator calculator;
    private final PasswordEncoder passwords;
    private final Clock clock;
    private final String mode;
    private final String password;
    /** Readable keys, such as "teo" or "trip2058", to the ids created for them. */
    private final Map<String, UUID> ids = new HashMap<>();
    private LocalDate today;

    SampleData(JdbcClient db, ContactRepository contacts, VillaRepository villas, VehicleRepository vehicles, TripRepository trips, FeeRules feeRules, FeeCalculator calculator,
            PasswordEncoder passwords, Clock clock, @Value("${solmare.sample-data}") String mode, @Value("${solmare.sample-password}") String password) {
        this.db = db;
        this.contacts = contacts;
        this.villas = villas;
        this.vehicles = vehicles;
        this.trips = trips;
        this.feeRules = feeRules;
        this.calculator = calculator;
        this.passwords = passwords;
        this.clock = clock;
        this.mode = mode;
        this.password = password;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (mode.equals("off")) return;
        if (!List.of("once", "daily").contains(mode)) throw new IllegalStateException("SAMPLE_DATA must be off, once or daily.");
        if (password.length() < 12) throw new IllegalStateException("Set SAMPLE_PASSWORD to at least 12 characters.");
        today = LocalDate.now(clock);
        // One copy of the app loads at a time.
        db.sql("select pg_advisory_xact_lock(20761)").query((rs, n) -> n).single();
        var loadedOn = db.sql("select max(loaded_on) from sample_data_loads").query(LocalDate.class).optional();
        boolean empty = db.sql("select not exists (select 1 from staff)").query(Boolean.class).single();
        // Never wipes a database that this class did not fill.
        if (!empty && (loadedOn.isEmpty() || mode.equals("once"))) return;
        if (!empty && !loadedOn.get().isBefore(today)) {
            applyChangedPassword();
            return;
        }
        if (!empty) wipe();
        load();
        if (!empty) db.sql("insert into staff select * from kept_staff").update();
        db.sql("insert into sample_data_loads values (:today)").param("today", today).update();
        log.info("Sample data loaded");
    }

    /** A new SAMPLE_PASSWORD works after a restart, without waiting for the next daily reset. */
    private void applyChangedPassword() {
        var current = db.sql("select password_hash from staff where email = 'admin@solmare.example' and password_hash is not null").query(String.class).optional();
        if (current.isPresent() && passwords.matches(password, current.get())) return;
        db.sql("update staff set password_hash = :hash, sessions_valid_from = now() where email in ('admin@solmare.example', 'operations@solmare.example', 'concierge@solmare.example')")
                .param("hash", passwords.encode(password)).update();
        log.info("Sample password changed");
    }

    private void wipe() {
        // Real people who joined keep their accounts. Everything invented starts again.
        db.sql("create temporary table kept_staff on commit drop as select * from staff where email not like '%@solmare.example'").update();
        db.sql("truncate staff, contacts, villas, vehicles, amenities, fee_rules, tasks, sign_in_attempts, spring_session, sample_data_loads cascade").update();
        db.sql("update feature_flags set is_on = true").update();
        db.sql("alter sequence trip_numbers restart").update();
    }

    private void load() {
        ids.clear();
        String hash = passwords.encode(password);
        staff("marta", "Marta Velloni", "admin", "ADMIN", hash, true);
        staff("teo", "Teo Castellane", "operations", "OPERATIONS", hash, true);
        staff("ines", "Ines Corvara", "concierge", "CONCIERGE", hash, true);
        staff("pavel", "Pavel Orsanne", "pavel", "CONCIERGE", null, true);
        staff("lidia", "Lidia Montferro", "lidia", "OPERATIONS", null, false);

        person(1, "Signe Halvorsen", ContactKind.GUEST, "Norway", "Travels with two children.", "Early breakfast", "Extra beach towels");
        person(2, "Lucien Beaumarchand", ContactKind.GUEST, "France", "", "Still water", "Late checkout if possible");
        person(3, "Adaeze Okonjo-Lind", ContactKind.GUEST, "Sweden", "", "Vegetarian", "Feather-free pillows");
        person(4, "Haruto Tanabe", ContactKind.GUEST, "Japan", "Tell the chef about the allergy before every stay.", "Shellfish allergy", "Boat trips");
        person(5, "Beatriz Ferreira-Holt", ContactKind.GUEST, "Portugal", "", "Quiet room", "Morning yoga");
        person(6, "Jonas Rask", ContactKind.GUEST, "Denmark", "", "Road bikes");
        person(7, "Priya Whitcombe-Rao", ContactKind.GUEST, "United Kingdom", "", "Vegetarian", "Cot for a baby");
        person(8, "Elin Lindqvist-Amari", ContactKind.GUEST, "Sweden", "", "Private chef");
        person(9, "Rafael Castellanos", ContactKind.GUEST, "Spain", "", "Wine tasting");
        person(10, "Tomas Novak-Ellery", ContactKind.GUEST, "Czechia", "", "Ground-floor bedroom");
        person(11, "Giulia Santoremo", ContactKind.OWNER, "Italy", "Prefers email. Approves repairs over €500.");
        person(12, "Nikos Varthalis", ContactKind.OWNER, "Greece", "");
        person(13, "Celeste Aubrigny", ContactKind.BOTH, "France", "Owns Villa Oleandra and also rents with us.", "Garden view");

        villa("oleandra", "Villa Oleandra", "Provence", "Chemin des Lauriers, Provence, France", 43.79, 5.36, 5, 10, 98000, 13,
                "A low farmhouse with a shaded terrace, terracotta floors and a long pool.",
                List.of("Pool", "Outdoor kitchen", "Air conditioning", "Parking"), List.of("terracotta-patio", "stone-courtyard", "pine-garden"));
        villa("calcara", "Torre Calcara", "Puglia", "Contrada Calcara, Puglia, Italy", 40.78, 17.34, 4, 8, 112000, 11,
                "A restored stone tower house with arched rooms and an outside stair to the roof.",
                List.of("Pool", "Sea view", "Private chef", "Air conditioning"), List.of("stone-villa", "stone-courtyard", "infinity-pool"));
        villa("miramare", "Villa Miramare", "Ionian Coast", "Cape Road, Ionian Coast, Greece", 38.74, 20.68, 3, 6, 134000, 12,
                "Three quiet bedrooms above a bay, with a pool that meets the horizon.",
                List.of("Infinity pool", "Sea view", "Boat mooring"), List.of("infinity-pool", "white-courtyard-pool", "sunset-pool"));
        villa("buganvilla", "Casa Buganvilla", "Cyclades", "Hora Path, Cyclades, Greece", 37.08, 25.15, 4, 8, 121000, 12,
                "White walls, bright bougainvillea and a sheltered courtyard pool.",
                List.of("Pool", "Sea view", "Daily housekeeping"), List.of("white-courtyard-pool", "infinity-pool", "stone-villa"));
        villa("pineta", "Villa Pineta", "Ischia", "Via della Pineta, Ischia, Italy", 40.73, 13.9, 4, 8, 89000, 11,
                "A garden house under umbrella pines, close to the thermal springs.",
                List.of("Thermal pool", "Garden", "Air conditioning"), List.of("pine-garden", "sunset-pool", "terracotta-patio"));
        villa("tramonto", "Villa Tramonto", "Umbria", "Strada del Tramonto, Umbria, Italy", 42.96, 12.62, 6, 12, 142000, 11,
                "A large family villa facing west, made for long evenings by the pool.",
                List.of("Infinity pool", "Hot tub", "Wine cellar", "Parking"), List.of("sunset-pool", "tuscan-dusk", "pine-garden"));
        villa("cipressi", "Podere dei Cipressi", "Val d’Orcia", "Strada Bianca, Val d’Orcia, Italy", 43.06, 11.6, 5, 10, 105000, 11,
                "A hilltop farmhouse at the end of a cypress avenue.",
                List.of("Garden", "Fireplace", "Vineyard", "Parking"), List.of("cypress-avenue", "tuscan-dusk", "stone-courtyard"));
        villa("corte", "Corte Antica", "Mallorca", "Carrer Antic, Mallorca, Spain", 39.77, 2.71, 3, 6, 76000, 13,
                "A townhouse around a stone courtyard, a short walk from the square.",
                List.of("Courtyard", "Air conditioning", "Village centre"), List.of("stone-courtyard", "terracotta-patio", "white-courtyard-pool"));
        villas.addClosure(ids.get("corte"), new Closure(UUID.randomUUID(), day(12), day(16), "Boiler replacement"));
        villas.addClosure(ids.get("miramare"), new Closure(UUID.randomUUID(), day(20), day(24), "Owner’s stay"));

        feeRules.insert(new FeeRule(UUID.randomUUID(), "VAT", FeeKind.PERCENT, 1000, true));
        feeRules.insert(new FeeRule(UUID.randomUUID(), "Tourist tax", FeeKind.PER_GUEST_NIGHT, 250, true));
        feeRules.insert(new FeeRule(UUID.randomUUID(), "Cleaning", FeeKind.PER_STAY, 28000, true));
        feeRules.insert(new FeeRule(UUID.randomUUID(), "Pool heating", FeeKind.PER_NIGHT, 4500, false));

        vehicle(1, "Cream estate car", "Car", 5, true);
        vehicle(2, "Teal minibus", "Minibus", 8, true);
        vehicle(3, "Harbour launch", "Boat", 6, true);
        vehicle(4, "Garden buggy", "Buggy", 4, false);

        trip(2041, "oleandra", 1, 6, -5, 0, "16:00", "10:00", TripStatus.IN_HOUSE, "Two children. Pool fence requested.");
        trip(2058, "oleandra", 2, 8, 0, 7, "16:30", "10:00", TripStatus.CONFIRMED, "Arriving in two cars.");
        trip(2055, "calcara", 3, 4, 0, 5, "15:00", "11:00", TripStatus.CONFIRMED, "");
        trip(2060, "buganvilla", 4, 5, 0, 10, "18:45", "10:30", TripStatus.CONFIRMED, "Shellfish allergy.");
        trip(2049, "miramare", 5, 2, -2, 4, "14:00", "11:00", TripStatus.IN_HOUSE, "");
        trip(2051, "pineta", 6, 4, -1, 3, "17:00", "10:00", TripStatus.IN_HOUSE, "");
        trip(2046, "tramonto", 7, 10, -3, 6, "15:30", "10:00", TripStatus.IN_HOUSE, "Cot needed in the main bedroom.");
        trip(2039, "cipressi", 8, 7, -6, 0, "15:00", "11:30", TripStatus.IN_HOUSE, "");
        trip(2063, "cipressi", 9, 6, 3, 9, "16:00", "10:00", TripStatus.CONFIRMED, "");
        trip(2061, "corte", 10, 3, 1, 6, "16:00", "11:00", TripStatus.CONFIRMED, "");
        trip(2066, "calcara", 6, 6, 8, 15, "16:00", "10:00", TripStatus.CONFIRMED, "");
        trip(2067, "pineta", 5, 2, 9, 13, "15:00", "10:00", TripStatus.ENQUIRY, "Waiting for flight times.");
        trip(2068, "miramare", 1, 6, 12, 19, "16:00", "10:00", TripStatus.ENQUIRY, "");
        trip(2069, "oleandra", 13, 4, 14, 21, "16:00", "10:00", TripStatus.CONFIRMED, "");
        trip(2070, "tramonto", 4, 8, 18, 28, "17:00", "10:00", TripStatus.ENQUIRY, "");
        trip(2064, "buganvilla", 9, 4, 15, 20, "16:00", "10:00", TripStatus.CANCELLED, "");
        trip(2032, "calcara", 2, 6, -16, -9, "16:00", "10:00", TripStatus.COMPLETED, "");
        trip(2030, "tramonto", 3, 5, -20, -12, "15:00", "10:00", TripStatus.COMPLETED, "");
        trip(2028, "corte", 7, 4, -14, -8, "16:00", "11:00", TripStatus.COMPLETED, "");

        transfer(2041, 2, 0, "10:15", "11:30", "Villa Oleandra", "Airport");
        transfer(2058, 2, 0, "15:20", "16:30", "Airport", "Villa Oleandra");
        transfer(2060, 3, 0, "18:10", "18:45", "Marina", "Casa Buganvilla");
        transfer(2061, 1, 1, "14:45", "16:00", "Airport", "Corte Antica");
        transfer(2051, 1, 3, "10:00", "11:00", "Villa Pineta", "Ferry terminal");

        payment(2041, 300000, "SUCCEEDED", "TEST-8F21", -39, "10:40", "teo");
        payment(2058, 250000, "SUCCEEDED", "TEST-91BC", -20, "15:05", "teo");
        payment(2055, 200000, "DECLINED", "TEST-97A0", -6, "09:20", "teo");
        payment(2055, 200000, "SUCCEEDED", "TEST-97A4", -6, "09:24", "teo");
        payment(2046, 500000, "SUCCEEDED", "TEST-7C19", -30, "12:00", "marta");
        payment(2064, 100000, "REFUNDED", "TEST-A310", -13, "16:45", "marta");
        payRest();

        task("Confirm second car for the Beaumarchand party", "Villa Oleandra", "12:00", true);
        task("Turnaround inspection between guests", "Villa Oleandra", "14:00", true);
        task("Chill the welcome wine and set out flowers", "Torre Calcara", "14:30", false);
        task("Send the shellfish allergy note to the chef", "Casa Buganvilla", "16:00", false);
        task("Return the security deposit", "Podere dei Cipressi", "17:00", false);

        crm(6, "FAILED", "The CRM did not answer. It will be tried again at the next sync.");
        crm(4, "SYNCED", "Details sent");
        audit(-1, "11:04", "teo", "Created", "Trip SM-2070", "Villa Tramonto");
        audit(-1, "17:32", "marta", "Updated", "Fee rule: Pool heating", "Active: yes → no");
        audit(0, "00:10", "teo", "Updated", "Trip SM-2058", "Arrival time: 16:00 → 16:30");
    }

    private LocalDate day(int offset) {
        return today.plusDays(offset);
    }

    private OffsetDateTime at(int offset, String time) {
        return day(offset).atTime(LocalTime.parse(time)).atZone(clock.getZone()).toOffsetDateTime();
    }

    private void staff(String key, String name, String mailbox, String role, String hash, boolean active) {
        ids.put(key, UUID.randomUUID());
        db.sql("insert into staff (id, name, email, role, password_hash, active) values (:id, :name, :email, :role, :hash, :active)")
                .param("id", ids.get(key)).param("name", name).param("email", mailbox + "@solmare.example").param("role", role).param("hash", hash).param("active", active).update();
    }

    private void person(int number, String name, ContactKind kind, String country, String notes, String... preferences) {
        UUID id = UUID.randomUUID();
        ids.put("contact" + number, id);
        String mailbox = Normalizer.normalize(name.toLowerCase(), Normalizer.Form.NFD).replaceAll("[^a-z ]", "").replace(' ', '.');
        contacts.save(new Contact(id, name, kind, mailbox + "@guest.example", "+00 555 01%02d".formatted(number), country, List.of(preferences), notes,
                "SAMPLE-C" + number, number + " Example Street, " + country));
    }

    private void villa(String key, String name, String place, String address, double latitude, double longitude, int bedrooms, int maxGuests, long nightlyCents, int owner,
            String description, List<String> amenities, List<String> photos) {
        ids.put(key, UUID.randomUUID());
        villas.save(new Villa(ids.get(key), name, place, null, address, latitude, longitude, description, bedrooms, bedrooms, maxGuests, nightlyCents, ids.get("contact" + owner), null,
                amenities, photos, List.of()));
    }

    private void vehicle(int number, String name, String type, int seats, boolean inService) {
        ids.put("vehicle" + number, UUID.randomUUID());
        vehicles.save(new Vehicle(ids.get("vehicle" + number), name, type, "SAMPLE 0" + number, seats, inService));
    }

    private void trip(int number, String villa, int guest, int party, int start, int end, String arrives, String departs, TripStatus status, String notes) {
        UUID id = UUID.randomUUID();
        ids.put("trip" + number, id);
        db.sql("""
                insert into trips (id, number, villa_id, guest_id, concierge_id, party_size, start_date, end_date, arrives, departs, status, notes)
                values (:id, :number, :villa, :guest, :concierge, :party, :start, :end, :arrives, :departs, :status, :notes)""")
                .param("id", id).param("number", number).param("villa", ids.get(villa)).param("guest", ids.get("contact" + guest)).param("concierge", ids.get(number % 2 == 1 ? "ines" : "pavel"))
                .param("party", party).param("start", day(start)).param("end", day(end)).param("arrives", LocalTime.parse(arrives)).param("departs", LocalTime.parse(departs))
                .param("status", status.name()).param("notes", notes).update();
        trips.saveQuote(id, calculator.calculate(villas.find(ids.get(villa)).orElseThrow().nightlyCents(), end - start, party, feeRules.all()));
        int asked = Math.min(start, 0) - 40;
        step(id, TripStatus.ENQUIRY, at(asked, "10:15"), "teo", null);
        if (status == TripStatus.CANCELLED) step(id, status, at(asked + 28, "11:05"), "teo", "Guest changed their plans");
        else {
            if (status != TripStatus.ENQUIRY) step(id, TripStatus.CONFIRMED, at(asked + 6, "14:30"), "teo", null);
            if (status == TripStatus.IN_HOUSE || status == TripStatus.COMPLETED) step(id, TripStatus.IN_HOUSE, at(start, arrives), "ines", null);
            if (status == TripStatus.COMPLETED) step(id, status, at(end, departs), "ines", null);
        }
    }

    private void step(UUID trip, TripStatus status, OffsetDateTime at, String who, String note) {
        db.sql("insert into trip_status_history (trip_id, status, at, staff_id, note) values (:trip, :status, :at, :who, :note)")
                .param("trip", trip).param("status", status.name()).param("at", at).param("who", ids.get(who)).param("note", note).update();
    }

    private void transfer(int trip, int vehicle, int day, String from, String until, String pickup, String dropoff) {
        db.sql("insert into transfers (trip_id, vehicle_id, day, leaves, until, pickup, dropoff) values (:trip, :vehicle, :day, :from, :until, :pickup, :dropoff)")
                .param("trip", ids.get("trip" + trip)).param("vehicle", ids.get("vehicle" + vehicle)).param("day", day(day)).param("from", LocalTime.parse(from))
                .param("until", LocalTime.parse(until)).param("pickup", pickup).param("dropoff", dropoff).update();
    }

    private void payment(int trip, long cents, String status, String reference, int day, String time, String who) {
        db.sql("insert into payments (trip_id, cents, status, reference, at, staff_id) values (:trip, :cents, :status, :reference, :at, :who)")
                .param("trip", ids.get("trip" + trip)).param("cents", cents).param("status", status).param("reference", reference).param("at", at(day, time)).param("who", ids.get(who)).update();
    }

    /** Stays that are finished or under way are paid in full. */
    private void payRest() {
        db.sql("""
                insert into payments (trip_id, cents, status, reference, at, staff_id)
                select t.id, due.cents, 'SUCCEEDED', 'TEST-' || t.number, t.start_date - interval '7 days', :who
                from trips t cross join lateral (select (select sum(cents) from trip_fee_lines l where l.trip_id = t.id)
                    - coalesce((select sum(cents) from payments p where p.trip_id = t.id and p.status = 'SUCCEEDED'), 0) as cents) due
                where t.status in ('IN_HOUSE', 'COMPLETED') and due.cents > 0""").param("who", ids.get("teo")).update();
    }

    private void task(String title, String detail, String due, boolean urgent) {
        db.sql("insert into tasks (title, detail, due_date, due_time, urgent) values (:title, :detail, :date, :due, :urgent)")
                .param("title", title).param("detail", detail).param("date", today).param("due", LocalTime.parse(due)).param("urgent", urgent).update();
    }

    private void crm(int contact, String result, String detail) {
        db.sql("insert into crm_sync_log (contact_id, result, detail) values (:contact, :result, :detail)")
                .param("contact", ids.get("contact" + contact)).param("result", result).param("detail", detail).update();
    }

    private void audit(int day, String time, String who, String action, String subject, String detail) {
        db.sql("insert into audit_log (at, staff_id, action, subject, detail) values (:at, :who, :action, :subject, :detail)")
                .param("at", at(day, time)).param("who", ids.get(who)).param("action", action).param("subject", subject).param("detail", detail).update();
    }
}
