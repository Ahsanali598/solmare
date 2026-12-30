package com.solmare.trips;

import com.solmare.finance.Quote;
import com.solmare.villas.VillaRef;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class TripRepository {
    private static final String FROM = """
            from trips t join villas v on v.id = t.villa_id join contacts g on g.id = t.guest_id join staff s on s.id = t.concierge_id\s""";
    private static final String SELECT = """
            select t.*, v.name as villa_name, v.place, (select photo from villa_photos p where p.villa_id = v.id order by position limit 1) as photo,
                   g.name as guest_name, s.name as concierge_name,
                   (select coalesce(sum(cents), 0) from payments p where p.trip_id = t.id and p.status = 'SUCCEEDED') as paid\s""" + FROM;
    private static final String FILTER = """
            where (:status = '' or t.status = :status) and (:villa = '' or t.villa_id::text = :villa)
              and position(lower(:words) in lower(concat_ws(' ', 'SM-' || t.number, g.name, v.name))) > 0\s""";
    private final JdbcClient db;

    TripRepository(JdbcClient db) {
        this.db = db;
    }

    int count(String words, String status, String villaId) {
        return db.sql("select count(*) " + FROM + FILTER).param("words", words).param("status", status).param("villa", villaId).query(Integer.class).single();
    }

    List<Trip> search(String words, String status, String villaId, int offset, int limit) {
        return complete(db.sql(SELECT + FILTER + "order by t.start_date desc, t.number desc offset :offset limit :limit")
                .param("words", words).param("status", status).param("villa", villaId).param("offset", offset).param("limit", limit).query(TripRepository::read).list());
    }

    List<Trip> between(LocalDate start, LocalDate end) {
        return complete(db.sql(SELECT + "where t.status <> 'CANCELLED' and t.start_date < :end and t.end_date > :start order by t.start_date, t.number")
                .param("start", start).param("end", end).query(TripRepository::read).list());
    }

    List<Trip> ofGuest(UUID guestId) {
        return complete(db.sql(SELECT + "where t.guest_id = :guest order by t.start_date desc").param("guest", guestId).query(TripRepository::read).list());
    }

    public Optional<Trip> find(UUID id) {
        return complete(db.sql(SELECT + "where t.id = :id").param("id", id).query(TripRepository::read).list()).stream().findFirst();
    }

    /** Makes other changes to this trip, such as payments, wait until the current one is finished. */
    public Optional<Trip> lock(UUID id) {
        db.sql("select 1 from trips where id = :id for update").param("id", id).query(Integer.class).optional();
        return find(id);
    }

    void insert(UUID id, TripController.Input in) {
        write("""
                insert into trips (id, villa_id, guest_id, concierge_id, party_size, start_date, end_date, arrives, departs, notes)
                values (:id, :villa, :guest, :concierge, :party, :start, :end, :arrives, :departs, :notes)""", id, in);
    }

    void update(UUID id, TripController.Input in) {
        write("""
                update trips set villa_id = :villa, guest_id = :guest, concierge_id = :concierge, party_size = :party, start_date = :start, end_date = :end,
                    arrives = :arrives, departs = :departs, notes = :notes where id = :id""", id, in);
    }

    private void write(String sql, UUID id, TripController.Input in) {
        db.sql(sql).param("id", id).param("villa", in.villaId()).param("guest", in.guestId()).param("concierge", in.conciergeId()).param("party", in.partySize())
                .param("start", in.start()).param("end", in.end()).param("arrives", in.arrives()).param("departs", in.departs()).param("notes", in.notes().strip()).update();
    }

    public void saveQuote(UUID id, Quote quote) {
        db.sql("delete from trip_fee_lines where trip_id = :id").param("id", id).update();
        for (int i = 0; i < quote.lines().size(); i++) {
            var line = quote.lines().get(i);
            db.sql("insert into trip_fee_lines values (:id, :position, :label, :detail, :cents)")
                    .param("id", id).param("position", i).param("label", line.label()).param("detail", line.detail()).param("cents", line.cents()).update();
        }
    }

    void setStatus(UUID id, TripStatus status) {
        db.sql("update trips set status = :status where id = :id").param("status", status.name()).param("id", id).update();
    }

    public void addStep(UUID id, TripStatus status, UUID staffId, String note) {
        db.sql("insert into trip_status_history (trip_id, status, staff_id, note) values (:id, :status, :staff, :note)")
                .param("id", id).param("status", status.name()).param("staff", staffId).param("note", note).update();
    }

    /** Adds price lines and history with two queries in total, however many trips there are. */
    private List<Trip> complete(List<Trip> trips) {
        if (trips.isEmpty()) return trips;
        var ids = trips.stream().map(Trip::id).toList();
        Map<UUID, List<Quote.Line>> lines = grouped("select * from trip_fee_lines where trip_id in (:ids) order by position", ids,
                rs -> new Quote.Line(rs.getString("label"), rs.getString("detail"), rs.getLong("cents")));
        Map<UUID, List<Trip.Step>> steps = grouped("""
                select h.*, coalesce(s.name, 'System') as who from trip_status_history h left join staff s on s.id = h.staff_id
                where h.trip_id in (:ids) order by h.id""", ids,
                rs -> new Trip.Step(TripStatus.valueOf(rs.getString("status")), rs.getObject("at", OffsetDateTime.class), rs.getString("who"), rs.getString("note")));
        return trips.stream().map(t -> new Trip(t.id(), t.ref(), t.villa(), t.guestId(), t.guestName(), t.conciergeId(), t.conciergeName(), t.partySize(), t.start(), t.end(),
                t.arrives(), t.departs(), t.status(), t.notes(), Quote.of((int) ChronoUnit.DAYS.between(t.start(), t.end()), lines.getOrDefault(t.id(), List.of())),
                t.paidCents(), steps.getOrDefault(t.id(), List.of()))).toList();
    }

    private interface Reader<T> {
        T read(ResultSet rs) throws SQLException;
    }

    private <T> Map<UUID, List<T>> grouped(String sql, List<UUID> ids, Reader<T> reader) {
        return db.sql(sql).param("ids", ids).query((rs, n) -> Map.entry(rs.getObject("trip_id", UUID.class), reader.read(rs))).list().stream()
                .collect(Collectors.groupingBy(Map.Entry::getKey, Collectors.mapping(Map.Entry::getValue, Collectors.toList())));
    }

    private static Trip read(ResultSet rs, int row) throws SQLException {
        return new Trip(rs.getObject("id", UUID.class), "SM-" + rs.getInt("number"),
                new VillaRef(rs.getObject("villa_id", UUID.class), rs.getString("villa_name"), rs.getString("place"), rs.getString("photo")),
                rs.getObject("guest_id", UUID.class), rs.getString("guest_name"), rs.getObject("concierge_id", UUID.class), rs.getString("concierge_name"),
                rs.getInt("party_size"), rs.getObject("start_date", LocalDate.class), rs.getObject("end_date", LocalDate.class),
                rs.getObject("arrives", LocalTime.class), rs.getObject("departs", LocalTime.class), TripStatus.valueOf(rs.getString("status")), rs.getString("notes"),
                null, rs.getLong("paid"), List.of());
    }
}
