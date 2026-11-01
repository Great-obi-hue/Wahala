package com.wahala.wahala_api.common;

import com.wahala.wahala_api.story.Dtos.Author;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.UUID;

/** Small helpers for reading/writing Postgres values through JdbcClient. */
public final class Sql {

    private Sql() {}

    public static UUID uuid(ResultSet rs, String col) throws SQLException {
        return rs.getObject(col, UUID.class);
    }

    public static Instant ts(ResultSet rs, String col) throws SQLException {
        OffsetDateTime o = rs.getObject(col, OffsetDateTime.class);
        return o == null ? null : o.toInstant();
    }

    /** pgjdbc does not accept java.time.Instant as a parameter; OffsetDateTime it does. */
    public static OffsetDateTime odt(Instant i) {
        return i == null ? null : OffsetDateTime.ofInstant(i, ZoneOffset.UTC);
    }

    /** Reads u_id, u_name, u_avatar, u_city columns as an Author. */
    public static Author author(ResultSet rs) throws SQLException {
        return new Author(uuid(rs, "u_id"), rs.getString("u_name"),
                rs.getString("u_avatar"), rs.getString("u_city"));
    }

    /** Column list to paste into a SELECT that joins users as u. */
    public static final String AUTHOR_COLS =
            "u.id AS u_id, u.display_name AS u_name, u.avatar_url AS u_avatar, u.city AS u_city";

    /** Used instead of null when nobody is signed in, so SQL never gets a null uuid. */
    public static final UUID NOBODY = new UUID(0L, 0L);
}
