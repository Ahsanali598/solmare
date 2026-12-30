package com.solmare.common;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.solmare.ApiTest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class DatabaseProtectionTest extends ApiTest {
    @ParameterizedTest
    @ValueSource(strings = {"update audit_log set detail = 'changed'", "delete from audit_log"})
    void auditEntriesCannotBeChanged(String sql) {
        assertThatThrownBy(() -> db.sql(sql).update()).rootCause().hasMessageContaining("Audit entries cannot be changed");
    }

    @Test
    void everyTableIsClosedToOtherDatabaseUsers() {
        assertThat(db.sql("select tablename from pg_tables where schemaname = 'solmare' and not rowsecurity").query(String.class).list())
                .containsExactly("flyway_schema_history");
        assertThat(db.sql("select count(*) from pg_policies where schemaname = 'solmare'").query(Integer.class).single()).isZero();
    }
}
