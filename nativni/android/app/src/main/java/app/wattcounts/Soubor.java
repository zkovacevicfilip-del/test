package app.wattcounts;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** Uložení zálohy a dat jezdce: vestavěné okno samo stahovat neumí, místo vybere jezdec, takže není potřeba žádné oprávnění. Volá ho share.js (uloz). */
@CapacitorPlugin(name = "Soubor")
public class Soubor extends Plugin {

    @PluginMethod
    public void uloz(PluginCall call) {
        if (call.getString("nazev") == null || call.getString("text") == null) {
            call.reject("Chybí název nebo obsah souboru");
            return;
        }
        Intent vyber = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType("application/json")
            .putExtra(Intent.EXTRA_TITLE, call.getString("nazev"));
        startActivityForResult(call, vyber, "zapis");
    }

    @ActivityCallback
    private void zapis(PluginCall call, ActivityResult vysledek) {
        if (call == null) return;
        Uri kam = vysledek.getData() == null ? null : vysledek.getData().getData();
        if (vysledek.getResultCode() != Activity.RESULT_OK || kam == null) {
            call.resolve(new JSObject().put("ulozeno", false));
            return;
        }
        try (OutputStream ven = getContext().getContentResolver().openOutputStream(kam)) {
            ven.write(call.getString("text").getBytes(StandardCharsets.UTF_8));
        } catch (Exception e) {
            call.reject("Soubor se nepodařilo uložit", e);
            return;
        }
        call.resolve(new JSObject().put("ulozeno", true));
    }
}
