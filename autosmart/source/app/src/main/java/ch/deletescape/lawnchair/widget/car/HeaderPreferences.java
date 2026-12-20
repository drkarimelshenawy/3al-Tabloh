package ch.deletescape.lawnchair.widget.car;

import android.content.Context;
import android.content.SharedPreferences;

/** Per-widget settings, with independent portrait and landscape appearance. */
final class HeaderPreferences {
    static final int LOGO = 1;
    static final int CLOCK = 1 << 1;
    static final int DATE = 1 << 2;
    static final int SETTINGS = 1 << 3;
    static final int NETWORK = 1 << 4;
    static final int BLUETOOTH = 1 << 5;
    static final int GPS = 1 << 6;
    static final int ALL = (1 << 7) - 1;
    private static final String FILE = "autosmart_header";

    static final class Style {
        final int elements;
        final int accent;
        final int background;

        Style(int elements, int accent, int background) {
            this.elements = elements & ALL;
            this.accent = accent >= 0 && accent <= 3 ? accent : 0;
            this.background = background >= 0 && background <= 2 ? background : 0;
        }

        boolean shows(int element) {
            return (elements & element) != 0;
        }

        static Style defaults() {
            return new Style(ALL, 0, 0);
        }
    }

    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(FILE, Context.MODE_PRIVATE);
    }

    private static String key(int id, boolean landscape) {
        return id + (landscape ? ".land." : ".port.");
    }

    static Style read(Context context, int id, boolean landscape) {
        SharedPreferences p = prefs(context);
        String k = key(id, landscape);
        return new Style(p.getInt(k + "elements", landscape ? ALL : ALL & ~SETTINGS),
                p.getInt(k + "accent", 0), p.getInt(k + "background", 0));
    }

    private static void write(SharedPreferences.Editor e, int id, boolean landscape, Style style) {
        String k = key(id, landscape);
        e.putInt(k + "elements", style.elements)
                .putInt(k + "accent", style.accent)
                .putInt(k + "background", style.background);
    }

    static void save(Context context, int id, Style portrait, Style landscape) {
        SharedPreferences.Editor e = prefs(context).edit();
        write(e, id, false, portrait);
        write(e, id, true, landscape);
        e.apply();
    }

    static void delete(Context context, int id) {
        SharedPreferences.Editor e = prefs(context).edit();
        for (boolean landscape : new boolean[]{false, true}) {
            String k = key(id, landscape);
            e.remove(k + "elements").remove(k + "accent").remove(k + "background");
        }
        e.apply();
    }

    static void restore(Context context, int[] oldIds, int[] newIds) {
        // Read before writing so even overlapping restored IDs cannot overwrite another style.
        int count = Math.min(oldIds.length, newIds.length);
        Style[] portrait = new Style[count];
        Style[] landscape = new Style[count];
        for (int i = 0; i < count; i++) {
            portrait[i] = read(context, oldIds[i], false);
            landscape[i] = read(context, oldIds[i], true);
        }
        for (int i = 0; i < count; i++) delete(context, oldIds[i]);
        for (int i = 0; i < count; i++) save(context, newIds[i], portrait[i], landscape[i]);
    }
}
