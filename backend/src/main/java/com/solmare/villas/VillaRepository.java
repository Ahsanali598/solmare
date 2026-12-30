package com.solmare.villas;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class VillaRepository {
    private static final String SELECT = """
            select v.*, o.name as owner_name,
                   array(select a.name from villa_amenities va join amenities a on a.id = va.amenity_id where va.villa_id = v.id order by va.position) as amenities,
                   array(select p.photo from villa_photos p where p.villa_id = v.id order by p.position) as gallery
            from villas v join contacts o on o.id = v.owner_id\s""";
    private final JdbcClient db;

    VillaRepository(JdbcClient db) {
        this.db = db;
    }

    public List<Villa> findAll() {
        return withClosures(db.sql(SELECT + "order by v.name").query(VillaRepository::read).list());
    }

    public Optional<Villa> find(UUID id) {
        return withClosures(db.sql(SELECT + "where v.id = :id").param("id", id).query(VillaRepository::read).list()).stream().findFirst();
    }

    /** Makes other bookings and closures of this villa wait until the current one is finished. */
    public Optional<Villa> lock(UUID id) {
        db.sql("select 1 from villas where id = :id for update").param("id", id).query(Integer.class).optional();
        return find(id);
    }

    List<Villa> findFree(LocalDate start, LocalDate end, int guests) {
        return withClosures(db.sql(SELECT + """
                where v.max_guests >= :guests
                  and not exists (select 1 from trips t where t.villa_id = v.id and t.status <> 'CANCELLED' and t.start_date < :end and t.end_date > :start)
                  and not exists (select 1 from villa_closures c where c.villa_id = v.id and c.start_date < :end and c.end_date > :start)
                order by v.name""")
                .param("guests", guests).param("start", start).param("end", end).query(VillaRepository::read).list());
    }

    public void save(Villa v) {
        db.sql("""
                insert into villas (id, name, place, address, latitude, longitude, description, bedrooms, bathrooms, max_guests, nightly_cents, owner_id)
                values (:id, :name, :place, :address, :latitude, :longitude, :description, :bedrooms, :bathrooms, :guests, :cents, :owner)
                on conflict (id) do update set name = excluded.name, place = excluded.place, address = excluded.address, latitude = excluded.latitude,
                    longitude = excluded.longitude, description = excluded.description, bedrooms = excluded.bedrooms, bathrooms = excluded.bathrooms,
                    max_guests = excluded.max_guests, nightly_cents = excluded.nightly_cents, owner_id = excluded.owner_id""")
                .param("id", v.id()).param("name", v.name()).param("place", v.place()).param("address", v.address()).param("latitude", v.latitude())
                .param("longitude", v.longitude()).param("description", v.description()).param("bedrooms", v.bedrooms()).param("bathrooms", v.bathrooms())
                .param("guests", v.maxGuests()).param("cents", v.nightlyCents()).param("owner", v.ownerId()).update();
        db.sql("delete from villa_photos where villa_id = :id").param("id", v.id()).update();
        for (int i = 0; i < v.gallery().size(); i++)
            db.sql("insert into villa_photos values (:id, :position, :photo)").param("id", v.id()).param("position", i).param("photo", v.gallery().get(i)).update();
        db.sql("delete from villa_amenities where villa_id = :id").param("id", v.id()).update();
        for (int i = 0; i < v.amenities().size(); i++) {
            db.sql("insert into amenities (name) values (:name) on conflict do nothing").param("name", v.amenities().get(i)).update();
            db.sql("insert into villa_amenities select :id, id, :position from amenities where lower(name) = lower(:name) on conflict do nothing")
                    .param("id", v.id()).param("position", i).param("name", v.amenities().get(i)).update();
        }
    }

    public void addClosure(UUID villaId, Closure c) {
        db.sql("insert into villa_closures values (:id, :villa, :start, :end, :reason)")
                .param("id", c.id()).param("villa", villaId).param("start", c.start()).param("end", c.end()).param("reason", c.reason()).update();
    }

    boolean removeClosure(UUID villaId, UUID closureId) {
        return db.sql("delete from villa_closures where id = :id and villa_id = :villa").param("id", closureId).param("villa", villaId).update() > 0;
    }

    private List<Villa> withClosures(List<Villa> villas) {
        if (villas.isEmpty()) return villas;
        record Row(UUID villaId, Closure closure) {}
        Map<UUID, List<Closure>> closures = db.sql("select * from villa_closures where villa_id in (:ids) order by start_date")
                .param("ids", villas.stream().map(Villa::id).toList())
                .query((rs, n) -> new Row(rs.getObject("villa_id", UUID.class), new Closure(rs.getObject("id", UUID.class),
                        rs.getObject("start_date", LocalDate.class), rs.getObject("end_date", LocalDate.class), rs.getString("reason"))))
                .list().stream().collect(Collectors.groupingBy(Row::villaId, Collectors.mapping(Row::closure, Collectors.toList())));
        return villas.stream().map(v -> new Villa(v.id(), v.name(), v.place(), v.photo(), v.address(), v.latitude(), v.longitude(), v.description(), v.bedrooms(),
                v.bathrooms(), v.maxGuests(), v.nightlyCents(), v.ownerId(), v.ownerName(), v.amenities(), v.gallery(), closures.getOrDefault(v.id(), List.of()))).toList();
    }

    private static Villa read(ResultSet rs, int row) throws SQLException {
        List<String> gallery = Arrays.asList((String[]) rs.getArray("gallery").getArray());
        return new Villa(rs.getObject("id", UUID.class), rs.getString("name"), rs.getString("place"), gallery.getFirst(), rs.getString("address"),
                rs.getDouble("latitude"), rs.getDouble("longitude"), rs.getString("description"), rs.getInt("bedrooms"), rs.getInt("bathrooms"),
                rs.getInt("max_guests"), rs.getLong("nightly_cents"), rs.getObject("owner_id", UUID.class), rs.getString("owner_name"),
                Arrays.asList((String[]) rs.getArray("amenities").getArray()), gallery, List.of());
    }
}
