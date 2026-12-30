package com.solmare.contacts;

import com.solmare.common.security.FieldCipher;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Private fields are encrypted here, so nothing above this layer handles the stored form. */
@Repository
public class ContactRepository {
    private static final String SELECT = """
            select c.*, array(select preference from contact_preferences p where p.contact_id = c.id order by position) as preferences
            from contacts c\s""";
    private final JdbcClient db;
    private final FieldCipher cipher;

    ContactRepository(JdbcClient db, FieldCipher cipher) {
        this.db = db;
        this.cipher = cipher;
    }

    List<Contact> search(ContactKind kind, String words) {
        return db.sql(SELECT + "where c.kind in (:kind, 'BOTH') and position(lower(:words) in lower(concat_ws(' ', c.name, c.country, c.email))) > 0 order by c.name")
                .param("kind", kind.name()).param("words", words.strip()).query(this::read).list();
    }

    public Optional<Contact> find(UUID id) {
        return db.sql(SELECT + "where c.id = :id").param("id", id).query(this::read).optional();
    }

    boolean emailTaken(String email, UUID except) {
        return db.sql("select exists (select 1 from contacts where lower(email) = lower(:email) and id <> :except)")
                .param("email", email).param("except", except).query(Boolean.class).single();
    }

    boolean ownsVillas(UUID id) {
        return db.sql("select exists (select 1 from villas where owner_id = :id)").param("id", id).query(Boolean.class).single();
    }

    boolean hasTrips(UUID id) {
        return db.sql("select exists (select 1 from trips where guest_id = :id)").param("id", id).query(Boolean.class).single();
    }

    public void save(Contact c) {
        db.sql("""
                insert into contacts (id, name, kind, email, phone, country, notes, id_document_encrypted, home_address_encrypted)
                values (:id, :name, :kind, :email, :phone, :country, :notes, :document, :address)
                on conflict (id) do update set name = excluded.name, kind = excluded.kind, email = excluded.email, phone = excluded.phone,
                    country = excluded.country, notes = excluded.notes, id_document_encrypted = excluded.id_document_encrypted,
                    home_address_encrypted = excluded.home_address_encrypted, updated_at = now()""")
                .param("id", c.id()).param("name", c.name()).param("kind", c.kind().name()).param("email", c.email()).param("phone", c.phone())
                .param("country", c.country()).param("notes", c.notes())
                .param("document", cipher.encrypt(c.idDocument(), c.id() + ":id_document"))
                .param("address", cipher.encrypt(c.homeAddress(), c.id() + ":home_address")).update();
        db.sql("delete from contact_preferences where contact_id = :id").param("id", c.id()).update();
        for (int i = 0; i < c.preferences().size(); i++)
            db.sql("insert into contact_preferences values (:id, :position, :text)").param("id", c.id()).param("position", i).param("text", c.preferences().get(i)).update();
    }

    private Contact read(ResultSet rs, int row) throws SQLException {
        var id = rs.getObject("id", UUID.class);
        return new Contact(id, rs.getString("name"), ContactKind.valueOf(rs.getString("kind")), rs.getString("email"), rs.getString("phone"), rs.getString("country"),
                Arrays.asList((String[]) rs.getArray("preferences").getArray()), rs.getString("notes"),
                cipher.decrypt(rs.getString("id_document_encrypted"), id + ":id_document"),
                cipher.decrypt(rs.getString("home_address_encrypted"), id + ":home_address"));
    }
}
